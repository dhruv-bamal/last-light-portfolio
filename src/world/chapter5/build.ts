import * as THREE from 'three'
import { rng, TAU } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Materials } from '../../engine/materials'
import type { House, Pane } from '../../fx/city'
import type { Flat } from '../../fx/office'
import { DOORS, STREET } from '../chapter4/layout'
import { box, cable, cylinder, lathe, type P2, plate, ring, round, tube } from '../geometry'
import { FRONT, HALF, kit, type Kit } from '../kit'
import type { Path } from '../path'
import { detail5 } from './detail'
import { ARCHIVE, ATRIUM, CORRIDOR, GATE, GATES, LEVEL, LOBBY, OFFICE, ROOM, SPAN } from './layout'

const Y = STREET, L = LEVEL
export const MINT = 0xa8e8d4, COLD = 0xdcefe8, WARM = 0xffc489, GOLDEN = 0xffb648
/** How far back each room goes. */
export const BACK = { lobby: -10.2, atrium: -20, office: -11.6, archive: -10.6, corridor: -5.6 }
/** Storeys of the tower are as far apart as the two that can be walked. */
const STOREY = LEVEL - STREET
const pale = 0xc2c8c6, frame = 0x59605f, TONES = [0x4a6a66, 0x8a5a44, 0x5a6478, 0xa08a58, 0xd8d4c8]

export interface Fixture { s: number; y: number; d: number; /** Seen from the way: the only ones that need a lamp. */ lamp: boolean; bad: number; room: 'lobby' | 'office' | 'corridor' }
export interface Screen { s: number; y: number; d: number; near: boolean }
/** What the living part of the chapter needs to know about the set. */
export interface Set5 {
  group: THREE.Group
  /** Desks close to the lens. An upright screen is too narrow for them: there they would stand in front of the robot. */
  close: { group: THREE.Group; screens: (Flat & Screen)[]; papers: Set5['papers'] }
  glass: Flat[]; screens: (Flat & Screen)[]; lights: (Flat & Fixture)[]; rooms: Pane[]; papers: { m: THREE.Matrix4; falls?: number; deep?: number }[]
}

/** Every surface of the archives that never moves. */
export function* buildArchives(materials: Materials, path: Path): Steps<Set5> {
  type Parts = Omit<Set5, 'group' | 'close'>
  const k = kit(materials, path, 5050), empty = (): Parts => ({ glass: [], screens: [], lights: [], rooms: [], papers: [] }), out = empty(), w = work(k, out), front = kit(materials, path, 5051), own = empty()
  lobby(k, w)
  yield
  atrium(k, w)
  yield
  span(k, w)
  yield
  meeting(k, w)
  yield
  office(k, w)
  yield
  archive(k, w)
  yield
  corridor(k, w)
  yield
  yield* detail5(k, Y, BACK)
  yield
  const close = benches(front, work(front, own))
  close(573.6, 2, 9.0); close(580.4, 3, 8.8); close(589.4, 2, 9.0)
  yield
  return { group: (yield* k.batch.pieces()), close: { group: (yield* front.batch.pieces()), screens: own.screens, papers: own.papers }, ...out }
}

/** Things that are needed in every room. */
function work(k: Kit, out: Omit<Set5, 'group' | 'close'>) {
  const { at, put, r } = k
  const pane = (s: number, y: number, d: number, w: number, h: number, kind = 0, ry = 0, rx = 0, rz = 0) => { out.glass.push({ m: at(s, y, d, ry, rx, rz), w, h, kind }) }
  const screen = (s: number, y: number, d: number, w: number, h: number, kind: number, o: { ry?: number; rx?: number; rz?: number; hue?: number; level?: number; near?: boolean } = {}) => { out.screens.push({ m: at(s, y, d, o.ry ?? 0, o.rx ?? 0, o.rz ?? 0), w, h, kind, s, y, d, near: o.near ?? true, ...(o.hue !== undefined ? { hue: o.hue } : {}), ...(o.level !== undefined ? { level: o.level } : {}) }); return out.screens.length - 1 }
  const light = (s: number, y: number, d: number, w: number, h: number, room: Fixture['room'], o: { kind?: number; lamp?: boolean; bad?: number; ry?: number; hue?: number } = {}) => { out.lights.push({ m: at(s, y, d, o.ry ?? 0, HALF), w, h, kind: o.kind ?? 0, s, y, d, room, lamp: o.lamp ?? false, bad: o.bad ?? 0, hue: o.hue ?? COLD }) }
  const paper = (s: number, y: number, d: number, tilt = 0.05) => { out.papers.push({ m: at(s, y, d, r() * 6.28, (r() - 0.5) * tilt, (r() - 0.5) * tilt) }) }
  const room = (s: number, y: number, d: number, w: number, h: number, level: number, o: { ry?: number; hue?: number; deep?: number; kind?: 0 | 1 } = {}) => { out.rooms.push({ m: at(s, y, d, o.ry ?? 0), w, h, deep: o.deep ?? 5, hue: o.hue ?? 0xcfe8de, level, kind: o.kind ?? 0 }) }

  /** A flat screen on its foot, turned `ry` from the camera. */
  const monitor = (s: number, y: number, d: number, kind: number, ry = 0, o: { big?: boolean; rz?: number; near?: boolean } = {}) => {
    const w = o.big ? 0.78 : 0.58, h = o.big ? 0.36 : 0.345, c = Math.cos(ry), n = Math.sin(ry), up = 0.33, rz = o.rz ?? 0
    put('dark', box(w + 0.03, h + 0.03, 0.035, 0.008), s, y + up, d, { ry, rz, tint: frame }); put('dark', box(0.07, 0.20, 0.03, 0.005), s - n * 0.03, y + 0.13, d - c * 0.03, { ry, tint: frame }); put('dark', box(0.26, 0.016, 0.18, 0.004), s, y + 0.008, d - 0.02, { ry, tint: frame })
    return screen(s + n * 0.0195, y + up, d + c * 0.0195, w, h, kind, { ry, rz, near: o.near ?? true, hue: r.chance(0.2) ? 0xffd9a8 : r.chance(0.35) ? 0x9fd0ff : MINT })
  }
  const keyboard = (s: number, y: number, d: number, ry = 0) => { put('dark', box(0.42, 0.02, 0.14, 0.006), s, y + 0.012, d, { ry, tint: 0x3c4242 }); for (let i = 0; i < 4; i++) put('dark', box(0.39, 0.008, 0.022, 0.003), s, y + 0.026, d - 0.045 + i * 0.030, { ry, tint: 0x788080 }); put('dark', box(0.06, 0.022, 0.10, 0.01), s + 0.31, y + 0.012, d + 0.01, { ry: ry + r.range(-0.4, 0.4), tint: 0x3c4242 }) }
  /** An office chair on five wheels. `fallen` ones lie on their side. */
  const chair = (s: number, y: number, d: number, ry: number, fallen = false) => {
    const base = at(s, y + (fallen ? 0.30 : 0), d, ry, 0, fallen ? 1.45 : 0), add = (m: 'cloth' | 'dark' | 'rubber' | 'metal', g: THREE.BufferGeometry, x: number, yy: number, z: number, tint: number, rx = 0) => k.batch.add(m, g, base.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x, yy, z)), { s, tint })
    chairParts(add)
  }
  const mug = (s: number, y: number, d: number, tint: number) => { put('enamel', cylinder(0.042, 0.095, 14, 0.008), s, y + 0.048, d, { tint }); put('dark', cylinder(0.034, 0.004, 12, 0), s, y + 0.092, d, { tint: 0x2a1c12 }) }
  const binder = (s: number, y: number, d: number, tint: number, rz = 0) => { put('enamel', box(0.075, 0.31, 0.27, 0.01), s, y + 0.155, d, { tint, rz }); put('enamel', box(0.045, 0.09, 0.004, 0), s, y + 0.21, d + 0.137, { tint: 0xe8e4d8, rz }) }
  /** A cardboard box somebody packed their desk into, and left. */
  const carton = (s: number, y: number, d: number, ry: number, w = 0.46) => { const h = 0.30, t = [0xa88862, 0x977652, 0xb89a74][Math.floor(r() * 3)]!; for (const [x, z, a, b] of [[0, w * 0.36, w, 0.012], [0, -w * 0.36, w, 0.012], [w / 2, 0, 0.012, w * 0.72], [-w / 2, 0, 0.012, w * 0.72]] as const) { const c = Math.cos(ry), n = Math.sin(ry); put('concrete', box(a, h, b, 0.002), s + x * c + z * n, y + h / 2, d - x * n + z * c, { ry, tint: t }) } put('concrete', box(w, 0.012, w * 0.72, 0.002), s, y + 0.01, d, { ry, tint: t }); for (let i = 0; i < 3; i++) paper(s + r.range(-0.1, 0.1), y + 0.14 + i * 0.05, d + r.range(-0.05, 0.05), 0.7) }
  /** A plant that nobody watered. */
  const plant = (s: number, y: number, d: number, tall: number) => {
    put('concrete', lathe([[0, 0], [0.22, 0], [0.30, 0.52], [0.27, 0.52], [0.25, 0.44], [0, 0.44]], 20), s, y, d, { tint: 0xd2d6d2 }); const from = k.p(s, y + 0.44, d)
    for (let i = 0; i < 11; i++) { const a = i * 2.4 + s, l = tall * r.range(0.55, 1), e = new THREE.Vector3(Math.cos(a) * l * 0.42, l * r.range(0.35, 0.8), Math.sin(a) * l * 0.36); k.batch.add('bark', tube([from, from.clone().add(new THREE.Vector3(e.x * 0.35, l * 0.75, e.z * 0.35)), from.clone().add(e)], 0.010, 4, 5), null, { s, tint: 0xb09468 }); for (let j = 0; j < 4; j++) k.batch.add('moss', plate([[0, 0], [0.05, 0.09], [0, 0.26], [-0.04, 0.10]], 0.002, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(2.2 + r() * 0.8, a + j, r() - 0.5)).setPosition(from.clone().add(new THREE.Vector3(e.x * (0.55 + j * 0.13), l * 0.75 + (e.y - l * 0.75) * (j * 0.28), e.z * (0.55 + j * 0.13)))), { s, tint: 0xd8a860 }) }
  }
  return { ...out, pane, screen, light, paper, room, monitor, keyboard, chair, mug, binder, carton, plant }
}
type Work = ReturnType<typeof work>

