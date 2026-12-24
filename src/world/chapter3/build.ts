import * as THREE from 'three'
import { rng, TAU } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Materials } from '../../engine/materials'
import type { Tower } from '../../fx/data'
import { bar, box, boxUv, cable, circle, cylinder, lathe, type P2, plate, ring, round, sphere, tube } from '../geometry'
import { FRONT, HALF, type Kit, kit } from '../kit'
import { whole } from '../parts'
import type { Path } from '../path'
import { detail3 } from './detail'
import { BASE, BENCH, CORE, DECK, DOCK, ISLAND, LOCK, MOUTH, REFINERY, SCREENS, SHAFT, TOPS, VALVES, VAULT, WELL } from './layout'

export const valveAt = (i: number) => VALVES.from + i * VALVES.each
export const VALVE_D = -2.45
export const screenAt = (i: number) => SCREENS.from + 1.25 + i * SCREENS.each
/** The six drawers that still answer: along, up, and how they are numbered on the wall. */
export const DRAWERS = [[304.6, 1.05], [307.0, 3.15], [309.5, 1.75], [312.1, 3.85], [314.6, 1.05], [316.9, 2.80]] as const
export const DRAWER = { w: 2.24, h: 0.62, d: -4.35 }
/** Radius of the well: at the height of the way its wall meets both arches. */
export const RADIUS = Math.hypot(CORE.d, 10)
/** Containers waiting for the crane: along, which row, and how carelessly they were put down. */
export const CRATES = [[368.9, 1, 0.02], [371.62, 1, -0.02], [374.34, 1, 0.01], [368.9, 0, 0], [371.62, 0, 0.015], [374.34, 0, -0.01]] as const
export const CRATE = { w: 2.6, h: 1.36, d: 1.7, at: -4.2 }

/** A wall across the way with an opening in it. `low` is the height of the opening, `back` how far the wall reaches into the scene. */
function arch(k: Kit, s0: number, s1: number, floor: number, low: number, back: number, o: { inner?: number; top?: number; deep?: number } = {}) {
  const { put } = k, w = s1 - s0, s = (s0 + s1) / 2, top = o.top ?? 24, inner = o.inner ?? -3, deep = o.deep ?? 0
  put('concrete', box(w, top + 0.4 + deep, inner + back, 0.05), s, floor + top / 2 - 0.2 - deep / 2, (inner - back) / 2, { tint: 0xa9afb8 })
  put('concrete', box(w, low + 1, 0.8, 0.05), s, floor + low / 2 - 0.4, 4.2, { tint: 0xa9afb8 })
  put('concrete', box(w, top - low, 4.6 - inner, 0.05), s, floor + low + (top - low) / 2, (inner + 4.6) / 2, { tint: 0xa9afb8 })
  put('concrete', box(w, top - low, 6, 0.05), s, floor + low + (top - low) / 2 + 0.6, 7.5, { layer: 'far', tint: 0x9298a2 })
  // Steel round the opening, striped where heads would touch it.
  for (const e of [s0 - 0.03, s1 + 0.03]) {
    put('dark', box(0.10, 0.30, 4.0 - inner), e, floor + low + 0.13, (inner + 4) / 2)
    for (let i = 0; i < 9; i++) put(i % 2 ? 'dark' : 'accent', box(0.05, 0.16, 0.7), e, floor + low + 0.38, inner + 0.5 + i * 0.7, { tint: i % 2 ? 0xffffff : 0xd8a070 })
    for (const d of [inner - 0.02, 3.84]) put('dark', box(0.12, low, 0.16), e, floor + low / 2, d)
  }
}
/** Where a ceiling ends towards the lens: a slab as thick as the storey above, cast in lengths, with everything bolted to it that had to go somewhere. */
function front(k: Kit, s0: number, s1: number, y: number, high: number) {
  const { put, run, r } = k, d = 4.72, long = s1 - s0, n = Math.max(1, Math.round(long / 2.7)), each = long / n
  run('concrete', bar(d - 0.42, d, 0, high, 0.03), s0, s1, { y: () => y, layer: 'far', tint: 0xa4abb6 })
  run('dark', bar(d - 0.46, d + 0.05, -0.05, 0.13, 0.02), s0, s1, { y: () => y, layer: 'far' })
  for (const h of [0.62, 1.16]) run('dark', bar(d - 0.02, d + 0.03, h, h + 0.05, 0.01), s0, s1, { y: () => y, layer: 'far', tint: 0x7d858f })
  for (let i = 0; i <= n; i++) {
    const s = Math.min(s1 - 0.09, Math.max(s0 + 0.09, s0 + i * each)); put('dark', box(0.05, high, 0.03, 0.008), s, y + high / 2, d + 0.006, { layer: 'far', tint: 0x59606a })
    if (i === n) break
    // The holes of the formwork, two by two, and a run of pipe held by clips.
    for (const x of [0.25, 0.75]) for (const h of [0.36, 1.74, 2.62]) put('dark', cylinder(0.034, 0.02, 10, 0.004), s0 + (i + x) * each, y + h, d + 0.004, { rx: HALF, layer: 'far', tint: 0x454b54 })
    for (const h of [0.84, 0.97]) put('steel', box(0.05, 0.12, 0.09, 0.01), s0 + (i + 0.5) * each, y + h, d + 0.05, { layer: 'far' })
  }
  run('steel', round(d + 0.075, 0.84, 0.042, 9), s0, s1, { round: true, y: () => y, layer: 'far', tint: 0xb9c0c8 }); run('rubber', round(d + 0.06, 0.97, 0.026, 7), s0, s1, { round: true, y: () => y, layer: 'far' })
  // Here and there a box where a cable goes in, or a grating that something breathed through.
  for (let i = 0; i < n; i++) {
    const s = s0 + (i + 0.5) * each + r.range(-0.4, 0.4)
    if (i % 3 === 1) { put('dark', box(0.92, 0.5, 0.06, 0.012), s, y + 1.62, d + 0.02, { layer: 'far', tint: 0x59606a }); for (let j = 0; j < 6; j++) put('steel', box(0.84, 0.03, 0.05, 0.006), s, y + 1.43 + j * 0.075, d + 0.045, { rx: 0.6, layer: 'far', tint: 0x9aa2ac }) }
    else { put('enamel', box(0.34, 0.44, 0.16, 0.02), s, y + 1.52, d + 0.07, { layer: 'far', tint: 0x9aa3ae }); put('dark', box(0.05, 0.10, 0.03, 0.008), s + 0.10, y + 1.5, d + 0.16, { layer: 'far' }); put('steel', cylinder(0.02, 0.52, 7, 0), s - 0.08, y + 1.13, d + 0.05, { layer: 'far' }) }
  }
}
/** A handrail; now and then a piece of it is missing. */
function rail(k: Kit, s0: number, s1: number, y: number, d: number, gaps: readonly [number, number][] = []) {
  const { put, run } = k, open = (s: number) => gaps.some(([a, b]) => s > a - 0.05 && s < b + 0.05)
  let from = s0
  for (const [a, b] of [...gaps, [s1, s1] as const]) {
    if (a - from > 0.4) { run('steel', round(d, y + 1.02, 0.030, 8), from, a, { round: true }); run('steel', round(d, y + 0.56, 0.020, 8), from, a, { round: true }) }
    from = b
  }
  for (let s = s0 + 0.1; s < s1; s += 1.45) if (!open(s)) { put('steel', cylinder(0.026, 1.02, 8), s, y + 0.51, d); put('dark', box(0.16, 0.05, 0.12, 0.008), s, y + 0.03, d) }
}
/** Bundled cables following the way at a height that keeps changing a little. */
function bundle(k: Kit, s0: number, s1: number, d: number, y: number, count: number, spread = 0.10) {
  for (let i = 0; i < count; i++) {
    const seed = k.r() * 9, rad = k.r.range(0.022, 0.05), points = Array.from({ length: Math.round((s1 - s0) / 1.6) + 1 }, (_, j, ) => { const s = Math.min(s1, s0 + j * 1.6); return k.p(s, y + Math.sin(s * 0.7 + seed) * spread * 0.6 - Math.abs(Math.sin(s * 0.98)) * 0.10 + (i % 3) * 0.05, d + Math.cos(s * 0.5 + seed) * spread) })
    k.batch.add('rubber', tube(points, rad, 6, 3), null, { s: (s0 + s1) / 2, tint: k.r.pick([0xffffff, 0x9fb4d0, 0xd0b48a]) })
  }
}

