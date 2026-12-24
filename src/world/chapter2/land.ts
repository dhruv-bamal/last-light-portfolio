import * as THREE from 'three'
import { clamp, lerp, type Rng, rng, smooth } from '../../core/math'
import type { Path } from '../path'
import { HALL } from './layout'

/** The one in the theatre stands where the roof let the light in. */
export const HOLE = { s: 181.8, d: -6.4 }
/** Height of the way itself: flat, except for the theatre's floor and the slope behind it. */
export const ground = (s: number) => s < 162 ? 0 : s < 188 ? HALL.y : s < 193 ? lerp(HALL.y, 0, (s - 188) / 5) : 0

const profile = [[-70, 3.2], [-30, 1.2], [-12, 0.42], [-5, 0.1], [-3.4, 0.03], [3.4, 0.03], [6, 0.04], [12, -0.12], [24, -0.4]] as const
/** Height of the lawn beside a level way, which rises away from it and then runs on, more gently, to the city. */
const lawn = (d: number) => {
  if (d < -70) return 3.2 + (-70 - d) * 0.028
  for (let i = 1; i < profile.length; i++) if (d <= profile[i]![0]) return lerp(profile[i - 1]![1], profile[i]![1], clamp((d - profile[i - 1]![0]) / (profile[i]![0] - profile[i - 1]![0])))
  return -0.4
}
/** Behind the laboratory the ground is as high as its floor and runs down to the court, later the further back it is: its windows look out on grass, not over it. */
const bank = (s: number, d: number) => { const back = clamp(-4 - d, 0, 66); return 2.25 * (1 - smooth(94 + back * 0.55, 100 + back, s)) }
/** Height of the open ground anywhere. The turf is made from this and everything that grows is planted on it, so nothing can hang in the air. */
export const land = (s: number, d: number) => {
  // Behind the theatre the lawn is as high as its floor; it gets there gradually, and only behind the water's edge.
  const rise = s < 162 ? HALL.y * smooth(152, 162, s) * smooth(-11, -18, d) : ground(s)
  return lawn(d) + rise * smooth(-60, -32, d) + (d < -3.4 && d > -76 ? bank(s, d) : 0)
}

/** Whether a place is really outside. The way bends before the gallery, so what lies far beside it there would stand in the laboratory's great hall. */
export const outside = (path: Path, s: number, d: number, room = 1) => {
  const v = path.point(s, 0, d).applyMatrix4(path.frame(65.6).invert())
  return v.x > room || v.z < -53 - room
}

/** A sheet of ground beside the way, from `s0` to `s1`, with an edge at each of `ds` (furthest first). */
export function turf(path: Path, s0: number, s1: number, ds: number[], step = 1.2) {
  const p: number[] = [], n: number[] = [], uv: number[] = [], count = Math.max(1, Math.round((s1 - s0) / step)), e = 0.4
  const point = (s: number, d: number) => {
    const v = path.point(s, land(s, d), d), a = path.angle(s), along = (land(s + e, d) - land(s - e, d)) / (2 * e), out = (land(s, d + e) - land(s, d - e)) / (2 * e)
    p.push(v.x, v.y, v.z)
    const m = new THREE.Vector3(-along * Math.cos(a) - out * Math.sin(a), 1, along * Math.sin(a) - out * Math.cos(a)).normalize()
    n.push(m.x, m.y, m.z); uv.push(s, d)
  }
  for (let i = 0; i < count; i++) for (let k = 1; k < ds.length; k++) {
    const a = s0 + ((s1 - s0) * i) / count, b = s0 + ((s1 - s0) * (i + 1)) / count, far = ds[k - 1]!, close = ds[k]!
    if (![a, b].every((s) => outside(path, s, far) && outside(path, s, close))) continue
    for (const [s, d] of [[a, far], [a, close], [b, close], [a, far], [b, close], [b, far]] as const) point(s, d)
  }
  return sheet(p, n, uv)
}
/** What the city stands on. Laid out in the world and not along the way, whose bends would fold anything this far out. */
export function plain(path: Path) {
  const p: number[] = [], n: number[] = [], uv: number[] = [], line = Array.from({ length: 340 }, (_, i) => path.point(i - 30)), x0 = path.point(10).x, rows = [64, 70, 80, 94, 114, 142, 188], wide = 8, columns = 42
  const corner = (i: number, k: number) => {
    const x = x0 + i * wide, z = line.reduce((best, q) => (Math.abs(q.x - x) < Math.abs(best.x - x) ? q : best)).z - rows[k]!, away = Math.min(...line.map((q) => Math.hypot(q.x - x, q.z - z)))
    return [x, lawn(-away) - 0.12 * smooth(72, 66, away), z] as const // tucked under the lawn where they meet
  }
  const all = Array.from({ length: columns + 1 }, (_, i) => rows.map((_, k) => corner(i, k)))
  for (let i = 0; i < columns; i++) for (let k = 1; k < rows.length; k++) for (const [x, y, z] of [all[i]![k - 1]!, all[i + 1]![k - 1]!, all[i + 1]![k]!, all[i]![k - 1]!, all[i + 1]![k]!, all[i]![k]!]) { p.push(x, y, z); n.push(0, 1, 0); uv.push(x, z) }
  return sheet(p, n, uv)
}
function sheet(p: number[], n: number[], uv: number[]) {
  const g = new THREE.BufferGeometry()
  for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  return g
}