/** The parts of a chair, so that some of them can be ones that turn. */
export function chairParts(add: (m: 'cloth' | 'dark' | 'rubber' | 'metal', g: THREE.BufferGeometry, x: number, y: number, z: number, tint: number, rx?: number) => void) {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, g = box(0.30, 0.035, 0.05, 0.01); g.applyMatrix4(new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().setPosition(0.16, 0, 0))); add('metal', g, 0, 0.09, 0, 0xffffff); add('rubber', cylinder(0.032, 0.03, 10, 0.004), Math.cos(a) * 0.30, 0.034, Math.sin(a) * 0.30, 0xffffff, HALF) }
  add('metal', cylinder(0.028, 0.30, 12, 0), 0, 0.25, 0, 0xffffff); add('dark', box(0.52, 0.075, 0.50, 0.03), 0, 0.47, 0, 0x7a8484); add('dark', box(0.48, 0.03, 0.46, 0.01), 0, 0.42, 0, 0x4a5050); add('dark', box(0.05, 0.36, 0.03, 0.01), 0, 0.60, 0.27, 0x4a5050, 0.10); add('dark', box(0.47, 0.56, 0.06, 0.028), 0, 0.90, 0.27, 0x7a8484, 0.13)
  for (const x of [-0.29, 0.29]) { add('dark', box(0.03, 0.22, 0.05, 0.008), x, 0.58, 0.02, 0x4a5050); add('dark', box(0.06, 0.03, 0.26, 0.012), x, 0.70, 0, 0x4a5050) }
}

