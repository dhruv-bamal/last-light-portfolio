import * as THREE from 'three'
import { lerp } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Materials } from '../../engine/materials'
import { box, cable, cylinder, lathe, limb, type P2, ring, rubble, sphere, tube } from '../geometry'
import { HALF, type Kit, kit } from '../kit'
import { lattice, stick, whole } from '../parts'
import type { Path } from '../path'
import { detail8 } from './detail'
import { APRON, ARM, CLIMB, DUCT, EDGE, HIGH, LEVEL8, PAD, PADS, SHIP, STUB, TOWER, TRENCH, WALK } from './layout'
import { buildHatch, buildShip, DOOR8, loose, on } from './ship'

const L = LEVEL8, iron = 0x8f8c88, rust = 0x9a6446, red = 0xa8543a, white = 0xd6ccbc, pale = 0xb8ada0
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Something that swings back when the ship leaves: where it hangs, which way it points while it waits, and how far it turns. */
export interface Swing { group: THREE.Group; at: THREE.Matrix4; turn: number; after: number }
export interface Set8 {
  group: THREE.Group; ship: THREE.Group; hatch: THREE.Group; arms: Swing[]
  /** Heads of the floodlights, in the world. */
  floods: THREE.Vector3[]
  /** Warning lights, and places where something cold leaks. */
  beacons: THREE.Vector3[]; vents: THREE.Vector3[]
  /** Small lamps along the way. */
  bulbs: THREE.Vector3[]
}
type Out = Pick<Set8, 'floods' | 'beacons' | 'vents' | 'bulbs'>
export const BOARD = { s: 921.4, y: L + 2.55, d: -2.5, w: 3.5, h: 2.3 }

export function* buildSite(materials: Materials, path: Path): Steps<Set8> {
  const k = kit(materials, path, 8080), out: Out = { floods: [], beacons: [], vents: [], bulbs: [] }
  apron(k)
  yield
  tanks(k, out)
  yield
  pad(k)
  yield
  walkway(k, out)
  yield
  yield* tower(k, out)
  masts(k, out)
  yield
  mount(k, out)
  yield
  yard(k, out)
  yield
  far(k)
  yield
  yield* detail8(k)
  yield
  const stand = (o: THREE.Object3D) => o.applyMatrix4(path.frame(SHIP.s, SHIP.foot, 0)), ship = yield* buildShip(materials, path), hatch = yield* buildHatch(materials, path)
  stand(ship)
  ship.add(hatch)
  const arms = [yield* gangway(materials, path), yield* umbilical(materials, path, 11.6, -5.2, 0.45), yield* umbilical(materials, path, 18.2, -5.2, 0.8)]
  return { group: yield* k.batch.pieces(), ship, hatch, arms, ...out }
}

/** Concrete at the end of the ridge, as thick as a house, with joints where the slabs meet. */
function apron(k: Kit) {
  const { put, run, r, debris } = k, back = -17.5, near = 46, mid = (back + near) / 2, wide = near - back
  put('concrete', box(EDGE - APRON, 16, wide, 0.12), (APRON + EDGE) / 2, L - 8.03, mid, { tint: 0x7f756b })
  // The retaining wall: piers, the joints of its slabs, and where rain comes through.
  for (let d = back + 1.5; d < 30; d += 4.3) { put('concrete', box(0.7, 15, 0.9, 0.08), EDGE + 0.2, L - 8.4, d, { tint: 0x8a7f73 }); put('concrete', box(1.1, 0.5, 1.3, 0.06), EDGE + 0.2, L - 0.75, d, { tint: 0x968a7d }); put('dark', box(0.03, 5.5, 0.7, 0), EDGE + 0.012, L - 4.2, d + 2.0, { tint: 0x5b4a3c }) } for (const y of [2.4, 4.8, 7.2, 9.6]) put('dark', box(0.03, 0.07, wide - 1, 0), EDGE + 0.014, L - y, mid, { tint: 0x4a4038 })
  run('paving', [[back + 0.2, 0], [near, 0]], APRON, EDGE - 0.05, { open: true, y: () => L, tint: 0xc0b4a4 })
  put('concrete', box(0.5, 0.14, wide, 0.03), APRON, L - 0.05, mid, { tint: pale }); put('concrete', box(0.7, 0.42, -2.0 - back, 0.05), EDGE - 0.4, L + 0.18, (back - 2.0) / 2, { tint: pale }); put('concrete', box(0.7, 0.42, near - 2.0, 0.05), EDGE - 0.4, L + 0.18, (near + 2.0) / 2, { tint: pale })
  for (const d of [-13, -8.4, -4.2, 4.2, 8.4, 13, 18, 24]) put('dark', box(EDGE - APRON - 1, 0.006, 0.06, 0), (APRON + EDGE) / 2, L + 0.003, d, { tint: 0x4d4740 })
  for (const s of [891.6, 900.8, 904.6]) put('dark', box(0.06, 0.006, wide - 1, 0), s, L + 0.003, mid, { tint: 0x4d4740 })
  // Painted once: a line to follow, and stripes where the ground ends.
  for (let s = APRON + 1; s < EDGE - 2; s += 2.1) if (s < DUCT.from - 1.4 || s > DUCT.to + 0.2) put('accent', box(1.2, 0.008, 0.12, 0), s + 0.6, L + 0.004, -1.6, { tint: 0xffe2b0 })
  for (let d = -12; d < 22; d += 1.3) put('accent', box(0.62, 0.008, 0.62, 0), EDGE - 1.35, L + 0.004, d, { ry: 0.6, tint: 0xffe2b0 })
  // The duct. Under the way the pipes run inside it, beside the way its lids are gone.
  const D = DUCT, w = D.to - D.from, m = (D.from + D.to) / 2, h = D.top - L
  put('concrete', box(w, h, 5.2, 0.06), m, L + h / 2, 0, { tint: pale }); put('metal', box(w - 0.5, 0.03, 4.4, 0.006), m, D.top - 0.012, 0, { tint: 0x9c968a })
  for (const e of [-1, 1]) put('concrete', box(0.24, h, 11.4, 0.04), m + e * (w / 2 - 0.12), L + h / 2, -8.2, { tint: 0xa79c8e })
  for (const e of [-1, 1]) put('concrete', box(0.24, h, near - 2.6, 0.04), m + e * (w / 2 - 0.12), L + h / 2, (near + 2.6) / 2, { tint: 0xa79c8e })
  for (const [x, rad, tint] of [[-0.55, 0.26, white], [0.05, 0.20, 0xb9a27a], [0.55, 0.24, white]] as const) for (const [d0, d1] of [[-13.6, -2.5], [2.5, 34]] as const) { put('enamel', cylinder(rad, d1 - d0, 16, 0), m + x, L + 0.46, (d0 + d1) / 2, { rx: HALF, tint }); for (let d = d0 + 1; d < d1; d += 3.4) put('steel', ring(rad + 0.03, 0.07, 0.10, 18), m + x, L + 0.46, d, { rx: HALF, tint: iron }) }
  debris(APRON + 1, EDGE - 1, L, -3.6, 5.6, 34, 0.07); debris(APRON + 1, EDGE - 1, L, 6, 16, 26, 0.1)
  // Bollards, a barrier that nobody lowers any more, and what the last crew left at the gate.
  for (const d of [-3.2, 3.2, 5.2, -5.2]) { put('concrete', cylinder(0.17, 0.8, 14, 0.04), APRON + 1.2, L + 0.4, d, { tint: pale }); put('accent', cylinder(0.175, 0.16, 14, 0.01), APRON + 1.2, L + 0.62, d, { tint: 0xffe2b0 }) }
  { const q = whole(k, 902.6, L, -5.4, 0.18); q('enamel', box(1.0, 2.5, 1.0, 0.04), 0, 1.25, 0, { tint: 0xb9b0a0 }); q('dark', box(0.72, 0.9, 0.04, 0.01), 0, 1.7, 0.5, { tint: 0x3c4244 }); q('metal', box(1.3, 0.09, 1.3, 0.02), 0, 2.54, 0, { tint: 0xa9a296 }); q('accent', box(4.6, 0.10, 0.06, 0.01), 2.1, 3.1, 0.2, { rz: 1.02, tint: 0xffffff }) }
  for (const [s, d, ry] of [[899.6, -4.6, 0.2], [900.9, -4.9, -0.3], [904.4, 5.6, 0.9]] as const) box8(k, s, L, d, ry, r.range(0.8, 1.1))
}
/** A transport case, as they stand around on every site. */
function box8(k: Kit, s: number, y: number, d: number, ry: number, size = 1) {
  const q = whole(k, s, y, d, ry), w = 1.05 * size, h = 0.68 * size, z = 0.72 * size
  q('enamel', box(w, h, z, 0.03), 0, h / 2 + 0.05, 0, { tint: 0x9a9f8c }); for (const x of [-0.36, 0.36]) q('metal', box(0.07, h + 0.03, z + 0.03, 0.01), x * size, h / 2 + 0.05, 0, { tint: 0x87837a }); for (const x of [-0.4, 0.4]) q('rubber', box(0.12, 0.06, z, 0.01), x * size, 0.03, 0)
}

