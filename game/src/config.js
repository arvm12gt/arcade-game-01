// Emberkeeper — tuning constants and palette.
// One job: every number the game balances on lives here, so a balance
// change never touches logic files.

export const VIEW = { w: 1280, h: 720 };
export const HUD_TOP = 64; // top bar height
export const HUD_BOTTOM = 36; // bottom data bar height
export const PLAY_TOP = HUD_TOP;
export const PLAY_BOTTOM = VIEW.h - HUD_BOTTOM;

// The island the lighthouse stands on.
export const ISLAND = { x: 640, y: 386, r: 132, flameR: 104, dangerR: 225 };
// The ring the keeper walks: inner edge at the island shore, outer edge
// in the shallows.
export const WALK = { minR: 158, maxR: 322 };

export const KEEPER = {
  speed: 235, // px per second
  radius: 26, // body collision radius
  beamRange: 350,
  beamHalfAngle: 0.17, // radians; WIDE BEAM adds +30% per stack
  beamDps: 7, // damage per second inside the cone
  fuelMax: 100,
  fuelDrain: 15, // per second while the beam is on
  fuelRegen: 10, // per second while the beam is off
  surgeGain: 26, // surge per second while the beam hurts something
  burstRadius: 430,
  burstDamage: 12,
  pickupR: 26,
};

export const LIVES = 3;

// Wave recipe: how a wave is built from its number.
export function waveRecipe(n) {
  return {
    total: 10 + 5 * n, // wisps to banish before the wave clears
    spawnEvery: Math.max(0.34, 1.05 - 0.055 * n), // seconds between spawns
    burstEvery: n >= 5 ? Math.max(6, 14 - n) : 0, // tide surge interval, 0 = off
    brutes: n >= 3 ? Math.min(1 + Math.floor((n - 3) / 2), 5) : 0,
    splitters: n >= 4 ? Math.min(n - 3, 6) : 0,
    skitterShare: n >= 2 ? Math.min(0.12 + 0.04 * n, 0.45) : 0,
    speed: 26 + 3.2 * n, // base wisp drift speed
  };
}

// Enemy kinds. hp is in beam-seconds (beamDps * seconds to kill).
export const FOE = {
  wisp: { hp: 1, speed: 1.0, score: 100, embers: 1, r: 15, label: 'WISP' },
  skitter: { hp: 1, speed: 2.1, score: 150, embers: 1, r: 12, label: 'SKITTER' },
  brute: { hp: 6, speed: 0.55, score: 500, embers: 5, r: 30, label: 'BRUTE' },
  splitter: { hp: 2, speed: 1.15, score: 200, embers: 2, r: 18, label: 'SPLITTER' },
  mote: { hp: 1, speed: 2.4, score: 50, embers: 0, r: 9, label: 'MOTE' },
};

export const EMBER = {
  life: 16, // seconds before a dropped ember fades
  score: 10,
  fuel: 2,
  foolChance: 0.16, // share of drops that are fool's embers (wave 2+)
  foolFuelCost: 10,
};

// Between-wave shop. Cost is paid in banked embers.
export const SHOP = [
  { id: 'repair', key: '1', name: 'REPAIR WINDOW', cost: 40, max: 3, desc: '+1 lighthouse window (max 3)' },
  { id: 'wide', key: '2', name: 'WIDE BEAM', cost: 30, max: 3, desc: '+30% lantern cone width' },
  { id: 'tank', key: '3', name: 'FUEL TANK', cost: 25, max: 4, desc: '+25 max fuel' },
  { id: 'magnet', key: '4', name: 'EMBER MAGNET', cost: 20, max: 1, desc: 'pickup radius x3 for 90s' },
  { id: 'surge', key: '5', name: 'SURGE CELL', cost: 15, max: 99, desc: 'surge meter filled at once' },
];
export const SHOP_SECONDS = 12;

// Combo: each banish within the window extends the chain.
export const COMBO_WINDOW = 3.0; // seconds
export function comboMult(combo) {
  return 1 + Math.min(combo, 40) / 10; // x1.0 .. x5.0
}
export const BRAVE_MULT = 3; // banish inside the danger ring pays triple
export const BRAVE_R = ISLAND.dangerR;

// Objectives shown on the left panel (per run).
export const OBJECTIVES = [
  { id: 'banish', label: 'BANISH 30 WISPS', target: 30 },
  { id: 'embers', label: 'BANK 60 EMBERS', target: 60 },
  { id: 'clean', label: 'CLEAR A WAVE UNHURT', target: 1 },
];

export const PALETTE = {
  seaDeep: '#06222e',
  sea: '#0a3547',
  seaLight: '#0f4a61',
  foam: '#9fd8e8',
  sand: '#c9a86a',
  sandDark: '#a9854e',
  grass: '#4f9e6a',
  rock: '#5d6b7a',
  stone: '#8b98a8',
  stoneDark: '#5f6b7a',
  amber: '#ffb347',
  ember: '#ffd166',
  emberHot: '#ff7b2f',
  flame: '#ffe9a8',
  pale: '#d9f2ff', // wisp body
  gloom: '#7fe7ff',
  danger: '#ff5a5a',
  ink: '#eaf6ff',
  dim: '#8fb3c4',
  panel: 'rgba(4, 26, 36, 0.82)',
  panelEdge: 'rgba(159, 216, 232, 0.35)',
  keeperCloak: '#1d6f6a',
  keeperTrim: '#ffd166',
};
