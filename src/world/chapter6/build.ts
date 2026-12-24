import * as THREE from 'three'
import { TAU } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Materials } from '../../engine/materials'
import type { Pane } from '../../fx/city'
import type { Flat } from '../../fx/office'
import { chairParts } from '../chapter5/build'
import { LEVEL } from '../chapter5/layout'
import { bar, box, boxUv, cable, circle, cylinder, lathe, type P2, plate, ring, round, tube } from '../geometry'
import { HALF, type Kit, kit, type Put } from '../kit'
import type { Path } from '../path'
import { detail6 } from './detail'
import { BOWL, crossing, FIRST, FLOOR, GALLERY, GATE6, HOLE, SECOND, STAGE, STAIRS, stairs, TRUSS, TUNNEL, WAY_OUT, WRECK } from './layout'

const F = FLOOR, L = LEVEL, PI = Math.PI
const pale = 0xb4b2a8, frame = 0x5a5e5e, brass = 0xc89a4c
/** Upright screens step far back, so the floor in front goes on that far. */
const NEAR = 50
/** Stands end a little behind the way, so that nothing of them stands between the robot and the lens. */
const END = 0.036, HIGH = 0.062
/** The one table that was carried up onto the stage. */
export const TEAM = { s: 696.1, d: -5.2, ry: -0.42 }
export const BACK6 = { tunnel: -3.4, out: -4.2 }

/** What the living part of the chapter needs to know about the set. */
export interface Set6 {
  /** The tunnel and its doors, which are seen before anything else is. */
  front: THREE.Group; group: THREE.Group
  seats: { m: THREE.Matrix4; tone: number }[]
  crowd: THREE.Vector3[]
  screens: Flat[]; rooms: Pane[]; glass: Flat[]
  confetti: THREE.Vector3[]
}

/** Every surface of the arena that never moves. */
export function* buildArena(materials: Materials, path: Path): Steps<Set6> {
  const first = kit(materials, path, 6060), k = kit(materials, path, 6061), out: Omit<Set6, 'front' | 'group'> = { seats: [], crowd: [], screens: [], rooms: [], glass: [], confetti: [] }
  doorway(first)
  yield
  tunnel(k, out)
  yield
  const b = bowl(k)
  stands(k, b, out)
  yield
  flanks(k)
  yield
  ground(k, b)
  yield
  roof(k, b)
  yield
  stage(k, b, out)
  yield
  pods(k, b, out)
  yield
  props(k, out)
  yield
  far(k, out)
  yield
  wayOut(k, out)
  yield
  yield* detail6(k, BACK6, (s, y, d, w, h, z, ry, tint) => box6(k, s, y, d, w, h, z, ry, tint))
  yield
  return { front: (yield* first.batch.pieces()), group: (yield* k.batch.pieces()), ...out }
}

type Out = Omit<Set6, 'front' | 'group'>
interface Bowl { m: THREE.Matrix4; at: (r: number, a: number, y: number, ry?: number, rx?: number, rz?: number) => THREE.Matrix4; spin: (material: Parameters<Kit['put']>[0], profile: P2[], from: number, to: number, o?: Put & { soft?: boolean }) => void }

/** Round things, placed by angle: 0 is to the right along the way, a quarter turn back is the far end of the hall. */
function bowl(k: Kit): Bowl {
  const m = k.at(BOWL.s, F, BOWL.d)
  const at: Bowl['at'] = (r, a, y, ry = 0, rx = 0, rz = 0) => m.clone().multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().setPosition(r, y, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, -HALF + ry, rz, 'YXZ')))
  // Cut into eight, so that what is behind the lens can be left out.
  const spin: Bowl['spin'] = (material, profile, from, to, o = {}) => {
    const n = Math.max(1, Math.ceil((to - from) / (PI / 8) - 0.01)), widest = Math.max(...profile.map((p) => p[0]))
    for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n; k.batch.add(material, lathe(profile, Math.max(3, Math.round(((b - a) * widest) / 1.25)), { from: a, to: b, soft: o.soft ?? false }), m, { s: BOWL.s + Math.cos((a + b) / 2) * widest, layer: o.layer ?? 'far', ...(o.tint !== undefined ? { tint: o.tint } : {}) }) }
  }
  return { m, at, spin }
}

/** The frame of the doors at the end of the archives' corridor. The doors themselves can move. */
function doorway(k: Kit) {
  const { put } = k, h = TUNNEL.ceil - L, B = TUNNEL.from
  put('dark', box(0.6, h + 0.4, 0.5, 0.04), B, L + h / 2, -2.55); put('dark', box(0.6, h + 0.4, 0.5, 0.04), B, L + h / 2, 2.55); put('dark', box(0.6, 0.4, 5.4, 0.04), B, L + h - 0.12, 0)
  for (const [d0, d1] of [[-6.0, -2.7], [2.7, 9]] as const) put('concrete', box(0.5, h, d1 - d0, 0.03), B, L + h / 2, (d0 + d1) / 2, { tint: 0x8c9492 })
  put('metal', box(0.62, 0.012, 5.0, 0), B, L + 0.006, 0, { tint: 0x8a8272 })
  // Seen from the corridor there is nothing towards the lens. Looking back, there is a wall: it only has this one side, and it hides what lies behind it once the doors are shut.
  for (const [d0, d1, y0, y1] of [[8.98, NEAR, L - 1, L + 16], [-9, 8.98, L + h - 0.02, L + 16]] as const) put('concrete', new THREE.PlaneGeometry(d1 - d0, y1 - y0, 4, 2).rotateY(HALF).toNonIndexed(), B + 0.24, (y0 + y1) / 2, (d0 + d1) / 2, { tint: 0x7a7c78, layer: 'far' })
}
/** One leaf of it: tall, heavy, padded with metal. `e` is the side it belongs to. */
export function leaf(add: (m: 'metal', g: THREE.BufferGeometry, x: number, y: number, z: number, tint: number, rz?: number) => void, e: number) {
  const h = TUNNEL.ceil - L
  add('metal', box(0.22, h - 0.35, 2.24, 0.03), 0, (h - 0.35) / 2, 0, 0xa8a294); for (const x of [-0.12, 0.12]) { for (const y of [0.55, 1.55, 2.55]) add('metal', box(0.10, 0.70, 1.70, 0.05), x, y, e * 0.03, 0xbcb4a0); add('metal', cylinder(0.030, 1.5, 12, 0.008), x * 1.85, 1.35, -e * 0.915, 0xe0c890); for (const y of [0.75, 1.95]) add('metal', cylinder(0.022, 0.12, 8, 0), x * 1.42, y, -e * 0.915, 0xe0c890, HALF) }
}

