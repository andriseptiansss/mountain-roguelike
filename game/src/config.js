// Every tuning number and colour in one place. The screen is a fixed
// 1280x720 logical area drawn as an 80x45 grid of 16px monospace cells;
// the renderer scales it to the window, so no rule below depends on the
// screen size. The map takes the left 56 columns and the top 40 rows;
// the HUD takes the right 24 columns; the message log takes the bottom
// 5 rows of the map area.
export const COLS = 80;
export const ROWS = 45;
export const CELL = 16;

export const MAP_W = 56;
export const MAP_H = 40;
export const HUD_X = 57;
export const HUD_W = 23;
export const LOG_Y = 40;
export const LOG_ROWS = 5;

// The pass is nine regions in a 3x3 grid. Each region is a zone of the
// map with one room inside it; corridors join the room centres.
export const REGION_COLS = [0, 19, 38];
export const REGION_ROWS = [0, 13, 27];
export const REGION_W = [19, 19, 18];
export const REGION_H = [13, 14, 13];

export const REGION_NAMES = [
  'Pine Gate', 'Goat Trail', 'Old Shrine',
  'Scree Slope', 'Wind Gap', 'Frozen Lake',
  'Dark Hollow', 'Ice Stair', 'The Summit',
];

export const PLAYER_HP = 40;
export const PLAYER_ATK = 6;

// A step onto ice ('~') without crampons slips half the time and hurts.
export const ICE_SLIP_CHANCE = 0.5;
export const ICE_SLIP_DAMAGE = 1;

// Sight radius in the deep pass (regions 7-9) without a lantern.
export const DARK_RADIUS = 4;
export const LIT_RADIUS = 11;

// Enemies, by glyph: name, hit points, attack, how far they notice you.
export const ENEMIES = {
  g: { name: 'mountain goat', hp: 6, atk: 1, sight: 5 },
  w: { name: 'grey wolf', hp: 10, atk: 2, sight: 6 },
  W: { name: 'rock wraith', hp: 14, atk: 3, sight: 6 },
  B: { name: 'the Mountain Beast', hp: 30, atk: 5, sight: 8 },
};

export const RATION_HEAL = 10;

export const PALETTE = {
  backdrop: '#0d0f14',
  wall: '#6b7280',
  floor: '#9aa3b2',
  scree: '#7d7468',
  pine: '#3f7a4e',
  boulder: '#8a8f98',
  chasm: '#3b82f6',
  ice: '#7dd3fc',
  camp: '#f2c94c',
  shrine: '#e879f9',
  clue: '#facc15',
  item: '#4ade80',
  relic: '#fbbf24',
  rubble: '#57534e',
  player: '#fde047',
  goat: '#d6d3d1',
  wolf: '#a8a29e',
  wraith: '#c084fc',
  beast: '#ef4444',
  panel: '#171a21',
  border: '#2e3442',
  text: '#e8ebf0',
  muted: '#8b93a3',
  good: '#4ade80',
  bad: '#f87171',
  warn: '#fbbf24',
};

export const FONT = '"DejaVu Sans Mono", "Courier New", monospace';