/** What it drinks: two round tanks, cold enough to smoke. */
function tanks(k: Kit, out: Out) {
  const { put, batch, p } = k, R = 3.1
  for (const [i, s] of [[0, 893.4], [1, 902.2]] as const) {
    const d = -12.6, y = L + 5.0, q = whole(k, s, L, d)
    q('hull', sphere(R, 40, 26), 0, 5.0, 0, { tint: i ? 0xe0d6c6 : 0xece3d4 }); q('trim', ring(R + 0.02, 0.05, 0.42, 48), 0, 5.0, 0, { tint: 0xffffff }); q('metal', ring(R + 0.32, 0.5, 0.05, 48), 0, 5.6, 0, { tint: 0xa09a8e })
    for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2 + 0.2, c = Math.cos(a), z = Math.sin(a); batch.add('steel', stick(p(s + c * (R + 0.35), L, d + z * (R + 0.35)), p(s + c * R * 0.92, y + 0.2, d + z * R * 0.92), 0.11, 8), null, { s, tint: white }); const b = a + Math.PI / 4; if (j % 2) batch.add('steel', stick(p(s + c * (R + 0.34), L + 0.3, d + z * (R + 0.34)), p(s + Math.cos(b) * (R + 0.1), y - 1.4, d + Math.sin(b) * (R + 0.1)), 0.035), null, { s, tint: iron }) }
    for (let j = 0; j < 26; j++) { const a = (j / 26) * Math.PI * 2; q('steel', cylinder(0.018, 0.9, 5, 0), Math.cos(a) * (R + 0.52), 6.05, Math.sin(a) * (R + 0.52), { tint: iron }) } q('steel', ring(R + 0.52, 0.035, 0.035, 48, 0.005), 0, 6.5, 0, { tint: iron })
    q('steel', cylinder(0.14, 1.0, 12, 0.02), 0, 8.4, 0, { tint: iron }); q('dark', cylinder(0.26, 0.10, 14, 0.02), 0, 8.95, 0); out.vents.push(p(s, L + 9.0, d))
    const c = DUCT.from + 1.2 + (i ? 0.55 : -0.55); batch.add('enamel', tube([p(s, L + 1.9, d), p(s, L + 0.8, d), p(lerp(s, c, 0.4), L + 0.46, d + 0.4), p(c, L + 0.46, d + 0.6), p(c, L + 0.46, d + 1.2)], 0.22, 14, 8), null, { s, tint: white })
  }
  // A bridge between them, with a stair up from the ground.
  put('metal', box(4.6, 0.06, 0.9, 0.01), 897.8, L + 5.6, -12.6, { tint: 0xa09a8e }); for (const e of [-0.44, 0.44]) for (const h of [0.5, 0.95]) put('steel', cylinder(0.018, 3.2, 5, 0), 897.8, L + 5.6 + h, -12.6 + e, { rz: HALF, tint: iron })
  for (let i = 0; i < 20; i++) put('metal', box(0.26, 0.04, 0.8, 0.005), 893.9 + i * 0.23, L + 0.28 + i * 0.265, -8.8, { tint: 0x9a9488 }); for (const z of [-9.2, -8.4]) batch.add('steel', stick(p(893.7, L + 0.1, z), p(898.4, L + 5.5, z), 0.05, 6), null, { s: 896, tint: iron }); put('metal', box(1.0, 0.06, 4.0, 0.01), 898.7, L + 5.58, -10.4, { tint: 0xa09a8e })
}