/** The way the players took: concrete, cables, and boxes that nobody came back for. */
function tunnel(k: Kit, out: Out) {
  const { put, run, r, batch, p, debris } = k, A = TUNNEL.from + 0.25, B = TUNNEL.to, back = BACK6.tunnel, h = TUNNEL.ceil - L
  run('floor', [[back, 0], [NEAR, 0]], A, B + 0.2, { open: true, y: () => L, tint: 0x9a9a94 }); run('concrete', [[back, h], [back, 0]], A, B, { open: true, y: () => L, tint: pale }); run('concrete', [[NEAR, h], [back, h]], A, B, { open: true, y: () => L, tint: 0x8a8a84 })
  run('concrete', [[back + 0.10, 0], [back + 0.10, 0.22], [back, 0.26]].reverse() as P2[], A, B, { open: true, y: () => L, tint: 0x6a6a66 }); run('metal', [[back + 0.06, 1.02], [back + 0.06, 1.18], [back, 1.20]].reverse() as P2[], A, B, { open: true, y: () => L, tint: 0x8a7a58 })
  for (let s = A + 1.2; s < B; s += 2.75) { put('concrete', box(0.34, 0.42, NEAR - back, 0.03), s, L + h - 0.20, (NEAR + back) / 2, { tint: 0x9a9a94 }); put('concrete', box(0.34, h, 0.26, 0.03), s, L + h / 2, back + 0.12, { tint: 0x9a9a94 }) }
  // Everything the evening needed ran along this ceiling.
  for (const [d, y, q] of [[-2.7, h - 0.62, 0.10], [-2.35, h - 0.58, 0.06], [-2.15, h - 0.60, 0.045]] as const) k.pipe('dark', d, L + y, q, A, B, { every: 2.75 }); run('dark', bar(-1.75, -1.05, h - 0.62, h - 0.52, 0.02), A, B, { y: () => L })
  for (let i = 0; i < 5; i++) { const s = 639 + i * 2.7; batch.add('rubber', tube([p(s, L + h - 0.55, -1.5 + r() * 0.3), p(s + 0.9, L + h - 0.72 - r() * 0.2, -1.3), p(s + 2.0, L + h - 0.56, -1.4)], 0.028, 7, 6), null, { s }) }
  // Two doors to rooms where people waited for their turn.
  for (const s of [641.2, 647.4]) { put('dark', box(1.30, 2.36, 0.10, 0.02), s, L + 1.18, back + 0.03, { tint: frame }); put('metal', box(1.08, 2.20, 0.06, 0.015), s, L + 1.10, back + 0.10, { tint: s > 645 ? 0x6a5a48 : 0x56646a }); put('steel', cylinder(0.018, 0.16, 8, 0), s + 0.40, L + 1.04, back + 0.18, { rz: HALF }); out.rooms.push({ m: k.at(s - 0.16, L + 1.66, back + 0.135), w: 0.42, h: 0.62, deep: 3, hue: 0xffc888, level: s > 645 ? 0.5 : 0.0, kind: 0 }) }
  box6(k, 643.7, L, -2.65, 1.10, 0.72, 0.62, 0.04); box6(k, 643.6, L + 0.72, -2.68, 0.80, 0.46, 0.52, -0.10); box6(k, 645.0, L, -2.75, 0.74, 0.92, 0.60, 0.12)
  // A roll of banners, leaning, and a trolley.
  for (const [s, rz, t] of [[649.7, 0.10, 0x7a3a30], [650.0, 0.05, 0x3a5a62], [650.25, -0.04, 0xa8843c]] as const) put('cloth', cylinder(0.075, 2.4, 14, 0.01), s, L + 1.19, back + 0.36, { rz, rx: -0.10, tint: t })
  put('metal', box(1.3, 0.05, 0.75, 0.01), 639.4, L + 0.26, -2.55, { tint: 0x7a7a72 }); for (const x of [-0.5, 0.5]) for (const z of [-0.28, 0.28]) put('rubber', cylinder(0.075, 0.05, 14, 0.01), 639.4 + x, L + 0.085, -2.55 + z, { rx: HALF }); for (const z of [-0.33, 0.33]) put('steel', cylinder(0.018, 0.9, 8, 0), 638.78, L + 0.72, -2.55 + z); put('steel', cylinder(0.018, 0.66, 8, 0), 638.78, L + 1.16, -2.55, { rx: HALF }); box6(k, 639.5, L + 0.285, -2.55, 0.62, 0.40, 0.44, 0.2)
  debris(A + 1, B - 1, L, -3.0, 3.6, 26, 0.07)
}
/** A case for equipment: board with metal edges and ball corners. */
function box6(k: Kit, s: number, y: number, d: number, w: number, h: number, z: number, ry: number, tint = 0x2e3436) {
  const c = Math.cos(ry), n = Math.sin(ry), on = (m: 'panel' | 'metal' | 'steel' | 'dark', g: THREE.BufferGeometry, x: number, up: number, out: number, t: number) => k.put(m, g, s + x * c + out * n, y + up, d - x * n + out * c, { ry, tint: t })
  on('panel', box(w - 0.02, h - 0.02, z - 0.02, 0.01), 0, h / 2, 0, tint); for (const e of [-1, 1]) for (const v of [0.02, h * 0.62, h - 0.02]) on('metal', box(w, 0.035, 0.02, 0.004), 0, v, e * (z / 2 - 0.004), 0xb0b0a8); for (const x of [-1, 1]) for (const e of [-1, 1]) on('metal', box(0.035, h, 0.035, 0.006), x * (w / 2 - 0.012), h / 2, e * (z / 2 - 0.012), 0xb0b0a8)
  on('dark', box(0.18, 0.10, 0.02, 0.006), 0, h * 0.40, z / 2 + 0.004, 0x3a3a38); for (const x of [-0.3, 0.3]) on('steel', box(0.07, 0.09, 0.025, 0.006), x * w, h * 0.62, z / 2 + 0.006, 0xd0c8b0)
}