/** The ground floor: stone, steel, and a reception that nobody comes to any more. */
function lobby(k: Kit, w: Work) {
  const { put, run, r, batch, p, debris } = k, A = DOORS + 0.1, B = LOBBY.to, C = LOBBY.ceil - Y, back = BACK.lobby, flat = { open: true, y: () => Y }
  run('marble', [[back, 0], [FRONT, 0]], A, B, flat)
  // The front: glass on both sides of the doors, with a sill of stone.
  for (const [d0, d1] of [[-11.4, -2.62], [2.62, FRONT]] as const) { put('marble', box(0.34, 0.34, d1 - d0, 0.02), DOORS + 0.34, Y + 0.17, (d0 + d1) / 2, { tint: pale }); put('dark', box(0.16, 0.10, d1 - d0, 0.01), DOORS + 0.34, Y + 2.55, (d0 + d1) / 2) }
  for (let d = -10.65; d < -2.7; d += 1.5) w.pane(DOORS + 0.32, Y + 2.1, d, 1.42, 3.55, Math.abs(d + 6.15) < 0.1 ? 2 : 1, -HALF)
  for (let d = 4.65; d < 9; d += 1.5) w.pane(DOORS + 0.32, Y + 2.1, d, 1.42, 3.55, 1, -HALF)
  for (const d of [-2.62, 2.62]) put('metal', box(0.30, 3.9, 0.10, 0.015), DOORS + 0.36, Y + 1.95, d); put('dark', box(0.42, 0.14, 5.3, 0.02), DOORS + 0.36, Y + 3.95, 0)
  // A mat that has drunk all it can, and what the wind has carried in.
  put('rubber', box(2.6, 0.018, 3.8, 0.004), DOORS + 2.2, Y + 0.008, 0, { tint: 0xb0b0b0 }); debris(DOORS + 0.6, DOORS + 6, Y, -3.4, 5, 26, 0.03)

  // Behind: tall windows first, then a wall of stone with three lifts.
  const W = 545.2, columns = [536.4, 539.3, 542.2, W]
  run('concrete', bar5(back - 0.4, back + 0.02, 0, 0.42), DOORS + 0.6, W, { y: () => Y, tint: pale }); run('dark', bar5(back - 0.35, back + 0.05, C - 0.5, C + 0.02), DOORS + 0.6, W, { y: () => Y })
  for (const s of columns) put('concrete', box(0.44, C, 0.6, 0.03), s, Y + C / 2, back + 0.05, { tint: pale })
  for (let i = 0; i < 3; i++) { const s = 537.85 + i * 2.9; for (const x of [-0.72, 0.72]) { w.pane(s + x, Y + 2.55, back - 0.1, 1.40, C - 0.98, 1); } put('dark', box(0.06, C - 0.9, 0.10, 0.01), s, Y + 2.55, back - 0.08); put('dark', box(2.5, 0.06, 0.10, 0.01), s, Y + 3.3, back - 0.08) }
  run('marble', [[back, C], [back, 0]], W, B, { open: true, y: () => Y, tint: 0xd4dad8 })
  for (let s = W + 0.2; s < B; s += 2.72) for (const y of [2.95]) put('metal', box(2.6, 0.02, 0.03, 0), s + 1.3, Y + y, back + 0.01)
  for (const [i, s] of [546.7, 549.35, 552.0].entries()) {
    const open = i === 1 ? 0.52 : i === 2 ? 0.04 : 0
    put('dark', box(1.9, 2.62, 0.08, 0.02), s, Y + 1.31, back + 0.02, { tint: 0x30363a }); for (const e of [-1, 1]) { put('metal', box(0.20, 2.72, 0.30, 0.02), s + e * 1.02, Y + 1.36, back + 0.10); put('metal', box(0.90 - open * 0.7, 2.50, 0.06, 0.008), s + e * (0.455 + open * 0.52), Y + 1.25, back + 0.08, { tint: 0xe6ecea }) } put('metal', box(2.24, 0.24, 0.32, 0.02), s, Y + 2.74, back + 0.10)
    w.screen(s, Y + 3.12, back + 0.07, 0.72, 0.20, i === 1 ? 1 : 12, { hue: 0xffa860, level: i === 1 ? 0.8 : 0.35 }); put('dark', box(0.80, 0.27, 0.06, 0.01), s, Y + 3.12, back + 0.03, { tint: frame }); put('metal', box(0.10, 0.26, 0.03, 0.006), s + 1.30, Y + 1.15, back + 0.02)
    if (i === 1) w.room(s, Y + 1.25, back + 0.055, 1.05, 2.50, 0.9, { deep: 1.7, hue: 0xe8f4ec })
  }
  // The ceiling: dark panels, long slits of light between them. The last ones over the way still have a contact somewhere.
  run('metal', [[FRONT, C + 0.01], [back, C + 0.01]], DOORS + 0.6, B - 0.1, { open: true, y: () => Y, tint: 0x4c5454 }); for (let s = DOORS + 0.65; s < B; s += 2.5) put('dark', box(0.03, 0.02, FRONT + 10, 0), s, Y + C - 0.008, (FRONT - 10) / 2, { tint: 0x2a3032 }); for (let d = -9; d < 20; d += 2.4) run('dark', [[d - 0.015, C - 0.012], [d + 0.015, C - 0.012]], DOORS + 0.6, B, { open: true, y: () => Y, tint: 0x2a3032 })
  // On this side the beam over the doors was given a face of metal.
  put('metal', box(0.05, 1.24, 20, 0.01), DOORS + 0.70, Y + 4.55, -1.4, { tint: 0x6a7472 }); put('concrete', box(0.5, 1.1, FRONT + 20, 0.03), B - 0.28, Y + C + 0.57, (FRONT - 20) / 2, { tint: pale })
  for (let i = 0, s = DOORS + 1.9; s < B - 0.6; s += 2.5, i++) for (const [d, l] of [[-6.2, 5.6], [0.4, 5.6], [7.0, 5.6], [13.6, 5.6], [20.2, 5.6]] as const) { put('dark', box(0.40, 0.06, l + 0.16, 0.01), s, Y + C - 0.02, d); w.light(s, Y + C - 0.055, d, 0.24, l, 'lobby', { kind: 1, lamp: d === 0.4, bad: i === 2 ? 0.55 : i === 5 ? 0.25 : 0.03 }) }
  for (const [s, d, rz] of [[543.4, -3.4, 0.5], [550.7, -5.2, -0.35]] as const) { put('metal', box(1.3, 0.05, 1.3, 0.01), s, Y + C - 0.55, d, { rz, rx: 0.2, tint: 0x6a7270 }); for (const e of [-0.5, 0.5]) batch.add('dark', cable(p(s + e, Y + C, d + 0.2), p(s + e * 0.9, Y + C - 0.55 + Math.sin(rz) * e, d), 0.05, 0.010, 5, 6), null, { s }) }

  // Reception: a curved desk with a light under its edge.
  const R = 3.3, desk = { s: 541.2, d: -6.9 }
  for (let i = 0; i < 9; i++) { const a = -1.02 + (i / 8) * 2.04, s = desk.s + Math.sin(a) * R, d = desk.d + Math.cos(a) * R - 0.6; put('marble', box(0.90, 1.02, 0.14, 0.02), s, Y + 0.51, d, { ry: a, tint: 0xe2e8e6 }); put('metal', box(0.92, 0.05, 0.62, 0.012), s - Math.sin(a) * 0.18, Y + 1.06, d - Math.cos(a) * 0.18, { ry: a }); put('dark', box(0.90, 0.05, 0.10, 0), s + Math.sin(a) * 0.05, Y + 0.06, d + Math.cos(a) * 0.05, { ry: a }) }
  for (const [a, kind] of [[-0.5, 12], [0.42, 0]] as const) { const s = desk.s + Math.sin(a) * (R - 0.35), d = desk.d + Math.cos(a) * (R - 0.35) - 0.6; w.monitor(s, Y + 1.09, d, kind, a + (a < 0 ? 0.25 : 2.9), { near: true }) }
  w.chair(541.0, Y, -5.6, 0.6); w.mug(542.3, Y + 1.09, -4.62, 0xc8d0cc); put('metal', lathe([[0, 0], [0.06, 0], [0.06, 0.012], [0.052, 0.03], [0.02, 0.052], [0, 0.056]], 18), 541.4, Y + 1.09, -4.10); for (let i = 0; i < 5; i++) w.paper(540.2 + i * 0.5, Y + 1.09, -4.35 + r() * 0.2)
  // A wall of screens behind it. Two of the nine are gone, one was struck.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const s = desk.s - 1.36 + i * 1.36, y = Y + 1.75 + j * 0.80, kind = [[4, 0, 11], [12, 1, 3], [0, 13, 2]][j]![i]!; put('dark', box(1.35, 0.79, 0.10, 0.012), s, y, -8.35, { tint: frame }); if (i !== 2 || j !== 1) w.screen(s, y, -8.295, 1.30, 0.74, kind, { level: 0.0 }); else { put('steel', box(1.2, 0.64, 0.02, 0), s, y, -8.31, { tint: 0x707878 }); for (let c = 0; c < 4; c++) batch.add('rubber', cable(p(s - 0.4 + c * 0.24, y + 0.2, -8.28), p(s - 0.3 + c * 0.3, y - 0.9 - c * 0.13, -8.1), 0.12, 0.012, 5, 7), null, { s }) } }
  for (const x of [-1.9, 1.9]) put('metal', box(0.10, 4.0, 0.12, 0.01), desk.s + x, Y + 2.0, -8.42)
  // Somewhere to wait.
  const sofa = (s: number, d: number, ry: number, rx = 0) => { const m = k.at(s, Y + (rx ? 0.42 : 0), d, ry, rx), add = (g: THREE.BufferGeometry, x: number, y: number, z: number, tint = 0x6e7a78, q = 0) => batch.add('dark', g, m.clone().multiply(new THREE.Matrix4().makeRotationX(q).setPosition(x, y, z)), { s, tint }); add(box(1.8, 0.22, 0.80, 0.07), 0, 0.36, 0); add(box(1.8, 0.52, 0.20, 0.07), 0, 0.68, -0.34, 0x6e7a78, -0.14); for (const x of [-0.85, 0.85]) add(box(0.16, 0.36, 0.80, 0.05), x, 0.52, 0); for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) add(box(0.04, 0.25, 0.04, 0), x, 0.125, z, 0xb8c0c0) }
  sofa(537.4, -7.6, 0.5); sofa(548.2, -6.2, -0.25); sofa(551.2, -7.4, -1.2); put('metal', box(1.0, 0.03, 0.6, 0.01), 549.9, Y + 0.40, -4.9, { ry: 0.4 }); for (const [x, z] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]] as const) put('dark', box(0.03, 0.39, 0.03, 0), 549.9 + x, Y + 0.195, -4.9 + z); w.mug(550.0, Y + 0.415, -4.9, 0xb0c8c0)
  w.plant(536.9, Y, -4.8, 1.7); w.plant(545.0, Y, -8.9, 2.0); w.plant(552.7, Y, -5.6, 1.6)
  for (let i = 0; i < 26; i++) w.paper(r.range(DOORS + 3, B - 0.4), Y + 0.004, r.range(-6, 5), 0.03)

  // Barriers: four posts of steel and glass. The wings between them are added where they can move.
  for (const d of [-4.35, -2.75, -1.12]) { put('metal', box(1.55, 0.10, 0.26, 0.02), GATES, Y + 0.93, d); put('dark', box(1.50, 0.88, 0.10, 0.01), GATES, Y + 0.44, d, { tint: 0x50585a }); for (const x of [-0.70, 0.70]) put('metal', box(0.10, 0.90, 0.24, 0.02), GATES + x, Y + 0.45, d); w.screen(GATES - 0.48, Y + 0.986, d, 0.20, 0.14, 4, { rx: -HALF, hue: d === -1.12 ? MINT : 0xff6a48, level: 0.7 }) }
  // The edge towards the hollow: a railing with a gap where the bridge used to be.
  put('metal', box(0.30, 0.06, FRONT + 20, 0.01), B - 0.16, Y + 0.005, (FRONT - 20) / 2); rail(k, w, B - 0.18, Y, -10, -1.9); rail(k, w, B - 0.18, Y, 1.9, 9.4)
}
const bar5 = (d0: number, d1: number, y0: number, y1: number): P2[] => [[d0, y1], [d1, y1], [d1, y0], [d0, y0]]

/** A glass railing across the way, from `d0` to `d1`. */
function rail(k: Kit, w: Work, s: number, y: number, d0: number, d1: number, broken = 0.25) {
  const { put, r } = k, n = Math.max(1, Math.round((d1 - d0) / 1.35)), each = (d1 - d0) / n
  for (let i = 0; i <= n; i++) put('metal', box(0.05, 1.06, 0.05, 0.008), s, y + 0.53, d0 + i * each)
  put('metal', cylinder(0.032, d1 - d0, 12, 0), s, y + 1.08, (d0 + d1) / 2, { rx: HALF })
  for (let i = 0; i < n; i++) w.pane(s, y + 0.55, d0 + (i + 0.5) * each, each - 0.12, 0.90, r.chance(broken) ? 2 : 0, HALF)
}

