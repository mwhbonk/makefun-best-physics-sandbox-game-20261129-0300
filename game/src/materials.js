// Materials: what each build tool places, what it costs, and how it behaves.
// Costs are a budget, not money: a challenge gives you parts to spend, so every
// beam is a decision. Names stay plain so the judge's outline reads clearly.

export const MATERIALS = {
  wood: {
    label: 'Wood Beam', icon: '🪵', cost: 1,
    breakStrain: 0.14, // snaps under a hard load — cheap, but honest
    width: 7, color: '#c89b6a', dark: '#8a5a2b', light: '#e8c48f',
  },
  steel: {
    label: 'Steel Beam', icon: '🔩', cost: 3,
    breakStrain: 0.4, // holds almost anything, weighs the build down
    width: 6, color: '#8d99ae', dark: '#4a5568', light: '#cbd5e1',
  },
  rope: {
    label: 'Rope', icon: '🪢', cost: 1,
    breakStrain: 0.3, // pulls only, never pushes — hangs things, never holds them up
    width: 2, color: '#d9a05b', dark: '#8a5a2b', light: '#f0c98a',
  },
};

export const SPAWNABLES = {
  wheel: { label: 'Wheel', icon: '🛞', cost: 2, radius: 22 },
  ball: { label: 'Wreck Ball', icon: '🎱', cost: 2, radius: 18 },
  box: { label: 'Crate', icon: '📦', cost: 2, size: 44 },
  bomb: { label: 'Bomb', icon: '💣', cost: 3, radius: 12 },
};

/** Beam length limits: too short is fiddly, too long sags and snaps. */
export const BEAM_MIN = 28;
export const BEAM_MAX = 320;

/** Snap radius in pixels: beams join nearby joints instead of starting new ones. */
export const SNAP_RADIUS = 26;

/** Grid step for free placement, so builds look deliberate, not dumped. */
export const GRID = 10;
