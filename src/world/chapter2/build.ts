import * as THREE from 'three'
import { clamp, lerp, smooth } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { MaterialName, Materials } from '../../engine/materials'
import { type Card, cards } from '../flora'
import { bar, box, cable, circle, cylinder, lathe, limb, type P2, plate, ring, round, rubble, spire, tube } from '../geometry'
import { FRONT, HALF, type Kit, kit, type Layer } from '../kit'
import type { Path } from '../path'
import { detail2 } from './detail'
import { ground, HOLE, plain, turf } from './land'
import { BOARD, DESK, GATE, HALL, PORCH, WATER } from './layout'

/** The clock tower behind the court. */
export const TOWER = { s: 131.6, d: -21.5, half: 2.5, clock: 12.6, radius: 1.75 }
export const SCREEN = { s: HALL.screen, y: 4.35, d: -16.2, w: 11.4, h: 6.42 }
/** Where the projector hangs, from which its light spreads. */
export const PROJECTOR = { s: HALL.screen, y: 6.95, d: 3.2 }
export const LAMPS = [118.4, 125.2, 134.2, 144.6] as const
export const POLES = [190.2, 196.4, 203, 209.8, 215.2] as const
/** Where the paving runs all the way towards us: before the notice board, and at the festival. */
export const PLAZA = [122.6, 134.4] as const, SQUARE = [198.4, 215.5] as const
/** Height of the ground beside the path, wherever it slopes. */
const slope = (a: number, b: number, from: number, to: number) => (s: number) => lerp(from, to, clamp((s - a) / (b - a)))

/** One bay of wall with an arched window in it. */
const bay = (w: number, h: number, win: { w: number; h: number; y: number }, deep = 0.5) => {
  const a = win.w / 2, top = win.y + win.h - a, arch: P2[] = [[-a, win.y], [a, win.y]]
  for (let i = 0; i <= 10; i++) arch.push([Math.cos((i / 10) * Math.PI) * a, top + Math.sin((i / 10) * Math.PI) * a])
  return plate([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], deep, 0.02, [arch])
}
interface Facade { s: number; bays: number; w: number; y: number; storeys: number; h: number; d: number; layer?: Layer; tint?: number; win?: number; skip?: (bay: number, storey: number) => boolean }
/** Storeys of arched windows, with everything that hangs on such a wall. */
function facade(k: Kit, f: Facade) {
  const { put, r } = k, win = { w: f.win ?? 1.45, h: f.h * 0.62, y: f.h * 0.19 }, g = bay(f.w, f.h, win), o = { ...(f.layer ? { layer: f.layer } : {}), tint: f.tint ?? 0xffffff }, end = f.s + f.bays * f.w
  const soft = (hex: number) => new THREE.Color(hex).multiply(new THREE.Color(o.tint))
  for (let j = 0; j < f.storeys; j++) for (let i = 0; i < f.bays; i++) {
    if (f.skip?.(i, j)) continue
    const s = f.s + (i + 0.5) * f.w, y = f.y + j * f.h
    put('brick', g, s, y, f.d, o)
    put('concrete', box(win.w + 0.34, 0.13, 0.32, 0.02), s, y + win.y - 0.05, f.d + 0.30, { ...o, tint: soft(0xc9c2ae) })
    if (r.chance(0.86)) put('wood', box(0.07, win.h - 0.1, 0.07), s, y + win.y + win.h / 2, f.d - 0.1, { ...o, tint: soft(0x8b8574) })
    for (const t of [0.3, 0.62]) if (r.chance(0.8)) put('wood', box(win.w, 0.055, 0.06), s, y + win.y + win.h * t, f.d - 0.1, { ...o, tint: soft(0x8b8574) })
    put('concrete', plate([[-0.13, 0], [0.13, 0], [0.18, 0.42], [-0.18, 0.42]], 0.16, 0.015), s, y + win.y + win.h - 0.1, f.d + 0.28, { ...o, tint: soft(0xc9c2ae) })
  }
  for (let i = 0; i <= f.bays; i++) {
    const high = Array.from({ length: f.storeys }, (_, j) => j).filter((j) => !(f.skip?.(Math.min(i, f.bays - 1), j) && f.skip?.(Math.max(0, i - 1), j))).length
    if (high) put('brick', box(0.46, f.h * high, 0.26, 0.02), f.s + i * f.w, f.y + (f.h * high) / 2, f.d + 0.32, { ...o, tint: soft(0xdad4c4) })
  }
  for (let j = 1; j <= f.storeys; j++) {
    // Cornices stop where the wall has come down.
    let from = -1
    for (let i = 0; i <= f.bays; i++) { const here = i < f.bays && !f.skip?.(i, j - 1); if (here && from < 0) from = i; if (!here && from >= 0) { k.run('concrete', bar(f.d - 0.3, f.d + 0.62, f.y + j * f.h - 0.22, f.y + j * f.h + 0.10, 0.05), f.s + from * f.w - 0.2, f.s + i * f.w + 0.2, { ...o, tint: soft(0xb9b2a0) }); from = -1 } }
  }
  k.run('silhouette', [[f.d - 0.42, f.y], [f.d - 0.42, f.y + f.storeys * f.h]].reverse() as P2[], f.s, end, { open: true, layer: 'far' })
}
/** Ivy on a wall: single shoots that climb and wander, thick at the foot. `face` is the way the wall faces; `hang` lets it fall instead. */
function ivy(k: Kit, list: { s0: number; s1: number; d0: number; d1: number; y: number; high: number; count: number; face: THREE.Vector3; hang?: boolean; tint?: number }[]) {
  for (const v of list) {
    const r = k.r, own: Card[] = [], from = k.p(v.s0, 0, v.d0), along = k.p(v.s1, 0, v.d1).sub(from), wide = along.length(), out = v.face.clone().add(new THREE.Vector3(0, 0.55, 0)).normalize(), total = v.count * 2.6
    along.normalize()
    while (own.length < total) {
      const start = r(), long = v.high * (r.chance(0.5) ? r.range(0.12, 0.35) : r.range(0.35, 1)) * (0.55 + 0.45 * Math.sin(start * 11 + v.s0) ** 2), lean = r.range(-0.35, 0.35), dark = r.range(0.75, 1.1)
      for (let t = 0, x = start * wide; t < long; t += 0.115) {
        x += lean * 0.115 + r.range(-0.07, 0.07)
        const up = v.y + (v.hang ? -t : t), thin = 1 - (t / long) * 0.55, at = from.clone().addScaledVector(along, clamp(x + r.range(-0.17, 0.17) * thin, 0, wide)).setY(up + r.range(-0.08, 0.08)).addScaledVector(v.face, r.range(0.03, 0.16) * thin + 0.02)
        own.push({ p: at, out, face: v.face, size: r.range(0.26, 0.46) * thin, shade: r.range(0.40, 0.95) * dark, sway: 0.08 + (v.hang ? (t / v.high) * 0.6 : 0), warm: r.chance(0.12) ? r() * 0.8 : 0 })
      }
    }
    k.batch.add('foliage', cards(own, r), null, { s: (v.s0 + v.s1) / 2, tint: v.tint ?? 0xffffff })
  }
}
/** A long hanging garland of leaves. */
const garland = (k: Kit, s: number, y: number, d: number, length: number) => {
  const list: Card[] = []
  for (let t = 0; t < length; t += 0.13) list.push({ p: k.p(s + Math.sin(t * 2.3 + s) * 0.10, y - t, d + Math.cos(t * 1.9 + s) * 0.08), out: new THREE.Vector3(0, 0.6, 0.8), size: k.r.range(0.24, 0.42) * (1.1 - 0.5 * (t / length)), shade: k.r.range(0.45, 0.95), sway: 0.1 + (t / length) * 0.9 })
  k.batch.add('foliage', cards(list, k.r), null, { s })
}

