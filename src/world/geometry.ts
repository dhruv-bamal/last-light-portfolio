import * as THREE from 'three'
import { finish, type Steps } from '../core/steps'
import type { MaterialName } from '../engine/materials'
import type { Path } from './path'

export type P2 = [number, number]
/** Collects triangles with everything the weathered materials need: normals, uvs in metres, and how exposed an edge is. */
class Builder {
  private p: number[] = []; private n: number[] = []; private w: number[] = []
  private point(v: THREE.Vector3, m: THREE.Vector3, wear: number) { this.p.push(v.x, v.y, v.z); this.n.push(m.x, m.y, m.z); this.w.push(wear) }
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, na: THREE.Vector3, nb: THREE.Vector3, nc: THREE.Vector3, wear = 0) { this.point(a, na, wear); this.point(b, nb, wear); this.point(c, nc, wear) }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, na: THREE.Vector3, nb = na, nc = na, nd = na, wear = 0) {
    this.tri(a, b, c, na, nb, nc, wear)
    this.tri(a, c, d, na, nc, nd, wear)
  }
  done() { return solid(new Float32Array(this.p), new Float32Array(this.n), new Float32Array(this.w)) }
}
function solid(position: Float32Array, normal: Float32Array, wear: Float32Array) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  g.setAttribute('aWear', new THREE.BufferAttribute(wear, 1))
  return boxUv(g)
}
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Projects texture coordinates from the side each triangle faces, in metres, so texture scale never stretches. */
export function boxUv(g: THREE.BufferGeometry, metres = 1): THREE.BufferGeometry {
  if (g.index) g = g.toNonIndexed()
  const p = g.getAttribute('position').array, n = g.getAttribute('normal').array, count = p.length / 3, uv = new Float32Array(count * 2)
  for (let i = 0; i < count; i += 3) {
    const o = i * 3, nx = Math.abs(n[o]! + n[o + 3]! + n[o + 6]!), ny = Math.abs(n[o + 1]! + n[o + 4]! + n[o + 7]!), nz = Math.abs(n[o + 2]! + n[o + 5]! + n[o + 8]!)
    const side = nx >= ny && nx >= nz, u = side ? 2 : 0, v = side || ny < nz ? 1 : 2
    for (let k = i; k < i + 3; k++) { uv[k * 2] = p[k * 3 + u]! / metres; uv[k * 2 + 1] = p[k * 3 + v]! / metres }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  if (!g.getAttribute('aWear')) g.setAttribute('aWear', new THREE.BufferAttribute(new Float32Array(count), 1))
  return g
}

/**
 * Every bevelled box has the same corners; only its size differs. So the shape is worked out once, for a box of half size 10 with edges of 1:
 * for each point on which side of the middle it lies (`side`), and along which axes it is drawn in by the bevel (`inset`).
 */
let pattern: { side: Float32Array; inset: Float32Array; normal: Float32Array; wear: Float32Array } | null = null
function boxPattern() {
  const b = new Builder(), size = [10, 10, 10], e = 1
  const axis = [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)]
  const at = (i: number, si: number, j: number, sj: number, k: number, sk: number, flush: number) => {
    const out = v3(0, 0, 0)
    for (const [axisIndex, sign] of [[i, si], [j, sj], [k, sk]] as const) out.addScaledVector(axis[axisIndex]!, sign * (size[axisIndex]! - (axisIndex === flush ? 0 : e)))
    return out
  }
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const j = (i + 1) % 3, k = (i + 2) % 3, n = axis[i]!.clone().multiplyScalar(s)
    const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, q]) => at(i, s, j, a!, k, q!, i))
    if (s > 0) b.quad(c[0]!, c[1]!, c[2]!, c[3]!, n); else b.quad(c[3]!, c[2]!, c[1]!, c[0]!, n)
    // The edge shared with the next axis, once per pair.
    for (const t of [1, -1]) {
      const m = axis[j]!.clone().multiplyScalar(t), q = [at(i, s, j, t, k, 1, i), at(i, s, j, t, k, -1, i), at(i, s, j, t, k, -1, j), at(i, s, j, t, k, 1, j)]
      if (s * t > 0) b.quad(q[0]!, q[1]!, q[2]!, q[3]!, n, n, m, m, 1); else b.quad(q[3]!, q[2]!, q[1]!, q[0]!, m, m, n, n, 1)
    }
  }
  for (const a of [1, -1]) for (const c of [1, -1]) for (const f of [1, -1]) {
    const q = [at(0, a, 1, c, 2, f, 0), at(0, a, 1, c, 2, f, 1), at(0, a, 1, c, 2, f, 2)], n = [v3(a, 0, 0), v3(0, c, 0), v3(0, 0, f)]
    if (a * c * f > 0) b.tri(q[0]!, q[1]!, q[2]!, n[0]!, n[1]!, n[2]!, 1); else b.tri(q[2]!, q[1]!, q[0]!, n[2]!, n[1]!, n[0]!, 1)
  }
  const g = b.done(), p = g.getAttribute('position').array as Float32Array
  return { side: p.map(Math.sign), inset: p.map((v) => (Math.abs(v) === 10 ? 0 : 1)), normal: g.getAttribute('normal').array as Float32Array, wear: g.getAttribute('aWear').array as Float32Array }
}
/** A box whose edges are rounded off and catch the light. Origin in its centre. */
export function box(w: number, h: number, d: number, bevel = Math.min(0.03, Math.min(w, h, d) * 0.2)) {
  const { side, inset, normal, wear } = (pattern ??= boxPattern()), half = [w / 2, h / 2, d / 2], p = new Float32Array(side.length)
  for (let i = 0; i < p.length; i++) p[i] = side[i]! * (half[i % 3]! - inset[i]! * bevel)
  return solid(p, normal.slice(), wear.slice())
}

