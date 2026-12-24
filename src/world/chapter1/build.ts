import * as THREE from 'three'
import type { rng } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { MaterialName, Materials } from '../../engine/materials'
import { bar, type Batch, box, cable, circle, cylinder, lathe, type P2, plate, ring, round, rubble, tube } from '../geometry'
import { FRONT, HALF, kit, type Place } from '../kit'
import type { Path } from '../path'
import { detail1 } from './detail'
import { DOOR, TERMINAL } from './layout'

/** Centre and size of the great machine in the hall. */
export const MACHINE = { s: 51, y: 7.9, d: -29, r: 8.4 }
/** A place on the machine's own flat face, whatever the path beside it does. */
export const onMachine = (at: Place, x: number, y: number, z: number, turn = 0) => at(MACHINE.s, MACHINE.y, MACHINE.d).multiply(new THREE.Matrix4().makeRotationZ(turn).setPosition(x, y, z))
export const FAN = { s: 25, y: 2.75, d: -15 }
export const GALLERY = 2.4
const BAY = 4.4

/** Everything in Chapter 1 that never moves, merged into a few meshes. */
export function* buildSet(materials: Materials, path: Path): Steps<THREE.Group> {
  const own = kit(materials, path, 1987), { batch, r, at, p, put, run, pipe, debris, torn } = own

  yield
  // ───────────────────────── The hall of sleepers, s −14…17 ─────────────────────────
  run('floor', [[-50, 0], [FRONT, 0]], -20, 34.5, { open: true })
  put('panel', box(0.6, 9, 11.4), -8.2, 4.5, -2.6)
  put('dark', box(0.25, 5.4, 4.2, 0.04), -7.85, 2.7, -0.2)
  for (const d of [-1.5, -0.2, 1.1]) put('accent', box(0.10, 4.9, 0.16), -7.68, 2.6, d, { tint: 0x9a8a80 })
  for (const d of [-7.3, -19.5, -32]) {
    for (let s = -13; s < 18; s += 6.4) {
      put('concrete', box(0.85, 9, 0.85, 0.05), s, 4.5, d)
      put('dark', box(0.98, 1.3, 0.98, 0.04), s, 0.65, d)
      put('steel', box(1.02, 0.09, 1.02), s, 1.33, d)
    }
    run('dark', bar(d - 0.25, d + 0.25, 7.9, 8.5), -20, 17.5)
    run('dark', bar(d + 5.6, d + 5.9, 8.2, 8.5), -20, 17.5)
  }
  for (let s = -13; s < 18; s += 3.2) put('dark', box(0.28, 0.42, 52), s, 8.55, -22, { layer: 'far' })
  run('dark', [[8, 9.0], [-50, 9.0]], -20, 17.5, { open: true, layer: 'far', tint: 0x777777 })
  pipe('accent', -6.3, 6.9, 0.19, -20, 17.5, { tint: 0x8c7468 })
  pipe('steel', -5.7, 7.25, 0.11, -20, 17.5)
  run('rubber', round(-6.0, 6.45, 0.06, 8), -20, 17.5, { y: (s) => Math.cos((s / 3.2) * Math.PI * 2) * 0.10 })
  yield
  // Cradles, row behind row. The near ones are detailed, the far ones only need their outline.
  for (const [row, d] of ROWS.entries()) for (let s = -14; s < 16.5; s += SPACING) {
    if (row === 0 && Math.abs(s) < 0.1) continue
    put('steel', box(1.5, 0.30, 1.35, 0.03), s, 0.15, d, { tint: 0xb0b4b6 })
    put('dark', box(0.34, 2.35, 0.22, 0.03), s, 1.18, d - 0.66)
    if (row > 2) continue
    put('dark', box(0.9, 0.16, 0.5, 0.03), s, 2.32, d - 0.45)
    put('accent', box(1.52, 0.05, 0.06), s, 0.25, d + 0.67)
    for (const x of [-0.62, 0.62]) batch.add('steel', tube([p(s + x * 0.5, 2.24, d - 0.5), p(s + x, 1.9, d - 0.15), p(s + x * 1.05, 1.3, d + 0.05)], 0.03, 7, 5), null, { s })
    batch.add('rubber', cable(p(s + 0.12, 2.3, d - 0.55), p(s + SPACING - 0.1, 2.3, d - 0.62), r.range(0.15, 0.5), 0.022, 5, 10), null, { s })
  }
  yield
  // Its own cradle, in the middle of the floor.
  put('steel', box(2.3, 0.26, 2.0, 0.05), 0, 0.13, 0)
  put('dark', cylinder(0.92, 0.07, 40, 0.015), 0, 0.29, 0)
  put('accent', ring(0.97, 0.05, 0.05, 44), 0, 0.31, 0)
  for (const [x, z] of [[-1.0, 0.86], [1.0, 0.86], [-1.0, -0.86], [1.0, -0.86]] as const) put('dark', cylinder(0.07, 0.36, 10), x, 0.18, z)
  put('dark', box(0.5, 3.0, 0.34, 0.04), 0, 1.5, -1.35)
  put('enamel', box(0.62, 0.7, 0.42, 0.05), 0, 2.45, -1.3, { tint: 0xb8b8b0 })
  put('dark', box(0.4, 0.2, 0.9), 0, 2.9, -0.9)
  for (const x of [-1, 1]) {
    batch.add('steel', tube([p(x * 0.22, 2.7, -1.2), p(x * 0.95, 2.55, -1.1), p(x * 1.25, 1.9, -0.95), p(x * 1.32, 1.35, -0.78)], 0.055, 10, 7), null, { s: 0 })
    put('rubber', box(0.1, 0.36, 0.26, 0.03), x * 1.31, 1.28, -0.76, { rz: x * 0.1 })
  }
  for (let i = 0; i < 5; i++) batch.add('rubber', tube([p(-0.2 + i * 0.1, 0.9, -1.2), p(-0.6 + i * 0.32, 0.18, -1.0), p(-1.4 + i * 0.62, 0.03, -1.6 - r()), p(-3 + i * 1.3, 0.035, -2.6 - r() * 1.4)], 0.026, 6, 8), null, { s: 0 })
  debris(-6, 17, 0, -3.4, 5.5, 60, 0.07)

  yield
  // ───────────────────────── The wall between, and the workshop, s 17.5…34.5 ─────────────────────────
  put('panel', box(0.8, 9.4, 46), 17.9, 4.7, -25.1)
  put('panel', box(0.8, 5.4, 6.2), 17.9, 6.5, 0.9)
  put('concrete', box(1.0, 3.95, 0.5, 0.05), 17.9, 1.95, -2.15)
  put('concrete', box(1.0, 9.4, 0.6, 0.05), 17.9, 4.7, 3.7)
  put('dark', box(1.06, 0.4, 5.6, 0.04), 17.9, 3.85, 0.7)
  for (let k = 0; k < 7; k++) put(k % 2 ? 'dark' : 'accent', box(1.08, 0.13, 0.75), 17.9, 3.70, -1.6 + k * 0.76, { tint: k % 2 ? 0xffffff : 0xd8a070 })
  const back = -4.7
  run('panel', [[back, 0], [back, 5.5]].reverse() as P2[], 18.3, 23.4, { open: true })
  run('panel', [[back, 0], [back, 5.5]].reverse() as P2[], 26.6, 38, { open: true })
  run('panel', [[back, 4.25], [back, 5.5]].reverse() as P2[], 23.4, 26.6, { open: true })
  run('dark', [[4.5, 5.5], [back, 5.5]], 18.3, 37, { open: true })
  run('concrete', bar(back, back + 0.14, 0, 0.42), 18.3, 23.3)
  run('concrete', bar(back, back + 0.14, 0, 0.42), 26.7, 34.5)
  for (let s = 19.4; s < 37; s += 2.7) { put('dark', box(0.22, 0.34, 9.2), s, 5.33, -0.1); if (Math.abs(s - 25) > 2) put('steel', box(0.16, 5.4, 0.14), s, 2.7, back + 0.08) }
  pipe('steel', back + 0.35, 4.75, 0.13, 18.3, 37)
  pipe('accent', back + 0.42, 4.35, 0.09, 18.3, 23.2, { tint: 0x9a7f70 })
  pipe('accent', back + 0.42, 4.35, 0.09, 26.8, 37, { tint: 0x9a7f70 })
  run('rubber', round(back + 0.6, 4.95, 0.05, 8), 18.3, 37, { y: (s) => Math.cos((s / 2.7) * Math.PI * 2) * 0.09 })
  yield
  // The service tunnel, with the fan at its far end.
  for (const s of [23.2, 26.8]) {
    put('concrete', box(0.42, 4.3, 0.5, 0.04), s, 2.15, back)
    put('panel', box(0.3, 5.6, 14), s, 2.8, back - 7.2)
    for (let d = -6.5; d > -17; d -= 2.6) put('dark', box(0.62, 5.6, 0.2), s, 2.8, d)
  }
  put('dark', box(4.2, 0.3, 14), 25, 5.6, back - 7.2)
  put('dark', plate([[-2, -2.8], [2, -2.8], [2, 2.8], [-2, 2.8]], 0.3, 0.02, [circle(1.72, 40)]), FAN.s, 2.8, FAN.d, { tint: 0x8d9296 })
  put('steel', ring(1.75, 0.12, 0.4, 44), FAN.s, 2.8, FAN.d, { rx: HALF })
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; put('dark', box(3.4, 0.06, 0.06), FAN.s, 2.8, FAN.d + 0.32, { rz: a }) }
  yield
  // Benches, tools and dead displays.
  for (const [s, w] of [[20.9, 3.3], [31.6, 3.4]] as const) {
    put('steel', box(w, 0.07, 1.0), s, 0.93, back + 0.72)
    for (const x of [-1, 1]) for (const z of [0.3, 1.12]) put('dark', box(0.07, 0.9, 0.07), s + x * (w / 2 - 0.1), 0.45, back + z)
    put('dark', box(0.8, 0.62, 0.8), s - w / 2 + 0.62, 0.56, back + 0.7)
    for (const y of [0.34, 0.54, 0.74]) put('steel', box(0.66, 0.022, 0.04), s - w / 2 + 0.62, y, back + 1.12)
    put('dark', box(w - 0.3, 0.04, 0.8), s, 0.2, back + 0.7)
    for (let i = 0; i < 4; i++) put(r.pick(['steel', 'accent', 'enamel', 'dark'] as const), box(r.range(0.14, 0.4), r.range(0.10, 0.28), r.range(0.14, 0.3)), s + r.range(-w / 2 + 0.2, w / 2 - 0.2), 0.30 + r() * 0.05, back + 0.7, { ry: r() })
    for (let i = 0; i < 7; i++) put('steel', r.chance(0.5) ? cylinder(0.02, r.range(0.16, 0.36), 8) : box(r.range(0.05, 0.16), 0.045, r.range(0.05, 0.22)), s + r.range(-w / 2 + 0.2, w / 2 - 0.2), 0.995, back + r.range(0.55, 1.1), { ry: r() * 6, rz: r.chance(0.5) ? HALF : 0 })
    put('dark', box(w - 0.2, 0.05, 0.34), s, 2.72, back + 0.2)
    for (let i = 0; i < 6; i++) put(r.pick(['steel', 'accent', 'dark', 'enamel'] as const), r.chance(0.5) ? cylinder(r.range(0.06, 0.12), r.range(0.14, 0.34), 14) : box(r.range(0.14, 0.34), r.range(0.12, 0.3), 0.22), s + r.range(-w / 2 + 0.3, w / 2 - 0.3), 2.88, back + 0.2, { ry: r() * 0.6 })
  }
  for (const m of MONITORS) {
    put('dark', box(m.w + 0.10, m.h + 0.10, 0.10, 0.02), m.s, m.y, back + m.out, { ry: m.turn, tint: 0x9a9f9f })
    put('dark', box(m.w * 0.72, m.h * 0.72, 0.30, 0.05), m.s, m.y, back + m.out - 0.17, { ry: m.turn })
    if (m.y < 1.8) put('steel', cylinder(0.035, 0.3, 10), m.s, m.y - m.h / 2 - 0.10, back + m.out - 0.12)
  }
  put('dark', box(0.62, 0.86, 0.24, 0.03), 27.6, 2.95, back + 0.16)
  put('accent', box(0.66, 0.10, 0.27), 27.6, 3.36, back + 0.16)
  batch.add('rubber', tube([p(27.4, 2.52, back + 0.2), p(27.3, 2.1, back + 0.42), p(27.5, 1.7, back + 0.36)], 0.035, 7, 8), null, { s: 27 })
  batch.add('rubber', tube([p(27.75, 2.52, back + 0.2), p(27.9, 1.4, back + 0.3), p(28.2, 0.05, back + 0.5), p(29.6, 0.035, back + 1.1)], 0.035, 7, 8), null, { s: 27 })
  yield
  // The toppled crate.
  put('steel', box(1.66, 0.70, 2.3, 0.03), 29.05, 0.35, -0.05, { tint: 0xc9c2b2 })
  for (const x of [-0.78, -0.26, 0.26, 0.78]) put('steel', box(0.09, 0.73, 2.34, 0.015), 29.05 + x, 0.355, -0.05)
  for (const z of [-0.82, 0, 0.82]) put('accent', box(1.70, 0.05, 0.10, 0.01), 29.05, 0.70, z - 0.05, { tint: 0xb39c8c })
  put('dark', box(1.0, 0.09, 0.5), 27.6, 0.05, 1.9, { ry: 0.7 })
  debris(19, 34, 0, -3.6, 5, 60, 0.08)

  yield
  // ───────────────────────── The first hole, s 34.5…36.7 ─────────────────────────
  torn(34.5, 0, -6, 7.5, 1, 9)
  torn(36.7, 0, -9, 7.5, -1, 9)
  put('concrete', box(4, 9.6, 0.5), 35.6, -4.4, back - 0.2, { tint: 0x9a9a9a })
  put('dark', box(4, 0.4, 15), 35.6, -8.6, 0)
  for (const [d, y, k] of [[-2.8, -1.7, 0.26], [-1.6, -2.5, 0.17], [0.6, -3.0, 0.30], [2.4, -2.2, 0.14]] as const) put('steel', cylinder(k, 3.2, 18), 35.6, y, d, { rz: HALF })
  put('accent', cylinder(0.12, 3.2, 14), 35.6, -1.2, -3.6, { rz: HALF, tint: 0xa08474 })

  yield
  // ───────────────────────── The great hall, s 36.7…63 ─────────────────────────
  run('floor', [[-9, 0], [FRONT, 0]], 36.7, 63, { open: true })
  run('concrete', bar(-9.3, -9, -9, 0.06), 36.7, 63)
  put('panel', box(0.9, 26, 40), 37.6, 13, -24.7)
  put('panel', box(0.9, 20, 9), 37.6, 15.6, -1, { layer: 'far' })
  yield
  // The rail along the drop, bent and in places gone.
  for (let s = 38.5; s < 62.5; s += 1.5) if (!(s > 47.5 && s < 49.5)) put('steel', box(0.06, 1.05, 0.06), s, 0.52, -8.7, { rz: r.range(-0.05, 0.05) })
  for (const y of [0.55, 1.05]) { run('steel', round(-8.7, y, 0.03, 8), 38, 47.4, { round: true }); run('steel', round(-8.7, y, 0.03, 8), 50, 62.6, { round: true }) }
  yield
  // Pillars, rising out of sight.
  for (const [s, d] of [[40, -10.6], [62.4, -11.6], [33, -30], [40.5, -40], [61.5, -40], [51, -46]] as const) {
    put('concrete', box(1.9, 46, 1.9, 0.08), s, 9, d)
    for (let y = -10; y < 28; y += 5.5) put('dark', box(2.05, 0.5, 2.05, 0.04), s, y, d)
    if (d > -20) for (const x of [-0.6, 0, 0.6]) put('steel', cylinder(0.09, 46, 10), s + x, 9, d + 1.05)
  }
  put('concrete', box(60, 60, 1), 51, 8, -52, { layer: 'far' })
  put('dark', box(60, 1, 60), 51, -14, -28, { layer: 'far' })
  for (let s = 26; s < 78; s += 5) for (const y of [14.5]) put('dark', box(0.5, 12, 0.6), s, y, -51.3, { layer: 'far' })
  yield
  // Overhead: a crane that stopped in the middle of something.
  for (const d of [-14, -36]) { put('dark', box(44, 1.1, 0.5), 51, 21, d, { layer: 'far' }); put('dark', box(44, 0.16, 1.0), 51, 21.6, d, { layer: 'far' }) }
  put('dark', box(1.4, 1.3, 24), 57.5, 22, -25, { layer: 'far' })
  put('steel', cylinder(0.05, 7.6, 8), 57.5, 18, -21, { layer: 'far' })
  put('accent', box(0.7, 0.9, 0.5), 57.5, 14, -21, { layer: 'far' })
  yield
  // The machine: a ring four storeys high.
  const M = MACHINE, wheel = (g: THREE.BufferGeometry, m: MaterialName, tint?: number) => put(m, g, M.s, M.y, M.d, { rx: HALF, layer: 'play', ...(tint ? { tint } : {}) })
  wheel(lathe([[M.r - 0.9, -0.9], [M.r + 0.5, -0.9], [M.r + 0.9, -0.5], [M.r + 0.9, 0.5], [M.r + 0.5, 0.9], [M.r - 0.9, 0.9], [M.r - 1.15, 0.55], [M.r - 1.15, -0.55], [M.r - 0.9, -0.9]], 96), 'panel', 0xb9c2c2)
  wheel(ring(M.r + 0.92, 0.10, 0.5, 96), 'accent', 0xb08a78)
  wheel(ring(M.r - 0.2, 0.22, 2.1, 96), 'dark')
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a)
    batch.add('dark', box(1.5, 0.30, 2.25, 0.05), onMachine(at, x * (M.r - 0.05), y * (M.r - 0.05), 0, a), { s: M.s })
    if (k % 2) batch.add('steel', cylinder(0.17, 1.4, 14), onMachine(at, x * (M.r + 1.25), y * (M.r + 1.25), 0, a + HALF), { s: M.s })
  }
  for (const x of [-1, 1]) {
    put('concrete', plate([[0, 0], [4.8, 0], [2.4, 11], [1.0, 13.5], [0, 13.5]], 3.2, 0.06), M.s + x * (M.r - 0.6), -13.6, M.d, { ry: x > 0 ? 0 : Math.PI })
    for (let k = 0; k < 4; k++) batch.add('rubber', cable(p(M.s + x * (4 + k), M.y + 8.0 - k * 1.2, M.d), p(M.s + x * (13 + k * 2.4), 24, M.d - 4 + k * 3), 2.4 + k * 0.5, 0.15, 8, 18), null, { s: M.s, layer: 'far' })
  }
  put('concrete', box(16, 6, 7, 0.1), M.s, -11, M.d)
  yield
  // The About terminal.
  put('dark', box(1.7, 0.12, 1.2, 0.03), TERMINAL, 0.06, -2.1)
  put('enamel', plate([[-0.42, 0], [0.42, 0], [0.34, 0.82], [0.12, 1.02], [-0.42, 1.06]], 1.15, 0.025), TERMINAL, 0.12, -2.1, { ry: -HALF, tint: 0xc6c9c2 })
  put('dark', box(1.0, 0.05, 0.40, 0.01), TERMINAL, 1.05, -1.93, { rx: 0.62 })
  put('steel', cylinder(0.30, 0.12, 30, 0.02), TERMINAL, 1.21, -2.28)
  put('accent', ring(0.31, 0.03, 0.04, 34), TERMINAL, 1.26, -2.28)
  for (const x of [-1, 1]) { put('dark', box(0.10, 1.5, 0.5, 0.02), TERMINAL + x * 0.66, 0.85, -2.25, { rz: x * -0.03 }); put('accent', box(0.115, 0.08, 0.52), TERMINAL + x * 0.66, 1.45, -2.25, { rz: x * -0.03 }) }
  for (let i = 0; i < 4; i++) batch.add('rubber', tube([p(TERMINAL - 0.4 + i * 0.25, 0.4, -2.65), p(TERMINAL - 1 + i * 0.7, 0.06, -3.3), p(TERMINAL - 2.6 + i * 1.8, 0.05, -5.2 - r()), p(TERMINAL - 3.4 + i * 2.2, 0.05, -8.8)], 0.045, 7, 8), null, { s: TERMINAL })
  for (const [s, d] of [[43.2, -5.4], [59.2, -6]] as const) {
    put('panel', box(2.2, 2.5, 1.4, 0.05), s, 1.25, d, { tint: 0xaab4b2 })
    for (const y of [0.5, 0.8, 1.1]) put('dark', box(1.7, 0.09, 0.06), s, y, d + 0.72)
    put('steel', cylinder(0.2, 1.3, 16), s + 0.5, 3.1, d)
  }
  debris(38, 62, 0, -7.5, 5.5, 70, 0.09)

  yield
  // ───────────────────────── The shaft and its broken bridge, s 63…76 ─────────────────────────
  torn(63, 0, -9, 7.5, 1, 30)
  torn(76, GALLERY, -4.6, 7.5, -1, 32)
  put('concrete', box(20, 70, 1), 76, -8, -17, { layer: 'far', tint: 0xa3aaa8 })
  for (let k = 0; k < 9; k++) { const s = 66.4 + k * 1.3, w = r.range(0.14, 0.55); put(r.pick(['steel', 'dark', 'accent'] as const), cylinder(w, 70, 18), s, -6, -15.8 + w, { tint: 0xb2b2b2, layer: 'far' }); for (let y = -30; y < 18; y += r.range(3, 7)) put('dark', cylinder(w + 0.07, 0.35, 18), s, y, -15.8 + w, { layer: 'far' }) }
  for (let y = -26; y < 14; y += 5.2) { put('dark', box(16, 0.22, 1.7), 74, y, -15.6, { layer: 'far' }); put('steel', box(16, 0.05, 0.05), 74, y + 1.1, -14.8, { layer: 'far' }) }
  put('concrete', box(1, 70, 36), 65.6, -8, -34.5, { layer: 'far', tint: 0xa3aaa8 })
  put('concrete', box(4.0, 0.42, 3.4, 0.05), 70.4, 0.79, -0.1)
  for (const z of [-1.55, 1.35]) { put('steel', box(4.3, 0.34, 0.2, 0.03), 70.4, 0.56, z); put('dark', box(4.5, 0.08, 0.34), 70.4, 0.40, z) }
  for (const s of [68.35, 72.45]) for (let i = 0; i < 5; i++) put('concrete', rubble(0.24, r), s, 0.72, -1.4 + i * 0.68, { ry: r() * 6, scale: [0.8, 0.7, 1.1] })
  put('concrete', box(1.0, 30, 1.0, 0.05), 70.4, -14.6, -0.9, { tint: 0x9c9c98 })
  put('dark', plate([[-1.6, 0], [1.6, 0], [0.5, -1.7], [-0.5, -1.7]], 0.5, 0.03), 70.4, 0.42, -0.9)
  for (const [s, z] of [[68.9, -1.6], [71.9, -1.6]] as const) batch.add('steel', cable(p(s, 0.95, z), p(s + (s < 70 ? -3.4 : 3), 13, z - 1), 0.05, 0.045, 8, 6), null, { s: 70 })
  for (const x of [68.6, 69.8, 71, 72.2]) put('steel', box(0.05, 0.95, 0.05), x, 1.45, -1.62, { rz: r.range(-0.18, 0.18) })
  batch.add('steel', tube([p(68.5, 1.9, -1.62), p(70, 1.86, -1.6), p(71.3, 1.95, -1.64), p(72.5, 1.6, -1.5)], 0.028, 7, 6), null, { s: 70 })
  debris(68.7, 72.1, 1.0, -1.3, 1.2, 14, 0.07)

  yield
  // ───────────────────────── The gallery, s 76…98: the outside gets in ─────────────────────────
  const G = GALLERY, wall = -4.5, top = G + 5.9
  run('floor', [[wall - 0.4, G], [FRONT, G]], 76, DOOR + 0.6, { open: true, tint: 0xd8d8cc })
  run('concrete', bar(wall - 0.35, wall + 0.25, G - 0.2, G + 0.62), 76, DOOR)
  run('concrete', bar(wall - 0.35, wall + 0.3, top - 0.6, top + 2.4), 76, DOOR)
  run('dark', bar(wall - 0.1, wall + 0.42, G + 0.62, G + 0.70), 76, DOOR)
  for (let k = 0, s = 76.5; s < DOOR + 1; s += BAY, k++) {
    put('concrete', box(0.72, 6.6, 0.75, 0.05), s, G + 3.0, wall)
    put('steel', box(0.12, 6, 0.08), s, G + 3.0, wall + 0.42)
    if (s + BAY > DOOR + 1) continue
    for (let c = 1; c < 4; c++) if (!(k === 2 && c === 2)) put('steel', box(0.06, 4.75, 0.10, 0.012), s + (BAY * c) / 4, G + 3.0, wall)
    for (const y of [1.75, 2.95, 4.15]) if (!(k === 2 && y === 2.95)) put('steel', box(BAY - 0.7, 0.055, 0.10, 0.012), s + BAY / 2, G + y, wall)
  }
  run('concrete', [[4.2, top], [wall, top]], 76, 81.5, { open: true })
  run('concrete', [[4.2, top], [wall, top]], 86.5, DOOR, { open: true })
  run('concrete', [[4.2, top], [0.2, top]], 81.5, 86.5, { open: true })
  for (let s = 78.7; s < DOOR; s += BAY / 2) put('concrete', box(0.35, 0.5, 8.6), s, top - 0.2, -0.2)
  for (let i = 0; i < 9; i++) batch.add('steel', tube([p(81.6 + i * 0.6, top, 0.1), p(81.7 + i * 0.6, top - 0.3, -0.5), p(81.5 + i * 0.6 + r() * 0.4, top - 0.7 - r(), -0.9 - r())], 0.018, 5, 5), null, { s: 84 })
  pipe('accent', 3.0, top - 0.55, 0.16, 76, DOOR, { tint: 0x8d7468 })
  const patch = lathe(Array.from({ length: 9 }, (_, i): P2 => [Math.max(0.001, 1 - i / 8), Math.sqrt(i / 8) + 0.08]), 28, { soft: true }), away = patch.getAttribute('aWear') as THREE.BufferAttribute, rim = patch.getAttribute('position')
  for (let i = 0; i < away.count; i++) away.setX(i, Math.max(0.002, Math.hypot(rim.getX(i), rim.getZ(i))))
  yield
  // The storeys above, cut open like the rooms below them: seen when the robot flies up.
  run('concrete', [[4.55, 5.14], [4.55, 24]].reverse() as P2[], 17.5, 38, { open: true, layer: 'far', tint: 0x5c6163 })
  run('concrete', [[4.3, top - 0.46], [4.3, 26]].reverse() as P2[], 76, DOOR + 1.4, { open: true, layer: 'far', tint: 0x7d807a })
  put('concrete', box(0.7, 19, 9.4), 76.35, top + 9.05, -0.3, { layer: 'far', tint: 0xa3aaa8 })
  yield
  // Rubble under the hole in the roof, long since grown over.
  for (let i = 0; i < 26; i++) { const k = r.range(0.12, 0.62); put(r.chance(0.55) ? 'concrete' : 'moss', rubble(k, r), 84 + r.range(-2.4, 2.4), G + k * 0.2, -3.1 + r.range(-0.9, 0.8), { ry: r() * 6 }) }
  for (let i = 0; i < 26; i++) { const s = r.range(77, DOOR - 1), d = r.chance(0.6) ? r.range(-4.1, -2.4) : r.range(2, 6); put('moss', patch, s, G, d, { ry: r() * 6, scale: [r.range(0.7, 2.0), r.range(0.05, 0.12), r.range(0.6, 1.5)] }) }
  plants(batch, r, path, wall, top)
  debris(77, DOOR - 1, G, -3.6, 5.5, 50, 0.08)
  yield
  // The last door.
  put('concrete', box(1.6, 9.4, 2.6, 0.06), DOOR + 0.6, G + 3.2, -3.35)
  put('concrete', box(1.6, 9.4, 2.4, 0.06), DOOR + 0.6, G + 3.2, 3.3)
  put('concrete', box(1.6, 5.2, 5, 0.06), DOOR + 0.6, G + 6.4, 0)
  put('dark', box(1.72, 0.35, 4.6), DOOR + 0.6, G + 3.75, 0)
  for (const d of [-2.1, 2.1]) put('dark', box(1.72, 3.9, 0.22), DOOR + 0.6, G + 1.9, d)
  for (let k = 0; k < 6; k++) put(k % 2 ? 'dark' : 'accent', box(0.06, 0.16, 0.64), DOOR - 0.28, G + 3.75, -1.6 + k * 0.64, { tint: k % 2 ? 0xffffff : 0xd8a070 })
  run('floor', [[-3.4, G], [FRONT, G]], DOOR + 0.6, DOOR + 1.3, { open: true })

  yield
  // ───────────────────────── Close to the lens: dark shapes that slide past ─────────────────────────
  const near = (m: MaterialName, g: THREE.BufferGeometry, s: number, y: number, d: number, o: { ry?: number; rx?: number; rz?: number } = {}) => put(m, g, s, y, d, { ...o, layer: 'near' })
  near('silhouette', cylinder(0.12, 12, 14), 8.2, 4, 5.2); near('silhouette', ring(0.15, 0.06, 0.2, 18), 8.2, 2.4, 5.2)
  near('silhouette', box(1.2, 0.8, 0.6), 13.2, 0.3, 5.6, { ry: 0.4 })
  near('silhouette', cylinder(0.12, 12, 12), 22.9, 4, 5.0); near('silhouette', cylinder(0.07, 12, 10), 23.2, 4, 5.1)
  near('silhouette', cylinder(0.26, 14, 16), 42.6, 4, 7.6); near('silhouette', box(0.22, 14, 0.2), 58.4, 4, 7.4)
  near('silhouette', cylinder(0.10, 20, 12), 66.8, 0, 6.0)
  near('silhouette', box(0.24, 12, 0.3), 80.2, G + 4, 5.6); near('silhouette', cylinder(0.08, 12, 10), 90.6, G + 4, 5.0)
  for (const [a, b, y, d, sag] of [[4, 16, 5.6, 4.8, 1.5], [19, 27, 5.4, 4.8, 1.3], [28, 36, 5.6, 4.6, 1.4], [44, 58, 8.6, 6.5, 1.9], [62, 78, 8.0, 5.4, 2.4], [82, 92, G + 5.6, 4.6, 1.6]] as const) {
    batch.add('silhouette', cable(p(a, y, d), p(b, y + 0.4, d - 0.3), sag, 0.045, 6, 22), null, { s: a, layer: 'near' })
    batch.add('silhouette', cable(p(a + 1, y + 0.3, d), p(b - 1.4, y + 0.1, d - 0.2), sag * 0.6, 0.03, 6, 22), null, { s: a, layer: 'near' })
  }
  yield
  yield* detail1(own, G, wall, top)
  return yield* batch.pieces()
}