/** The pad: a field of concrete lower down, cut open under the ship. */
function pad(k: Kit) {
  const { put, r, debris } = k, near = 46, a = PADS.from, b = PADS.to, z = PADS.back, T = TRENCH, thick = 15, y = PAD - thick / 2, tint = 0xa89c8f
  const slab = (s0: number, s1: number, d0: number, d1: number) => { put('concrete', box(s1 - s0, thick, d1 - d0, 0.12), (s0 + s1) / 2, y - 0.02, (d0 + d1) / 2, { tint }); put('pad', box(s1 - s0 - 0.3, 0.04, d1 - d0 - 0.3, 0.01), (s0 + s1) / 2, PAD - 0.02, (d0 + d1) / 2, { tint: 0xc4b6a8 }) }
  slab(a, T.from, z, near); slab(T.to, b, z, near); slab(T.from, T.to, T.front, near)
  // The deflector: flames meet it under the ship, and leave by the back.
  put('concrete', box(T.to - T.from, 1.2, 21, 0.05), SHIP.s, PAD - 3.9, -1.2, { rx: -0.30, tint: 0x6b5f56 }); put('concrete', box(T.to - T.from, 2, 30, 0.05), SHIP.s, T.deep - 1.0, -24, { tint: 0x5e544c })
  for (const s of [T.from - 0.35, T.to + 0.35]) { put('concrete', box(0.7, 0.34, T.front - z, 0.04), s, PAD + 0.15, (T.front + z) / 2, { tint: pale }); for (let d = z + 1; d < T.front; d += 1.5) put('accent', box(0.72, 0.012, 0.7, 0), s, PAD + 0.325, d, { tint: 0xffe2b0 }) }
  for (let s = a + 6; s < b; s += 6) if (s < T.from - 1 || s > T.to + 1) put('dark', box(0.07, 0.008, near - z - 1, 0), s, PAD + 0.004, (near + z) / 2, { tint: 0x5a524a })
  for (let d = z + 6; d < near; d += 6) for (const [s0, s1] of [[a, T.from], [T.to, b]] as const) put('dark', box(s1 - s0 - 1, 0.008, 0.07, 0), (s0 + s1) / 2, PAD + 0.004, d, { tint: 0x5a524a })
  // Black from everything that ever left from here.
  for (const [rad, dark] of [[8.2, 0x4e443d], [11.5, 0x83776b]] as const) for (const e of [-1, 1]) put('dark', lathe([[rad * 0.55, 0], [rad, 0]].reverse() as P2[], 26, { from: e < 0 ? 2.15 : -0.98, to: e < 0 ? 4.13 : 0.98 }), SHIP.s, PAD + (rad > 9 ? 0.010 : 0.016), 0, { tint: dark })
  put('accent', ring(16, 0.34, 0.014, 90, 0), SHIP.s, PAD + 0.012, 0, { tint: 0xffe2b0 }); put('enamel', ring(17, 0.16, 0.014, 90, 0), SHIP.s, PAD + 0.012, 0, { tint: 0xffffff })
  // Rails for the carrier that brought the ships.
  for (const d of [-13.4, -10.8, -4.4, -1.8]) put('steel', box(b - T.to - 4, 0.10, 0.16, 0.01), (T.to + b) / 2 + 1, PAD + 0.05, d - 9, { tint: 0x8f7f72 })
  debris(a + 1, T.from - 2, PAD, -20, 16, 60, 0.16); debris(T.to + 2, b - 2, PAD, -26, 16, 60, 0.16)
  // Its edge has crumbled.
  for (let i = 0; i < 26; i++) { const s = a + r.range(0.1, 0.6), d = r.range(-30, 24); put('concrete', rubble(r.range(0.5, 1.3), r), s, PAD - r.range(0.5, 1.4), d, { ry: r() * 6, rz: r(), tint: 0x857a6e }) }
}

/** The way across: grating on trestles, and a piece of it that fell. */
function walkway(k: Kit, out: Out) {
  const { put, run, batch, p, r } = k, W = 1.3, up = (s: number) => (s < CLIMB.from ? L : lerp(L, HIGH, Math.min(1, (s - CLIMB.from) / (CLIMB.to - CLIMB.from))))
  const deck = (s0: number, s1: number) => {
    run('metal', [[-W, 0], [W, 0]], s0, s1, { open: true, y: up, tint: 0xaaa294 }); for (const e of [-1, 1]) run('steel', [[e * W + 0.05, 0.05], [e * W + 0.05, -0.34], [e * W - 0.05, -0.34], [e * W - 0.05, 0.05]], s0, s1, { y: up, tint: rust }); run('dark', [[W, -0.10], [-W, -0.10]], s0, s1, { open: true, y: up, tint: 0x5a544c })
    for (let s = s0 + 0.15; s < s1; s += 0.62) put('dark', box(0.035, 0.012, W * 2 - 0.1, 0), s, up(s) + 0.004, 0, { tint: 0x59534b })
    // A rail behind; in front only a kerb, so the robot is always seen.
    const posts: number[] = []; for (let s = s0 + 0.2; s < s1; s += 1.55) posts.push(s)
    posts.forEach((s, i) => { put('steel', cylinder(0.026, 1.0, 7, 0), s, up(s) + 0.5, -W, { tint: iron }); const n = posts[i + 1]; if (n) for (const h of [0.52, 0.98]) batch.add('steel', stick(p(s, up(s) + h, -W), p(n, up(n) + h, -W), 0.021), null, { s, tint: iron }) })
  }
  deck(STUB.from - 0.4, STUB.to - 0.1); deck(WALK.from + 0.1, CLIMB.to + 0.1)
  // The torn ends, bent down.
  for (const [s, e] of [[STUB.to, 1], [WALK.from, -1]] as const) for (const d of [-1.28, -0.6, 0.1, 0.75, 1.28]) { const long = r.range(0.25, Math.abs(d) < 1 ? 0.3 : 1.3); batch.add('steel', tube([p(s - e * 0.3, L - 0.16, d), p(s + e * long * 0.45, L - 0.20, d), p(s + e * long, L - 0.30 - long * 0.5, d + r.range(-0.12, 0.12))], Math.abs(d) > 1 ? 0.05 : 0.022, 7, 5), null, { s, tint: rust }) }
  { const q = whole(k, 914.2, L - 7.2, 1.2, 0.35, 0.18, -1.12); q('metal', box(5.0, 0.07, 2.6, 0.01), 0, 0, 0, { tint: 0x8f877a }); for (const z of [-1.3, 1.3]) { q('steel', box(5.1, 0.36, 0.10, 0.01), 0, -0.12, z, { tint: rust }); for (let x = -2.2; x < 2.4; x += 1.5) q('steel', cylinder(0.026, 1.0, 6, 0), x, 0.5, z, { tint: iron }) } }
  // Trestles down to the pad.
  for (const s of [919.0, 924.6, 929.8]) { const y = up(s) - 0.34, legs = [[-1, -1.7], [1, -1.7], [1, 1.7], [-1, 1.7]] as const; for (const [x, z] of legs) batch.add('steel', stick(p(s + x * 0.9, PAD, z * 1.15), p(s + x * 0.35, y, z * 0.72), 0.10, 7), null, { s, tint: rust }); for (const h of [0.33, 0.66]) { const Y = lerp(PAD, y, h), x = lerp(0.9, 0.35, h), z = 1.7 * lerp(1.15, 0.72, h); for (const [a, b] of [[[-x, -z], [x, -z]], [[-x, z], [x, z]], [[-x, -z], [-x, z]], [[x, -z], [x, z]]] as const) batch.add('steel', stick(p(s + a[0]!, Y, a[1]!), p(s + b[0]!, Y, b[1]!), 0.045), null, { s, tint: rust }) } for (const z of [-1, 1]) batch.add('steel', stick(p(s - 0.9, PAD + 0.1, z * 1.95), p(s + 0.6, lerp(PAD, y, 0.66), z * 1.45), 0.035), null, { s, tint: iron }); put('concrete', box(3.0, 0.5, 5.2, 0.05), s, PAD + 0.2, 0, { tint: pale }) }
  // The board with the departures, and small lamps along the rail.
  { const q = whole(k, BOARD.s, BOARD.y, BOARD.d - 0.09); q('dark', box(BOARD.w + 0.24, BOARD.h + 0.24, 0.14, 0.03), 0, 0, 0, { tint: 0x5b5a56 }); for (const x of [-1.5, 1.5]) { q('steel', box(0.11, 3.0, 0.11, 0.012), x, -1.6, -0.06, { tint: iron }); q('steel', box(0.09, 0.09, 1.2, 0.01), x, -2.75, 0.5, { tint: iron }) } q('metal', box(BOARD.w + 0.4, 0.06, 0.5, 0.01), 0, BOARD.h / 2 + 0.16, 0.12, { tint: 0x9a9488 }) }
  for (const s of [909.2, 917.4, 926.6, 930.0]) { put('steel', cylinder(0.03, 2.3, 8, 0), s, up(s) + 1.15, -W - 0.12, { tint: iron }); put('dark', box(0.22, 0.12, 0.42, 0.03), s, up(s) + 2.32, -W + 0.06, { tint: 0x64605a }); out.bulbs.push(p(s, up(s) + 2.22, -W + 0.12)) }
}

