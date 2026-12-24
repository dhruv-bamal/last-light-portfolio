import * as THREE from 'three'
import { rng } from '../core/math'
import type { MaterialName, Materials } from '../engine/materials'
import { Batch, box, type P2, ring, round, rubble, sweep, tube } from './geometry'
import type { Path } from './path'

export type Place = (s: number, y: number, d: number, ry?: number, rx?: number, rz?: number, scale?: number | [number, number, number]) => THREE.Matrix4
export type Layer = 'play' | 'far' | 'near'
export interface Put { ry?: number; rx?: number; rz?: number; scale?: number | [number, number, number]; tint?: THREE.ColorRepresentation; layer?: Layer }
export const HALF = Math.PI / 2
/** Floors reach this far towards the camera, which stands well back on tall screens. */
export const FRONT = 24

/** The set builder's hands: everything is placed by where it is along the path. */
export function kit(materials: Materials, path: Path, seed: number) {
  const batch = new Batch(materials.all), r = rng(seed)
  const at: Place = (s, y, d, ry, rx, rz, scale) => path.frame(s, y, d, ry, rx, rz, scale)
  const p = (s: number, y: number, d: number) => path.point(s, y, d)
  const put = (m: MaterialName, g: THREE.BufferGeometry, s: number, y: number, d: number, o: Put = {}) =>
    batch.add(m, g, at(s, y, d, o.ry, o.rx, o.rz, o.scale), { s, ...(o.tint !== undefined ? { tint: o.tint } : {}), ...(o.layer ? { layer: o.layer } : {}) })
  /** A cross-section carried along the path, cut into stretches so distant parts can be skipped. */
  const run = (m: MaterialName, section: P2[], s0: number, s1: number, o: { tint?: THREE.ColorRepresentation; layer?: Layer; open?: boolean; round?: boolean; y?: (s: number) => number } = {}) => {
    for (let a = s0; a < s1 - 0.01;) {
      const b = Math.min(s1, (Math.floor(a / 24 + 1e-6) + 1) * 24)
      batch.add(m, sweep(path, section, a, b, { closed: !o.open, step: 1.2, caps: [a === s0, b === s1], ...(o.round ? { round: true } : {}), ...(o.y ? { y: o.y } : {}) }), null, { s: a + 0.01, ...(o.tint !== undefined ? { tint: o.tint } : {}), ...(o.layer ? { layer: o.layer } : {}) })
      a = b
    }
  }
  const pipe = (m: MaterialName, d: number, y: number, radius: number, s0: number, s1: number, o: { tint?: number; layer?: Layer; every?: number } = {}) => {
    run(m, round(d, y, radius), s0, s1, { round: true, ...o })
    for (let s = s0 + 1.1; s < s1; s += o.every ?? 3.1) put('steel', ring(radius + 0.02, 0.05, 0.12, 18), s, y, d, { rz: HALF, ...(o.layer ? { layer: o.layer } : {}) })
  }
  const debris = (s0: number, s1: number, y: number, d0: number, d1: number, count: number, size = 0.13) => {
    for (let i = 0; i < count; i++) { const k = size * (0.3 + r() ** 2 * 1.5); put('concrete', rubble(k, r), r.range(s0, s1), y + k * 0.25, r.range(d0, d1), { ry: r() * 6, rz: r() * 0.6 }) }
  }
  /** The torn edge of a floor: slabs hanging on by their steel. `side` 1 if the hole is further along. */
  const torn = (s: number, y: number, d0: number, d1: number, side: 1 | -1, depth: number) => {
    put('concrete', box(0.8, depth, FRONT - d0, 0.02), s - side * 0.41, y - depth / 2 - 0.02, (d0 + FRONT) / 2, { tint: 0x8d8f8c })
    for (let d = d0 + 0.3; d < d1; d += r.range(0.5, 1.1)) {
      // A few big slabs that tilted as they broke, small crumbs between them.
      // Where the robot may fall, nothing reaches out into the hole.
      const clear = Math.abs(d) < 1.3, big = r.chance(0.35) && !clear, w = big ? r.range(0.7, 1.5) : r.range(0.15, 0.5), t = big ? r.range(0.2, 0.34) : r.range(0.1, 0.4)
      if (big) put('concrete', box(w, t, r.range(0.5, 1.3), 0.03), s + side * (w * 0.5 - r.range(0.2, 0.7)), y - t * 0.55 - 0.05, d, { ry: r.range(-0.5, 0.5), rx: r.range(-0.12, 0.12), rz: -side * r.range(0.05, 0.3) })
      else put('concrete', rubble(0.5, r), s - side * (clear ? w / 2 + 0.05 : r.range(0, 0.25)), y - t * 0.8 - r() * 0.5, d, { ry: r() * 6, rz: r(), scale: [w, t, r.range(0.2, 0.6)] })
      if (r.chance(0.75) && !clear) {
        const reach = r.range(0.25, 1.0)
        batch.add('steel', tube([p(s - side * 0.1, y - 0.13, d), p(s + side * reach * 0.5, y - 0.12 - r() * 0.1, d + r.range(-0.1, 0.1)), p(s + side * reach, y - 0.2 - r() * 0.55, d + r.range(-0.25, 0.25))], 0.016, 6, 4), null, { s, tint: 0x9a7a62 })
      }
    }
  }
  return { batch, r, at, p, put, run, pipe, debris, torn }
}
export type Kit = ReturnType<typeof kit>