/** The corners of each face of a turned shape, as two triangles: 0 and 1 on its lower ring, 2 and 3 on its upper one. */
const LATHE = [0, 1, 2, 0, 2, 3]
/** Spins a profile of [radius, y] points around y. Short segments count as rounded, worn edges. */
export function lathe(profile: P2[], sides = 24, options: { from?: number; to?: number; soft?: boolean } = {}) {
  // Two points in one place have no direction, and no light would know what to do with them.
  profile = profile.filter((q, i) => i === 0 || Math.hypot(q[0] - profile[i - 1]![0], q[1] - profile[i - 1]![1]) > 1e-6)
  const from = options.from ?? 0, to = options.to ?? Math.PI * 2, angles = Array.from({ length: sides + 1 }, (_, k) => from + ((to - from) * k) / sides), cos = angles.map(Math.cos), sin = angles.map(Math.sin)
  const seg = profile.slice(1).map((q, i) => {
    const p = profile[i]!, dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1
    return { len, n: [dy / len, -dx / len] as P2 }
  })
  const longest = Math.max(...seg.map((s) => s.len)), total = seg.length * sides * 6, position = new Float32Array(total * 3), normal = new Float32Array(total * 3), wear = new Float32Array(total)
  let o = 0
  for (const [i, s] of seg.entries()) {
    const rim = !options.soft && s.len < longest * 0.22 && s.len < 0.09, before = seg[i - 1], after = seg[i + 1]
    const mix = (a: P2, c?: P2): P2 => { if (!c) return a; const x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y) || 1; return [x / l, y / l] }
    const n0 = options.soft ? mix(s.n, before?.n) : rim && before ? before.n : s.n, n1 = options.soft ? mix(s.n, after?.n) : rim && after ? after.n : s.n
    const p = profile[i]!, q = profile[i + 1]!, worn = rim ? 1 : 0
    for (let k = 0; k < sides; k++) for (const c of LATHE) {
      const at = c < 2 ? p : q, n = c < 2 ? n0 : n1, a = k + (c === 0 || c === 3 ? 1 : 0)
      position[o] = cos[a]! * at[0]; position[o + 1] = at[1]; position[o + 2] = sin[a]! * at[0]
      normal[o] = cos[a]! * n[0]; normal[o + 1] = n[1]; normal[o + 2] = sin[a]! * n[0]
      wear[o / 3] = worn; o += 3
    }
  }
  return solid(position, normal, wear)
}
export function cylinder(r: number, h: number, sides = 20, bevel = Math.min(0.02, r * 0.2, h * 0.2), top = r) {
  return lathe([[0, -h / 2], [r - bevel, -h / 2], [r, -h / 2 + bevel], [top, h / 2 - bevel], [top - bevel, h / 2], [0, h / 2]], sides)
}
export function ring(r: number, thick: number, h: number, sides = 32, bevel = Math.min(thick, h) * 0.2) {
  const i = r - thick / 2, o = r + thick / 2, y = h / 2, b = bevel
  return lathe([[i + b, -y], [o - b, -y], [o, -y + b], [o, y - b], [o - b, y], [i + b, y], [i, y - b], [i, -y + b], [i + b, -y]], sides)
}
export const sphere = (r: number, wide = 24, high = 14) => boxUv(new THREE.SphereGeometry(r, wide, high))