/** The service tower: nine floors of steel around a lift that stopped at the top. */
function* tower(k: Kit, out: Out): Steps {
  const { put, batch, p, run } = k, T = TOWER, a = T.from + 0.5, b = T.to - 0.4, z0 = T.back + 0.4, z1 = T.front - 0.4, floors = 8, each = 4.05, mid = (a + b) / 2, zm = (z0 + z1) / 2, y = (i: number) => HIGH + (i - 1) * each, top = y(floors)
  const paint = (i: number) => (i % 2 ? red : white)
  for (let i = -1; i < floors; i++) {
    const y0 = i < 0 ? PAD : y(i), y1 = y(i + 1), h = y1 - y0, m = (y0 + y1) / 2; if (h < 0.3) continue
    for (const s of [a, b]) for (const d of [z0, z1]) put('steel', box(0.40, h, 0.40, 0.03), s, m, d, { tint: paint(i) })
    for (const d of [z0, z1]) { put('steel', box(b - a, 0.30, 0.24, 0.02), mid, y1, d, { tint: paint(i) }); if (i !== 0 || d === z0) for (const [u, v] of [[a, b], [b, a]] as const) batch.add('steel', stick(p(u, y0 + 0.1, d), p(v, y1 - 0.1, d), 0.055, 6), null, { s: mid, tint: paint(i) }) }
    for (const s of [a, b]) { put('steel', box(0.24, 0.30, z1 - z0, 0.02), s, y1, zm, { tint: paint(i) }); batch.add('steel', stick(p(s, y0 + 0.1, z0), p(s, y1 - 0.1, z1), 0.055, 6), null, { s: mid, tint: paint(i) }) }
    // A floor of grating with a hole for the stairs, a rail, and pipes that go on up.
    if (i >= 0) { put('metal', box(b - a - 0.4, 0.06, 4.6, 0.01), mid, y0 + 0.05, z1 - 2.4, { tint: 0x948d80 }); for (const h2 of [0.5, 1.0]) if (i > 1) { put('steel', cylinder(0.022, b - a, 5, 0), mid, y0 + h2, z1 + 0.05, { rz: HALF, tint: iron }); put('steel', cylinder(0.022, 4.4, 5, 0), b + 0.05, y0 + h2, z1 - 2.3, { rx: HALF, tint: iron }) } }
    if (i >= 0) { const e = i % 2 ? 1 : -1, n = 12; for (let j = 0; j < n; j++) put('metal', box(0.30, 0.04, 0.8, 0.004), mid + e * (-2.3 + (j / (n - 1)) * 4.6), y0 + 0.2 + (j / (n - 1)) * (each - 0.3), z0 + 1.0, { tint: 0x9a9386 }); for (const z of [0.6, 1.4]) batch.add('steel', stick(p(mid - e * 2.45, y0 + 0.05, z0 + z), p(mid + e * 2.45, y1, z0 + z), 0.05, 5), null, { s: mid, tint: iron }) }
    yield
  }
  for (const [x, w, tint] of [[0.5, 0.16, 0xc8bda9], [0.95, 0.11, 0xb09a72], [1.3, 0.13, 0xc8bda9]] as const) put('enamel', cylinder(w, top - PAD, 12, 0), b - x, (PAD + top) / 2, z1 + 0.36, { tint })
  for (let Y = PAD + 2; Y < top; Y += 4.05) put('steel', box(1.4, 0.08, 0.3, 0.01), b - 0.9, Y, z1 + 0.28, { tint: iron })
  // The lift, in its own shaft.
  for (const s of [a + 1.0, a + 3.0]) for (const d of [z1 - 0.7, z1 - 2.7]) put('steel', box(0.10, top - PAD, 0.10, 0.01), s, (PAD + top) / 2, d, { tint: 0x7e7468 })
  put('panel', box(1.8, 2.5, 1.8, 0.04), a + 2.0, y(5) + 1.4, z1 - 1.7, { tint: 0xc7a26a }); put('dark', box(1.1, 1.1, 0.04, 0.01), a + 2.0, y(5) + 1.75, z1 - 0.78, { tint: 0x33383a })
  // The deck in front of it, on the level of the way.
  run('metal', [[z1 - 0.2, 0], [1.5, 0]], CLIMB.to, ARM.from - 0.25, { open: true, y: () => HIGH, tint: 0xa9a193 }); run('steel', [[1.55, 0.05], [1.55, -0.34], [1.45, -0.34], [1.45, 0.05]], CLIMB.to, ARM.from - 0.25, { y: () => HIGH, tint: rust }); run('dark', [[1.5, -0.12], [z1 - 0.2, -0.12]], CLIMB.to, ARM.from - 0.25, { open: true, y: () => HIGH, tint: 0x5a544c })
  for (let s = CLIMB.to + 0.3; s < ARM.from - 0.3; s += 0.62) put('dark', box(0.035, 0.012, 1.6 - z1, 0), s, HIGH + 0.004, (z1 + 1.4) / 2, { tint: 0x59534b })
  for (const s of [CLIMB.to + 0.5, 935.4, ARM.from - 0.7]) { put('steel', box(0.26, HIGH - PAD - 0.3, 0.26, 0.02), s, (HIGH + PAD) / 2 - 0.15, 1.3, { tint: red }); put('steel', box(0.2, 0.26, 1.4 - z1, 0.02), s, HIGH - 0.42, (z1 + 1.4) / 2, { tint: rust }); batch.add('steel', stick(p(s, PAD + 1, 1.3), p(s, HIGH - 0.5, z1), 0.05), null, { s, tint: iron }) }
  // Where one waits: a bench, somebody's helmet, lockers with one door open.
  { const q = whole(k, 933.4, HIGH, z1 + 0.42); q('metal', box(2.2, 0.06, 0.46, 0.012), 0, 0.46, 0, { tint: 0xa39c8e }); for (const x of [-0.85, 0.85]) q('steel', box(0.07, 0.44, 0.40, 0.01), x, 0.22, 0, { tint: iron }); q('enamel', sphere(0.17, 20, 14), 0.62, 0.65, 0.02, { tint: 0xf0e8da }); q('dark', lathe([[0.176, -0.075], [0.176, 0.075]], 12, { from: 0.5, to: 2.5 }), 0.62, 0.655, 0.02, { tint: 0x3a2f2a }); q('steel', ring(0.13, 0.03, 0.04, 20), 0.62, 0.505, 0.02, { tint: iron }) }
  for (let i = 0; i < 4; i++) { const q = whole(k, 935.6 + i * 0.52, HIGH, z1 + 0.30); q('enamel', box(0.48, 1.9, 0.46, 0.015), 0, 0.98, 0, { tint: [0xa9a48f, 0x9fa396, 0xb0a183, 0xa9a48f][i]! }); q('dark', box(0.2, 0.05, 0.01, 0), 0, 1.6, 0.235, { tint: 0x494743 }); if (i === 2) q('enamel', box(0.46, 1.84, 0.02, 0.005), 0.36, 0.98, 0.42, { ry: -1.1, tint: 0xb0a183 }) }
  yield
  // The crane on top, its hook over the ship, and a rod against lightning.
  { const q = whole(k, mid, top, zm); q('steel', box(2.2, 2.6, 2.2, 0.05), 0, 1.4, 0, { tint: red }); q('enamel', box(1.9, 1.5, 2.0, 0.05), -1.6, 3.2, 1.2, { tint: 0xc7a26a }); q('dark', box(1.3, 0.8, 0.05, 0.01), -1.6, 3.4, 2.22, { tint: 0x2f3638 }); q('concrete', box(2.2, 1.6, 1.8, 0.05), -7.4, 3.4, 0, { tint: pale }); lattice(q, 11, 1.3, 0.2, 7, 0.028, white); q('steel', cylinder(0.02, 3.4, 6, 0), 0, 12.4, 0, { tint: iron }) }
  const jy = top + 3.4, at = (s: number, i: number) => (i === 0 ? p(s, jy + 1.1, zm) : p(s, jy, zm + (i === 1 ? -0.62 : 0.62)))
  for (let i = 0; i < 3; i++) batch.add('steel', stick(at(mid - 8, i), at(952.6, i), 0.075, 6), null, { s: mid, tint: red })
  for (let s = mid - 8; s < 951.5; s += 1.25) { const n = s + 1.25; for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) batch.add('steel', stick(at(s, i), at(n, j), 0.034, 4), null, { s: mid, tint: red }) }
  batch.add('steel', stick(p(mid, top + 9.6, zm), at(950, 0), 0.03, 5), null, { s: mid, tint: iron }); batch.add('steel', stick(p(mid, top + 9.6, zm), at(mid - 7.6, 0), 0.03, 5), null, { s: mid, tint: iron })
  batch.add('steel', stick(p(946.2, jy, zm), p(946.2, jy - 7.6, zm), 0.018, 5), null, { s: mid, tint: iron }); put('accent', box(0.42, 0.62, 0.3, 0.05), 946.2, jy - 7.9, zm, { tint: 0xffe2b0 }); put('steel', ring(0.2, 0.07, 0.07, 16), 946.2, jy - 8.4, zm, { rx: HALF, tint: iron }); put('steel', box(0.9, 0.3, 1.5, 0.03), 946.2, jy, zm, { tint: iron })
  out.beacons.push(p(mid, top + 14.2, zm), p(952.4, jy + 1.3, zm), p(mid - 8, jy + 1.3, zm))
  for (let i = 1; i < floors; i++) out.bulbs.push(p(b - 0.4, y(i) + 3.4, z1 + 0.1))
  out.vents.push(p(b + 0.5, y(3) + 0.6, z1 + 0.4))
}