/** Lower stand, gallery, the boxes behind it, and the upper stand. */
function stands(k: Kit, b: Bowl, out: Out) {
  const { r } = k, a0 = PI - END, a1 = TAU + END, c0 = PI + HIGH, c1 = TAU - HIGH
  // From the wall of the gallery down to the edge of the floor, step by step.
  const low: P2[] = [[BOWL.wall, 6], [BOWL.rows, 6]]; for (let i = 10; i >= 0; i--) low.push([BOWL.floor + i + 1, 0.5 + i * 0.5], [BOWL.floor + i, 0.5 + i * 0.5]); low.push([BOWL.floor, 0])
  b.spin('concrete', low, a0, a1, { tint: 0x8f9290 })
  const cap: P2[] = [[BOWL.wall, 0], [BOWL.wall, 6], [BOWL.rows, 6]]; for (let i = 10; i >= 0; i--) cap.push([BOWL.floor + i + 1, 0.5 + i * 0.5], [BOWL.floor + i, 0.5 + i * 0.5]); cap.push([BOWL.floor, 0])
  for (const [a, s] of [[a0, STAIRS.from], [a1, GALLERY.right]] as const) k.batch.add('concrete', plate([...cap].reverse(), 0.12, 0), b.m.clone().multiply(new THREE.Matrix4().makeRotationY(-a)), { s, tint: 0x747876 })
  // A wall around the floor with dead boards on it, and a rail along the gallery.
  b.spin('dark', [[BOWL.floor + 0.02, 0], [BOWL.floor + 0.02, 1.14], [BOWL.floor - 0.10, 1.14], [BOWL.floor - 0.10, 0]], a0 + 0.02, a1 - 0.02, { tint: 0x767c7c })
  for (const y of [6.55, 7.05]) b.spin('metal', circle(0.028, 8, BOWL.rows + 0.10, y).concat([[BOWL.rows + 0.128, y]]), a0, a1, { soft: true, tint: 0x9a9688 }); for (let a = a0 + 0.02; a < a1; a += 0.052) k.batch.add('metal', box(0.045, 1.06, 0.045, 0), b.at(BOWL.rows + 0.10, a, 6.53), { s: BOWL.s + Math.cos(a) * BOWL.rows, tint: 0x9a9688, layer: 'far' })
  // Boxes behind the gallery: in some of them somebody left the light on.
  b.spin('concrete', [[BOWL.wall, 9.42], [BOWL.wall, 6]], c0, c1, { tint: 0x767a78 })
  for (let i = 0; i < 26; i++) { const a = c0 + 0.06 + (i / 25) * (c1 - c0 - 0.12), wide = 3.7; if (i % 5 === 2) { k.batch.add('dark', box(1.9, 2.5, 0.2, 0), b.at(BOWL.wall - 0.02, a, 7.25), { s: BOWL.s + Math.cos(a) * 38, layer: 'far', tint: 0x2a2c2c }); continue }
    out.rooms.push({ m: b.at(BOWL.wall - 0.08, a, 7.85), w: wide, h: 2.1, deep: 4, hue: r.pick([0xffc27a, 0xffd9a0, 0xcfe0e4]), level: r.chance(0.36) ? r.range(0.18, 0.55) : 0, kind: 0 }); for (const e of [-1, 1]) k.batch.add('dark', box(0.14, 2.3, 0.16, 0), b.at(BOWL.wall - 0.10, a + (e * (wide / 2 + 0.05)) / BOWL.wall, 7.85), { s: BOWL.s + Math.cos(a) * 38, layer: 'far', tint: frame }) }
  // The upper stand hangs over it.
  const high: P2[] = [[BOWL.back, 27], [BOWL.back, 18.7]]; for (let i = 13; i >= 0; i--) high.push([BOWL.upper + 1.5 + i, 10.6 + i * 0.62], [BOWL.upper + 0.5 + i, 10.6 + i * 0.62]); high.push([BOWL.upper + 0.32, 10.6], [BOWL.upper + 0.32, 11.5], [BOWL.upper, 11.5], [BOWL.upper, 9.3], [BOWL.wall + 0.1, 9.42])
  // Where it is cut off beside the doors one must not look into it.
  const cut: P2[] = [[BOWL.back, 9.42], ...high.slice(1)]
  for (const [a, s] of [[c0, STAIRS.from], [c1, GALLERY.right]] as const) k.batch.add('concrete', plate([...cut].reverse(), 0.12, 0), b.m.clone().multiply(new THREE.Matrix4().makeRotationY(-a)), { s, tint: 0x6c706e, layer: 'far' })
  b.spin('concrete', high, c0, c1, { tint: 0x858886 }); b.spin('metal', [[BOWL.upper + 0.4, 11.56], [BOWL.upper - 0.05, 11.56], [BOWL.upper - 0.05, 11.42]], c0, c1, { tint: 0x8a8678 })
  // Seats, with stairs left free between the blocks. A few are gone.
  const block = 0.262, seat = (radius: number, y: number, a: number) => { const tone = (Math.floor((a - PI) / block) % 2 ? 0.55 : 0.05) + r() * 0.4; out.seats.push({ m: b.at(radius, a, y, r.range(-0.03, 0.03), 0, r.chance(0.03) ? r.range(-0.5, 0.5) : 0), tone }); if (r.chance(0.75)) out.crowd.push(new THREE.Vector3().setFromMatrixPosition(b.at(radius - 0.1, a, y + 0.95))) }
  const fill = (rows: number, r0: number, y0: number, rise: number, from: number, to: number) => { for (let i = 0; i < rows; i++) { const radius = r0 + i + 0.66, step = 0.60 / radius; for (let a = from; a < to; a += step) { const free = (((a - PI) % block) + block) % block; if (free < 1.15 / radius || r.chance(0.035)) continue; seat(radius, y0 + i * rise, a) } } }
  fill(11, BOWL.floor, 0.5, 0.5, PI + 0.01, TAU - 0.01); fill(14, BOWL.upper + 0.5, 10.6, 0.62, c0 + 0.02, c1 - 0.02)
  // The steps of those stairs, half as high as a row.
  for (let i = 0; i < 12; i++) { const a = PI + block * i; for (let j = 0; j < 11; j++) if (a > a0 + 0.05 && a < a1 - 0.05) k.batch.add('concrete', box(1.0, 0.26, 0.5, 0), b.at(BOWL.floor + j + 0.78, a + 0.5 / BOWL.floor * 0.9, 0.5 + j * 0.5 + 0.12), { s: BOWL.s + Math.cos(a) * 30, layer: 'far', tint: 0xa8a294 }) }
}

