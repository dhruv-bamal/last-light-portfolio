import * as THREE from 'three'
import type { Materials } from '../../engine/materials'
import { box, cylinder, lathe, limb, type P2, plate, ring } from '../geometry'
import { HALF, kit, type Put } from '../kit'
import type { Part } from '../parts'
import type { Path } from '../path'
import { HIGH, SHIP } from './layout'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2
/** Floor of the cabin over the foot of the ship, and how wide the hatch is, as an angle around the hull. The hatch looks back along the way. */
export const CABIN = HIGH - SHIP.foot, GAPE = 0.40, DOOR8 = 2.36
const white = 0xf0e8da, worn = 0xd6ccbc, soot = 0x57504b, orange = 0xffffff

/** Radius of the hull at a height, along one smooth line from the skirt to the tip. */
const line = new THREE.CatmullRomCurve3(([[2.15, 0], [2.52, 1.6], [2.95, 4.6], [3.18, 8], [3.2, 11], [3.02, 15], [2.6, 18.6], [1.98, 21.6], [1.22, 24.2], [0.52, 26.2], [0.03, SHIP.high]] as P2[]).map(([r, y]) => V(r, y, 0)), false, 'centripetal').getPoints(240)
export const hull = (y: number) => { let i = line.findIndex((q) => q.y >= y); if (i < 1) i = i < 0 ? line.length - 1 : 1; const a = line[i - 1]!, b = line[i]!; return a.x + (b.x - a.x) * Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))) }
const skin = (y0: number, y1: number, out = 0, rows = Math.max(1, Math.round((y1 - y0) / 0.55))): P2[] => Array.from({ length: rows + 1 }, (_, i) => { const y = y0 + ((y1 - y0) * i) / rows; return [hull(y) + out, y] })
/** A point on the hull, by angle and height. */
export const on = (a: number, y: number, out = 0) => V(Math.cos(a) * (hull(y) + out), y, Math.sin(a) * (hull(y) + out))

/** Something built around its own origin, to be moved as a whole later. */
export function loose(materials: Materials, path: Path, seed: number) {
  const k = kit(materials, path, seed), e = new THREE.Euler(), q = new THREE.Quaternion(), size = V(1, 1, 1)
  const part: Part = (m, g, x, y, z, o: Put = {}) => { const s = o.scale; size.set(...(typeof s === 'number' ? [s, s, s] as const : s ?? [1, 1, 1] as const)); k.batch.add(m, g, new THREE.Matrix4().compose(V(x, y, z), q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), size), { s: 0, ...(o.tint !== undefined ? { tint: o.tint } : {}), ...(o.layer ? { layer: o.layer } : {}) }) }
  return { k, part }
}