/** Without the faces that have no size: corners in one line leave them behind when an outline is filled. */
function solidOnly(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), a = v3(0, 0, 0), b = v3(0, 0, 0), c = v3(0, 0, 0), keep: number[] = []
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); if (b.cross(c).lengthSq() > 1e-14) keep.push(i, i + 1, i + 2) }
  if (keep.length === p.count) return g
  const out = new THREE.BufferGeometry()
  for (const [name, from] of Object.entries(g.attributes)) { const size = from.itemSize, to = new Float32Array(keep.length * size); keep.forEach((i, j) => { for (let n = 0; n < size; n++) to[j * size + n] = from.array[i * size + n]! }); out.setAttribute(name, new THREE.BufferAttribute(to, size)) }
  return out
}
/** A flat outline given depth, with a small bevel. Drawn in x and y, centred on z. */
export function plate(outline: P2[], depth: number, bevel = 0.01, holes: P2[][] = []) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  shape.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))))
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, bevelOffset: -bevel, steps: 1 })
  g.translate(0, 0, -(depth - bevel * 2) / 2)
  const flat = boxUv(solidOnly(g)), n = flat.getAttribute('normal'), wear = flat.getAttribute('aWear') as THREE.BufferAttribute
  for (let i = 0; i < n.count; i++) if (Math.abs(n.getZ(i)) > 0.2 && Math.abs(n.getZ(i)) < 0.9) wear.setX(i, 1)
  return flat
}
/** One soft surface: every corner takes the mean of the faces that meet there. */
export function smooth(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position') as THREE.BufferAttribute, n = g.getAttribute('normal') as THREE.BufferAttribute, sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${p.getX(i).toFixed(4)} ${p.getY(i).toFixed(4)} ${p.getZ(i).toFixed(4)}`
  const a = v3(0, 0, 0), b = v3(0, 0, 0), c = v3(0, 0, 0)
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); for (let j = 0; j < 3; j++) { const at = key(i + j), was = sum.get(at); if (was) was.add(b); else sum.set(at, b.clone()) } }
  for (let i = 0; i < p.count; i++) { a.copy(sum.get(key(i))!).normalize(); n.setXYZ(i, a.x, a.y, a.z) }
  return g
}
export const circle = (r: number, sides = 24, x = 0, y = 0): P2[] => Array.from({ length: sides }, (_, i) => [x + Math.cos((i / sides) * Math.PI * 2) * r, y + Math.sin((i / sides) * Math.PI * 2) * r])

