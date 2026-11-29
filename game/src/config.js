// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The two cliffs and the pit floor between them, in world coordinates. */
export const GROUNDS = [
  { x0: -200, x1: 520, y: 620, name: 'west cliff' },
  { x0: 760, x1: 1480, y: 620, name: 'east cliff' },
  { x0: 520, x1: 760, y: 700, name: 'pit floor' },
];

/** The gap the bridge challenge must span. */
export const GAP = { x0: 520, x1: 760, y: 620 };

/** Height the Sky Tower challenge must reach (a star line is drawn here). */
export const STAR_LINE_Y = 220;

/** The ring the Ring Shot challenge must land a ball in. */
export const TARGET_RING = { x: 1060, y: 430, r: 48 };

export const PALETTE = {
  skyTop: '#7ec8e3', skyBottom: '#e8f4f8',
  hillFar: '#8fb996', hillNear: '#6da271',
  cliff: '#8a6f4d', cliffTop: '#5da244', pit: '#6b543a',
  star: '#ffd166', ring: '#ff5964',
};

export const BUDGETS = {
  free: Infinity,
  bridge: 22, // wood 1, steel 3, rope 1, wheel 2 — a truss bridge fits, a solid deck does not
  tower: 26,
  wreck: 8, // balls and bombs only; the tower is already standing
  target: 14,
};

export const PARS = { bridge: 14, tower: 18, wreck: 3, target: 6 }; // cost par for 3 stars
