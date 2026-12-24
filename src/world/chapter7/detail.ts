import { TAU, rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { at3, barrel, bottles, bucket, cans, coil, cone, crate, drain, drum, extinguisher, fuses, heap, ladder, loom, notices, pallet, papers, pile, shelves, stock, stool, stripe, toolbox, tray, trolley, twigs, vent, weeds, wrench } from '../detail'
import { box, cylinder, lathe, ring, tube } from '../geometry'
import { HALF, type Kit } from '../kit'
import { stick, whole } from '../parts'
import { firm, land } from './land'
import { APRON, B, C, DECK, GATE7, LEVEL7, PYLON, RAVINE, TERRACE, TOWER7, way } from './layout'

const L = LEVEL7
/** What the last people on the ridge had out when they went inside for good. */
export function* detail7(own: Kit, shelter: { from: number; to: number; back: number }, lab: { from: number; to: number; back: number; front: number }): Steps {
  const k: Kit = { ...own, r: rng(7907) }, { r, put } = k
  // ── The terrace: deliveries ──
  pallet(k, 748.0, L, 4.2, 2, { ry: 0.15 }); pallet(k, 760.0, L, 4.6, 3, { ry: -0.1 }); crate(k, 759.6, L + 0.41, 4.6, 0.8, 0.45, 0.6, { ry: 0.2 }); stock(k, 755.0, L, 4.8, 3.0, 9, 'pipes', { ry: 0.05 }); barrel(k, 758.9, L, -5.4, 0x8a5a3c); barrel(k, 759.5, L, -5.0, 0x5a7084); barrel(k, 747.6, L, -5.5, 0x7a7a5c, 0.5); trolley(k, 750.8, L, -3.2, 0.3, 0x8a8472); coil(k, 750.7, L + 0.80, -3.2, 0.2, 3, 0.016)
  coil(k, 752.6, L, 2.8, 0.42, 5, 0.03); coil(k, 762.6, L, 3.0, 0.34, 4, 0.024); toolbox(k, 757.0, L, 2.6, 0.2); wrench(k, 758.6, L, 2.3, 0.8); cone(k, 770.2, L, 3.4); cone(k, 748.6, L, 5.4, true); drain(k, 756.6, L, 2.0, 2.0, 0.3); drain(k, 766.8, L, 3.2, 2.0, 0.3); papers(k, 747, 770, L, 1.7, 5.6, 18, 0xb8a080); cans(k, 747, 770, L, -4, 5, 9)
  heap(k, 762.0, L, 5.6, 1.6, 0.35, 1.4, { tint: 0xb8a898, bricks: 7 }); heap(k, 748.4, L, -5.9, 1.2, 0.35, 0.8, { tint: 0xb8a898, bricks: 4 }); for (let i = 0; i < 60; i++) weeds(k, r.range(TERRACE.from + 0.6, TERRACE.to - 0.4), L, r.chance(0.4) ? r.range(-6.0, -3.2) : r.range(1.6, 6.5), r.range(0.5, 1.15), true)
  yield
  // ── In the shelter: a night watch, with a kettle ──
  const S = shelter, f = L + 0.16; stool(k, S.from + 2.0, f, -4.2, false, 0x9a8a6a); stool(k, S.to - 1.6, f, -4.1, true, 0x9a8a6a); desk(k, S.from + 1.4, f, -3.6 - 0.95, 1.3, 0.1); bottles(k, S.from + 1.2, f + 0.78, -4.55, 3, 0.16); radio(k, S.from + 1.65, f + 0.78, -4.6, 0.2); pile(k, S.from + 1.0, f, -3.9, 5); loom(k, S.from + 0.5, S.to - 0.5, f, -4.55, 6, 0.18); toolbox(k, S.to - 2.8, f, -3.9, -0.3, 0x3e6a78); bucket(k, S.to - 0.6, f, -4.0, 0x8a8a80); tray(k, S.from + 0.3, S.to - 0.3, L + 2.45, -4.9, { wide: 0.3, cables: 5 }); papers(k, S.from + 0.5, S.to - 0.5, f, -5.0, -3.6, 9, 0xb8a080); fuses(k, S.to - 0.15, L + 1.6, -3.55, true, { tint: 0x8a8478 })
  yield
  // ── Along the way, on both sides of the cut ──
  for (const [s, d, a] of [[774.6, -3.6, 0.4], [781.0, -3.7, -0.2], [814.4, -3.4, 0.3], [831.6, -3.6, 0.1], [862.6, -3.5, -0.3], [869.0, -3.5, 0.2], [880.0, -3.6, 0]] as const) junction(k, s, land(s, d), d, a)
  sheet(k, 779.0, 4.1, 0.5, 1.2); sheet(k, 784.6, -4.2, 2.1, 0.9); sheet(k, 835.8, 4.2, 1.2, 1.1); sheet(k, 864.0, 4.4, 2.6, 1.3); sheet(k, 867.4, -5.4, 0.7, 1.4); sheet(k, 878.4, 3.8, 1.6, 0.9); drum(k, 783.0, land(783, 4.6), 4.6, 0.5, 0.5, true); drum(k, 870.4, land(870.4, 4.7) - 0.02, 4.7, 0.6, 0.55, true)
  barrel(k, 785.2, land(785.2, -4.7) - 0.02, -4.7, 0x8a5a3c); barrel(k, 816.4, land(816.4, -3.2) - 0.02, -3.2, 0x5a7084); coil(k, 787.9, way(787.9), 1.9, 0.3, 4); coil(k, 828.6, way(828.6), 1.95, 0.3, 4); cone(k, RAVINE.from - 1.9, way(790), 1.7); cone(k, RAVINE.from - 2.1, way(790), -1.8, true); cone(k, RAVINE.to + 1.9, B, 1.75); toolbox(k, 829.8, way(829.8), -1.75, 0.2)
  cairn(k, 776.2, 4.6, 1); cairn(k, 790.6, -3.8, 1.2); cairn(k, 834.0, -4.6, 0.9); cairn(k, 866.2, 3.9, 1.1); cairn(k, 884.6, -4.4, 1.2); const clear = (s: number) => !(s > DECK.from - DECK.ramp - 0.6 && s < DECK.to + DECK.ramp + 0.6)
  twigs(k, 773, 791, land, -6, -2.9, 14); twigs(k, 773, 790, land, 2.9, 6, 12); twigs(k, 813.6, 834, land, 2.9, 6, 14); twigs(k, 861, 884, land, -6, -2.9, 14); twigs(k, 861, 884, land, 2.9, 6, 14)
  // Between the slabs grass, and beside them stones the frost has lifted.
  for (let i = 0; i < 120; i++) { const s = r.chance(0.4) ? r.range(TERRACE.to + 0.5, RAVINE.from - 1.6) : r.range(RAVINE.to + 1.6, APRON - 0.5); if (!clear(s)) continue; weeds(k, s, way(s), (r.chance(0.5) ? -1 : 1) * r.range(1.5, 2.25), r.range(0.45, 0.95), true) }
  for (let i = 0; i < 150; i++) { const s = r.chance(0.4) ? r.range(TERRACE.to + 1, RAVINE.from - 1.8) : r.range(RAVINE.to + 1.8, APRON - 1), d = (r.chance(0.5) ? -1 : 1) * r.range(2.7, 7.5), size = r.range(0.05, 0.20); if (!firm(s, d) || (s > lab.from - 0.6 && s < lab.to + 0.6 && d < 0) || (d < 0 && Math.hypot(s - TOWER7.s, d - TOWER7.d) < 3.4)) continue; put('concrete', cylinder(1, 1, 7, 0.28, 0.75), s, land(s, d) + size * 0.15, d, { ry: r() * TAU, rz: r.range(-0.3, 0.3), scale: [size * 1.2, size * 0.7, size], tint: r.pick([0xb8a48c, 0x9a8a78, 0xc8b498]) }) }
  yield
  // ── The bridge ──
  const mid = (PYLON.from + PYLON.to) / 2; coil(k, mid - 1.6, PYLON.y, -1.45, 0.24, 4, 0.018); for (let i = 0; i < 12; i++) weeds(k, r.range(PYLON.from + 0.3, PYLON.to - 0.3), PYLON.y, (r.chance(0.6) ? -1 : 1) * r.range(1.42, 1.72), r.range(0.5, 0.9), true); for (const x of [-2.2, 2.2]) for (const d of [-1.55, 1.55]) { put('steel', box(0.24, 0.03, 0.24, 0.005), mid + x, PYLON.y + 0.015, d, { tint: 0x8a6a54 }); for (const e of [-0.08, 0.08]) put('steel', cylinder(0.014, 0.10, 6, 0.002), mid + x + e, PYLON.y + 0.06, d) }
  yield
  // ── The laboratory for signals ──
  const M = lab, g = B + 0.16, back = M.back + 0.36; fuses(k, M.from + 0.95, B + 1.8, back, true, { tint: 0x8a8478 }); vent(k, M.to - 1.0, B + 2.4, back, 0.8, 0.4); notices(k, M.to - 1.15, B + 1.55, back, 4); extinguisher(k, M.from + 0.42, B + 0.8, M.back + 1.3, false, { ry: HALF }); shelves(k, M.to - 0.42, g, M.back + 1.4, 1.2, { ry: -HALF, rows: 3, full: 0.8 }); stool(k, M.from + 2.4, g, -4.55, false, 0x9a8a6a); stool(k, M.to - 2.7, g, -4.5, false, 0x9a8a6a); toolbox(k, M.from + 4.0, g, -4.4, 0.4); loom(k, M.from + 1, M.to - 1, g, -4.8, 5, 0.16)
  dish(k, M.from + 3.4, g, -4.2, 0.36, 0.5); dish(k, M.to - 4.4, g, -4.3, 0.28, -0.4); crate(k, M.to - 3.9, g, -5.2, 0.7, 0.5, 0.6, { ry: 0.1 }); crate(k, M.to - 3.95, g + 0.52, -5.2, 0.5, 0.34, 0.45, { ry: -0.2, tint: 0x86683f }); papers(k, M.from + 0.8, M.to - 0.8, g, -5, -3.4, 12, 0xb8a080); bucket(k, M.from + 0.9, g, -4.0, 0x8a8a80); ladder(k, M.from - 0.02, B, M.front + 0.28, 3.4, 0.5, { layer: 'far' })
  yield
  // ── The deck under the great dish ──
  coil(k, 841.4, C, 2.6, 0.34, 5, 0.024); coil(k, 855.0, C, -2.5, 0.3, 4); toolbox(k, 847.6, C, 2.5, -0.2); wrench(k, 849.6, C, 2.2, 0.9); crate(k, 840.4, C, -2.6, 0.8, 0.5, 0.6, { ry: 0.1 }); bottles(k, 840.4, C + 0.52, -2.6, 3, 0.18); stool(k, 845.2, C, -2.5, false, 0x9a8a6a); papers(k, 840, 855, C, 1.6, 2.9, 7, 0xb8a080); loom(k, 844.4, 855.4, C, -2.0, 5, 0.10); dish(k, 852.6, C, 2.7, 0.30, 0.3); for (let s = DECK.from + 0.7; s < DECK.to; s += 1.4) for (const d of [-2.9, -1.6, 1.6, 2.9]) put('steel', cylinder(0.022, 0.010, 8, 0.003), s, C + 0.005, d, { tint: 0xc0b09a })
  stripe(k, TERRACE.from + 1, TERRACE.to - 1, L, -2.3, 0.10, 0xa8823a, 0.6)
  // ── The gate ──
  cone(k, GATE7 - 1.4, B, 2.0); crate(k, GATE7 + 2.6, land(GATE7 + 2.6, 3.6) - 0.03, 3.6, 0.9, 0.55, 0.7, { ry: 0.4 })
}

function desk(k: Kit, s: number, y: number, d: number, w: number, ry: number) { const q = whole(k, s, y, d, ry); q('wood', box(w, 0.04, 0.6, 0.006), 0, 0.76, 0, { tint: 0xa88a64 }); for (const e of [-1, 1]) for (const z of [-1, 1]) q('steel', stick(at3(e * (w / 2 - 0.08), 0.74, z * 0.24), at3(-e * (w / 2 - 0.2), 0.01, z * 0.24), 0.013), 0, 0, 0, { tint: 0x9a9284 }) }
/** Still tuned to something. */
function radio(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry); q('enamel', box(0.38, 0.22, 0.16, 0.02), 0, 0.12, 0, { tint: 0x6f7a62 }); q('dark', cylinder(0.075, 0.012, 20, 0.002), -0.09, 0.12, 0.082, { rx: HALF }); q('cloth', box(0.13, 0.035, 0.006, 0), 0.09, 0.165, 0.082, { tint: 0xc8b88a }); for (const x of [0.05, 0.13]) q('steel', cylinder(0.018, 0.02, 12, 0.003), x, 0.08, 0.09, { rx: HALF }); q('steel', cylinder(0.004, 0.55, 5, 0), 0.17, 0.48, -0.05, { rz: -0.25 }) }
/** Where a cable from here meets one from there. */
function junction(k: Kit, s: number, y: number, d: number, ry: number) {
  const q = whole(k, s, y, d, ry); q('concrete', box(0.62, 0.22, 0.46, 0.02), 0, 0.04, 0, { tint: 0xa3988a }); q('enamel', box(0.46, 0.62, 0.30, 0.02), 0, 0.44, 0, { tint: 0x8b9489 }); q('enamel', box(0.52, 0.04, 0.36, 0.01), 0, 0.77, 0, { rx: 0.08, tint: 0x7b867d }); q('dark', box(0.38, 0.50, 0.012, 0.003), 0, 0.44, 0.153, { tint: 0x6f7a72 }); q('steel', box(0.025, 0.09, 0.03, 0.004), 0.13, 0.46, 0.17)
  for (const x of [-0.14, 0, 0.14]) q('rubber', tube([at3(x, 0.20, 0.10), at3(x * 1.4, 0.10, 0.30), at3(x * 2.4, 0.02, 0.62), at3(x * 4, -0.10, 1.0)], 0.018, 6, 6), 0, 0, 0, { tint: 0x5a544c })
}
/** A panel from one of the dishes, where the storm put it down. */
function sheet(k: Kit, s: number, d: number, ry: number, size: number) {
  const q = whole(k, s, land(s, d) + 0.07, d, ry, k.r.range(-0.12, 0.12), k.r.range(0.05, 0.16)); q('enamel', box(size, 0.022, size * 0.72, 0.004), 0, 0, 0, { tint: 0xc8bca8 }); for (const x of [-0.32, 0.32]) q('steel', box(0.035, 0.05, size * 0.7, 0.004), x * size, 0.03, 0, { tint: 0x9a6a50 }); q('steel', box(size * 0.96, 0.05, 0.035, 0.004), 0, 0.032, 0, { tint: 0x9a6a50 }); for (const x of [-0.45, 0.45]) for (const z of [-0.3, 0.3]) q('steel', cylinder(0.015, 0.02, 6, 0), x * size, 0.016, z * size)
  for (let i = 0; i < 4; i++) weeds(k, s + k.r.range(-0.6, 0.6) * size, land(s, d), d + (k.r.chance(0.5) ? 0.45 : -0.45) * size, 1, true)
}
/** Stones on stones: somebody wanted to find the way back. */
function cairn(k: Kit, s: number, d: number, size: number) { let up = land(s, d) - 0.03; for (let i = 0; i < 6; i++) { const w = (0.30 - i * 0.042) * size, h = (0.14 - i * 0.012) * size; k.put('concrete', cylinder(1, 1, 8, 0.24, 0.82), s + k.r.range(-0.03, 0.03), up + h / 2, d + k.r.range(-0.03, 0.03), { ry: k.r() * 6, rz: k.r.range(-0.06, 0.06), scale: [w, h, w * 0.85], tint: k.r.pick([0xb8a48c, 0x9a8a78, 0xc8b498]) }); up += h * 0.94 } }
/** A little dish, taken off its mast. */
function dish(k: Kit, s: number, y: number, d: number, R: number, ry: number) { const q = whole(k, s, y + R * 0.9, d, ry, -0.35), p = [[0, 0], [0.4, 0.035], [0.75, 0.13], [1, 0.25], [1.02, 0.25], [0.76, 0.10], [0.4, 0.0], [0, -0.035]].map(([x, h]) => [x! * R, h! * R] as [number, number]); q('enamel', lathe([...p].reverse(), 28), 0, 0, 0, { rx: HALF, tint: 0xd0c8b8 }); q('steel', stick(at3(0, -R * 0.8, R * 0.2), at3(0, 0, R * 0.75), 0.010), 0, 0, 0); q('dark', cylinder(0.03, 0.07, 10, 0.004), 0, 0, R * 0.78, { rx: HALF }); q('steel', ring(0.05, 0.02, 0.08, 14), 0, 0, -0.06, { rx: HALF }) }