/** The last bridge: open towards us, with a small room at its end. */
function* gangway(materials: Materials, path: Path): Steps<Swing> {
  const { k, part: q } = loose(materials, path, 810), long = ARM.to - ARM.from - 0.12, W = 1.25, room = 1.75
  q('metal', box(long + 0.4, 0.07, W * 2, 0.01), long / 2 - 0.2, -0.036, 0, { tint: 0xaaa294 }); for (const z of [-W, W]) q('steel', box(long + 0.3, 0.26, 0.10, 0.012), long / 2 - 0.15, -0.16, z, { tint: red })
  for (let x = 0.2; x < long; x += 0.62) q('dark', box(0.035, 0.012, W * 2 - 0.1, 0), x, 0.004, 0, { tint: 0x59534b })
  // A truss below carries it.
  for (const z of [-0.8, 0.8]) { k.batch.add('steel', stick(V(-0.2, -1.15, z), V(long - 0.6, -0.72, z), 0.06, 6), null, { s: 0, tint: red }); for (let x = 0; x < long - 1.2; x += 1.15) { k.batch.add('steel', stick(V(x, -0.2, z), V(x + 0.57, lerp(-1.15, -0.72, x / long), z), 0.032), null, { s: 0, tint: red }); k.batch.add('steel', stick(V(x + 0.57, lerp(-1.15, -0.72, x / long), z), V(x + 1.15, -0.2, z), 0.032), null, { s: 0, tint: red }) } }
  for (let x = 0.3; x < long - room; x += 1.3) { q('steel', cylinder(0.026, 1.0, 7, 0), x, 0.5, -W, { tint: iron }); for (const h of [0.52, 0.98]) q('steel', cylinder(0.021, 1.3, 5, 0), x + 0.65 > long - room ? long - room - 0.65 : x + 0.65, h, -W, { rz: HALF, tint: iron }) }
  // The room: its front was taken off long ago.
  const m = long - room / 2; q('hull', box(room, 2.5, 0.10, 0.02), m, 1.25, -W, { tint: 0xe4dacb }); q('hull', box(room + 0.1, 0.12, W * 2 + 0.1, 0.03), m, DOOR8 + 0.10, 0, { tint: 0xe4dacb }); q('accent', box(room + 0.12, 0.14, 0.12, 0.02), m, DOOR8 + 0.10, W, { tint: 0xffffff }); q('dark', box(0.7, 0.7, 0.05, 0.01), m, 1.5, -W + 0.06, { tint: 0x43494a })
  q('steel', box(0.09, 2.4, 0.09, 0.01), long - room + 0.05, 1.2, -W + 0.08, { tint: iron }); q('rubber', box(0.12, 0.10, W * 1.9, 0.03), long - 0.02, -0.02, 0, { tint: 0x55504a })
  yield
  return { group: yield* k.batch.pieces(), at: path.frame(ARM.from, HIGH, 0), turn: 1.35, after: 0 }
}
/** An arm that carries hoses from the tower to the ship. */
function* umbilical(materials: Materials, path: Path, high: number, d: number, after: number): Steps<Swing> {
  const { k, part: q } = loose(materials, path, 820 + high), a = Math.PI + 0.62, end = on(a, high), s0 = TOWER.to - 0.2, x = SHIP.s + end.x - s0, z = end.z - d, long = Math.hypot(x, z) - 0.25, h = 0.42
  for (const [Y, Z] of [[h, h], [h, -h], [-h, h], [-h, -h]] as const) k.batch.add('steel', stick(V(0, Y, Z), V(long - 0.5, Y, Z), 0.05, 6), null, { s: 0, tint: white })
  for (let i = 0; i < 8; i++) { const u = (i / 8) * (long - 0.5), v = ((i + 1) / 8) * (long - 0.5); for (const [A, B] of [[[h, h], [-h, h]], [[-h, -h], [h, -h]], [[h, -h], [h, h]]] as const) k.batch.add('steel', stick(V(u, A[0]!, A[1]!), V(v, B[0]!, B[1]!), 0.026), null, { s: 0, tint: white }) }
  for (const [Z, w, sag] of [[-0.2, 0.085, 0.5], [0.05, 0.06, 0.75], [0.28, 0.07, 0.35]] as const) k.batch.add('rubber', cable(V(0, -0.2, Z), V(long, 0, Z * 0.6), sag, w, 8, 16), null, { s: 0, tint: 0x4a4640 })
  q('accent', box(0.5, 0.8, 0.8, 0.06), long - 0.3, 0, 0, { tint: 0xffffff }); q('dark', cylinder(0.24, 0.3, 16, 0.03), long, 0, 0, { rz: HALF }); q('steel', cylinder(0.16, 1.5, 12, 0.02), 0, 0, 0, { tint: iron })
  yield
  return { group: yield* k.batch.pieces(), at: path.frame(s0, SHIP.foot + high, d, -Math.atan2(z, x)), turn: 1.5, after }
}

