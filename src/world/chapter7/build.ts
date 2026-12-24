import * as THREE from 'three'
import { clamp, lerp, TAU, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Materials } from '../../engine/materials'
import type { DishAt } from '../../fx/signal'
import { LEVEL } from '../chapter5/layout'
import { BOWL, FLOOR, GATE6, WAY_OUT } from '../chapter6/layout'
import { growTree } from '../flora'
import { box, boxUv, cable, cylinder, lathe, type P2, ring, rubble, tube } from '../geometry'
import { HALF, type Kit, kit } from '../kit'
import type { Path } from '../path'
import { detail7 } from './detail'
import { lattice, stick, whole } from '../parts'
import { firm, inside, land, ridge, wall } from './land'
import { A, APRON, B, C, DECK, GATE7, GREAT, POSTS, PYLON, RAVINE, RELAYS, SPAN, TERRACE, TOWER7, way } from './layout'

const L = LEVEL, NEAR = 50
const stone = 0xb3a89a, rocky = 0x8d7c6c, iron = 0x8f8c88, rust = 0x9a6446, white = 0xd0c8ba, dark = 0x55585a
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** The places of the four signs: along, up, towards the camera, how large. */
export const SIGNS = { github: { s: 765, y: L + 3.72, d: -3.02, w: 3.6, h: 0.86 }, linkedin: { s: 785.6, y: A + 3.55, d: -4.3, w: 3.9, h: 0.86 }, leetcode: { s: 822, y: B + 4.34, d: -3.02, w: 3.9, h: 0.86 }, open: { s: 843.4, y: C + 3.1, d: -3.05, w: 4.4, h: 0.86 } } as const
export const SHELTER = { from: 759.6, to: 770.2, back: -7.2, front: -3.1, high: 3.2 }
export const LAB = { from: 815.4, to: 828.4, back: -7.4, front: -3.1, high: 3.5 }

/** What the living part of the chapter needs to know about the set. */
export interface Set7 {
  /** The outside of the arena, which only exists for whoever has left it. */
  shell: THREE.Group; group: THREE.Group
  racks: { m: THREE.Matrix4; w: number; h: number }[]
  /** Where the antennas of the tower look from, and its warning lights. */
  drums: THREE.Vector3[]; beacons: THREE.Vector3[]
  near: DishAt[]; mid: DishAt[]
  perches: THREE.Vector3[]
}
type Out = Omit<Set7, 'shell' | 'group'>

/** Every surface of the station that never moves. */
export function* buildStation(materials: Materials, path: Path): Steps<Set7> {
  const first = kit(materials, path, 7070), k = kit(materials, path, 7071), out: Out = { racks: [], drums: [], beacons: [], near: [], mid: [], perches: [] }
  shell(first)
  yield
  ground(k, path)
  yield
  terrace(k)
  yield
  shelter(k, out)
  yield
  tower(k, out)
  yield
  bridge(k)
  yield
  lab(k, out)
  yield
  deck(k)
  yield
  line(k, out)
  yield
  gate(k)
  yield
  nature(k)
  yield
  dishes(k, out)
  yield
  yield* detail7(k, SHELTER, LAB)
  yield
  return { shell: yield* first.batch.pieces(), group: yield* k.batch.pieces(), ...out }
}

const rail = (k: Kit, points: [number, number, number][], tint = iron, high = 0.95) => {
  const p = points.map(([s, y, d]) => k.p(s, y + high, d))
  points.forEach(([s, y, d], i) => { k.put('steel', cylinder(0.028, high, 8, 0), s, y + high / 2, d, { tint }); if (i) { k.batch.add('steel', stick(p[i - 1]!, p[i]!, 0.026, 6), null, { s, tint }); k.batch.add('steel', stick(p[i - 1]!.clone().setY(p[i - 1]!.y - 0.42), p[i]!.clone().setY(p[i]!.y - 0.42), 0.016, 5), null, { s, tint }) } })
}

/** The arena from outside. These faces only look outwards, so they are never in the way of somebody who is still in there. */
function shell(k: Kit) {
  const m = k.at(BOWL.s, 0, BOWL.d), R = BOWL.back + 1.8, top = FLOOR + 29, n = 9
  const skin = (profile: P2[], a0: number, a1: number, tint: number, sides: number) => k.batch.add('concrete', lathe(profile, sides, { from: a0, to: a1 }), m, { s: 740, tint, layer: 'far' })
  for (let i = 0; i < n; i++) { const a0 = -1.45 + (i / n) * 1.34, a1 = -1.45 + ((i + 1) / n) * 1.34, low = L - 14; skin([[R, low], [R, top]], a0, a1, stone, 6); skin([[R, top], [R + 1.3, top + 0.8], [R + 1.3, top + 2.6], [R - 4, top + 3.4], [R - 22, top + 7]], a0, a1, 0xa0968a, 6) }
  // Buttresses, as tall as the wall.
  for (let i = 0; i < 13; i++) { const a = -1.42 + i * 0.105; if (a > -0.13) continue; k.batch.add('concrete', box(1.9, top - L + 14, 0.9, 0.05), m.clone().multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().setPosition(R + 0.7, (top + L - 14) / 2, 0)), { s: 741, tint: 0xa89d90, layer: 'far' }) }
  // Around the gate: only a front, for the same reason. Below it, the passage is open as far as the lens.
  const front = (d0: number, d1: number, y0: number, y1: number, parts = 4) => k.put('concrete', boxUv(new THREE.PlaneGeometry(d1 - d0, y1 - y0, parts, 3).rotateY(HALF).toNonIndexed()), GATE6 + 0.32, (y0 + y1) / 2, (d0 + d1) / 2, { tint: 0xa59a8c, layer: 'far' })
  const h = WAY_OUT.ceil - L; front(-9.4, -2.3, L - 1, L + h + 1.2); front(-2.3, 34, L + h - 0.32, L + h + 1.2, 40); skin([[R, L + h + 1.2], [R, top], [R + 1.3, top + 0.8], [R + 1.3, top + 2.6], [R - 4, top + 3.4], [R - 22, top + 7]], -0.11, 0.62, 0xa89c8e, 60)
  k.put('concrete', boxUv(new THREE.PlaneGeometry(9, 18, 3, 6).rotateX(-HALF).toNonIndexed()), GATE6 - 4.1, L + h + 1.2, 0, { tint: 0x8a8074, layer: 'far' })
}

