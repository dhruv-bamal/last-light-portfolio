import * as THREE from 'three'
import { clamp, type Rng, rng, smooth, TAU } from '../core/math'
import { limb } from './geometry'

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const UP = v3(0, 1, 0)

/** A sprig of leaves on a flat card: where it sits, which way its crown bulges, how large, how dark, and how freely it moves. */
export interface Card { p: THREE.Vector3; out: THREE.Vector3; size: number; shade: number; sway: number; face?: THREE.Vector3; warm?: number }
export function cards(list: Card[], r: Rng) {
  const p: number[] = [], n: number[] = [], t: number[] = [], c: number[] = [], w: number[] = []
  for (const k of list) {
    const face = k.face ? k.face.clone().add(v3(r.range(-0.45, 0.45), r.range(-0.45, 0.45), r.range(-0.45, 0.45))).normalize() : v3(r.range(-1, 1), r.range(-0.55, 0.9), r.range(-1, 1)).normalize()
    const a = r() * TAU, side = v3(face.z, 0.02, -face.x).normalize(), up = face.clone().cross(side), u = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), v = face.clone().cross(u), h = k.size / 2, warm = k.warm ?? 0
    const corner = (x: number, y: number) => k.p.clone().addScaledVector(u, x * h).addScaledVector(v, y * h)
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      p.push(...corner(x, y).toArray()); n.push(k.out.x, k.out.y, k.out.z); t.push(x * 0.5 + 0.5, y * 0.5 + 0.5)
      c.push(k.shade * (1 + warm * 0.9), k.shade * (1 + warm * 0.12), k.shade * (1 - warm * 0.4)); w.push(k.sway)
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['uv', t, 2], ['color', c, 3], ['aWear', w, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  return g
}

export interface Species { height: number; spread: number; trunk: number; leaves: number; fork?: number; size?: number; simple?: boolean }
/** Grows a tree from its seed: limbs that reach for the light, and leaves at the ends of them. */
export function growTree(seed: number, o: Species) {
  const r = rng(seed), wood: THREE.BufferGeometry[] = [], tips: { p: THREE.Vector3; level: number }[] = []
  const grow = (from: THREE.Vector3, way: THREE.Vector3, length: number, radius: number, level: number) => {
    const n = level ? 4 : 7, points = [from.clone()], d = way.clone(), at = from.clone()
    for (let i = 1; i <= n; i++) {
      d.add(v3(r.range(-1, 1), r.range(-0.6, 0.8), r.range(-1, 1)).multiplyScalar(level ? 0.24 : 0.11)).addScaledVector(UP, level === 0 ? 0.06 : level === 1 ? 0.10 : -0.03).normalize()
      points.push(at.addScaledVector(d, length / n).clone())
    }
    const end = level ? 0.35 : 0.42, radii = points.map((_, i) => radius * (1 - (1 - end) * (i / n)) * (level === 0 && i === 0 ? 1.55 : 1))
    if (!(o.simple && level === 3)) wood.push(limb(points, radii, (o.simple ? [6, 4, 3] : [9, 6, 5, 3])[level]!))
    if (level >= 2) for (let i = 1; i <= n; i++) tips.push({ p: points[i]!, level })
    if (level === 3) return
    const count = [o.fork ?? 6, 4, 3][level]!, first = [0.42, 0.30, 0.25][level]!
    for (let k = 0; k < count; k++) {
      const t = first + (1 - first) * ((k + 0.6) / count), i = Math.min(n - 1, Math.floor(t * n)), base = points[i]!.clone().lerp(points[i + 1]!, t * n - i), a = k * 2.4 + r() * 1.1, along = points[i + 1]!.clone().sub(points[i]!).normalize()
      const side = v3(Math.cos(a), 0, Math.sin(a)), out = side.addScaledVector(along, -side.dot(along)).normalize(), open = r.range(0.75, 1.15) * (level ? 0.85 : 1)
      grow(base, out.multiplyScalar(Math.sin(open)).addScaledVector(along, Math.cos(open)).normalize(), length * r.range(0.46, 0.62) * (level ? 1 : o.spread) * (1.12 - 0.35 * (k / count)), radii[i]! * r.range(0.42, 0.56), level + 1)
    }
  }
  grow(v3(), v3(r.range(-0.08, 0.08), 1, r.range(-0.08, 0.08)).normalize(), o.height * 0.62, o.trunk, 0)
  const centre = tips.reduce((s, t) => s.add(t.p), v3()).divideScalar(tips.length || 1), reach = Math.max(...tips.map((t) => t.p.distanceTo(centre)), 1), list: Card[] = []
  for (let i = 0; i < o.leaves; i++) {
    const tip = r.pick(tips), p = tip.p.clone().add(v3(r.range(-0.4, 0.4), r.range(-0.3, 0.35), r.range(-0.4, 0.4))), out = p.clone().sub(centre), k = out.length() / reach
    // Dark inside, lighter towards the sky.
    list.push({ p, out: out.normalize().addScaledVector(UP, 0.45).normalize(), size: r.range(0.55, 0.98) * (o.size ?? 1), shade: clamp(0.34 + 0.55 * k + 0.22 * smooth(-0.6, 1, (p.y - centre.y) / reach)) * r.range(0.8, 1.15), sway: 0.35 + 0.5 * k, warm: r.chance(0.22) ? r.range(0.2, 0.8) : 0 })
  }
  const crown = cards(list, r)
  return { wood: merge(wood), crown }
}
/** Joins plain geometries that share the same attributes; colour is filled in where missing. */
export function merge(list: THREE.BufferGeometry[]) {
  const g = new THREE.BufferGeometry(), total = list.reduce((n, k) => n + k.getAttribute('position').count, 0)
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aWear', 1]] as const) {
    const data = new Float32Array(total * size)
    let o = 0
    for (const k of list) { const a = k.getAttribute(name) as THREE.BufferAttribute | undefined, n = k.getAttribute('position').count * size; if (a) data.set(a.array as Float32Array, o); else if (name === 'color') data.fill(1, o, o + n); o += n }
    g.setAttribute(name, new THREE.BufferAttribute(data, size))
  }
  return g
}

