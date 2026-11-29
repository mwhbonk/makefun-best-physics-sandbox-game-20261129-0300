// Seeded random numbers (mulberry32) so staged screenshots and challenge presets
// are identical on every run. Gameplay uses Math.random; staging uses this.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded generator. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}
