import { clamp, lerp, rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { bottles, bucket, cans, coil, cone, crate, dangle, drain, duct, extinguisher, fuses, heap, litter, loom, manhole, papers, pile, radiator, socket, stock, stool, stripe, toolbox, tray, tub, twigs, vent, weeds } from '../detail'
import { bar, box, cylinder, ring } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'
import { ground, land } from './land'
import { GATE, HALL, PORCH } from './layout'

/** What students, gardeners and the weather left on the campus. */
export function* detail2(own: Kit): Steps {
  const k: Kit = { ...own, r: rng(2902) }, { r, put, run } = k
  const flat = (y: number) => () => y, ramp = (s: number) => lerp(PORCH, 0, clamp((s - 108) / 7)), sink = (s: number) => lerp(0, -4.4, clamp((s - 215.5) / 17.5))
  // ── The terrace ──
  for (const [s, d, size, alive] of [[100.7, -2.45, 1.0, true], [101.4, -2.6, 0.7, true], [103.0, -2.5, 0.85, false], [106.6, -2.45, 1.1, true], [107.3, -2.6, 0.75, true]] as const) tub(k, s, PORCH, d, size, alive)
  bucket(k, 102.2, PORCH, -2.5, 0x8aa0a0); heap(k, 100.6, PORCH, 3.1, 1.1, 0.22, 1.2, { tint: 0xd8d0bc, bricks: 5 }); pile(k, 105.6, PORCH, -2.55, 4, { w: 0.42, z: 0.42, h: 0.05, material: 'concrete', tints: [0xcfc7b2, 0xb9b2a0] }); drain(k, 107.5, PORCH, 0, 0.3, 2.4)
  twigs(k, 100, 108, flat(PORCH), -2.6, 5, 16); papers(k, 100, 107, PORCH, 1.7, 5, 5)
  for (let i = 0; i < 40; i++) { const s = r.range(100, 114.6), d = r.chance(0.35) ? r.range(-2.8, -1.5) : r.range(1.6, 6); if (s > 108 && d < -1) continue; weeds(k, s, s < 108 ? PORCH : ramp(s), d, r.range(0.5, 1.0), r.chance(0.4)) }
  yield
  // ── The court ──
  for (const s of [117.2, 127.0, 140.2, 189.4, 197.0]) litter(k, s, ground(s), -2.95, s > 180 ? 0x9a7a60 : 0x8a958c)
  manhole(k, 119.0, 0.0, 2.2); manhole(k, 142.9, 0, 2.35); drain(k, 125.6, 0, 3.6, 2.0, 0.3); drain(k, 131.8, 0, 3.6, 2.0, 0.3); drain(k, 134.2, 0, -2.9, 1.2, 0.24)
  for (const s of [115.7, 116.6, 145.4, 146.3]) { const q = whole(k, s, 0, -2.85); q('dark', cylinder(0.07, 0.86, 14, 0.02), 0, 0.43, 0, { tint: 0x9fa8a0 }); q('dark', ring(0.085, 0.03, 0.05, 16), 0, 0.72, 0); q('dark', cylinder(0.11, 0.08, 14, 0.02), 0, 0.04, 0, { tint: 0x9fa8a0 }) }
  // The kerbs have lost a few stones, and paving has come up where a root wanted through.
  for (const [s, d] of [[118.2, 2.5], [124.4, 2.9], [127.8, 4.2], [133.0, 2.7], [139.8, 2.6], [143.4, -2.4], [192.6, 2.5], [201.0, 3.6]] as const) { put('concrete', box(r.range(0.5, 0.85), 0.07, r.range(0.4, 0.55), 0.012), s, ground(s) + 0.045, d, { ry: r.range(-0.3, 0.3), rz: r.range(-0.09, 0.09), rx: r.range(-0.08, 0.08), tint: 0xc4bca8 }); weeds(k, s + 0.35, ground(s), d - 0.15, 1.1, true); weeds(k, s - 0.3, ground(s), d + 0.2, 0.8) }
  twigs(k, 116, 146.5, (s, d) => d < -3.35 || d > 3.35 ? land(s, d) : 0.0, -6.5, 5.5, 60); heap(k, 141.5, 0, 2.7, 1.2, 0.20, 0.9, { tint: 0xc4bca8, bricks: 4 })
  pile(k, 123.4, 0.47, -2.62, 3); papers(k, 123, 135, 0, 1.7, 5.2, 7); cans(k, 116, 146, 0, 1.7, 2.9, 5); bottles(k, 135.5, 0, -2.4, 2, 0.2)
  for (let i = 0; i < 90; i++) { const s = r.range(115, 146.6), near = r.chance(0.62); weeds(k, s, 0, near ? r.range(1.6, 3.2) : r.range(-3.1, -1.7), r.range(0.55, 1.15), r.chance(0.45)) }
  // Stones in the grass, sunk in as stones do.
  for (let i = 0; i < 46; i++) { const s = r.range(116, 146), d = r.chance(0.7) ? r.range(-12, -4) : r.range(4.2, 6.5), size = r.range(0.10, 0.34); if (Math.abs(s - 138) < 1.4) continue; put(r.chance(0.35) ? 'moss' : 'concrete', cylinder(1, 1, 7, 0.25, 0.8), s, land(s, d) + size * 0.12, d, { ry: r() * 6, rz: r.range(-0.3, 0.3), scale: [size, size * 0.6, size * 0.8], tint: 0xb8b2a4 }) }
  yield
  // ── The lecture theatre ──
  const Y = HALL.y, floor = (d: number) => d > -1.8 ? Y : Y - 0.2 * (Math.min(9, Math.floor((-1.8 - d) / 1.1)) + 1)
  for (const [s, ry] of [[163.02, HALF], [185.58, -HALF]] as const) for (const d of [-2.9, -5.2, -7.6]) {
    // Panelling along both ends, as high as a hand reaches.
    const q = whole(k, s, floor(d) - 0.1, d, ry); q('wood', box(2.1, 1.5, 0.05, 0.008), 0, 0.75, 0.02, { tint: 0x8d7258 }); for (const x of [-0.7, 0, 0.7]) q('wood', box(0.52, 1.1, 0.03, 0.02), x, 0.76, 0.055, { tint: 0xa98468 }); q('wood', box(2.14, 0.08, 0.10, 0.012), 0, 1.52, 0.04, { tint: 0x7d6650 })
  }
  fuses(k, 163.02, Y + 2.0, -2.35, false, { ry: HALF }); extinguisher(k, 163.05, Y + 0.7, 2.35, false, { ry: HALF }); socket(k, 185.58, Y + 1.2, 2.6, 2.8, { ry: -HALF }); extinguisher(k, 185.5, Y + 0.7, 2.2, false, { ry: -HALF })
  for (const s of [166.4, 184.0]) radiator(k, s, -0.9 + 0.1, -16.75, 17, { tint: 0xa89f8c }); vent(k, 166.6, 6.4, -16.75, 1.9, 0.9); vent(k, 182.4, 6.4, -16.75, 1.9, 0.9)
  for (const s of [165.2, 167.6, 181.4, 183.4]) { put('wood', box(0.36, 7.2, 0.16, 0.02), s, 4.4, -16.7, { tint: 0x7d6650 }); put('wood', box(0.52, 0.28, 0.26, 0.03), s, 8.0, -16.65, { tint: 0x8d7258 }) }
  run('wood', bar(-16.75, -16.6, 1.0, 1.14, 0.02), HALL.from, HALL.to, { tint: 0x7d6650 }); tray(k, 163.4, 179.2, 7.55, 1.8, { wide: 0.4, cables: 5, hang: 0.5 }); duct(k, 163.2, 179.2, 7.1, -3.7, 0.7, 0.5, { hang: 0.5, grille: 2.2 })
  // By the rail, and in front of it: bags, books, a coat, somebody's cup.
  for (const [s, d, n] of [[164.9, -1.45, 5], [168.6, -1.4, 4], [173.1, -1.45, 6], [176.9, -1.42, 3], [183.9, -1.4, 5], [171.0, 2.9, 4], [176.2, 3.4, 6]] as const) pile(k, s, Y, d, n)
  papers(k, 163.6, 185, Y, 1.6, 5.4, 38, 0xc8c0a8); papers(k, 163.6, 185, Y, -1.6, -1.35, 8, 0xc8c0a8); stool(k, 166.0, Y, 3.0, true); crate(k, 165.0, Y, 3.7, 0.7, 0.45, 0.5, { ry: 0.3 }); bottles(k, 184.6, Y, 2.4, 3, 0.2); bucket(k, 180.2, Y, 2.6, 0x8a9a98); twigs(k, 179, 185, flat(Y), 1.6, 5, 9)
  loom(k, 172.6, 176.4, Y, 2.7, 3, 0.10); trunk(k, 169.4, Y, 3.3); trunk(k, 181.8, Y, 3.6)
  for (let i = 0; i < 16; i++) weeds(k, r.range(179.6, 185), Y, r.chance(0.4) ? r.range(-1.5, -1.38) : r.range(1.6, 5), r.range(0.6, 1.1))
  yield
  // ── The festival ground ──
  for (const [s, d, w, h, ry] of [[198.4, -5.6, 0.8, 0.5, 0.2], [199.3, -5.75, 0.6, 0.4, -0.3], [213.9, -5.7, 0.9, 0.55, 0.1], [202.9, -2.1, 0.62, 0.42, 0.35], [210.3, -2.1, 0.7, 0.46, -0.2]] as const) crate(k, s, 0.03, d, w, h, w * 0.7, { ry }); bottles(k, 198.4, 0.55, -5.6, 5, 0.2); bottles(k, 210.3, 0.52, -2.1, 5, 0.2)
  crate(k, 202.9, 0.47, -2.12, 0.5, 0.32, 0.4, { ry: -0.2, tint: 0x8a7050 }); coil(k, 209.6, 0, 2.7, 0.34, 5, 0.022); coil(k, 200.4, 0, 3.4, 0.28, 4, 0.02); coil(k, 210.6, 1.0, -7.6, 0.3, 4, 0.02); coil(k, 201.4, 1.0, -7.4, 0.26, 4, 0.02)
  loom(k, 199, 213.4, 0.0, -5.6, 4, 0.14); loom(k, 199.4, 203.8, 0, 2.3, 2, 0.08); toolbox(k, 211.9, 0, -1.95, 0.4); cone(k, 190.6, ground(190.6), -2.2); cone(k, 214.4, 0, -2.3, true); cone(k, 214.9, 0, 2.6)
  stock(k, 211.0, 0, 3.6, 2.6, 8, 'boards', { ry: -0.1 }); papers(k, 188, 215, 0.02, 3.4, 5, 10); papers(k, 193.4, 215, 0, 1.7, 3.1, 20, 0xc8b89a); papers(k, 193.4, 215, 0, -3.0, -1.7, 14, 0xc8b89a); cans(k, 193.4, 215, 0, -2.9, 3.0, 12); twigs(k, 193.4, 215, flat(0), 1.6, 3.1, 14); manhole(k, 194.8, 0, 2.3); drain(k, 209.8, 0, 4.6, 1.8, 0.3)
  for (let i = 0; i < 60; i++) { const s = r.range(188, 215), on = Math.abs(s - 206.3) < 2.7; weeds(k, s, ground(s), r.chance(0.7) && !on ? r.range(1.6, 3.2) : on ? r.range(3.7, 5) : r.range(-3.1, -1.8), r.range(0.5, 1.05), r.chance(0.5)) }
  yield
  // ── The way down ──
  const face = -2.88
  fuses(k, 221.8, sink(221.8) + 1.75, face, true); vent(k, 224.2, 1.15, face, 1.2, 0.5); socket(k, 226.2, sink(226.2) + 1.4, face, 2.4); vent(k, 229.0, 0.6, face, 1.2, 0.5); fuses(k, 231.3, sink(231.3) + 1.8, face, false, { tint: 0x8a8478 }); extinguisher(k, 223.0, sink(223) + 0.85, face); socket(k, 234.2, -3.0, face, 3.6); vent(k, 236.4, -1.4, face, 1.4, 0.6)
  tray(k, GATE + 1.2, 239.4, 2.62, -1.95, { wide: 0.5, cables: 7, hang: 0.4 }); for (const [s, l] of [[222.6, 1.4], [228.2, 1.1], [233.6, 1.8]] as const) dangle(k, s, 2.9, -2.3, l, 4)
  for (let s = 220; s < 233; s += 1.25) put('concrete', box(0.7, 0.004, 0.10, 0), s, sink(s) + 0.004, 2.0, { rz: -0.247, tint: 0xb89a4a, layer: 'far' })
  stripe(k, 233.4, 239.6, -4.4, 2.0); papers(k, 233.2, 239.6, -4.4, 1.6, 4, 6); drain(k, 234.4, -4.4, 0.2, 0.3, 3.4); heap(k, 238.4, -4.4, 2.9, 1.0, 0.24, 1.0); bucket(k, 235.7, -4.4, -2.3, 0x7a8a90, true); coil(k, 236.9, -4.4, 2.6, 0.32, 4)
}

/** A bag, dropped beside a seat. */
function trunk(k: Kit, s: number, y: number, d: number) {
  const q = whole(k, s, y, d, k.r.range(-0.6, 0.6)); q('cloth', box(0.44, 0.30, 0.17, 0.05), 0, 0.15, 0, { tint: 0x6a5238 }); q('cloth', box(0.46, 0.17, 0.02, 0.008), 0, 0.225, 0.092, { tint: 0x7a6044 }); for (const x of [-0.12, 0.12]) q('steel', box(0.03, 0.05, 0.012, 0.003), x, 0.15, 0.106, { tint: 0xc8a878 }); q('rubber', ring(0.10, 0.014, 0.02, 16), 0, 0.30, 0, { rx: HALF, tint: 0xb08860 })
}
