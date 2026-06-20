/**
 * SeededRNG - Deterministischer Zufallsgenerator für reproduzierbare Universen und Events.
 * Nutzt Mulberry32 Algorithmus für gute Qualität und Geschwindigkeit.
 * Wichtig für Tests und Save/Load (State wird serialisiert).
 */
export class SeededRNG {
  /**
   * @param {string|number} seed - Seed als String oder Number. Wird zu Number gehashed.
   */
  constructor(seed) {
    this.seed = this._hashSeed(seed);
    this.state = this.seed;
  }

  _hashSeed(seed) {
    if (typeof seed === 'number') return seed >>> 0;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Gibt Float [0, 1) zurück.
   */
  next() {
    let t = (this.state += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  nextGaussian(mean = 0, stdDev = 1) {
    let u = 0, v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    return num * stdDev + mean;
  }

  pick(array) {
    if (!array || array.length === 0) return null;
    return array[this.nextInt(0, array.length - 1)];
  }

  shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  serialize() {
    return { seed: this.seed, state: this.state };
  }

  static deserialize(data) {
    const rng = new SeededRNG(data.seed);
    rng.state = data.state;
    return rng;
  }
}