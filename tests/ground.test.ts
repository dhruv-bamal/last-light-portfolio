import * as THREE from 'three'
import { expect, it } from 'vitest'
import { rng } from '../src/core/math'
import type { Materials } from '../src/engine/materials'
import { finish } from '../src/core/steps'
import { buildCampus } from '../src/world/chapter2/build'
import { grove, land, outside } from '../src/world/chapter2/land'
import { glossAt, makePath, mirrorAt } from '../src/world/level'

const path = makePath(), paint = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), trees = grove(rng(404), path)
const turf: THREE.Mesh[] = [], down = new THREE.Raycaster()
finish(buildCampus({ all: new Proxy({}, { get: () => paint }) } as unknown as Materials, path)).traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name.startsWith('turf')) turf.push(o as THREE.Mesh) })
/** Height of the grass that was really built at a place, or null where there is none. */
const grass = (s: number, d: number) => { down.set(path.point(s, 60, d), new THREE.Vector3(0, -1, 0)); return down.intersectObjects(turf, false)[0]?.point.y ?? null }

it('gives every tree of the campus ground to stand on', () => {
  expect(trees.length).toBeGreaterThan(80)
  const wrong = trees.filter((t) => t.y !== 0.15).map((t) => ({ ...t, ground: grass(t.s, t.d) })).filter((t) => t.ground === null || t.y > t.ground + 0.02 || t.y < t.ground - 0.6)
  expect(wrong.map((t) => `s ${t.s.toFixed(1)} d ${t.d.toFixed(1)}: tree ${t.y.toFixed(2)}, ground ${t.ground?.toFixed(2)}`)).toEqual([])
})

it('has grass outside every window of the gallery, without a hole', () => {
  // Where the way bends two sheets overlap, and the higher one counts: a trunk may stand a little deeper, never in the air.
  const holes: string[] = []
  for (let s = 87; s < 146; s += 1.7) for (let d = -66; d < (s < 99 ? -5 : -4); d += 1.3) if (outside(path, s, d, 2)) { const y = grass(s, d); if (y === null || y < land(s, d) - 0.1 || y > land(s, d) + 0.8) holes.push(`s ${s.toFixed(1)} d ${d.toFixed(1)}: ${y}`) }
  expect(holes).toEqual([])
})

it('never lets the reflection in a floor jump while it can be seen', () => {
  // There is one mirror for the whole journey. Where it changes floors it has to be faded out; at these two doors neither floor mirrors anything in view.
  const hidden = [73.5, 274.1], jumps: string[] = []
  for (let s = 0; s < 946; s += 0.05) {
    const y = s < 384 ? 0 : 25 // below or above the lift, which rides at one spot
    const by = Math.abs(mirrorAt(s + 0.05, y) - mirrorAt(s, y))
    if (by > 0.25 && Math.min(glossAt(s), glossAt(s + 0.05)) > 0.01 && !hidden.some((h) => Math.abs(h - s) < 0.1)) jumps.push(`${s.toFixed(2)}: ${by.toFixed(2)} m`)
  }
  expect(jumps).toEqual([])
  // The wet floor behind the arena is in full view from the gate on: by then the mirror must lie on it.
  for (let s = 719.5; s < 765; s += 0.25) expect(mirrorAt(s, 25)).toBeCloseTo(mirrorAt(740, 25), 5)
})