/** A tuft of grass; `flowers` puts small heads on some of the stems. */
export function tuft(seed: number, o: { blades: number; height: number; wide: number; flowers?: boolean }) {
  const r = rng(seed), p: number[] = [], n: number[] = [], c: number[] = [], w: number[] = []
  const add = (v: THREE.Vector3, k: number, tint: [number, number, number], up = 0.85) => { p.push(v.x, v.y, v.z); const m = v3(v.x * 0.6, up, v.z * 0.6).normalize(); n.push(m.x, m.y, m.z); c.push(...tint); w.push(k) }
  for (let i = 0; i < o.blades; i++) {
    const a = r() * TAU, k = Math.sqrt(r()) * o.wide, base = v3(Math.cos(a) * k, -0.02, Math.sin(a) * k), h = o.height * r.range(0.45, 1), lean = v3(Math.cos(a) + r.range(-0.7, 0.7), 0, Math.sin(a) + r.range(-0.7, 0.7)).normalize().multiplyScalar(h * r.range(0.12, 0.5)), across = v3(-lean.z, 0, lean.x).normalize().multiplyScalar(o.flowers ? 0.004 : r.range(0.005, 0.010))
    const mid = base.clone().addScaledVector(lean, 0.35).add(v3(0, h * 0.58, 0)), tip = base.clone().add(lean).add(v3(0, h, 0)), dry = r.chance(0.25) ? 1 : 0
    const low: [number, number, number] = [0.030, 0.040, 0.014], high: [number, number, number] = dry ? [0.30, 0.25, 0.115] : [0.135, 0.185, 0.050], half = low.map((x, j) => (x + high[j]!) / 2) as [number, number, number]
    const L = base.clone().sub(across), R = base.clone().add(across), l = mid.clone().addScaledVector(across, -0.8), q = mid.clone().addScaledVector(across, 0.8), m = h * 0.9
    add(L, 0, low); add(R, 0, low); add(q, m, half); add(L, 0, low); add(q, m, half); add(l, m, half); add(l, m, half); add(q, m, half); add(tip, h * 2.2, high)
    if (o.flowers && i % 2 === 0) for (let j = 0; j < 5; j++) { const b = (j / 5) * TAU, e = ((j + 0.8) / 5) * TAU, s = 0.022; add(tip, h * 2.2, [0.55, 0.42, 0.10], 1); add(tip.clone().add(v3(Math.cos(b) * s, 0.006, Math.sin(b) * s)), h * 2.2, [1, 1, 1], 1); add(tip.clone().add(v3(Math.cos(e) * s, 0.006, Math.sin(e) * s)), h * 2.2, [1, 1, 1], 1) }
  }
  const g = new THREE.BufferGeometry()
  for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['aWear', w, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  return g
}

/** The same shape planted many times, in stretches so that what is behind the camera is skipped. */
export function plant(geometry: THREE.BufferGeometry, material: THREE.Material, list: { m: THREE.Matrix4; s: number; tint?: THREE.Color }[], stretch = 24, shadow = false) {
  const groups = new Map<number, typeof list>(), out: THREE.InstancedMesh[] = [], white = new THREE.Color(1, 1, 1)
  for (const k of list) { const i = Math.floor(k.s / stretch), g = groups.get(i); if (g) g.push(k); else groups.set(i, [k]) }
  for (const g of groups.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, g.length)
    g.forEach((k, i) => { mesh.setMatrixAt(i, k.m); mesh.setColorAt(i, k.tint ?? white) })
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    out.push(mesh)
  }
  return out
}