/** Where the way passes through the stands: stairs, the gallery on both sides, and the tall ends of the hall. */
function flanks(k: Kit) {
  const { put, r, torn } = k, wide = 3.6, n = 24
  const step = (s0: number, s1: number, y: number, edge = true) => { const mid = (s0 + s1) / 2; put('concrete', box(s1 - s0 + 0.01, y - F + 0.3, wide, 0.012), mid, (y + F - 0.3) / 2, 0, { tint: 0xa4a49c }); if (edge) put('metal', box(0.06, 0.012, wide - 0.1, 0), mid + (mid < BOWL.s ? 1 : -1) * ((s1 - s0) / 2 - 0.035), y + 0.003, 0, { tint: brass }) }
  const long = (STAIRS.to - STAIRS.from) / n
  for (let i = 0; i < n; i++) { const s = STAIRS.from + i * long, [g0, g1] = STAIRS.gap; for (const [p, q] of [[s, Math.min(s + long, g0)], [Math.max(s, g1), s + long]] as const) if (q - p > 0.06) step(p, q, stairs(s + long), q - p > long * 0.8) }
  const right = BOWL.s + crossing(BOWL.floor); for (let i = 0; i < n; i++) { const s = right + i * long; if (s + long > HOLE.to) step(Math.max(s, HOLE.to), s + long, stairs(s), s > HOLE.to) }
  // Broken ends: steel still sticks out, but not into the way.
  for (const [s, e, y] of [[STAIRS.gap[0], 1, stairs(STAIRS.gap[0])], [STAIRS.gap[1], -1, stairs(STAIRS.gap[1])], [HOLE.to, -1, stairs(HOLE.to)]] as const) for (let i = 0; i < 7; i++) { const d = i < 4 ? r.range(-1.7, -0.9) : r.range(0.9, 1.7), q = r.range(0.25, 0.7); k.batch.add('steel', tube([k.p(s - e * 0.1, y - 0.35 - r() * 0.8, d), k.p(s + e * q * 0.5, y - 0.5 - r() * 0.8, d), k.p(s + e * q, y - 0.9 - r() * 0.9, d + 0.1)], 0.015, 5, 4), null, { s, tint: 0x9a7a62 }) }
  for (const s of [STAIRS.gap[0], STAIRS.gap[1], HOLE.to]) put('concrete', box(0.3, 14, wide, 0.02), s + (s === STAIRS.gap[0] ? -0.17 : 0.17), F - 7.2, 0, { tint: 0x5a5c5a })
  // Below the missing steps it goes down further than one would like.
  put('concrete', box(4.2, 14, 0.3, 0.02), (STAIRS.gap[0] + STAIRS.gap[1]) / 2, F - 7.0, -2.2, { tint: 0x5a5c5a })
  // Gallery on the line of the way, the drop in front of it, and its rail with an opening for the stairs.
  for (const [a, c, e] of [[TUNNEL.to - 0.05, GALLERY.left, 1], [GALLERY.right, WAY_OUT.from + 0.05, -1]] as const) {
    const edge = e > 0 ? c : a, mid = (a + c) / 2
    put('concrete', box(c - a, 0.6, NEAR + 1.4, 0.01), mid, L - 0.3, (NEAR - 1.4) / 2, { tint: 0xa0a098 }); put('concrete', box(0.4, 14, NEAR - wide / 2, 0.01), edge - e * 0.22, L - 7.02, (NEAR + wide / 2) / 2, { tint: 0x7c7e7a })
    for (const y of [0.55, 1.05]) put('metal', cylinder(0.028, 6.6, 10, 0), edge - e * 0.10, L + y, 5.2, { rx: HALF, tint: 0x9a9688 }); for (let d = 1.95; d < 8.6; d += 1.3) put('metal', box(0.045, 1.06, 0.045, 0.004), edge - e * 0.10, L + 0.53, d, { tint: 0x9a9688 })
    // The end of the hall: a wall as high as the roof, open where people come and go.
    const w = e > 0 ? TUNNEL.to : WAY_OUT.from, lip = BOWL.s - e * crossing(BOWL.upper), h = BOWL.roof - (L + 3.6)
    put('concrete', box(Math.abs(lip - w) + 0.3, h, 10.2, 0.03), (lip + w) / 2 - e * 0.15, L + 3.6 + h / 2, -0.2, { tint: 0x7a7c7a }); put('metal', box(0.10, 0.16, 10.2, 0.01), lip + e * 0.06, L + 3.72, -0.2, { tint: brass })
    // Towards the lens it goes on as far as the floor below it does, however far back a narrow screen has to stand.
    // On the way in only its face is there: from below it would hide the hall just when that opens up.
    if (e > 0) put('concrete', boxUv(new THREE.PlaneGeometry(NEAR - 4.86, h, 12, 6).rotateY(HALF).toNonIndexed()), w + 0.02, L + 3.6 + h / 2, (NEAR + 4.86) / 2, { tint: 0x7a7c7a, layer: 'far' })
    else put('concrete', box(Math.abs(lip - w) + 0.3, h, NEAR - 4.86, 0.03), (lip + w) / 2 - e * 0.15, L + 3.6 + h / 2, (NEAR + 4.86) / 2, { tint: 0x7a7c7a, layer: 'far' })
    if (e < 0) put('metal', box(0.10, 0.16, NEAR - 4.9, 0.01), lip + e * 0.06, L + 3.72, (NEAR + 4.9) / 2, { tint: brass, layer: 'far' })
    if (e < 0) for (let d = 9.4; d < NEAR; d += 4.8) put('concrete', box(0.7, h, 0.5, 0.03), lip + e * 0.18, L + 3.6 + h / 2, d, { tint: 0x8c8e8a, layer: 'far' }); for (let y = 6.5; y < h; y += 4.4) put('concrete', box(0.30, 0.3, NEAR - 4.9, 0.02), lip + e * 0.10, L + 3.6 + y, (NEAR + 4.9) / 2, { tint: 0x8c8e8a, layer: 'far' })
    for (const d of [-5.0, 4.62]) put('concrete', box(0.7, h, 0.5, 0.03), lip + e * 0.18, L + 3.6 + h / 2, d, { tint: 0x8c8e8a }); for (let y = 6.5; y < h; y += 4.4) put('concrete', box(0.30, 0.3, 9.4, 0.02), lip + e * 0.10, L + 3.6 + y, -0.2, { tint: 0x8c8e8a })
    put('concrete', box(0.5, 3.62, 3.2, 0.02), w - e * 0.25, L + 1.8, e > 0 ? -5.0 : -5.6, { tint: 0x8a8c88 })
    // Where the round wall of the gallery ends, solid stone goes on behind it, higher than one can look.
    put('concrete', box(0.5, 11, 9, 0.02), w - e * 0.32, L + 3.5, -8.7, { tint: 0x74787a, layer: 'far' })
    for (const d of [-3.36, 4.62]) put('metal', box(0.56, 3.62, 0.14, 0.02), w - e * 0.25, L + 1.8, d, { tint: brass }); put('metal', box(0.56, 0.14, 8.1, 0.02), w - e * 0.25, L + 3.55, 0.63, { tint: brass })
  }
  void torn
}