function ground(k: Kit, path: Path) {
  const { batch, run, put } = k, sheets: [number, number, number | null][] = [[GATE6 + 0.3, TERRACE.to, -6.4], [TERRACE.to, 781, null], [781, RAVINE.from, null], [RAVINE.to, 829, null], [829, 851, null], [851, GATE7, null], [GATE7, APRON + 0.4, null]]
  for (const [a, b, from] of sheets) batch.add('turf', ridge(path, a, b, from), null, { s: (a + b) / 2, tint: 0xcfae7c })
  for (const side of [0, 1] as const) batch.add('concrete', wall(path, side), null, { s: side ? RAVINE.to : RAVINE.from, tint: rocky })
  // The way: old slabs, with kerbs where they are left.
  const slab = (s0: number, s1: number) => { run('paving', [[-2.3, 0], [2.3, 0]], s0, s1, { open: true, y: way, tint: 0xc4b6a4 }); run('concrete', [[-2.52, -0.3], [-2.52, 0.07], [-2.3, 0.07], [-2.3, 0]], s0, s1, { open: true, y: way, tint: 0xa79a8b }); run('concrete', [[2.3, 0], [2.3, 0.05], [2.5, 0.05], [2.5, -0.35]], s0, s1, { open: true, y: way, tint: 0xa79a8b }) }
  slab(TERRACE.to, RAVINE.from - 1.2); slab(RAVINE.to + 1.2, DECK.from - DECK.ramp); slab(DECK.to + DECK.ramp, APRON)
  // Abutments: what the bridge used to lie on.
  for (const [s, y, e] of [[RAVINE.from - 0.6, A, -1], [RAVINE.to + 0.6, B, 1]] as const) { put('concrete', box(1.2, 2.6, 5.0, 0.04), s, y - 1.3, 0, { tint: 0xa69a8c }); for (const d of [-2.2, 2.2]) put('concrete', box(0.7, 1.5, 0.5, 0.04), s + e * 0.2, y + 0.45, d, { tint: 0x9b8f82 }) }
}

/** The terrace behind the arena, where things were delivered and never unpacked. */
function terrace(k: Kit) {
  const { run, put, debris, batch, p } = k, a = TERRACE.from, b = TERRACE.to
  run('floor', [[-6.2, 0], [NEAR, 0]], a, b, { open: true, y: () => L, tint: 0xb7ac9e })
  for (const [s0, s1] of [[a + 0.4, 751.4], [753.6, b]] as const) { run('concrete', [[-6.6, -2], [-6.6, 0.55], [-6.2, 0.55], [-6.2, 0]], s0, s1, { open: true, y: () => L, tint: 0xa59a8c }); put('concrete', box(0.02, 0.55, 0.4, 0), s0, L + 0.27, -6.4, { tint: 0x93897c }) }
  rail(k, [747.4, 749.4, 751.2].map((s) => [s, L + 0.55, -6.4])); rail(k, [753.9, 755.8, 757.7, 759.4].map((s) => [s, L + 0.55, -6.4]))
  for (let s = a + 4; s < b; s += 4.2) put('dark', box(0.035, 0.008, 34, 0), s, L + 0.003, 10.8, { tint: 0x3a3632 })
  for (const [s0, s1, d] of [[748.6, 757.4, 3.5], [761.2, 769.2, 3.5]] as const) run('enamel', [[d - 0.06, 0.006], [d + 0.06, 0.006]], s0, s1, { open: true, y: () => L, tint: 0xc79a3e })
  // Cable drums, one of them half unrolled.
  const spool = (s: number, d: number, ry: number, R: number, lying: boolean) => { const q = whole(k, s, L + (lying ? 0.45 : R), d, ry, lying ? 0 : HALF); for (const y of [-0.42, 0.42]) { q('wood', cylinder(R, 0.07, 26, 0.012), 0, y, 0, { tint: 0xb08a62 }); q('steel', ring(R - 0.02, 0.03, 0.09, 26), 0, y, 0, { tint: rust }) } q('rubber', cylinder(R * 0.72, 0.78, 24, 0.03), 0, 0, 0, { tint: 0x4a4642 }) }
  spool(749.6, -4.4, 0.5, 0.95, false); spool(751.6, -4.9, 0.2, 0.75, true); batch.add('rubber', tube([p(749.9, L + 0.05, -3.7), p(751.4, L + 0.04, -3.0), p(753.4, L + 0.04, -3.5), p(755.2, L + 0.04, -2.8), p(757.8, L + 0.04, -3.3), p(759.8, L + 0.05, -4.2)], 0.045, 7), null, { s: 754, tint: 0x3f3c39 })
  const crate = (s: number, y: number, d: number, w: number, h: number, z: number, ry: number, tint: number) => { const q = whole(k, s, y, d, ry); q('enamel', box(w, h, z, 0.02), 0, h / 2, 0, { tint }); for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) q('dark', box(0.07, h + 0.02, z + 0.02, 0.008), x, h / 2, 0, { tint: dark }); q('steel', box(0.18, 0.05, 0.03, 0.006), 0, h * 0.62, z / 2 + 0.01) }
  crate(755.6, L, -5.1, 1.5, 0.8, 0.9, 0.12, 0x8a8f78); crate(755.4, L + 0.8, -5.1, 1.0, 0.55, 0.7, -0.2, 0x9b8a62); crate(757.6, L, -5.3, 0.9, 0.6, 0.8, 0.4, 0x7f8a90)
  // A field antenna somebody unfolded and left.
  { const q = whole(k, 753.4, L, -4.4, 0.4); for (let i = 0; i < 3; i++) { const g = (i / 3) * TAU; q('steel', stick(V(0, 1.0, 0), V(Math.cos(g) * 0.55, 0, Math.sin(g) * 0.55), 0.02), 0, 0, 0, { tint: iron }) } }
  debris(a + 0.8, b - 0.6, L, -5.8, 5, 34, 0.07)
}

