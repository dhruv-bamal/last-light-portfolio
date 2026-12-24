import { rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import { bucket, cans, crate, dangle, drain, duct, extinguisher, fuses, ladder, lockers, loom, notices, papers, pile, rack, socket, stool, toolbox, trolley, umbrella, vent, wrench } from '../detail'
import { box, cylinder, lathe, ring } from '../geometry'
import { HALF, type Kit } from '../kit'
import { whole } from '../parts'
import { ARCHIVE, ATRIUM, CORRIDOR, GATE, LEVEL, LOBBY, OFFICE } from './layout'

/** What nobody tidied away on the last day in the tower. */
export function* detail5(own: Kit, Y: number, back: { lobby: number; office: number; archive: number; corridor: number }): Steps {
  const k: Kit = { ...own, r: rng(5905) }, { r, put } = k, L = LEVEL, A = ARCHIVE
  // ── The lobby ──
  const from = LOBBY.from + 0.8, to = LOBBY.to - 0.5
  for (const d of [-1.75, 1.75]) k.run('metal', [[d - 0.03, 0.004], [d + 0.03, 0.004]].reverse() as [number, number][], from, to, { open: true, y: () => Y, tint: 0x8a9290 }); for (let s = from + 1.6; s < to; s += 2.9) put('metal', box(0.03, 0.004, 3.5, 0), s, Y + 0.002, 0, { tint: 0x8a9290 })
  queue(k, Y, [[538.4, -2.6], [539.9, -2.75], [541.4, -2.6]]); queue(k, Y, [[549.4, 2.7], [550.9, 2.9], [552.2, 2.5]]); sign(k, 543.6, Y, 2.5, 0.4); sign(k, 552.0, Y, -2.5, -0.3); mop(k, 544.4, Y, 2.9); umbrella(k, 538.7, Y, 2.6, 0x3a4448); stand(k, 536.35, Y, -3.3)
  can(k, 543.9, Y, -5.3); can(k, 551.6, Y, -8.8); trunk(k, 547.4, Y, -5.3, 0.5); trunk(k, 539.6, Y, 3.4, -0.4); cans(k, 537, 552, Y, 1.8, 4.6, 5); papers(k, 537, 552.6, Y, 1.7, 5, 14, 0xc0c6c2); drain(k, 536.0, Y, 0, 0.3, 4.6)
  vent(k, 548.0, Y + 3.9, back.lobby + 0.02, 1.6, 0.5, { tint: 0x98a09c }); vent(k, 551.0, Y + 3.9, back.lobby + 0.02, 1.6, 0.5, { tint: 0x98a09c }); extinguisher(k, 545.75, Y + 0.7, back.lobby + 0.02); lines(k, 547.6, Y + 1.7, back.lobby + 0.02)
  sprinklers(k, 537, 552.6, LOBBY.ceil - 0.02, [-3.4, 2.6], 3.1); dangle(k, 543.5, LOBBY.ceil, -3.3, 1.0, 4); dangle(k, 550.6, LOBBY.ceil, -5.0, 1.3, 4)
  yield
  // ── The office ──
  const O = OFFICE; vent(k, 571.2, L + 0.32, back.office + 0.14, 0.9, 0.4, { tint: 0x98a09c }); for (let i = 1; i < 8; i++) vent(k, O.from + i * 3.2, L + 0.32, back.office + 0.14, 1.3, 0.34, { tint: 0x98a09c })
  sprinklers(k, O.from + 1.4, O.to - 1, O.ceil - 0.02, [-6.0, -2.2, 2.9], 2.4); grilles(k, O.from + 2.6, O.to - 1, O.ceil, [-1.2, 4.2], 4.8)
  for (const [s, d] of [[574.3, -2.6], [577.9, -5.2], [581.1, -4.9], [587.3, -2.7], [593.8, -5.6], [595.2, -2.4]] as const) can(k, s, L, d, true); for (const [s, d, n] of [[576.2, -2.5, 5], [583.0, -2.6, 4], [588.2, -2.4, 7], [595.5, -6.8, 5]] as const) pile(k, s, L, d, n, { tints: [0xc8ccc4, 0x5a6a6a, 0x8a5a44, 0x3c4a50] })
  loom(k, 571.2, 581.2, L, -5.85, 4, 0.10); loom(k, 583, 591.2, L, -6.25, 3, 0.08); cans(k, 572, 595, L, -2.8, 4.4, 9); papers(k, 571.6, 595.6, L, -5.6, -1.6, 26, 0xc4c8c0); papers(k, 571.6, 595.6, L, 1.6, 5.6, 22, 0xc4c8c0); trunk(k, 579.0, L, 2.6, 0.4); trunk(k, 586.2, L, -2.4, -0.3)
  board(k, 594.0, L, -7.3, -0.35); trolley(k, 592.9, L, -2.5, 0.25, 0x98a29e); pile(k, 592.8, L + 0.80, -2.5, 6, { w: 0.22, z: 0.30, h: 0.04, tints: [0xd0d4cc, 0xb8bcb4] }); pile(k, 593.1, L + 0.24, -2.5, 5, { w: 0.22, z: 0.30, h: 0.04, tints: [0xd0d4cc, 0xb8bcb4] }); ladder(k, 577.6, L, -7.3, 2.3, 0.7); extinguisher(k, O.to - 0.02, L + 0.7, -4.4, false, { ry: -HALF }); fuses(k, O.to - 0.06, L + 1.7, -5.4, true, { ry: -HALF, tint: 0x98a29e }); vent(k, O.to - 0.04, L + 2.8, -7.4, 1.2, 0.5, { ry: -HALF })
  yield
  // ── The archive ──
  for (const [s, ry] of [[A.from + 0.06, HALF], [A.to - 0.06, -HALF]] as const) { fuses(k, s, L + 1.7, -3.75, false, { ry, tint: 0x8a9492 }); extinguisher(k, s, L + 0.7, 3.4, false, { ry }); vent(k, s, L + 4.6, -5.5, 1.8, 0.8, { ry, tint: 0x8a9492 }); vent(k, s, L + 4.6, -8.0, 1.8, 0.8, { ry, tint: 0x8a9492 }); socket(k, s, L + 1.3, -4.7, 3.2, { ry }); lines(k, s, L + 2.0, -6.4, ry) }
  duct(k, A.from + 0.1, A.to - 0.1, L + 6.45, 2.8, 0.9, 0.55, { hang: 0.15, grille: 2.6 }); for (const d of [-2.0, 2.0]) k.run('metal', [[d - 0.025, 0.004], [d + 0.025, 0.004]].reverse() as [number, number][], A.from + 0.1, A.to - 0.1, { open: true, y: () => L, tint: 0x8a9290 })
  for (const [s, d, n] of [[599.4, 3.4, 3], [600.3, 3.6, 2], [605.9, 4.2, 2], [614.4, 4.0, 3], [615.2, 4.2, 1], [620.6, 3.4, 3], [621.4, 3.7, 2]] as const) for (let i = 0; i < n && i < 2; i++) archived(k, s + r.range(-0.03, 0.03), L + i * 0.262, d, r.range(-0.12, 0.12))
  for (const [s, d, n] of [[598.4, -6.3, 5], [599.2, -6.5, 3], [598.6, -7.3, 4], [621.6, -6.3, 5], [620.8, -6.5, 4], [621.4, -7.2, 3]] as const) for (let i = 0; i < n; i++) archived(k, s + r.range(-0.03, 0.03), L + i * 0.262, d, r.range(-0.1, 0.1))
  trolley(k, 616.8, L, -2.15, 0.08, 0x8a9490); archived(k, 616.6, L + 0.8, -2.15, 0.1); archived(k, 616.9, L + 0.24, -2.15, 0); step(k, 607.4, L, -2.2, 0.2); step(k, 604.0, L, 2.9, -0.4); papers(k, A.from + 0.8, A.to - 0.8, L, 1.6, 5.2, 34, 0xb8bcb0); papers(k, A.from + 0.8, A.to - 0.8, L, -2.7, -1.6, 14, 0xb8bcb0); stool(k, 611.2, L, -2.0, false, 0x8a9490); cans(k, 600, 620, L, 2, 4, 3)
  yield
  // ── The corridor ──
  const C = CORRIDOR; sprinklers(k, C.from + 1, GATE - 1, C.ceil - 0.02, [-1.6, 3.6], 2.4); grilles(k, C.from + 2.5, GATE - 1, C.ceil, [-0.4], 4.8); lockers(k, C.from + 0.62, L, -3.9, 2, { ry: HALF, tint: 0x8a9694 }); can(k, 630.0, L, -4.5); can(k, 626.4, L, -4.7); extinguisher(k, GATE - 0.05, L + 0.7, -3.3, false, { ry: -HALF }); fuses(k, GATE - 0.05, L + 1.7, -4.1, false, { ry: -HALF, tint: 0x98a29e }); fuses(k, GATE - 0.05, L + 1.6, 3.6, true, { ry: -HALF, tint: 0x8a8478 })
  for (const s of [633.6, 634.3]) archived(k, s, L, -4.4, r.range(-0.2, 0.2)); archived(k, 633.7, L + 0.262, -4.4, 0.1); trunk(k, 632.6, L, -3.0, 0.7); papers(k, C.from + 0.6, GATE - 0.8, L, 1.6, 5, 14, 0xc4c8c0); toolbox(k, 629.4, L, 2.8, 0.3, 0x3e6a78); wrench(k, 630.6, L, 2.4, 1); sign(k, 627.0, L, 2.5, 0.3); bucket(k, 628.0, L, 2.9, 0xb89a4a); crate(k, 635.4, L, 3.6, 0.8, 0.5, 0.6, { ry: 0.2, tint: 0x9c8a6a }); for (const s of [625.6, 630.8]) vent(k, s, L + 0.17, back.corridor + 0.07, 1.0, 0.26, { tint: 0x98a09c })
  // ── Down in the hollow, and what hangs over it ──
  notices(k, O.from + 1.05, L + 1.6, back.office + 0.2, 4); void ATRIUM; rack(k, 571.0, L, -10.6, { ry: 0.1, high: 1.6 })
}

/** Ropes between posts, as in front of a bank. */
function queue(k: Kit, y: number, at: readonly (readonly [number, number])[]) {
  for (const [s, d] of at) { const q = whole(k, s, y, d); q('metal', cylinder(0.16, 0.025, 24, 0.008), 0, 0.013, 0); q('metal', cylinder(0.022, 0.95, 12, 0), 0, 0.49, 0); q('metal', cylinder(0.04, 0.05, 14, 0.012), 0, 0.98, 0) }
  for (let i = 1; i < at.length; i++) { const [a, da] = at[i - 1]!, [b, db] = at[i]!, n = 9; for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, h = 0.90 - 0.26 * 4 * t * (1 - t), slope = -0.26 * 4 * (1 - 2 * t), len = b - a; k.put('cloth', box((len / n) * Math.hypot(1, slope / len) + 0.012, 0.04, 0.04, 0.012), a + len * t, y + h, da + (db - da) * t, { rz: Math.atan2(slope, len), ry: -Math.atan2(db - da, len), tint: 0x7a3a34 }) } }
}
/** Careful, wet floor. */
function sign(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry); for (const e of [-1, 1]) { q('enamel', box(0.30, 0.62, 0.016, 0.006), 0, 0.30, e * 0.09, { rx: -e * 0.28, tint: 0xc8a030 }); q('dark', box(0.16, 0.14, 0.004, 0), 0, 0.34, e * 0.091, { rx: -e * 0.28 }) } q('enamel', box(0.12, 0.05, 0.05, 0.01), 0, 0.60, 0, { tint: 0xc8a030 }) }
function mop(k: Kit, s: number, y: number, d: number) { bucket(k, s, y, d, 0xb89a3a); const q = whole(k, s + 0.55, y, d + 0.1, 0.5); q('wood', cylinder(0.012, 1.15, 8, 0), 0, 0.03, 0, { rz: HALF, tint: 0xb89a70 }); for (let i = 0; i < 12; i++) q('cloth', box(0.20, 0.016, 0.016, 0.004), 0.66, 0.015, -0.09 + i * 0.016, { ry: (i - 5.5) * 0.09, tint: 0x9a988c }) }
/** Umbrellas somebody meant to come back for. */
function stand(k: Kit, s: number, y: number, d: number) { const q = whole(k, s, y, d); q('metal', lathe([[0, 0], [0.13, 0], [0.13, 0.5], [0.122, 0.5], [0.12, 0.01], [0, 0.01]], 22), 0, 0, 0); for (const [x, z, a, t] of [[0.03, 0.02, 0.12, 0x2a3034], [-0.04, 0.03, -0.16, 0x4a2a28], [0.01, -0.05, 0.05, 0x2c3a40]] as const) { q('cloth', cylinder(0.028, 0.66, 10, 0.006, 0.012), x, 0.40, z, { rz: Math.PI + a, tint: t }); q('wood', cylinder(0.010, 0.16, 8, 0), x - a * 0.45, 0.80, z, { rz: a, tint: 0x8a6a48 }) } }
/** A bin for paper, or a tall one of steel. */
function can(k: Kit, s: number, y: number, d: number, low = false) { const q = whole(k, s, y, d); if (low) { q('dark', lathe([[0, 0], [0.12, 0], [0.155, 0.30], [0.163, 0.305], [0.15, 0.31], [0.115, 0.012], [0, 0.012]], 20), 0, 0, 0, { tint: 0x8a9494 }); for (let i = 0; i < 5; i++) q('cloth', lathe([[0, -0.045], [0.034, -0.03], [0.044, 0.004], [0.028, 0.036], [0, 0.044]], 7), k.r.range(-0.07, 0.07), 0.22 + i * 0.025, k.r.range(-0.07, 0.07), { rx: i, rz: i * 2, tint: 0xc8ccc4 }) } else { q('metal', lathe([[0, 0], [0.17, 0], [0.17, 0.72], [0.155, 0.74], [0.11, 0.74], [0.11, 0.70], [0, 0.69]], 26), 0, 0, 0); q('dark', ring(0.172, 0.01, 0.03, 26), 0, 0.03, 0) } }
/** A case that did not make it as far as the door. */
function trunk(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry); q('dark', box(0.46, 0.33, 0.13, 0.025), 0, 0.17, 0, { tint: 0x7a5a48 }); q('metal', box(0.465, 0.012, 0.135, 0.002), 0, 0.17, 0); for (const x of [-0.13, 0.13]) q('metal', box(0.035, 0.05, 0.01, 0.002), x, 0.19, 0.07); q('dark', ring(0.07, 0.016, 0.022, 14), 0, 0.345, 0, { rx: HALF }) }
/** A plate with grooves: who sat on which floor. Whatever it said has come off. */
function lines(k: Kit, s: number, y: number, d: number, ry = 0) { const q = whole(k, s, y, d, ry); q('dark', box(0.62, 0.92, 0.025, 0.006), 0, 0, 0.013, { tint: 0x7a8482 }); for (let i = 0; i < 7; i++) q('metal', box(k.r.range(0.18, 0.44), 0.022, 0.006, 0), -0.05, 0.34 - i * 0.105, 0.028) }
function sprinklers(k: Kit, s0: number, s1: number, y: number, ds: readonly number[], every: number) { for (const d of ds) for (let s = s0; s < s1; s += every) { const q = whole(k, s, y, d, 0, 0, 0, 'far'); q('metal', cylinder(0.045, 0.012, 16, 0.003), 0, 0.006, 0); q('metal', cylinder(0.012, 0.06, 8, 0), 0, -0.03, 0); q('metal', cylinder(0.024, 0.005, 12, 0), 0, -0.062, 0) } }
function grilles(k: Kit, s0: number, s1: number, y: number, ds: readonly number[], every: number) { for (const d of ds) for (let s = s0; s < s1; s += every) { const q = whole(k, s, y, d, 0, 0, 0, 'far'); q('silhouette', box(0.54, 0.006, 0.54, 0), 0, -0.004, 0); for (let i = 0; i < 4; i++) { const w = 0.56 - i * 0.14; for (const e of [-1, 1]) { q('metal', box(w, 0.012, 0.022, 0.002), 0, -0.012, e * w / 2, { rx: e * 0.5 }); q('metal', box(0.022, 0.012, w, 0.002), e * w / 2, -0.012, 0, { rz: -e * 0.5 }) } } } }
/** A white board on wheels. It was wiped, but not well. */
function board(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry); q('enamel', box(1.7, 1.05, 0.025, 0.004), 0, 1.45, 0, { tint: 0xd8dcd8 }); for (const h of [0.93, 1.98]) q('metal', box(1.76, 0.04, 0.045, 0.006), 0, h, 0); for (const x of [-0.87, 0.87]) { q('metal', box(0.04, 1.95, 0.045, 0.006), x, 1.0, 0); q('metal', box(0.05, 0.04, 0.6, 0.006), x, 0.09, 0); for (const z of [-0.26, 0.26]) q('rubber', cylinder(0.04, 0.03, 12, 0.006), x, 0.04, z, { rz: HALF }) } q('metal', box(0.8, 0.02, 0.07, 0.004), 0, 0.91, 0.05); for (let i = 0; i < 3; i++) q('accent', cylinder(0.008, 0.12, 8, 0), -0.2 + i * 0.16, 0.928, 0.05, { rz: HALF, tint: [0x4a7a9a, 0xb85a40, 0x4a4a4a][i]! }) }
/** A box for files, with a lid and a hole to hold it by. */
function archived(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry), tint = k.r.pick([0xa88a62, 0x967850, 0xb49a74]); q('wood', box(0.40, 0.25, 0.32, 0.004), 0, 0.125, 0, { tint }); q('wood', box(0.42, 0.06, 0.34, 0.006), 0, 0.232, 0, { tint }); q('silhouette', box(0.09, 0.03, 0.004, 0), 0, 0.15, 0.161); q('cloth', box(0.14, 0.07, 0.003, 0), 0, 0.075, 0.162, { tint: 0xd0ccbc }) }
/** Two steps, for whoever could not reach. */
function step(k: Kit, s: number, y: number, d: number, ry: number) { const q = whole(k, s, y, d, ry); for (const [h, z] of [[0.22, 0.16], [0.44, -0.10]] as const) q('metal', box(0.44, 0.03, 0.24, 0.008), 0, h, z); for (const x of [-0.21, 0.21]) { q('metal', box(0.025, 0.46, 0.03, 0.004), x, 0.22, 0.17, { rx: -0.36 }); q('metal', box(0.025, 0.44, 0.03, 0.004), x, 0.21, -0.18) } }
