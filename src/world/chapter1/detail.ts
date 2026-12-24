import { rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { barrel, bottles, bucket, cans, chain, coil, cone, crate, dangle, drain, duct, extinguisher, foot, fuses, heap, lockers, loom, notices, papers, pile, radiator, shelves, socket, stock, stool, stripe, toolbox, tray, trolley, vent, weeds, wrench } from '../detail'
import { box, cylinder } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'

/** Conduit on a pillar. */
const shaft = cylinder(0.035, 7.4, 8, 0)

/** What was left lying about in the laboratory: `G` is the height of the gallery, `wall` where its windows stand. */
export function* detail1(own: Kit, G: number, wall: number, top: number): Steps {
  const k: Kit = { ...own, r: rng(1901) }, { r } = k
  // ── The hall of sleepers: a place that was kept in order, until nobody came any more ──
  for (const d of [-2.05, 2.1]) stripe(k, -6.5, 17, 0, d, 0.10)
  for (const s of [4.6, 12.4]) { drain(k, s, 0, 2.7, 1.4, 0.30); drain(k, s - 2.6, 0, -2.5, 0.9, 0.24) }
  tray(k, -16, 17.2, 6.0, -3.7, { wide: 0.5, cables: 6, hang: 2.0 }); duct(k, -18, 17.2, 6.7, -9.6, 1.0, 0.7, { hang: 1.2, layer: 'far', grille: 2.4 })
  for (const [s, l] of [[-3.4, 2.5], [6.9, 3.1], [14.2, 2.2]] as const) chain(k, s, 7.8, -2.9, l)
  trolley(k, 3.1, 0, -2.35, 0.35); toolbox(k, 4.7, 0, -2.1, 0.4); coil(k, -3.9, 0, 3.3, 0.34, 4, 0.024); papers(k, -5, 16.6, 0, -2.6, 4.6, 16, 0x9a9a92)
  barrel(k, 16.6, 0, -2.9, 0x6a7a80); barrel(k, 16.75, 0, -3.65, 0x8a5a3c); extinguisher(k, 15.8, 0.09, -2.4, true, { ry: 0.6 }); wrench(k, 1.9, 0, 2.6, 0.8); wrench(k, 10.6, 0, -2.2, 2.1); cans(k, 9, 16, 0, 2.4, 4.4, 4)
  loom(k, -7, 17, 0, -2.75, 5, 0.12)
  yield
  // The wall at its end, beside the way through.
  const side = { ry: -HALF }; fuses(k, 17.48, 1.75, -3.1, true, side); vent(k, 17.48, 3.3, -4.6, 1.1, 0.6, side); socket(k, 17.48, 1.5, -4.1, 2.6, side); notices(k, 17.48, 1.75, -6.1, 5, side)
  for (const d of [-7.3, -19.5]) for (let s = -13; s < 18; s += 6.4) for (const x of [-0.3, 0.3]) k.put('steel', shaft, s + x, 5.0, d + 0.5, { tint: 0x8d9492 })
  yield
  // ── The workshop ──
  const back = -4.7
  notices(k, 29.15, 1.95, back + 0.01, 5); fuses(k, 33.75, 2.0, back + 0.01, true, { tint: 0x8a8478 }); vent(k, 30.6, 3.72, back + 0.01, 1.1, 0.42); vent(k, 20.9, 3.72, back + 0.01, 0.9, 0.42); socket(k, 22.75, 1.5, back + 0.01, 2.6); socket(k, 30.0, 1.45, back + 0.01, 1.9); socket(k, 28.35, 1.1, back + 0.01, 2.8)
  tray(k, 18.4, 36.9, 4.55, -3.3, { wide: 0.36, cables: 5, hang: 0.7 }); duct(k, 26.9, 36.9, 4.55, -2.2, 0.6, 0.42, { hang: 0.35, grille: 1.7 })
  dangle(k, 24.9, 5.2, -2.6, 1.5, 4); dangle(k, 34.1, 4.5, -3.2, 1.2, 3); chain(k, 22.3, 5.2, -2.3, 1.1)
  stool(k, 21.5, 0, -2.9); stool(k, 31.0, 0, -2.75, true); bucket(k, 33.8, 0, -3.4, 0x7a8a90); bucket(k, 28.6, 0, -3.1, 0xa05a3a, true); barrel(k, 18.95, 0, -3.95, 0x7a4a34); barrel(k, 34.05, 0, -4.2, 0x5a6a5c)
  toolbox(k, 22.9, 0, -2.5, -0.3, 0x3e6a78); coil(k, 24.2, 0, 2.7, 0.3, 4); papers(k, 18.8, 34, 0, -3.6, 4.4, 24, 0xa8a08c); cans(k, 19, 34, 0, -3.8, 3.8, 7); stock(k, 20.6, 0, 3.5, 2.4, 7, 'boards', { ry: 0.12 }); wrench(k, 26.4, 0, 2.2, 0.4); wrench(k, 32.4, 0, -2.1, 1.7)
  extinguisher(k, 27.05, 0.95, back + 0.26); pile(k, 32.2, 0.965, -4.1, 4); pile(k, 20.0, 0.965, -4.2, 3); bottles(k, 31.4, 0.965, -4.0, 4, 0.22); drain(k, 25, 0, -3.3, 2.6, 0.32)
  for (const d of [-1.95, 2.0]) stripe(k, 18.6, 34.2, 0, d, 0.10)
  heap(k, 18.75, 0, 2.95, 0.7, 0.18, 1.2); heap(k, 36.95, 0, -4.7, 0.6, 0.4, 1.4)
  yield
  // ── The machine hall ──
  const near = { ry: HALF }; fuses(k, 38.09, 1.7, -5.7, true, near); vent(k, 38.09, 3.4, -5.7, 1.0, 0.6, near); extinguisher(k, 38.09, 0.8, -6.6, false, near); socket(k, 38.09, 1.6, -7.3, 3.4, near)
  stripe(k, 38, 62.6, 0, -7.9, 0.16); for (const d of [-2.1, 2.3]) stripe(k, 38, 62.4, 0, d, 0.12)
  loom(k, 38.4, 62.2, 0, -6.9, 7, 0.26); loom(k, 47.4, 50.9, 0, -3.0, 4, 0.14); drain(k, 43.6, 0, 3.0, 2.2, 0.36); drain(k, 56.4, 0, 3.0, 2.2, 0.36); drain(k, 45, 0, -4.4, 1.6, 0.3)
  lockers(k, 39.6, 0, -8.55, 3); crate(k, 60.4, 0, -6.3, 1.2, 0.85, 0.9, { ry: 0.12 }); crate(k, 60.2, 0.88, -6.35, 0.8, 0.55, 0.6, { ry: -0.25, tint: 0x8a7050 }); crate(k, 58.9, 0, -5.9, 0.8, 0.6, 0.7, { ry: 0.5 })
  trolley(k, 46.4, 0, -3.9, -0.3, 0x8a7a60); bottles(k, 46.4, 0.80, -3.9, 5, 0.26); toolbox(k, 49.6, 0, -2.3, 0.2); stool(k, 48.4, 0, -4.7); barrel(k, 42.2, 0, -6.2, 0x7a4a34, 0.5); barrel(k, 41.1, 0, -5.6, 0x54666c)
  coil(k, 55.0, 0, 3.4, 0.42, 5, 0.03); coil(k, 57.3, 0, -3.2, 0.34, 4); papers(k, 40, 61, 0, -4.8, 5.2, 22, 0x98a09e); cans(k, 40, 61, 0, -5, 4.6, 6); wrench(k, 53.8, 0, 2.6, 0.5); wrench(k, 43.8, 0, -2.6, 2.6)
  for (const [s, d, over] of [[61.9, -2.2, false], [62.2, -4.4, true], [62.0, 2.8, false]] as const) cone(k, s, 0, d, over)
  heap(k, 62.1, 0, -7.0, 1.4, 0.4, 1.8); for (const s of [40, 62.4]) foot(k, s, 0.02, s > 50 ? -10.4 : -9.4, 2.3, 0.4)
  stock(k, 52.6, 0, -7.2, 3.6, 10, 'pipes', { ry: 0.03 })
  yield
  // ── The gallery: a room with a view, where they had their breakfast ──
  for (const s of [79.0, 87.3, 91.5]) radiator(k, s, G, wall + 0.28, 13, { tint: 0xc0bcae })
  table(k, 79.9, G, -2.75, 1.7, 0.10); bottles(k, 79.7, G + 0.78, -2.75, 7, 0.4); pile(k, 80.4, G + 0.78, -2.8, 3); stool(k, 78.6, G, -2.4); stool(k, 81.3, G, -2.3, true, 0xa89878)
  table(k, 90.0, G, -2.7, 1.9, -0.08); bottles(k, 89.6, G + 0.78, -2.7, 5, 0.3); pile(k, 90.6, G + 0.78, -2.65, 5); stool(k, 91.5, G, -2.3); shelves(k, 94.9, G, wall + 0.34, 1.5, { rows: 4, full: 0.75 }); shelves(k, 93.25, G, wall + 0.34, 1.4, { rows: 3, full: 0.5 })
  papers(k, 77, 97, G, -3.4, 4.6, 34, 0xc8c2ac); cans(k, 77, 97, G, -3.4, 4.2, 5); bucket(k, 87.9, G, -2.6, 0xb8c0b8); heap(k, 84.2, G, 2.9, 1.8, 0.24, 1.3, { bricks: 7 }); heap(k, 96.7, G, 2.7, 0.9, 0.22, 1.2, { bricks: 4 })
  for (let i = 0; i < 46; i++) weeds(k, r.range(77, 97), G, r.chance(0.55) ? r.range(-4.0, -1.5) : r.range(1.7, 5.2), r.range(0.7, 1.2))
  tray(k, 76.6, 97.4, top - 0.75, -2.9, { wide: 0.36, cables: 4, hang: 0.4 }); dangle(k, 82.2, top - 0.3, -0.7, 1.7, 5); dangle(k, 86.1, top - 0.3, -1.2, 1.4, 4); drain(k, 88.4, G, 2.2, 1.6, 0.3)
  for (let s = 78.7; s < 97; s += 4.2) socket(k, s - 0.62, G + 1.3, wall + 0.46, 1.4)
}
/** A bench of steel and board. */
function table(k: Kit, s: number, y: number, d: number, w: number, ry: number) {
  const q = whole(k, s, y, d, ry); q('steel', box(w, 0.04, 0.72, 0.006), 0, 0.76, 0, { tint: 0xa4a8a2 }); q('steel', box(w - 0.1, 0.025, 0.6, 0.004), 0, 0.22, 0, { tint: 0x8a8e88 }); for (const x of [-1, 1]) for (const z of [-0.3, 0.3]) q('steel', box(0.045, 0.75, 0.045, 0.006), x * (w / 2 - 0.05), 0.375, z, { tint: 0x8a8e88 })
}