/** What the ship stands on, and what holds it down until the last moment. */
function mount(k: Kit, out: Out) {
  const { batch, p } = k, q = whole(k, SHIP.s, PAD, 0), top = SHIP.foot - 1.0 - PAD
  q('concrete', ring(5.0, 1.5, 0.8, 56, 0.06), 0, top - 0.4, 0, { tint: 0x9d9184 }); q('steel', ring(5.0, 1.6, 0.10, 56, 0.02), 0, top + 0.0, 0, { tint: rust }); q('steel', ring(4.2, 0.16, 0.5, 48, 0.02), 0, top - 0.5, 0, { tint: 0x7c6a5c })
  for (const x of [-1, 1]) for (const z of [-1, 1]) { q('concrete', box(1.5, top - 0.7, 1.9, 0.08), x * 5.0, (top - 0.7) / 2, z * 2.2, { tint: 0x9d9184 }); q('steel', box(8.6, 0.42, 0.42, 0.03), 0, top - 0.9, z * 3.4 * (x > 0 ? 1 : 0.94), { tint: rust }) }
  for (let i = 0; i < 4; i++) { const a = HALF / 2 + i * HALF, c = Math.cos(a), s = Math.sin(a); q('accent', box(0.7, 0.9, 0.62, 0.05), c * 5.62, top + 0.42, s * 5.62, { ry: -a, tint: 0xffe2b0 }); q('steel', box(0.6, 0.18, 0.3, 0.03), c * 5.3, top + 0.72, s * 5.3, { ry: -a, tint: iron }) }
  // Pipes for the water that is let in just before, and frost at the filling point.
  for (const z of [-6.4, 6.4]) { q('enamel', cylinder(0.34, 9.6, 18, 0), 0, 0.62, z, { rz: HALF, tint: 0x9aa3a0 }); for (let x = -4; x < 4.5; x += 1.6) q('steel', box(0.2, 0.16, 0.8, 0.02), x, 0.98, z - Math.sign(z) * 0.3, { rx: Math.sign(z) * -0.4, tint: iron }) }
  batch.add('enamel', tube([p(SHIP.s + 4.8, PAD + 0.62, 6.4), p(SHIP.s + 7.2, PAD + 0.62, 6.4), p(SHIP.s + 9, PAD + 0.62, 4), p(SHIP.s + 9.4, PAD + 0.5, -4), p(SHIP.s + 14, PAD + 0.5, -20), p(985, PAD + 0.5, -21)], 0.34, 14, 8), null, { s: SHIP.s + 9, tint: 0x9aa3a0 })
  out.vents.push(p(SHIP.s - 1.4, SHIP.foot + 1.6, 2.4), p(SHIP.s + 2.3, SHIP.foot + 3.2, 2.1), p(SHIP.s + 0.6, SHIP.foot + 11.6, 3.2))
}