export function tube(points: THREE.Vector3[], r: number, sides = 8, detail = 6) {
  return boxUv(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'centripetal'), Math.max(2, (points.length - 1) * detail), r, sides, false))
}
/** A tapering limb through the given points: trunks, branches, roots. */
export function limb(points: THREE.Vector3[], radii: number[], sides = 6) {
  const b = new Builder(), uv: number[] = [], rings: { at: THREE.Vector3; out: THREE.Vector3 }[][] = [], along: number[] = [0], ref = v3(0.31, 0.12, 0.94)
  for (const [i, p] of points.entries()) {
    const way = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p).normalize(), side = ref.clone().addScaledVector(way, -ref.dot(way)).normalize(), up = way.clone().cross(side)
    ref.copy(side)
    if (i) along.push(along[i - 1]! + p.distanceTo(points[i - 1]!))
    rings.push(Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * Math.PI * 2, out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); return { at: p.clone().addScaledVector(out, radii[i]!), out } }))
  }
  const round_ = Math.max(1, Math.round((radii[0]! * Math.PI * 2) / 0.75)) * 0.75
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const [a, c, d, e] = [rings[i - 1]![k]!, rings[i - 1]![k + 1]!, rings[i]![k + 1]!, rings[i]![k]!], u0 = (k / sides) * round_, u1 = ((k + 1) / sides) * round_, y0 = along[i - 1]!, y1 = along[i]!
    b.quad(a.at, c.at, d.at, e.at, a.out, c.out, d.out, e.out)
    uv.push(u0, y0, u1, y0, u1, y1, u0, y0, u1, y1, u0, y1)
  }
  // A sawn or broken end is wood as well, not a hole.
  for (const [e, last] of [[rings[0]!, false], [rings.at(-1)!, true]] as const) {
    const r = radii[last ? radii.length - 1 : 0]!; if (r < 0.05) continue
    const mid = points[last ? points.length - 1 : 0]!, way = e[0]!.out.clone().cross(e[1]!.out).normalize().multiplyScalar(last ? 1 : -1)
    for (let k = 0; k < sides; k++) { const [p, q] = last ? [e[k]!, e[k + 1]!] : [e[k + 1]!, e[k]!]; b.tri(mid, p.at, q.at, way, way, way); uv.push(0, 0, r, 0, r, r) }
  }
  const g = b.done()
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}
/** Four flat sides meeting in a point. */
export const spire = (half: number, h: number) => boxUv(new THREE.ConeGeometry(half * Math.SQRT2, h, 4).rotateY(Math.PI / 4).toNonIndexed(), 1)

/** A cable hanging between two points. */
export function cable(a: THREE.Vector3, b: THREE.Vector3, sag: number, r = 0.03, sides = 6, detail = 14) {
  const points = Array.from({ length: detail + 1 }, (_, i) => { const t = i / detail; return a.clone().lerp(b, t).add(v3(0, -sag * 4 * t * (1 - t), 0)) })
  return tube(points, r, sides, 1)
}
/** A lump of broken concrete. */
let lump: { at: Float32Array; corner: number[] } | null = null
export function rubble(size: number, random: () => number) {
  if (!lump) {
    // Corners that several faces share must move together, or the lump would come apart.
    const at = new THREE.IcosahedronGeometry(1, 1).getAttribute('position').array as Float32Array, met = new Map<string, number>(), corner: number[] = []
    for (let i = 0; i < at.length; i += 3) { const key = [at[i]!, at[i + 1]!, at[i + 2]!].map((v) => v.toFixed(3)).join(); if (!met.has(key)) met.set(key, met.size); corner.push(met.get(key)!) }
    lump = { at, corner }
  }
  const { at, corner } = lump, p = new Float32Array(at.length), out: number[] = []
  for (let i = 0; i < corner.length; i++) {
    const c = corner[i]!, k = (out[c] ??= 0.62 + random() * 0.55), o = i * 3
    p[o] = Math.fround(at[o]! * size) * k; p[o + 1] = Math.fround(at[o + 1]! * size) * k * 0.72; p[o + 2] = Math.fround(at[o + 2]! * size) * k
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3))
  g.computeVertexNormals()
  return boxUv(g)
}

