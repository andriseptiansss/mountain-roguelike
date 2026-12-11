// Boot and the one loop: the game is turn-based, so each frame just
// takes one queued move (or none) and repaints. The game moves between
// four screens: title, play, paused and game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_EAT, ACTION_NEW, ACTION_PAUSE, ACTION_RETRY,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = 'title';

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and the latest log line.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = 'play';
    announce(`Playing. ${world.state.quest.name}.`);
  }

  function endGame() {
    screen = 'over';
    const s = world.state;
    announce(s.outcome === 'won'
      ? `You won in ${s.turns} turns.`
      : `You died — ${s.deathCause}. ${s.turns} turns.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    const move = input.takeMove();
    if (screen === 'title') {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === 'over') {
      if (actions & ACTION_NEW) {
        // A new mountain: a fresh seed, a fresh quest.
        const fresh = Math.floor(Math.random() * 4294967296);
        window.location.search = `?seed=${fresh}`;
      } else if (actions & ACTION_RETRY) {
        startGame();
      }
    } else if (screen === 'paused') {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = 'play';
        announce('Playing.');
      }
    } else if (screen === 'play') {
      if (actions & ACTION_PAUSE) {
        screen = 'paused';
        announce('Paused.');
      } else if (actions & ACTION_EAT) {
        if (world.eatRation()) announce(world.state.log[world.state.log.length - 1]);
      } else if (move) {
        const before = world.state.turns;
        world.step(move[0], move[1]);
        if (world.state.turns !== before) {
          announce(world.state.log[world.state.log.length - 1] ?? '');
        }
        if (world.state.outcome !== 'playing') endGame();
      }
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting foes act unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space or Enter to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
