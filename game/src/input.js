// Keyboard input. Held keys are not needed — this is a turn-based game,
// so every press is one turn. One-shot presses (start, pause, eat, new
// game) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_NEW = 8;
export const ACTION_RETRY = 16;

/** A movement key: [dx, dy], or null for any other key. */
const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  KeyH: [-1, 0], KeyJ: [0, 1], KeyK: [0, -1], KeyL: [1, 0],
  KeyY: [-1, -1], KeyU: [1, -1], KeyB: [-1, 1], KeyN: [1, 1],
};
const WAIT = new Set(['Period', 'Space', 'NumpadDecimal']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput() {
  let move = null;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (MOVES[event.code]) {
      if (!event.repeat) move = MOVES[event.code];
    } else if (WAIT.has(event.code)) {
      if (!event.repeat) {
        move = [0, 0];
        // Space also confirms on the title and pause screens; in play it
        // is just a wait, and the confirm flag is ignored there.
        if (event.code === 'Space') actions |= ACTION_CONFIRM;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (event.code === 'KeyN') {
      if (!event.repeat) actions |= ACTION_NEW;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RETRY;
    } else {
      return;
    }
    event.preventDefault();
  });

  return {
    /** The next queued move, or null. */
    takeMove() {
      const taken = move;
      move = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
