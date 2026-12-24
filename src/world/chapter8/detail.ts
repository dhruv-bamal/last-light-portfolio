import { TAU, rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { barrel, bottles, bucket, cans, chain, coil, cone, crate, dangle, drain, drum, extinguisher, foot, fuses, heap, litter, loom, manhole, notices, pallet, papers, sack, socket, stock, stool, stripe, toolbox, tray, trolley, weeds, wrench } from '../detail'
import { box, cylinder, ring, tube } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'
import { APRON, ARM, CLIMB, DUCT, EDGE, HIGH, LEVEL8, PAD, PADS, SHIP, STUB, TOWER, TRENCH, WALK } from './layout'

const L = LEVEL8
/** What the last crew put down on the evening it left. */
export function* detail8(own: Kit): Steps {
  const k: Kit = { ...own, r: rng(8908) }, { r, put } = k
  // ── The apron ──
  pallet(k, 891.8, L, -4.4, 3, { ry: 0.2 }); sack(k, 890.8, L, -5.0, 0.9, 0x8a7a64); stock(k, 892.4, L, 4.6, 3.0, 9, 'pipes', { ry: -0.05 }); drum(k, 903.6, L, 4.4, 0.55, 0.5, false, 0.4); drum(k, 890.6, L, 5.6, 0.6, 0.5, true); coil(k, 899.0, L, 2.7, 0.42, 5, 0.03); coil(k, 893.6, L, -2.7, 0.34, 5, 0.026); trolley(k, 901.9, L, -3.2, 0.25, 0x9a8f7a); toolbox(k, 901.8, L + 0.80, -3.2, 0.1); toolbox(k, 900.6, L, 2.4, -0.3, 0x3e6a78); wrench(k, 901.4, L, 2.2, 0.7); stool(k, 903.9, L, -4.4, false, 0x9a8a6a); bucket(k, 904.6, L, -3.4, 0xa09a8e); barrel(k, 905.8, L, -5.2, 0xb0623a); barrel(k, 906.4, L, -4.7, 0x7d8a86); barrel(k, 890.2, L, -6.2, 0xc7a26a, 0.6)
  cone(k, DUCT.from - 0.9, L, 2.1); cone(k, DUCT.from - 1.0, L, -2.0); cone(k, DUCT.to + 0.8, L, 3.0, true); cone(k, EDGE - 0.9, L, 1.9); cone(k, EDGE - 1.0, L, -1.9); manhole(k, 899.8, L, 4.0); drain(k, 892.2, L, 2.4, 2.2, 0.3); drain(k, 902.6, L, -2.5, 2.2, 0.3); hose(k, [[898.4, -4.6], [899.6, -3.2], [901.0, -2.4], [902.8, -3.4], [904.2, -2.6]], L, 0.045); hose(k, [[898.4, 5.4], [900.2, 4.9], [901.6, 3.4], [903.0, 3.0], [904.9, 3.9]], L, 0.04)
  papers(k, APRON + 1, EDGE - 1, L, 1.7, 6, 18, 0xc0ac88); papers(k, APRON + 1, EDGE - 1, L, -6, -1.8, 12, 0xc0ac88); cans(k, APRON + 1, EDGE - 1, L, -6, 5.4, 8); heap(k, 889.8, L, 3.6, 1.4, 0.26, 1.1, { tint: 0xb8a490, bricks: 5 }); heap(k, 906.6, L, 5.2, 1.5, 0.34, 1.2, { tint: 0xb8a490, bricks: 5 })
  // The duct: clamps on the pipes, wheels on the valves, a sign of use on its lid.
  const m = (DUCT.from + DUCT.to) / 2; for (const x of [-0.8, 0.8]) for (const d of [-2.0, -1.0, 0, 1.0, 2.0]) put('steel', cylinder(0.025, 0.012, 8, 0.003), m + x, DUCT.top + 0.008, d, { tint: 0xc0b8a8 })
  for (const [x, d] of [[-0.55, 3.1], [0.55, 3.5], [0.05, 4.2], [-0.55, -3.4], [0.55, -4.2]] as const) valve(k, m + x, L + 0.72, d, x ? 0xa8543a : 0xb8923e)
  // Grass has found the joints.
  for (let i = 0; i < 90; i++) { const joint = r.chance(0.5), s = joint ? r.pick([891.6, 900.8, 904.6]) + r.range(-0.05, 0.05) : r.range(APRON + 0.4, EDGE - 1), d = joint ? r.range(-9, 8) : r.pick([-4.2, 4.2]) + r.range(-0.06, 0.06); if (Math.abs(d) < 1.5 || (s > DUCT.from - 0.1 && s < DUCT.to + 0.1)) continue; weeds(k, s, L, d, r.range(0.4, 0.95), true) } for (let i = 0; i < 30; i++) weeds(k, APRON + r() ** 2 * 5, L, (r.chance(0.5) ? -1 : 1) * r.range(1.5, 7), r.range(0.5, 1), true)
  stripe(k, APRON + 1, DUCT.from - 0.5, L, 2.0, 0.10, 0xd8c4a0, 0.6); stripe(k, DUCT.to + 0.5, EDGE - 2, L, 2.0, 0.10, 0xd8c4a0, 0.6); foot(k, 902.6, L, -5.4, 1.4, 1.4, { tint: 0xa79c8e }); fuses(k, 902.52, L + 0.72, -4.88, false, { ry: 0.18, tint: 0xb0a890 })
  yield
  // ── The way across ──
  const tie = (s: number, d: number, y: number) => put('dark', cylinder(0.05, 0.03, 10, 0.004), s, y, d)
  loom(k, WALK.from + 0.4, CLIMB.from - 0.1, L, -1.05, 4, 0.06); for (let s = WALK.from + 0.9; s < CLIMB.from; s += 1.6) tie(s, -1.05, L + 0.05); socket(k, 918.6, L + 0.75, -1.24, 0.6); extinguisher(k, 923.8, L + 0.5, -1.26); coil(k, 917.6, L, -0.98, 0.2, 4, 0.016); for (const s of [STUB.from + 0.9, WALK.from + 1.6, 922.6]) for (const d of [-1.12, 1.12]) for (const e of [-0.12, 0.12]) put('steel', cylinder(0.02, 0.014, 8, 0.003), s + e, L + 0.006, d, { tint: 0xc0b8a8 })
  for (const [s, d, long] of [[919.6, -1.32, 1.5], [923.0, -1.32, 1.0], [928.2, -1.32, 1.3]] as const) dangle(k, s, L - 0.36, d, long, 3); chain(k, 910.2, L - 0.35, -1.3, 1.6); chain(k, 916.8, L - 0.35, -1.3, 1.2)
  yield
  // ── The tower ──
  const back = TOWER.front - 0.4, h = HIGH; crate(k, 931.9, h, -3.1, 0.8, 0.5, 0.6, { ry: 0.1, tint: 0xa89468 }); crate(k, 931.8, h + 0.52, -3.1, 0.55, 0.34, 0.45, { ry: -0.2, tint: 0x9a9f8c }); toolbox(k, 938.4, h, -2.4, -0.2); coil(k, 938.9, h, -3.0, 0.3, 5, 0.02); bottles(k, 932.6, h, -2.5, 3, 0.16); bucket(k, 939.3, h, -2.0, 0xa09a8e); papers(k, 931.4, 939.6, h, -3.2, -1.6, 10, 0xc8b490); cans(k, 931.4, 939.6, h, -3.2, -1.7, 4); extinguisher(k, 937.9, h + 0.7, back + 0.05); tray(k, 931.6, 939.4, h + 3.3, -3.7, { wide: 0.3, cables: 5 }); loom(k, 934.0, ARM.from - 0.4, h, -1.75, 5, 0.10); boots(k, 934.1, h, -2.7); notices(k, 939.0, h + 1.5, back + 0.22, 3)
  for (const s of [CLIMB.to + 0.5, 935.4, ARM.from - 0.7]) for (const d of [-1.5, 1.32]) for (const e of [-0.14, 0.14]) put('steel', cylinder(0.022, 0.014, 8, 0.003), s + e, h + 0.006, d, { tint: 0xc0b8a8 })
  stripe(k, CLIMB.to + 0.2, ARM.from - 0.4, h, 1.32, 0.12, 0xd8a040, 0.8)
  yield
  // ── Down on the pad ──
  for (const [s, d, ry] of [[923.4, 5.0, 0.2], [930.6, 8.2, -0.4], [942.8, 7.4, 0.1]] as const) pallet(k, s, PAD, d, 3, { ry }); stock(k, 934.4, PAD, 10.4, 4.2, 12, 'pipes', { ry: 0.08 }); stock(k, 942.6, PAD, -7.6, 3.6, 9, 'boards', { ry: 0.05 }); trolley(k, 929.0, PAD, 5.4, 0.4, 0x9a8f7a); drum(k, 939.0, PAD, 9.6, 0.8, 0.7, false, 0.3); drum(k, 940.6, PAD, 10.6, 0.8, 0.7, true); coil(k, 932.2, PAD, 6.2, 0.6, 5, 0.05); coil(k, 943.0, PAD, 4.4, 0.6, 5, 0.05); litter(k, 926.0, PAD, 4.2, 0x9a8f7a)
  for (const [s, d] of [[944.6, 5.6], [944.4, 8.0], [944.6, 3.2], [944.5, -4.6]] as const) cone(k, s, PAD, d, r.chance(0.25)); for (const [s, d] of [[927.6, 12], [939.8, 13.4], [962.4, 9.6]] as const) manhole(k, s, PAD, d)
  hose(k, [[925.0, 9.0], [929.0, 7.0], [933.0, 8.8], [938.0, 6.2], [944.0, 6.4]], PAD, 0.09); hose(k, [[937.0, -2.0], [940.0, -3.6], [943.6, -2.8], [945.6, -4.4]], PAD, 0.09); papers(k, PADS.from + 2, TRENCH.from - 1, PAD, -6, 14, 22, 0xc0ac88)
  for (let i = 0; i < 60; i++) weeds(k, r.range(PADS.from + 1, TRENCH.from - 1.5), PAD, r.pick([-8, -2, 4, 10]) + r.range(-0.08, 0.08), r.range(0.9, 1.7), true)
  heap(k, 921.0, PAD, 8.6, 2.6, 0.7, 2.2, { tint: 0xb8a490, bricks: 8 }); heap(k, 920.8, PAD, -4.8, 2.4, 0.6, 2.0, { tint: 0xb8a490, bricks: 6 }); lights(k)
}

/** A hose that nobody rolled up, with its couplings. */
function hose(k: Kit, points: readonly (readonly [number, number])[], y: number, thick: number) {
  k.batch.add('rubber', tube(points.map(([s, d]) => k.p(s, y + thick, d)), thick, points.length * 5, 7), null, { s: points[0]![0], tint: 0x8a7a68 }); const [a, b] = [points[0]!, points[points.length - 1]!]; for (const [s, d] of [a, b]) put2(k, s, y + thick, d, thick)
}
function put2(k: Kit, s: number, y: number, d: number, thick: number) { k.put('steel', cylinder(thick * 1.5, thick * 3.2, 14, thick * 0.2), s, y + thick * 0.5, d, { rz: HALF, tint: 0xb8a888 }) }
function valve(k: Kit, s: number, y: number, d: number, tint: number) { const q = whole(k, s, y, d); q('steel', cylinder(0.07, 0.10, 12, 0.01), 0, 0.02, 0, { tint: 0x9a9284 }); q('steel', cylinder(0.018, 0.22, 8, 0), 0, 0.14, 0); q('enamel', ring(0.13, 0.022, 0.022, 22), 0, 0.24, 0, { tint }); for (let i = 0; i < 3; i++) q('enamel', box(0.25, 0.014, 0.018, 0.003), 0, 0.24, 0, { ry: (i / 3) * Math.PI, tint }) }
/** Somebody changed here, and went on in other shoes. */
function boots(k: Kit, s: number, y: number, d: number) { for (const [x, ry] of [[-0.09, 0.1], [0.09, -0.25]] as const) { const q = whole(k, s + x, y, d, ry); q('rubber', box(0.10, 0.03, 0.28, 0.01), 0, 0.015, 0.04, { tint: 0x6a5a48 }); q('cloth', box(0.095, 0.08, 0.26, 0.03), 0, 0.065, 0.04, { tint: 0x8a6a48 }); q('cloth', cylinder(0.052, 0.20, 12, 0.012), 0, 0.18, -0.04, { tint: 0x8a6a48 }) } }
/** Lamps set into the pad around the ship; they have been out for years. */
function lights(k: Kit) { for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, s = SHIP.s + Math.cos(a) * 14.6, d = Math.sin(a) * 14.6; if (s > TRENCH.from - 0.9 && s < TRENCH.to + 0.9) continue; k.put('steel', ring(0.13, 0.04, 0.05, 18), s, PAD + 0.03, d, { tint: 0xa89c88 }); k.put('enamel', cylinder(0.11, 0.03, 16, 0.01), s, PAD + 0.03, d, { tint: 0xe8d8b8 }) } }