/** Its round windows: angle, height, size. The first six are a row that runs up the hull, then the bridge, then the one in the hatch. */
export const PORTS: [number, number, number][] = [...[6.0, 7.5, 9.0, 10.5, 12.0, 13.5].map((y): [number, number, number] => [1.30, y, 0.24]), ...[0.92, 1.24, 1.56, 1.88].map((a): [number, number, number] => [a, 19.15, 0.30]), [Math.PI - 0.05, CABIN + 1.62, 0.20]]
/** The last ship. Slender, patched, and looked after: somebody meant to come back for it. */
export function* buildShip(materials: Materials, path: Path) {
  const { k, part: q } = loose(materials, path, 808), back = Math.PI
  const band = (m: Parameters<Part>[0], y0: number, y1: number, tint: number, o: { from?: number; to?: number; out?: number; sides?: number } = {}) => q(m, lathe(skin(y0, y1, o.out ?? 0), o.sides ?? 56, { soft: true, ...(o.from !== undefined ? { from: o.from, to: o.to! } : {}) }), 0, 0, 0, { tint })
  const top = CABIN + DOOR8
  band('dark', 0, 2.5, soot); band('hull', 2.5, CABIN - 0.04, white); band('hull', CABIN - 0.04, top, white, { from: back + GAPE, to: back + TAU - GAPE, sides: 50 }); band('hull', top, 14.4, white)
  band('trim', 14.4, 15.2, orange); band('hull', 15.2, 20.7, worn); band('dark', 20.7, 22.3, 0x4a4a4c); band('trim', 22.3, SHIP.high, orange)
  // A pattern to see from the ground whether it rolls.
  for (let i = 0; i < 10; i++) for (const row of [0, 1]) if ((i + row) % 2) band('dark', 16.0 + row * 0.95, 16.95 + row * 0.95, 0x3c3c40, { from: (i / 10) * TAU, to: ((i + 1) / 10) * TAU, out: 0.012, sides: 6 })
  yield
  // Joints between the plates, around and along.
  for (const y of [2.5, 4.2, 9.6, 11.4, 13.0, 18.6, 19.7]) q('dark', ring(hull(y) + 0.004, 0.03, 0.035, 56, 0.004), 0, y, 0, { tint: 0x8d857a })
  for (const y of [14.4, 15.2, 20.7, 22.3]) q('metal', ring(hull(y) + 0.02, 0.06, 0.09, 56, 0.015), 0, y, 0, { tint: 0xb4aca0 })
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.12; for (const [y0, y1] of [[2.6, 5.4], [8.1, 14.3], [18.1, 20.6]] as const) k.batch.add('dark', limb(Array.from({ length: 6 }, (_, j) => on(a, y0 + ((y1 - y0) * j) / 5, 0.003)), Array(6).fill(0.013) as number[], 4), null, { s: 0, tint: 0x9b9387 }) }
  // Plates that were replaced: the same size, another white.
  for (const [a, y, w, h, tint] of [[1.9, 9.7, 0.36, 1.6, 0xb9aa92], [1.05, 11.5, 0.30, 1.4, 0xa8a49a], [2.3, 4.3, 0.34, 1.1, 0xc7b79c], [0.6, 8.2, 0.42, 1.3, 0xd8c39c], [1.45, 18.7, 0.4, 0.9, 0xb0a48e], [-1.2, 10, 0.5, 2, 0xb5a78e]] as const) band('hull', y, y + h, tint, { from: a - w / 2, to: a + w / 2, out: 0.014, sides: 6 })
  yield
  // A spine for cables, a ladder up to the nose, and small jets that keep it upright.
  k.batch.add('metal', limb(Array.from({ length: 14 }, (_, j) => on(0.72, 1.6 + j * 1.38, 0.06)), Array(14).fill(0.15) as number[], 8), null, { s: 0, tint: 0xc0b7a8 })
  for (const e of [-0.075, 0.075]) k.batch.add('steel', limb(Array.from({ length: 12 }, (_, j) => on(2.32 + e, 8.4 + j * 1.05, 0.14)), Array(12).fill(0.022) as number[], 5), null, { s: 0, tint: 0x8c8780 })
  for (let y = 8.6; y < 19.9; y += 0.42) { const p = on(2.32, y, 0.14); q('steel', cylinder(0.016, 0.46, 5, 0), p.x, p.y, p.z, { ry: HALF - 2.32, rz: HALF, tint: 0x8c8780 }) }
  for (let i = 0; i < 4; i++) { const a = HALF / 2 + i * HALF, p = on(a, 19.2, 0.12); q('dark', box(0.34, 0.62, 0.5, 0.05), p.x, p.y, p.z, { ry: -a, tint: 0x8a857c }); for (const e of [-0.12, 0.12]) { const n = on(a, 19.2 + e * 1.6, 0.30); q('dark', cylinder(0.05, 0.16, 10, 0.01, 0.09), n.x, n.y, n.z, { ry: -a, rz: -HALF, tint: 0x3c3a3a }) } }
  for (const [a, y, r] of PORTS.slice(0, -1)) { const p = on(a, y, 0.02); q('metal', ring(r + 0.05, 0.10, 0.10, 26), p.x, p.y, p.z, { ry: -a, rz: -HALF, tint: 0xb4aca0 }); for (let i = 0; i < 8; i++) { const b = (i / 8) * TAU, e = on(a, y + Math.sin(b) * (r + 0.05), 0.075), side = Math.cos(b) * (r + 0.05); q('steel', cylinder(0.014, 0.02, 6, 0), e.x - Math.sin(a) * side, e.y, e.z + Math.cos(a) * side, { ry: -a, rz: -HALF, tint: 0x8c8780 }) } }
  // Four fins; it stands on their tips.
  const fin: P2[] = [[2.2, 0.4], [4.75, -0.86], [5.3, -0.86], [5.34, 0.7], [5.0, 2.0], [3.5, 4.55], [2.8, 5.0]]
  for (let i = 0; i < 4; i++) {
    const a = HALF / 2 + i * HALF, c = Math.cos(a), s = Math.sin(a)
    q('hull', plate(fin, 0.26, 0.05), 0, 0, 0, { ry: -a, tint: worn }); q('trim', plate([[4.72, -0.80], [5.36, -0.80], [5.40, 0.72], [5.08, 1.92], [4.6, 1.15]], 0.29, 0.04), 0, 0, 0, { ry: -a, tint: orange })
    q('steel', cylinder(0.30, 0.16, 18, 0.03), c * 5.03, -0.92, s * 5.03, { tint: 0x8c8780 })
    k.batch.add('metal', limb([V(c * 2.3, 0.2, s * 2.3), V(c * 4.6, -0.55, s * 4.6)], [0.10, 0.10], 8), null, { s: 0, tint: 0xa69e92 })
  }
  // Five engines under a plate that has seen a lot of fire.
  q('dark', cylinder(2.12, 0.24, 40, 0.04), 0, 0.06, 0, { tint: 0x46403c })
  for (const [x, z, r] of [[0, 0, 1.12], [1.32, 0, 0.8], [-1.32, 0, 0.8], [0, 1.32, 0.8], [0, -1.32, 0.8]] as const) {
    q('metal', lathe([[0.90 * r, -1.5 * r], [0.76 * r, -1.1 * r], [0.54 * r, -0.55 * r], [0.35 * r, -0.05], [0.30 * r, 0.1]], 28, { soft: true }), x, 0, z, { tint: 0x9a8070 }); q('dark', lathe([[0.28 * r, 0.05], [0.33 * r, -0.05], [0.52 * r, -0.55 * r], [0.74 * r, -1.1 * r], [0.88 * r, -1.5 * r]], 28, { soft: true }), x, 0, z, { tint: 0x5a4a42 }); q('steel', ring(0.89 * r, 0.05, 0.06, 28), x, -1.5 * r, z, { tint: 0x8c7a6c })
  }
  yield
  // The cabin behind the hatch, just large enough for one, and the frame around the opening.
  const mid = CABIN + DOOR8 / 2, end = 0.16, half = 1.16, long = end + 2.95
  q('metal', box(long, 0.08, half * 2, 0.01), end - long / 2, CABIN - 0.04, 0, { tint: 0xa9a294 }); q('panel', box(0.12, DOOR8, half * 2, 0.01), end, mid, 0, { tint: 0xd8d0c2 }); q('panel', box(long - 0.1, 0.08, half * 2, 0.01), end - long / 2, top + 0.05, 0, { tint: 0xc9c1b3 })
  for (const e of [-1, 1]) q('panel', box(long - 0.35, DOOR8, 0.08, 0.01), end - long / 2 + 0.14, mid, e * half, { tint: 0xc9c1b3 })
  q('steel', cylinder(0.62, 0.05, 28, 0.015), SHIP_SEAT, CABIN + 0.012, 0, { tint: 0x8c8780 }); q('trim', ring(0.62, 0.06, 0.03, 32), SHIP_SEAT, CABIN + 0.024, 0, { tint: orange })
  for (const e of [-1, 1]) { const a = back + e * (GAPE + 0.02), foot = on(a, CABIN, 0.02), head = on(a, top, 0.02); k.batch.add('trim', limb([foot, foot.clone().lerp(head, 0.5), head], [0.10, 0.10, 0.10], 8), null, { s: 0, tint: orange }) }
  for (const y of [CABIN - 0.02, top + 0.03]) q('trim', lathe([[hull(y) - 0.03, y - 0.07], [hull(y) + 0.10, y - 0.07], [hull(y) + 0.10, y + 0.07], [hull(y) - 0.03, y + 0.07]], 12, { from: back - GAPE - 0.05, to: back + GAPE + 0.05 }), 0, 0, 0, { tint: orange })
  q('steel', cylinder(0.02, 2.2, 6, 0.004, 0.008), 0, SHIP.high + 0.9, 0, { tint: 0x9a948a })
  yield
  return yield* k.batch.pieces()
}
/** Along the ship's own axis: where the robot stands inside. */
const SHIP_SEAT = 949.5 - SHIP.s

/** The hatch: a piece of the hull that slides round it. */
export function* buildHatch(materials: Materials, path: Path) {
  const { k, part: q } = loose(materials, path, 809), a = Math.PI, top = CABIN + DOOR8
  q('hull', lathe(skin(CABIN + 0.02, top - 0.02, 0.05, 6), 14, { from: a - GAPE - 0.03, to: a + GAPE + 0.03, soft: true }), 0, 0, 0, { tint: white }); q('panel', lathe(skin(CABIN + 0.02, top - 0.02, -0.01, 4).reverse(), 14, { from: a - GAPE - 0.03, to: a + GAPE + 0.03, soft: true }), 0, 0, 0, { tint: 0xc9c1b3 })
  q('trim', lathe(skin(CABIN + 1.0, CABIN + 1.14, 0.058, 1), 14, { from: a - GAPE - 0.02, to: a + GAPE + 0.02 }), 0, 0, 0, { tint: orange })
  for (const e of [-1, 1]) { const p = on(a + e * 0.28, CABIN + 1.35, 0.10); q('steel', box(0.05, 0.5, 0.08, 0.015), p.x, p.y, p.z, { ry: -a - e * 0.28, tint: 0x8c8780 }) }
  return yield* k.batch.pieces()
}
