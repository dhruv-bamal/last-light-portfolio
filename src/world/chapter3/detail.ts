import { TAU, rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { barrel, bottles, bucket, cans, chain, coil, cone, crate, dangle, drain, drum, duct, extinguisher, fuses, heap, ladder, loom, notices, papers, pile, rack, shelves, socket, stock, stool, stripe, toolbox, tray, trolley, vent, wrench } from '../detail'
import { posts } from '../places'
import { box, cylinder, lathe, tube } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'
import { BASE, BENCH, CORE, DECK, ISLAND, LOCK, MOUTH, REFINERY, SHAFT, VAULT, WELL } from './layout'

/** What the last shift left in the data core. */
export function* detail3(own: Kit): Steps {
  const k: Kit = { ...own, r: rng(3903) }, { r, put } = k
  // ── The corridor, and the wall it ends in ──
  fuses(k, 243.7, BASE + 1.75, -2.88, true); vent(k, 245.3, BASE + 1.15, -2.88, 1.0, 0.5); socket(k, 242.6, BASE + 1.3, -2.88, 0.9); stripe(k, 240.2, MOUTH + 1, BASE, 2.0); barrel(k, 241.7, BASE, -2.35, 0x5a7084); bucket(k, 246.2, BASE, -2.4, 0x8a5a3c); coil(k, 243.4, BASE, 2.8, 0.32, 5); papers(k, 240, 247, BASE, 1.6, 4, 6, 0x98a0a8)
  const out = { ry: HALF }; fuses(k, MOUTH + 0.04, BASE + 1.7, 4.2, false, out)
  yield
  // ── The great hall ──
  for (const d of [-1.95, 2.05]) stripe(k, MOUTH + 0.6, SHAFT.from - 0.9, BASE, d); stripe(k, SHAFT.to + 0.9, LOCK.from - 0.5, DECK, 2.05); for (const [s, y] of [[SHAFT.from - 0.75, BASE], [SHAFT.to + 0.75, DECK]] as const) for (let d = -2.9; d < 4.6; d += 0.5) put('accent', box(0.34, 0.004, 0.13, 0), s, y + 0.003, d, { ry: 0.7, tint: 0xc09050, layer: 'far' })
  loom(k, MOUTH + 1, 266.4, BASE, -2.75, 7, 0.22); loom(k, 281, 292, DECK, -2.35, 6, 0.18); drain(k, 251.4, BASE, 3.0, 2.2, 0.34); drain(k, 262.0, BASE, 3.0, 2.2, 0.34); drain(k, 288.8, DECK, 3.0, 2.2, 0.34)
  trolley(k, 249.5, BASE, -2.35, 0.1, 0x6f7c8a); valve(k, 249.25, BASE + 0.80, -2.4); valve(k, 249.62, BASE + 0.80, -2.3); valve(k, 249.75, BASE + 0.24, -2.4, true); crate(k, 251.2, BASE, 4.1, 0.9, 0.6, 0.7, { ry: 0.25 }); valve(k, 252.5, BASE, 3.5, true)
  drum(k, 248.0, BASE, -2.75, 0.55, 0.5, false, 0.4); drum(k, 265.3, BASE, 3.6, 0.42, 0.45, true); drum(k, 280.7, DECK, -2.75, 0.5, 0.5, false, -0.5); toolbox(k, 258.0, BASE, 2.6, -0.3, 0x3e6a78); coil(k, 255.0, BASE, 3.2, 0.38, 5, 0.026); coil(k, 264.0, BASE, -2.1, 0.3, 4)
  cone(k, 267.0, BASE, 2.5); cone(k, 266.8, BASE, -2.2, true); cone(k, 281.0, DECK, 2.6); wrench(k, 254.0, BASE, 2.0, 0.5); wrench(k, 285.0, DECK, 2.3, 2.0); papers(k, 248, 267, BASE, 1.6, 5, 16, 0x98a0a8); papers(k, 281, 297, DECK, 1.6, 5, 14, 0x98a0a8)
  extinguisher(k, 293.1, DECK, -2.7); barrel(k, 296.3, DECK, -2.75, 0x5a7084); barrel(k, 297.0, DECK, -2.5, 0x8a5a3c); stool(k, 291.0, DECK, 2.9); stock(k, 286.0, DECK, 3.9, 2.8, 9, 'pipes', { ry: 0.05 })
  // Lines down the refinery, and what reads them.
  for (let i = 0; i < 5; i++) { const s = REFINERY.from + 1.6 + i * 2.0; const q = whole(k, s, DECK + 0.62, -3.05); q('enamel', cylinder(0.10, 0.05, 22, 0.01), 0, 0, 0, { rx: HALF, tint: 0xc0bca8 }); q('dark', cylinder(0.082, 0.056, 22, 0), 0, 0, 0.002, { rx: HALF, tint: 0x50585f }); q('accent', box(0.008, 0.07, 0.004, 0), 0.016, 0.016, 0.034, { rz: -0.8 + i * 0.4 }); q('steel', cylinder(0.016, 0.6, 8, 0), 0, -0.32, -0.02) }
  for (const s of [283.2, 290.0]) { socket(k, s, DECK + 1.5, -6.90, 2.4); dangle(k, s + 0.3, DECK + 6.4, -4.4, 1.6, 4) }
  chain(k, 285.4, DECK + 6.3, -3.44, 0.9); dangle(k, 288.6, DECK + 6.35, -3.44, 0.8, 3); for (const s of [293.6, 295.8]) { put('steel', box(0.03, 0.9, 0.05, 0.004), s, DECK + 0.75, -3.36); foot2(k, s, DECK, -3.36) }
  yield
  // ── The vault ──
  if (!posts.some((p) => p.where === 3)) ladder(k, 302.5, DECK, -3.05, 4.6, 0.8, { wood: true }); /* a board for further skills stands there */ ladder(k, 318.6, DECK, -3.1, 3.4, 0.55)
  const cards = box(0.125, 0.0018, 0.075, 0), tones = [0xe0d4b0, 0xd0c4a0, 0xc8b890]; for (let i = 0; i < 150; i++) { const g = r.pick([303.8, 308.6, 313.2, 317.4]), a = r() * TAU, q = r() ** 0.7; const d = -2.35 + Math.sin(a) * q * 0.55; put('enamel', cards, g + Math.cos(a) * q * 1.3, DECK + 0.003 + (i % 6) * 0.0015, d, { ry: r() * 6, tint: r.pick(tones) }) }
  for (let i = 0; i < 40; i++) put('enamel', cards, r.range(302, 319), DECK + 0.003 + (i % 6) * 0.0015, r.range(1.5, 4.6), { ry: r() * 6, tint: r.pick(tones) })
  for (const [s, d, ry] of [[304.6, -2.5, 0.4], [312.4, -2.45, -0.5], [306.2, 3.2, 0.9]] as const) drawer(k, s, DECK, d, ry)
  trolley(k, 316.0, DECK, -2.4, 0.15, 0x9a8a6a); drawer(k, 315.9, DECK + 0.80, -2.4, 0.2); pile(k, 316.3, DECK + 0.24, -2.4, 5); stool(k, 303.0, DECK, 2.9); crate(k, 317.8, DECK, 3.9, 0.8, 0.5, 0.6, { ry: -0.3 }); pile(k, 317.8, DECK + 0.52, 3.9, 4)
  for (const d of [-2.0, 2.05]) stripe(k, LOCK.to + 0.4, VAULT.to - 0.2, DECK, d); duct(k, LOCK.to + 0.2, VAULT.to - 0.1, DECK + 5.75, 1.6, 0.8, 0.55, { hang: 0.4, grille: 2.4 }); tray(k, LOCK.to + 0.2, VAULT.to - 0.1, DECK + 6.05, -0.6, { wide: 0.5, cables: 7, hang: 0.6 })
  fuses(k, 300.6, DECK + 1.75, -4.9, true); socket(k, 301.2, DECK + 1.3, -4.9, 2.8); drain(k, 310.6, DECK, 3.1, 2.4, 0.34); extinguisher(k, 300.1, DECK + 0.7, -4.9)
  yield
  // ── Both sides of the well, and the island ──
  for (const s of [WELL.from - 0.6, WELL.to + 0.6]) for (let d = -2.5; d < 4.4; d += 0.5) put('accent', box(0.34, 0.004, 0.13, 0), s, DECK + 0.003, d, { ry: 0.7, tint: 0xc09050, layer: 'far' })
  coil(k, 321.4, DECK, 2.7, 0.3, 4); cone(k, 340.5, DECK, 2.4); rack(k, 340.6, DECK, -2.55, { high: 1.5, full: 0.6 }); const isle = (ISLAND.to - ISLAND.from) / 2
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, q = isle - 0.42; put('steel', cylinder(0.022, 0.012, 8, 0.003), CORE.s + Math.cos(a) * q, ISLAND.y + 0.006, Math.sin(a) * q) } for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; put('dark', box(isle - 1.5, 0.003, 0.02, 0), CORE.s + Math.cos(a) * (isle + 0.5) * 0.5, ISLAND.y + 0.002, Math.sin(a) * (isle + 0.5) * 0.5, { ry: -a, layer: 'far' }) }
  for (const x of [-0.12, 0, 0.12]) k.batch.add('rubber', tube([k.p(CORE.s + x, ISLAND.y + 0.1, -2.4), k.p(CORE.s + x * 2, ISLAND.y + 0.03, -2.9), k.p(CORE.s + x * 5, ISLAND.y + 0.03, -3.5), k.p(CORE.s + x * 6, ISLAND.y - 0.5, -4.2)], 0.026, 9, 7), null, { s: CORE.s })
  papers(k, CORE.s - 1.2, CORE.s + 1.4, ISLAND.y, 1.4, 2.6, 5, 0x98a0a8)
  yield
  // ── Where people worked ──
  const W = -4.75; for (const d of [-2.0, 2.05]) stripe(k, 342.6, 365.8, DECK, d, 0.08, 0x7f8a94)
  tray(k, 342.5, 366, DECK + 4.42, -1.78, { wide: 0.42, cables: 8, hang: 0.4 }); duct(k, 342.5, 366, DECK + 4.1, 2.4, 0.7, 0.5, { hang: 0.25, grille: 2.0 }); dangle(k, 357.6, DECK + 4.7, -3.6, 1.3, 4); dangle(k, 364.9, DECK + 4.7, -3.4, 1.6, 4)
  fuses(k, 342.95, DECK + 1.8, W + 0.02, true); vent(k, 357.75, DECK + 3.9, W + 0.02, 0.9, 0.45); socket(k, 365.0, DECK + 1.3, W + 0.02, 3.2); notices(k, 364.6, DECK + 2.6, W + 0.03, 4); shelves(k, 365.1, DECK, W + 0.02, 1.5, { rows: 3, full: 0.8 })
  rack(k, 343.4, DECK, -3.1, { ry: 0.12 }); stool(k, 347.2, DECK, -2.6); stool(k, 352.4, DECK, -2.5, true); pile(k, 356.3, DECK, -3.7, 7); pile(k, 355.8, DECK, -3.6, 4); papers(k, 343, 366, DECK, -3.4, -1.7, 18, 0xa8a69a); papers(k, 343, 366, DECK, 1.6, 5, 24, 0xa8a69a); loom(k, 344, 355, DECK, -3.4, 5, 0.16)
  toolbox(k, 358.2, DECK, -2.6, 0.5); wrench(k, 360.0, DECK, 2.3, 1.1); cans(k, 344, 365, DECK, -2.8, 4, 7); bottles(k, BENCH + 2.2, DECK + 0.86, -3.95, 3, 0.16); bucket(k, 363.8, DECK, -3.2, 0x5a6a74); crate(k, 349.4, DECK, 4.0, 0.9, 0.55, 0.7, { ry: 0.2 }); pile(k, 349.4, DECK + 0.57, 4.0, 5); coil(k, 354.0, DECK, 3.1, 0.34, 5); drain(k, 347, DECK, 3.0, 2, 0.3); basket(k, 363.0, DECK, -2.55)
  yield
  // ── The dock ──
  stripe(k, 367.4, 374, DECK, 2.05); stripe(k, 367.4, 374, DECK, -2.0); drum(k, 388.2, DECK, -2.4, 0.55, 0.55, false, 0.3); barrel(k, 383.1, DECK, -2.8, 0x8a5a3c); barrel(k, 383.75, DECK, -3.1, 0x5a7084); barrel(k, 373.6, DECK, 3.9, 0x6a7a62, 0.6); chain(k, 371.0, DECK + 6.9, -4.3, 2.0); chain(k, 384.0, DECK + 6.9, -4.3, 2.6)
  toolbox(k, 370.4, DECK, 2.7, 0.2); stock(k, 370.2, DECK, 4.6, 2.6, 8, 'boards', { ry: -0.08 }); papers(k, 367.4, 374, DECK, -3, 5, 10, 0x98a0a8); heap(k, 389.2, DECK, -2.7, 1.1, 0.35, 1.4); cone(k, 374.1, DECK, 2.3); cone(k, 374.2, DECK, -2.6); ladder(k, 387.4, DECK, -9.3, 4.4, 0.9); duct(k, 367.4, 389.8, DECK + 8.6, -8.9, 0.8, 0.6, { layer: 'far', grille: 2.6 }); tray(k, 367.4, 389.8, DECK + 7.8, -9.0, { wide: 0.4, cables: 6, layer: 'far' })
  for (let s = 368.4; s < 390; s += 4.4) socket(k, s, DECK + 3.6, -9.36, 1.6)
}