/** Everything in Chapter 2 that never moves, merged into a few meshes. */
export function* buildCampus(materials: Materials, path: Path): Steps<THREE.Group> {
  const k = kit(materials, path, 1959), { batch, r, p, put, run, pipe, debris, torn } = k
  const wayOf = (s: number, x: number, z: number) => { const a = path.angle(s); return new THREE.Vector3(Math.cos(a) * x + Math.sin(a) * z, 0, -Math.sin(a) * x + Math.cos(a) * z) }
  const near = (m: MaterialName, g: THREE.BufferGeometry, s: number, y: number, d: number, o: { ry?: number; rx?: number; rz?: number } = {}) => put(m, g, s, y, d, { ...o, layer: 'near' })

  yield
  // ───────────────────────── The terrace, s 99…108: outside, for the first time ─────────────────────────
  run('paving', [[-3.4, PORCH], [FRONT, PORCH]], 99.2, 108, { open: true })
  run('concrete', bar(-3.75, -3.35, -2, PORCH + 0.02), 99.2, 108.2, { tint: 0xb7b19f })
  put('concrete', box(0.4, 6, FRONT - 1.2, 0.02), 108.0 - 0.2, PORCH - 3.02, (FRONT - 1.2) / 2, { tint: 0xb7b19f })
  yield
  // What the laboratory looks like from outside.
  put('concrete', box(0.7, 15.5, 9.2), 99.05, 11.3 + 7.7, -0.3, { layer: 'far', tint: 0xa8a89e })
  for (let y = 13; y < 26; y += 3.6) put('dark', box(0.78, 0.9, 5.4), 99.05, y, -0.6, { layer: 'far' })
  const baluster = lathe([[0.085, 0], [0.085, 0.07], [0.045, 0.12], [0.075, 0.24], [0.085, 0.32], [0.05, 0.50], [0.04, 0.58], [0.075, 0.64], [0.075, 0.70]], 10, { soft: true })
  for (let s = 100.4; s < 107.6; s += 0.38) { if (s > 103.7 && s < 104.9) continue; put('concrete', baluster, s, PORCH + 0.02, -3.05, { tint: 0xd8d0bc, rz: r.range(-0.02, 0.02) }) }
  for (const [a, b] of [[100.1, 103.8], [104.8, 107.8]] as const) run('concrete', bar(-3.22, -2.88, PORCH + 0.72, PORCH + 0.86, 0.03), a, b, { tint: 0xd8d0bc })
  put('concrete', box(0.95, 0.14, 0.3, 0.03), 104.3, PORCH + 0.09, -2.5, { ry: 0.5, rz: 0.05, tint: 0xd8d0bc })
  for (const s of [100.0, 107.9]) { put('concrete', box(0.5, 1.12, 0.5, 0.03), s, PORCH + 0.56, -3.05, { tint: 0xd8d0bc }); put('concrete', lathe([[0, 0], [0.16, 0], [0.12, 0.08], [0.10, 0.16], [0.26, 0.36], [0.36, 0.44], [0.36, 0.50], [0.30, 0.48], [0, 0.40]], 20), s, PORCH + 1.12, -3.05, { tint: 0xd0c8b4 }) }
  yield
  // A broad ramp towards us, and the old steps behind it.
  const down = slope(108, 115, PORCH, 0)
  run('paving', [[-1.32, 0], [FRONT, 0]], 108, 115, { open: true, y: down })
  for (let i = 0; i < 8; i++) put('concrete', box(0.90, PORCH - i * 0.3, 2.15, 0.03), 108.44 + i * 0.875, (PORCH - i * 0.3) / 2 - 0.3, -2.42, { tint: 0xc8c1ae, rz: r.range(-0.012, 0.012) })
  run('concrete', bar(-1.52, -1.26, -0.4, 0.34, 0.04), 108, 115.2, { y: down, tint: 0xd0c9b6 })
  run('steel', round(-3.35, 1.0, 0.028, 8), 108.2, 115, { round: true, y: down })
  for (let s = 108.4; s < 115; s += 1.3) put('steel', cylinder(0.02, 1.0, 7), s, down(s) + 0.5, -3.35)

  yield
  // ───────────────────────── The ground, all the way ─────────────────────────
  // It begins at the laboratory's own walls, so that its windows look out on it too, and ends below the city.
  const lawn = function* (s0: number, s1: number, edge: number): Steps { for (let a = s0; a < s1 - 0.01;) { const b = Math.min(s1, (Math.floor(a / 24 + 1e-6) + 1) * 24); batch.add('turf', turf(path, a, b, [-70, -60, -53, -47, -42, -38, -34, -30, -27, -24, -21, -18.6, -16.4, -14.2, -12, -10.4, -8.8, -7.2, -5.8, -5].filter((d) => d < edge - 0.5).concat(edge)), null, { s: a + 0.01 }); a = b; yield } }
  const front: P2[] = [[3.4, 0.03], [6, 0.04], [12, -0.12], [FRONT, -0.4]]
  for (const [a, b, edge] of [[77, 86.2, -17.6], [86.2, 99.3, -4.8], [99.3, 147, -3.4], [147, 161, -9.2], [161, 186.6, -18], [186.6, 240, -3.4]] as const) yield* lawn(a, b, edge)
  batch.add('turf', plain(path), null, { s: 130, layer: 'far' })
  yield
  run('concrete', bar(-4.95, -4.3, -1.2, PORCH - 0.1), 86.1, 99.8, { tint: 0xb7b19f }) // the laboratory's foot, and the wall that holds the lawn back from its shaft
  put('concrete', box(0.5, 9, 13.2), 86.2, -1.4, -11.2, { tint: 0xa3aaa8 }); run('concrete', bar(-18.0, -17.3, -14, 3.1), 84.4, 86.45, { tint: 0xa3aaa8 })
  yield
  // In front of the board the court opens towards us; elsewhere grass has taken the edge back.
  for (const [a, b] of [[115, PLAZA[0]], [PLAZA[1], 147]] as const) { run('turf', front, a, b, { open: true, tint: 0x8f9684 }); run('paving', [[-3.2, 0], [3.2, 0]], a, b, { open: true }) }
  run('paving', [[-3.2, 0], [FRONT, 0]], PLAZA[0], PLAZA[1], { open: true })
  yield
  // Where grass gives way to stone there is a kerb across, too.
  for (const s of [...PLAZA, SQUARE[0]]) put('concrete', box(0.26, 0.32, 9.2, 0.03), s, -0.06, 7.9, { tint: 0xb9b3a2 })
  for (const [a, b, d] of [[115, 147, -3.32], [186.6, 215.5, -3.32], [115, PLAZA[0], 3.3], [PLAZA[1], 147, 3.3], [186.6, SQUARE[0], 3.3]] as const) run('concrete', bar(d - 0.12, d + 0.12, -0.2, 0.10, 0.03), a, b, { tint: 0xb9b3a2, y: ground })

  yield
  // ───────────────────────── The court, s 115…147 ─────────────────────────
  // A planter that was once the middle of a circle of benches.
  for (const z of [-2.5, 2.5]) put('concrete', box(1.3, 0.62, 0.2, 0.03), 120.85, 0.31, z, { tint: 0xc6bfad })
  for (const s of [120.32, 121.38]) put('concrete', box(0.24, 0.62, 5.2, 0.04), s, 0.31, 0, { tint: 0xc6bfad })
  put('turf', box(0.9, 0.2, 4.9, 0.05), 120.85, 0.50, 0)
  yield
  // The hall behind the lawn; part of its upper floor is open to the sky.
  facade(k, { s: 112.4, bays: 11, w: 3.4, y: 0.6, storeys: 2, h: 4.3, d: -17.5, tint: 0xf0eadc, skip: (i, j) => j === 1 && (i === 9 || i === 10 || i === 5) })
  yield
  run('concrete', bar(-17.9, -17.3, 9.2, 9.9, 0.06), 112.2, 129.2, { tint: 0xc6bfad })
  for (let i = 0; i < 26; i++) { const x = r.range(143, 150.5), t = r.range(0.25, 0.9); put(r.chance(0.6) ? 'brick' : 'concrete', rubble(t, r), x, 0.5 + r() * 0.5 * smooth(151, 146, x), -15.6 + r.range(-1.6, 1.6), { ry: r() * 6 }) }
  ivy(k, [
    { s0: 112.4, s1: 121, d0: -16.9, d1: -16.9, y: 0.5, high: 8.6, count: 260, face: new THREE.Vector3(0, 0, 1), tint: 0xdfe6c8 }, { s0: 136, s1: 143, d0: -16.9, d1: -16.9, y: 0.5, high: 7.2, count: 190, face: new THREE.Vector3(0, 0, 1), tint: 0xdfe6c8 },
    { s0: 99.6, s1: 99.6, d0: 1.9, d1: 4.2, y: PORCH, high: 7.5, count: 110, face: wayOf(99, 1, 0.1) }, { s0: 99.6, s1: 99.6, d0: -4.8, d1: -2.2, y: PORCH, high: 9, count: 130, face: wayOf(99, 1, 0.1) },
    { s0: 100, s1: 108, d0: -3.0, d1: -3.0, y: PORCH + 0.8, high: 0.8, count: 70, face: new THREE.Vector3(0, 0.2, 1), hang: true },
  ])
  yield
  // The clock tower.
  const T = TOWER, w = T.half, tint = 0xf2ecdf
  put('brick', box(w * 2, 10.2, w * 2, 0.04), T.s, 5.1, T.d, { tint })
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let y = 0.3; y < 10; y += 0.62) put('concrete', box(0.6, 0.46, 0.6, 0.04), T.s + x * (w - 0.18), y, T.d + z * (w - 0.18), { tint: 0xc9c2ae })
  put('concrete', box(w * 2 + 0.7, 0.34, w * 2 + 0.7, 0.08), T.s, 10.3, T.d, { tint: 0xc9c2ae })
  put('brick', box(w * 2 - 0.3, 4.4, w * 2 - 0.3, 0.04), T.s, 12.6, T.d, { tint })
  put('concrete', ring(T.radius + 0.16, 0.30, 0.34, 48), T.s, T.clock, T.d + w - 0.02, { rx: HALF, tint: 0xcfc7b2 })
  put('concrete', box(w * 2 + 0.6, 0.30, w * 2 + 0.6, 0.08), T.s, 14.9, T.d, { tint: 0xc9c2ae })
  const belfry = bay(w * 2 - 0.5, 3.4, { w: 1.5, h: 2.7, y: 0.35 }, 0.4)
  for (let i = 0; i < 4; i++) { const a = i * HALF, o = w - 0.45; put('brick', belfry, T.s + Math.sin(a) * o, 15.0, T.d + Math.cos(a) * o, { ry: a, tint }) }
  put('concrete', box(w * 2 + 0.3, 0.28, w * 2 + 0.3, 0.06), T.s, 18.5, T.d, { tint: 0xc9c2ae })
  put('dark', spire(w + 0.05, 5.2), T.s, 21.2, T.d, { tint: 0x9fb0a6 })
  put('steel', cylinder(0.05, 1.6, 8), T.s, 24.3, T.d)
  ivy(k, [{ s0: T.s - w, s1: T.s + w, d0: T.d + w + 0.05, d1: T.d + w + 0.05, y: 0.4, high: 11, count: 190, face: new THREE.Vector3(0, 0, 1), tint: 0xdfe6c8 }])
  yield
  // The notice board: oak, a small roof, glass that has slipped in its frame.
  const B = BOARD, bd = -2.75
  for (const x of [-1.42, 1.42]) { put('wood', box(0.15, 2.75, 0.15, 0.02), B + x, 1.37, bd, { rz: x * 0.006, tint: 0xb0957a }); put('concrete', box(0.34, 0.22, 0.34, 0.04), B + x, 0.10, bd) }
  put('wood', box(2.72, 1.60, 0.10, 0.01), B, 1.74, bd - 0.05, { tint: 0x9a7f66 })
  for (const [x, y, a, b] of [[0, 2.55, 2.86, 0.11], [0, 0.93, 2.86, 0.11], [-1.36, 1.74, 0.11, 1.7], [1.36, 1.74, 0.11, 1.7]] as const) put('wood', box(a, b, 0.24, 0.015), B + x, y, bd + 0.04, { tint: 0xb0957a })
  for (const z of [-1, 1]) put('wood', box(3.3, 0.07, 0.56, 0.01), B, 2.86, bd + z * 0.22, { rx: z * 0.55, tint: 0x8d7a66 })
  for (let i = 0; i < 14; i++) put('moss', rubble(r.range(0.07, 0.17), r), B + r.range(-1.55, 1.55), 2.97, bd + r.range(-0.05, 0.3), { scale: [1.7, 0.5, 1] })
  yield
  // Lamps along the way.
  for (const s of LAMPS) lampPost(k, s, -3.95, 0)
  for (const [s, turn] of [[123.0, 0.05], [135.0, -0.08]] as const) bench(k, s, 0, -2.65, turn)
  yield
  // The tree that came down in some storm, and nobody was there to clear.
  batch.add('bark', limb([p(138.3, 0.62, -9.4), p(138.0, 0.55, -6), p(137.75, 0.48, -2.4), p(137.6, 0.44, 0.2), p(137.5, 0.43, 2.6), p(137.7, 0.5, 5.4), p(138.2, 0.9, 8.4)], [0.74, 0.60, 0.50, 0.47, 0.43, 0.34, 0.2], 14), null, { s: 137.6 })
  for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); if (y < -0.45) continue; batch.add('bark', limb([p(138.35, 0.62, -9.3), p(138.4 + x * 0.8, 0.62 + y * 0.8, -9.7), p(138.4 + x * (1.3 + r() * 0.5), 0.62 + y * (1.2 + r() * 0.6), -9.6 + r.range(-0.3, 0.5))], [0.22, 0.13, 0.03], 5), null, { s: 137.6 }) }
  for (const [d, x, y, z] of [[-4.6, 1.0, 1.7, -0.6], [-3.4, -0.7, 1.6, 0.5]] as const) batch.add('bark', limb([p(137.8, 0.6, d), p(137.8 + x * 0.6, 0.6 + y * 0.6, d + z * 0.5), p(137.8 + x * 1.3, 0.6 + y, d + z)], [0.17, 0.10, 0.04], 6), null, { s: 137.6 })
  for (let i = 0; i < 16; i++) put('moss', rubble(r.range(0.12, 0.26), r), 137.65 + r.range(-0.12, 0.12), 0.80, r.range(-6, 4.5), { scale: [1.4, 0.55, 1.8] })
  ivy(k, [{ s0: 138.6, s1: 137.9, d0: -7.5, d1: -1.6, y: 1.15, high: 0.9, count: 70, face: new THREE.Vector3(0.3, 0.6, 0.8).normalize(), hang: true }])
  yield
  // Bicycles, still waiting.
  run('steel', round(-4.5, 0.62, 0.025, 8), 141.0, 144.0, { round: true })
  for (const s of [141.0, 142.5, 144.0]) put('steel', cylinder(0.022, 0.64, 8), s, 0.32, -4.5)
  for (const [s, turn, lean] of [[141.6, 1.25, 0.16], [142.6, 1.42, 0.12], [143.6, 1.1, 0.34]] as const) bicycle(k, s, 0.02, -4.35, turn, lean)
  debris(115.5, 146.5, 0, -3, 3, 26, 0.05)

  yield
  // ───────────────────────── The covered walkway that fell into the water, s 147…160.4 ─────────────────────────
  torn(WATER.from, 0, -9.2, 7.5, 1, 9)
  torn(WATER.to, HALL.y, -9.2, 7.5, -1, 9)
  run('brick', bar(-9.9, -9.2, -9, 0.32, 0.04), 146.6, 161, { tint: 0xb9b39f })
  run('water', [[-9.2, WATER.y], [FRONT, WATER.y]], 146.8, 160.6, { open: true })
  for (const [s, y, h] of [[150.7, 0.42, 0.75], [156, 1.56, 1.9]] as const) {
    put('concrete', box(2.6, 0.34, 3.5, 0.04), s, y + 0.16, -0.1, { tint: 0xcac3b0 })
    put('concrete', box(2.3, 0.14, 3.1, 0.03), s, y - 0.06, -0.1, { tint: 0x9d9788 })
    put('concrete', box(1.0, 12, 1.0, 0.06), s, y - 6.1, -0.5, { tint: 0xb3ad9c })
    put('concrete', box(1.35, 0.3, 1.35, 0.06), s, y - 0.25, -0.5, { tint: 0xc6bfad })
    for (let i = 0; i < 5; i++) put('concrete', rubble(0.2, r), s + (i % 2 ? 1.28 : -1.28), y + 0.1, -1.4 + i * 0.7, { ry: r() * 6, scale: [0.6, 0.7, 1.1] })
    for (let i = 0; i < 7; i++) put('moss', rubble(r.range(0.10, 0.2), r), s + r.range(-1.1, 1.1), h + 0.0, r.range(-1.6, -0.75), { scale: [1.5, 0.35, 1.3] })
    for (const [x, z] of [[-1.2, 1.5], [0.3, 1.6], [1.1, 1.5], [-0.4, -1.7]] as const) garland(k, s + x, h - 0.1, z, r.range(0.8, 2.2))
  }
  yield
  // The part of the arcade that still stands, one row further back.
  const open: P2[] = [[1.25, 0], [1.775, 0], [1.775, 8], [-1.775, 8], [-1.775, 0], [-1.25, 0]], crown: P2[] = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [Math.cos(a) * 1.25, 5.3 + Math.sin(a) * 1.25] })
  const arch = plate([...open, ...crown], 0.6, 0.02)
  for (let i = 0; i < 5; i++) { if (i === 3) continue; const s = 146.6 + i * 3.55; put('brick', arch, s, -3.7, -6.4, { tint: 0xece5d5 }); garland(k, s + r.range(-1, 1), 3.4, -6.0, r.range(1, 2.8)); garland(k, s + r.range(-1.5, 1.5), 4.3, -6.0, r.range(1, 2.4)) }
  for (const [a, b] of [[144.8, 155.4], [159.0, 162.6]] as const) { run('concrete', bar(-7.4, -5.7, 4.25, 4.62, 0.05), a, b, { tint: 0xc6bfad }); ivy(k, [{ s0: a, s1: b, d0: -5.75, d1: -5.75, y: 4.55, high: 1.3, count: Math.round((b - a) * 13), face: new THREE.Vector3(0, 0.3, 1).normalize(), hang: true }]) }
  for (let i = 0; i < 9; i++) { const s = r.range(147.6, 160), d = r.range(-8.4, -2.6); put(r.chance(0.5) ? 'brick' : 'concrete', rubble(r.range(0.4, 0.95), r), s, WATER.y - 0.1, d, { ry: r() * 6 }) }
  const pad = lathe([[1, 0.0], [1, 0.02], [0.8, 0.012], [0, 0.012]], 18, { from: 0.25, to: 6.03 })
  for (let i = 0; i < 46; i++) { const cx = r.pick([148.6, 153.2, 158.6]), t = r.range(0.14, 0.38); put('moss', pad, cx + r.range(-1.3, 1.3), WATER.y + 0.005, r.range(-6.5, 5), { ry: r() * 6, scale: [t, 1, t], tint: 0xe4f0c0 }) }

  yield
  // ───────────────────────── The lecture theatre, s 162…186.6 ─────────────────────────
  const Y = HALL.y, H = HALL, roof = 8.6, cut = 4.4
  run('paving', [[-9.2, Y], [FRONT, Y]], WATER.to, 162.6, { open: true })
  run('wood', [[-1.8, Y], [FRONT, Y]], 162.6, 186, { open: true, tint: 0xc3a584 })
  for (const s of [162.5, 186.1]) {
    put('brick', box(1.0, 12, 15.4), s, 2.9, -9.55, { tint: 0xd9d2c0 })
    put('brick', box(1.0, 7.7, 2.6), s, 5.05, 3.1, { tint: 0xd9d2c0 })
    put('brick', box(1.0, 4.6, 3.8), s, 6.8, -0.05, { tint: 0xd9d2c0 })
    put('brick', box(1.0, 14, 21.6), s, 15.9, -6.4, { layer: 'far', tint: 0xe8e1d0 })
    put('concrete', box(1.16, 0.34, 3.9, 0.05), s, 4.67, -0.05, { tint: 0xc9c2ae })
    for (const d of [-1.86, 1.8]) put('concrete', box(1.14, 3.4, 0.3, 0.04), s, Y + 1.7, d, { tint: 0xc9c2ae })
  }
  // Under the end wall the floor goes on as a sill, all the way to the lens, and its footing goes down below the grass outside.
  for (const [s, w] of [[162.6, 0.5], [186.32, 0.78]] as const) put('concrete', box(w, 2.6, FRONT + 9, 0.03), s, Y - 1.286, (FRONT - 9) / 2, { tint: 0xb9b2a0 })
  for (const d of [-1.72, 1.66]) put('wood', box(0.09, 3.1, 1.5, 0.015), d < 0 ? 161.45 : 187.1, Y + 1.55, d * 1.25, { ry: d < 0 ? 0.35 : -0.5, tint: 0x9c7f64 })
  run('brick', [[-16.8, -3], [-16.8, roof]].reverse() as P2[], H.from, H.to, { open: true, tint: 0xb9b2a2 })
  yield
  // The ceiling, with one great hole where the weather won.
  run('concrete', [[cut, roof], [-17, roof]], H.from, 179.4, { open: true, tint: 0xaaa492 })
  run('concrete', [[cut, roof], [-17, roof]], 184.4, H.to, { open: true, tint: 0xaaa492 })
  run('concrete', [[cut, roof], [-2.8, roof]], 179.4, 184.4, { open: true, tint: 0xaaa492 })
  run('concrete', [[-10.6, roof], [-17, roof]], 179.4, 184.4, { open: true, tint: 0xaaa492 })
  for (let s = 164.4; s < H.to; s += 2.25) { const open = s > 179.4 && s < 184.4; put('wood', box(0.34, 0.42, open ? 7.4 : 21), s, roof - 0.2, open ? 0.7 : -6.2, { tint: 0x8a735e }); if (open) put('wood', box(0.34, 0.42, 6.2), s, roof - 0.2, -13.8, { tint: 0x8a735e }) }
  for (let i = 0; i < 12; i++) { const s = r.range(179.5, 184.3), z = r.chance(0.5) ? -2.9 : -10.5; batch.add('wood', box(0.12, r.range(0.6, 1.8), 0.12), k.at(s, roof - 0.5, z, 0, z > -5 ? -r.range(0.3, 1.1) : r.range(0.3, 1.1)), { s, tint: 0x8a735e }) }
  yield
  // Rows of benches going down to the stage, as long as the room.
  const rows = 10, aisles = [[163.5, 168.2], [169.7, 179.0], [180.5, 185.1]] as const
  for (let j = 0; j < rows; j++) {
    const d = -1.8 - j * 1.1, y = Y - 0.2 * (j + 1)
    run('wood', [[d - 1.1, y], [d, y]], H.from, H.to, { open: true, tint: 0xa98c70 })
    run('wood', [[d, y], [d, y + 0.2]], H.from, H.to, { open: true, tint: 0x7d6650 })
    for (const [a, b] of aisles) {
      if (a > 180 && j > 1 && j < 7) continue // the tree has these now
      const gone = j === 3 && a < 165 ? 1.6 : 0
      run('wood', bar(d - 0.30, d - 0.24, y + 0.42, y + 0.92, 0.012), a + gone, b, { tint: 0xc09a74 })
      run('wood', bar(d - 0.66, d - 0.30, y + 0.40, y + 0.45, 0.012), a + gone, b, { tint: 0xc09a74 })
      if (j) run('wood', bar(d - 0.14, d + 0.20, y + 0.76 + 0.0, y + 0.80, 0.012), a + gone, b, { tint: 0xcaa780 })
      for (let s = a + gone + 0.15; s < b; s += 1.5) { put('dark', box(0.05, 0.92, 0.32, 0.01), s, y + 0.46, d - 0.34); if (j) put('dark', box(0.04, 0.76, 0.05), s + 0.4, y + 0.38, d + 0.04) }
    }
  }
  run('steel', round(-1.62, Y + 0.92, 0.03, 8), 164, 185, { round: true, tint: 0xc8a878 })
  for (let s = 164; s < 185.2; s += 1.75) put('steel', cylinder(0.022, 0.92, 8), s, Y + 0.46, -1.62, { tint: 0xc8a878 })
  yield
  // The stage and the screen.
  run('wood', bar(-16.8, -13.3, -1.6, -0.45, 0.03), 165, 184, { tint: 0x8d7258 })
  const S = SCREEN
  put('dark', box(S.w + 0.5, S.h + 0.5, 0.2, 0.03), S.s, S.y, S.d - 0.18)
  put('wood', box(0.8, 1.15, 0.55, 0.03), 167.2, 0.12, -14.4, { ry: 0.35, tint: 0xa98468 })
  put('wood', box(0.9, 0.05, 0.6, 0.01), 167.2, 0.74, -14.4, { ry: 0.35, rx: 0.3, tint: 0xa98468 })
  put('wood', box(0.12, 2.3, 0.12), 180.9, 0.7, -14.6, { rz: 0.06, tint: 0x8d7258 }); put('wood', box(2.6, 1.5, 0.07), 181.6, 1.2, -14.6, { rz: 0.06, tint: 0x55524a })
  yield
  // Books, chairs and papers, left where they were put down.
  for (let i = 0; i < 44; i++) { const j = Math.floor(r() * rows), d = -1.8 - j * 1.1, a = r.pick(aisles), n = r.chance(0.4) ? 3 : 1, s = r.range(a[0], a[1]); if (a[0] > 180 && j > 1 && j < 7) continue; for (let q = 0; q < n; q++) put('enamel', box(0.24, 0.045, 0.17, 0.006), s, Y - 0.2 * (j + 1) + 0.83 + q * 0.047, d + 0.03, { ry: r.range(-0.5, 0.5), tint: r.pick([0x7a4a38, 0x4d5a4e, 0x8a7a55, 0x5a4a5e, 0x9a8f78]) }) }
  for (const [s, d, turn] of [[164.2, 2.5, 0.4], [178.2, 2.9, -2.2], [184.6, -0.9, 1.2]] as const) chair(k, s, Y, d, turn, s === 178.2 ? HALF : 0)
  put('enamel', cylinder(0.018, 0.85, 8), 170.6, Y + 0.45, -1.52, { rx: 0.18, tint: 0x3a3230 })
  put('moss', rubble(1.0, r), HOLE.s, 0.0, HOLE.d, { scale: [2.3, 0.4, 2.2] })
  for (let i = 0; i < 22; i++) put(r.chance(0.5) ? 'concrete' : 'wood', r.chance(0.5) ? rubble(r.range(0.12, 0.4), r) : box(r.range(0.4, 1.4), 0.12, 0.2, 0.02), HOLE.s + r.range(-2, 2), 0.35 + r() * 0.2, HOLE.d + r.range(-2, 2), { ry: r() * 6, rz: r.range(-0.4, 0.4) })
  for (let i = 0; i < 9; i++) garland(k, r.range(179.7, 184.1), roof + 0.1, r.chance(0.5) ? -2.95 : -10.4, r.range(1.1, 3.4))
  yield
  // The storeys above, seen from outside and when it flies.
  facade(k, { s: 162, bays: 7, w: 3.52, y: 8.9, storeys: 3, h: 4.2, d: cut, layer: 'far', tint: 0xd6cfbf })
  yield
  ivy(k, [
    { s0: 162, s1: 186, d0: cut + 0.35, d1: cut + 0.35, y: 9.1, high: 6, count: 170, face: new THREE.Vector3(0, 0, 1) },
    { s0: 161.95, s1: 161.95, d0: -9, d1: -2.1, y: Y, high: 10, count: 230, face: wayOf(162, -1, 0.15) }, { s0: 161.95, s1: 161.95, d0: 1.9, d1: 4.3, y: Y, high: 9, count: 110, face: wayOf(162, -1, 0.15) },
    { s0: 186.65, s1: 186.65, d0: -9, d1: -2.1, y: Y, high: 9, count: 200, face: wayOf(186, 1, 0.15) }, { s0: 186.65, s1: 186.65, d0: 1.9, d1: 4.3, y: Y, high: 8, count: 90, face: wayOf(186, 1, 0.15) },
  ])
  debris(163.4, 185.4, Y, -1.4, 4.5, 34, 0.05)

  yield
  // ───────────────────────── The festival ground, s 186.6…215.5 ─────────────────────────
  run('paving', [[-3.2, 0], [3.2, 0]], 186.6, SQUARE[0], { open: true, y: ground })
  run('paving', [[-3.2, 0], [FRONT, 0]], SQUARE[0], SQUARE[1], { open: true })
  run('turf', front, 186.6, SQUARE[0], { open: true, tint: 0x8f9684, y: ground })
  yield
  // A stage, its boards running out to where the crowd stood.
  run('wood', bar(-12.4, -6.4, 0.82, 1.0, 0.02), 198.6, 213.2, { tint: 0xc0a486 })
  for (let s = 199; s < 213.4; s += 1.55) for (const d of [-6.7, -9.4, -12.1]) put('dark', box(0.1, 0.84, 0.1), s, 0.42, d)
  put('wood', box(4.6, 0.12, 9.7, 0.02), 206.3, 0.79, -1.55, { tint: 0xc0a486 })
  for (const s of [204.2, 206.3, 208.4]) for (const d of [-5.6, -3.4, -1.4, 0.8, 2.9]) put('dark', box(0.10, 0.74, 0.10), s, 0.37, d)
  for (const s of [204.04, 208.56]) put('wood', box(0.06, 0.18, 9.7), s, 0.64, -1.55, { tint: 0x9a8068 })
  for (const [a, b, c, e] of [[204.2, 208.4, -1.4, 0.8], [204.2, 208.4, 0.8, 2.9]] as const) batch.add('steel', tube([p(a, 0.08, c), p(b, 0.70, e)], 0.02, 6, 1), null, { s: 206 })
  const truss = (a: THREE.Vector3, b: THREE.Vector3) => {
    const way = b.clone().sub(a), n = Math.max(2, Math.round(way.length() / 0.55)), side = Math.abs(way.y) > 1 ? new THREE.Vector3(0.16, 0, 0) : new THREE.Vector3(0, 0.16, 0), back = new THREE.Vector3(0, 0, 0.16)
    const lines = [side.clone().add(back), side.clone().sub(back), side.clone().negate().add(back), side.clone().negate().sub(back)]
    for (const l of lines) batch.add('steel', tube([a.clone().add(l), b.clone().add(l)], 0.022, 6, 1), null, { s: 206, tint: 0xb8b8b4 })
    for (let i = 0; i < n; i++) { const t = a.clone().addScaledVector(way, i / n), u = a.clone().addScaledVector(way, (i + 1) / n), j = i % 2 ? 0 : 2; batch.add('steel', tube([t.clone().add(lines[j]!), u.clone().add(lines[2 - j]!)], 0.012, 5, 1), null, { s: 206, tint: 0xb8b8b4 }); batch.add('steel', tube([t.clone().add(lines[j]!), u.clone().add(lines[j + 1]!)], 0.012, 5, 1), null, { s: 206, tint: 0xb8b8b4 }) }
  }
  for (const s of [199.6, 212.4]) truss(p(s, 1.0, -11.4), p(s, 6.9, -11.4))
  truss(p(199.4, 7.0, -11.4), p(212.6, 7.0, -11.4))
  for (const s of [198.1, 213.9]) for (let j = 0; j < 3; j++) { put('dark', box(1.0, 0.95, 0.8, 0.04), s, 0.52 + j * 0.97, -7.3, { ry: r.range(-0.08, 0.08) }); put('rubber', cylinder(0.33, 0.08, 24, 0.03), s, 0.52 + j * 0.97, -6.88, { rx: HALF }); put('steel', ring(0.36, 0.04, 0.05, 26), s, 0.52 + j * 0.97, -6.87, { rx: HALF }) }
  for (const s of [203.4, 208.2]) put('dark', plate([[-0.42, 0], [0.42, 0], [0.42, 0.18], [-0.2, 0.42], [-0.42, 0.42]], 0.6, 0.02), s, 1.0, -6.95, { ry: HALF })
  batch.add('steel', tube([p(206, 1.0, -8.2), p(206, 2.45, -8.2), p(206.1, 2.6, -8.0)], 0.016, 7, 3), null, { s: 206 }); put('dark', cylinder(0.19, 0.04, 20), 206, 1.02, -8.2)
  yield
  // Chairs, in the rows somebody straightened that morning.
  for (const [d, a, b] of [[-3.9, 199.6, 203.2], [-5.1, 199.6, 203.2], [-3.9, 209.8, 213.6], [-5.1, 209.8, 213.6]] as const) for (let s = a; s < b; s += 0.72) { if (r.chance(0.12)) continue; const fell = r.chance(0.14); chair(k, s + r.range(-0.05, 0.05), 0.05, d, Math.PI + r.range(-0.1, 0.1) + (fell ? r() * 2 : 0), fell ? HALF : 0) }
  for (const [s, d, turn] of [[194.3, -2.9, 0.7], [201.7, 2.7, 2.4], [211.4, 2.4, 1.1]] as const) chair(k, s, 0, d, turn, HALF)
  yield
  // The volunteers' table: where the day was held together.
  const D = DESK, dz = -2.35
  put('wood', box(2.3, 0.05, 0.8, 0.01), D, 0.78, dz, { tint: 0xcdbb9c })
  for (const x of [-1.0, 1.0]) for (const z of [-0.3, 0.3]) put('steel', cylinder(0.018, 0.78, 8), D + x, 0.39, dz + z)
  put('enamel', box(0.42, 0.05, 0.30, 0.008), D - 0.55, 0.83, dz + 0.05, { ry: 0.2, tint: 0x5b3b30 })
  put('enamel', box(0.36, 0.22, 0.26, 0.02), D + 0.72, 0.92, dz - 0.1, { tint: 0x7c8a80 })
  put('enamel', lathe([[0.03, 0], [0.05, 0.02], [0.05, 0.16], [0.13, 0.34], [0.14, 0.35], [0.12, 0.34], [0.04, 0.16], [0, 0.16]], 20), D + 0.18, 0.89, dz, { rz: HALF - 0.2, ry: 0.5, tint: 0xd8cbb0 })
  for (const x of [-0.62, 0.5]) chair(k, D + x, 0, dz - 0.85, Math.PI + 0.1 * x, 0)
  yield
  // Posts and rope, for a queue that never came back.
  const posts = [[191.6, -1.95], [193.3, -2.05], [195.0, -1.9], [199.9, -1.9], [201.5, -2.1]] as const
  for (const [s, d] of posts) { put('steel', cylinder(0.17, 0.05, 20, 0.02), s, ground(s) + 0.03, d); put('steel', cylinder(0.026, 0.95, 10), s, ground(s) + 0.5, d, { tint: 0xd8b888 }); put('steel', lathe([[0, 0], [0.03, 0], [0.045, 0.05], [0.04, 0.10], [0, 0.12]], 12), s, ground(s) + 0.97, d, { tint: 0xd8b888 }) }
  for (const [a, b] of [[0, 1], [1, 2], [3, 4]] as const) batch.add('accent', cable(p(posts[a]![0], ground(posts[a]![0]) + 0.9, posts[a]![1]), p(posts[b]![0], ground(posts[b]![0]) + 0.9, posts[b]![1]), 0.24, 0.024, 7, 12), null, { s: 196, tint: 0xa04a38 })
  yield
  // Poles for the lights.
  for (const s of POLES) { put('wood', cylinder(0.075, 5.2, 10, 0.01, 0.055), s, ground(s) + 2.6, -3.75, { tint: 0xb09a80 }); put('concrete', cylinder(0.26, 0.24, 14), s, ground(s) + 0.10, -3.75) }

  yield
  // ───────────────────────── The way down, s 215.5… ─────────────────────────
  const sink = slope(215.5, 233, 0, -4.4)
  run('paving', [[-2.9, 0], [FRONT, 0]], 215.5, 219, { open: true, y: sink })
  run('floor', [[-2.9, 0], [FRONT, 0]], 219, 240, { open: true, y: sink })
  run('concrete', bar(-3.5, -2.9, -6, 0.75, 0.04), 215.3, GATE + 0.6, { tint: 0xb9b3a2 })
  run('panel', [[-2.9, -6], [-2.9, 3.6]].reverse() as P2[], GATE + 1, 240, { open: true, tint: 0x9aa8b4 })
  put('concrete', box(1.2, 14, 9.6), GATE + 0.6, 10.0, -7.7, { layer: 'far', tint: 0xb4b0a4 })
  put('concrete', box(1.2, 5.6, 7.4, 0.05), GATE + 0.6, 5.8, 0.75, { tint: 0xb4b0a4 })
  put('concrete', box(1.2, 8, 0.7, 0.05), GATE + 0.6, 0, -2.75, { tint: 0xc6c2b4 })
  put('concrete', box(1.2, 8, 0.7, 0.05), GATE + 0.6, 0, 4.0, { tint: 0xc6c2b4 })
  put('concrete', box(1.2, 14, 6), GATE + 0.6, 10.2, 7.2, { layer: 'far', tint: 0xb4b0a4 }) // above and beside us, so that no sky shows past the edge
  put('dark', box(1.34, 0.36, 6.4), GATE + 0.6, 3.22, 0.7)
  for (let i = 0; i < 9; i++) put(i % 2 ? 'dark' : 'accent', box(0.05, 0.15, 0.62), GATE - 0.09, 3.25, -1.9 + i * 0.64, { tint: i % 2 ? 0xffffff : 0xd8a070 })
  run('dark', [[cut, 3.2], [-2.9, 3.2]], GATE + 1, 240, { open: true, tint: 0x9aa4ac })
  for (let s = 220.6; s < 239; s += 2.4) { put('dark', box(0.24, 0.24, 7.4), s, 3.12, 0.7); put('dark', box(0.24, 9, 0.24), s, -1, -2.82) }
  for (const [y, t] of [[2.55, 0.09], [2.25, 0.06], [1.95, 0.07]] as const) pipe(t > 0.08 ? 'steel' : 'dark', -2.6, y, t, GATE + 1, 239, { every: 2.4 })
  facade(k, { s: GATE, bays: 7, w: 3.3, y: 8.6, storeys: 2, h: 4.4, d: cut, layer: 'far', tint: 0xc6c0b2 })
  yield
  run('concrete', bar(cut - 0.4, cut + 0.1, 3.02, 8.7, 0.05), GATE + 0.05, 240, { layer: 'far', tint: 0xb4b0a4 })
  ivy(k, [{ s0: GATE - 0.05, s1: GATE - 0.05, d0: -12, d1: -3.2, y: 0.6, high: 9, count: 190, face: wayOf(GATE, -1, 0.2) }, { s0: GATE - 0.05, s1: GATE - 0.05, d0: -2.6, d1: 4.2, y: 8.4, high: 4.6, count: 120, face: wayOf(GATE, -1, 0.2), hang: true }])
  yield
  // Under the lawn the roots end and the cables begin, all going the same way.
  for (let i = 0; i < 9; i++) { const d0 = -6 - r() * 6, s0 = 205 + r() * 7; batch.add('rubber', tube([p(s0, 0.2, d0), p(s0 + 2.5, 0.14, d0 + 1 + r()), p(213 + r() * 2, 0.10, -4.4 - r() * 1.4), p(216.5, 0.55, -3.6 - i * 0.09), p(GATE - 0.2, 1.5 + i * 0.11, -3.0), p(GATE + 2, 1.5 + i * 0.09, -2.78)], 0.03 + r() * 0.03, 7, 7), null, { s: 214 }) }

  yield
  // ───────────────────────── Close to the lens ─────────────────────────
  for (const [s, d, y, t] of [[113.2, 6.6, -0.6, 0.24], [135.8, 7.2, -0.4, 0.30], [147.8, 7.0, -3.4, 0.22], [190.4, 6.8, 0, 0.21], [210.0, 7.0, -0.3, 0.26]] as const) {
    const trunk = Array.from({ length: 9 }, (_, i) => p(s + Math.sin(i * 0.9 + s) * 0.10 + i * 0.03, y + i * 1.4, d + Math.cos(i * 0.7 + s) * 0.08))
    batch.add('silhouette', limb(trunk, trunk.map((_, i) => t * (1.7 * Math.exp(-i * 1.6) + 1.0 - i * 0.055)), 12), null, { s, layer: 'near' })
    for (const [from, side, up] of [[4, -1, 0.9], [5, 1, 1.1], [6, -1, 0.7]] as const) { const o = trunk[from]!, q = (x: number, h: number, z: number) => o.clone().add(wayOf(s, x * side, z)).add(new THREE.Vector3(0, h, 0)); batch.add('silhouette', limb([o, q(0.8, up * 0.7, -0.15), q(1.9, up * 1.25, -0.35), q(3.2, up * 1.5, -0.6), q(4.3, up * 1.55, -0.7)], [t * 0.5, t * 0.40, t * 0.28, t * 0.16, t * 0.05], 7), null, { s, layer: 'near' }) }
  }
  yield
  // The last row, right in front of us.
  for (let s = 163.4; s < 185; s += 1.06) if (Math.abs(s - 172) > 0.6 && Math.abs(s - 179.4) > 1.2) near('silhouette', plate([[-0.44, 0], [0.44, 0], [0.42, 0.52], [0.30, 0.62], [-0.30, 0.62], [-0.42, 0.52]], 0.09, 0.02), s, Y + 0.62, 6.1, { rx: -0.12, rz: r.range(-0.02, 0.02) })
  near('silhouette', box(0.34, 9, 0.4), 221.4, 0, 5.6)
  yield
  yield* detail2(k)
  return yield* batch.pieces()
}

