export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Frame-rate independent approach: `rate` is how eagerly it closes the distance. */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt)
export const TAU = Math.PI * 2

/** A damped spring. Overshoots when `damping` is below 1, which is what makes machinery feel heavy. */
export class Spring {
  velocity = 0
  constructor(public value: number, public stiffness = 120, public damping = 0.5) {}
  update(target: number, dt: number) {
    // Small steps keep stiff springs stable on slow frames.
    const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps
    for (let i = 0; i < steps; i++) {
      this.velocity += ((target - this.value) * this.stiffness - this.velocity * 2 * this.damping * Math.sqrt(this.stiffness)) * h
      this.value += this.velocity * h
    }
    return this.value
  }
  kick(v: number) { this.velocity += v }
  set(v: number) { this.value = v; this.velocity = 0 }
}

/** The world is the same on every visit; only what moves is random. */
export function rng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Object.assign(next, {
    range: (lo: number, hi: number) => lo + next() * (hi - lo),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!,
    chance: (p: number) => next() < p,
  })
}
export type Rng = ReturnType<typeof rng>

const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
/** Smooth 1D noise, -1 to 1. */
export function wander(t: number, seed = 0) {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f)
  return lerp(hash(i + seed * 57), hash(i + 1 + seed * 57), u) * 2 - 1
}