/** Light for a site this large: masts around it, and three tall rods with a wire between them. */
function masts(k: Kit, out: Out) {
  const { batch, p } = k
  for (const [s, y, d, h, ry] of [[905.8, L, -14.6, 17, -0.75], [922.6, PAD, -31, 26, -0.55], [971.0, PAD, -29, 25, 0.62], [983.0, PAD, -9, 22, 1.1]] as const) {
    const q = whole(k, s, y, d, ry); lattice(q, h, 1.5, 0.7, 8, 0.03, white, (i) => i % 9 === 4); q('concrete', box(2.4, 0.6, 2.4, 0.05), 0, 0.2, 0, { tint: pale })
    q('steel', box(3.4, 0.12, 0.7, 0.02), 0, h + 0.1, 0, { tint: iron }); for (const X of [-1.2, 0, 1.2]) for (const Y of [0.6, 1.5]) { q('dark', box(0.95, 0.72, 0.34, 0.05), X, h + Y, 0.18, { rx: 0.22, tint: 0x5e5a54 }); out.floods.push(V(X, h + Y - 0.02, 0.40).applyMatrix4(q.m)) }
  }
  const tops: THREE.Vector3[] = []
  for (const [s, d] of [[927, -33], [978, -34], [990, 10]] as const) { const q = whole(k, s, PAD, d, 0, 0, 0, 'far'); lattice(q, 50, 2.4, 0.5, 13, 0.035, 0xa39a8e); q('steel', cylinder(0.05, 7, 6, 0.01, 0.02), 0, 53, 0, { tint: iron, layer: 'far' }); tops.push(p(s, PAD + 50, d)); out.beacons.push(p(s, PAD + 56.6, d)) }
  for (const [a, b] of [[0, 1], [1, 2]] as const) batch.add('steel', cable(tops[a]!, tops[b]!, 3.4, 0.022, 4, 22), null, { s: 950, layer: 'far', tint: iron })
}

/** The far half of the pad: the carrier that brought the ships, a water tower, a house half in the ground. */
function yard(k: Kit, out: Out) {
  const { put, p } = k
  { const q = whole(k, 972, PAD, -16.5, 0.0), W = 15, D = 10.5
    for (const x of [-5.2, 5.2]) for (const z of [-3.9, 3.9]) { for (const e of [-0.85, 0.85]) { q('rubber', lathe([[0.95, -0.42], [1.0, -0.36], [1.0, 0.36], [0.95, 0.42]], 20), x - 1.5, 1.05, z + e, { rx: HALF, tint: 0x6a5f55 }); q('rubber', lathe([[0.95, -0.42], [1.0, -0.36], [1.0, 0.36], [0.95, 0.42]], 20), x + 1.5, 1.05, z + e, { rx: HALF, tint: 0x6a5f55 }); q('rubber', box(3.0, 2.0, 0.84, 0.05), x, 1.05, z + e, { tint: 0x6a5f55 }); for (let i = -4; i <= 4; i++) for (const Y of [0.05, 2.06]) q('dark', box(0.24, 0.09, 0.92, 0.01), x + i * 0.42, Y, z + e, { tint: 0x57504a }) } q('dark', cylinder(0.7, 1.6, 20, 0.05), x, 2.7, z, { tint: 0x67625b }) }
    q('metal', box(W, 1.7, D, 0.08), 0, 4.1, 0, { tint: 0xb09a72 }); q('steel', box(W + 1.2, 0.3, D + 1.2, 0.04), 0, 5.05, 0, { tint: 0x9a9184 }); for (let i = 0; i < 9; i++) q('dark', box(1.1, 0.7, 0.08, 0.02), -6.4 + i * 1.6, 4.1, D / 2 + 0.02, { tint: 0x4c4a46 }); for (let i = 0; i < 17; i++) q('steel', cylinder(0.025, 1.0, 5, 0), -7.9 + i * 0.99, 5.7, D / 2 + 0.5, { tint: iron }); for (const h of [5.7, 6.2]) q('steel', cylinder(0.022, W + 1, 5, 0), 0, h, D / 2 + 0.5, { rz: HALF, tint: iron })
    for (const x of [-1, 1]) { q('enamel', box(2.2, 2.0, 2.0, 0.06), x * 6.4, 6.2, 3.6, { tint: 0xd0c4b0 }); q('dark', box(1.7, 0.8, 0.06, 0.01), x * 6.4, 6.5, 4.62, { tint: 0x2f3638 }) }
    // Four posts on which a ship once stood. They are empty.
    for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) { q('steel', box(0.6, 1.7, 0.6, 0.04), x, 6.0, z, { tint: red }); q('accent', box(0.9, 0.2, 0.9, 0.03), x, 6.9, z, { tint: 0xffe2b0 }) } }
  { const q = whole(k, 987, PAD, -22); q('hull', lathe([[0.4, 15.6], [2.4, 16.6], [3.5, 18.4], [3.7, 20.4], [3.4, 22.4], [2.2, 23.9], [0.3, 24.5]], 36, { soft: true }), 0, 0, 0, { tint: 0xdccfb8 }); q('trim', ring(3.68, 0.06, 0.7, 40), 0, 20.3, 0, { tint: 0xffffff }); q('steel', cylinder(0.42, 16, 16, 0), 0, 8, 0, { tint: white }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; q('steel', limb([V(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6), V(Math.cos(a) * 3.3, 18, Math.sin(a) * 3.3)], [0.18, 0.15], 8), 0, 0, 0, { tint: white }); const b = a + Math.PI / 3; for (const [h0, h1] of [[1, 7], [7, 13]] as const) q('steel', stick(V(Math.cos(a) * lerp(4.6, 3.3, h0 / 18), h0, Math.sin(a) * lerp(4.6, 3.3, h0 / 18)), V(Math.cos(b) * lerp(4.6, 3.3, h1 / 18), h1, Math.sin(b) * lerp(4.6, 3.3, h1 / 18)), 0.05), 0, 0, 0, { tint: iron }) } out.beacons.push(p(987, PAD + 25, -22)) }
  { const q = whole(k, 962.5, PAD, 13.5, 0.1); q('concrete', box(8.4, 2.6, 5, 0.15), 0, 1.2, 0, { tint: 0x80756a }); for (const x of [-2.4, 0, 2.4]) q('dark', box(1.5, 0.35, 0.1, 0.02), x, 1.9, -2.5, { tint: 0x2a2624 }); q('steel', box(1.1, 1.9, 0.1, 0.03), -4.22, 0.95, 0.6, { ry: HALF, tint: 0x8f7f72 }); q('concrete', box(9.2, 0.4, 5.8, 0.08), 0, 2.6, 0, { tint: pale }) }
  for (const [s, d, ry, size] of [[958.4, -7.8, 0.3, 1.5], [959.9, -8.4, 0.1, 1.3], [958.9, 9.6, 0.8, 1.4], [940.8, 9.2, 0.4, 1.4], [935.2, 7.0, 0.1, 1.5], [936.8, 7.4, 0.4, 1.2]] as const) box8(k, s, PAD, d, ry, size)
  for (let i = 0; i < 9; i++) { const s = [926.4, 927.2, 926.9, 928.6, 961.4, 962.1, 961.7, 943.0, 943.7][i]!, d = [6.6, 6.9, 7.6, 9.4, -6.2, -6.5, -7.1, 12.6, 12.9][i]!; put('enamel', cylinder(0.3, 0.88, 18, 0.03), s, PAD + 0.44, d, { tint: [0xb0623a, 0x7d8a86, 0xc7a26a][i % 3]! }); for (const h of [0.28, 0.6]) put('steel', ring(0.305, 0.02, 0.03, 18), s, PAD + h, d, { tint: iron }) }
}