function lampPost(k: Kit, s: number, d: number, y: number) {
  k.put('dark', lathe([[0, 0], [0.20, 0], [0.20, 0.10], [0.13, 0.20], [0.10, 0.52], [0.055, 0.62], [0.045, 2.9], [0.07, 2.95], [0.07, 3.02], [0.03, 3.08], [0, 3.08]], 16), s, y, d, { tint: 0x9fa8a0 })
  k.put('dark', lathe([[0.10, 0.02], [0.12, 0.06], [0.19, 0.44], [0.24, 0.48], [0.10, 0.66], [0.03, 0.74], [0, 0.78]], 8), s, y + 3.06, d, { tint: 0x8a938c })
}
function bench(k: Kit, s: number, y: number, d: number, turn: number) {
  const m = (x: number, h: number, z: number, rx = 0) => k.at(s, y, d, turn).multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x, h, z))
  for (const x of [-0.78, 0.78]) { k.batch.add('dark', plate([[-0.24, 0], [-0.17, 0], [-0.10, 0.36], [0.20, 0.36], [0.24, 0], [0.31, 0], [0.27, 0.42], [-0.14, 0.44], [-0.30, 0.90], [-0.36, 0.88], [-0.19, 0.40]], 0.05, 0.008), m(x, 0, 0).multiply(new THREE.Matrix4().makeRotationY(-HALF)), { s }) }
  for (let i = 0; i < 4; i++) k.batch.add('wood', box(1.75, 0.035, 0.085, 0.008), m(0, 0.455, -0.13 + i * 0.105), { s, tint: 0xb39a7e })
  for (let i = 0; i < 3; i++) k.batch.add('wood', box(1.75, 0.085, 0.03, 0.008), m(0, 0.58 + i * 0.12, -0.205 - i * 0.042, -0.32), { s, tint: 0xb39a7e })
}
function chair(k: Kit, s: number, y: number, d: number, turn: number, fell: number) {
  const base = k.at(s, y + (fell ? 0.22 : 0), d, turn, 0, fell), put = (m: MaterialName, g: THREE.BufferGeometry, x: number, h: number, z: number, rx = 0) => k.batch.add(m, g, base.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x, h, z)), { s })
  for (const x of [-0.2, 0.2]) { put('steel', cylinder(0.011, 0.92, 6, 0), x, 0.43, 0.0, 0.32); put('steel', cylinder(0.011, 0.55, 6, 0), x, 0.24, -0.02, -0.45) }
  put('enamel', box(0.42, 0.025, 0.36, 0.008), 0, 0.45, 0.02)
  put('enamel', box(0.42, 0.17, 0.02, 0.008), 0, 0.77, 0.155, 0.2)
}
function bicycle(k: Kit, s: number, y: number, d: number, turn: number, lean: number) {
  const base = k.at(s, y, d, turn, lean), v = (x: number, h: number, z = 0) => new THREE.Vector3(x, h, z), rod = (m: MaterialName, a: THREE.Vector3, b: THREE.Vector3, t: number, tint = 0xffffff) => k.batch.add(m, tube([a, b], t, 6, 1), base, { s, tint })
  const paint = k.r.pick([0x7a9a90, 0xa86a50, 0x8a8f98])
  for (const x of [-0.52, 0.52]) {
    k.batch.add('rubber', new THREE.TorusGeometry(0.33, 0.018, 7, 30), base.clone().multiply(new THREE.Matrix4().setPosition(x, 0.345, 0)), { s })
    k.batch.add('steel', new THREE.TorusGeometry(0.308, 0.010, 5, 30), base.clone().multiply(new THREE.Matrix4().setPosition(x, 0.345, 0)), { s })
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI; k.batch.add('steel', box(0.62, 0.004, 0.004, 0), base.clone().multiply(new THREE.Matrix4().makeRotationZ(a).setPosition(x, 0.345, 0)), { s }) }
  }
  rod('enamel', v(-0.52, 0.345), v(-0.06, 0.31), 0.012, paint); rod('enamel', v(-0.52, 0.345), v(-0.18, 0.72), 0.010, paint); rod('enamel', v(-0.06, 0.31), v(-0.20, 0.80), 0.016, paint)
  rod('enamel', v(-0.06, 0.31), v(0.36, 0.68), 0.017, paint); rod('enamel', v(-0.18, 0.74), v(0.35, 0.78), 0.015, paint); rod('enamel', v(0.33, 0.86), v(0.52, 0.345), 0.014, paint)
  rod('steel', v(0.33, 0.86), v(0.30, 0.95), 0.013); rod('steel', v(0.30, 0.95, -0.27), v(0.30, 0.95, 0.27), 0.012); rod('rubber', v(0.30, 0.95, 0.17), v(0.27, 0.94, 0.30), 0.017); rod('rubber', v(0.30, 0.95, -0.17), v(0.27, 0.94, -0.30), 0.017)
  k.batch.add('rubber', box(0.25, 0.05, 0.13, 0.02), base.clone().multiply(new THREE.Matrix4().setPosition(-0.22, 0.84, 0)), { s })
  k.batch.add('steel', plate(circle(0.085, 18), 0.008, 0), base.clone().multiply(new THREE.Matrix4().setPosition(-0.06, 0.31, 0.03)), { s })
}
