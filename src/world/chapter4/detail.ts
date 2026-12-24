import { rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { barrel, bottles, bucket, cans, carton, chain, coil, cone, crate, dangle, drain, extinguisher, fuses, heap, hydrant, litter, loom, pallet, papers, pile, radiator, sack, shelves, socket, stock, stool, stripe, tray, trolley, tub, twigs, umbrella, vent, weeds } from '../detail'
import { box, cylinder, ring } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'
import { AVENUE, BRIDGE, DOORS, EXCHANGE, HALL, PIT, PLAZA, STREET } from './layout'

const Y = STREET, KERB = 0.14, UP = Y + KERB
/** What a city drops in its streets while everybody is on the way home. `wall` is where the houses stand. */
export function* detail4(own: Kit, wall: number): Steps {
  const k: Kit = { ...own, r: rng(4904) }, { r, put } = k, face = wall + 0.02
  // ── The square and the avenue ──
  sack(k, 384.2, UP, -6.6); sack(k, 384.8, UP, -6.3, 0.85, 0x44504e); sack(k, 383.8, UP, -6.0, 0.7); carton(k, 385.5, UP, -6.5, 1.1, 0.3); carton(k, 385.6, UP + 0.38, -6.5, 0.8, -0.2); bin(k, 385.4, UP, -4.5); fuses(k, 383.2, UP + 1.7, face + 0.32, true)
  hydrant(k, 401.6, UP, -4.4); bin(k, 402.6, UP, -4.4); litter(k, 384.4, UP, -4.3); drain(k, 384.0, Y, -3.3, 1.0, 0.26); drain(k, 401.4, Y, -3.3, 1.0, 0.26); drain(k, 393.2, Y, 4.6, 1.4, 0.32)
  for (const [s, d, over] of [[402.5, -2.3, false], [402.8, 2.4, true], [402.4, 4.2, false], [383.0, 3.0, false]] as const) cone(k, s, Y, d, over); barrier(k, 402.4, Y, -2.9, 0.15); barrier(k, 402.6, Y, 5.4, -0.2)
  umbrella(k, 395.8, Y, -3.4, 0x6e2e28); papers(k, PLAZA.from + 1, 402, Y, 1.6, 5.4, 16, 0x8a9090); papers(k, PLAZA.from + 1, 402, Y, -3.3, -1.6, 10, 0x8a9090); cans(k, PLAZA.from + 1, 402, Y, -3.3, 5, 12); bottles(k, 386.2, Y, -3.2, 3, 0.25); patches(k, PLAZA.from + 1, 402.6, 9)
  for (const s of [AVENUE.s - AVENUE.half + 0.5, AVENUE.s + AVENUE.half - 0.5]) for (const d of [-4.3, -5.7, -7.1]) post(k, s, Y, d)
  for (let i = 0; i < 14; i++) weeds(k, r.range(382.4, 386), UP, r.range(-7, -6.5), 0.6)
  yield
  // ── Around the hole, and the shops behind it ──
  for (const d of [-3.0, 5.9]) barrier(k, PIT.to + 1.1, Y, d, d * 0.04); cone(k, PIT.to + 1.3, Y, -2.0, true); cone(k, PIT.to + 0.9, Y, 2.0); hydrant(k, 416.9, UP, -4.35); bin(k, 414.6, UP, -6.6); sack(k, 415.3, UP, -6.6); sack(k, 414.0, UP, -6.5, 0.8); carton(k, 416.2, UP, -6.5, 1, 0.5); pallet(k, 416.6, UP, -5.6, 3, { ry: 0.1 })
  for (const s of [404.6, 406.6, 409.4, 412.2]) { tub(k, s, UP, wall + 0.65, 0.8, r.chance(0.6)); carton(k, s + 0.75, UP, wall + 0.6, 0.8, r.range(-0.4, 0.4)) } loom(k, PIT.from, PIT.to, UP, -5.7, 4, 0.10)
  yield
  // ── The dispatch hall, and the road before it ──
  const E = EXCHANGE, inside = -11.4
  papers(k, E.from + 0.6, E.to - 0.6, UP, -9.8, -4.4, 110, 0xb8ae90); for (const [s, d] of [[419.6, -5.0], [428.0, -8.6], [436.8, -5.0], [443.2, -8.8]] as const) { mailbag(k, s, UP, d); mailbag(k, s + 0.7, UP, d - 0.25, 0.85) } trolley(k, 430.9, UP, -5.3, 0.2, 0x6f7c78); pile(k, 430.8, UP + 0.80, -5.3, 6, { w: 0.24, z: 0.12, h: 0.02, tints: [0xc8b48c, 0xb09a72, 0xd0c4a4] }); pile(k, 431.1, UP + 0.24, -5.3, 7, { w: 0.24, z: 0.12, h: 0.02, tints: [0xc8b48c, 0xb09a72] })
  stool(k, 434.6, UP, -5.2); stool(k, 426.1, UP, -5.0, true); tray(k, E.from + 0.4, E.to - 0.4, Y + 5.55, -5.4, { wide: 0.5, cables: 8, hang: 0.6 }); for (const s of [422.6, 429.6, 438.6]) dangle(k, s, Y + 5.5, -5.8, 1.4, 4); vent(k, E.from + 0.27, Y + 4.2, -7.6, 1.6, 0.8, { ry: HALF }); fuses(k, E.from + 0.27, UP + 1.7, -5.6, true, { ry: HALF }); extinguisher(k, E.to - 0.27, UP + 0.7, -5.2, false, { ry: -HALF }); void inside
  bin(k, 419.2, UP, -4.0); drain(k, 420.4, Y, -3.3, 1.0, 0.26); drain(k, 437.2, Y, -3.3, 1.0, 0.26); drain(k, 428.4, Y, 5.0, 1.4, 0.32); umbrella(k, 440.4, Y, 3.0, 0x35605c); papers(k, 414.4, 453, Y, 1.6, 5.4, 20, 0x8a9090); papers(k, 414.4, 453, Y, -3.3, -1.6, 12, 0x8a9090); cans(k, 414.4, 453, Y, -3.3, 5, 14); bottles(k, 421.6, Y, 2.8, 2, 0.3); patches(k, 414.6, 453, 16)
  for (let s = E.from; s < E.to; s += 3.1) put('steel', box(0.22, 0.05, 0.10, 0.008), s, Y + 0.02, -3.44)
  yield
  // ── Around the soup kitchen ──
  const K = 450.2; for (const [x, z, n] of [[-2.7, -5.6, 2], [2.65, -5.5, 3]] as const) for (let i = 0; i < n; i++) crate(k, K + x, UP + i * 0.31, z, 0.5, 0.29, 0.4, { ry: r.range(-0.15, 0.15), tint: r.pick([0x9c8260, 0x7a4a3a, 0x54706a]) }); bottles(k, K + 2.65, UP + 0.95, -5.5, 4, 0.14); barrel(k, K - 3.4, UP, -6.3, 0x54706a); sack(k, K + 3.4, UP, -6.4); sack(k, K + 3.9, UP, -6.1, 0.8); bucket(k, K + 2.4, UP, -4.4, 0x9aa0a0); bucket(k, K - 2.4, UP, -4.4, 0xa05a3a)
  tub(k, K - 2.3, UP, -5.0, 0.7); bin(k, 446.7, UP, -6.5); carton(k, 447.6, UP, -6.4, 1.1, 0.2); pallet(k, 453.5, UP, -5.2, 2, { ry: 0.3 }); hydrant(k, 454.3, UP, -4.4); chopsticks(k, K + 0.3, UP + 1.12, -4.62); litter(k, 447.9, UP, -4.35)
  heap(k, 453.7, Y, 3.7, 1.4, 0.30, 1.6, { bricks: 8, tint: 0x9aa09e }); heap(k, 455.4, Y, -3.0, 1.2, 0.4, 1.2, { bricks: 6, tint: 0x9aa09e })
  yield
  // ── On the bridge: its deck is a grating, so only little stays there ──
  const B = BRIDGE; for (const [s, d] of [[467.4, -1.9], [482.6, -1.9]] as const) { coil(k, s, B.y, d, 0.26, 4, 0.02); } cone(k, 471.6, B.y, 1.75); cone(k, 477.8, B.y, -1.8); bucket(k, 468.6, B.y, 1.8, 0x7a8a90, true)
  yield
  // ── The market hall ──
  const M = HALL, back = -9.6
  for (const s of [500.6, 511.4, 515.3]) chain(k, s, Y + 6.2, -2.0, 0.9); for (const [s, d, over] of [[501.8, 3.6, false], [512.8, 3.9, true], [506.0, -3.2, false]] as const) basketOf(k, s, Y, d, over)
  trolley(k, 503.7, Y, -3.1, 0.2, 0x8a9a92); crate(k, 503.6, Y + 0.8, -3.1, 0.5, 0.22, 0.36, { tint: 0x86683f }); pallet(k, 519.4, Y, 3.9, 3, { ry: 0.15 }); crate(k, 519.3, Y + 0.41, 3.9, 0.62, 0.3, 0.5, { ry: 0.3 }); pallet(k, 497.2, Y, 4.2, 1, { ry: -0.2 }); for (let i = 0; i < 5; i++) crate(k, 509.7 + (i % 3) * 0.62, Y + Math.floor(i / 3) * 0.29, -3.9 - (i % 2) * 0.05, 0.56, 0.27, 0.46, { ry: r.range(-0.1, 0.1), tint: r.pick([0x9a7a54, 0x86683f, 0x7a4a3a, 0x4f6f66]) })
  papers(k, M.from + 0.8, M.to - 0.8, Y, 1.6, 5, 26, 0xb8a888); papers(k, M.from + 0.8, M.to - 0.8, Y, -4.6, -1.7, 18, 0xb8a888); cans(k, M.from + 0.8, M.to - 0.8, Y, -4.6, 4.8, 9); drain(k, 502.6, Y, 2.9, 2.4, 0.34); drain(k, 514.2, Y, 2.9, 2.4, 0.34); drain(k, 508.4, Y, -2.3, 2.0, 0.3); sack(k, 520.7, Y, -4.6); sack(k, 520.2, Y, -5.0, 0.85); sack(k, 496.0, Y, -4.6); bucket(k, 505.2, Y, 3.0, 0x9aa0a0); stool(k, 510.8, Y, 3.2); stool(k, 498.0, Y, 3.0, true); barrel(k, 496.2, Y, -3.4, 0x54706a)
  produce(k, M.from + 1, M.to - 1); for (const d of [-1.9, 2.1]) stripe(k, M.from + 0.6, M.to - 0.6, Y, d, 0.08, 0x9a8a5a); tray(k, M.from + 0.3, M.to - 0.3, Y + 5.55, back + 0.5, { wide: 0.4, cables: 5 }); for (let s = M.from + 3; s < M.to; s += 7.3) { socket(k, s, Y + 0.95, back + 0.02, 0.6); vent(k, s + 2.2, Y + 0.7, back + 0.02, 0.9, 0.5) }
  yield
  // ── Before the glass tower ──
  const D = DOORS; for (const [s, d] of [[525.6, -4.35], [530.0, -4.35]] as const) seat(k, s, UP, d); litter(k, 529.0, UP, -4.4, 0xa8b0b4); litter(k, 523.0, UP, -4.4, 0xa8b0b4); for (const s of [522.6, 525.0, 527.4, 529.8, 532.2, 534.2]) post(k, s, UP, -4.0, true); drain(k, 527.0, Y, -3.3, 1.0, 0.26); drain(k, 533.2, Y, 0, 0.3, 4.4); twigs(k, 522.4, 534, (_, d) => d < -3.6 ? UP : Y, -5, 5, 26); papers(k, 522.4, 533, Y, 1.6, 5, 8, 0x8a9090); cans(k, 522.4, 533, Y, -3.2, 4.6, 4); umbrella(k, 531.4, Y, 3.0, 0x40484e); patches(k, 522.6, 533, 5)
  for (const s of [523.4, 527.7, 532]) for (let i = 0; i < 9; i++) weeds(k, s + r.range(-0.8, 0.8), UP + 0.6, -5.6 + r.range(-0.5, 0.5), 0.9); shelves(k, 497.1, Y, back + 0.02, 1.6, { rows: 3, full: 0.6 }); radiator(k, 520.0, Y, back + 0.02, 13, { tint: 0x8a9a92 }); stock(k, 523.6, Y, 4.6, 2.4, 6, 'pipes', { ry: 0.1 }); void D
}

/** A bin on wheels whose lid would not close any more. */
function bin(k: Kit, s: number, y: number, d: number) {
  const q = whole(k, s, y, d, k.r.range(-0.25, 0.25)), tint = k.r.pick([0x3f5f58, 0x4a5458, 0x6a4a3a]); q('metal', box(0.56, 0.86, 0.60, 0.03), 0, 0.52, 0, { tint }); q('metal', box(0.62, 0.05, 0.66, 0.015), 0, 0.97, 0, { tint }); q('metal', box(0.60, 0.05, 0.64, 0.02), 0, 1.08, -0.06, { rx: -0.28, tint }); for (const x of [-0.24, 0.24]) q('rubber', cylinder(0.09, 0.05, 14, 0.012), x, 0.09, -0.26, { rz: HALF }); q('steel', cylinder(0.014, 0.5, 8, 0), 0, 0.98, -0.36, { rz: HALF }); for (const x of [-0.16, 0, 0.16]) q('metal', box(0.03, 0.62, 0.02, 0.006), x, 0.48, 0.305, { tint }); sack(k, s + 0.05, y + 0.62, d + 0.05, 0.7)
}
/** Somebody closed the road, before closing it stopped mattering. */
function barrier(k: Kit, s: number, y: number, d: number, ry: number) {
  const q = whole(k, s, y, d, HALF + ry); for (const x of [-0.6, 0.6]) { for (const e of [-1, 1]) q('dark', box(0.045, 1.0, 0.045, 0.006), x, 0.49, e * 0.14, { rx: -e * 0.26 }); q('dark', box(0.05, 0.05, 0.5, 0.006), x, 0.03, 0) } for (const h of [0.52, 0.82]) for (let i = 0; i < 6; i++) q(i % 2 ? 'enamel' : 'accent', box(0.245, 0.17, 0.03, 0.004), -0.61 + i * 0.244, h, h > 0.7 ? 0.09 : 0.17, { tint: i % 2 ? 0xc8c8c0 : 0xd86a48 })
}
/** Low iron posts that keep cars out. */
function post(k: Kit, s: number, y: number, d: number, clean = false) { const q = whole(k, s, y, d); q('dark', cylinder(0.065, 0.80, 14, 0.018), 0, 0.40, 0, { tint: clean ? 0xc0c8cc : 0x8a9294 }); q(clean ? 'steel' : 'enamel', ring(0.068, 0.02, 0.09, 16), 0, 0.64, 0, { tint: clean ? 0xc8d0d4 : 0xb8b4a4 }); q('dark', cylinder(0.10, 0.06, 14, 0.012), 0, 0.03, 0) }
/** Where the road was opened and closed again, in a slightly different black. */
function patches(k: Kit, s0: number, s1: number, n: number) { const { r } = k; for (let i = 0; i < n; i++) k.put('rubber', box(r.range(0.5, 2.0), 0.006, r.range(0.4, 1.1), 0), r.range(s0, s1), STREET + 0.003, r.chance(0.6) ? r.range(1.8, 5.2) : r.range(-3.0, -1.7), { ry: r.range(-0.06, 0.06), tint: r.pick([0x8a9094, 0x6f7678]), layer: 'far' }) }
/** Letters, in a sack of canvas. */
function mailbag(k: Kit, s: number, y: number, d: number, size = 1) { const q = whole(k, s, y, d, k.r() * 6); q('cloth', box(0.52 * size, 0.66 * size, 0.40 * size, 0.13 * size), 0, 0.33 * size, 0, { tint: 0x6f6450, rz: 0.07 }); q('cloth', cylinder(0.14 * size, 0.16 * size, 14, 0.03, 0.19 * size), 0, 0.72 * size, 0, { tint: 0x6f6450 }); q('rubber', ring(0.145 * size, 0.02, 0.03, 16), 0, 0.665 * size, 0, { tint: 0xc0a070 }); for (let i = 0; i < 5; i++) q('enamel', box(0.17, 0.11, 0.004, 0), k.r.range(-0.08, 0.08), 0.83 * size, k.r.range(-0.07, 0.07), { ry: k.r.range(-0.6, 0.6), rz: k.r.range(-0.5, 0.5), tint: 0xcabf9e }) }
function chopsticks(k: Kit, s: number, y: number, d: number) { const q = whole(k, s, y, d); q('enamel', cylinder(0.045, 0.13, 14, 0.004), 0, 0.065, 0, { tint: 0x4a5a58 }); for (let i = 0; i < 8; i++) q('wood', box(0.007, 0.22, 0.007, 0), k.r.range(-0.02, 0.02), 0.17, k.r.range(-0.02, 0.02), { rz: k.r.range(-0.2, 0.2), rx: k.r.range(-0.2, 0.2), tint: 0xc8a878 }) }
/** A trolley on the rail the hoists hang from. */
/** Woven, for vegetables. */
function basketOf(k: Kit, s: number, y: number, d: number, over: boolean) {
  const q = whole(k, s, over ? y + 0.24 : y, d, k.r() * 6, 0, over ? 1.35 : 0), h = over ? -0.16 : 0; for (let i = 0; i < 6; i++) q('wood', ring(0.21 + i * 0.012, 0.018, 0.045, 22), 0, h + 0.03 + i * 0.05, 0, { tint: i % 2 ? 0xb08c5c : 0x94744a }); q('wood', cylinder(0.21, 0.02, 20, 0), 0, h + 0.012, 0, { tint: 0x94744a }); for (let i = 0; i < 14; i++) q('wood', box(0.022, 0.30, 0.008, 0), Math.cos(i * 0.449) * 0.245, h + 0.155, Math.sin(i * 0.449) * 0.245, { ry: -i * 0.449 + HALF, tint: 0x86683f })
}
/** Rolled off the tables a long time ago. */
function produce(k: Kit, s0: number, s1: number) { const { r } = k; for (let i = 0; i < 40; i++) { const size = r.range(0.030, 0.055); k.put('enamel', cylinder(0.75, 1.6, 9, 0.45), r.range(s0, s1), STREET + size * 0.8, r.chance(0.5) ? r.range(-6.6, -1.8) : r.range(1.7, 4.8), { ry: r() * 6, rz: r() * 3, scale: size, tint: r.pick([0x7a3a24, 0x8a6a2c, 0x5a5a2c, 0x5c4030]) }) } }
/** A bench without a back, of stone and board. */
function seat(k: Kit, s: number, y: number, d: number) { const q = whole(k, s, y, d); for (const x of [-0.7, 0.7]) q('concrete', box(0.18, 0.40, 0.44, 0.02), x, 0.20, 0, { tint: 0xa8aeb2 }); for (let i = 0; i < 4; i++) q('wood', box(1.9, 0.045, 0.095, 0.008), 0, 0.425, -0.165 + i * 0.11, { tint: 0x8a7a68 }) }
