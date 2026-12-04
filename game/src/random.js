// Seeded randomness for the Meridian Survey: one fixed seed gives every
// player the same galaxy, so a screenshot staged from a seed is the same
// frame every time it is taken.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A small helper bag over one seeded stream. */
export function makeRng(seed) {
  const rand = mulberry32(seed);
  return {
    /** Float in [0, 1). */
    next() {
      return rand();
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + rand() * (max - min);
    },
    /** Integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(rand() * (max - min + 1));
    },
    /** One element of `items`. */
    pick(items) {
      return items[Math.floor(rand() * items.length)];
    },
    /** True with probability `p`. */
    chance(p) {
      return rand() < p;
    },
  };
}
