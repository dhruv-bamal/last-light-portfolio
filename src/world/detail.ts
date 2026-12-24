import * as THREE from 'three'
import { TAU } from '../core/math'
import { tuft } from './flora'
import { bar, box, cylinder, lathe, plate, ring, rubble, smooth, tube } from './geometry'
import { HALF, type Kit, type Layer } from './kit'
import { type Part, stick, whole } from './parts'

/**
 * The small things a place collects while it is used, and what is left of them afterwards.
 * Things on walls are placed by the face of the wall and look towards the lens; things on floors by the floor they stand on.
 * None of them is meant for the line the robot drives on.
 */
export const at3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const shapes = new Map<string, THREE.BufferGeometry>()
/** The same screw is needed a thousand times, but only made once. */
const once = (name: string, make: () => THREE.BufferGeometry) => { let g = shapes.get(name); if (!g) shapes.set(name, g = make()); return g }
interface Lay { ry?: number; rx?: number; rz?: number; tint?: number; layer?: Layer }
const set = (k: Kit, s: number, y: number, d: number, o: Lay = {}) => whole(k, s, y, d, o.ry ?? 0, o.rx ?? 0, o.rz ?? 0, o.layer)

// ───────────────────────── On walls ─────────────────────────
/** A small box, and the pipe its wire comes out of. `up` is how far that goes, down if negative. */
export function socket(k: Kit, s: number, y: number, d: number, up = 1.2, o: Lay = {}) {
  const q = set(k, s, y, d, o)
  q('enamel', once('socket', () => box(0.13, 0.17, 0.07, 0.012)), 0, 0, 0.035, { tint: o.tint ?? 0x8d8f88 }); q('dark', once('socket-in', () => box(0.06, 0.06, 0.012, 0.004)), 0, 0.01, 0.074)
  q('steel', cylinder(0.017, Math.abs(up), 7, 0), 0, Math.sign(up) * (0.08 + Math.abs(up) / 2), 0.03, { tint: 0xb4b2a8 }); for (let h = 0.35; h < Math.abs(up); h += 0.7) q('dark', once('clip', () => box(0.07, 0.025, 0.045, 0.004)), 0, Math.sign(up) * (0.08 + h), 0.026)
}
/** A cabinet for fuses. Half of them stand open. */
export function fuses(k: Kit, s: number, y: number, d: number, open: boolean, o: Lay = {}) {
  const q = set(k, s, y, d, o), tint = o.tint ?? 0x7d8580
  q('enamel', box(0.62, 0.86, 0.17, 0.014), 0, 0, 0.085, { tint }); for (const x of [-0.16, 0, 0.14]) q('steel', cylinder(0.022, 1.3, 7, 0), x, 1.08, 0.07, { tint: 0xaaa79c })
  q('steel', cylinder(0.026, 0.7, 7, 0), 0.12, -0.78, 0.07, { tint: 0xaaa79c })
  if (open) {
    q('dark', once('fuse-in', () => box(0.52, 0.74, 0.02, 0.004)), 0, 0, 0.172, { tint: 0x40464a })
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) if (k.r.chance(0.86)) q(k.r.chance(0.12) ? 'accent' : 'rubber', once('fuse', () => box(0.052, 0.10, 0.05, 0.006)), -0.19 + i * 0.076, 0.24 - j * 0.165, 0.20, { tint: 0xb8b8b0, rx: k.r.chance(0.3) ? 0.2 : -0.1 })
    q('enamel', box(0.60, 0.84, 0.022, 0.006), -0.31 - 0.24, 0, 0.17 + 0.18, { ry: 0.94 + k.r.range(-0.2, 0.2), tint })
  } else { q('enamel', box(0.58, 0.82, 0.02, 0.006), 0, 0, 0.178, { tint }); q('steel', once('handle', () => box(0.03, 0.12, 0.03, 0.006)), 0.22, 0, 0.20); q('accent', once('bolt-plate', () => plate([[-0.07, 0], [0.07, 0], [0, 0.12]], 0.006, 0.001)), -0.08, 0.06, 0.192, { tint: 0xe8b860 }) }
}
/** A grating that something behind the wall breathes through. */
export function vent(k: Kit, s: number, y: number, d: number, w = 0.9, h = 0.55, o: Lay = {}) {
  const q = set(k, s, y, d, o), tint = o.tint ?? 0x8a8c86, n = Math.round(h / 0.075)
  q('silhouette', box(w - 0.04, h - 0.04, 0.02, 0), 0, 0, 0.012); for (const e of [-1, 1]) { q('steel', box(0.05, h, 0.06, 0.008), e * (w / 2 - 0.025), 0, 0.03, { tint }); q('steel', box(w, 0.05, 0.06, 0.008), 0, e * (h / 2 - 0.025), 0.03, { tint }) }
  for (let i = 1; i < n; i++) if (!k.r.chance(0.05)) q('steel', box(w - 0.08, 0.05, 0.010, 0.002), 0, -h / 2 + (i * h) / n, 0.034, { rx: 0.75, tint })
}
/** What once hung here was read by somebody. Paper only, and nothing on it. */
export function notices(k: Kit, s: number, y: number, d: number, n = 5, o: Lay = {}) {
  const { r } = k, q = set(k, s, y, d, o); q('wood', box(1.3, 0.85, 0.03, 0.006), 0, 0, 0.016, { tint: 0x7a5c40 }); for (const e of [-1, 1]) { q('wood', box(0.045, 0.92, 0.05, 0.008), e * 0.65, 0, 0.025, { tint: 0x9a7a58 }); q('wood', box(1.34, 0.045, 0.05, 0.008), 0, e * 0.44, 0.025, { tint: 0x9a7a58 }) }
  for (let i = 0; i < n; i++) { const x = -0.5 + (i / Math.max(1, n - 1)) * 1.0, h = r.range(-0.14, 0.16); q('cloth', sheet(i % 3), x, h, 0.045 + i * 0.002, { rx: HALF - r.range(0, 0.12), rz: r.range(-0.12, 0.12), ry: 0, tint: r.pick([0xb8b09a, 0xa8a48c, 0xc4bca4, 0x98a09c]) }); q('accent', once('pin', () => cylinder(0.010, 0.012, 6, 0)), x, h + 0.12, 0.06, { rx: HALF }) }
}
/** Cast iron ribs under a window. */
export function radiator(k: Kit, s: number, y: number, d: number, n = 11, o: Lay = {}) {
  const q = set(k, s, y, d, o), tint = o.tint ?? 0xa8a292; for (let i = 0; i < n; i++) q('enamel', once('rib', () => box(0.062, 0.56, 0.15, 0.022)), (i - (n - 1) / 2) * 0.078, 0.40, 0.14, { tint })
  for (const h of [0.18, 0.62]) q('steel', cylinder(0.024, n * 0.078 + 0.2, 8, 0), 0, h, 0.14, { rz: HALF, tint: 0x9a968a }); q('steel', cylinder(0.018, 0.18, 8, 0), (n / 2) * 0.078 + 0.09, 0.09, 0.14, { tint: 0x9a968a }); q('accent', once('tap', () => cylinder(0.034, 0.03, 10, 0.006)), (n / 2) * 0.078 + 0.09, 0.66, 0.14)
}
/** Hangs by its strap, or lies where it was dropped. */
export function extinguisher(k: Kit, s: number, y: number, d: number, lying = false, o: Lay = {}) {
  const q = set(k, s, y, d, lying ? { ...o, rz: HALF } : o), z = lying ? 0 : 0.11
  q('accent', once('extinguisher', () => lathe([[0, 0], [0.075, 0], [0.082, 0.012], [0.082, 0.40], [0.055, 0.46], [0.028, 0.48], [0.028, 0.52], [0, 0.52]], 16)), 0, 0, z, { tint: 0xd84a34 }); q('dark', once('ex-head', () => box(0.05, 0.05, 0.10, 0.008)), 0, 0.545, z); q('dark', once('ex-lever', () => box(0.025, 0.012, 0.15, 0.003)), 0, 0.59, z + 0.03, { rx: -0.25 })
  q('rubber', tube([at3(0, 0.54, z + 0.05), at3(0.06, 0.50, z + 0.10), at3(0.10, 0.34, z + 0.07), at3(0.095, 0.16, z + 0.03)], 0.013, 6, 5), 0, 0, 0); if (!lying) q('steel', once('strap', () => ring(0.086, 0.012, 0.03, 18)), 0, 0.27, z)
}
/** A row of narrow doors, one of which would not close any more. */
export function lockers(k: Kit, s: number, y: number, d: number, n = 4, o: Lay = {}) {
  const q = set(k, s, y, d, o), tint = o.tint ?? 0x6f7f82, w = 0.42, h = 1.86, ajar = Math.floor(k.r() * n)
  q('enamel', box(n * w, h, 0.46, 0.012), 0, h / 2 + 0.08, 0.24, { tint: 0x5e6a6c }); q('dark', box(n * w, 0.08, 0.40, 0.006), 0, 0.04, 0.22)
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w, open = i === ajar; if (open) { q('silhouette', once('locker-in', () => box(0.36, 1.78, 0.01, 0)), x, h / 2 + 0.08, 0.473); q('enamel', once('locker', () => box(0.39, 1.80, 0.02, 0.005)), x - 0.195 + 0.13, h / 2 + 0.08, 0.47 + 0.145, { ry: -0.84, tint }) } else q('enamel', once('locker', () => box(0.39, 1.80, 0.02, 0.005)), x, h / 2 + 0.08, 0.478, { tint })
    if (!open) { for (let j = 0; j < 4; j++) q('silhouette', once('slot', () => box(0.20, 0.012, 0.006, 0)), x, h - 0.12 - j * 0.045, 0.489); q('steel', once('latch', () => box(0.022, 0.09, 0.022, 0.004)), x + 0.13, h * 0.56, 0.496) } }
}
/** Ladder rungs with cables lying on them, below a ceiling or along a wall. */
export function tray(k: Kit, s0: number, s1: number, y: number, d: number, o: { wide?: number; cables?: number; layer?: Layer; tint?: number; hang?: number } = {}) {
  const w = o.wide ?? 0.4, layer = o.layer ? { layer: o.layer } : {}, tint = o.tint ?? 0x969a98
  for (const e of [-1, 1]) k.run('steel', bar(d + (e * w) / 2 - 0.012, d + (e * w) / 2 + 0.012, 0, 0.07, 0.004), s0, s1, { y: () => y, tint, ...layer })
  for (let s = s0 + 0.15; s < s1; s += 0.36) k.put('steel', box(0.03, 0.018, w, 0.003), s, y + 0.012, d, { tint, ...layer })
  if (o.hang) for (let s = s0 + 0.5; s < s1; s += 1.9) for (const e of [-1, 1]) k.put('steel', cylinder(0.008, o.hang, 5, 0), s, y + 0.05 + o.hang / 2, d + (e * w) / 2, layer)
  loom(k, s0 - 0.05, s1 + 0.05, y + 0.05, d, o.cables ?? 5, w * 0.36, o.layer)
}
/** Loose cables, side by side, never quite straight. */
export function loom(k: Kit, s0: number, s1: number, y: number, d: number, n: number, spread: number, layer?: Layer) {
  for (let i = 0; i < n; i++) {
    const seed = k.r() * 9, q = k.r.range(0.012, 0.03), count = Math.max(2, Math.round((s1 - s0) / 1.7)), own = ((i + 0.5) / n - 0.5) * 2 * spread
    k.batch.add('rubber', tube(Array.from({ length: count + 1 }, (_, j) => { const s = s0 + ((s1 - s0) * j) / count; return k.p(s, y + q + 0.012 * Math.sin(s * 1.7 + seed), d + own + Math.sin(s * 0.9 + seed) * spread * 0.22) }), q, 5, 3), null, { s: (s0 + s1) / 2, tint: k.r.pick([0xffffff, 0xd8a080, 0x90a8c0, 0xc8c090]), ...(layer ? { layer } : {}) })
  }
}
/** A square duct of sheet metal in lengths, with its flanges and straps. */
export function duct(k: Kit, s0: number, s1: number, y: number, d: number, w: number, h: number, o: { layer?: Layer; tint?: number; hang?: number; grille?: number } = {}) {
  const layer = o.layer ? { layer: o.layer } : {}, tint = o.tint ?? 0xa4a69e
  k.run('steel', bar(d - w / 2, d + w / 2, y, y + h, 0.02), s0, s1, { tint, ...layer })
  for (let s = s0 + 0.03; s < s1 + 0.02; s += 1.5) { const at = Math.min(s, s1 - 0.03); k.put('steel', box(0.06, h + 0.07, w + 0.07, 0.008), at, y + h / 2, d, { tint: 0x8a8c86, ...layer }); if (o.hang) for (const e of [-1, 1]) k.put('dark', box(0.03, o.hang + h, 0.008, 0), at + 0.4, y + (h + o.hang) / 2, d + e * (w / 2 + 0.012), layer) }
  if (o.grille) for (let s = s0 + o.grille; s < s1 - 0.4; s += o.grille * 1.7) { k.put('silhouette', box(0.62, h * 0.55, 0.01, 0), s, y + h / 2, d + w / 2 + 0.003, layer); for (let i = 0; i < 5; i++) k.put('steel', box(0.60, 0.012, 0.03, 0.002), s, y + h * 0.27 + (i * h * 0.46) / 4, d + w / 2 + 0.012, { rx: 0.5, tint, ...layer }) }
}
/** A plate at the foot of a post, with its bolts. */
export function foot(k: Kit, s: number, y: number, d: number, w = 0.5, z = 0.5, o: Lay = {}) {
  const q = set(k, s, y, d, o); q('steel', box(w, 0.035, z, 0.008), 0, 0.018, 0, { tint: o.tint ?? 0x9a968c }); for (const x of [-1, 1]) for (const e of [-1, 1]) q('dark', once('nut', () => cylinder(0.026, 0.05, 6, 0.004)), x * (w / 2 - 0.07), 0.055, e * (z / 2 - 0.07))
}
/** Wires that used to end in something. */
export function dangle(k: Kit, s: number, y: number, d: number, long: number, n = 3, layer?: Layer) {
  const { r } = k; for (let i = 0; i < n; i++) { const l = long * r.range(0.55, 1), x = r.range(-0.12, 0.12), z = r.range(-0.1, 0.1), e = r.range(-0.22, 0.22), a = k.p(s + x, y, d + z), b = k.p(s + x + e * 0.4, y - l * 0.6, d + z), c = k.p(s + x + e, y - l, d + z + r.range(-0.1, 0.1)); k.batch.add('rubber', tube([a, b, c], r.range(0.010, 0.019), 5, 5), null, { s, tint: r.pick([0xffffff, 0xd88868, 0x90a8c0]), ...(layer ? { layer } : {}) }) }
}
/** A chain with a hook on it. */
export function chain(k: Kit, s: number, y: number, d: number, long: number, o: Lay = {}) {
  const q = set(k, s, y, d, o), link = once('link', () => { const c = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * TAU; return at3(Math.cos(a) * 0.026, Math.sin(a) * 0.045, 0) }); return tube(c, 0.0075, 4, 1) })
  for (let i = 0; i < long / 0.072; i++) q('steel', link, 0, -0.045 - i * 0.072, 0, { ry: i % 2 ? HALF : 0, tint: 0x9a9690 })
  q('steel', once('hook', () => tube([at3(0, 0.12, 0), at3(0, 0.02, 0), at3(0.07, -0.06, 0), at3(0.03, -0.15, 0), at3(-0.06, -0.13, 0), at3(-0.075, -0.06, 0)], 0.016, 7, 5)), 0, -long - 0.10, 0, { tint: 0xb0a898 })
}

