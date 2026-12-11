// The screenshot scenes behind ?shot=start|play|return|end. Each one
// plays the real rules forward from a fresh world, steered by the same
// autopilot a player could follow, so every frame is what a real game
// looks like and the same seed always gives the same frame.
//
// start:  the title screen, the quest this seed sets.
// play:   mid-climb — the autopilot has read the clue, carries gear, and
//         stands next to a wolf in an ordinary encounter.
// return: the way back — the quest is done, the pass has changed
//         (avalanche rubble, the new goat track, stirred wolves).
// end:    the run's end — the autopilot plays to the outcome.
import { autoplay, autopilotTurn } from './ai.js';

const PLAY_TURNS = 150;

/**
 * Stage the play scene in two phases: first gather at least two pieces
 * of gear (so the HUD shows gear shaping the run), then play on until a
 * foe stands next to the player — an ordinary encounter with a real
 * choice: fight it, or step away.
 */
function turnsToEncounter(world) {
  for (let i = 0; i < PLAY_TURNS; i += 1) {
    if (!autopilotTurn(world)) return false;
    const s = world.state;
    if (s.outcome !== 'playing' || s.questDone) return false;
    if (s.gear.size >= 2) break;
  }
  for (let i = 0; i < PLAY_TURNS; i += 1) {
    if (!autopilotTurn(world)) break;
    const s = world.state;
    if (s.outcome !== 'playing' || s.questDone) break;
    const p = s.player;
    const near = s.enemies.some((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
    if (near && s.clueRead) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    turnsToEncounter(world);
    return { screen: 'play' };
  }
  if (name === 'return') {
    // Play until the quest is done (the pass changes), then walk back
    // a few turns so the changed pass is on screen.
    for (let i = 0; i < 800 && !world.state.questDone; i += 1) {
      if (!autopilotTurn(world)) break;
    }
    for (let i = 0; i < 8 && world.state.outcome === 'playing'; i += 1) {
      autopilotTurn(world);
    }
    return { screen: 'play' };
  }
  if (name === 'end') {
    autoplay(world, 1200);
    return { screen: world.state.outcome === 'playing' ? 'play' : 'over' };
  }
  return { screen: 'title' };
}