/** Beyond the pad: the hall where they were built, and other towers with nothing beside them. */
function far(k: Kit) {
  const q = whole(k, 1004, PAD - 4, -92, -0.42, 0, 0, 'far'), W = 46, H = 44, D = 34, t = 0x9c8f82
  q('concrete', box(4, H, D, 0.2), -W / 2 + 2, H / 2, 0, { tint: t }); q('concrete', box(15, H, D, 0.2), W / 2 - 7.5, H / 2, 0, { tint: t }); q('concrete', box(W, 8, D, 0.2), 0, H - 4, 0, { tint: t }); q('silhouette', box(W - 6, H - 8, 1, 0.1), 0, (H - 8) / 2, -D / 2 + 6, { tint: 0x5c5048 }); q('silhouette', box(1, H - 8, D - 8, 0.1), W / 2 - 15.4, (H - 8) / 2, 1, { tint: 0x7c6c60 }); q('silhouette', box(1, H - 8, D - 8, 0.1), -W / 2 + 4.4, (H - 8) / 2, 1, { tint: 0x7c6c60 }); q('silhouette', box(W - 18, 1, D - 6, 0.1), -4, H - 8.4, 1, { tint: 0x5c5048 }); q('concrete', box(W, H, 1, 0.2), 0, H / 2, -D / 2, { tint: 0x5c5048 }); q('concrete', box(W + 2, 1.6, D + 2, 0.2), 0, H + 0.6, 0, { tint: 0x8f8377 })
  for (let i = 0; i < 6; i++) q('metal', box(3.9, H - 9, 0.4, 0.05), -W / 2 + 5.9 + i * 0.55, (H - 9) / 2, D / 2 - 0.4 - i * 0.5, { tint: 0xb0a596 }); for (let i = 0; i < 5; i++) q('accent', box(13, 1.1, 0.2, 0.02), W / 2 - 7.5, 8 + i * 6.4, D / 2 + 0.1, { tint: 0xd8a080 }); q('steel', box(24, 1.6, 1.6, 0.1), -4, H - 11, -4, { tint: 0x6a5a50 })
  // Ribs and bands along its side, a row of small windows, a stair that zigzags up, and air ducts on the roof.
  for (let i = 0; i <= 9; i++) for (const e of [-1, 1]) q('concrete', box(0.9, H - 0.6, 0.9, 0.06), e * (W / 2 + 0.3), H / 2, -D / 2 + 1 + i * 3.55, { tint: 0x7f7469 }); for (const h of [9, 18, 27, 36]) for (const e of [-1, 1]) q('steel', box(0.5, 0.5, D, 0.05), e * (W / 2 + 0.35), h, 0, { tint: 0x6d6157 })
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) q('dark', box(0.2, 2.6, 2.2, 0.04), -W / 2 - 0.05, 13.4 + j * 9, -D / 2 + 2.8 + i * 3.55, { tint: (i * 7 + j * 3) % 5 ? 0x3a3431 : 0x241f1f }); q('trim', box(0.24, 3.4, D - 1, 0.03), -W / 2 - 0.1, 5.4, 0, { tint: 0xd8a080 })
  for (let j = 0; j < 9; j++) { const e = j % 2 ? 1 : -1; q('steel', stick(V(-W / 2 - 1.6, 1 + j * 4.6, e * 4 + 8), V(-W / 2 - 1.6, 5.6 + j * 4.6, -e * 4 + 8), 0.16, 5), 0, 0, 0, { tint: 0x8a6a58 }); q('metal', box(2.0, 0.14, 1.8, 0.02), -W / 2 - 1.3, 5.6 + j * 4.6, -e * 4 + 8, { tint: 0x8f8377 }) }
  for (const [x, z, h] of [[-14, 4, 3.4], [-8, -6, 2.4], [3, 6, 4.2], [12, -3, 2.8]] as const) { q('metal', box(3.2, h, 3.2, 0.08), x, H + 1.4 + h / 2, z, { tint: 0x9a8d80 }); q('dark', box(3.6, 0.3, 3.6, 0.04), x, H + 1.5 + h, z, { tint: 0x5e554e }) } q('steel', cylinder(0.12, 12, 6, 0.02, 0.04), -W / 2 + 3, H + 7, D / 2 - 4, { tint: 0x8a6a58 })
  for (const [s, d, y, h] of [[966, -92, PAD - 1, 40], [1036, -62, PAD - 2, 44], [930, -112, PAD + 3, 38]] as const) { const g = whole(k, s, y, d, 0.3, 0, 0, 'far'); lattice(g, h, 5.4, 4.4, 9, 0.10, 0x8a6a58); for (let i = 1; i < 9; i++) g('metal', box(5.2, 0.16, 5.2, 0.02), 0, (h * i) / 9, 0, { tint: 0x7d6f64 }); for (const [i, long] of [[4, 7], [6, 6], [7.6, 9]] as const) g('steel', box(long, 0.5, 0.6, 0.04), 2.2 + long / 2, (h * i) / 9, 0, { ry: i === 6 ? 0.5 : 0.15, tint: 0x8a6a58 }); g('steel', cylinder(0.14, 9, 6, 0.02, 0.04), 0, h + 4.5, 0, { tint: 0x8a6a58 }) }
}