/** The floor of the hall, dark and polished, and the place where it broke. */
function ground(k: Kit, b: Bowl) {
  const { put, r, torn, debris } = k, tone = 0x77797a, floor = (s0: number, s1: number, d0: number, d1: number) => { for (let s = s0; s < s1 - 0.01;) { const e = Math.min(s1, (Math.floor(s / 24 + 1e-6) + 1) * 24); put('marble', new THREE.PlaneGeometry(e - s, d1 - d0).rotateX(-HALF).toNonIndexed(), (s + e) / 2, F, (d0 + d1) / 2, { tint: tone }); s = e } }
  // The strip under the stairs stays open: a few steps have fallen through there.
  const under = STAIRS.gap[1] + 0.3; floor(under, HOLE.from, -28, NEAR); floor(636, under, 1.85, NEAR); floor(HOLE.from, 734, -28, -3.6); floor(HOLE.to + 0.3, 740, 1.85, NEAR)
  put('concrete', box(under - 636, 0.5, 0.3, 0.02), (under + 636) / 2, F - 0.26, 1.98, { tint: 0x6a6c6a }); put('concrete', box(740 - HOLE.to, 0.5, 0.3, 0.02), (740 + HOLE.to) / 2 + 0.2, F - 0.26, 1.98, { tint: 0x6a6c6a })
  torn(HOLE.from, F, -3.6, 11, 1, 0.7); put('concrete', box(HOLE.to - HOLE.from + 0.6, 0.7, 0.4, 0.03), (HOLE.from + HOLE.to) / 2, F - 0.36, -3.72, { tint: 0x8d8f8c }); put('concrete', box(0.4, 0.7, NEAR - 1.85, 0.03), HOLE.to + 0.5, F - 0.36, (NEAR + 1.85) / 2, { tint: 0x8d8f8c })
  for (let i = 0; i < 15; i++) { const s = HOLE.from + 0.6 + i * 0.86, w = r.range(0.5, 1.3); put('marble', box(w, 0.16, r.range(0.5, 1.1), 0.02), s, F - 0.12 - r() * 0.35, -3.3 + r() * 0.25, { rx: r.range(0.2, 0.7), rz: r.range(-0.2, 0.2), tint: 0x8a8c8c }) }
  // Below: the dark room that held the lifts and the cables.
  put('concrete', box(30, 14, 0.4, 0.02), 712, F - 7.6, -8.5, { tint: 0x4a4c4c }); put('concrete', box(30, 0.4, 34, 0.02), 712, F - 11.4, 8, { tint: 0x3c3e3e }); put('concrete', box(0.4, 11, NEAR - 1.85, 0.03), HOLE.to + 0.62, F - 6.1, (NEAR + 1.85) / 2, { tint: 0x6a6c6a }); for (const s of [706, 711.4, 717.0, 722.4]) for (const d of [-6.4, 5.2]) put('concrete', box(0.7, 11, 0.7, 0.04), s, F - 6.0, d, { tint: 0x5c5e5c }); for (const [y, q] of [[-2.4, 0.16], [-3.1, 0.10], [-4.6, 0.22]] as const) k.pipe('dark', -7.8, F + y, q, 700, 726, { every: 4 })
  // Work lights down there. Somebody wanted to repair it.
  for (const s of [709.6, 716.6, 722.0]) { put('dark', box(0.34, 0.24, 0.16, 0.02), s, F - 1.75, -8.22, { tint: 0x8a8f90 }); put('metal', ring(0.10, 0.02, 0.05, 20).rotateX(HALF), s, F - 1.75, -8.11, { tint: brass }) }
  debris(HOLE.from - 3.2, HOLE.from - 0.4, F, -3.2, -0.9, 14, 0.16); debris(HOLE.from - 3.2, HOLE.from - 0.4, F, 0.9, 6, 18, 0.16)
  // Lines let into the floor. They all lead to the middle.
  const line = (r0: number, r1: number, y = 0.004) => { const cut = Math.asin(Math.min(1, (HOLE.from - BOWL.s) / r1)); if (r1 < HOLE.from - BOWL.s) b.spin('metal', [[r1, y], [r0, y]], 0, TAU, { tint: brass, layer: 'play' }); else { b.spin('metal', [[r1, y], [r0, y]], HALF - cut, PI + HALF + cut, { tint: brass, layer: 'play' }) } }
  line(9.4, 9.56); line(9.8, 9.86); line(14.6, 14.7); line(19.8, 20.1)
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, x = Math.cos(a) * 17, z = Math.sin(a) * 17; if (x > 15.4 && z > -1) continue; k.batch.add('metal', box(0.09, 0.006, 4.6, 0), b.at(17.2, a, 0.004), { s: BOWL.s + x, tint: brass }) }
}

/** The roof: ribs of steel around an opening, from which sheets are missing. */
function roof(k: Kit, b: Bowl) {
  const far = { layer: 'far' as const }, add = (m: 'dark' | 'metal' | 'steel', g: THREE.BufferGeometry, r: number, a: number, y: number, rx = 0, tint = 0x8a8f90) => k.batch.add(m, g, b.at(r, a, y, 0, rx), { s: BOWL.s + Math.cos(a) * r, tint, ...far })
  const from = PI - 0.30, to = TAU + 0.30, n = 20
  for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, e = from + ((to - from) * (i + 1)) / n; if (i === 4 || i === 11 || i === 15) { b.spin('dark', [[34, 26.6], [53, 25.4]], a, e, { tint: 0x4c5254 }); continue } b.spin('dark', [[9.5, 28.2], [53, 25.4]], a, e, { tint: 0x4c5254 }) }
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n, slope = (28.2 - 25.4) / 43.5, y = (r: number) => 28.0 - (r - 9.5) * slope
    // Seen from the side, a rib is a long triangle of tubes; b.at turns it so that its length points at the middle.
    add('dark', box(0.20, 0.24, 43, 0), 31, a, y(31), -slope); add('dark', box(0.16, 0.16, 41, 0), 31, a, y(31) - 1.7, -slope); for (let j = 0; j < 13; j++) add('dark', box(0.07, 0.07, 2.35, 0), 12.4 + j * 3.1, a, y(12.4 + j * 3.1) - 0.85, j % 2 ? 0.80 : -0.80)
  }
  for (const [r, y, q] of [[9.6, 28.0, 0.24], [9.6, 26.2, 0.16], [17.5, 25.9, 0.12], [27, 25.3, 0.12], [37, 24.6, 0.12]] as const) b.spin('dark', circle(q, 8, r, y).concat([[r + q, y]]), from, to, { soft: true, tint: 0x8a8f90 })
}

