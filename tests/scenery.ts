import * as THREE from 'three'
import { expect, it } from 'vitest'
import { type Block, TUNING, Controller } from '../src/core/Controller'
import { clamp, rng } from '../src/core/math'
import type { Materials } from '../src/engine/materials'
import { BOUNDS, blocks, chapters, floors, makePath } from '../src/world/level'
import type { Path } from '../src/world/path'

/** One chapter as this test sees it: what was built, where it can be reached, and which walls hang by themselves. */
export interface Place { chapter: number; build: (materials: Materials, path: Path) => THREE.Object3D; from: number; to: number; start: { s: number; y: number }; loose?: number[]; falling?: (c: Controller) => boolean }
const top = (b: Block, s: number) => b.top + ((b.topEnd ?? b.top) - b.top) * clamp((s - b.from) / (b.to - b.from))

type Tri = [THREE.Vector3, THREE.Vector3, THREE.Vector3]
/** Height bands of the robot, with how far it reaches along its line and towards the camera. A little smaller than it looks, so that brushing past is allowed. */
const outline = [[0.10, TUNING.baseHeight, TUNING.base, 0.5], [TUNING.baseHeight, TUNING.height, TUNING.body, 0.32]] as const
const slices = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45]

/** Every place where visible, hard scenery crosses the thin slab of space the robot moves in, as points (s, y) for a few depths. */
function crossings(place: Place) {
  const path = makePath(), paint = new THREE.MeshBasicMaterial()
  const set = place.build({ all: new Proxy({}, { get: () => paint }) } as unknown as Materials, path), found = new Map<string, { s: number; y: number; d: number; what: string }>()
  const local = (x: number, z: number) => {
    let s = clamp(x, -30, 960)
    for (let i = 0; i < 12; i++) { const p = path.point(s), a = path.angle(s); s += (x - p.x) * Math.cos(a) - (z - p.z) * Math.sin(a) }
    const p = path.point(s), a = path.angle(s)
    return [s, (x - p.x) * Math.sin(a) + (z - p.z) * Math.cos(a)] as const
  }
  // Large faces are cut up first: only near the path does a place on it have one clear answer.
  const line = Array.from({ length: Math.ceil(place.to - place.from) + 12 }, (_, i) => path.point(place.from - 6 + i))
  const small = (t: Tri, each: (t: Tri) => void) => {
    const [a, b, c] = t, long = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], most = Math.max(...long)
    if (!line.some((p) => Math.hypot(p.x - a.x, p.z - a.z) < most + 1.6)) return
    if (most < 1.5) { each(t); return }
    const k = long.indexOf(most), p = t[k]!, q = t[(k + 1) % 3]!, o = t[(k + 2) % 3]!, m = p.clone().lerp(q, 0.5)
    small([p, m, o], each); small([m, q, o], each)
  }
  set.updateMatrixWorld(true)
  set.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || /leaf|moss|near|rubber|foliage|grass|cloth|silhouette|water/.test(mesh.name)) return
    const p = mesh.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i += 3) small([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(mesh.matrixWorld)) as Tri, (t) => {
      const v = t.map((c) => { const [s, d] = local(c.x, c.z); return { s, d, y: c.y } })
      for (const d of slices) {
        const cut: { s: number; y: number }[] = []
        for (let k = 0; k < 3; k++) { const a = v[k]!, b = v[(k + 1) % 3]!; if (a.d < d !== b.d < d) { const t = (d - a.d) / (b.d - a.d); cut.push({ s: a.s + (b.s - a.s) * t, y: a.y + (b.y - a.y) * t }) } }
        if (cut.length < 2) continue
        const [a, b] = cut as [{ s: number; y: number }, { s: number; y: number }], n = Math.max(1, Math.ceil(Math.hypot(b.s - a.s, b.y - a.y) / 0.08))
        for (let k = 0; k <= n; k++) { const s = a.s + ((b.s - a.s) * k) / n, y = a.y + ((b.y - a.y) * k) / n; if (y > -9 && y < 42 && s > place.from - 2 && s < place.to + 1) found.set(`${Math.round(s / 0.08)} ${Math.round(y / 0.08)} ${d}`, { s, y, d, what: mesh.name }) }
      }
    })
  })
  return [...found.values()]
}