export interface Tree { kind: number; s: number; d: number; y: number; size: number; warm: number; turn?: number }
/** Where every tree of the campus stands. Kinds 0 to 2 are for close by, 3 and 4 for far away. */
export function grove(r: Rng, path: Path) {
  const trees: Tree[] = []
  const add = (kind: number, s: number, d: number, size = 1, warm = r(), turn?: number) => trees.push({ kind, s, d, y: land(s, d) - 0.05, size, warm, ...(turn === undefined ? {} : { turn }) })
  // An avenue along the way, with a gap where the tower looks through.
  for (const [i, s] of [116.6, 121.6, 126.4, 136.2, 141.4, 146.2].entries()) add(i % 3, s + r.range(-0.4, 0.4), -6.0 + r.range(-0.4, 0.3), r.range(0.86, 1.08))
  for (const [s, d] of [[101.6, -8.4], [106.6, -9.6], [111.8, -7.4], [113.6, -12], [119, -12.6], [123.8, -11.6], [138.8, -12.8], [143.4, -11.4], [148.4, -12.2], [152.4, -14.6], [156.8, -11.8], [160.2, -14.4]] as const) add(Math.floor(r() * 3), s, d, r.range(0.85, 1.2))
  for (const [s, d] of [[188.6, -7.2], [193.2, -8.6], [197.0, -13.8], [202, -16.4], [206.6, -15.2], [211.4, -17], [215.4, -8.2], [216.8, -12.4]] as const) add(Math.floor(r() * 3), s, d, r.range(0.85, 1.15))
  // Behind the buildings the campus goes on, row after row, into the fog.
  for (const [d, step, from, to] of [[-26, 5.6, 98, 232], [-36, 7, 92, 238], [-50, 9, 84, 246]] as const) for (let s = from; s < to; s += step * r.range(0.8, 1.25)) { if (s > 126.5 && s < 137 && d > -30) continue; add(3 + Math.floor(r() * 2), s, d + r.range(-3, 3), r.range(0.9, 1.35)) }
  trees.push({ kind: 2, s: HOLE.s, d: HOLE.d, y: 0.15, size: 0.74, warm: 0.1 })
  // And back along the laboratory, as far as its windows can look: the wood does not begin where the campus does.
  const q = rng(406)
  for (const [d, step, from, to] of [[-25, 5.2, 88.6, 96], [-35, 6.4, 78, 90], [-45.5, 8, 78, 83], [-60, 9, 78, 100]] as const) for (let s = from; s < to; s += step * q.range(0.8, 1.25)) add(3 + Math.floor(q() * 2), s, d + q.range(-2.5, 2.5), q.range(0.9, 1.3), q(), q() * Math.PI * 2)
  return trees.filter((t) => outside(path, t.s, t.d, 6)) // with room for its crown
}
