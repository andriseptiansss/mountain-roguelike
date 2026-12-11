// The autopilot: a simple brain that plays the real rules, used to stage
// the screenshot scenes and to prove the game can be won. Each turn it
// picks the nearest objective it can still use — gear, the clue, the quest
// target, then camp — walks it with breadth-first search, and attacks an
// enemy that stands next to it when it can afford the fight.
import { MAP_H, MAP_W } from './config.js';

function key(x, y) {
  return `${x},${y}`;
}

/** Breadth-first search from (sx, sy) over walkable tiles; returns a map of came-from. */
function bfs(world, sx, sy) {
  const came = new Map();
  const queue = [{ x: sx, y: sy }];
  came.set(key(sx, sy), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (came.has(key(nx, ny))) continue;
      if (!world.walkable(nx, ny)) continue;
      came.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return came;
}

/** The first step from the player toward (tx, ty), or null when unreachable. */
function nextStep(world, tx, ty) {
  const { player } = world.state;
  if (player.x === tx && player.y === ty) return null;
  // Search outward from the target: came-from for the player's own tile
  // is the tile one step closer to the target.
  const came = bfs(world, tx, ty);
  const prev = came.get(key(player.x, player.y));
  if (!prev) return null;
  return { dx: prev.x - player.x, dy: prev.y - player.y };
}

/** Where the autopilot wants to go next: an objective, or an adjacent foe. */
function chooseTarget(world) {
  const s = world.state;
  const p = s.player;
  const goals = [];
  if (!s.clueRead) {
    const clue = s.items.find((it) => it.kind === 'clue');
    if (clue) goals.push({ x: clue.x, y: clue.y, weight: 0, kind: 'clue' });
  }
  for (const it of s.items) {
    if (it.kind === 'rope' || it.kind === 'lantern' || it.kind === 'crampons' || it.kind === 'charm') {
      goals.push({ x: it.x, y: it.y, weight: 1, kind: it.kind });
    }
  }
  if (!s.questDone) {
    if (s.questKey === 'relic' || s.questKey === 'curse') {
      const target = s.items.find((it) => it.kind === 'relic' || it.kind === 'idol');
      if (target) goals.push({ x: target.x, y: target.y, weight: 2, kind: target.kind });
    }
    if (s.questKey === 'curse') {
      const idolGone = !s.items.some((it) => it.kind === 'idol');
      if (idolGone && s.gear.has('charm')) goals.push({ x: s.shrine.x, y: s.shrine.y, weight: 2, kind: 'shrine' });
    }
    if (s.questKey === 'beast') {
      const beast = s.enemies.find((e) => e.glyph === 'B');
      if (beast) goals.push({ x: beast.x, y: beast.y, weight: 2, kind: 'beast', foe: true });
    }
  }
  if (s.questDone) goals.push({ x: s.camp.x, y: s.camp.y, weight: 3, kind: 'camp' });
  for (const it of s.items) {
    if (it.kind === 'ration') goals.push({ x: it.x, y: it.y, weight: 4, kind: 'ration' });
  }
  if (goals.length === 0) return null;
  goals.sort((a, b) => {
    const da = Math.abs(a.x - p.x) + Math.abs(a.y - p.y) + a.weight * 30;
    const db = Math.abs(b.x - p.x) + Math.abs(b.y - p.y) + b.weight * 30;
    return da - db;
  });
  return goals[0];
}

// The autopilot commits to one goal until it is reached or gone: re-picking
// every turn flip-flops between two nearly-equal goals and walks in place.
const committed = new WeakMap();

function goalStillThere(world, g) {
  const s = world.state;
  if (g.kind === 'camp') return s.questDone;
  if (g.kind === 'shrine') return s.questKey === 'curse' && !s.questDone && !s.items.some((it) => it.kind === 'idol');
  if (g.kind === 'beast') return s.enemies.some((e) => e.glyph === 'B');
  return s.items.some((it) => it.kind === g.kind && it.x === g.x && it.y === g.y);
}

function committedGoal(world) {
  const s = world.state;
  const p = s.player;
  let g = committed.get(world);
  if (g && (p.x === g.x && p.y === g.y)) g = null;
  if (g && !goalStillThere(world, g)) g = null;
  if (!g) {
    g = chooseTarget(world);
    if (g) committed.set(world, g);
  }
  return g;
}

/** One autopilot turn. Returns false when the run is over. */
export function autopilotTurn(world) {
  const s = world.state;
  if (s.outcome !== 'playing') return false;
  const p = s.player;
  if (s.rations > 0 && p.hp <= 20) {
    if (world.eatRation()) return true;
  }
  // An enemy next to us: fight when we can take the hit, else step away.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const foe = world.enemyAt(p.x + dx, p.y + dy);
    if (!foe) continue;
    if (foe.glyph === 'B' && p.hp <= 14) continue;
    if (p.hp > 10 || foe.glyph === 'g') {
      world.step(dx, dy);
      return true;
    }
    // Too hurt to fight: step away from the foe instead.
    const away = { x: p.x - dx, y: p.y - dy };
    if (world.walkable(away.x, away.y) && !world.enemyAt(away.x, away.y)) {
      world.step(-dx, -dy);
      return true;
    }
    world.step(dx, dy);
    return true;
  }
  const target = committedGoal(world);
  if (!target) {
    world.step(0, 0);
    return true;
  }
  if (target.foe) {
    // Walk up to the beast, then bump it.
    const step = nextStep(world, target.x, target.y);
    if (step) { world.step(step.dx, step.dy); return true; }
    world.step(0, 0);
    return true;
  }
  // Standing on the goal (a shrine, say): wait a turn there.
  if (p.x === target.x && p.y === target.y) {
    world.step(0, 0);
    return true;
  }
  const step = nextStep(world, target.x, target.y);
  if (step) {
    world.step(step.dx, step.dy);
    return true;
  }
  // Unreachable for now (the chasm without rope, say): drop the goal and
  // go for gear instead.
  committed.delete(world);
  const gear = s.items.find((it) => it.kind === 'rope' || it.kind === 'lantern');
  if (gear && !(p.x === gear.x && p.y === gear.y)) {
    const gstep = nextStep(world, gear.x, gear.y);
    if (gstep) { world.step(gstep.dx, gstep.dy); return true; }
  }
  world.step(0, 0);
  return true;
}

/** Play until the run ends or `maxTurns` pass. Returns the outcome. */
export function autoplay(world, maxTurns) {
  for (let i = 0; i < maxTurns; i += 1) {
    if (!autopilotTurn(world)) break;
  }
  return world.state.outcome;
}
