import * as THREE from 'three'
import { clamp, lerp, smooth, wander } from '../../core/math'
import type { Path } from '../path'
import { boxUv } from '../geometry'
import { APRON, B, CLOUDS, RAVINE, TERRACE, way } from './layout'

/** Half the width of the way itself; within it the ground lies just under the slabs. */
export const EDGE = 2.5
/** How far the ridge reaches back before it falls into the clouds. */
export const brink = (s: number) => 15.5 + 4 * wander(s * 0.09, 3) + 1.6 * wander(s * 0.31, 4) + 12 * smooth(832, 842, s) * smooth(866, 858, s) + 5 * smooth(780, 786, s) * smooth(793, 790, s)
/** Where the ground ends on both sides of the cut. Straight where the robot passes, ragged everywhere else. */
export const rim = (side: 0 | 1, d: number) => { const own = smooth(1.7, 4.5, Math.abs(d)) * (1.2 + 1.1 * wander(d * 0.33, 11 + side) + 0.5 * wander(d * 1.1, 13 + side)) + smooth(-8, -22, d) * 5; return side ? RAVINE.to + own : RAVINE.from - own }
/** Height of the open ground anywhere on the ridge. Everything that grows or stands here is planted on it. */
export function land(s: number, d: number) {
  const base = s < (RAVINE.from + RAVINE.to) / 2 ? way(s) : B, away = Math.max(0, Math.abs(d) - EDGE), back = -d - brink(s)
  const hummock = smooth(0.2, 4, away) * (0.26 * wander(s * 0.23 + d * 0.11, 21) + 0.16 * wander(d * 0.41 - s * 0.13, 22)) + smooth(3, 14, away) * 0.5 * wander(s * 0.10 - d * 0.05, 23)
  return base - 0.07 + smooth(0, 1.4, away) * 0.10 + hummock + (d > 0 ? -0.055 * Math.max(0, d - 5) : 0) - (back > 0 ? 0.22 * back ** 1.7 : 0)
}

type Point = [s: number, y: number, d: number]
/** A grid of places along the way, as triangles whose light is either soft or, for rock, broken into faces. */
function cloth(path: Path, rows: number, columns: number, at: (i: number, k: number) => Point, soft: boolean, flip = false) {
  const p: number[] = [], n: number[] = [], uv: number[] = [], grid = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: columns + 1 }, (_, k) => { const q = at(i, k); return { v: path.point(q[0], q[1], q[2]), s: q[0], d: q[2], n: new THREE.Vector3() } })), tris: (typeof grid)[0][0][][] = []
  for (let i = 0; i < rows; i++) for (let k = 0; k < columns; k++) { const a = grid[i]![k]!, b = grid[i]![k + 1]!, c = grid[i + 1]![k + 1]!, e = grid[i + 1]![k]!; tris.push(...(flip ? [[a, c, b], [a, e, c]] : [[a, b, c], [a, c, e]])) }
  const face = new THREE.Vector3(), side = new THREE.Vector3(), normals = tris.map(([a, b, c]) => { face.copy(b!.v).sub(a!.v).cross(side.copy(c!.v).sub(a!.v)); const f = face.clone(); for (const q of [a!, b!, c!]) q.n.add(f); return f.normalize() })
  tris.forEach((t, i) => { for (const q of t) { p.push(q.v.x, q.v.y, q.v.z); const m = soft ? q.n.clone().normalize() : normals[i]!; n.push(m.x, m.y, m.z); uv.push(q.s, q.d) } })
  const g = new THREE.BufferGeometry()
  for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  return soft ? g : boxUv(g)
}

const backs = [1.55, 1.3, 1.15, 1.04, 0.95, 0.84, 0.72, 0.6, 0.48, 0.36, 0.26], fronts = [-2.45, -1.2, 0, 1.2, 2.45, 3.6, 5, 7, 9.5, 13, 18, 25, 34, 46]
/** The top of the ridge between two places, from its back edge to behind the lens. At the cut it ends exactly at the rim. */
export function ridge(path: Path, s0: number, s1: number, from: number | null = null) {
  const rows = Math.max(2, Math.round((s1 - s0) / 1.3)), all = backs.length + fronts.length
  return cloth(path, rows, all - 1, (i, k) => {
    const near = lerp(s0, s1, i / rows), d = k < backs.length ? Math.min(-3.4, -brink(near) * backs[k]!) : fronts[k - backs.length]!, a = s0 === RAVINE.to ? rim(1, d) : s0, b = s1 === RAVINE.from ? rim(0, d) : s1, s = lerp(a, b, i / rows)
    // Beside the terrace the ground begins behind its wall.
    return [s, land(s, d) - (from !== null && d > from ? 0.35 : 0), d]
  }, true)
}
/** The two walls of the cut, down into the clouds. */
export function wall(path: Path, side: 0 | 1) {
  const ds = [-30, -26, -22, -19, -16.5, -14, -12, -10, -8.4, -7, -5.8, -4.6, -3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.6, 5, 6.6, 8.4, 10.5, 13, 16, 20, 25, 31, 38, 46], ys = [0, -0.35, -0.9, -1.7, -2.7, -4, -5.6, -7.6, -10, -13, -17]
  return cloth(path, ds.length - 1, ys.length - 1, (i, k) => {
    const d = ds[i]!, y = ys[k]!, edge = rim(side, d), out = k ? (0.16 + 0.10 * k + 0.55 * wander(d * 0.47 + k * 1.9, 31 + side) + 0.35 * wander(d * 1.3 - k * 2.7, 33 + side)) * smooth(0, 1.2, k) * (Math.abs(d) < 2 && k < 4 ? 0.25 : 1) : 0, s = edge + (side ? -1 : 1) * Math.max(0, out), base = land(edge + (side ? 0.01 : -0.01), d)
    return [s, base + y * (1 + 0.12 * wander(d * 0.6, 35 + k)), d]
  }, false, side === 0)
}
export const inside = (s: number) => s > TERRACE.from && s < APRON && !(s > RAVINE.from - 0.5 && s < RAVINE.to + 0.5)
/** Whether something may stand here: on the ground, not over the edge, and not in the cut. */
export const firm = (s: number, d: number, room = 0.4) => -d < brink(s) - room && !(s > rim(0, d) - room && s < rim(1, d) + room)
export const sunk = (y: number) => clamp((CLOUDS + 3 - y) / 4)
