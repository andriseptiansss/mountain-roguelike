// The mountain: generation, rules and state, with no drawing and no
// browser in it. A seeded pass of nine connected regions, one quest per
// seed, gear that gates danger, and a pass that changes on the way back.
//
// Tiles: '#' rock, '.' trail, ',' scree, 'T' pine, 'o' boulder,
// '~' ice, '=' chasm, 'A' avalanche rubble, '^' shrine, 'C' base camp.
import {
  ENEMIES, ICE_SLIP_CHANCE, ICE_SLIP_DAMAGE, MAP_H, MAP_W,
  PLAYER_ATK, PLAYER_HP, RATION_HEAL, REGION_COLS, REGION_H,
  REGION_NAMES, REGION_ROWS, REGION_W,
} from './config.js';
import { pick, rollInt } from './random.js';

export const QUESTS = {
  relic: {
    name: 'Recover the Relic',
    short: 'Recover the Sun Relic',
    detail: 'Take the Sun Relic from the Summit shrine (Region 9), then return to Pine Gate camp.',
    target: 'the Sun Relic',
  },
  curse: {
    name: 'Break the Curse',
    short: 'Break the mountain curse',
    detail: 'Carry the cursed idol and the charm to the Summit shrine (Region 9), break the curse, then return to camp.',
    target: 'the cursed idol',
  },
  beast: {
    name: 'Drive Out the Beast',
    short: 'Drive out the Mountain Beast',
    detail: 'Slay the Mountain Beast at the Summit (Region 9), then return to Pine Gate camp.',
    target: 'the Mountain Beast',
  },
};

export const GEAR_NAMES = {
  rope: 'rope', lantern: 'lantern', crampons: 'crampons', charm: 'charm',
};
const GEAR_GLYPH = { rope: 'r', lantern: 'l', crampons: 'c', charm: 'h' };

// Corridor links between regions: a snake through all nine, plus two
// loops, so there is always more than one way through the pass.
const LINKS = [[0, 1], [1, 2], [2, 5], [5, 8], [8, 7], [7, 6], [6, 3], [3, 4], [4, 1], [4, 7]];

function regionOf(x, y) {
  for (let r = 0; r < 9; r += 1) {
    const c = r % 3, row = Math.floor(r / 3);
    if (x >= REGION_COLS[c] && x < REGION_COLS[c] + REGION_W[c]
      && y >= REGION_ROWS[row] && y < REGION_ROWS[row] + REGION_H[row]) return r;
  }
  return 0;
}

function regionCentre(r) {
  const c = r % 3, row = Math.floor(r / 3);
  return {
    x: REGION_COLS[c] + Math.floor(REGION_W[c] / 2),
    y: REGION_ROWS[row] + Math.floor(REGION_H[row] / 2),
  };
}