/** Points without a proper normal. One of them is enough to spread black blotches through every blurred picture of it. */
function broken(place: Place) {
  const paint = new THREE.MeshBasicMaterial(), found = new Map<string, number>()
  place.build({ all: new Proxy({}, { get: () => paint }) } as unknown as Materials, makePath()).traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const n = mesh.geometry.getAttribute('normal'), p = mesh.geometry.getAttribute('position')
    for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5) || !Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) found.set(mesh.name, (found.get(mesh.name) ?? 0) + 1)
  })
  return [...found].map(([k, n]) => `${k}: ${n}`)
}

/** What you see is what you touch. */
export function compare(place: Place) {
  const scenery = crossings(place), { solids, floors: own } = chapters[place.chapter - 1]!
  it('has no invisible walls: every wall and ceiling is somewhere you can see', () => {
    for (const b of solids) {
      const name = `solid ${b.from}..${b.to} above ${b.bottom}`, near = scenery.filter((p) => p.s > b.from - 0.1 && p.s < b.to + 0.1 && Math.abs(p.y - b.bottom) < 0.3)
      if (b.bottom < -5) { const face = scenery.filter((p) => p.y > -8 && p.y < Math.min(b.top, 8) && Math.min(Math.abs(p.s - b.from), Math.abs(p.s - b.to)) < 0.15); expect(face.length, name).toBeGreaterThan(20); continue }
      if (place.loose?.includes(b.from)) continue // hangs by itself and is not part of the fixed scenery
      expect(near.length, name).toBeGreaterThan(0)
      // Between beams there may be a gap, but never one the robot could rise into.
      const along = [...new Set(near.map((p) => Math.round(p.s * 5) / 5))].sort((x, y) => x - y), from = Math.max(b.from, place.from), last = Math.min(b.to, place.to), ends = [from, ...along.filter((s) => s >= from && s <= last), last], gap = Math.max(...ends.slice(1).map((s, i) => s - ends[i]!))
      expect(gap, name).toBeLessThan(3.3)
    }
  })
  it('has clean surfaces: no normal is missing, or the light on it would be black', () => { expect(broken(place)).toEqual([]) })
  it('however wildly it is flown, the robot never passes through scenery', () => {
    const cells = new Map<number, ReturnType<typeof crossings>>()
    // The edges of floors are covered by the movement tests: tracks do brush them when rolling off.
    const edge = (p: { s: number; y: number }) => floors.some((f) => p.s > f.from - 0.3 && p.s < f.to + 0.3 && p.y < top(f, clamp(p.s, f.from, f.to)) + 0.03)
    for (const c of scenery) if (!edge(c)) { const k = Math.floor(c.s); cells.set(k, [...(cells.get(k) ?? []), c]) }
    expect(scenery.length).toBeGreaterThan(500) // or nothing was compared at all
    const r = rng(21), hit = new Map<string, number>()
    for (let flight = 0; flight < 90; flight++) {
      const b = r.pick(own.filter((f) => f.to - f.from > 2)), s = r.range(Math.max(b.from + 0.7, place.from), Math.min(b.to - 0.7, place.to)), c = new Controller(blocks, BOUNDS, flight ? { s, y: Math.max(...own.filter((f) => s >= f.from && s <= f.to).map((f) => top(f, s))) } : place.start)
      let input = { left: false, right: false, jump: false }, next = 0
      for (let i = 0; i < 120 * 14; i++) {
        if (i / 120 >= next) { const way = r(); input = { left: way < 0.4, right: way >= 0.4 && way < 0.9, jump: r() < 0.75 }; next = i / 120 + r.range(0.1, 2.4) }
        if (c.step(input, 1 / 120)) c.respawn()
        if (i % 6 || (c.y < -1.5 && c.s < 215) || place.falling?.(c)) continue // further down it is out of sight and already fading
        for (let k = Math.floor(c.s) - 1; k <= Math.floor(c.s) + 1; k++) for (const p of cells.get(k) ?? []) for (const [low, high, half, deep] of outline) {
          if (Math.abs(p.d) > deep || p.y < c.y + low + 0.04 || p.y > c.y + high - 0.06 || Math.abs(p.s - c.s) > half - 0.1) continue
          const place = `${p.what.split('|')[0]} at s ${Math.round(p.s)} y ${(Math.round(p.y * 2) / 2).toFixed(1)}${process.env.WHERE ? ` exactly ${p.s.toFixed(2)} ${p.y.toFixed(2)} ${p.d} ${p.what}` : ''}`
          hit.set(place, (hit.get(place) ?? 0) + 1)
        }
      }
    }
    expect([...hit].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, n]) => `${k} (${n})`)).toEqual([])
  }, 30_000)
}
