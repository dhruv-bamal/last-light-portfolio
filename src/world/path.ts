import * as THREE from 'three'
import { clamp, lerp, smooth } from '../core/math'

export interface Bend { from: number; to: number; turn: number }
const STEP = 0.25

/**
 * The line the robot travels. Play happens in two dimensions, `s` along it and `y` above it, while the line itself
 * bends through a three-dimensional world. `d` is the third axis: positive towards the camera, negative into the scene.
 */
export class Path {
  private x: number[] = []
  private z: number[] = []
  constructor(private bends: Bend[], readonly start: number, readonly end: number) {
    let x = 0, z = 0
    for (let s = start; s <= end + STEP; s += STEP) {
      this.x.push(x)
      this.z.push(z)
      const a = this.angle(s + STEP / 2)
      x += Math.cos(a) * STEP
      z -= Math.sin(a) * STEP
    }
  }
  /** Heading in radians; positive bends away from the camera. */
  angle(s: number) { return this.bends.reduce((sum, b) => sum + b.turn * smooth(b.from, b.to, s), 0) }
  point(s: number, y = 0, d = 0, out = new THREE.Vector3()) {
    const a = this.angle(s), at = clamp((s - this.start) / STEP, 0, this.x.length - 1.001), i = Math.floor(at), t = at - i
    // Beyond either end it simply runs on straight.
    const over = s < this.start ? s - this.start : s > this.end ? s - this.end : 0
    return out.set(
      lerp(this.x[i]!, this.x[i + 1]!, t) + Math.cos(a) * over + Math.sin(a) * d, y,
      lerp(this.z[i]!, this.z[i + 1]!, t) - Math.sin(a) * over + Math.cos(a) * d,
    )
  }
  /** A place on the path: x along it, z towards the camera. */
  frame(s: number, y = 0, d = 0, ry = 0, rx = 0, rz = 0, scale: number | [number, number, number] = 1) {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.angle(s))
    const own = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))
    const size = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale)
    return new THREE.Matrix4().compose(this.point(s, y, d), turn.multiply(own), size)
  }
}