/** The hollow of the tower: storey above storey, and daylight nowhere. */
function atrium(k: Kit, w: Work) {
  const { put, run, r, batch, p } = k, A = ATRIUM.from, B = ATRIUM.to, back = BACK.atrium, mid = (A + B) / 2
  run('ground', [[back - 1, ATRIUM.bottom], [FRONT, ATRIUM.bottom]], A - 1, B + 1, { open: true, tint: 0x8a9090 }); k.debris(A + 1, B - 1, ATRIUM.bottom, -18, 8, 60, 0.35)
  // The way bends here, so what stands far behind it is spread a little: a wall without gaps closes it.
  run('concrete', [[back - 0.12, ATRIUM.top], [back - 0.12, ATRIUM.bottom]], A - 0.8, B + 0.8, { open: true, tint: 0x6a7272 })
  for (let j = -3; j <= 5; j++) {
    const y = Y + j * STOREY, dim = 1 - Math.abs(j - 1) * 0.10
    // Behind.
    run('concrete', bar5(back - 0.5, back + 1.7, y - 0.55, y), A - 0.6, B + 0.6, { tint: pale }); run('metal', bar5(back + 1.70, back + 1.74, y - 0.42, y - 0.06), A, B)
    const n = 5, each = (B - A) / n
    for (let i = 0; i <= n; i++) put('concrete', box(0.5, STOREY - 0.5, 0.5, 0.03), A + i * each, y + (STOREY - 0.55) / 2, back + 0.3, { tint: pale })
    for (let i = 0; i < n; i++) {
      const s = A + (i + 0.5) * each, on = r.chance(j === 1 ? 0.6 : 0.46) ? r.range(0.45, 1.1) * dim : r.chance(0.4) ? 0.10 : 0
      w.room(s, y + 1.95, back + 0.06, each - 0.5, 3.80, on, { deep: 7, hue: r.pick([0xcfe8de, 0xd8ece4, 0xbfe0e8, 0xffdcb0]) }); put('dark', box(0.06, 3.9, 0.08, 0.01), s, y + 1.95, back + 0.10); put('dark', box(each - 0.5, 0.06, 0.08, 0.01), s, y + 2.7, back + 0.10)
      // People had their desks right at the edge, for the view.
      if (r.chance(0.55)) { put('enamel', box(1.5, 0.04, 0.7, 0.01), s + 0.5, y + 0.74, back + 0.85, { tint: 0x9aa29e }); for (const x of [-0.7, 0.7]) put('dark', box(0.04, 0.72, 0.6, 0), s + 0.5 + x, y + 0.36, back + 0.85); w.monitor(s + 0.15, y + 0.76, back + 0.75, r.pick([0, 1, 2, 3, 12, 10]), 0, { near: false }); if (r.chance(0.6)) w.monitor(s + 0.85, y + 0.76, back + 0.75, r.pick([0, 1, 2, 13]), 0, { near: false }) }
      for (const x of [0.25, 0.75]) w.pane(A + (i + x) * each, y + 0.55, back + 1.62, each / 2 - 0.10, 0.95, r.chance(0.16) ? 2 : 0); for (const x of [0, 0.5]) put('metal', box(0.045, 1.05, 0.045, 0.006), A + (i + x) * each, y + 0.52, back + 1.62)
    }
    run('metal', round(back + 1.62, y + 1.07, 0.03, 8), A, B, { round: true })
    // Both sides. On the left the lobby is open, on the right the office is.
    for (const [s, e] of [[A, 1], [B, -1]] as const) {
      const own = (e > 0 && j === 0) || (e < 0 && j === 1), front = 9.4
      if (!own && !(e > 0 && j === 1)) put('concrete', box(0.5, 0.55, front + 19, 0.02), s - e * 0.24, y - 0.275, (front - 19) / 2, { tint: pale })
      if (own || (e > 0 && j === 1)) continue
      for (let i = 0; i < 6; i++) { const wide = 4.55, d = -18.2 + i * wide + wide / 2, on = r.chance(0.36) ? r.range(0.3, 0.9) * dim : r.chance(0.3) ? 0.08 : 0; w.room(s - e * 0.36, y + 2.2, d, wide - 0.3, 4.40, on, { ry: e * HALF, deep: 6, hue: r.pick([0xcfe8de, 0xbfe0e8, 0xffdcb0]) }); put('concrete', box(0.34, STOREY - 0.5, 0.36, 0.02), s - e * 0.24, y + 2.2, d - wide / 2, { tint: pale }); put('dark', box(0.08, 4.4, 0.05, 0.008), s - e * 0.30, y + 2.2, d); put('dark', box(0.08, 0.05, wide, 0.008), s - e * 0.30, y + 2.85, d) }
      put('concrete', box(0.34, STOREY - 0.5, 0.36, 0.02), s - e * 0.24, y + 2.2, front - 0.3, { tint: pale })
    }
  }
  // Towards the lens both sides go on as bare walls, down into the dark. Not above the floors: nothing may come between the robot and the lens.
  for (const [s, e, y] of [[A, 1, Y - 0.3], [B, -1, L - 0.9]] as const) { const h = y - ATRIUM.bottom; put('concrete', box(0.5, h, FRONT + 2 - 9.2, 0.02), s - e * 0.24, y - h / 2, (FRONT + 2 + 9.2) / 2, { tint: pale }) }
  // The slab under the office, torn where the bridge was bolted on, and what is left of its railing.
  put('concrete', box(0.5, 1.0, FRONT + 20, 0.03), B + 0.25, L - 0.52, (FRONT - 20) / 2, { tint: pale }); put('metal', box(0.32, 0.05, FRONT + 20, 0.01), B + 0.17, L + 0.004, (FRONT - 20) / 2); rail(k, w, B + 0.2, L, -10.8, -1.9); rail(k, w, B + 0.2, L, 1.9, 9.4, 0.5)
  for (const d of [-1.7, 1.7]) for (const [s, y, e] of [[B, L, -1], [A, Y, 1]] as const) { put('dark', box(0.55, 0.22, 0.16, 0.02), s + e * 0.10, y - 0.32, d); batch.add('dark', tube([p(s + e * 0.2, y - 0.28, d), p(s + e * 0.6, y - 0.36, d), p(s + e * 0.85, y - 0.8 - d * 0.1, d + 0.1)], 0.035, 7, 5), null, { s }) }
  // High above, the frame that carries what still hangs here, and the panes of the roof.
  const top = Y + 21.5
  for (const d of [-2.0, 2.0]) { put('dark', box(B - A + 1.2, 0.5, 0.26, 0.02), mid, top, d); put('dark', box(B - A + 1.2, 0.14, 0.22, 0.02), mid, top + 1.3, d); for (let i = 0; i < 10; i++) put('dark', box(0.10, 1.75, 0.10, 0.01), A + 1.2 + i * 1.7, top + 0.66, d, { rz: i % 2 ? 0.72 : -0.72 }) }
  for (let s = A + 1; s < B; s += 2.7) put('dark', box(0.16, 0.3, 32, 0.02), s, ATRIUM.top - 0.6, -4)
  // Old cables that nobody has pulled down.
  for (const [s, d, y0, l] of [[554.6, -7, 12, 5.5], [558.7, -13, 17, 9], [567.8, -8.6, 15, 7], [569.2, -5, 11, 4.2]] as const) batch.add('rubber', tube([p(s, Y + y0, d), p(s + 0.1, Y + y0 - l * 0.5, d + 0.05), p(s - 0.08, Y + y0 - l, d)], 0.022, 5, 6), null, { s })
  for (let i = 0; i < 34; i++) w.papers.push({ m: k.at(r.range(A + 0.8, B - 0.8), Y + 15 + r() * 5, r.range(-15, 5)), falls: 1, deep: 30 })
}

