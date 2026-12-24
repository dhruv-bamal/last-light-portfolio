import * as THREE from 'three'
import { lerp } from '../core/math'
import type { MaterialName } from '../engine/materials'
import { limb } from './geometry'
import type { Kit, Layer, Put } from './kit'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Things made of several parts, which are placed and turned as one. */
export type Part = (m: MaterialName, g: THREE.BufferGeometry, x: number, y: number, z: number, o?: Put) => void
export const whole = (k: Kit, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0, layer?: Layer): Part & { m: THREE.Matrix4 } => {
  const base = k.at(s, y, d, ry, rx, rz), e = new THREE.Euler(), local = new THREE.Matrix4(), size = V(1, 1, 1), q = new THREE.Quaternion()
  const part: Part = (m, g, x, py, z, o = {}) => { size.set(...(typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] as const : o.scale ?? [1, 1, 1] as const)); local.compose(V(x, py, z), q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), size); const l = o.layer ?? layer; k.batch.add(m, g, base.clone().multiply(local), { s, ...(o.tint !== undefined ? { tint: o.tint } : {}), ...(l ? { layer: l } : {}) }) }
  return Object.assign(part, { m: base })
}
export const stick = (a: THREE.Vector3, b: THREE.Vector3, r: number, sides = 5) => limb([a, b], [r, r], sides)
/** A lattice mast: four legs that lean towards each other, and braces between them. */
export function lattice(part: Part, high: number, w0: number, w1: number, bays: number, r: number, tint: number, skip: (i: number) => boolean = () => false) {
  const half = (y: number) => lerp(w0, w1, y / high) / 2, corner = (i: number, y: number) => { const h = half(y); return V(i === 0 || i === 3 ? -h : h, y, i < 2 ? h : -h) }
  for (let i = 0; i < 4; i++) part('steel', stick(corner(i, 0), corner(i, high), r * 1.7, 6), 0, 0, 0, { tint })
  // Bays grow shorter with height, as the mast grows thinner.
  const ys = Array.from({ length: bays + 1 }, (_, i) => high * (1 - (1 - i / bays) ** 1.25))
  for (let b = 0; b < bays; b++) for (let i = 0; i < 4; i++) { if (skip(b * 4 + i)) continue; const j = (i + 1) % 4, y0 = ys[b]!, y1 = ys[b + 1]!; part('steel', stick(corner(i, y0), corner(j, y1), r, 4), 0, 0, 0, { tint }); part('steel', stick(corner(j, y0), corner(i, y1), r, 4), 0, 0, 0, { tint }); part('steel', stick(corner(i, y1), corner(j, y1), r, 4), 0, 0, 0, { tint }) }
  return { half, ys }
}