/** A plate with four bolts under a thin post. */
function foot2(k: Kit, s: number, y: number, d: number) { const q = whole(k, s, y, d); q('steel', box(0.18, 0.02, 0.18, 0.004), 0, 0.01, 0); for (const x of [-0.06, 0.06]) for (const z of [-0.06, 0.06]) q('dark', cylinder(0.012, 0.02, 6, 0.002), x, 0.026, z) }
/** A spare valve, dark: glass one cannot see through any more, on its socket. */
function valve(k: Kit, s: number, y: number, d: number, over = false) {
  const q = whole(k, s, over ? y + 0.09 : y, d, k.r() * 6, 0, over ? HALF : 0); q('dark', cylinder(0.085, 0.08, 20, 0.01), 0, 0.04, 0); q('steel', lathe([[0, 0.08], [0.075, 0.08], [0.095, 0.16], [0.095, 0.30], [0.06, 0.40], [0.012, 0.45], [0, 0.45]], 20), 0, 0, 0, { tint: 0x4a5a6c }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; q('steel', cylinder(0.006, 0.05, 6, 0), Math.cos(a) * 0.05, -0.02, Math.sin(a) * 0.05) }
}
/** A drawer that was carried off its place, and the cards that were in it. */
function drawer(k: Kit, s: number, y: number, d: number, ry: number) {
  const q = whole(k, s, y, d, ry), tint = 0x7e8894; q('enamel', box(0.46, 0.015, 0.42, 0), 0, 0.01, 0, { tint }); for (const x of [-0.225, 0.225]) q('enamel', box(0.012, 0.24, 0.42, 0.003), x, 0.12, 0, { tint }); q('enamel', box(0.46, 0.24, 0.012, 0.003), 0, 0.12, -0.21, { tint }); q('enamel', box(0.50, 0.30, 0.03, 0.008), 0, 0.15, 0.22, { tint }); q('steel', box(0.17, 0.03, 0.035, 0.006), 0, 0.10, 0.25); q('enamel', box(0.18, 0.075, 0.008, 0), 0, 0.20, 0.238, { tint: 0xc9bf9e })
  for (let i = 0; i < 26; i++) q('enamel', box(0.36, 0.17, 0.003, 0), k.r.range(-0.02, 0.02), 0.10 + k.r() * 0.03, -0.18 + i * 0.0135, { rx: k.r.range(-0.2, 0.05), tint: k.r.pick([0xe0d4b0, 0xc8b890, 0xb8a47c]) })
}
/** What did not work, crumpled up. */
function basket(k: Kit, s: number, y: number, d: number) {
  const q = whole(k, s, y, d); q('dark', lathe([[0, 0], [0.13, 0], [0.17, 0.32], [0.18, 0.325], [0.165, 0.33], [0.125, 0.012], [0, 0.012]], 22), 0, 0, 0, { tint: 0x8c959c }); const ball = (x: number, h: number, z: number) => q('cloth', lathe([[0, -0.045], [0.034, -0.03], [0.044, 0.004], [0.028, 0.036], [0, 0.044]], 7), x, h, z, { rx: k.r() * 3, rz: k.r() * 3, tint: 0xc4c0b0 })
  for (let i = 0; i < 9; i++) ball(k.r.range(-0.09, 0.09), 0.22 + k.r() * 0.12, k.r.range(-0.09, 0.09)); for (const [x, z] of [[0.32, 0.1], [-0.28, 0.24], [0.42, 0.36], [0.1, 0.45]] as const) ball(x, 0.04, z)
}