/** Everything in chapter 3 that stands still. */
export function* buildCore(materials: Materials, path: Path): Steps<THREE.Group> {
  const k = kit(materials, path, 303), { batch, r, at, p, put, run, pipe, debris, torn } = k
  const flat = (y: number) => ({ open: true, y: () => y })

  yield
  // ───────────────────────── The last of the corridor, s 240…247 ─────────────────────────
  arch(k, 240, 241.2, BASE, 3.2, 9, { top: 12 })
  run('floor', [[-3.62, 0], [FRONT, 0]], 240, SHAFT.from, flat(BASE))
  run('panel', [[-2.9, 3.4], [-2.9, -0.2]] as P2[], 241, MOUTH, { ...flat(BASE), tint: 0x93a2b4 })
  run('dark', [[4.6, 3.2], [-2.9, 3.2]], 241, MOUTH, { ...flat(BASE), tint: 0x8c98a6 })
  for (let s = 242.1; s < MOUTH - 0.4; s += 1.55) { put('dark', box(0.16, 0.16, 7.4), s, BASE + 3.12, 0.8); put('dark', box(0.18, 3.2, 0.16), s, BASE + 1.6, -2.84) }
  front(k, 241.1, MOUTH - 0.8, BASE + 3.16, 15)
  for (const [y, t] of [[2.7, 0.10], [2.42, 0.06]] as const) pipe(t > 0.08 ? 'steel' : 'dark', -2.62, BASE + y, t, 241, MOUTH + 1.6, { every: 1.9 })
  bundle(k, 239.6, MOUTH + 2, -2.62, BASE + 1.9, 7)

  yield
  // ───────────────────────── The great hall, s 247…298 ─────────────────────────
  // The wall we come out of. Behind it is only rock.
  put('concrete', box(0.9, 62, 84, 0.05), MOUTH - 0.42, -6, -3 - 42, { layer: 'far', tint: 0x9aa2ae })
  put('concrete', box(0.9, 26, 7.6, 0.05), MOUTH - 0.42, BASE + 3.2 + 13, 0.8, { tint: 0xa9afb8 })
  put('concrete', box(0.9, 26, 8, 0.05), MOUTH - 0.42, BASE + 3.8 + 13, 8.4, { layer: 'far', tint: 0x9298a2 })
  put('concrete', box(0.9, 4.2, 0.8, 0.05), MOUTH - 0.42, BASE + 1.2, 4.2, { tint: 0xa9afb8 })
  put('dark', box(0.12, 0.34, 7.0), MOUTH + 0.05, BASE + 3.36, 0.6)
  for (let i = 0; i < 9; i++) put(i % 2 ? 'dark' : 'accent', box(0.05, 0.16, 0.7), MOUTH + 0.10, BASE + 3.66, -2.5 + i * 0.7, { tint: i % 2 ? 0xffffff : 0xd8a070 })
  for (let d = -8; d > -80; d -= 7.5) put('concrete', box(0.8, 60, 1.1, 0.04), MOUTH + 0.3, -6, d, { layer: 'far', tint: 0x8a929e })
  for (const y of [-12, -1.5, 6.5]) put('dark', box(1.3, 0.35, 78), MOUTH + 0.7, y, -43, { layer: 'far' })
  run('concrete', [[-86, 40], [-86, -40]] as P2[], MOUTH, LOCK.to, { open: true, layer: 'far', tint: 0x6d7683 })
  yield
  // The edge of the way, and what holds it.
  const edge = (s0: number, s1: number, y: number, d: number) => { run('dark', bar(d - 0.22, d + 0.14, -0.62, 0.10, 0.03), s0, s1, { y: () => y }); run('concrete', bar(d - 0.05, d + 0.4, -2.4, -0.5, 0.03), s0, s1, { y: () => y, layer: 'far', tint: 0x7f8792 }) }
  edge(MOUTH, SHAFT.from - 0.4, BASE, -3.6)
  rail(k, MOUTH + 0.6, SHAFT.from - 0.6, BASE, -3.55, [[266.0, 267.2]])
  for (let s = MOUTH + 3; s < SHAFT.from; s += 5.6) { put('concrete', box(1.1, 34, 1.2, 0.05), s, BASE - 17.6, -3.2, { layer: 'far', tint: 0x7f8792 }); put('dark', box(0.4, 0.4, 5), s, BASE - 0.75, -5.2, { rx: 0.5, layer: 'far' }) }
  yield
  // Bridges between the towers, one above the other until they are lost in the blue.
  for (const [d, y, s0, s1] of [[-15.6, BASE + 1.4, 249, 297], [-26, 1.8, 249, 296.6], [-26, -11, 249, 296.6], [-38, 6.5, 249, 296]] as const) {
    run('dark', bar(d - 0.7, d + 0.7, y - 0.16, y, 0.02), s0, s1, { layer: 'far' })
    for (const e of [d - 0.66, d + 0.66]) { run('steel', round(e, y + 1.0, 0.032, 6), s0, s1, { round: true, layer: 'far' }); for (let s = s0 + 1; s < s1; s += 2.4) put('steel', box(0.05, 1.0, 0.05, 0), s, y + 0.5, e, { layer: 'far' }) }
  }
  yield
  // The roof is a long way up: girders into the depth, and what hangs from them.
  for (let s = 250; s < 298; s += 6.4) { put('dark', box(0.5, 1.3, 84), s, 18.4, -38, { layer: 'far' }); put('dark', box(0.9, 0.12, 84), s, 17.75, -38, { layer: 'far' }) }
  run('panel', [[FRONT, 19.05], [-6, 19.05], [-30, 19.05], [-58, 19.05], [-86, 19.05]], MOUTH - 0.4, LOCK.from + 0.6, { open: true, layer: 'far', tint: 0x4d5663 })
  for (const d of [-9, -22, -36, -52]) run('dark', bar(d - 0.3, d + 0.3, 16.6, 17.6, 0.03), MOUTH, LOCK.from, { layer: 'far' })
  for (let i = 0; i < 16; i++) { const s = 251 + r() * 44, d = -7 - r() * 30, s2 = s + r.range(-7, 7), d2 = d - r.range(3, 14); batch.add('rubber', cable(p(s, 17, d), p(Math.min(296, Math.max(249, s2)), r.range(4, 15), d2), r.range(1, 4), r.range(0.05, 0.11), 6, 12), null, { s, layer: 'far' }) }

  yield
  // The valves: a bank of consoles, one tube on each.
  for (let i = 0; i < VALVES.count; i++) {
    const s = valveAt(i), d = VALVE_D, y = BASE
    put('dark', box(1.62, 0.12, 1.06, 0.02), s, y + 0.06, d - 0.05); put('enamel', box(1.5, 0.52, 0.86, 0.04), s, y + 0.38, d - 0.08, { tint: 0x6a7684 })
    // The slope that carries the name.
    put('enamel', plate([[-0.40, 0], [0.42, 0], [0.42, 0.04], [0.12, 0.52], [-0.40, 0.52]], 1.5, 0.012), s, y + 0.30, d + 0.10, { ry: -HALF, tint: 0x5c6876 })
        put('steel', lathe([[0, 0], [0.50, 0], [0.50, 0.06], [0.44, 0.10], [0.42, 0.22], [0.36, 0.26], [0, 0.26]], 30), s, y + 0.74, d - 0.12)
    for (let a = 0; a < 8; a++) put('dark', cylinder(0.022, 0.05, 8), s + Math.cos((a / 8) * TAU) * 0.46, y + 0.86, d - 0.12 + Math.sin((a / 8) * TAU) * 0.46)
    // What is inside the glass: a mica disc, four rods, and the anode with its fins.
    put('enamel', cylinder(0.27, 0.02, 24, 0.004), s, y + 1.18, d - 0.12, { tint: 0xd8d2c0 }); put('enamel', cylinder(0.27, 0.02, 24, 0.004), s, y + 2.12, d - 0.12, { tint: 0xd8d2c0 })
    for (const [x, z] of [[-0.2, 0], [0.2, 0], [0, -0.2]] as const) put('steel', cylinder(0.012, 1.2, 6, 0), s + x, y + 1.6, d - 0.12 + z)
    put('dark', lathe([[0.17, -0.36], [0.19, -0.36], [0.19, 0.36], [0.17, 0.36], [0.17, -0.36]], 20, { from: 0.9 + Math.PI, to: Math.PI * 3 - 0.9 }), s, y + 1.65, d - 0.12, { tint: 0x9aa0a8, ry: 0 })
    for (const a of [2.6, 3.7, 4.71, 5.72, 6.8]) put('dark', box(0.16, 0.70, 0.012, 0), s + Math.cos(a) * 0.25, y + 1.65, d - 0.12 + Math.sin(a) * 0.12 - 0.05, { ry: -a, tint: 0x9aa0a8 })
    put('steel', lathe([[0, 0], [0.10, 0], [0.12, 0.03], [0.11, 0.13], [0.05, 0.16], [0, 0.16]], 18), s, y + 2.62, d - 0.12)
    batch.add('rubber', tube([p(s, y + 2.78, d - 0.12), p(s + 0.02, y + 3.05, d - 0.14), p(s + 0.10, y + 3.30, d - 0.4), p(s + 0.22, y + 3.62, d - 0.62)], 0.032, 7, 5), null, { s })
  }
  yield
  // The bar that feeds them.
  const v0 = valveAt(0) - 1.1, v1 = valveAt(VALVES.count - 1) + 1.1
  for (const [y, d] of [[3.66, -3.1], [3.92, -3.1]] as const) pipe('steel', d, BASE + y, 0.06, v0, v1, { every: 1.9 })
  for (const s of [v0 + 0.1, (v0 + v1) / 2, v1 - 0.1]) { put('dark', box(0.22, 5.2, 0.22), s, BASE + 2.6, -3.3); put('dark', box(0.5, 0.1, 0.5), s, BASE + 0.05, -3.3); put('dark', box(0.16, 0.5, 0.5), s, BASE + 3.8, -3.15) }
  run('dark', bar(-3.42, -3.18, 5.05, 5.3, 0.02), v0, v1, { y: () => BASE })

  yield
  // ───────────────────────── The first shaft ─────────────────────────
  torn(SHAFT.from, BASE, -3.5, 7, 1, 15)
  torn(SHAFT.to, DECK, -3.5, 7, -1, 15)
  for (const [i, t] of TOPS.entries()) {
    const s = (t.from + t.to) / 2, w = t.to - t.from
    // Two of the towers end here. Their lids were never meant to be driven on, but they hold.
    put('dark', box(w, 0.16, 3.4, 0.03), s, t.y - 0.08, 0); put('dark', box(w - 0.12, 0.10, 3.24), s, t.y - 0.22, 0, { tint: 0x8d99a6 })
    put('dark', box(w - 0.10, 34, 3.2, 0.03), s, t.y - 17.3, 0, { tint: 0x8d99a6 })
    for (const d of [-1.45, 1.45]) put('grate', box(w - 0.5, 0.02, 0.36, 0), s, t.y + 0.012, d)
    for (let j = 0; j < 9; j++) { put('steel', box(w + 0.02, 0.05, 3.26, 0.01), s, t.y - 0.9 - j * 1.5, 0) }
    for (let j = 0; j < 5; j++) batch.add('rubber', tube([p(s + (j - 2) * 0.3, t.y - 0.5, -1.66), p(s + (j - 2) * 0.34, t.y - 0.1, -2.3), p(s + (j - 2) * 0.5 + (i ? 1 : -1), t.y - 1.4 - j * 0.3, -4.4 - j * 0.4), p(s + (j - 2) + (i ? 2 : -2), t.y - 4 - j, -7.5)], 0.045, 7, 6), null, { s })
  }

  yield
  // ───────────────────────── The refinery ─────────────────────────
  const R = REFINERY
  run('floor', [[-3.62, 0], [FRONT, 0]], SHAFT.to, 281, flat(DECK)); run('floor', [[-7.4, 0], [FRONT, 0]], 281, 292.4, flat(DECK)); run('floor', [[-3.62, 0], [FRONT, 0]], 292.4, WELL.from, flat(DECK))
  edge(SHAFT.to + 0.4, 281, DECK, -3.6); edge(281, 292.4, DECK, -7.4); edge(292.4, LOCK.from, DECK, -3.6)
  rail(k, SHAFT.to + 0.5, 280.9, DECK, -3.55); rail(k, 281.1, 292.3, DECK, -7.3); rail(k, 292.6, LOCK.from - 0.2, DECK, -3.55)
  for (const s of [281, 292.4]) put('dark', box(0.3, 0.7, 4.1), s, DECK - 0.26, -5.5)
  put('dark', box(10.8, 0.16, 2.9, 0.03), R.s, DECK + 0.08, -5.1); put('enamel', box(10.4, 0.62, 2.1, 0.05), R.s, DECK + 0.45, -5.1, { tint: 0x5f6b78 })
  for (let s = R.from + 0.9; s < R.to; s += 1.3) { put('steel', box(0.9, 0.34, 0.04, 0.01), s, DECK + 0.46, -4.03); put('dark', box(0.7, 0.05, 0.06, 0.01), s, DECK + 0.46, -4.0) }
  for (const s of [283.9, 286.5, 289.1]) {
    put('steel', ring(1.42, 0.26, 0.46, 48, 0.04), s, DECK + 2.25, -5.1, { rz: HALF }); put('dark', ring(1.60, 0.14, 0.24, 48, 0.03), s, DECK + 2.25, -5.1, { rz: HALF })
    for (let a = 0; a < 12; a++) put('dark', box(0.30, 0.16, 0.10, 0.02), s, DECK + 2.25 + Math.sin((a / 12) * TAU) * 1.64, -5.1 + Math.cos((a / 12) * TAU) * 1.64, { rx: -(a / 12) * TAU })
    for (const d of [-6.1, -4.1]) put('dark', box(0.34, 1.2, 0.26, 0.03), s, DECK + 1.1, d)
    batch.add('rubber', tube([p(s + 0.1, DECK + 3.8, -5.3), p(s + 0.3, DECK + 4.5, -5.8), p(s + 0.1, DECK + 6.4, -6.2)], 0.07, 8, 6), null, { s })
  }
  yield
  // Raw data comes in from above.
  put('steel', lathe([[0.34, 0], [0.42, 0.10], [1.25, 1.35], [1.34, 1.38], [1.34, 1.62], [1.26, 1.62], [0.30, 0.10], [0.34, 0]], 36), 282.2, DECK + 3.0, -5.1); put('dark', cylinder(0.40, 0.5, 26, 0.03), 282.2, DECK + 2.85, -5.1)
  for (const [x, z] of [[-1.0, -0.9], [1.0, -0.9], [-1.0, 0.9], [1.0, 0.9]] as const) put('dark', box(0.12, 4.0, 0.12), 282.2 + x * 0.9, DECK + 2.4, -5.1 + z * 0.9)
  batch.add('dark', tube([p(282.2, 12, -8), p(282.0, 6, -6.4), p(282.2, DECK + 6.4, -5.2), p(282.2, DECK + 4.6, -5.1)], 0.42, 14, 8), null, { s: 282 })
  yield
  // Where it leaves, eight glass columns are set up in a row; here are their feet and heads.
  put('steel', box(2.5, 0.10, 0.62, 0.02), 291.0, DECK + 0.84, -4.6); put('dark', box(2.5, 0.12, 0.5, 0.02), 291.0, DECK + 3.72, -4.6); for (const s of [289.82, 292.18]) put('dark', box(0.10, 2.9, 0.4, 0.02), s, DECK + 2.3, -4.6)
  yield
  // The gantry over it, with its board.
  for (const s of [283.2, 290.0]) { put('dark', box(0.26, 6.6, 0.26), s, DECK + 3.3, -7.05); put('dark', box(0.2, 0.2, 3.9), s, DECK + 6.5, -5.2); put('steel', cylinder(0.02, 0.9, 6, 0), s + 0.6, DECK + 6.35, -3.56) }
  run('dark', bar(-3.55, -3.3, 6.35, 6.6, 0.02), 282.6, 290.6, { y: () => DECK })

  yield
  // ───────────────────────── The lock ─────────────────────────
  const L = LOCK, mid = (L.from + L.to) / 2, wide = L.to - L.from
  put('concrete', plate([[-4.7, 0], [5.4, 0], [5.4, 8], [-4.7, 8]], wide, 0.04, [circle(L.r + 0.18, 56, 0, 1.35).filter(([, y]) => y > 0).concat([[-Math.sqrt((L.r + 0.18) ** 2 - 1.35 ** 2), 0.001], [Math.sqrt((L.r + 0.18) ** 2 - 1.35 ** 2), 0.001]]).sort((a, b) => Math.atan2(a[1] - 1.35, a[0]) - Math.atan2(b[1] - 1.35, b[0]))]), mid, DECK, 0, { ry: HALF, tint: 0xa9afb8 })
  put('concrete', box(wide, 62, 80, 0.05), mid, -6, -5.4 - 40, { layer: 'far', tint: 0x8d95a2 }); put('concrete', box(wide, 30, 18, 0.05), mid, DECK + 8 + 15, 1.6, { layer: 'far', tint: 0x9298a2 })
  for (const s of [L.from - 0.04, L.to + 0.04]) { put('steel', ring(L.r + 0.10, 0.36, 0.22, 72, 0.04), s, DECK + 1.35, 0, { rz: HALF }); for (let a = 0; a < 20; a++) { const t = (a / 20) * TAU, y = 1.35 + Math.sin(t) * (L.r + 0.10); if (y > 0.1) put('dark', cylinder(0.055, 0.10, 6, 0.01), s + (s < mid ? -0.12 : 0.12), DECK + y, Math.cos(t) * (L.r + 0.10), { rz: HALF }) } }
  put('steel', ring(L.r - 0.02, 0.10, wide, 72, 0.02), mid, DECK + 1.35, 0, { rz: HALF, tint: 0x9aa6b4 })
  put('grate', box(wide + 0.5, 0.03, 3.2, 0), mid, DECK + 0.012, 0)
  for (let d = -9; d > -80; d -= 8) put('concrete', box(0.7, 60, 1.1, 0.04), L.from - 0.3, -6, d, { layer: 'far', tint: 0x7f8792 })
  yield
  // Beside it, a cabinet for the board.
  put('dark', box(4.7, 2.75, 0.34, 0.04), 294.7, DECK + 2.62, -3.36); for (const s of [292.7, 296.7]) put('dark', box(0.2, 1.4, 0.24), s, DECK + 0.7, -3.36)

  yield
  // ───────────────────────── The vault ─────────────────────────
  const V = VAULT, back = DRAWER.d - 0.42
  run('panel', [[back, 6.9], [back, -0.1]] as P2[], L.to, V.to, { ...flat(DECK), tint: 0x7c8590 })
  run('floor', [[back, 0], [-3.62, 0]], L.to, V.to, flat(DECK))
  run('dark', [[4.8, 6.8], [back, 6.8]], L.to, V.to, { ...flat(DECK), tint: 0x858f9a })
  for (let s = L.to + 0.5; s < V.to; s += 2.55) put('dark', box(0.26, 0.34, 9.6), s, DECK + 6.72, 0)
  front(k, L.to - 0.1, V.to + 0.1, DECK + 6.76, 14)
  
  yield
  // Drawers from floor to ceiling. Most have nothing to say any more.
  const mine = (s: number, y: number) => DRAWERS.some(([a, h]) => Math.abs(s - a) < DRAWER.w / 2 + 0.28 && Math.abs(y - h) < DRAWER.h / 2 + 0.16)
  const face = box(0.50, 0.30, 0.10, 0.012), grip = box(0.17, 0.030, 0.035, 0.006), card = box(0.18, 0.075, 0.012, 0)
  for (let i = 0; i < 34; i++) for (let j = 0; j < 17; j++) {
    const s = V.from + 0.25 + i * 0.524, y = 0.36 + j * 0.352
    if (s > V.to - 0.35 || mine(s, y)) continue
    const out = r.chance(0.05) ? r.range(0.08, 0.34) : 0, tint = r.pick([0x7e8894, 0x747e8a, 0x86909a, 0x8a8a84])
    put('enamel', face, s, DECK + y, DRAWER.d - 0.05 + out, { tint }); if (out) put('dark', box(0.46, 0.24, out, 0), s, DECK + y - 0.02, DRAWER.d - 0.08 + out / 2)
    put('steel', grip, s, DECK + y - 0.06, DRAWER.d + 0.03 + out); if (r.chance(0.8)) put('enamel', card, s, DECK + y + 0.05, DRAWER.d + 0.005 + out, { tint: 0xc9bf9e })
  }
  for (let i = 0; i <= 7; i++) put('dark', box(0.07, 6.3, 0.26, 0.01), V.from + 0.0 + i * 2.62 - 0.01, DECK + 3.2, DRAWER.d - 0.10)
  for (const [s, y] of DRAWERS) { for (const e of [-1, 1]) put('steel', box(DRAWER.w + 0.24, 0.05, 0.12, 0.01), s, DECK + y + e * (DRAWER.h / 2 + 0.07), DRAWER.d + 0.02); for (const e of [-1, 1]) put('steel', box(0.05, DRAWER.h + 0.18, 0.12, 0.01), s + e * (DRAWER.w / 2 + 0.09), DECK + y, DRAWER.d + 0.02); put('dark', box(DRAWER.w + 0.1, DRAWER.h + 0.06, 0.06, 0), s, DECK + y, DRAWER.d - 0.22) }
  yield
  // The rails the arm runs on.
  for (const y of [0.10, 6.30]) { run('steel', bar(-3.36, -3.20, y - 0.06, y + 0.06, 0.01), V.from - 0.6, V.to - 0.2, { y: () => DECK }); for (let s = V.from; s < V.to - 0.4; s += 2.1) put('dark', box(0.2, 0.16, 0.5), s, DECK + y - 0.04, -3.5) }
  put('dark', box(0.3, 0.5, 0.5, 0.03), V.to - 0.5, DECK + 0.25, -3.28)

  yield
  // ───────────────────────── The well ─────────────────────────
  arch(k, V.to, 321, DECK, 3.6, 10, { inner: -3.2, top: 60, deep: 40 }); arch(k, 341, 342.4, DECK, 3.6, 10, { inner: -3.2, top: 60, deep: 40 })
  torn(WELL.from, DECK, -3.2, 5, 1, 17); torn(WELL.to, DECK, -3.2, 5, -1, 17)
  run('floor', [[-3.62, 0], [FRONT, 0]], WELL.to, DOCK.to, flat(DECK))
  rail(k, 321.2, WELL.from - 0.35, DECK, -3.1); rail(k, WELL.to + 0.35, 340.9, DECK, -3.1)
  const ringAt = (y: number, rad: number, thick: number, high: number, sides: number, from: number, to: number, m: 'dark' | 'steel' | 'concrete') => {
    // Only the part of the circle that lies behind the way.
    const i = rad - thick / 2, o = rad + thick / 2
    batch.add(m, lathe([[i, -high / 2], [o, -high / 2], [o, high / 2], [i, high / 2], [i, -high / 2]], sides, { from, to }), at(CORE.s, y, CORE.d), { s: CORE.s, layer: 'far' })
  }
  yield
  // Angles are measured from "along the path"; the side walls hide where the arc ends.
  const a0 = Math.PI - 0.42, a1 = TAU + 0.42
  for (let i = -8; i < 8; i++) { const y = DECK - 1.2 + i * 5.4; ringAt(y, RADIUS - 0.7, 1.9, 0.34, 96, a0, a1, 'dark'); for (const h of [0.55, 1.05]) ringAt(y + h, RADIUS - 1.6, 0.05, 0.05, 80, a0, a1, 'steel'); for (let a = a0 + 0.1; a < a1; a += 0.16) { const q = CORE.s + Math.cos(a) * (RADIUS - 1.6), z = CORE.d + Math.sin(a) * (RADIUS - 1.6); put('steel', box(0.05, 1.1, 0.05, 0), q, y + 0.6, z, { layer: 'far' }) } }
  batch.add('concrete', lathe([[RADIUS + 1.6, -48], [RADIUS + 1.6, 44]].reverse() as P2[], 72, { from: a0, to: a1 }), at(CORE.s, 0, CORE.d), { s: CORE.s, layer: 'far', tint: 0x565f6c })
  yield
  // The island: a round platform on one column, and the stumps of its bridges.
  const isle = (ISLAND.to - ISLAND.from) / 2
  put('floor', lathe([[0, -0.12], [isle - 0.03, -0.12], [isle, -0.09], [isle, -0.03], [isle - 0.03, 0], [0, 0]], 72), CORE.s, ISLAND.y, 0)
  put('dark', lathe([[0, -0.85], [isle - 0.9, -0.85], [isle - 0.10, -0.42], [isle - 0.02, -0.40], [isle - 0.02, -0.12], [0, -0.12]], 72), CORE.s, ISLAND.y, 0)
  put('accent', ring(isle - 0.16, 0.10, 0.014, 72, 0), CORE.s, ISLAND.y + 0.006, 0, { tint: 0xc89060 })
  put('concrete', lathe([[1.45, -44], [1.45, -2.4], [2.3, -0.85]], 40), CORE.s, ISLAND.y, 0, { tint: 0x99a2ae }); for (let i = 0; i < 8; i++) put('dark', lathe([[1.46, -0.12], [1.6, -0.12], [1.6, 0.12], [1.46, 0.12]], 36), CORE.s, ISLAND.y - 4 - i * 3.4, 0)
  yield
  // A low rail round the back of it, open where the bridges were.
  for (let a = 3.62; a < 5.82; a += 0.185) put('steel', cylinder(0.024, 0.95, 8), CORE.s + Math.cos(a) * (isle - 0.35), ISLAND.y + 0.48, Math.sin(a) * (isle - 0.35))
  for (const h of [0.93, 0.5]) batch.add('steel', new THREE.TorusGeometry(isle - 0.35, 0.026, 7, 60, 2.2).rotateX(HALF).rotateY(-3.62).toNonIndexed(), at(CORE.s, ISLAND.y + h, 0), { s: CORE.s })
  yield
  // The console that belongs to the core.
  put('dark', cylinder(0.34, 0.10, 28, 0.02), CORE.s, ISLAND.y + 0.05, -2.15); put('enamel', lathe([[0, 0], [0.26, 0], [0.20, 0.12], [0.14, 0.7], [0.18, 0.86], [0, 0.86]], 24), CORE.s, ISLAND.y + 0.08, -2.15, { tint: 0x7c8896 })
  put('enamel', box(0.92, 0.10, 0.62, 0.03), CORE.s, ISLAND.y + 1.02, -2.12, { rx: 0.42, tint: 0x7c8896 }); put('steel', ring(0.17, 0.05, 0.05, 30), CORE.s, ISLAND.y + 1.09, -2.10, { rx: 0.42 })
  yield
  // What the core hangs from.
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, c = Math.cos(a), z = Math.sin(a); batch.add('dark', tube([p(CORE.s + c * 1.0, CORE.y + 2.6, CORE.d + z * 1.0), p(CORE.s + c * 1.5, CORE.y + 8, CORE.d + z * 1.5), p(CORE.s + c * 2.8, CORE.y + 22, CORE.d + z * 2.8), p(CORE.s + c * 5, CORE.y + 44, CORE.d + z * 5)], 0.24, 9, 7), null, { s: CORE.s, layer: 'far' }) }
  put('steel', lathe([[0, 0], [1.5, 0], [1.6, 0.2], [1.2, 0.9], [0.6, 1.4], [0, 1.4]], 36), CORE.s, CORE.y + 1.9, CORE.d, { layer: 'far' }); put('steel', lathe([[0, 0], [0.6, 0], [1.2, 0.5], [1.6, 1.2], [1.5, 1.4], [0, 1.4]], 36), CORE.s, CORE.y - 3.3, CORE.d, { layer: 'far' })
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, q = 0.5 + r() * 0.5; batch.add('rubber', tube([p(CORE.s + Math.cos(a) * q, CORE.y - 3.2, CORE.d + Math.sin(a) * q), p(CORE.s + Math.cos(a) * q * 1.4, CORE.y - 9, CORE.d + Math.sin(a) * q * 1.4), p(CORE.s + Math.cos(a) * q * 3, CORE.y - 22, CORE.d + Math.sin(a) * q * 3), p(CORE.s + Math.cos(a) * q * 8, CORE.y - 40, CORE.d + Math.sin(a) * q * 8)], 0.10 + r() * 0.08, 7, 6), null, { s: CORE.s, layer: 'far' }) }

  yield
  // ───────────────────────── Where people worked, s 342…366 ─────────────────────────
  const W = -4.75
  run('panel', [[W, 5], [W, -0.1]] as P2[], 342.2, 366.2, { ...flat(DECK), tint: 0x8a8f94 }); run('floor', [[W, 0], [-3.62, 0]], 342.2, 366.2, flat(DECK))
  run('dark', [[4.8, 4.9], [W, 4.9]], 342.2, 366.2, { ...flat(DECK), tint: 0x8f959c }); front(k, 342.3, 366.1, DECK + 4.86, 14); for (let s = 343.4; s < 366; s += 2.75) put('dark', box(0.22, 0.26, 9.6), s, DECK + 4.82, 0)
  put('concrete', box(24.4, 0.6, 5.4, 0.04), 354.3, DECK + 5.6, 7.4, { layer: 'far', tint: 0x9298a2 })
  for (let i = 0; i < SCREENS.count; i++) {
    const s = screenAt(i)
    put('dark', box(2.52, 3.62, 0.36, 0.04), s, DECK + 2.42, W + 0.32); put('steel', box(2.60, 0.07, 0.42, 0.015), s, DECK + 4.24, W + 0.34); put('steel', box(2.60, 0.07, 0.42, 0.015), s, DECK + 0.62, W + 0.34)
    for (const x of [-1.22, 1.22]) for (const y of [0.95, 3.95]) put('steel', cylinder(0.03, 0.03, 8, 0.004), s + x, DECK + y, W + 0.52, { rx: HALF })
  }
  put('dark', box(11, 0.10, 0.62, 0.02), 349.55, DECK + 0.52, W + 0.62); put('enamel', box(10.8, 0.44, 0.5, 0.03), 349.55, DECK + 0.24, W + 0.58, { tint: 0x666f78 })
  for (let s = 344.8; s < 354.6; s += 0.36) if (r.chance(0.8)) put(r.chance(0.2) ? 'accent' : 'steel', cylinder(0.030, 0.05, 10, 0.006), s, DECK + 0.59, W + 0.62 + r.range(-0.12, 0.16))
  yield
  // Shelves full of binders.
  for (let j = 0; j < 5; j++) put('dark', box(1.5, 0.05, 0.42, 0.008), 356.3, DECK + 0.35 + j * 0.58, W + 0.30); for (const x of [-0.75, 0.75]) put('dark', box(0.05, 3.0, 0.42, 0.008), 356.3 + x, DECK + 1.5, W + 0.30)
  for (let j = 0; j < 5; j++) for (let x = -0.68; x < 0.66;) { const w = r.range(0.05, 0.10), h = r.range(0.34, 0.44); if (r.chance(0.86)) put('enamel', box(w * 0.92, h, 0.28, 0.008), 356.3 + x + w / 2, DECK + 0.38 + j * 0.58 + h / 2, W + 0.32, { tint: r.pick([0x7a4034, 0x3f5560, 0x9c8f70, 0x55604a, 0x8f8b82]), rz: r.chance(0.12) ? 0.14 : 0 }); x += w }
  yield
  // The bench, exactly as it was left.
  const b0 = BENCH, top = DECK + 0.86, D = -3.75
  put('wood', box(5.0, 0.07, 1.0, 0.012), b0, top - 0.035, D, { tint: 0xc09a70 }); for (const x of [-2.3, 0, 2.3]) for (const z of [-0.4, 0.4]) put('dark', box(0.07, 0.80, 0.07, 0.01), b0 + x, DECK + 0.40, D + z); put('dark', box(4.7, 0.05, 0.05, 0), b0, DECK + 0.22, D - 0.4)
  put('wood', box(5.36, 3.0, 0.06, 0.01), b0, DECK + 2.95, W + 0.05, { tint: 0x8c7252 })
  for (const [x, z] of [[-1.62, 0.10], [-1.48, 0.24], [1.15, 0.22]] as const) { put('enamel', lathe([[0, 0], [0.042, 0], [0.046, 0.01], [0.046, 0.10], [0.040, 0.10], [0.038, 0.014], [0, 0.014]], 18), b0 + x, top, D + z, { tint: r.pick([0xb35a38, 0x5a7a86, 0xd8d0ba]) }); put('enamel', new THREE.TorusGeometry(0.028, 0.007, 6, 14).toNonIndexed(), b0 + x + 0.056, top + 0.055, D + z, { tint: 0xd8d0ba }) }
  yield
  // A prototype: a board, too many wires, a small motor. And the real thing it was tried on.
  put('moss', box(0.52, 0.02, 0.34, 0), b0 - 0.55, top + 0.03, D + 0.12, { tint: 0x406a50 }); for (let i = 0; i < 15; i++) put(i % 3 ? 'dark' : 'steel', box(r.range(0.03, 0.09), r.range(0.02, 0.05), r.range(0.02, 0.06), 0.003), b0 - 0.55 + r.range(-0.22, 0.22), top + 0.055, D + 0.12 + r.range(-0.13, 0.13))
  for (let i = 0; i < 9; i++) { const x = b0 - 0.55 + r.range(-0.2, 0.2), z = D + 0.12 + r.range(-0.1, 0.1), e = i < 5 ? b0 + 0.16 + r() * 0.08 : b0 - 1.12 - r() * 0.05; batch.add('enamel', tube([p(x, top + 0.06, z), p((x + e) / 2, top + 0.16 + r() * 0.14, z + r.range(-0.1, 0.1)), p(e, top + 0.05, D + 0.02 + i * 0.02)], 0.006, 5, 6), null, { s: b0, tint: r.pick([0xb04a30, 0xd0a040, 0x4a7aa8, 0xd8d8d0]) }) }
  put('steel', cylinder(0.07, 0.14, 18, 0.01), b0 - 1.18, top + 0.075, D + 0.06, { rz: HALF }); put('dark', box(0.2, 0.05, 0.16, 0.01), b0 - 1.18, top + 0.02, D + 0.06)
  put('dark', box(0.78, 0.50, 0.40, 0.04), b0 + 0.62, top + 0.28, D - 0.08, { ry: -0.12 }); put('dark', box(0.30, 0.03, 0.26, 0.01), b0 + 0.62, top + 0.015, D - 0.06); put('dark', box(0.20, 0.035, 0.14, 0.01), b0 + 1.32, top + 0.018, D + 0.06)
  for (let i = 0; i < 7; i++) put('enamel', box(0.21, 0.004, 0.30, 0), b0 + r.range(1.5, 2.3), top + 0.004 + i * 0.004, D + r.range(-0.12, 0.2), { ry: r.range(-0.5, 0.5), tint: 0xe4dcc4 }); put('accent', cylinder(0.006, 0.16, 6, 0), b0 + 1.9, top + 0.04, D + 0.2, { rz: HALF, ry: 0.6 })
  yield
  // Two chairs, still turned towards each other.
  for (const [x, turn] of [[-0.95, 0.5], [0.62, -0.6]] as const) { const o = at(b0 + x, DECK, D + 1.02, turn), add = (m: 'enamel' | 'steel' | 'dark', g: THREE.BufferGeometry, x1: number, y1: number, z1: number, rx = 0) => batch.add(m, g, o.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x1, y1, z1)), { s: b0, tint: m === 'enamel' ? 0xa06a44 : 0xffffff }); add('enamel', box(0.44, 0.05, 0.42, 0.02), 0, 0.50, 0); add('enamel', box(0.42, 0.30, 0.04, 0.015), 0, 0.92, 0.23, 0.14); add('steel', cylinder(0.022, 0.30, 10), 0, 0.33, 0); add('steel', box(0.04, 0.46, 0.02, 0), 0, 0.68, 0.23, 0.08); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; batch.add('dark', box(0.27, 0.03, 0.04, 0.006), o.clone().multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().setPosition(0.13, 0.08, 0)), { s: b0 }); add('rubber' as 'dark', sphere(0.032, 8, 6), Math.cos(a) * 0.25, 0.035, -Math.sin(a) * 0.25) } }

  yield
  // ───────────────────────── The dock and its lift ─────────────────────────
  const Q = DOCK, C = CRATE, y0 = DECK
  const lift = Q.lift, half = 2.9, ROOF = 16
  arch(k, 366, 367.2, y0, 3.6, 16, { inner: -3.2, top: ROOF })
  run('floor', [[-9.4, 0], [-3.62, 0]], 367, Q.to, flat(y0)); run('panel', [[-9.4, ROOF], [-9.4, -0.2]] as P2[], 367, Q.to, { ...flat(y0), tint: 0x77828e, layer: 'far' })
  // It ends in solid ground: whoever drives up to the wall sees the rock and concrete it was cut into, not where the world stops.
  // All of it stands square to the wall, although the street above has long begun to turn.
  { const q = whole(k, Q.to, y0, 0), rock = 24, cut = 5; q('concrete', box(rock, ROOF + 0.4, 16, 0.05), rock / 2 - 0.1, ROOF / 2 - 0.2, cut - 8, { tint: 0x9aa2ae }); q('floor', boxUv(new THREE.PlaneGeometry(rock + 0.1, FRONT - cut + 0.4, 12, 6).rotateX(-HALF).toNonIndexed()), rock / 2 - 0.05, -0.002, (FRONT + cut) / 2 - 0.2)
    for (let x = 2.6; x < rock; x += 3.4) q('concrete', box(0.55, ROOF, 0.36, 0.03), x, ROOF / 2, cut + 0.10, { tint: 0x8d95a2 }); for (const y of [0.35, 4.9, 10.1]) q('concrete', box(rock - 0.4, 0.5, 0.24, 0.03), rock / 2, y, cut + 0.06, { tint: 0x848c99 })
    for (const [y, w] of [[3.55, 0.13], [3.95, 0.08], [4.2, 0.05]] as const) q('dark', cylinder(w, rock - 0.4, 12, 0), rock / 2, y, cut + 0.42, { rz: HALF }) }
  yield
  // The street above rests on this ceiling; only the lift goes through it. From above, on the way up, one still sees into the hall.
  for (const [a, b, d0, d1] of [[366, lift - 1.55, -9.5, FRONT], [lift + 4.35, Q.to + 1, -9.5, FRONT], [lift - 1.6, lift + 4.4, -9.5, -4.1], [lift - 1.6, lift + 4.4, 3.7, FRONT]] as const) { put('silhouette', new THREE.PlaneGeometry(b - a, d1 - d0).rotateX(HALF), (a + b) / 2, y0 + ROOF, (d0 + d1) / 2, { layer: 'far' }) }
  for (let y = 5; y < ROOF - 2; y += 5.2) { run('dark', bar(-9.35, -8.7, y, y + 0.35, 0.03), 367, Q.to, { y: () => y0, layer: 'far' }); run('concrete', bar(-9.36, -9.0, y + 2.4, y + 2.9, 0.03), 367, Q.to, { y: () => y0, layer: 'far', tint: 0x8d95a2 }) }
  const crate = (s: number, y: number, d: number, tint: number, ry = 0) => {
    const o = at(s, y0 + y + C.h / 2, d, ry), add = (m: 'enamel' | 'dark' | 'steel', g: THREE.BufferGeometry, x: number, h: number, z: number) => batch.add(m, g, o.clone().multiply(new THREE.Matrix4().setPosition(x, h, z)), { s, tint: m === 'enamel' ? tint : 0xffffff })
    add('enamel', box(C.w - 0.10, C.h - 0.10, C.d - 0.10, 0.02), 0, 0, 0)
    for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 2.4) add('enamel', box(0.13, C.h - 0.22, 0.05, 0.015), -C.w / 2 + 0.26 + i * 0.26, 0, C.d / 2 - 0.045)
    for (const x of [-1, 1]) for (const z of [-1, 1]) add('dark', box(0.12, C.h, 0.12, 0.015), x * (C.w / 2 - 0.06), 0, z * (C.d / 2 - 0.06))
    for (const h of [-1, 1]) for (const z of [-1, 1]) add('dark', box(C.w, 0.11, 0.11, 0.015), 0, h * (C.h / 2 - 0.055), z * (C.d / 2 - 0.055))
  }
  const paint = [0x4c6a86, 0xa87a3c, 0x6d7780, 0x3f5f7a, 0x9a6a38, 0x6f7f8c]
  CRATES.forEach(([s, level, turn], i) => crate(s, level * C.h + 0.02, C.at, paint[i]!, turn))
  for (const [s, y, d, t] of [[369.6, 0, -7.4, 0x55606a], [372.6, 0, -7.6, 0x6a5c46], [370.4, 1, -7.5, 0x4a5a68], [385.6, 0, -4.4, 0x6d7780], [388.0, 0, -4.7, 0x9a6a38], [386.6, 1, -4.5, 0x4c6a86], [386.6, 0, -7.5, 0x55606a]] as const) crate(s, y * C.h + 0.02, d, t)
  yield
  // The lift: a platform between four rails that go up and up.
  put('silhouette', box(half * 2, 0.03, 6.2, 0), lift + 1.4, y0 - 0.005, 0)
  for (const s of [lift + 1.4 - half - 0.2, lift + 1.4 + half + 0.2]) for (const d of [-3.35, 3.35]) { put('dark', box(0.30, ROOF, 0.30, 0.03), s, y0 + ROOF / 2, d); put('steel', box(0.08, ROOF, 0.06, 0), s + (s < lift ? 0.19 : -0.19), y0 + ROOF / 2, d) }
  for (let y = 5.6; y < ROOF; y += 5.2) { for (const d of [-3.35, 3.35]) put('dark', box(half * 2 + 0.4, 0.18, 0.18), lift + 1.4, y0 + y, d); for (const s of [lift + 1.4 - half - 0.2, lift + 1.4 + half + 0.2]) if (s > lift || y > 14) put('dark', box(0.18, 0.18, 6.7), s, y0 + y, 0) }
  yield
  // The crane's track.
  for (const d of [-5.6, -3.0]) run('steel', bar(d - 0.09, d + 0.09, 6.9, 7.25, 0.02), 367.3, Q.to, { y: () => y0 })
  for (let s = 368.6; s < Q.to; s += 4.4) put('dark', box(0.26, 0.4, 6.6), s, y0 + 7.45, -6.2)

  yield
  // ───────────────────────── Close to the lens ─────────────────────────
  for (const [s, d, w, y] of [[249.6, 7.4, 0.5, BASE], [263.6, 8.2, 0.36, BASE], [283.2, 7.6, 0.4, DECK], [357.0, 6.6, 0.32, DECK], [369.0, 7.4, 0.4, DECK]] as const) { put('silhouette', box(w, 12, w, 0.03), s, y + 5, d, { layer: 'near' }) }
  for (const [s0, s1, y, d] of [[344, 354, 3.4, 6.8]] as const) { const y1 = (s0 < 270 ? BASE : DECK) + y; batch.add('silhouette', cable(p(s0, y1 + 1.4, d), p(s1, y1 + 1.0, d), 1.0, 0.045, 7, 16), null, { s: (s0 + s1) / 2, layer: 'near' }) }
  yield
  // Dust and crumbs where nobody sweeps.
  debris(MOUTH + 1, SHAFT.from - 0.6, BASE, -3.2, 5, 46, 0.09); debris(SHAFT.to + 0.6, LOCK.from - 1, DECK, -3.3, 5, 40, 0.08); debris(L.to + 1, V.to, DECK, -3, 5, 26, 0.07); debris(343, 365, DECK, -3.2, 5, 24, 0.06); debris(368, 388, DECK, -3.6, 5, 40, 0.08)
  yield
  yield* detail3(k)
  return yield* batch.pieces()
}