/** The middle of the hall: a round stage, two ramps, and the foot of the trophy. */
function stage(k: Kit, b: Bowl, out: Out) {
  const { put, r } = k, R = STAGE.radius, high = STAGE.y - F
  b.spin('marble', [[R - 0.06, high], [0, high]], 0, TAU, { tint: 0x9a968c, layer: 'play' }); b.spin('dark', [[R - 0.12, 0], [R - 0.12, high - 0.24], [R, high - 0.20], [R, high - 0.05], [R - 0.06, high]], 0, TAU, { tint: 0x80868a, layer: 'play' })
  for (const [r0, r1] of [[6.35, 6.5], [4.4, 4.46], [2.5, 2.62]] as const) b.spin('metal', [[r1, high + 0.004], [r0, high + 0.004]], 0, TAU, { tint: brass, layer: 'play' })
  for (const e of [-1, 1]) { const foot = e < 0 ? STAGE.from - STAGE.ramp : STAGE.to + STAGE.ramp, edge = e < 0 ? STAGE.from : STAGE.to, a = Math.atan2(high, STAGE.ramp), l = Math.hypot(high, STAGE.ramp)
    put('metal', box(l, 0.06, 2.7, 0.01), (foot + edge) / 2 + Math.sin(a) * 0.03 * -e, (F + STAGE.y) / 2 - 0.03, 0, { rz: -e * a, tint: 0x8c8c84 }); put('metal', box(1.5, 0.06, 2.7, 0.01), edge - e * 0.72, STAGE.y - 0.032, 0, { tint: 0x8c8c84 }); for (const d of [-1.38, 1.38]) put('dark', box(l, 0.12, 0.06, 0.01), (foot + edge) / 2, (F + STAGE.y) / 2 + 0.01, d, { rz: -e * a, tint: 0x90949a }); for (const x of [0.35, 0.62]) for (const d of [-1.1, 1.1]) put('dark', box(0.08, high * x, 0.08, 0.01), foot - e * STAGE.ramp * x, F + (high * x) / 2 - 0.04, d) }
  // Pedestal: dark stone, brass, and the ring that throws the light.
  const Y = high; b.spin('marble', [[1.28, Y], [1.28, Y + 0.16], [1.12, Y + 0.22], [1.02, Y + 0.30], [0.98, Y + 0.86], [1.10, Y + 0.94], [1.10, Y + 1.04], [0, Y + 1.04]], 0, TAU, { tint: 0x4c4c4e, layer: 'play' }); b.spin('metal', [[1.30, Y + 0.05], [1.32, Y + 0.10], [1.30, Y + 0.15]], 0, TAU, { tint: brass, layer: 'play', soft: true }); k.batch.add('metal', ring(1.06, 0.07, 0.05, 56), b.m.clone().multiply(new THREE.Matrix4().setPosition(0, Y + 1.06, 0)), { s: BOWL.s, tint: brass }); k.batch.add('dark', ring(0.66, 0.16, 0.10, 48), b.m.clone().multiply(new THREE.Matrix4().setPosition(0, Y + 1.08, 0)), { s: BOWL.s })
  // Two chairs at one table, beside it. They were a team of two.
  pod(k, out, TEAM.s, STAGE.y, TEAM.d, TEAM.ry, [1, 0]); for (const x of [-1.32, 1.32]) put('dark', box(0.07, 2.35, 0.07, 0.01), TEAM.s + x * Math.cos(TEAM.ry) - 0.5 * Math.sin(TEAM.ry), STAGE.y + 1.17, TEAM.d - x * Math.sin(TEAM.ry) - 0.5 * Math.cos(TEAM.ry), { ry: TEAM.ry, tint: 0x8a9092 }); put('dark', box(2.75, 0.52, 0.09, 0.015), TEAM.s - 0.5 * Math.sin(TEAM.ry), STAGE.y + 2.12, TEAM.d - 0.5 * Math.cos(TEAM.ry), { ry: TEAM.ry, tint: 0x5c6264 }); box6(k, 687.4, STAGE.y, -5.7, 1.0, 0.56, 0.6, 0.5); box6(k, 687.6, STAGE.y + 0.56, -5.75, 0.62, 0.36, 0.5, 0.3)
  // Cables that were taped down, once.
  for (const [s, d, s1, d1] of [[694.9, -5.5, 692.9, -4.0], [688.0, -5.5, 691.2, -3.9]] as const) k.batch.add('rubber', tube([k.p(s, STAGE.y + 0.02, d), k.p((s + s1) / 2, STAGE.y + 0.02, (d + d1) / 2 + 0.4), k.p(s1, STAGE.y + 0.02, d1)], 0.022, 6, 8), null, { s })
  for (let i = 0; i < 760; i++) { const a = r() * TAU, q = 1.6 + r() ** 0.8 * 5.0; out.confetti.push(new THREE.Vector3(0, 0, 0).setFromMatrixPosition(b.at(q, a, high + 0.012))) }
  for (let i = 0; i < 1500; i++) { const a = r() * TAU, q = 7.3 + r() ** 1.3 * 15, x = Math.cos(a) * q; if (x > HOLE.from - BOWL.s - 0.4 && Math.sin(a) * q > -1) continue; out.confetti.push(new THREE.Vector3().setFromMatrixPosition(b.at(q, a, 0.012))) }
}

/** One table for a team: two chairs, two screens, and whatever they left. `on` says what each screen still shows. */
function pod(k: Kit, out: Out, s: number, y: number, d: number, ry: number, on: [number, number], fallen = false) {
  const { put, at, r } = k, c = Math.cos(ry), n = Math.sin(ry), to = (x: number, z: number) => [s + x * c + z * n, d - x * n + z * c] as const
  const add = (m: Parameters<Kit['put']>[0], g: THREE.BufferGeometry, x: number, up: number, z: number, o: Put = {}) => { const [a, q] = to(x, z); put(m, g, a, y + up, q, { ry, ...o }) }
  add('dark', box(2.5, 0.05, 0.86, 0.012), 0, 0.76, 0, { tint: 0x8a8f92 }); add('metal', box(2.5, 0.02, 0.02, 0.004), 0, 0.735, 0.43, { tint: brass }); for (const x of [-1.15, 1.15]) add('dark', box(0.06, 0.74, 0.70, 0.01), x, 0.37, 0, { tint: frame }); add('dark', box(2.3, 0.42, 0.03, 0.008), 0, 0.50, -0.38, { tint: 0x5a6266 })
  for (const [i, x] of [-0.60, 0.60].entries()) {
    const flat = fallen && i === 0; if (flat) { add('dark', box(0.62, 0.03, 0.38, 0.008), x, 0.80, 0.02, { tint: frame }); continue }
    add('dark', box(0.62, 0.38, 0.035, 0.008), x, 1.12, -0.16, { tint: frame }); add('dark', box(0.07, 0.22, 0.03, 0.005), x, 0.90, -0.20, { tint: frame }); add('dark', box(0.26, 0.016, 0.18, 0.004), x, 0.795, -0.18, { tint: frame }); const [a, q] = to(x, -0.141); out.screens.push({ m: at(a, y + 1.12, q, ry), w: 0.57, h: 0.335, kind: on[i]!, hue: r.chance(0.5) ? 0xffd9a8 : 0xa8e8d4 })
    add('dark', box(0.42, 0.022, 0.15, 0.006), x, 0.80, 0.16, { tint: 0x6a7072 }); add('dark', box(0.06, 0.03, 0.10, 0.012), x + 0.32, 0.80, 0.16, { tint: 0x6a7072 })
  }
  for (const [i, x] of [-0.62, 0.64].entries()) { const down = fallen && i === 1, turn = ry + r.range(-0.5, 0.5), [a, q] = to(x + r.range(-0.1, 0.1), 0.88 + r() * 0.3), m = down ? at(a, y + 0.30, q, turn, 0, HALF * 0.98) : at(a, y, q, turn); chairParts((mat, g, cx, cy, cz, tint, rx) => { k.batch.add(mat, g, m.clone().multiply(new THREE.Matrix4().makeRotationX(rx ?? 0).setPosition(cx, cy, cz)), { s: a, tint }) }) }
}
/** Rows of them, all turned to the middle, as they were left. */
function pods(k: Kit, b: Bowl, out: Out) {
  const { r } = k, inner = [212, 236, 260, 282, 304, 328], outer = [202, 220, 238, 256, 273, 290, 307, 324, 340]
  const place = (q: number, deg: number, i: number) => { const a = (deg / 360) * TAU, x = Math.cos(a) * q, z = Math.sin(a) * q; if (x > HOLE.from - BOWL.s - 1.2 && z > -4) return; pod(k, out, BOWL.s + x, F, BOWL.d + z, -(a + HALF) + PI + r.range(-0.06, 0.06), [r.pick([13, 13, 11, 0, 14]), r.pick([13, 12, 13, 3])], i % 4 === 1) }
  inner.forEach((deg, i) => place(12.2, deg, i)); outer.forEach((deg, i) => place(17.4, deg, i + 2)); void b
}