/** A piece of the glass bridge that crossed the hollow. One end has slipped; its rods still hold the other. */
function span(k: Kit, w: Work) {
  const { put, batch, p } = k, S = SPAN, long = S.to - S.from, tilt = Math.atan2(S.y1 - S.y0, long), n = Math.hypot(long, S.y1 - S.y0), sm = (S.from + S.to) / 2, ym = (S.y0 + S.y1) / 2, on = (x: number, up: number): [number, number] => [sm + x * Math.cos(tilt) - up * Math.sin(tilt), ym + x * Math.sin(tilt) + up * Math.cos(tilt)]
  const add = (m: 'dark' | 'metal' | 'concrete', g: THREE.BufferGeometry, x: number, up: number, d: number, o: { tint?: number; rx?: number; rz?: number } = {}) => { const [s, y] = on(x, up); put(m, g, s, y, d, { rz: tilt + (o.rz ?? 0), ...(o.rx ? { rx: o.rx } : {}), ...(o.tint !== undefined ? { tint: o.tint } : {}) }) }
  add('metal', box(n, 0.07, 2.9, 0.012), 0, -0.036, 0, { tint: 0xaab2b0 }); for (let i = 0; i < 9; i++) add('dark', box(0.10, 0.20, 2.9, 0.01), -n / 2 + 0.2 + i * (n - 0.4) / 8, -0.17, 0); for (const d of [-1.42, 1.42]) { add('dark', box(n + 0.3, 0.34, 0.14, 0.02), 0, -0.14, d); add('metal', cylinder(0.030, n * (d < 0 ? 1 : 0.55), 10, 0), d < 0 ? 0 : -n * 0.22, 1.08, d, { rz: HALF }) }
  for (let i = 0; i < 5; i++) { const x = -n / 2 + 0.1 + i * (n - 0.2) / 4; add('metal', box(0.05, 1.10, 0.05, 0.006), x, 0.55, -1.42); if (i < 3) add('metal', box(0.05, 1.10, 0.05, 0.006), x, 0.55, 1.42); if (i < 4) { const [s, y] = on(x + (n - 0.2) / 8, 0.56); w.pane(s, y, -1.42, (n - 0.2) / 4 - 0.1, 0.92, i === 2 ? 2 : 0, 0, 0, tilt) } }
  // Rods up to the frame. The two at the low end are longer than they were meant to be.
  const top = Y + 21.5
  for (const x of [-n / 2 + 0.5, n / 2 - 0.4]) for (const d of [-1.62, 1.62]) { const [s, y] = on(x, 0); batch.add('metal', tube([p(s, y - 0.05, d), p(s + 0.02, (y + top) / 2, d * 1.05), p(s, top, d * 1.15)], 0.024, 6, 2), null, { s }); put('dark', box(0.16, 0.26, 0.20, 0.02), s, y - 0.06, d) }
  for (const [e, x] of [[-1, -n / 2], [1, n / 2]] as const) for (const d of [-0.9, 0.2, 1.0]) { const [s, y] = on(x, -0.18); batch.add('dark', tube([p(s, y, d), p(s + e * 0.22, y - 0.05, d), p(s + e * 0.34, y - 0.34 - d * 0.1, d + 0.06)], 0.018, 5, 4), null, { s, tint: 0x9a8a78 }) }
}

/** A meeting room for eight, hung in the middle of everything so that everyone could see who was being talked to. */
function meeting(k: Kit, w: Work) {
  const { put, batch, p, r } = k, R = ROOM, mid = (R.from + R.to) / 2, long = R.to - R.from, low = R.y - R.h, wide = 3.6
  put('dark', box(long, 0.26, wide, 0.03), mid, R.y - 0.13, 0, { tint: 0xa4acaa }); put('metal', box(long - 0.12, 0.02, wide - 0.12, 0.004), mid, R.y - 0.004, 0, { tint: 0x9aa2a0 }); put('dark', box(long, 0.26, wide, 0.03), mid, low + 0.13, 0, { tint: 0xa4acaa }); put('carpet', box(long - 0.2, 0.02, wide - 0.2, 0), mid, low + 0.27, 0)
  for (const x of [-1, 1]) for (const d of [-1, 1]) { put('metal', box(0.11, R.h, 0.11, 0.012), mid + x * (long / 2 - 0.06), R.y - R.h / 2, d * (wide / 2 - 0.06)); batch.add('metal', tube([p(mid + x * (long / 2 - 0.3), R.y - 0.02, d * (wide / 2 + 0.06)), p(mid + x * (long / 2 - 0.3), Y + 12, d * 1.9), p(mid + x * (long / 2 - 0.3), Y + 21.5, d * 2.0)], 0.030, 7, 2), null, { s: mid }); put('dark', box(0.3, 0.12, 0.3, 0.02), mid + x * (long / 2 - 0.3), R.y + 0.05, d * (wide / 2 - 0.05)) }
  for (const x of [-1.45, 0, 1.45]) { w.pane(mid + x, R.y - R.h / 2, -wide / 2 + 0.03, 1.40, R.h - 0.55, x === 0 ? 2 : 3); w.pane(mid + x, R.y - R.h / 2, wide / 2 - 0.03, 1.40, R.h - 0.55, x > 0 ? 2 : 0); if (x) put('metal', box(0.05, R.h - 0.5, 0.06, 0.006), mid + x / 2, R.y - R.h / 2, -wide / 2 + 0.04) }
  for (const x of [-1, 1]) for (const d of [-0.85, 0.85]) w.pane(mid + x * (long / 2 - 0.03), R.y - R.h / 2, d, 1.60, R.h - 0.55, x < 0 && d > 0 ? 2 : 0, HALF)
  // The last meeting.
  const table = low + 0.28
  put('enamel', box(2.7, 0.05, 1.05, 0.02), mid, table + 0.72, 0, { tint: 0xb4bcb8 }); for (const x of [-0.9, 0.9]) put('metal', box(0.10, 0.70, 0.5, 0.02), mid + x, table + 0.35, 0); for (const [x, d, a] of [[-1.0, -0.95, 3.3], [0, -1.0, 3.0], [1.05, -0.9, 3.5], [-0.7, 0.95, 0.2]] as const) w.chair(mid + x, table, d, a + Math.PI); w.chair(mid + 0.8, table, 1.0, 0.8, true)
  w.screen(mid + long / 2 - 0.20, table + 1.45, -0.3, 1.5, 0.86, 0, { ry: -HALF, level: 0.5 }); put('dark', box(0.06, 0.92, 1.56, 0.01), mid + long / 2 - 0.15, table + 1.45, -0.3, { tint: frame }); for (let i = 0; i < 7; i++) w.paper(mid + r.range(-1.1, 1.1), table + 0.75, r.range(-0.4, 0.4)); w.mug(mid - 0.4, table + 0.745, 0.2, 0xd0d8d4); w.mug(mid + 0.7, table + 0.745, -0.25, 0x8ab0a8)
  w.light(mid, R.y - 0.265, 0, 2.6, 0.35, 'lobby', { kind: 1, bad: 0.4 })
}

/** Desks around a low wall; whoever sat here looked towards the window or away from it. */
const benches = ({ put, r }: Kit, w: Work) => (s0: number, n: number, d: number) => {
  for (let i = 0; i < n; i++) for (const side of [1, -1] as const) {
    const wide = 1.62, s = s0 + (i + 0.5) * wide, y = L + 0.735, z = d + side * 0.42, face = side > 0 ? 0 : Math.PI
    put('enamel', box(wide - 0.02, 0.035, 0.78, 0.008), s, y, z, { tint: 0xc4cac4 }); for (const x of [-0.76, 0.76]) put('metal', box(0.045, 0.72, 0.045, 0.004), s + x, L + 0.36, z + side * 0.33); put('dark', box(wide - 0.06, 0.36, 0.03, 0.006), s, L + 0.94, d, { tint: side > 0 ? 0x7e9a94 : 0x7e9a94 })
    const kind = r.pick([0, 0, 1, 2, 2, 3, 4, 10, 11, 12]), two = r.chance(0.55), big = r.chance(0.3), turn = r.range(-0.22, 0.22)
    if (!r.chance(0.08)) w.monitor(s - (two ? 0.34 : 0.05), y + 0.018, z - side * 0.13, kind, face + turn, { big, rz: r.chance(0.12) ? 0.10 : 0 }); if (two) w.monitor(s + 0.40, y + 0.018, z - side * 0.10, r.pick([0, 1, 2, 3, 13]), face - 0.25 * side + turn)
    if (r.chance(0.85)) w.keyboard(s - 0.08, y + 0.018, z + side * 0.20, face + r.range(-0.12, 0.12)); if (r.chance(0.5)) w.mug(s + r.pick([-0.6, 0.62]), y + 0.018, z + side * r.range(0, 0.2), r.pick(TONES)); for (let q = 0; q < 2; q++) if (r.chance(0.6)) w.paper(s + r.range(-0.6, 0.6), y + 0.022, z + side * r.range(0.05, 0.3))
    if (r.chance(0.35)) for (let q = 0; q < 3; q++) w.binder(s + 0.55 + q * 0.078, y + 0.018, z - side * 0.16, r.pick(TONES), q === 2 ? -0.18 : 0)
    const c = r(); if (c < 0.72) w.chair(s + r.range(-0.2, 0.2), L, z + side * r.range(0.62, 0.85), face + r.range(-0.7, 0.7)); else if (c < 0.86 && side > 0) w.chair(s + 0.1, L, z + side * 0.95, r() * 6, true)
    put('metal', box(0.40, 0.56, 0.52, 0.012), s + 0.52, L + 0.30, z - side * 0.05, { tint: 0xb8c0bc }); for (const q of [0.12, 0.30, 0.48]) put('dark', box(0.16, 0.015, 0.02, 0), s + 0.52, L + q, z - side * 0.05 + side * 0.265)
  }
}