/** Carries a cross-section (d, y) along the path: floors, walls, ledges and pipes that follow every bend. */
export function sweep(path: Path, section: P2[], s0: number, s1: number, options: { step?: number; closed?: boolean; /** Close it at its beginning, and at its end. */ caps?: [boolean, boolean]; y?: (s: number) => number; round?: boolean } = {}) {
  const b = new Builder(), step = options.step ?? 1, count = Math.max(1, Math.round((s1 - s0) / step)), loop = options.closed ? [...section, section[0]!] : section
  const lens = loop.map((q, i) => (i ? Math.hypot(q[0] - loop[i - 1]![0], q[1] - loop[i - 1]![1]) : 0)), uv: number[] = []
  let run = 0
  const along = lens.map((l) => (run += l))
  for (let i = 0; i < count; i++) {
    const sa = s0 + ((s1 - s0) * i) / count, sb = s0 + ((s1 - s0) * (i + 1)) / count, ya = options.y?.(sa) ?? 0, yb = options.y?.(sb) ?? 0
    const aa = path.angle(sa), ab = path.angle(sb)
    for (let k = 1; k < loop.length; k++) {
      const p = loop[k - 1]!, q = loop[k]!, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1
      const flat: P2 = [-dy / l, dx / l]
      const n = (m: P2, angle: number) => v3(Math.sin(angle) * m[0], m[1], Math.cos(angle) * m[0])
      const np: P2 = options.round ? unit(p) : flat, nq: P2 = options.round ? unit(q) : flat
      b.quad(path.point(sa, p[1] + ya, p[0]), path.point(sa, q[1] + ya, q[0]), path.point(sb, q[1] + yb, q[0]), path.point(sb, p[1] + yb, p[0]), n(np, aa), n(nq, aa), n(nq, ab), n(np, ab), l < 0.06 ? 1 : 0)
      const va = along[k - 1]!, vb = along[k]!
      uv.push(sa, va, sa, vb, sb, vb, sa, va, sb, vb, sb, va)
    }
  }
  if (options.closed && options.caps) for (const last of [false, true]) {
    if (!options.caps[last ? 1 : 0]) continue
    const s = last ? s1 : s0, y = options.y?.(s) ?? 0, a = path.angle(s), way = v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(last ? 1 : -1), at = section.map(([d, h]) => path.point(s, h + y, d))
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(section.map(([d, h]) => new THREE.Vector2(d, h)), []) as [number, number, number][]) {
      const out = at[j]!.clone().sub(at[i]!).cross(at[k]!.clone().sub(at[i]!)).dot(way) > 0, [q, r] = out ? [j, k] : [k, j]
      b.tri(at[i]!, at[q]!, at[r]!, way, way, way); for (const c of [i, q, r]) uv.push(...section[c]!)
    }
  }
  const g = b.done()
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)) // follows the path instead of the world
  return g
  function unit(m: P2): P2 { const cx = section.reduce((t, c) => t + c[0], 0) / section.length, cy = section.reduce((t, c) => t + c[1], 0) / section.length, x = m[0] - cx, y = m[1] - cy, l = Math.hypot(x, y) || 1; return [x / l, y / l] }
}

/** Cross-sections for `sweep`, given clockwise so they face outwards. */
export const round = (d: number, y: number, r: number, sides = 14): P2[] => circle(r, sides).reverse().map(([x, h]) => [d + x, y + h])
export const bar = (d0: number, d1: number, y0: number, y1: number, e = 0.02): P2[] => [[d0 + e, y1], [d1 - e, y1], [d1, y1 - e], [d1, y0 + e], [d1 - e, y0], [d0 + e, y0], [d0, y0 + e], [d0, y1 - e]]

const scale: Record<MaterialName, number> = { panel: 4.5, steel: 2, dark: 2, concrete: 4, floor: 4, ground: 4, enamel: 1, accent: 1, rubber: 1, moss: 1.5, leaf: 1.5, grate: 1, silhouette: 2, street: 4, paving: 4, brick: 6, bark: 1.5, wood: 2, turf: 5, water: 4, foliage: 1, grass: 1, cloth: 1, marble: 4, carpet: 2, ceiling: 2.4, metal: 2, hull: 3, trim: 3, pad: 6 }
interface Piece { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 | null; tint: THREE.Color; shift: P2 }