/** What stands on the floor and hangs in the air: signs, barriers, a crane without its cameraman, and the two things one can still climb. */
function props(k: Kit, out: Out) {
  const { put, r, batch, p } = k
  for (const s of [FIRST, SECOND]) { for (const x of [-2.1, 2.1]) { put('dark', box(0.12, 3.3, 0.12, 0.012), s + x, F + 1.65, -3.5, { tint: 0x8a9092 }); put('dark', box(0.62, 0.06, 0.9, 0.012), s + x, F + 0.03, -3.5, { tint: 0x8a9092 }); put('dark', box(0.07, 0.9, 0.07, 0.005), s + x, F + 0.40, -3.78, { rx: 0.62, tint: 0x8a9092 }) } put('dark', box(4.5, 0.86, 0.14, 0.02), s, F + 3.0, -3.5, { tint: 0x5c6264 }); put('metal', box(4.5, 0.03, 0.16, 0.004), s, F + 2.55, -3.5, { tint: brass }) }
  // Barriers, one of them on its side.
  const barrier = (s: number, d: number, ry: number, down = false) => { const m = down ? k.at(s, F + 0.06, d, ry, -HALF) : k.at(s, F, d, ry), on = (g: THREE.BufferGeometry, x: number, y: number, z = 0) => batch.add('metal', g, m.clone().multiply(new THREE.Matrix4().setPosition(x, y, z)), { s, tint: 0xa8a8a0 }); for (const y of [0.16, 1.06]) on(box(2.1, 0.045, 0.045, 0.008), 0, y); for (let i = 0; i <= 14; i++) on(box(0.018, 0.90, 0.018, 0), -1.03 + i * 0.147, 0.61); for (const x of [-0.8, 0.8]) on(box(0.05, 0.05, 0.62, 0.008), x, 0.05) }
  barrier(670.6, -3.0, 0.08); barrier(671.8, -5.4, 0.5); barrier(686.0, -9.6, 0.3); barrier(700.6, -8.8, -0.5, true); barrier(704.0, -4.3, -0.15); barrier(670.4, 6.6, -0.2, true); barrier(703.0, 8.4, 0.3)
  box6(k, 676.9, F, -6.2, 1.2, 0.8, 0.7, 0.3); box6(k, 678.1, F, -6.5, 0.8, 0.6, 0.6, -0.2); box6(k, 676.8, F + 0.8, -6.2, 0.8, 0.45, 0.55, 0.5); box6(k, 703.6, F, -6.6, 1.2, 0.9, 0.7, -0.4); box6(k, 682.6, F, 9.4, 1.2, 0.8, 0.7, 0.5); box6(k, 700.4, F, 10.2, 1.0, 0.7, 0.6, -0.3)
  for (const [s, d, q] of [[672.8, -7.4, 0.42], [702.0, -7.2, 0.36]] as const) { for (const e of [-1, 1]) put('dark', cylinder(q, 0.04, 28, 0.01), s, F + q, d + e * 0.17, { rx: HALF, tint: 0x9a6a3c }); put('rubber', cylinder(q * 0.72, 0.30, 24, 0.02), s, F + q, d, { rx: HALF }) }
  // One can stand on this: a piece of the lighting rig that came down and was caught by its cables.
  const T = TRUSS, mid = (T.from + T.to) / 2, long = T.to - T.from; for (const [y, d] of [[-0.10, -0.42], [-0.10, 0.42], [-0.56, -0.42], [-0.56, 0.42]] as const) put('metal', cylinder(0.045, long, 10, 0), mid, T.y + y, d, { rz: HALF, tint: 0xb0b2ae }); put('grate', box(long, 0.05, 0.96, 0), mid, T.y - 0.025, 0, { tint: 0xa8a8a0 }); for (let i = 0; i < 7; i++) { const s = T.from + 0.26 + i * ((long - 0.52) / 6); for (const d of [-0.42, 0.42]) put('metal', cylinder(0.022, 0.62, 7, 0), s, T.y - 0.33, d, { rz: i % 2 ? 0.75 : -0.75, tint: 0xb0b2ae }); put('metal', cylinder(0.022, 0.84, 7, 0), s, T.y - 0.56, 0, { rx: HALF, tint: 0xb0b2ae }) }
  for (const e of [-1, 1]) for (const d of [-0.44, 0.44]) batch.add('steel', cable(p(mid + e * (long / 2 - 0.12), T.y - 0.06, d * 1.1), p(mid + e * 1.1, BOWL.roof - 2.4, d * 6), 0.0, 0.016, 5, 3), null, { s: mid })
  for (const x of [-0.9, 0.75]) { put('dark', box(0.30, 0.10, 0.26, 0.01), mid + x, T.y - 0.68, 0.1); put('dark', cylinder(0.15, 0.36, 18, 0.03), mid + x, T.y - 0.94, 0.14, { rx: 0.7, tint: 0x6a7072 }) }
  // And on this: a cube of screens, fallen out of the roof and stuck in the hole.
  const W = WRECK, w = W.to - W.from, m = (W.from + W.to) / 2; put('dark', box(w, 1.68, 2.5, 0.05), m, W.y - 0.86, -0.1, { tint: 0x6a7072 }); put('metal', box(w + 0.02, 0.06, 2.54, 0.01), m, W.y - 0.03, -0.1, { tint: 0x9a9688 }); for (const e of [-1, 1]) put('metal', box(0.09, 1.70, 0.09, 0.01), m + e * (w / 2 - 0.02), W.y - 0.86, 1.17, { tint: brass }); out.screens.push({ m: k.at(m, W.y - 0.86, 1.162), w: w - 0.3, h: 1.34, kind: 13, hue: 0xffc070 })
  for (const [x, d, rz] of [[-1.2, -0.7, 0.10], [1.0, -0.5, -0.14], [0.2, 0.6, 0.04]] as const) put('concrete', box(0.5, 9.6, 0.5, 0.04), m + x, W.y - 6.4, d, { rz, tint: 0x6a6c6a }); for (let i = 0; i < 6; i++) { const x = r.range(-1.6, 1.6); batch.add('rubber', tube([p(m + x, W.y - 1.6, 1.0), p(m + x + 0.1, W.y - 2.4 - r(), 1.15), p(m + x + r.range(-0.3, 0.3), W.y - 3.4 - r() * 1.6, 1.0)], 0.022, 6, 6), null, { s: m }) }
}