/** One floor up: forty desks, and the lights still come on for whoever walks in. */
function office(k: Kit, w: Work) {
  const { put, run, r, batch, p, debris } = k, O = OFFICE, back = BACK.office, C = O.ceil, h = C - L
  run('carpet', [[back, 0], [FRONT, 0]], O.from + 0.32, O.to, { open: true, y: () => L }); run('ceiling', [[FRONT, h], [back, h]], O.from + 0.4, O.to, { open: true, y: () => L }); put('concrete', box(0.5, 1.5, FRONT + 20, 0.03), O.from + 0.25, C + 0.78, (FRONT - 20) / 2, { tint: pale })
  // Windows from knee height to the ceiling, one of them with a blind that has slipped.
  run('concrete', bar5(back - 0.35, back + 0.12, 0, 0.62), O.from, O.to, { y: () => L, tint: pale }); run('metal', bar5(back - 0.30, back + 0.20, 0.62, 0.66), O.from, O.to, { y: () => L }); run('dark', bar5(back - 0.35, back + 0.05, h - 0.30, h), O.from, O.to, { y: () => L })
  for (let i = 0; i < 16; i++) {
    const each = (O.to - O.from) / 16, s = O.from + (i + 0.5) * each; put('dark', box(i % 4 ? 0.06 : 0.30, h - 0.9, i % 4 ? 0.14 : 0.42, 0.01), s - each / 2, L + 0.65 + (h - 0.95) / 2, back - (i % 4 ? 0.05 : -0.02), i % 4 ? {} : { tint: pale }); w.pane(s, L + 0.65 + (h - 0.95) / 2, back - 0.08, each - 0.07, h - 0.97, i === 5 ? 2 : 1)
    if ([2, 3, 9, 13].includes(i)) { const drop = i === 3 ? 1.9 : i === 9 ? 1.1 : 1.5; for (let y = 0; y < drop; y += 0.085) put('metal', box(each - 0.12, 0.004, 0.062, 0), s, C - 0.34 - y, back + 0.16, { rx: 0.5, rz: i === 3 ? 0.05 + y * 0.05 : 0, tint: 0xe4e8e2 }) }
  }
  // Pillars, with a fire extinguisher that was never needed.
  for (const s of [573.6, 581.6, 589.6]) { put('concrete', box(0.55, h, 0.55, 0.03), s, L + h / 2, -6.3, { tint: pale }) } put('accent', cylinder(0.085, 0.44, 16, 0.03), 573.6, L + 0.85, -5.95, { tint: 0xff5a40 }); put('dark', cylinder(0.03, 0.08, 10, 0), 573.6, L + 1.11, -5.95)

  const bench = benches(k, w)
  bench(574.6, 4, -3.9); bench(575.0, 4, -8.5); bench(582.6, 3, -3.9); bench(592.2, 2, -8.4)
  // A meeting room with walls of glass, and the numbers of a last presentation still on its wall.
  const M = { from: 584.6, to: 591.4, d0: -11, d1: -6.6 }, mid = (M.from + M.to) / 2
  for (const [s, d] of [[M.from, M.d1], [M.to, M.d1], [M.from, M.d0 + 0.1], [M.to, M.d0 + 0.1], [M.to - 1.2, M.d1]] as const) put('metal', box(0.07, h, 0.07, 0.008), s, L + h / 2, d); for (const y of [0.05, h - 0.05, 2.35]) put('metal', box(M.to - M.from, 0.07, 0.07, 0.008), mid, L + y, M.d1); for (const s of [M.from, M.to]) put('metal', box(0.07, 0.07, M.d1 - M.d0, 0.008), s, L + h - 0.05, (M.d0 + M.d1) / 2)
  for (let i = 0; i < 4; i++) w.pane(M.from + 0.70 + i * 1.40, L + 1.2, M.d1, 1.36, 2.22, i === 1 ? 2 : 3); for (const s of [M.from, M.to]) for (const d of [-7.7, -9.9]) w.pane(s, L + h / 2, d, 2.1, h - 0.15, 3, HALF)
  put('enamel', box(3.4, 0.05, 1.15, 0.02), mid - 0.4, L + 0.74, -8.9, { tint: 0xb4bcb8 }); for (const x of [-1.2, 1.2]) put('metal', box(0.08, 0.72, 0.6, 0.01), mid - 0.4 + x, L + 0.36, -8.9); for (let i = 0; i < 4; i++) { w.chair(mid - 1.6 + i * 0.85, L, -7.95, r.range(-0.5, 0.5)); if (i !== 2) w.chair(mid - 1.6 + i * 0.85, L, -9.85, Math.PI + r.range(-0.4, 0.4)) }
  put('dark', box(2.3, 1.34, 0.07, 0.012), mid - 0.4, L + 1.72, -10.9, { tint: frame }); w.screen(mid - 0.4, L + 1.72, -10.86, 2.2, 1.24, 1, {}); for (const x of [-1.0, 1.0]) put('metal', box(0.05, 1.9, 0.05, 0), mid - 0.4 + x, L + 0.95, -10.95); w.mug(mid - 1.2, L + 0.765, -8.7, 0xd0d8d4); for (let i = 0; i < 6; i++) w.paper(mid + r.range(-1.8, 1), L + 0.768, r.range(-9.3, -8.5))
  // A printer that never finished, a cooler with its last bubble, and shelves.
  const P = { s: 591.6, d: -3.4 }
  put('enamel', box(1.0, 0.72, 0.72, 0.03), P.s, L + 0.36, P.d, { tint: 0xc8cec8 }); put('dark', box(0.96, 0.26, 0.66, 0.03), P.s, L + 0.86, P.d, { tint: 0x5a6262 }); put('enamel', box(1.0, 0.12, 0.72, 0.03), P.s, L + 1.05, P.d, { tint: 0xc8cec8 }); w.screen(P.s + 0.28, L + 1.117, P.d + 0.16, 0.30, 0.17, 12, { rx: -HALF, hue: 0xffa860 }); put('dark', box(0.40, 0.03, 0.46, 0.006), P.s - 0.72, L + 0.78, P.d, { rz: 0.24, tint: 0x5a6262 }); for (let i = 0; i < 22; i++) w.paper(P.s - 1.0 + r.range(-0.9, 0.6), L + 0.006 + i * 0.0006, P.d + r.range(-0.6, 1.4), 0.04)
  put('enamel', box(0.34, 0.95, 0.34, 0.03), 582.0, L + 0.475, -5.4, { tint: 0xd4dad6 }); put('metal', cylinder(0.14, 0.05, 20, 0.01), 582.0, L + 0.97, -5.4)
  for (const s of [594.7, 571.9]) { const d = s > 590 ? -3.2 : -8.8; for (const y of [0.05, 0.42, 0.79, 1.16, 1.53, 1.90]) put('metal', box(1.3, 0.025, 0.36, 0.004), s, L + y, d); for (const x of [-0.65, 0.65]) put('metal', box(0.025, 1.9, 0.36, 0.004), s + x, L + 0.95, d); for (let j = 0; j < 5; j++) for (let x = -0.58; x < 0.56; x += 0.08) if (r.chance(0.72)) w.binder(s + x, L + 0.065 + j * 0.37, d, r.pick(TONES), r.chance(0.12) ? 0.16 : 0) }
  // What people took off their desks, and then did not take with them.
  for (const [s, d, a] of [[572.9, -2.5, 0.3], [581.5, -2.3, -0.5], [581.9, -2.75, 0.2], [588.6, -5.4, 0.7], [590.2, -2.2, 0.1]] as const) w.carton(s, L, d, a)
  w.plant(572.3, L, -4.6, 1.4); w.plant(583.9, L, -10.6, 1.7); w.plant(595.4, L, -5.0, 1.6)
  // The ceiling: every light in its place in the grid; some tiles have come down, and hang by a wire.
  for (let i = 0; i < 10; i++) for (const d of [-8.4, -3.6, 1.2, 6.0, 10.8, 15.6, 20.4]) { const s = 572.4 + i * 2.4; w.light(s, C - 0.012, d, 1.16, 0.56, 'office', { lamp: d === 1.2, bad: d === 1.2 && [2, 6].includes(i) ? 0.4 : r.chance(0.12) ? 0.6 : 0.02 }) }
  for (const [s, d, hang] of [[575.2, -2.4, 0.7], [578.9, -6.1, 0], [584.0, 2.6, 0], [586.4, -3.0, 1.0], [592.8, -5.5, 0.55], [577.7, 4.3, 0], [589.8, 0.2, 0]] as const) {
    put('dark', box(0.58, 0.008, 0.58, 0), s, C - 0.004, d, { tint: 0x14181a }); for (const x of [-0.30, 0.30]) { put('metal', box(0.035, 0.03, 0.62, 0.003), s + x, C - 0.008, d); put('metal', box(0.62, 0.03, 0.035, 0.003), s, C - 0.008, d + x) }
    if (hang) { put('ceiling', box(0.56, 0.02, 0.56, 0.003), s + 0.12, C - hang + 0.16, d, { rz: 1.05, rx: 0.15 }); batch.add('rubber', cable(p(s + 0.2, C, d), p(s + 0.22, C - hang + 0.36, d), 0.02, 0.006, 5, 4), null, { s }) } else for (let i = 0; i < 5; i++) { const q = r.range(0.10, 0.30); put('ceiling', box(q, 0.02, q * r.range(0.6, 1), 0.003), s + r.range(-0.5, 0.5), L + 0.012 + i * 0.004, d < -1 && d > -5 ? -2.6 : d + r.range(-0.4, 0.4), { ry: r() * 6 }) }
    for (let i = 0; i < 2; i++) batch.add('rubber', tube([p(s + r.range(-0.2, 0.2), C + 0.02, d + r.range(-0.2, 0.2)), p(s + r.range(-0.25, 0.25), C - 0.25, d + r.range(-0.2, 0.2)), p(s + r.range(-0.3, 0.3), C - r.range(0.3, 0.75), d + (Math.abs(d) < 1 ? 1.1 : r.range(-0.2, 0.2)))], 0.009, 5, 5), null, { s })
  }
  run('metal', bar5(-1.92, -1.55, h - 0.10, h - 0.02), O.from + 0.5, O.to, { y: () => L, tint: 0xb0b8b4 }); debris(O.from + 1, O.to, L, -2.6, 4, 16, 0.02)
  for (let i = 0; i < 60; i++) w.paper(r.range(O.from + 0.8, O.to - 0.5), L + 0.006, r.range(-2.9, 6), 0.03)
}