export function createWorld(random, seed) {
  const questKey = ['relic', 'curse', 'beast'][seed % 3];
  const quest = QUESTS[questKey];
  const tiles = [];
  const items = [];
  const enemies = [];
  const corridors = [];
  const state = {
    seed, questKey, quest, tiles, items, enemies,
    player: { x: 0, y: 0, hp: PLAYER_HP },
    gear: new Set(), rations: 0,
    clueRead: false, questDone: false, changed: false,
    turns: 0, kills: 0, outcome: 'playing', deathCause: '',
    log: [], camp: { x: 0, y: 0 }, shrine: { x: 0, y: 0 },
    region: 0,
  };

  // The renderer reads these off state directly.
  state.regionOf = regionOf;
  state.clueText = clueText;

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function carveRoom(r) {
    const c = r % 3, row = Math.floor(r / 3);
    const x0 = REGION_COLS[c] + 1 + rollInt(random, 2);
    const y0 = REGION_ROWS[row] + 1 + rollInt(random, 2);
    const w = REGION_W[c] - 2 - rollInt(random, 3);
    const h = REGION_H[row] - 2 - rollInt(random, 2);
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) tiles[y][x] = '.';
    }
    return { x: x0 + Math.floor(w / 2), y: y0 + Math.floor(h / 2), x0, y0, w, h };
  }

  function carveCorridor(a, b) {
    const path = [];
    let x = a.x, y = a.y;
    while (x !== b.x) {
      tiles[y][x] = '.';
      path.push({ x, y });
      x += x < b.x ? 1 : -1;
    }
    while (y !== b.y) {
      tiles[y][x] = '.';
      path.push({ x, y });
      y += y < b.y ? 1 : -1;
    }
    tiles[y][x] = '.';
    path.push({ x, y });
    return path;
  }

  function freeFloor(r, avoid) {
    const room = rooms[r];
    for (let tries = 0; tries < 60; tries += 1) {
      const x = room.x0 + rollInt(random, room.w);
      const y = room.y0 + rollInt(random, room.h);
      if (tiles[y][x] !== '.') continue;
      if (avoid && avoid.x === x && avoid.y === y) continue;
      if (items.some((it) => it.x === x && it.y === y)) continue;
      if (enemies.some((e) => e.x === x && e.y === y)) continue;
      return { x, y };
    }
    return { x: room.x, y: room.y };
  }

  function placeItem(kind, glyph, r) {
    const spot = freeFloor(r);
    items.push({ x: spot.x, y: spot.y, glyph, kind });
    return spot;
  }

  function placeEnemy(glyph, r) {
    const spot = freeFloor(r);
    const base = ENEMIES[glyph];
    enemies.push({ x: spot.x, y: spot.y, glyph, name: base.name, hp: base.hp, atk: base.atk, sight: base.sight });
  }

  const rooms = [];
  function reset() {
    for (let y = 0; y < MAP_H; y += 1) {
      tiles[y] = [];
      for (let x = 0; x < MAP_W; x += 1) tiles[y][x] = '#';
    }
    items.length = 0;
    enemies.length = 0;
    corridors.length = 0;
    rooms.length = 0;
    for (let r = 0; r < 9; r += 1) rooms.push(carveRoom(r));
    for (const [a, b] of LINKS) corridors.push({ a, b, path: carveCorridor(rooms[a], rooms[b]) });

    // The chasm: three tiles of the Ice Stair -> Summit corridor.
    const climb = corridors.find((c) => (c.a === 7 && c.b === 8) || (c.a === 8 && c.b === 7));
    const mid = Math.floor(climb.path.length / 2);
    for (let i = -1; i <= 1; i += 1) {
      const t = climb.path[mid + i];
      tiles[t.y][t.x] = '=';
    }
    // The Frozen Lake (region 6) is sheet ice; the Ice Stair (region 8)
    // has an icy patch too.
    for (let i = 0; i < 14; i += 1) {
      const spot = freeFloor(5);
      tiles[spot.y][spot.x] = '~';
    }
    for (let i = 0; i < 6; i += 1) {
      const spot = freeFloor(7);
      tiles[spot.y][spot.x] = '~';
    }
    // Scree and pines for texture — never on a corridor, where one
    // blocking tile would cut the pass in two.
    const corridorTiles = new Set();
    for (const c of corridors) {
      for (const t of c.path) corridorTiles.add(`${t.x},${t.y}`);
    }
    for (let i = 0; i < 26; i += 1) {
      const x = rollInt(random, MAP_W), y = rollInt(random, MAP_H);
      if (tiles[y][x] === '.' && !corridorTiles.has(`${x},${y}`)) tiles[y][x] = random() < 0.5 ? ',' : 'T';
    }
    for (let i = 0; i < 8; i += 1) {
      const x = rollInt(random, MAP_W), y = rollInt(random, MAP_H);
      if (tiles[y][x] === '.' && !corridorTiles.has(`${x},${y}`)) tiles[y][x] = 'o';
    }

    // Base camp in Pine Gate, shrine on the Summit.
    state.camp = { x: rooms[0].x, y: rooms[0].y };
    tiles[state.camp.y][state.camp.x] = 'C';
    state.shrine = { x: rooms[8].x0 + rooms[8].w - 1, y: rooms[8].y0 };
    tiles[state.shrine.y][state.shrine.x] = '^';

    // The true clue, gear, rations and the quest target.
    placeItem('clue', '?', 2);
    placeItem('rope', GEAR_GLYPH.rope, 3);
    placeItem('lantern', GEAR_GLYPH.lantern, 4);
    placeItem('crampons', GEAR_GLYPH.crampons, 5);
    placeItem('charm', GEAR_GLYPH.charm, 6);
    for (const r of [1, 2, 3, 5, 6, 7]) placeItem('ration', '%', r);
    if (questKey === 'relic') placeItem('relic', '*', 8);
    if (questKey === 'curse') placeItem('idol', '*', 8);

    // The pass's inhabitants.
    placeEnemy('g', 1); placeEnemy('g', 2);
    placeEnemy('w', 3); placeEnemy('w', 4);
    placeEnemy('w', 6); placeEnemy('W', 6);
    placeEnemy('W', 7); placeEnemy('w', 7);
    if (questKey === 'beast') {
      const spot = freeFloor(8, state.shrine);
      const base = ENEMIES.B;
      enemies.push({ x: spot.x, y: spot.y, glyph: 'B', name: base.name, hp: base.hp, atk: base.atk, sight: base.sight });
    } else {
      placeEnemy('W', 8);
    }

    state.player.x = state.camp.x;
    state.player.y = state.camp.y + 1;
    if (tiles[state.player.y][state.player.x] !== '.') tiles[state.player.y][state.player.x] = '.';
    state.player.hp = PLAYER_HP;
    state.gear = new Set();
    state.rations = 0;
    state.clueRead = false;
    state.questDone = false;
    state.changed = false;
    state.turns = 0;
    state.kills = 0;
    state.outcome = 'playing';
    state.deathCause = '';
    state.log = [];
    state.region = 0;
    log(`Seed ${seed} — ${quest.name}. ${quest.detail}`);
    log('Find the carved stone. It tells the truth about the Summit.');
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
    return tiles[y][x];
  }

  function enemyAt(x, y) {
    return enemies.find((e) => e.x === x && e.y === y) ?? null;
  }

  function walkable(x, y) {
    const t = tileAt(x, y);
    if (t === '#' || t === 'T' || t === 'o' || t === 'A') return false;
    if (t === '=' && !state.gear.has('rope')) return false;
    return true;
  }

  function clueText() {
    if (questKey === 'curse') return 'The stone reads: "The cursed idol sleeps at the Summit shrine, past the chasm. Bring rope, a lantern for the dark, and the charm to break it."';
    if (questKey === 'beast') return 'The stone reads: "The Beast dens at the Summit, past the chasm. Bring rope, and a lantern for the dark."';
    return 'The stone reads: "The Sun Relic sleeps at the Summit shrine, past the chasm. Bring rope, and a lantern for the dark."';
  }

  /** The mountain answers the finished quest: the old trail is sealed and a new one opens. */
  function triggerChange() {
    if (state.changed) return;
    state.changed = true;
    // Avalanche seals three tiles of the Old Shrine -> Frozen Lake trail.
    const old = corridors.find((c) => (c.a === 2 && c.b === 5) || (c.a === 5 && c.b === 2));
    let sealed = 0;
    for (const t of old?.path ?? []) {
      if (sealed >= 3) break;
      if (tiles[t.y][t.x] === '.' && !enemyAt(t.x, t.y)
        && !(state.player.x === t.x && state.player.y === t.y)
        && !items.some((it) => it.x === t.x && it.y === t.y)) {
        tiles[t.y][t.x] = 'A';
        sealed += 1;
      }
    }
    // A goat track opens: a new corridor from the Ice Stair to the Shrine.
    corridors.push({ a: 7, b: 2, path: carveCorridor(rooms[7], rooms[2]) });
    // The noise stirs the pass: two wolves slip in behind, in the Shrine
    // region, and the old trail is gone — the way back is a new route.
    for (let i = 0; i < 2; i += 1) {
      const spot = freeFloor(2);
      const base = ENEMIES.w;
      enemies.push({ x: spot.x, y: spot.y, glyph: 'w', name: base.name, hp: base.hp, atk: base.atk, sight: base.sight });
    }
    log('THE MOUNTAIN ANSWERS: an avalanche seals the old trail — a goat track opens below. The pass has changed.');
  }

  function pickup() {
    const idx = items.findIndex((it) => it.x === state.player.x && it.y === state.player.y);
    if (idx === -1) return;
    const it = items[idx];
    items.splice(idx, 1);
    if (it.kind === 'clue') {
      state.clueRead = true;
      log(clueText());
      return;
    }
    if (it.kind === 'ration') {
      state.rations += 1;
      log('Picked up trail rations. Press E to eat one.');
      return;
    }
    if (it.kind === 'relic') {
      state.questDone = true;
      log('You lift the Sun Relic. It is warm as a coal. Now get back to camp — alive.');
      triggerChange();
      return;
    }
    if (it.kind === 'idol') {
      log('You take the cursed idol. It whispers. The shrine is the place to end it.');
      return;
    }
    state.gear.add(it.kind);
    log(`Picked up ${GEAR_NAMES[it.kind]}.`);
  }

  function checkShrine() {
    if (tileAt(state.player.x, state.player.y) !== '^') return;
    if (questKey === 'curse' && !state.questDone
      && items.every((it) => it.kind !== 'idol')
      && state.gear.has('charm')) {
      state.questDone = true;
      log('You set the idol on the shrine and raise the charm. The curse breaks like ice. Now get back to camp.');
      triggerChange();
    }
  }

  function attack(enemy) {
    const dmg = PLAYER_ATK + rollInt(random, 3);
    enemy.hp -= dmg;
    log(`You hit the ${enemy.name} for ${dmg}.`);
    if (enemy.hp <= 0) {
      enemies.splice(enemies.indexOf(enemy), 1);
      state.kills += 1;
      log(`The ${enemy.name} falls.`);
      if (enemy.glyph === 'B') {
        state.questDone = true;
        log('The Mountain Beast is driven out. The pass is quiet. Now get back to camp — alive.');
        triggerChange();
      }
    }
  }

  function enemiesAct() {
    for (const e of [...enemies]) {
      if (state.outcome !== 'playing') return;
      const dx = state.player.x - e.x, dy = state.player.y - e.y;
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist === 1) {
        const dmg = e.atk + rollInt(random, 3);
        state.player.hp -= dmg;
        log(`The ${e.name} hits you for ${dmg}.`);
        if (state.player.hp <= 0) {
          state.player.hp = 0;
          state.outcome = 'dead';
          state.deathCause = `slain by ${e.name === 'the Mountain Beast' ? 'the Mountain Beast' : `a ${e.name}`}`;
        }
        continue;
      }
      let step = null;
      if (dist <= e.sight) {
        const options = [];
        if (dx !== 0) options.push({ x: e.x + Math.sign(dx), y: e.y });
        if (dy !== 0) options.push({ x: e.x, y: e.y + Math.sign(dy) });
        for (const o of options) {
          if (walkable(o.x, o.y) && !enemyAt(o.x, o.y)
            && !(state.player.x === o.x && state.player.y === o.y)) { step = o; break; }
        }
      } else if (random() < 0.25) {
        const o = { x: e.x + pick(random, [-1, 0, 1]), y: e.y + pick(random, [-1, 0, 1]) };
        if (walkable(o.x, o.y) && !enemyAt(o.x, o.y)
          && !(state.player.x === o.x && state.player.y === o.y)) step = o;
      }
      if (step) { e.x = step.x; e.y = step.y; }
    }
  }

  /**
   * One keyboard turn. (dx, dy) moves, (0, 0) waits. Returns true when
   * the turn was spent (a move, a wait, or an attack).
   */
  function step(dx, dy) {
    if (state.outcome !== 'playing') return false;
    const nx = state.player.x + dx, ny = state.player.y + dy;
    if (dx !== 0 || dy !== 0) {
      const foe = enemyAt(nx, ny);
      if (foe) {
        attack(foe);
      } else if (tileAt(nx, ny) === '=' && !state.gear.has('rope')) {
        log('The chasm yawns below. A rope would span it.');
        return false;
      } else if (tileAt(nx, ny) === '~' && !state.gear.has('crampons') && random() < ICE_SLIP_CHANCE) {
        state.player.hp -= ICE_SLIP_DAMAGE;
        log('You slip on the ice and go down hard (-1 HP). Crampons would hold you.');
        if (state.player.hp <= 0) {
          state.player.hp = 0;
          state.outcome = 'dead';
          state.deathCause = 'lost to the ice';
        }
        state.turns += 1;
        enemiesAct();
        return true;
      } else if (!walkable(nx, ny)) {
        return false;
      } else {
        state.player.x = nx;
        state.player.y = ny;
        pickup();
      }
    }
    state.turns += 1;
    state.region = regionOf(state.player.x, state.player.y);
    checkShrine();
    if (state.outcome === 'playing') enemiesAct();
    if (state.outcome === 'playing' && state.questDone
      && state.player.x === state.camp.x && state.player.y === state.camp.y) {
      state.outcome = 'won';
      log('You reach Pine Gate camp. The mountain lets you go. The run is won.');
    }
    return true;
  }

  /** Eat one ration: +8 HP, up to the starting 30. */
  function eatRation() {
    if (state.outcome !== 'playing' || state.rations <= 0) return false;
    if (state.player.hp >= PLAYER_HP) return false;
    state.rations -= 1;
    state.player.hp = Math.min(PLAYER_HP, state.player.hp + RATION_HEAL);
    log(`You eat trail rations. (+${RATION_HEAL} HP)`);
    state.turns += 1;
    enemiesAct();
    return true;
  }

  reset();
  return { state, reset, step, eatRation, tileAt, enemyAt, walkable, regionOf, clueText, triggerChange };
}
