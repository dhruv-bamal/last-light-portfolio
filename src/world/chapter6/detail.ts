import { TAU, rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { barrel, bottles, bucket, cans, coil, cone, dangle, drain, extinguisher, fuses, heap, ladder, litter, lockers, loom, notices, pallet, papers, pile, sack, shelves, socket, stock, stool, stripe, toolbox, trolley, vent, weeds, wrench } from '../detail'
import { box, cylinder, lathe, ring, tube } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'
import { BOWL, FLOOR, GATE6, STAGE, TUNNEL, WAY_OUT } from './layout'
import { LEVEL } from '../chapter5/layout'

const F = FLOOR, L = LEVEL
type Case = (s: number, y: number, d: number, w: number, h: number, z: number, ry: number, tint?: number) => void

/** What the crew, the players and the crowd left behind when the evening was over. */
export function* detail6(own: Kit, back: { tunnel: number; out: number }, chest: Case): Steps {
  const k: Kit = { ...own, r: rng(6906) }, { r, put } = k
  // ── The players' tunnel ──
  const w = back.tunnel + 0.02; notices(k, 644.3, L + 1.75, w, 5); fuses(k, 642.7, L + 1.75, w, true, { tint: 0x8a7f6a }); extinguisher(k, 648.65, L + 0.72, w); socket(k, 638.0, L + 1.35, w, 1.5); socket(k, 645.9, L + 1.35, w, 1.5); vent(k, 639.7, L + 2.45, w, 1.0, 0.42); vent(k, 651.6, L + 2.45, w, 1.0, 0.42)
  lockers(k, 651.4, L, w, 4, { tint: 0x7a7058 }); stool(k, 642.4, L, -2.5, false, 0x9a8a6a); bucket(k, 646.4, L, -2.7, 0x9a9a90); toolbox(k, 640.8, L, -2.3, 0.3); coil(k, 646.8, L, 2.6, 0.36, 5, 0.024); coil(k, 638.9, L + 0.30, -2.55, 0.26, 4, 0.02); cone(k, 652.0, L, 2.4); cone(k, 650.9, L, 3.2, true)
  loom(k, TUNNEL.from + 0.6, TUNNEL.to - 0.4, L, -1.85, 6, 0.14); for (const s of [640.0, 645.6, 650.6]) ramp(k, s, L, -1.85); stripe(k, TUNNEL.from + 0.5, TUNNEL.to - 0.3, L, 2.0, 0.10, 0xb8923e)
  papers(k, 637.4, 652.6, L, 1.6, 5.4, 18, 0xb8aa84); papers(k, 637.4, 652.6, L, -3.1, -1.6, 8, 0xb8aa84); cans(k, 637.4, 652.6, L, -3, 4.6, 10); bottles(k, 643.2, L + 0.72, -2.4, 2, 0.12); drain(k, 644.4, L, 3.2, 2.2, 0.32); wrench(k, 641.6, L, 2.3, 0.9); chest(640.9, L, 4.1, 0.9, 0.46, 0.6, 0.25)
  dangle(k, 641.6, L + 3.3, -2.2, 1.0, 4); dangle(k, 649.0, L + 3.3, -2.2, 0.8, 3)
  yield
  // ── The floor of the hall ──
  // Power and light for the tables ran in bundles across it, taped down where people had to step over them.
  const way = (points: readonly (readonly [number, number])[], n = 3) => { for (let i = 0; i < n; i++) k.batch.add('rubber', tube(points.map(([s, d], j) => k.p(s + (i - 1) * 0.05, F + 0.018, d + (i - 1) * 0.07 + Math.sin(j * 2.3 + i) * 0.10)), 0.018, 5, 4), null, { s: points[0]![0], tint: r.pick([0xffffff, 0xd8a080, 0x9ab0c0]) }) }
  way([[668.6, -2.3], [671.4, -2.9], [674.8, -5.1], [678.4, -7.6], [681.6, -10.4]]); way([[701.6, -4.8], [703.8, -6.1], [706.0, -8.4], [707.2, -12.2]]); way([[669.6, 3.2], [674.2, 4.4], [679.8, 4.0], [684.2, 5.6]]); way([[684.4, -6.6], [683.0, -9.0], [684.6, -12.0]]); way([[700.0, 4.8], [703.6, 5.6], [706.6, 4.4]])
  for (const [s, d, a] of [[672.0, -3.2, 0.8], [676.6, -6.3, 0.7], [672.0, 3.9, 0.3], [677.2, 4.3, 0], [705.0, -7.2, 1.1]] as const) put('cloth', box(0.09, 0.004, 0.5, 0), s, F + 0.040, d, { ry: -a, tint: 0x9a9a88 })
  for (const [s, d, ww, h, z, a] of [[673.6, -4.9, 0.9, 0.5, 0.6, 0.2], [682.2, -5.0, 1.1, 0.7, 0.62, -0.15], [702.6, -5.3, 0.9, 0.55, 0.6, 0.35], [679.2, 5.2, 0.8, 0.42, 0.55, 0.4], [671.4, 5.4, 1.0, 0.46, 0.6, -0.3]] as const) chest(s, F, d, ww, h, z, a)
  lamp(k, 684.6, F, -4.6, 0.5); lamp(k, 670.0, F, -4.6, -0.4); lamp(k, 700.4, F, -6.4, 0.9); tripod(k, 671.0, F, -7.0, 0.6); tripod(k, 706.4, F, -6.0, -0.7); tripod(k, 685.4, F, -7.6, 0.2); rostrum(k, 678.9, F, -8.6, 0.25)
  trolley(k, 675.9, F, -4.4, 0.1, 0x7a7e7c); bottles(k, 675.9, F + 0.80, -4.4, 6, 0.28); pile(k, 676.1, F + 0.24, -4.4, 4); toolbox(k, 673.2, F, 2.8, -0.2, 0x3e6a78); coil(k, 681.0, F, 3.0, 0.36, 5, 0.022); coil(k, 704.4, F, -3.0, 0.32, 4, 0.02); coil(k, 672.8, F, -2.6, 0.28, 4, 0.02); cone(k, 706.6, F, -2.2); cone(k, 707.0, F, 2.6, true); cone(k, 706.2, F, 4.4); wrench(k, 705.2, F, 2.2, 0.7)
  papers(k, 668.4, 681, F, -9, -1.7, 34, 0x9a9684); papers(k, 668.4, 681, F, 1.6, 7, 26, 0x9a9684); papers(k, 700, 707, F, -8, -1.8, 16, 0x9a9684); papers(k, 700, 707, F, 1.8, 7, 14, 0x9a9684); cans(k, 668.4, 682, F, -8, 6, 16); cans(k, 700, 707, F, -7, 6, 7); flags(k, F)
  heap(k, 669.0, F, 3.4, 1.1, 0.25, 1.2, { tint: 0x9a9c98 }); heap(k, 707.0, F, -4.6, 1.3, 0.34, 1.6, { tint: 0x9a9c98, bricks: 4 })
  // Along the edge of the stage: screws, a skirt of cloth between its feet, and what rolled under it.
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, q = STAGE.radius - 0.10; put('steel', cylinder(0.024, 0.012, 8, 0.003), BOWL.s + Math.cos(a) * q, STAGE.y + 0.006, BOWL.d + Math.sin(a) * q, { tint: 0xc8b88a }) }
  yield
  // ── Up on the gallery, and out again ──
  for (const s of [TUNNEL.to + 1.1, WAY_OUT.from - 1.1]) { litter(k, s, L, -2.5, 0x8a8070); cans(k, s - 1, s + 1, L, -2.8, 3.4, 4); papers(k, s - 1.3, s + 1.3, L, 1.6, 4.4, 6, 0x9a9684) }
  const A = WAY_OUT.from, wall = back.out + 0.02; for (const s of [733.3, 736.6, 739.7]) { vent(k, s, L + 0.45, wall, 1.1, 0.4, { tint: 0xa89a80 }) } socket(k, 731.7, L + 1.5, wall + 0.24, 1.7); socket(k, 737.7, L + 1.5, wall + 0.24, 1.7)
  pallet(k, 742.0, L, 3.8, 2, { ry: 0.2 }); sack(k, 742.7, L, -2.9, 0.9, 0x8a7a64); chest(733.6, L, 3.9, 1.0, 0.5, 0.6, -0.2); barrel(k, 732.2, L, -3.3, 0x8a5a3c); trolley(k, 741.2, L, -2.5, 0.12, 0x8a8472); toolbox(k, 741.0, L + 0.80, -2.5, 0.1); stock(k, 737.6, L, 4.4, 2.6, 6, 'boards', { ry: -0.06 }); stool(k, 737.2, L, -2.7, true, 0x9a8a6a); ladder(k, 734.95, L, wall + 0.30, 2.7, 0.6, { wood: true }); shelves(k, 740.6, L, wall, 0.9, { rows: 3, full: 0.6 })
  papers(k, A + 0.6, GATE6 - 0.8, L, 1.6, 5.6, 20, 0xb8a684); papers(k, A + 0.6, GATE6 - 0.8, L, -3.6, -1.6, 12, 0xb8a684); cans(k, A + 0.6, GATE6 - 0.8, L, -3.4, 4.6, 8); heap(k, 744.2, L, 3.2, 1.4, 0.24, 1.3, { tint: 0xc0b09a, bricks: 6 }); heap(k, 738.8, L, -3.7, 1.3, 0.24, 0.7, { tint: 0xc0b09a, bricks: 4 }); coil(k, 735.2, L, 2.7, 0.32, 4); drain(k, 740.0, L, 3.0, 2.0, 0.3); bucket(k, 739.6, L, 2.6, 0x9a9a90, true)
  for (let i = 0; i < 34; i++) weeds(k, r.range(737, GATE6 - 0.6), L, r.chance(0.5) ? r.range(-3.9, -3.2) : r.range(1.7, 5.4), r.range(0.5, 1.0), r.chance(0.7)); for (let i = 0; i < 26; i++) weeds(k, GATE6 - r() ** 2 * 5, L, r.range(1.5, 6), r.range(0.4, 0.9), true)
}