/** A desk out in the open with a screen under a hood: the four places where somebody can still ask something. */
export function consoleAt(k: Kit, s: number, y: number, d = -2.35) {
  const q = whole(k, s, y, d)
  q('concrete', box(1.9, 0.14, 1.0, 0.02), 0, 0.07, 0, { tint: 0x9a8f82 }); q('enamel', box(1.5, 0.78, 0.58, 0.03), 0, 0.53, -0.06, { tint: 0x8d988f }); q('dark', box(1.42, 0.05, 0.46, 0.012), 0, 0.97, 0.12, { rx: 0.34, tint: 0x3a3e40 })
  for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) q('rubber', box(0.052, 0.022, 0.044, 0.004), -0.32 + j * 0.066, 1.030 - i * 0.021, 0.06 + i * 0.058, { rx: 0.34, tint: 0x8a857c })
  for (const x of [0.42, 0.55]) q('steel', cylinder(0.034, 0.05, 14, 0.006), x, 1.0, 0.12, { rx: 0.34, tint: 0xb0a89a })
  q('enamel', box(1.36, 0.84, 0.30, 0.03), 0, 1.50, -0.16, { rx: -0.10, tint: 0x8d988f }); q('dark', box(1.20, 0.68, 0.04, 0.01), 0, 1.505, 0.002, { rx: -0.10, tint: 0x25282a }); q('enamel', box(1.44, 0.04, 0.46, 0.01), 0, 1.955, -0.09, { rx: -0.02, tint: 0x7b867d })
  for (const x of [-0.70, 0.70]) q('enamel', box(0.04, 0.80, 0.40, 0.008), x, 1.53, -0.10, { tint: 0x7b867d })
  q('steel', stick(V(0.62, 1.95, -0.25), V(0.70, 3.0, -0.30), 0.010, 5), 0, 0, 0, { tint: iron }); q('dark', box(0.9, 0.5, 0.03, 0.006), 0, 0.5, 0.245, { tint: 0x6f7a72 })
}
/** Where the picture of a console is. */
export const consoleScreen = (path: Path, s: number, y: number, d = -2.35) => path.frame(s, y, d).multiply(new THREE.Matrix4().makeRotationX(-0.10).setPosition(0, 1.503, 0.026))
const signFrame = (k: Kit, { s, y, d, w, h }: { s: number; y: number; d: number; w: number; h: number }, posts: number | null) => {
  k.put('dark', box(w + 0.22, h + 0.18, 0.12, 0.02), s, y, d - 0.08, { tint: 0x4c4f50 }); if (posts !== null) for (const x of [-w * 0.36, w * 0.36]) k.put('steel', box(0.10, y - posts, 0.10, 0.012), s + x, (y + posts) / 2, d - 0.18, { tint: iron })
}

/** An open shelter with the racks everything went through. */
function shelter(k: Kit, out: Out) {
  const { put, batch, p, r } = k, S = SHELTER, z = (S.back + S.front) / 2, deep = S.front - S.back, wide = S.to - S.from, mid = (S.from + S.to) / 2
  put('concrete', box(wide, 0.16, deep, 0.02), mid, L + 0.08, z, { tint: 0x9c9184 })
  for (const s of [S.from + 0.15, S.from + wide / 3, S.from + (2 * wide) / 3, S.to - 0.15]) for (const d of [S.front - 0.1, S.back + 0.1]) put('steel', box(0.13, S.high, 0.13, 0.012), s, L + S.high / 2, d, { tint: rust })
  // The roof, one sheet short.
  for (let i = 0; i < 9; i++) { if (i === 2) continue; const w = wide / 9; put('metal', box(w - 0.02, 0.05, deep + 0.7, 0.008), S.from + (i + 0.5) * w, L + S.high + 0.10 + (i === 3 ? 0.05 : 0), z + 0.1, { rx: 0.035, rz: i === 3 ? 0.05 : 0, tint: i % 3 ? 0x9b9082 : 0x8a6a54 }); for (let j = 0; j < 5; j++) put('metal', box(0.05, 0.05, deep + 0.7, 0.01), S.from + (i + 0.1 + j * 0.2) * w, L + S.high + 0.14, z + 0.1, { rx: 0.035, tint: 0x8d8376, layer: 'far' }) }
  for (const d of [S.front - 0.1, S.back + 0.1]) put('steel', box(wide, 0.16, 0.10, 0.012), mid, L + S.high - 0.02, d, { tint: rust }); signFrame(k, SIGNS.github, null); for (const x of [-1.5, 1.5]) put('steel', box(0.08, 0.7, 0.08, 0.01), SIGNS.github.s + x, L + S.high + 0.3, S.front - 0.1, { tint: rust })
  // Behind: corrugated sheets, some gone, so that the evening comes through between the racks.
  for (let i = 0; i < 12; i++) { if (i === 4 || i === 9) continue; const w = wide / 12; put('metal', box(w - 0.03, i === 7 ? 1.5 : 2.7, 0.04, 0.006), S.from + (i + 0.5) * w, L + (i === 7 ? 0.95 : 1.55), S.back + 0.02, { rz: i === 10 ? 0.03 : 0, tint: i % 4 === 1 ? 0x8a6a54 : 0x958a7c, layer: 'far' }) }
  const rack = (s: number, d: number, ry: number, rx: number, rz: number, y = 0.16) => { const q = whole(k, s, L + y, d, ry, rx, rz), w = 0.78, h = 2.1; q('dark', box(w, h, 0.86, 0.012), 0, h / 2, -0.45, { tint: 0x63676a }); for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) q('steel', box(0.045, h, 0.05, 0.006), x, h / 2, 0, { tint: 0xa59e94 }); out.racks.push({ m: q.m.clone().multiply(new THREE.Matrix4().setPosition(0, h / 2, 0.012)), w: w - 0.08, h: h - 0.08 }) }
  for (let i = 0; i < 10; i++) if (i !== 3) rack(S.from + 0.95 + i * 0.93, -5.7, 0, 0, 0)
  rack(S.from + 3.7, -4.75, 0.25, -1.36, 0, 0.62)
  put('steel', box(wide - 0.8, 0.05, 0.42, 0.006), mid, L + 2.72, -5.9, { tint: iron })
  // Everything that was ever plugged in.
  for (let i = 0; i < 26; i++) { const s = S.from + 0.8 + r() * (wide - 1.6), to = s + r.range(-1.4, 1.4), low = L + r.range(0.7, 1.9); batch.add('rubber', cable(p(s, L + 2.70, -5.72), p(clamp(to, S.from + 0.6, S.to - 0.6), low, -5.62), r.range(0.1, 0.5), 0.011, 5, 9), null, { s, tint: r.pick([0x6e7f8a, 0x9a7440, 0x4a4d50, 0x7a4a3c, 0x59706a]) }) }
  consoleAt(k, POSTS.github, L)
}