// ───────────────────────── On floors ─────────────────────────
export function barrel(k: Kit, s: number, y: number, d: number, tint: number, lying = 0, o: Lay = {}) {
  const q = lying ? set(k, s, y + 0.29, d, { ...o, ry: lying, rz: HALF }) : set(k, s, y, d, o), h = lying ? -0.44 : 0
  q('enamel', once('barrel', () => lathe([[0, 0.02], [0.27, 0.02], [0.27, 0], [0.29, 0], [0.29, 0.28], [0.303, 0.295], [0.29, 0.31], [0.29, 0.57], [0.303, 0.585], [0.29, 0.60], [0.29, 0.88], [0.27, 0.88], [0.27, 0.855], [0, 0.855]], 26)), 0, h, 0, { tint })
  q('steel', once('bung', () => cylinder(0.035, 0.03, 10, 0.005)), 0.17, h + 0.865, 0.05); q('steel', once('bung-2', () => cylinder(0.018, 0.02, 8, 0.004)), -0.18, h + 0.862, -0.04)
}
export function bucket(k: Kit, s: number, y: number, d: number, tint: number, over = false, o: Lay = {}) {
  const q = over ? set(k, s, y + 0.13, d, { ...o, rz: 1.45 }) : set(k, s, y, d, o); q('enamel', once('bucket', () => lathe([[0, 0], [0.095, 0], [0.105, 0.01], [0.14, 0.26], [0.152, 0.265], [0.15, 0.28], [0.133, 0.275], [0.096, 0.02], [0, 0.02]], 20)), 0, over ? -0.13 : 0, 0, { tint })
  q('steel', once('bail', () => tube([at3(-0.14, 0.25, 0), at3(-0.10, 0.34, 0.09), at3(0, 0.37, 0.12), at3(0.10, 0.34, 0.09), at3(0.14, 0.25, 0)], 0.005, 5, 5)), 0, over ? -0.13 : 0, 0)
}
/** Rope, hose or cable, put down in rounds by somebody tidy. */
export function coil(k: Kit, s: number, y: number, d: number, radius = 0.3, turns = 4, thick = 0.022, o: Lay = {}) {
  const c: THREE.Vector3[] = [], n = 10; for (let i = 0; i <= turns * n; i++) { const a = (i / n) * TAU, t = i / (turns * n); c.push(at3(Math.cos(a) * radius * (1 - 0.18 * Math.abs(Math.sin(i * 0.37))), thick * (1 + 1.5 * t * turns * 0.5), Math.sin(a) * radius * (1 - 0.14 * Math.abs(Math.cos(i * 0.31))))) }
  c.push(at3(radius * 1.5, thick, radius * 0.5), at3(radius * 2.3, thick, radius * 0.2)); set(k, s, y, d, o)('rubber', tube(c, thick, 6, 1), 0, 0, 0, { tint: o.tint ?? 0xffffff })
}
export function toolbox(k: Kit, s: number, y: number, d: number, ry: number, tint = 0xb8492a) {
  const q = set(k, s, y, d, { ry }); q('enamel', box(0.52, 0.17, 0.24, 0.012), 0, 0.09, 0, { tint }); q('dark', box(0.48, 0.02, 0.20, 0), 0, 0.178, 0); for (const e of [-1, 1]) q('enamel', box(0.52, 0.10, 0.012, 0.004), 0, 0.225, e * 0.165, { rx: e * 0.75, tint })
  q('steel', once('grip', () => cylinder(0.012, 0.46, 8, 0)), 0, 0.31, 0, { rz: HALF }); for (const e of [-1, 1]) q('steel', once('grip-post', () => box(0.02, 0.16, 0.03, 0.003)), e * 0.22, 0.25, 0)
  wrench(k, s + Math.cos(ry) * 0.5, y, d - Math.sin(ry) * 0.5 + 0.16, ry + 0.7)
}
export function wrench(k: Kit, s: number, y: number, d: number, ry: number, size = 1) {
  const q = set(k, s, y + 0.010, d, { ry }); q('steel', once('wrench', () => plate([[-0.13, -0.014], [0.10, -0.014], [0.115, -0.034], [0.155, -0.036], [0.145, -0.012], [0.125, 0], [0.145, 0.012], [0.155, 0.036], [0.115, 0.034], [0.10, 0.014], [-0.13, 0.014], [-0.15, 0]], 0.014, 0.003)), 0, 0, 0, { rx: HALF, scale: size, tint: 0xc8c4b8 })
}
export function stool(k: Kit, s: number, y: number, d: number, over = false, tint = 0x8a7a64) {
  const q = over ? set(k, s, y + 0.17, d, { rz: HALF + 0.12, ry: 0.6 }) : set(k, s, y, d), h = over ? -0.3 : 0
  q('wood', once('seat', () => cylinder(0.17, 0.045, 20, 0.012)), 0, 0.60 + h, 0, { tint }); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; q('steel', stick(at3(Math.cos(a) * 0.12, 0.58 + h, Math.sin(a) * 0.12), at3(Math.cos(a) * 0.20, h, Math.sin(a) * 0.20), 0.013, 6), 0, 0, 0, { tint: 0x9c988c }) }
  q('steel', once('stool-ring', () => ring(0.172, 0.016, 0.016, 20)), 0, 0.22 + h, 0, { tint: 0x9c988c })
}
/** One sheet of paper, not quite flat. */
const sheet = (kind: number) => once('sheet' + kind, () => {
  const g = new THREE.PlaneGeometry(0.21, 0.297, 3, 4).rotateX(-HALF), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.21, z = p.getZ(i) / 0.297; p.setY(i, kind === 0 ? 0.10 * x * x * 0.4 : kind === 1 ? 0.05 * Math.max(0, x + z - 0.2) : 0.012 * Math.sin(x * 7 + z * 5)) }
  g.computeVertexNormals(); return ready(g)
})
const merged = (list: THREE.BufferGeometry[]) => {
  const flat = list.map((g) => g.index ? g.toNonIndexed() : g), g = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) g.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(flat.flatMap((f) => [...f.getAttribute(name).array])), size)); return ready(g)
}
/** What the batch wants of a shape it did not make itself. */
function ready(g: THREE.BufferGeometry) {
  const f = g.index ? g.toNonIndexed() : g, n = f.getAttribute('position').count; for (const [name, size] of [['uv', 2], ['aWear', 1]] as const) if (!f.getAttribute(name) || name === 'aWear') f.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size)); return f
}
export function papers(k: Kit, s0: number, s1: number, y: number, d0: number, d1: number, n: number, tint = 0xb4ac96) {
  const { r } = k, tone = new THREE.Color(); for (let i = 0; i < n; i++) k.put('cloth', sheet(i % 3), r.range(s0, s1), y + 0.006 + (i % 5) * 0.0012, r.range(d0, d1), { ry: r() * TAU, tint: tone.set(tint).multiplyScalar(r.range(0.7, 1.05)).getHex() })
}
/** Books, folders or tiles: a pile that has begun to lean. */
export function pile(k: Kit, s: number, y: number, d: number, n: number, o: { w?: number; h?: number; z?: number; tints?: readonly number[]; material?: 'enamel' | 'wood' | 'concrete' | 'brick' } = {}) {
  const { r } = k, w = o.w ?? 0.20, z = o.z ?? 0.27, h = o.h ?? 0.035; let up = y; for (let i = 0; i < n; i++) { const t = h * r.range(0.7, 1.4); k.put(o.material ?? 'enamel', box(w * r.range(0.86, 1.06), t, z * r.range(0.9, 1.05), 0.004), s + r.range(-0.02, 0.02) + i * 0.003, up + t / 2, d + r.range(-0.02, 0.02), { ry: r.range(-0.28, 0.28), tint: r.pick(o.tints ?? [0x5a4a3c, 0x7a3a2c, 0x3c5a60, 0x8a7a50, 0x4a5a40]) }); up += t }
}
/** Rubble that came down along a wall and was never swept up. */
export function heap(k: Kit, s: number, y: number, d: number, w: number, high: number, deep: number, o: { tint?: number; bricks?: number; material?: 'concrete' | 'brick'; layer?: Layer } = {}) {
  const { r } = k, n = Math.round(12 + w * deep * 26), layer = o.layer ? { layer: o.layer } : {}
  for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, rise = (1 - q) * high, size = 0.05 + r() ** 2.2 * 0.20; k.put('concrete', once('lump' + (i % 7), () => rubble(1, r)), s + x * w * 0.5, y + rise * r.range(0.5, 1) + size * 0.2, d + z * deep * 0.5, { ry: r() * 6, rz: r() * 3, scale: [size * r.range(0.7, 1.4), size, size], tint: o.tint ?? 0xb0aca2, ...layer }) }
  for (let i = 0; i < (o.bricks ?? 0); i++) { const a = r() * TAU, q = Math.sqrt(r()); k.put('concrete', once('brick', () => box(0.22, 0.07, 0.105, 0.008)), s + Math.cos(a) * q * w * 0.6, y + 0.035 + (1 - q) * high * r.range(0.4, 0.9), d + Math.sin(a) * q * deep * 0.6, { ry: r() * 6, rz: r.range(-0.5, 0.5) * (1 - q), rx: r.range(-0.4, 0.4) * (1 - q), tint: r.pick([0x9a5a40, 0xa8674a, 0x84503a]), ...layer }) }
}
/** Boards, pipes or rails, stacked along the wall. */
export function stock(k: Kit, s: number, y: number, d: number, long: number, n: number, kind: 'boards' | 'pipes', o: Lay = {}) {
  const { r } = k, q = set(k, s, y, d, o); for (const x of [-0.36, 0.36]) q('wood', box(0.10, 0.09, 0.8, 0.008), x * long, 0.045, 0, { tint: 0x8a7258 })
  for (let i = 0; i < n; i++) { const row = Math.floor(i / 4), z = -0.28 + (i % 4) * 0.19 + (row % 2) * 0.05, x = r.range(-0.1, 0.1) * long * 0.4; if (kind === 'boards') q('wood', box(long * r.range(0.85, 1), 0.035, 0.17, 0.005), x, 0.11 + row * 0.04, z, { ry: r.range(-0.02, 0.02), tint: r.pick([0xa88e6c, 0x8c7458, 0xb89c78]) }); else q('steel', cylinder(0.055, long * r.range(0.85, 1), 12, 0.004), x, 0.145 + row * 0.10, z, { rz: HALF, tint: r.pick([0xa8a49a, 0x9a7a62, 0xb0b0a8]) }) }
}
/** A crate made of slats. */
export function crate(k: Kit, s: number, y: number, d: number, w: number, h: number, z: number, o: Lay = {}) {
  const q = set(k, s, y, d, o), tint = o.tint ?? 0x9c8260, n = Math.max(2, Math.round(h / 0.15)); q('silhouette', box(w - 0.08, h - 0.06, z - 0.08, 0), 0, h / 2, 0)
  for (let i = 0; i < n; i++) { const up = ((i + 0.5) * h) / n, t = h / n - 0.018; for (const e of [-1, 1]) { q('wood', box(w, t, 0.022, 0.004), 0, up, e * (z / 2 - 0.012), { tint, rz: k.r.range(-0.006, 0.006) }); q('wood', box(0.022, t, z - 0.04, 0.004), e * (w / 2 - 0.012), up, 0, { tint }) } }
  for (const x of [-1, 1]) for (const e of [-1, 1]) q('wood', box(0.07, h, 0.026, 0.004), x * (w / 2 - 0.04), h / 2, e * (z / 2 + 0.010), { tint: 0x86704f }); for (let i = 0; i < 4; i++) q('wood', box(w, 0.022, z / 4 - 0.015, 0.004), 0, h + 0.004, -z / 2 + ((i + 0.5) * z) / 4, { tint })
}
/** Glass that held something. A few have fallen over. */
export function bottles(k: Kit, s: number, y: number, d: number, n: number, spread = 0.3) {
  const { r } = k; for (let i = 0; i < n; i++) { const size = r.range(0.7, 1.25), over = r.chance(0.2), tint = r.pick([0x5a7a58, 0x7a6a44, 0x88a0a0, 0x6a4a34]); k.put('enamel', once('bottle', () => lathe([[0, 0], [0.034, 0], [0.038, 0.006], [0.038, 0.15], [0.030, 0.18], [0.013, 0.205], [0.012, 0.26], [0.016, 0.262], [0.016, 0.275], [0, 0.275]], 14)), s + r.range(-spread, spread), y + (over ? 0.036 * size : 0), d + r.range(-spread, spread) * 0.6, { scale: size, ...(over ? { rz: HALF, ry: r() * 6 } : {}), tint }) }
}
export function cans(k: Kit, s0: number, s1: number, y: number, d0: number, d1: number, n: number) {
  const { r } = k; for (let i = 0; i < n; i++) k.put('metal', once('can', () => lathe([[0, 0.004], [0.026, 0.004], [0.030, 0], [0.033, 0.008], [0.031, 0.05], [0.033, 0.108], [0.028, 0.118], [0, 0.114]], 12)), r.range(s0, s1), y + 0.032, r.range(d0, d1), { rz: HALF, ry: r() * 6, tint: r.pick([0xc8c8c0, 0xb86a50, 0x7a9aa0, 0xc0a860]) })
}
/** Grass in a crack, where a floor has had enough rain. */
export function weeds(k: Kit, s: number, y: number, d: number, size = 1, dry = false) {
  const kind = Math.floor(k.r() * 3); k.put('grass', once('weed' + kind, () => ready(tuft(900 + kind, { blades: 16, height: 0.34, wide: 0.12, flowers: kind === 2 }))), s, y, d, { ry: k.r() * 6, scale: size * k.r.range(0.7, 1.25), tint: dry ? 0xf0d8a0 : 0xffffff })
}
/** A grating in the floor, with its frame. */
export function drain(k: Kit, s: number, y: number, d: number, w = 1.2, z = 0.34, ry = 0) {
  const q = set(k, s, y, d, { ry }); q('silhouette', box(w, 0.006, z, 0), 0, 0.004, 0); for (const e of [-1, 1]) { q('steel', box(w + 0.08, 0.016, 0.04, 0.004), 0, 0.008, e * (z / 2 + 0.02), { tint: 0x8c8a82 }); q('steel', box(0.04, 0.016, z, 0.004), e * (w / 2 + 0.02), 0.008, 0, { tint: 0x8c8a82 }) }
  for (let i = 0; i < w / 0.075; i++) q('steel', once('slat' + z, () => box(0.028, 0.014, z, 0.003)), -w / 2 + 0.04 + i * 0.075, 0.009, 0, { tint: 0x9a978c })
}
/** Paint on a floor, worn away wherever people walked. */
export function stripe(k: Kit, s0: number, s1: number, y: number, d: number, wide = 0.10, tint = 0xb89a4a, left = 0.78) {
  for (let s = s0; s < s1;) { const long = k.r.range(0.25, 1.1); if (k.r.chance(left)) k.put('concrete', box(Math.min(long, s1 - s), 0.003, wide * k.r.range(0.85, 1), 0), s + long / 2, y + 0.0025, d, { tint, layer: 'far' }); s += long + k.r.range(0.01, 0.06) }
}
/** A trolley on four wheels, with something still on it. */
export function trolley(k: Kit, s: number, y: number, d: number, ry: number, tint = 0x7f8a88) {
  const q = set(k, s, y, d, { ry }); for (const h of [0.22, 0.78]) { q('metal', box(0.92, 0.03, 0.5, 0.008), 0, h, 0, { tint }); for (const e of [-1, 1]) q('metal', box(0.92, 0.06, 0.012, 0.003), 0, h + 0.04, e * 0.25, { tint }) } for (const x of [-0.44, 0.44]) for (const z of [-0.23, 0.23]) { q('steel', once('trolley-post', () => cylinder(0.014, 0.86, 8, 0)), x, 0.52, z); q('rubber', once('caster', () => cylinder(0.05, 0.03, 12, 0.006)), x, 0.05, z, { rx: HALF }) }
  q('steel', once('trolley-bar', () => cylinder(0.014, 0.5, 8, 0)), 0.52, 0.94, 0, { rx: HALF })
}
/** A wire basket for litter on a post, somewhat full. */
export function litter(k: Kit, s: number, y: number, d: number, tint = 0x8a958c) {
  const q = set(k, s, y, d); q('dark', once('litter-post', () => cylinder(0.03, 0.95, 10, 0.004)), 0, 0.475, -0.24); for (const h of [0.26, 0.52, 0.80]) q('dark', once('litter-ring', () => ring(0.20, 0.018, 0.025, 20)), 0, h, 0, { tint })
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; q('dark', once('litter-rod', () => box(0.024, 0.56, 0.008, 0)), Math.sin(a) * 0.198, 0.53, Math.cos(a) * 0.198, { ry: a, tint }) } q('dark', once('litter-foot', () => cylinder(0.19, 0.016, 18, 0)), 0, 0.26, 0, { tint })
  for (let i = 0; i < 7; i++) q('cloth', sheet(i % 3), k.r.range(-0.08, 0.08), 0.40 + i * 0.055, k.r.range(-0.08, 0.08), { rx: k.r.range(-1, 1), ry: k.r() * 6, scale: 0.75, tint: 0xa8a08c })
}
/** A tub of clay with something still growing in it, or not. */
export function tub(k: Kit, s: number, y: number, d: number, size = 1, alive = true, tint = 0xb8694a) {
  const q = set(k, s, y, d, { ry: k.r() * 6 }); q('concrete', once('tub', () => lathe([[0, 0], [0.17, 0], [0.18, 0.012], [0.235, 0.33], [0.265, 0.335], [0.27, 0.40], [0.24, 0.405], [0.23, 0.35], [0, 0.35]], 24)), 0, 0, 0, { scale: size, tint }); q('moss', once('tub-soil', () => cylinder(0.225, 0.03, 16, 0.004)), 0, 0.345 * size, 0, { scale: size, tint: 0x8a7a68 })
  if (alive) for (let i = 0; i < 4; i++) weeds(k, s + k.r.range(-0.1, 0.1) * size, y + 0.36 * size, d + k.r.range(-0.1, 0.1) * size, size * 1.2, k.r.chance(0.3))
}
/** The way down to a drain, closed with iron. */
export function manhole(k: Kit, s: number, y: number, d: number) {
  const q = set(k, s, y, d, { ry: k.r() }); q('steel', once('manhole-ring', () => ring(0.40, 0.07, 0.02, 36)), 0, 0.006, 0, { tint: 0x8a8880 }); q('dark', once('manhole', () => cylinder(0.375, 0.016, 32, 0.003)), 0, 0.008, 0, { tint: 0x9a9890 }); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j < 7) q('steel', once('manhole-knob', () => box(0.07, 0.008, 0.07, 0.003)), i * 0.125, 0.018, j * 0.125, { ry: (i + j) % 2 ? 0.785 : 0, tint: 0x9a968a })
}
/** Fallen twigs. */
export function twigs(k: Kit, s0: number, s1: number, y: (s: number, d: number) => number, d0: number, d1: number, n: number) {
  const { r } = k; for (let i = 0; i < n; i++) { const kind = i % 5, l = 0.24 + kind * 0.08, s = r.range(s0, s1), d = r.range(d0, d1); k.put('bark', once('twig' + kind, () => merged([tube([at3(-l, 0.014, 0), at3(0, 0.03, 0.05), at3(l, 0.014, -0.03)], 0.012, 5, 5), tube([at3(0, 0.03, 0.05), at3(l * 0.5, 0.03, 0.16), at3(l * 0.7, 0.014, 0.24)], 0.007, 4, 4)])), s, y(s, d), d, { ry: r() * TAU }) }
}
/** Hazard cone, tipped or not. */
export function cone(k: Kit, s: number, y: number, d: number, over = false) {
  const q = over ? set(k, s, y + 0.15, d, { rz: 1.32, ry: 0.5 }) : set(k, s, y, d), h = over ? -0.15 : 0; q('rubber', once('cone-foot', () => box(0.34, 0.03, 0.34, 0.01)), 0, h + 0.015, 0); q('accent', once('cone', () => lathe([[0, 0.03], [0.125, 0.03], [0.035, 0.46], [0.022, 0.47], [0, 0.47]], 18)), 0, h, 0, { tint: 0xff8a50 }); q('enamel', once('cone-band', () => lathe([[0.098, 0.18], [0.077, 0.28]], 18)), 0, h, 0, { tint: 0xe8e4d8 })
}
/** Steel shelves against a wall, and what nobody came back for. */
export function shelves(k: Kit, s: number, y: number, d: number, w: number, o: Lay & { full?: number; rows?: number } = {}) {
  const { r } = k, q = set(k, s, y, d, o), rows = o.rows ?? 4, high = rows * 0.46 + 0.1; for (const x of [-1, 1]) for (const z of [0.03, 0.40]) q('steel', box(0.04, high, 0.04, 0.005), x * (w / 2 - 0.02), high / 2, z, { tint: 0x8c908c })
  for (let j = 0; j < rows; j++) { const h = 0.12 + j * 0.46; q('steel', box(w, 0.028, 0.42, 0.005), 0, h, 0.215, { tint: 0x9a9c94, rz: r.chance(0.12) ? 0.03 : 0 }); for (let x = -w / 2 + 0.16; x < w / 2 - 0.12;) { const t = r.range(0.10, 0.34); if (r.chance(o.full ?? 0.7)) fill(q, r, x + t / 2, h + 0.014, 0.21, t) ; x += t + r.range(0.02, 0.10) } }
}
function fill(q: Part, r: Kit['r'], x: number, y: number, z: number, t: number) {
  const kind = r()
  if (kind < 0.38) { const h = r.range(0.14, 0.32); q('wood', box(t, h, 0.30, 0.008), x, y + h / 2, z, { tint: r.pick([0xa88a64, 0x92764f, 0xb89c76]), ry: r.range(-0.06, 0.06) }); q('cloth', box(t * 0.5, h * 0.35, 0.004, 0), x, y + h * 0.55, z + 0.153, { tint: 0xb8b09a }) }
  else if (kind < 0.62) { const h = r.range(0.12, 0.28), R = Math.min(0.10, t / 2); q('enamel', cylinder(R, h, 14, 0.008), x, y + h / 2, z, { tint: r.pick([0x8a9a94, 0xb06a4a, 0xa8a088, 0x5a6a74]) }); q('steel', cylinder(R + 0.006, 0.018, 14, 0.003), x, y + h - 0.02, z) }
  else if (kind < 0.85) { for (let i = 0; i < t / 0.06; i++) { const h = r.range(0.22, 0.30); q('enamel', box(0.048, h, 0.24, 0.006), x - t / 2 + i * 0.058 + 0.03, y + h / 2, z, { tint: r.pick([0x4a5a5c, 0x7a4a38, 0x8a7c5a, 0x3c4a44]), rz: r.chance(0.2) ? 0.10 : 0 }) } }
  else { q('metal', box(t, 0.11, 0.28, 0.01), x, y + 0.055, z, { tint: 0x9aa09c }); q('dark', box(t * 0.4, 0.03, 0.01, 0), x, y + 0.06, z + 0.143) }
}
/** Things a ceiling lets go of: panels that hang by one edge. */
export function loose(k: Kit, s: number, y: number, d: number, w = 0.6, o: Lay = {}) {
  const tilt = k.r.range(0.5, 1.2) * (k.r.chance(0.5) ? 1 : -1), q = set(k, s, y, d, { ...o, rz: tilt }); q('metal', box(w, 0.018, w, 0.004), (w / 2) * Math.sign(tilt) * -1, 0, 0, { tint: o.tint ?? 0x8f9490 })
}
/** A wooden drum with cable left on it. Stands on its rims, or lies flat like a table. */
export function drum(k: Kit, s: number, y: number, d: number, R = 0.5, w = 0.5, lying = false, ry = 0, tint = 0x9c8260) {
  const q = lying ? set(k, s, y + w / 2, d, { ry }) : set(k, s, y + R, d, { ry, rx: HALF }), side = once('drum-side', () => cylinder(1, 0.06, 28, 0.01))
  for (const e of [-1, 1]) { q('wood', side, 0, e * (w / 2 - 0.02), 0, { scale: [R, 0.7, R], tint }); q('steel', once('drum-hub', () => cylinder(0.09, 0.03, 12, 0.004)), 0, e * (w / 2 + 0.008), 0, { tint: 0x9a9690 }); for (let i = 0; i < 6; i++) q('steel', once('drum-bolt', () => cylinder(0.018, 0.03, 6, 0.003)), Math.cos(i) * R * 0.5, e * (w / 2 + 0.006), Math.sin(i) * R * 0.5) }
  const n = Math.round((w - 0.12) / 0.05); for (let i = 0; i < n; i++) q('rubber', once('drum-wind', () => ring(1, 0.07, 0.08, 26, 0.02)), 0, -w / 2 + 0.085 + i * 0.05, 0, { scale: [R * 0.72, 0.6, R * 0.72] }); q('dark', once('drum-core', () => cylinder(1, 1, 20, 0)), 0, 0, 0, { scale: [R * 0.66, w - 0.1, R * 0.66] })
}
/** A ladder leaning on a wall behind it: `reach` is how far its foot stands out. */
export function ladder(k: Kit, s: number, y: number, d: number, high: number, reach = 0.7, o: Lay & { wood?: boolean } = {}) {
  const q = set(k, s, y, d, o), m = o.wood ? 'wood' : 'steel', tint = o.tint ?? (o.wood ? 0xb0906a : 0xa8aaa4), long = Math.hypot(high, reach), tilt = -Math.atan2(reach, high)
  for (const x of [-0.21, 0.21]) q(m, box(0.035, long, 0.07, 0.006), x, high / 2, reach / 2, { rx: tilt, tint }); for (let h = 0.28; h < high - 0.1; h += 0.29) q(m, once('rung', () => cylinder(0.016, 0.42, 8, 0)), 0, h, reach * (1 - h / high), { rz: HALF, tint })
}
/** A cabinet of machines in a frame, front towards the lens. */
export function rack(k: Kit, s: number, y: number, d: number, o: Lay & { high?: number; full?: number } = {}) {
  const { r } = k, q = set(k, s, y, d, o), h = o.high ?? 2.0; for (const x of [-0.31, 0.31]) { q('dark', box(0.05, h, 0.7, 0.006), x, h / 2, 0); for (let i = 0; i < h / 0.16; i++) q('steel', once('rack-hole', () => box(0.012, 0.05, 0.006, 0)), x, 0.12 + i * 0.16, 0.352) }
  q('dark', box(0.67, 0.05, 0.72, 0.008), 0, h, 0); q('dark', box(0.67, 0.08, 0.72, 0.008), 0, 0.04, 0); q('silhouette', box(0.57, h - 0.12, 0.02, 0), 0, h / 2, -0.33)
  for (let up = 0.14; up < h - 0.14;) { const t = r.pick([0.044, 0.088, 0.088, 0.176]); if (r.chance(o.full ?? 0.8)) { const out = r.chance(0.1) ? 0.14 : 0; q(r.chance(0.3) ? 'enamel' : 'metal', box(0.56, t - 0.006, 0.5, 0.004), 0, up + t / 2, 0.09 + out, { tint: r.pick([0x6a727a, 0x4e565e, 0x7c8488]) }); q('steel', once('rack-grip', () => box(0.02, 0.034, 0.03, 0.003)), -0.255, up + t / 2, 0.355 + out); q('steel', once('rack-grip', () => box(0.02, 0.034, 0.03, 0.003)), 0.255, up + t / 2, 0.355 + out); if (t > 0.06) for (let i = 0; i < 4; i++) q('silhouette', once('rack-slot', () => box(0.07, 0.03, 0.004, 0)), -0.15 + i * 0.1, up + t / 2, 0.343 + out) } up += t }
}
/** Rubbish in a bag, tied, and slumped where it was dropped. */
export function sack(k: Kit, s: number, y: number, d: number, size = 1, tint = 0x5a6064) {
  const kind = Math.floor(k.r() * 3); k.put('rubber', once('sack' + kind, () => {
    const g = lathe([[0, 0], [0.22, 0], [0.31, 0.10], [0.30, 0.26], [0.20, 0.42], [0.06, 0.52], [0.045, 0.55], [0.11, 0.64], [0.02, 0.60], [0, 0.58]], 20, { soft: true }), p = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), h = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), w = 1 + 0.10 * Math.sin(a * 3 + kind * 2) + 0.07 * Math.sin(a * 5 - h * 9 + kind); p.setXYZ(i, x * w, h * (1 + 0.06 * Math.sin(a * 2 + kind)), z * w) } return smooth(g)
  }), s, y, d, { ry: k.r() * TAU, rz: k.r.range(-0.12, 0.12), scale: size, tint })
}
/** Boards nailed together to be carried by a fork. */
export function pallet(k: Kit, s: number, y: number, d: number, n = 1, o: Lay = {}) {
  for (let j = 0; j < n; j++) { const q = set(k, s, y + j * 0.135, d, { ...o, ry: (o.ry ?? 0) + (j ? k.r.range(-0.07, 0.07) : 0) }), tint = o.tint ?? 0x9a825e; for (const z of [-0.36, 0, 0.36]) q('wood', box(1.1, 0.075, 0.09, 0.006), 0, 0.06, z, { tint: 0x7c664a }); for (let i = 0; i < 6; i++) if (!k.r.chance(0.06)) q('wood', once('pallet-board', () => box(0.13, 0.022, 0.8, 0.004)), -0.485 + i * 0.194, 0.108, 0, { tint }); for (const x of [-0.45, 0, 0.45]) q('wood', once('pallet-foot', () => box(0.11, 0.022, 0.8, 0.004)), x, 0.011, 0, { tint }) }
}
/** Blown inside out by the wind, and given up. */
export function umbrella(k: Kit, s: number, y: number, d: number, tint = 0x8a3a30) {
  const q = set(k, s, y + 0.30, d, { ry: k.r() * 6, rz: 1.95 }); q('dark', once('umbrella-stick', () => cylinder(0.009, 0.95, 6, 0)), 0, -0.25, 0); const rib = once('umbrella-rib', () => tube([at3(0, 0.2, 0), at3(0.26, 0.15, 0), at3(0.48, -0.02, 0)], 0.005, 6, 4))
  const cloth = once('umbrella', () => { const p: number[] = [], n: number[] = [], c = Math.cos(TAU / 8), z = Math.sin(TAU / 8), tri = (...l: THREE.Vector3[]) => { const m = l[1]!.clone().sub(l[0]!).cross(l[2]!.clone().sub(l[0]!)).normalize(); for (const v of l) { p.push(v.x, v.y, v.z); n.push(m.x, m.y, m.z) } }, a = at3(0, 0.2, 0), b = at3(0.26, 0.15, 0), e = at3(0.48, -0.02, 0), turn = (v: THREE.Vector3) => at3(v.x * c, v.y, -v.x * z), B = turn(b), E = turn(e); for (const flip of [false, true]) { const t = (x: THREE.Vector3, yy: THREE.Vector3, zz: THREE.Vector3) => flip ? tri(x, zz, yy) : tri(x, yy, zz); t(a, b, B); t(b, e, E); t(b, E, B) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return ready(g) })
  for (let i = 0; i < 8; i++) { q('steel', rib, 0, 0, 0, { ry: (i / 8) * TAU }); if (i !== 2 && i !== 5) q('cloth', cloth, 0, 0, 0, { ry: (i / 8) * TAU, tint }) }
}
/** Water for the fire brigade. */
export function hydrant(k: Kit, s: number, y: number, d: number, tint = 0xb84a34) {
  const q = set(k, s, y, d); q('enamel', once('hydrant', () => lathe([[0, 0], [0.17, 0], [0.17, 0.05], [0.11, 0.07], [0.105, 0.52], [0.14, 0.54], [0.14, 0.59], [0.11, 0.62], [0.07, 0.70], [0.03, 0.73], [0.03, 0.78], [0, 0.78]], 20)), 0, 0, 0, { tint }); for (const [x, z, a] of [[0.13, 0, HALF], [-0.13, 0, HALF]] as const) { q('enamel', once('hydrant-arm', () => cylinder(0.055, 0.10, 14, 0.008)), x, 0.42, z, { rz: a, tint }); q('steel', once('hydrant-cap', () => cylinder(0.035, 0.05, 6, 0.004)), x * 1.55, 0.42, z, { rz: a }) } q('enamel', once('hydrant-front', () => cylinder(0.075, 0.12, 16, 0.01)), 0, 0.38, 0.13, { rx: HALF, tint }); q('steel', once('hydrant-cap', () => cylinder(0.035, 0.05, 6, 0.004)), 0, 0.38, 0.21, { rx: HALF })
}
/** A carton the rain has already reached. */
export function carton(k: Kit, s: number, y: number, d: number, size = 1, ry = 0, tint = 0xa8845a) {
  const q = set(k, s, y, d, { ry }), w = 0.46 * size, h = 0.34 * size, z = 0.36 * size; q('wood', box(w, h, z, 0.004), 0, h / 2, 0, { tint }); for (const e of [-1, 1]) q('wood', box(w, 0.006, z * 0.48, 0), 0, h + 0.05 * size, e * z * 0.66, { rx: e * 0.6, tint }); q('silhouette', box(w - 0.03, 0.004, z - 0.03, 0), 0, h + 0.002, 0); q('cloth', box(0.05 * size, h * 0.98, 0.003, 0), 0, h / 2, z / 2 + 0.003, { tint: 0xc0ae8a })
}