/** Rubber over a bundle of cables, so that nobody trips. */
function ramp(k: Kit, s: number, y: number, d: number) { const q = whole(k, s, y, d); for (const e of [-1, 1]) q('rubber', box(0.55, 0.03, 0.34, 0.006), 0, 0.045, e * 0.155, { rx: e * 0.24 }); q('accent', box(0.55, 0.035, 0.12, 0.008), 0, 0.085, 0, { tint: 0xd8a040 }) }
/** A spotlight that was taken down and never packed. */
function lamp(k: Kit, s: number, y: number, d: number, ry: number) {
  const q = whole(k, s, y, d, ry); q('dark', cylinder(0.14, 0.36, 20, 0.02), 0, 0.27, 0, { rx: HALF - 0.4, tint: 0x6a7072 }); q('metal', ring(0.145, 0.022, 0.04, 22), 0, 0.27 + Math.sin(0.4) * 0.18, Math.cos(0.4) * 0.18, { rx: HALF - 0.4 }); for (const x of [-0.17, 0.17]) q('dark', box(0.012, 0.34, 0.05, 0.003), x, 0.17, 0, { tint: 0x8a9092 }); q('dark', box(0.40, 0.012, 0.22, 0.003), 0, 0.008, 0, { tint: 0x8a9092 }); for (const e of [-1, 1]) q('dark', box(0.15, 0.13, 0.006, 0), e * 0.02, 0.27 + 0.13 + e * 0.12, 0.26, { rx: -0.4 + e * 0.7 })
}
function tripod(k: Kit, s: number, y: number, d: number, ry: number) {
  const q = whole(k, s, y, d, ry); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; q('dark', tube([k.p(0, 0, 0).set(0, 1.25, 0), k.p(0, 0, 0).set(Math.cos(a) * 0.26, 0.62, Math.sin(a) * 0.26), k.p(0, 0, 0).set(Math.cos(a) * 0.48, 0.012, Math.sin(a) * 0.48)], 0.016, 6, 2), 0, 0, 0, { tint: 0x8a9092 }) }
  q('dark', cylinder(0.022, 0.5, 8, 0), 0, 1.38, 0, { tint: 0x8a9092 }); q('dark', box(0.22, 0.24, 0.46, 0.02), 0, 1.72, 0, { tint: 0x5a6062 }); q('dark', cylinder(0.075, 0.24, 18, 0.01), 0, 1.72, 0.33, { rx: HALF, tint: 0x4a5052 }); q('metal', ring(0.078, 0.012, 0.03, 18), 0, 1.72, 0.44, { rx: HALF }); q('dark', box(0.05, 0.05, 0.3, 0.01), 0, 1.89, 0, { tint: 0x5a6062 }); q('rubber', box(0.02, 0.02, 0.34, 0.004), 0.12, 1.55, -0.34, { rx: -0.4 })
}
/** Where somebody stood to say who was next. */
function rostrum(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry); q('dark', box(0.62, 0.06, 0.46, 0.012), 0, 0.03, 0); q('wood', box(0.52, 1.0, 0.34, 0.012), 0, 0.55, 0, { tint: 0x6a4a34 }); q('wood', box(0.66, 0.04, 0.50, 0.01), 0, 1.10, 0.02, { rx: 0.24, tint: 0x8a6446 }); q('metal', box(0.40, 0.03, 0.01, 0.002), 0, 0.86, 0.176); q('steel', cylinder(0.008, 0.34, 6, 0), 0.16, 1.28, -0.06, { rx: 0.3 }); q('dark', lathe([[0, 0], [0.018, 0.01], [0.024, 0.05], [0, 0.075]], 12), 0.16, 1.43, -0.01, { rx: 0.6 }) }
/** Little flags on sticks, dropped by the hundred. */
function flags(k: Kit, y: number) {
  const { r } = k; for (let i = 0; i < 26; i++) { const s = r.chance(0.7) ? r.range(668.4, 682) : r.range(700, 707), d = r.chance(0.5) ? r.range(-9, -1.8) : r.range(1.7, 6.5), q = whole(k, s, y, d, r() * TAU); q('wood', cylinder(0.005, 0.42, 5, 0), 0, 0.008, 0, { rz: HALF, tint: 0xb89a70 }); q('cloth', box(0.17, 0.004, 0.12, 0), 0.12, 0.010, 0.065, { rx: r.range(-0.1, 0.1), tint: r.pick([0x8a3a30, 0x3a5a62, 0xa8843c]) }) }
}