/** The room behind it all: a vault for paper, with a floor of its own and shelves on rails. */
function archive(k: Kit, w: Work) {
  const { put, run, r, at, batch } = k, A = ARCHIVE, back = BACK.archive, h = A.ceil - L, mid = A.desk
  // The wall between, with frosted glass on both sides of a way through.
  for (const [s0, s1, near] of [[OFFICE.to, A.from, 1], [A.to, CORRIDOR.from, 0]] as const) {
    const s = (s0 + s1) / 2, t = s1 - s0, top = near ? h : h
    put('metal', box(t, top - 3.24, 5.2, 0.03), s, L + 3.24 + (top - 3.24) / 2, 0, { tint: 0x9aa4a2 }); for (const [d0, d1] of [[-12, -2.6], [2.6, 9]] as const) put('metal', box(t, top, d1 - d0, 0.04), s, L + top / 2, (d0 + d1) / 2, { tint: 0x9aa4a2 })
    for (const d of [-2.45, 2.45]) put('metal', box(t + 0.16, 3.2, 0.32, 0.03), s, L + 1.6, d, { tint: 0x4a5250 }); put('metal', box(t - 0.02, 0.30, 5.2, 0.03), s, L + 3.38, 0, { tint: 0x4a5250 }); put('metal', box(t, 0.03, 4.6, 0.005), s, L + 0.012, 0, { tint: 0xb8c0be })
    // Ribs, as on a safe.
    for (const e of [-1, 1]) for (let d = -11; d < 9; d += 1.7) if (Math.abs(d) > 2.9) { put('dark', box(0.10, top, 0.16, 0.02), s + e * (t / 2 + 0.03), L + top / 2, d); put('metal', cylinder(0.05, 0.05, 12, 0.01), s + e * (t / 2 + 0.03), L + 0.5, d + 0.4, { rz: HALF }); put('metal', cylinder(0.05, 0.05, 12, 0.01), s + e * (t / 2 + 0.03), L + 2.7, d + 0.4, { rz: HALF }) }
  }
  run('marble', [[back, 0], [FRONT, 0]], OFFICE.to, CORRIDOR.from, { open: true, y: () => L, tint: 0xdce4e2 }); run('metal', [[FRONT, h], [back, h]], A.from, A.to, { open: true, y: () => L, tint: 0x3e4646 })
  for (let s = A.from + 1.5; s < A.to; s += 3.2) { put('dark', box(0.30, 0.45, FRONT + 10, 0.03), s, A.ceil - 0.02 + 0.22, (FRONT - 10) / 2); put('dark', box(0.34, 0.05, FRONT + 10, 0.01), s, A.ceil - 0.01, (FRONT - 10) / 2) }
  // Drawers up to the ceiling, bay after bay. Each has a slip with a word on it that has faded away.
  run('metal', [[back - 0.34, h], [back - 0.34, 0]], A.from - 0.4, A.to + 0.4, { open: true, y: () => L, tint: 0x3a4242 })
  const bays = 8, wide = (A.to - A.from) / bays, cols = 5, rows = 17, each = (wide - 0.36) / cols, high = 0.36
  for (let b = 0; b < bays; b++) {
    const s0 = A.from + b * wide; put('metal', box(0.34, h, 0.62, 0.02), s0, L + h / 2, back + 0.18, { tint: 0x8a9492 }); if (b === bays - 1) put('metal', box(0.34, h, 0.62, 0.02), A.to, L + h / 2, back + 0.18, { tint: 0x8a9492 })
    put('dark', box(wide, h, 0.2, 0), s0 + wide / 2, L + h / 2, back - 0.22, { tint: 0x3a4242 })
    for (let c = 0; c < cols; c++) for (let j = 0; j < rows; j++) { const s = s0 + 0.18 + (c + 0.5) * each, y = L + 0.42 + (j + 0.5) * high, open = r.chance(0.05) ? r.range(0.12, 0.42) : 0, missing = r.chance(0.018); if (missing) continue; put('metal', box(each - 0.025, high - 0.03, 0.10 + open, 0.012), s, y, back + open / 2, { tint: r.chance(0.12) ? 0x86a49c : 0xa9b4b0 }); put('enamel', box(0.15, 0.07, 0.006, 0), s, y + 0.055, back + 0.054 + open, { tint: 0xe4e0cc }); put('dark', box(0.15, 0.022, 0.03, 0.004), s, y - 0.06, back + 0.065 + open) }
  }
  run('dark', bar5(back - 0.1, back + 0.5, 0, 0.40), A.from, A.to, { y: () => L }); run('metal', round(back + 0.62, L + 4.5, 0.028, 8), A.from, A.to, { round: true })
  // Ladders that roll along a rail.
  for (const [s, a] of [[mid - 9.4, 0.17], [mid + 9.9, 0.17]] as const) { for (const x of [-0.24, 0.24]) put('metal', box(0.05, 4.6, 0.09, 0.008), s + x, L + 2.27, back + 1.02, { rx: a }); for (let i = 0; i < 13; i++) { const y = 0.35 + i * 0.34; put('metal', box(0.46, 0.03, 0.11, 0.005), s, L + y, back + 1.02 - (y - 2.27) * Math.tan(a)) } }
  // The places where the three installations stand, let into the floor.
  for (const [x, rad] of [[-7.5, 2.0], [0, 1.35]] as const) { const d = x ? -5.4 : -4.9; put('dark', cylinder(rad + 0.22, 0.10, 56, 0.03), mid + x, L + 0.05, d); put('metal', ring(rad + 0.10, 0.06, 0.13, 72), mid + x, L + 0.075, d) }
  put('dark', cylinder(0.12, 0.62, 20, 0.02), mid - 7.5, L + 0.35, -5.4); put('metal', cylinder(1.75, 0.05, 56, 0.015), mid - 7.5, L + 0.62, -5.4, { tint: 0xc0c8c4 }); put('metal', cylinder(0.10, 2.0, 18, 0.02), mid - 7.5, L + 1.5, -5.4); put('dark', cylinder(0.34, 0.10, 24, 0.02), mid - 7.5, L + 2.25, -5.4)
  put('dark', lathe([[0, 0], [0.85, 0], [0.80, 0.14], [0.42, 0.26], [0.36, 0.60], [0.55, 0.74], [0.56, 0.82], [0.48, 0.84], [0, 0.80]], 40), mid, L + 0.10, -4.9)
  // A table for a spreadsheet, tipped towards whoever stands in front.
  const T = { x: 7.4, d: -5.2, tilt: 0.30 }; for (const x of [-1.75, 1.75]) for (const [z, t] of [[-1.0, 1.02], [1.0, 0.42]] as const) put('metal', box(0.09, t, 0.09, 0.01), mid + T.x + x, L + t / 2, T.d + z); put('dark', box(4.0, 0.12, 2.5, 0.03), mid + T.x, L + 0.76, T.d, { rx: T.tilt, tint: 0x7a8482 }); put('metal', box(4.06, 0.05, 0.05, 0.01), mid + T.x, L + 0.42, T.d + 1.22, { rx: T.tilt })
  // The desk of whoever looked after it, and the plate over everything that says what this was.
  put('metal', box(1.3, 0.06, 0.62, 0.014), mid, L + 0.98, -2.35, { rx: 0.18 }); for (const x of [-0.52, 0.52]) put('dark', box(0.10, 0.94, 0.42, 0.02), mid + x, L + 0.47, -2.42); put('dark', box(1.0, 0.60, 0.06, 0.01), mid, L + 0.52, -2.55, { tint: 0x5a6464 }); put('steel', lathe([[0, 0], [0.19, 0], [0.21, 0.07], [0.13, 0.10], [0.10, 0.06], [0, 0.05]], 28), mid, L + 1.01, -2.35, { rx: 0.18, tint: 0xd8e0dc })
  put('dark', box(12.6, 0.92, 0.16, 0.03), mid, L + 6.28, -4.2, { tint: 0x7a8482 }); put('dark', box(7.6, 0.60, 0.14, 0.03), mid, L + 5.38, -4.16, { tint: 0x7a8482 }); for (const x of [-5.6, 5.6]) put('metal', cylinder(0.022, 1.0, 8, 0), mid + x, A.ceil - 0.2, -4.2); for (const x of [-3.4, 3.4]) put('metal', cylinder(0.018, 0.6, 8, 0), mid + x, L + 5.8, -4.16)
  // Thin posts for the pages of the dashboard.
  for (const x of [-3.72, -1.76, 1.76, 3.72]) { put('metal', box(0.05, 4.75, 0.05, 0.006), mid + x, L + 2.37, Math.abs(x) > 2 ? -6.02 : -6.98); put('dark', box(0.34, 0.05, 0.34, 0.01), mid + x, L + 0.025, Math.abs(x) > 2 ? -6.02 : -6.98) }
  // Shelves on rails stand in front of it all until somebody moves them; these are the rails.
  for (const d of [-3.0, -3.7]) run('metal', bar5(d - 0.025, d + 0.025, -0.01, 0.012), A.from + 0.4, A.to - 0.4, { y: () => L })
  for (let i = 0; i < 40; i++) w.paper(r.range(A.from + 0.6, A.to - 0.6), L + 0.005, r.range(-3.6, 5), 0.03); w.carton(A.from + 1.6, L, -2.9, 0.3); w.carton(A.from + 2.2, L, -3.4, -0.4); w.carton(A.to - 1.8, L, -2.8, 0.6); void at; void batch
}