/** Where the machines themselves stand: behind the way in the great hall, and all round the well. */
export function towers(path: Path): { hall: Tower[]; well: Tower[] } {
  const r = rng(808), hall: Tower[] = [], well: Tower[] = []
  for (const [d, low, high] of [[-10.6, -9, -1.5], [-20.5, -5, 8], [-32, -2, 13], [-46, 3, 16.5], [-63, 8, 16.5]] as const) {
    for (let s = 252.6 + r() * 2; s < 295.2;) {
      const w = r.range(3.0, 4.4), top = r.range(low, high), deep = r.range(4.6, 6.4), bottom = -38
      hall.push({ m: path.frame(s, (top + bottom) / 2, d - r() * 1.5), w, h: top - bottom, d: deep })
      s += (w + r.range(2.6, 4.4)) / (s > 272 ? 1 - d / 120 : 1)
    }
  }
  for (const t of TOPS) hall.push({ m: path.frame((t.from + t.to) / 2, t.y - 17.4, 0), w: t.to - t.from - 0.06, h: 33.4, d: 3.24 })
  // Only what lies behind the rooms next door: any further round, and it would stand in them.
  const n = 23, from = Math.PI - 0.40, to = TAU + 0.40
  for (let i = 0; i < n; i++) { const a = from + ((i + 0.5) / n) * (to - from), q = RADIUS + 0.3; for (let j = -8; j < 8; j++) { if (r.chance(0.07)) continue; well.push({ m: path.frame(CORE.s + Math.cos(a) * q, DECK - 1.2 + (j + 0.5) * 5.4 + 0.1, CORE.d + Math.sin(a) * q, -a - HALF + Math.PI), w: 3.1, h: 4.9, d: 1.6 }) } }
  return { hall, well }
}
