// The renderer: paints the ASCII pass, the HUD and the screens on one
// canvas. It knows nothing about the rules — it reads world.state.
import {
  CELL, COLS, DARK_RADIUS, HUD_W, HUD_X, LOG_ROWS, LOG_Y,
  MAP_H, MAP_W, PALETTE, PLAYER_HP, REGION_NAMES, ROWS,
} from './config.js';

const TILE_COLORS = {
  '#': PALETTE.wall, '.': PALETTE.floor, ',': PALETTE.scree,
  T: PALETTE.pine, o: PALETTE.boulder, '~': PALETTE.ice,
  '=': PALETTE.chasm, A: PALETTE.rubble, '^': PALETTE.shrine, C: PALETTE.camp,
};
const ENEMY_COLORS = { g: PALETTE.goat, w: PALETTE.wolf, W: PALETTE.wraith, B: PALETTE.beast };
const ITEM_COLORS = {
  clue: PALETTE.clue, rope: PALETTE.item, lantern: PALETTE.item,
  crampons: PALETTE.item, charm: PALETTE.item, ration: PALETTE.item,
  relic: PALETTE.relic, idol: PALETTE.relic,
};

/** Wrap text to lines of at most `width` characters. */
function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length > 0 && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line.length > 0 ? `${line} ${word}` : word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = COLS * CELL;
  canvas.height = ROWS * CELL;

  function cell(x, y, glyph, color, bg) {
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
    ctx.fillStyle = color;
    ctx.fillText(glyph, x * CELL + CELL / 2, y * CELL + CELL / 2);
  }

  function text(x, y, str, color, bold) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}${CELL}px ${'"DejaVu Sans Mono", "Courier New", monospace'}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x * CELL, y * CELL + CELL / 2);
  }

  function centred(y, str, color, size, bold) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${'"DejaVu Sans Mono", "Courier New", monospace'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, (COLS * CELL) / 2, y);
  }

  function visible(state, x, y) {
    // The deep pass (regions 7-9) is dark without a lantern: only the
    // ground near the adventurer shows. With a lantern, or anywhere else,
    // the whole pass reads at a glance.
    if (state.regionOf(x, y) >= 6 && !state.gear.has('lantern')) {
      const dx = x - state.player.x, dy = y - state.player.y;
      return Math.max(Math.abs(dx), Math.abs(dy)) <= DARK_RADIUS;
    }
    return true;
  }

  function drawMap(state) {
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        if (!visible(state, x, y)) {
          cell(x, y, ' ', PALETTE.backdrop);
          continue;
        }
        const t = state.tiles[y][x];
        cell(x, y, t, TILE_COLORS[t] ?? PALETTE.floor);
      }
    }
    for (const it of state.items) {
      if (!visible(state, it.x, it.y)) continue;
      cell(it.x, it.y, it.glyph, ITEM_COLORS[it.kind] ?? PALETTE.item);
    }
    for (const e of state.enemies) {
      if (!visible(state, e.x, e.y)) continue;
      cell(e.x, e.y, e.glyph, ENEMY_COLORS[e.glyph] ?? PALETTE.text);
    }
    cell(state.player.x, state.player.y, '@', PALETTE.player);
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(HUD_X * CELL, 0, HUD_W * CELL, ROWS * CELL);
    ctx.fillStyle = PALETTE.border;
    ctx.fillRect((HUD_X - 1) * CELL, 0, 2, ROWS * CELL);
    let y = 1;
    const line = (str, color, bold) => {
      text(HUD_X + 1, y, str.slice(0, HUD_W - 1), color ?? PALETTE.text, bold);
      y += 1;
    };
    const blank = () => { y += 1; };
    line('WHEN THE MOUNTAIN', PALETTE.warn, true);
    line('CALLS · an ASCII game', PALETTE.muted);
    blank();
    line(`SEED  ${state.seed}`, PALETTE.text);
    line(`REGION ${state.region + 1} / 9`, PALETTE.text);
    line(REGION_NAMES[state.region], PALETTE.muted);
    blank();
    line('QUEST', PALETTE.warn, true);
    for (const l of wrap(state.quest.short, HUD_W - 1)) line(l, PALETTE.text);
    line(state.questDone ? 'DONE — return to camp' : 'in progress…', state.questDone ? PALETTE.good : PALETTE.muted);
    blank();
    line('CLUE', PALETTE.warn, true);
    if (state.clueRead) {
      for (const l of wrap(state.clueText(), HUD_W - 1)) line(l, PALETTE.clue);
    } else {
      line('Not found yet.', PALETTE.muted);
      line('Seek the carved', PALETTE.muted);
      line('stone (Region 3).', PALETTE.muted);
    }
    blank();
    line('GEAR', PALETTE.warn, true);
    const gear = ['rope', 'lantern', 'crampons', 'charm'];
    for (const g of gear) {
      line(`${state.gear.has(g) ? '[x]' : '[ ]'} ${g}`, state.gear.has(g) ? PALETTE.good : PALETTE.muted);
    }
    line(`rations x${state.rations}  (E to eat)`, PALETTE.text);
    blank();
    const hpBar = Math.round((state.player.hp / PLAYER_HP) * 10);
    line(`HP ${state.player.hp}/${PLAYER_HP} ${'#'.repeat(hpBar)}${'-'.repeat(10 - hpBar)}`, state.player.hp <= 8 ? PALETTE.bad : PALETTE.good);
    line(`TURNS ${state.turns}   KILLS ${state.kills}`, PALETTE.text);
    if (state.changed) {
      blank();
      line('THE PASS HAS', PALETTE.bad, true);
      line('CHANGED', PALETTE.bad, true);
      line('Old trail sealed;', PALETTE.muted);
      line('a goat track', PALETTE.muted);
      line('opened below.', PALETTE.muted);
    }
    blank();
    line('Move: arrows / WASD', PALETTE.muted);
    line('Wait: . or Space', PALETTE.muted);
    line('Eat: E   Pause: P', PALETTE.muted);
    y = ROWS - 3;
    line('Art: original ASCII.', PALETTE.muted);
    line('No external assets.', PALETTE.muted);
    line('A game by make.fun', PALETTE.muted);
  }

  function drawLog(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, LOG_Y * CELL, MAP_W * CELL, LOG_ROWS * CELL);
    ctx.fillStyle = PALETTE.border;
    ctx.fillRect(0, LOG_Y * CELL, MAP_W * CELL, 2);
    const lines = state.log.slice(-LOG_ROWS);
    lines.forEach((msg, i) => {
      text(1, LOG_Y + 1 + i, msg.slice(0, MAP_W - 2), i === lines.length - 1 ? PALETTE.text : PALETTE.muted);
    });
  }

  function drawTitle(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    centred(90, 'WHEN THE MOUNTAIN CALLS', '#fbbf24', 44, true);
    centred(150, 'an ASCII roguelike in nine regions', PALETTE.muted, 20);
    centred(220, 'Seed ' + state.seed + '  —  ' + state.quest.name, PALETTE.text, 22, true);
    const detail = wrap(state.quest.detail, 64);
    detail.forEach((l, i) => centred(268 + i * 28, l, PALETTE.text, 18));
    centred(380, 'Climb from Pine Gate camp to the Summit.', PALETTE.muted, 18);
    centred(410, 'Read the carved stone. Mind your gear: rope spans the', PALETTE.muted, 18);
    centred(440, 'chasm, a lantern lights the dark, crampons hold the ice.', PALETTE.muted, 18);
    centred(500, 'Arrows / WASD to move  ·  bump a foe to fight  ·  . to wait', PALETTE.text, 18);
    centred(530, 'E eats rations  ·  P pauses  ·  death ends the run', PALETTE.text, 18);
    centred(600, 'Press SPACE or ENTER to climb', PALETTE.good, 22, true);
    centred(680, 'Art: original ASCII — no external assets.', PALETTE.muted, 14);
  }

  function drawOver(state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    const won = state.outcome === 'won';
    centred(120, won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', won ? '#4ade80' : '#f87171', 40, true);
    centred(180, won ? 'You made it back to Pine Gate camp.' : `You died — ${state.deathCause}.`, PALETTE.text, 22);
    centred(240, `Quest: ${state.quest.name} — ${won ? 'COMPLETE' : state.questDone ? 'done, but the return failed' : 'unfinished'}`, PALETTE.text, 20);
    centred(300, `Seed ${state.seed}   ·   Region ${state.region + 1} of 9   ·   ${state.turns} turns   ·   ${state.kills} foes slain`, PALETTE.muted, 20);
    centred(340, `Gear carried: ${[...state.gear].join(', ') || 'none'}${state.clueRead ? '   ·   clue found' : '   ·   clue never found'}`, PALETTE.muted, 20);
    if (state.changed) centred(380, 'The pass changed on the way back — avalanche, goat track, stirred wolves.', PALETTE.warn, 18);
    centred(460, 'Press N for a new mountain (new seed), or R to climb this one again', PALETTE.good, 20, true);
    centred(640, 'Art: original ASCII — no external assets. A game by make.fun', PALETTE.muted, 14);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(13, 15, 20, 0.72)';
    ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    centred(360, 'PAUSED', PALETTE.text, 44, true);
    centred(410, 'Press P or Space to keep climbing', PALETTE.muted, 18);
  }

  return {
    draw(state, screen) {
      ctx.clearRect(0, 0, COLS * CELL, ROWS * CELL);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
      ctx.font = `${CELL}px ${'"DejaVu Sans Mono", "Courier New", monospace'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (screen === 'title') { drawTitle(state); return; }
      if (screen === 'over') { drawOver(state); return; }
      drawMap(state);
      drawHud(state);
      drawLog(state);
      if (screen === 'paused') drawPaused();
    },
  };
}