/** Merges everything made of one material into one mesh per stretch of path, which keeps draw calls low and culling useful. */
export class Batch {
  private groups = new Map<string, Piece[]>()
  private count = 0
  constructor(private materials: Record<MaterialName, THREE.Material>, private stretch = 24) {}
  /** `layer` 'far' and 'near' pieces cast no shadows. `s` only decides which stretch a piece belongs to. */
  add(material: MaterialName, geometry: THREE.BufferGeometry, matrix: THREE.Matrix4 | null, options: { tint?: THREE.ColorRepresentation; s?: number; layer?: 'play' | 'far' | 'near' } = {}) {
    const key = `${material}|${options.layer ?? 'play'}|${Math.floor((options.s ?? matrix?.elements[12] ?? 0) / this.stretch)}`
    const list = this.groups.get(key) ?? []
    // Shifting the texture for every piece hides that they share one.
    this.count++
    list.push({ geometry, matrix, tint: new THREE.Color(options.tint ?? 0xffffff), shift: material === 'foliage' ? [0, 0] : [(this.count * 0.381) % 1, (this.count * 0.727) % 1] })
    this.groups.set(key, list)
    return this
  }
  build() { return finish(this.pieces()) }
  /** The same, one mesh at a time. */
  *pieces(): Steps<THREE.Group> {
    const group = new THREE.Group()
    for (const [key, pieces] of this.groups) {
      const [material, layer] = key.split('|') as [MaterialName, string]
      const flat = pieces.map((p) => ({ ...p, g: p.geometry.index ? p.geometry.toNonIndexed() : p.geometry }))
      const total = flat.reduce((n, p) => n + p.g.getAttribute('position').count, 0)
      const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), uv = new Float32Array(total * 2), color = new Float32Array(total * 3), wear = new Float32Array(total)
      const nm = new THREE.Matrix3(), tile = scale[material]
      let o = 0
      for (const { g, matrix, tint, shift } of flat) {
        const p = g.getAttribute('position').array, n = g.getAttribute('normal').array, t = g.getAttribute('uv').array, w = g.getAttribute('aWear')?.array, own = g.getAttribute('color')?.array, count = p.length / 3
        const flip = matrix ? matrix.determinant() < 0 : false, e = matrix?.elements, m = matrix ? nm.getNormalMatrix(matrix).elements : null
        for (let i = 0; i < count; i++, o++) {
          const k = flip ? i - (i % 3) + (2 - (i % 3)) : i, a = k * 3, q = o * 3
          let x = p[a]!, y = p[a + 1]!, z = p[a + 2]!
          if (e) { const u = x, v = y, s = z; x = e[0]! * u + e[4]! * v + e[8]! * s + e[12]!; y = e[1]! * u + e[5]! * v + e[9]! * s + e[13]!; z = e[2]! * u + e[6]! * v + e[10]! * s + e[14]! }
          position[q] = x; position[q + 1] = y; position[q + 2] = z
          x = n[a]!; y = n[a + 1]!; z = n[a + 2]!
          if (m) { const u = x, v = y, s = z; x = m[0]! * u + m[3]! * v + m[6]! * s; y = m[1]! * u + m[4]! * v + m[7]! * s; z = m[2]! * u + m[5]! * v + m[8]! * s; const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l }
          normal[q] = x; normal[q + 1] = y; normal[q + 2] = z
          uv[o * 2] = t[k * 2]! / tile + shift[0]; uv[o * 2 + 1] = t[k * 2 + 1]! / tile + shift[1]
          color[q] = own ? tint.r * own[a]! : tint.r; color[q + 1] = own ? tint.g * own[a + 1]! : tint.g; color[q + 2] = own ? tint.b * own[a + 2]! : tint.b
          wear[o] = w ? w[k]! : 0
        }
      }
      const g = new THREE.BufferGeometry()
      for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3], ['aWear', wear, 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(data, size))
      g.computeBoundingSphere()
      const mesh = new THREE.Mesh(g, this.materials[material])
      mesh.name = key
      mesh.castShadow = layer === 'play'
      mesh.receiveShadow = layer !== 'near'
      mesh.matrixAutoUpdate = false
      group.add(mesh)
      yield
    }
    this.groups.clear()
    return group
  }
}