/** The far end: the frame of the large screen, and long banners from the edge of the upper stand. */
export const SCREEN = { w: 27, h: 9.6, y: F + 16.6, d: BOWL.d - 36.2 }
function far(k: Kit, out: Out) {
  const { put } = k, S = SCREEN, o = { layer: 'far' as const }
  put('dark', box(S.w + 1.0, S.h + 1.0, 0.5, 0.04), BOWL.s, S.y, S.d - 0.30, { ...o, tint: 0x70787a }); for (const e of [-1, 1]) { put('metal', box(0.20, S.h + 1.2, 0.3, 0.01), BOWL.s + e * (S.w / 2 + 0.4), S.y, S.d + 0.02, { ...o, tint: brass }); put('dark', box(0.4, 6.5, 0.4, 0.01), BOWL.s + e * 9, S.y + S.h / 2 + 3.4, S.d - 0.4, o) } for (const e of [-1, 1]) put('metal', box(S.w + 1.0, 0.20, 0.3, 0.01), BOWL.s, S.y + e * (S.h / 2 + 0.4), S.d + 0.02, { ...o, tint: brass })
  void out
}
/** Banners, hung from the upper stand; they still move a little. Built by the living part, since wind is a matter of the shader. */
export const banners = (r: () => number) => [193, 206, 221, 236, 304, 319, 334, 347].map((deg, i) => ({ a: (deg / 360) * TAU, long: 5.6 + (i % 3) * 0.7 + r() * 0.4, tint: [0x5c2a20, 0x26383e, 0x8a6630, 0x30383f][i % 4]! }))

/** And out again: a short passage, and evening light at its end. */
function wayOut(k: Kit, out: Out) {
  const { put, run, debris, r } = k, A = WAY_OUT.from, B = GATE6, back = BACK6.out, h = WAY_OUT.ceil - L
  // The roof goes on behind the lens, which stands far back on a narrow screen.
  const OVER = 34
  run('floor', [[back, 0], [NEAR, 0]], A, B, { open: true, y: () => L, tint: 0xa8a49a }); run('concrete', [[OVER, h], [back, h]], A, B + 0.4, { open: true, y: () => L, tint: 0x8a8a84 }); run('concrete', [[back, 0.9], [back, 0]], A, B, { open: true, y: () => L, tint: pale }); run('concrete', [[back, h], [back, h - 0.5]], A, B, { open: true, y: () => L, tint: pale }); run('concrete', [[back - 0.45, 0.9], [back, 0.9]], A, B, { open: true, y: () => L, tint: pale }); run('metal', round(back + 0.12, 1.12, 0.03, 8), A + 0.3, B - 0.6, { round: true, y: () => L, tint: 0x9a9688 })
  // Tall openings; the glass has been gone for a long time.
  const n = 5, each = (B - A) / n; for (let i = 0; i <= n; i++) put('concrete', box(i % n ? 0.9 : 0.6, h, 0.62, 0.03), A + i * each, L + h / 2, back - 0.12, { tint: pale }); for (let i = 0; i < n; i++) { put('metal', box(0.06, 2.24, 0.08, 0.008), A + (i + 0.5) * each, L + 2.0, back - 0.2, { tint: frame }); if (i % 2 === 0) out.glass.push({ m: k.at(A + (i + 0.27) * each, L + 2.0, back - 0.2), w: each * 0.42, h: 2.2, kind: 2 }) }
  for (let s = A + 1.6; s < B; s += 3) put('concrete', box(0.34, 0.36, OVER - back, 0.03), s, L + h - 0.16, (OVER + back) / 2, { tint: 0x9a9a94 })
  // The outer wall of the hall, seen through the first opening.
  put('concrete', box(0.4, 7, 5.6, 0.02), A - 0.05, L + 0.6, back - 3.3, { tint: 0xb89a7a })
  // The frame of the way out: a gate as wide as the passage, so nothing stands between the lens and the robot when it comes out.
  // Its shutter has been rolled up under the ceiling for good. One leaf of the old door leans against the wall.
  const wide = OVER + 2.3, across = (OVER - 2.3) / 2
  put('metal', cylinder(0.17, wide, 14, 0.01), B - 0.52, L + h - 0.2, across, { rx: HALF, tint: 0x8f8a80 }); put('metal', box(0.05, 0.2, wide, 0.01), B - 0.36, L + h - 0.27, across, { tint: 0x7d786e })
  for (let d = -1.6; d < OVER; d += 2.6) put('dark', box(0.34, 0.42, 0.09, 0.012), B - 0.5, L + h - 0.2, d)
  put('metal', box(0.13, 0.016, wide, 0.004), B - 0.36, L + 0.008, across, { tint: 0x8a857a }); for (const x of [-0.13, 0.13]) put('dark', box(0.05, 0.02, wide, 0.004), B - 0.36 + x, L + 0.01, across)
  put('dark', box(0.6, h + 0.2, 0.5, 0.04), B, L + h / 2, -2.55); put('dark', box(0.6, 0.4, OVER + 2.8, 0.04), B, L + h - 0.12, (OVER - 2.8) / 2); put('concrete', box(0.5, h, -2.1 - back, 0.03), B, L + h / 2, (back - 3.3) / 2, { tint: 0x9c968a })
  put('metal', box(2.2, h - 0.5, 0.16, 0.03), B - 1.75, L + (h - 0.5) / 2 + 0.03, back + 0.62, { rx: -0.13, tint: 0xa8a294 }); box6(k, 735.4, L, -3.2, 1.1, 0.7, 0.62, 0.1); put('metal', box(1.6, 0.06, 0.42, 0.012), 738.6, L + 0.45, -3.4); for (const x of [-0.65, 0.65]) put('dark', box(0.06, 0.43, 0.36, 0.006), 738.6 + x, L + 0.215, -3.4)
  debris(A + 0.6, B - 0.5, L, -3.6, 4, 22, 0.08); void r
}