/** Vines, moss and grass that came in through the windows. */
function plants(batch: Batch, r: ReturnType<typeof rng>, path: Path, wall: number, top: number) {
  const strand = (from: THREE.Vector3, length: number, leaves: number, spread: number) => {
    const points: number[] = [], normals: number[] = [], sway: number[] = []
    const curve = (t: number) => new THREE.Vector3(from.x + Math.sin(t * 4 + from.x) * 0.09 * spread, from.y - length * t, from.z + Math.cos(t * 3 + from.x * 2) * 0.07 * spread)
    for (let i = 0; i < leaves; i++) {
      const t = (i + r() * 0.7) / leaves, c = curve(t), a = r() * 6.28, size = r.range(0.035, 0.085) * (1.15 - t * 0.45), out = new THREE.Vector3(Math.cos(a), -0.65 - r() * 0.5, Math.sin(a)).normalize()
      const side = new THREE.Vector3(-out.z, 0, out.x).normalize(), tip = c.clone().addScaledVector(out, size * 2), mid = c.clone().addScaledVector(out, size), l = mid.clone().addScaledVector(side, size * 0.62), q = mid.clone().addScaledVector(side, -size * 0.62)
      l.y += size * 0.2; q.y += size * 0.2
      for (const tri of [[c, l, tip], [c, tip, q]]) { const n = tri[1]!.clone().sub(tri[0]!).cross(tri[2]!.clone().sub(tri[0]!)).normalize(); if (n.y < 0) n.negate(); for (const v of tri) { points.push(v.x, v.y, v.z); normals.push(n.x, n.y, n.z); sway.push(t * spread) } }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); g.setAttribute('aWear', new THREE.Float32BufferAttribute(sway, 1))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((v, i) => (i % 3 === 2 ? [] : [v])), 2))
    const stem = tube([curve(0), curve(0.33), curve(0.66), curve(1)], 0.009, 4, 4), at = stem.getAttribute('position'), w = stem.getAttribute('aWear') as THREE.BufferAttribute
    for (let i = 0; i < at.count; i++) w.setX(i, ((from.y - at.getY(i)) / length) * spread)
    return [g, stem]
  }
  const tints = [0xffffff, 0xd6e8a8, 0xb9c98a, 0xe8d79a]
  for (let i = 0; i < 74; i++) {
    const hole = i < 24, s = hole ? r.range(81.6, 86.4) : r.range(76.6, DOOR - 0.6), d = hole ? r.range(-1.4, 0.2) : wall + r.range(0.15, 0.42), y = hole ? top + 0.1 : top - r.range(0, 0.7)
    const long = hole ? r.range(0.9, 3.4) : r.range(0.5, 2.9)
    for (const g of strand(path.point(s, y, d), long, Math.round(long * 26), 1)) batch.add('leaf', g, null, { s, tint: r.pick(tints) })
  }
  // Grass finds every crack.
  for (let i = 0; i < 90; i++) {
    const near = r.chance(0.35), s = i < 34 ? 84 + r.range(-2.8, 2.8) : r.range(76.8, DOOR - 0.6), d = i < 34 ? -3 + r.range(-1.1, 1.3) : near ? r.range(1.6, 6) : r.range(-4.1, -1.7), base = path.point(s, GALLERY + (i < 34 ? 0.12 : 0), d)
    const points: number[] = [], normals: number[] = [], sway: number[] = [], blades = 9 + Math.floor(r() * 9)
    for (let b = 0; b < blades; b++) {
      const a = r() * 6.28, h = r.range(0.12, 0.44), lean = r.range(0.05, 0.20), w = 0.010, x = base.x + r.range(-0.11, 0.11), z = base.z + r.range(-0.11, 0.11)
      const side = [Math.cos(a) * w, Math.sin(a) * w] as const, tip = [x - Math.sin(a) * lean, base.y + h, z + Math.cos(a) * lean] as const
      points.push(x - side[0], base.y, z - side[1], x + side[0], base.y, z + side[1], tip[0], tip[1], tip[2])
      for (let k = 0; k < 3; k++) normals.push(-Math.sin(a) * 0.5, 0.8, Math.cos(a) * 0.5)
      sway.push(0, 0, h * 1.8)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); g.setAttribute('aWear', new THREE.Float32BufferAttribute(sway, 1))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((v, k) => (k % 3 === 2 ? [] : [v])), 2))
    batch.add('leaf', g, null, { s, tint: r.pick([0xffffff, 0xe6dc9a, 0xd8c98a, 0xc4dc9a]) })
  }
}

export const SPACING = 2.0
export const ROWS = [-4.3, -9.4, -12.4, -15.6, -22.6, -25.8, -29, -35.4, -39, -43]
/** Displays in the workshop: where, how large, and what they show. `out` is how far they stand from the wall. */
export const MONITORS = [
  { s: 20.2, y: 1.38, w: 0.74, h: 0.50, out: 0.62, turn: 0.16, kind: 0, color: 0x6fd6c8 },
  { s: 21.15, y: 1.32, w: 0.56, h: 0.42, out: 0.66, turn: -0.12, kind: 2, color: 0xffb468 },
  { s: 21.9, y: 1.95, w: 0.46, h: 0.34, out: 0.30, turn: -0.1, kind: 3, color: 0x9fb4b8 },
  { s: 30.9, y: 1.42, w: 0.86, h: 0.56, out: 0.60, turn: 0.10, kind: 1, color: 0x7fcfe0 },
  { s: 32.0, y: 1.34, w: 0.58, h: 0.44, out: 0.66, turn: -0.16, kind: 0, color: 0xff9a5a },
  { s: 32.75, y: 2.0, w: 0.5, h: 0.36, out: 0.30, turn: -0.06, kind: 2, color: 0x6fd6c8 },
] as const