/** The relay tower: whatever was said here went out from up there. */
function tower(k: Kit, out: Out) {
  const { s, d, high } = TOWER7, y = land(s, d) - 0.1, q = whole(k, s, y, d, 0.22), { half } = lattice(q, high, 3.0, 0.85, 17, 0.028, 0xa4583c)
  q('concrete', box(4.2, 0.6, 4.2, 0.05), 0, 0.12, 0, { tint: 0xa0958a })
  const at = (x: number, h: number, z: number) => V(x, h, z).applyMatrix4(q.m)
  for (const h of [12, 22.5, 31]) { const w = half(h) * 2 + 1.7; q('metal', box(w, 0.07, w, 0.01), 0, h, 0, { tint: 0x8a857c }); for (const [x0, z0, x1, z1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) for (const up of [0.5, 1.0]) q('steel', stick(V((x0 * w) / 2, h + up, (z0 * w) / 2), V((x1 * w) / 2, h + up, (z1 * w) / 2), 0.022), 0, 0, 0, { tint: iron }); for (const [x, z] of [[-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [-1, -1], [-1, 0]] as const) q('steel', cylinder(0.024, 1, 6, 0), (x * w) / 2, h + 0.5, (z * w) / 2, { tint: iron }) }
  // Drums: closed dishes that only ever looked at one other tower.
  const drum = (x: number, h: number, z: number, ry: number, R: number) => { q('enamel', cylinder(R, 0.55, 28, 0.03), x, h, z, { rx: HALF, ry, tint: white }); q('enamel', cylinder(R * 0.94, 0.05, 28, 0.02), x + Math.sin(ry) * 0.29, h, z + Math.cos(ry) * 0.29, { rx: HALF, ry, tint: 0xb9ab98 }); q('steel', box(0.14, 0.14, 0.9, 0.01), x - Math.sin(ry) * 0.6, h, z - Math.cos(ry) * 0.6, { ry, tint: iron }); out.drums.push(at(x + Math.sin(ry) * 0.4, h, z + Math.cos(ry) * 0.4)) }
  drum(-1.7, 13.2, 1.1, -0.9, 0.95); drum(1.6, 13.4, 1.0, 0.75, 0.80); drum(1.45, 24.0, -0.7, 2.3, 0.95); drum(-1.4, 23.8, -0.8, -2.45, 0.80); drum(1.05, 32.3, -0.5, 1.75, 0.62); drum(-0.9, 32.2, 0.8, -0.5, 0.62)
  for (const [x, h, z, ry] of [[1.35, 17.5, 0, HALF], [-1.35, 17.5, 0, -HALF], [0, 17.5, 1.35, 0], [0.98, 27.6, 0, HALF], [0, 27.6, 0.98, 0]] as const) { q('enamel', box(0.32, 2.0, 0.14, 0.02), x, h, z, { ry, tint: 0xc0b8aa }); q('steel', cylinder(0.035, 2.4, 8, 0), x * 0.86, h, z * 0.86, { tint: iron }) }
  q('steel', cylinder(0.05, 5, 8, 0), 0, high + 2.4, 0, { tint: 0xb0a89c }); for (const x of [-0.24, 0.24]) q('steel', stick(V(x, 0, half(0) + 0.05), V(x, high * 0.96, half(high * 0.96) + 0.05), 0.018), 0, 0, 0, { tint: iron }); for (let i = 0; i < 88; i++) { const h = 0.4 + i * 0.39; q('steel', box(0.48, 0.02, 0.02, 0), 0, h, half(h) + 0.05, { tint: iron, layer: 'far' }) }
  out.beacons.push(at(0, high + 5, 0), at(-1.3, 22.7, 1.3), at(1.3, 22.7, 1.3))
  // Held by wires that go back and sideways, never across the way.
  for (const [gs, gd, h] of [[s - 13, -13, 30], [s - 9.5, -5.6, 21], [s + 1.5, -21, 30], [s - 6, -20, 21]] as const) { const foot = k.p(gs, land(gs, gd), gd); k.batch.add('steel', cable(foot, at(0, h, 0), 0.35, 0.014, 4, 12), null, { s: gs, tint: 0x77736e, layer: 'far' }); k.put('concrete', box(0.8, 0.5, 0.8, 0.04), gs, land(gs, gd) + 0.12, gd, { tint: 0x9a8f82 }) }
  signFrame(k, SIGNS.linkedin, land(SIGNS.linkedin.s, SIGNS.linkedin.d) - 0.2)
  { const c = whole(k, 783.4, land(783.4, -5.4), -5.4, 0.1); c('enamel', box(1.0, 1.7, 0.6, 0.03), 0, 0.85, 0, { tint: 0x8b9489 }); c('dark', box(0.8, 1.4, 0.03, 0.006), 0, 0.9, 0.31, { tint: 0x5b625c }); c('enamel', box(0.7, 1.2, 0.5, 0.03), 1.1, 0.6, 0.05, { tint: 0x99907f }) }
  consoleAt(k, POSTS.linkedin, A)
}

/** What is left of the footbridge. */
function bridge(k: Kit) {
  const { put, batch, p, r } = k, S = SPAN, slope = Math.atan2(S.y1 - S.y0, S.to - S.from), long = (S.to - S.from) / Math.cos(slope), mid = (S.from + S.to) / 2, ym = (S.y0 + S.y1) / 2
  const pier = (s: number, top: number, w: number, z: number) => { put('concrete', box(w, 30, z, 0.05), s, top - 15.35, 0, { tint: 0xa69a8c }); put('concrete', box(w + 0.7, 0.5, z + 0.9, 0.04), s, top - 0.6, 0, { tint: 0xb0a496 }); for (let i = 1; i < 6; i++) put('dark', box(w + 0.02, 0.03, z + 0.02, 0), s, top - 0.8 - i * 2.4, 0, { tint: 0x5a5248, layer: 'far' }) }
  pier(mid + 0.4, ym - 0.62, 1.5, 1.9)
  const q = whole(k, mid, ym, 0, 0, 0, slope)
  // Planks of steel; two of them are missing.
  const n = 11, each = long / n; for (let i = 0; i < n; i++) q('metal', box(each - 0.03, 0.07, 2.5, 0.01), -long / 2 + (i + 0.5) * each, -0.035, 0, { tint: i % 3 ? 0x9c9284 : 0x8a6a54 })
  for (const z of [-1.18, 1.18]) {
    q('steel', box(long, 0.14, 0.10, 0.012), 0, -0.15, z, { tint: rust }); q('steel', box(long - 1.2, 0.10, 0.10, 0.012), 0.1, -1.02, z, { tint: rust })
    for (let i = 0; i < 8; i++) { const x0 = -long / 2 + 0.6 + (i / 8) * (long - 1.2), x1 = x0 + (long - 1.2) / 8; q('steel', stick(V(x0, i % 2 ? -0.98 : -0.2, z), V(x1, i % 2 ? -0.2 : -0.98, z), 0.032), 0, 0, 0, { tint: rust }) }
  }
  for (let i = 0; i < 6; i++) q('steel', box(0.08, 0.10, 2.4, 0.01), -long / 2 + 0.4 + i * (long - 0.8) / 5, -0.14, 0, { tint: rust })
  for (let i = 0; i < 5; i++) { const x = -long / 2 + 0.3 + i * 1.45, lean = i > 2 ? 0.16 * (i - 2) : 0; q('steel', stick(V(x, 0, -1.2), V(x + lean, 1.0 - lean * 0.3, -1.25 - lean), 0.026, 6), 0, 0, 0, { tint: iron }); if (i) { const w = i - 1 > 2 ? 0.16 * (i - 3) : 0; q('steel', stick(V(x - 1.45 + w, 1.0 - w * 0.3, -1.25 - w), V(x + lean, 1.0 - lean * 0.3, -1.25 - lean), 0.024, 6), 0, 0, 0, { tint: iron }) } }
  // Torn ends: bent beams and bars that reach for the next pier.
  for (const z of [-1.18, 1.18]) q('steel', tube([V(long / 2 - 0.1, -0.15, z), V(long / 2 + 0.7, -0.3, z), V(long / 2 + 1.3, -0.95 - r() * 0.4, z * 1.05)], 0.05, 6), 0, 0, 0, { tint: rust })
  pier((PYLON.from + PYLON.to) / 2, PYLON.y + 0.35, PYLON.to - PYLON.from - 0.7, 2.6)
  put('concrete', box(PYLON.to - PYLON.from, 0.62, 3.6, 0.05), (PYLON.from + PYLON.to) / 2, PYLON.y - 0.31, 0, { tint: 0xb0a496 })
  // The next span hangs by what is left of its bolts.
  { const h = whole(k, PYLON.to + 0.2, PYLON.y - 0.7, 0, 0, 0, -1.24), l = 7.4; for (const z of [-1.18, 1.18]) { h('steel', box(l, 0.14, 0.10, 0.012), l / 2, 0, z, { tint: rust }); h('steel', box(l - 0.8, 0.10, 0.10, 0.012), l / 2, -0.88, z, { tint: rust }); for (let i = 0; i < 8; i++) h('steel', stick(V((i / 8) * l, i % 2 ? -0.86 : -0.05, z), V(((i + 1) / 8) * l, i % 2 ? -0.05 : -0.86, z), 0.032), 0, 0, 0, { tint: rust }) } for (const i of [0, 1, 2, 4, 5, 8]) h('metal', box(0.7, 0.07, 2.5, 0.01), 0.4 + i * 0.8, 0.10, 0, { tint: i % 2 ? 0x9c9284 : 0x8a6a54 }) }
  // Cables that still cross, sagging, behind the way.
  for (const [d, sag, y] of [[-1.9, 2.2, 0.9], [-2.1, 2.9, 0.7], [-2.5, 1.7, 1.2]] as const) batch.add('rubber', cable(p(RAVINE.from - 0.4, A + y, d), p(RAVINE.to + 0.4, B + y, d), sag, 0.030, 6, 26), null, { s: 802, tint: 0x3f3c39 })
}

/** Where signals were taken apart: a low bunker, open to the front, with every kind of antenna on its roof. */
function lab(k: Kit, out: Out) {
  const { put, r, batch, p } = k, S = LAB, z = (S.back + S.front) / 2, deep = S.front - S.back, wide = S.to - S.from, mid = (S.from + S.to) / 2, top = B + S.high
  put('concrete', box(wide, 0.16, deep, 0.02), mid, B + 0.08, z, { tint: 0x9c9184 }); put('concrete', box(wide + 0.8, 0.42, deep + 0.9, 0.04), mid, top + 0.10, z, { tint: 0xa89c8e }); put('concrete', box(wide, S.high + 0.8, 0.3, 0.03), mid, B + S.high / 2 - 0.3, S.back, { tint: 0x9f9486 })
  for (const s of [S.from + 0.2, S.to - 0.2]) put('concrete', box(0.4, S.high + 0.8, deep, 0.03), s, B + S.high / 2 - 0.3, z, { tint: 0x9f9486 }); put('concrete', box(wide, 0.34, 0.34, 0.03), mid, top - 0.26, S.front - 0.25, { tint: 0xa89c8e }); for (const s of [S.from + 1.0, S.to - 1.0]) put('steel', box(0.12, S.high, 0.12, 0.012), s, B + S.high / 2, S.front - 0.2, { tint: rust })
  signFrame(k, SIGNS.leetcode, null); put('dark', box(6.1, 2.5, 0.16, 0.03), mid, B + 1.95, S.back + 0.42, { tint: 0x3a3e40 })
  for (const e of [-1, 1]) { put('dark', box(2.2, 1.7, 0.12, 0.02), mid + e * 4.75, B + 2.15, S.back + 0.60, { ry: -e * 0.22, tint: 0x3a3e40 }); put('steel', box(0.08, 1.4, 0.08, 0.01), mid + e * 4.75, B + 0.75, S.back + 0.5, { tint: iron }) }
  // Benches with whatever was being repaired.
  for (const [s, w] of [[S.from + 2.2, 2.6], [S.to - 2.2, 2.6]] as const) { put('metal', box(w, 0.06, 0.8, 0.01), s, B + 0.98, -5.5, { tint: 0x9a9082 }); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const q of [-5.85, -5.15]) put('steel', box(0.05, 0.82, 0.05, 0.005), s + x, B + 0.56, q, { tint: iron }); for (let i = 0; i < 4; i++) { const h = r.range(0.16, 0.36); put(i % 2 ? 'enamel' : 'dark', box(r.range(0.35, 0.6), h, 0.42, 0.012), s - w / 2 + 0.4 + i * 0.6, B + 1.01 + h / 2, -5.5, { ry: r.range(-0.2, 0.2), tint: i % 2 ? 0x8d988f : 0x6a6e70 }) } }
  // On the roof: helices, combs, and a few plain rods.
  const roof = top + 0.31, helix = (s: number, d: number, ry: number, el: number, long: number) => { const q = whole(k, s, roof, d, ry), up = V(0, Math.sin(el), Math.cos(el)), side = V(1, 0, 0), over = up.clone().cross(side), from = V(0, 1.0, 0); q('steel', cylinder(0.05, 1.0, 10, 0), 0, 0.5, 0, { tint: iron }); q('steel', stick(from, from.clone().addScaledVector(up, long), 0.022), 0, 0, 0, { tint: iron }); q('metal', cylinder(0.42, 0.02, 24, 0), 0, 1.0, 0, { rx: HALF - el, tint: 0xa59b8c }); q('steel', tube(Array.from({ length: 73 }, (_, i) => { const a = (i / 12) * TAU; return from.clone().addScaledVector(up, 0.08 + (i / 72) * (long - 0.1)).addScaledVector(side, Math.cos(a) * 0.24).addScaledVector(over, Math.sin(a) * 0.24) }), 0.013, 5, 2), 0, 0, 0, { tint: 0xc98a54 }) }
  helix(S.from + 1.6, -4.6, 0.7, 0.7, 2.3); helix(S.from + 3.4, -5.4, 0.5, 0.85, 2.3); helix(S.from + 2.4, -6.4, 0.9, 0.75, 2.0)
  { const q = whole(k, S.to - 2.4, roof, -5.2, -0.5); q('steel', cylinder(0.05, 3.4, 10, 0), 0, 1.7, 0, { tint: iron }); q('steel', box(4.2, 0.06, 0.06, 0.006), 0.2, 3.3, 0, { rz: 0.10, tint: iron }); for (let i = 0; i < 13; i++) { const x = -1.8 + i * 0.32; q('steel', cylinder(0.011, 0.35 + 1.9 * (1 - i / 13), 5, 0), x + 0.2, 3.3 + x * 0.10, 0, { rx: HALF, tint: 0xb8b0a2 }) } }
  for (const [s, h] of [[S.from + 5.2, 5.2], [S.from + 5.9, 3.8], [S.to - 5.1, 6.0]] as const) { put('steel', cylinder(0.028, h, 7, 0, 0.012), s, roof + h / 2, -6.3, { tint: iron }); put('steel', cylinder(0.07, 0.3, 10, 0.01), s, roof + 0.15, -6.3, { tint: rust }) }
  for (let i = 0; i < 5; i++) { const s = S.from + 1 + i * 2.6; batch.add('rubber', cable(p(s, roof + 0.05, S.front + 0.1), p(s + r.range(-0.6, 0.6), B + r.range(1.4, 2.4), S.front - 0.05), 0.1, 0.014, 5, 8), null, { s, tint: 0x3f3c39 }) }
  consoleAt(k, POSTS.leetcode, B); out.perches.push(p(S.from + 6.6, roof, -3.0), p(S.from + 7.3, roof, -3.1), p(S.to - 3.4, roof, -3.2))
}

/** The deck under the great dish, and the house from which it was steered. */
function deck(k: Kit) {
  const { put, run, batch, p } = k, D = DECK, a = D.from - D.ramp, b = D.to + D.ramp
  run('metal', [[-3.3, 0], [3.3, 0]], a, b, { open: true, y: way, tint: 0xa99e90 }); run('metal', [[3.3, 0], [3.3, -0.22]], a, b, { open: true, y: way, tint: 0x8f7a68 }); run('metal', [[-3.3, -0.22], [-3.3, 0]], a, b, { open: true, y: way, tint: 0x8f7a68 })
  for (let s = a + 1.4; s < b; s += 1.4) put('dark', box(0.03, 0.006, 6.5, 0), s, way(s) + 0.003, 0, { rz: s < D.from ? 0.29 : s > D.to ? -0.29 : 0, tint: 0x4a4640 })
  run('enamel', [[3.02, 0.006], [3.22, 0.006]], D.from, D.to, { open: true, y: way, tint: 0xc79a3e })
  for (let s = D.from + 0.4; s < D.to; s += 3.05) for (const d of [-3.0, 3.0]) put('steel', box(0.16, 1.5, 0.16, 0.012), s, C - 0.9, d, { tint: rust })
  for (let s = D.from + 0.4; s < D.to - 3; s += 3.05) batch.add('steel', stick(p(s, B - 0.05, 3.0), p(s + 3.05, C - 0.2, 3.0), 0.028), null, { s, tint: rust })
  rail(k, Array.from({ length: 9 }, (_, i) => [D.from + 0.2 + i * 2.1, C, -3.15])); signFrame(k, SIGNS.open, C)
  consoleAt(k, POSTS.open, C)
  // The three relays: a cabinet, and above it a sign that says what it passes on.
  for (const s of RELAYS) { const q = whole(k, s, C, -2.6); q('enamel', box(1.3, 1.35, 0.62, 0.03), 0, 0.68, 0, { tint: 0x8d988f }); q('dark', box(1.06, 0.92, 0.03, 0.006), 0, 0.74, 0.315, { tint: 0x5b625c }); for (const x of [-0.5, 0.5]) q('steel', box(0.06, 0.8, 0.06, 0.008), x, 1.7, -0.1, { tint: iron }); q('dark', box(2.75, 0.62, 0.12, 0.02), 0, 2.20, -0.06, { tint: 0x4c4f50 }) }
  // The house: a band of windows towards the dish and towards us.
  const H = { s: 836.6, d: -13.5, w: 8.4, h: 3.6, z: 4.6 }, y = land(H.s, H.d) - 0.3, q = whole(k, H.s, y, H.d, 0.12)
  q('concrete', box(H.w, 1.3, H.z, 0.04), 0, 0.65, 0, { tint: 0xa3988a }); q('concrete', box(H.w + 0.9, 0.36, H.z + 1.0, 0.04), 0, H.h + 0.1, 0, { tint: 0xb0a496 }); q('concrete', box(H.w, H.h, 0.3, 0.03), 0, H.h / 2, -H.z / 2 + 0.15, { tint: 0x93897c }); for (const x of [-1, 1]) q('concrete', box(0.3, H.h, H.z, 0.03), (x * (H.w - 0.3)) / 2, H.h / 2, 0, { tint: 0x9a9082 })
  for (let i = 0; i <= 6; i++) q('metal', box(0.09, 2.2, 0.12, 0.01), -H.w / 2 + 0.2 + (i / 6) * (H.w - 0.4), 2.35, H.z / 2 - 0.12, { tint: 0x77736a }); q('steel', cylinder(0.04, 5, 8, 0), 2.8, H.h + 2.6, -1, { tint: iron }); q('steel', box(1.5, 0.03, 0.03, 0), 2.8, H.h + 4.2, -1, { tint: iron }); q('metal', box(1.6, 0.9, 1.2, 0.04), -2.2, H.h + 0.7, -0.4, { tint: 0x9a9284 })
  // Around the foot of the dish: a ring road for its weight, stairs, and a door nobody closed.
  const g = whole(k, GREAT.s, land(GREAT.s, GREAT.d) - 0.1, GREAT.d); g('concrete', cylinder(GREAT.radius * 0.5, 0.7, 40, 0.06), 0, 0.2, 0, { tint: 0xa3988a }); g('steel', ring(GREAT.radius * 0.45, 0.14, 0.14, 48), 0, 0.62, 0, { tint: rust }); g('dark', box(1.1, 2.1, 0.12, 0.02), 0, 1.6, GREAT.radius * 0.262, { rx: -0.10, tint: 0x3c3f40 })
  for (let i = 0; i < 40; i++) { const t = i / 40, a0 = -0.6 + t * 4.6, h = 0.7 + t * (GREAT.high - GREAT.radius * 0.36 - 2.4), R = GREAT.radius * lerp(0.255, 0.215, t) + 0.55; g('metal', box(0.9, 0.05, 0.34, 0.006), Math.cos(a0) * R, h, Math.sin(a0) * R, { ry: -a0, tint: 0x8a857c }); if (i % 3 === 0) g('steel', cylinder(0.02, 1.0, 6, 0), Math.cos(a0) * (R + 0.4), h + 0.5, Math.sin(a0) * (R + 0.4), { tint: iron }) }
}

/** Poles along the way, wires between them, and strips of cloth that somebody tied there against birds. */
function line(k: Kit, out: Out) {
  const { put, batch, p, r } = k, runs = [[772.5, 777, 781.6], [814.0, 829.6, 834.2], [861.8, 866.6, 871.2, 877, 884]] as const, d = -5.0
  for (const list of runs) list.forEach((s, i) => {
    const y = land(s, d), h = 3.5; put('wood', cylinder(0.075, h + 0.4, 9, 0.01, 0.055), s, y + h / 2 - 0.2, d, { rz: 0.03 * (i % 2 ? 1 : -1), tint: 0x8a7258 }); put('wood', box(0.10, 0.09, 1.1, 0.01), s, y + h - 0.25, d, { tint: 0x7f6950 }); for (const z of [-0.45, 0.45]) put('enamel', cylinder(0.035, 0.10, 10, 0.01), s, y + h - 0.15, d + z, { tint: 0xc9d2cc }); out.perches.push(p(s, y + h - 0.19, d + 0.12))
    if (!i) return
    const before = list[i - 1]!, y0 = land(before, d) + h - 0.10, y1 = y + h - 0.10; if (s - before > 9) return
    for (const z of [-0.45, 0.45]) batch.add('rubber', cable(p(before, y0, d + z), p(s, y1, d + z), 0.35, 0.011, 4, 12), null, { s, tint: 0x3a3835 })
    for (let j = 1; j < 7; j++) { const t = (j + r.range(-0.2, 0.2)) / 7, long = r.range(0.45, 0.95), g = new THREE.PlaneGeometry(0.20, long, 2, 7).translate(0, -long / 2, 0).toNonIndexed(), pos = g.getAttribute('position'), wear = new Float32Array(pos.count); for (let v = 0; v < pos.count; v++) wear[v] = clamp(-pos.getY(v) / long) ** 1.2 * 2.6; g.setAttribute('aWear', new THREE.BufferAttribute(wear, 1)); put('cloth', g, lerp(before, s, t), lerp(y0, y1, t) - 0.35 * 4 * t * (1 - t), d + 0.45, { ry: r.range(-0.4, 0.4), rz: -0.5, tint: r.pick([0xb8513a, 0xd9c7a4, 0xc79a3e, 0x6f8a94]), layer: 'far' }) }
  })
}

function gate(k: Kit) {
  const { put, batch, p } = k, y = B
  for (const [d, h] of [[-3.4, 3.6], [3.6, 0.9]] as const) { put('concrete', box(0.7, h + 0.6, 0.7, 0.05), GATE7, y + h / 2 - 0.3, d, { tint: 0xa3988a }); if (h > 2) put('concrete', box(0.95, 0.18, 0.95, 0.03), GATE7, y + h + 0.05, d, { tint: 0xb0a496 }) }
  for (let i = 0; i < 7; i++) { const s = GATE7 + 0.1, d = -4.6 - i * 2.1; if (!firm(s, d)) break; put('steel', cylinder(0.035, 2.3, 7, 0), s, land(s, d) + 1.1, d, { tint: iron }); if (i) for (const h of [0.5, 1.2, 1.9]) batch.add('steel', stick(p(s, land(s, d + 2.1) + h, d + 2.1), p(s, land(s, d) + h, d), 0.010, 4), null, { s, tint: 0x77736e }) }
  { const q = whole(k, GATE7 + 1.6, y, -3.9, 0.9, -0.12); for (const h of [0.15, 1.1, 2.0]) q('steel', box(3.4, 0.06, 0.06, 0.008), 0, h, 0, { tint: rust }); for (let i = 0; i < 10; i++) q('steel', box(0.035, 1.9, 0.035, 0.004), -1.65 + i * 0.367, 1.08, 0, { tint: rust }) }
}

/** Boulders, and trees that grew the way the wind let them. */
function nature(k: Kit) {
  const { put, r } = k
  for (let i = 0; i < 130; i++) { const s = r.range(TERRACE.to + 1, GATE7 + 20), front = r.chance(0.3), d = front ? r.range(4.6, 11) : r.range(-26, -4.4); if (!inside(s) || !firm(s, d, 0.8) || (s > LAB.from - 1 && s < LAB.to + 1 && d < 0 && d > -9) || (Math.hypot(s - TOWER7.s, d - TOWER7.d) < 3.2) || Math.hypot(s - GREAT.s, d - GREAT.d) < 7 || (s > 831 && s < 842 && d < -10 && d > -17) || (s > 834 && s < 861 && d > -5)) continue; const size = (front ? 0.2 : 0.28) * (0.5 + 2.6 * r() ** 3); put('concrete', rubble(size, r), s, land(s, d) + size * 0.16, d, { ry: r() * 6, rz: r.range(-0.2, 0.2), scale: [r.range(0.9, 1.7), r.range(0.7, 1.1), r.range(0.8, 1.3)], tint: rocky }) }
  // Along the edge of the cut the rock comes through.
  for (let i = 0; i < 44; i++) { const e = r.chance(0.5), d = r.chance(0.6) ? r.range(-15, -3.4) : r.range(3.6, 12), s = e ? RAVINE.from - r.range(1.6, 4.4) : RAVINE.to + r.range(1.6, 4.4); if (!firm(s, d, 0.9) || Math.hypot(s - TOWER7.s, d - TOWER7.d) < 3.4 || (s > LAB.from - 1 && d < 0 && d > -9)) continue; const size = r.range(0.25, d < 0 ? 0.95 : 0.4); put('concrete', rubble(size, r), s, land(s, d) + size * 0.10, d, { ry: r() * 6, rz: r.range(-0.25, 0.25), scale: [r.range(0.9, 1.5), r.range(0.6, 1), r.range(0.8, 1.3)], tint: rocky }) }
  // Trunk lines that were only ever meant to lie here for one season, and the posts that say where.
  const trunk = (from: number, to: number, d: (s: number) => number, thick: number) => { const run: THREE.Vector3[] = []; for (let s = from; s <= to; s += 1.1) { const at = d(s) + 0.35 * wander(s * 0.7, 61 + thick * 100); run.push(k.p(s, land(s, at) + thick * 0.35 + 0.05 * wander(s * 1.3, 62), at)) } k.batch.add('rubber', tube(run, thick, 6, 3), null, { s: (from + to) / 2, tint: 0x4a4440 }) }
  for (const [a, b, d, thick] of [[773, 789, 4.6, 0.055], [773, 789, 4.95, 0.035], [815, 833, 5.2, 0.055], [817, 834, 5.6, 0.035], [861, 884, 4.8, 0.05]] as const) trunk(a, b, (s) => d + Math.sin(s * 0.42) * 0.5, thick)
  for (const [s, d] of [[776.4, 5.6], [783.1, 5.5], [788.3, 5.3], [818.6, 6.2], [826.3, 6.0], [832.4, 6.3], [865.2, 5.8], [873.0, 5.7]] as const) { const lean = r.range(-0.16, 0.16), h = r.range(0.62, 0.9); put('concrete', box(0.13, h, 0.13, 0.015), s, land(s, d) + h / 2 - 0.06, d, { rz: lean, ry: r() * 0.6, tint: 0xb9ab98 }); put('steel', box(0.135, 0.10, 0.135, 0.01), s - Math.sin(lean) * h * 0.36, land(s, d) + h * 0.86 - 0.06, d, { rz: lean, tint: 0xb8542c }) }
  const bare = [growTree(71, { height: 7.5, spread: 1.35, trunk: 0.20, leaves: 0, fork: 6 }), growTree(74, { height: 6, spread: 1.5, trunk: 0.17, leaves: 0, fork: 5 })]
  for (const [i, s, d, size, ry] of [[0, 781.4, -11.5, 1.0, 0.4], [1, 814.2, -10.6, 1.0, 2.1], [1, 831.6, -8.4, 0.85, 0.8], [0, 864.6, -12.5, 1.1, 2.9], [1, 875.4, -9.0, 1.0, 1.2]] as const) if (firm(s, d)) put('bark', bare[i]!.wood, s, land(s, d) - 0.1, d, { ry, rz: 0.24, scale: size, tint: 0x8f7a68 })
}

/** Where the dishes stand, and where each of them was looking when it stopped. */
function dishes(k: Kit, out: Out) {
  const on = (list: DishAt[], s: number, d: number, radius: number, high: number, az: number, el: number, quick = 1) => list.push({ p: k.p(s, land(s, d) - 0.15, d), radius, high, az, el, quick })
  on(out.near, GREAT.s, GREAT.d, GREAT.radius, GREAT.high, 1.9, 0.10, 0.55)
  on(out.near, 757.4, -11.5, 3.3, 4.6, -0.7, 0.42); on(out.near, 773.8, -14.5, 4.4, 6.2, 2.4, 0.15, 0.8); on(out.near, 832.2, -21, 4.0, 5.6, -1.2, 0.30, 0.9); on(out.near, 866.8, -16.5, 4.4, 6.2, 0.9, 0.12, 0.8)
  on(out.near, 753.4, -4.4, 0.42, 1.12, 0.4, 0.4, 3.2)
}