/** The way on: glass on one side, and a pair of doors with light behind them. */
function corridor(k: Kit, w: Work) {
  const { put, run, r } = k, A = CORRIDOR.from, B = GATE, back = BACK.corridor, h = CORRIDOR.ceil - L
  run('marble', [[back, 0], [FRONT, 0]], A, B + 0.25, { open: true, y: () => L, tint: 0xd0d8d6 }); run('ceiling', [[FRONT, h], [back, h]], A, B + 0.25, { open: true, y: () => L })
  run('concrete', bar5(back - 0.3, back + 0.05, 0, 0.32), A, B, { y: () => L, tint: pale }); run('dark', bar5(back - 0.3, back + 0.05, h - 0.35, h), A, B, { y: () => L })
  const n = 7, each = (B - A) / n; for (let i = 0; i < n; i++) { const s = A + (i + 0.5) * each; put('concrete', box(0.26, h, 0.40, 0.02), s - each / 2, L + h / 2, back + 0.02, { tint: pale }); w.pane(s, L + h / 2, back - 0.10, each - 0.26, h - 0.68, i === 3 ? 2 : 1); put('dark', box(each - 0.2, 0.05, 0.08, 0.006), s, L + 2.35, back - 0.08) }
  run('metal', round(back + 0.35, L + 1.02, 0.03, 8), A + 0.2, B - 0.4, { round: true }); for (let i = 0; i <= 8; i++) put('metal', box(0.04, 1.0, 0.04, 0.004), A + 0.3 + i * (B - A - 0.8) / 8, L + 0.5, back + 0.35)
  for (let i = 0; i < 5; i++) for (const d of [-3.0, 1.6, 6.4, 11.2, 16.0, 20.8]) w.light(A + 1.3 + i * 2.4, L + h - 0.012, d, 1.16, 0.56, 'corridor', { lamp: d === 1.6, bad: i === 3 ? 0.5 : 0.04 })
  for (const s of [627.4, 631.6]) { put('metal', box(1.5, 0.06, 0.42, 0.012), s, L + 0.45, -4.3); for (const x of [-0.6, 0.6]) put('dark', box(0.06, 0.43, 0.36, 0.006), s + x, L + 0.215, -4.3) } w.plant(625.2, L, -4.5, 1.5); for (let i = 0; i < 16; i++) w.paper(r.range(A + 0.4, B - 0.6), L + 0.005, r.range(-3.4, 5), 0.03); w.carton(629.9, L, -4.0, 0.4)
}

/** Towers for the windows of this chapter, where the last one had none. */
export function beyond5(path: Path, others: House[]): House[] {
  const r = rng(515), list: House[] = [577.5, 592.5, 607, 622, 637].map((s, i) => { const h = [58, 40, 66, 47, 62][i]!; return { m: path.frame(s, Y + h / 2 - 6, [-31, -33, -30, -32, -31][i]!), w: [13.4, 13, 12.4, 13.4, 13][i]!, h, d: 12, style: ([2, 1, 0, 0, 1] as const)[i]!, lit: [0.52, 0.52, 0.5, 0.62, 0.62][i]!, wash: [0x35d6c8, 0xffab4a, 0x9fdcff, 0xff5a36, 0xffab4a][i]!, washed: 0.42, seed: [0.13, 0.30, 0.66, 0.492, 0.64][i]! } }), hold = Array.from({ length: 62 }, (_, i) => path.point(520 + i * 2.5)), spot = (h: House) => new THREE.Vector3().setFromMatrixPosition(h.m).setY(0)
  for (let i = 0; i < 900 && list.length < 46; i++) {
    const s = r.range(548, 672), d = -25 - r() ** 1.5 * 125, w = r.range(9, 18), z = r.range(9, 16), h = r.range(26, 64) + Math.max(0, -d - 60) * 0.3, m = path.frame(Math.min(s, 640), Y + h / 2 - 6, d, r.range(-0.1, 0.1)); if (s > 640) m.multiply(new THREE.Matrix4().setPosition(s - 640, 0, 0))
    const at = new THREE.Vector3().setFromMatrixPosition(m).setY(0), size = Math.hypot(w, z) / 2
    if (hold.some((q) => q.distanceTo(at) < 20 + size) || [...others, ...list].some((o) => spot(o).distanceTo(at) < size + Math.hypot(o.w, o.d) / 2 - 1)) continue
    list.push({ m, w, h, d: z, style: r.pick([1, 1, 2, 0] as const), lit: r.range(0.30, 0.55), wash: r.pick([0xff5a36, 0xffab4a, 0x35d6c8, 0x9fdcff]), washed: r.range(0.22, 0.46), seed: r() })
  }
  return list
}

