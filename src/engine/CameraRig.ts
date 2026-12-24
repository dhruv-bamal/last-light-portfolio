import * as THREE from 'three'
import { clamp, damp, lerp, smooth, wander } from '../core/math'
import type { Path } from '../world/path'
import type { Framing } from '../world/types'

export interface Subject { s: number; y: number; vs: number; vy: number; grounded: boolean; flying: boolean; facing: 1 | -1 }
/** A shot that takes over from following the robot. */
export interface Shot { position: THREE.Vector3; target: THREE.Vector3; fov: number }

/** Where the camera is, which way it looks and how wide: x, y, z, yaw, pitch, field of view. */
type Pose = number[]
const pose = (p: THREE.Vector3, t: THREE.Vector3, fov: number): Pose => { const x = t.x - p.x, y = t.y - p.y, z = t.z - p.z; return [p.x, p.y, p.z, Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z)), fov] }

/**
 * What is left of the previous picture after the wanted one changes. It starts from exactly where the camera is and how fast
 * it is moving, and fades to nothing with no jolt at either end, so any shot can follow any other at any moment.
 */
class Remainder {
  private from: Pose = [0, 0, 0, 0, 0, 0]
  private speed: Pose = [0, 0, 0, 0, 0, 0]
  private t = 1
  private length = 1
  start(from: Pose, speed: Pose, seconds: number) { this.from = from; this.speed = speed; this.length = seconds; this.t = 0 }
  clear() { this.t = this.length }
  step(dt: number): Pose | null {
    this.t += dt
    if (this.t >= this.length) return null
    const T = this.length, k = this.t / T
    return this.from.map((x, i) => { const v = this.speed[i]! * T; return x + v * k - (10 * x + 6 * v) * k ** 3 + (15 * x + 8 * v) * k ** 4 - (6 * x + 3 * v) * k ** 5 })
  }
}

/** Follows like a patient operator on a dolly: leads the way, breathes a little, widens when the robot flies. */
export class CameraRig {
  private s = 0
  private y = 0
  private lead = 0
  private lift = 0
  private rush = 0
  private shake = 0
  private time = 0
  private position = new THREE.Vector3()
  private target = new THREE.Vector3()
  private shot: Shot | null = null
  private wait = 0
  private changed = false
  private left = new Remainder()
  private shown: Pose | null = null
  private speed: Pose = [0, 0, 0, 0, 0, 0]
  private followed: Pose | null = null
  private roof = 99
  calm = false
  /** Distance to the robot, for focus. */
  distance = 10

  constructor(private camera: THREE.PerspectiveCamera, private path: Path, private frames: Framing[], private roofs: readonly { from: number; to: number; y: number; rise?: number }[] = [], private where = (s: number, y: number) => { void y; return s }) {}
  jolt(amount: number) { if (!this.calm) this.shake = Math.min(0.5, this.shake + amount) }
  /** Goes straight to the robot. Only for when nobody can see it: behind a dark or a white screen. */
  cut(subject: Subject) { this.s = subject.s; this.y = subject.y; this.lead = this.lift = 0; this.setShot(null, 0); this.update(subject, 0) }
  /** Moves to a shot, or with `null` back to following the robot, in so many seconds. Zero is a cut. */
  setShot(shot: Shot | null, seconds: number) {
    if (seconds && (shot === this.shot || (shot && this.shot && shot.position.distanceTo(this.shot.position) + shot.target.distanceTo(this.shot.target) < 0.01))) return
    this.shot = shot
    this.wait = seconds
    this.changed = true
  }

  update(k: Subject, dt: number) {
    this.time += dt
    const f = this.frames, here = this.where(this.s, this.y), i = Math.max(1, f.findIndex((x) => x.s > here)), p = f[Math.max(0, (here >= f[f.length - 1]!.s ? f.length : i) - 1)]!, n = f[Math.min(f.length - 1, here >= f[f.length - 1]!.s ? f.length - 1 : i)]!
    const t = p === n ? 0 : smooth(p.s, n.s, here), of = (key: keyof Framing, none = 0) => lerp(p[key] ?? none, n[key] ?? none, t)
    this.s = damp(this.s, k.s, 5.5, dt)
    // Up and down, it ignores hops and only follows real changes of height.
    const gap = k.y - this.y, slack = k.grounded ? 0 : k.flying ? 0.5 : 1.5
    if (Math.abs(gap) > slack) this.y = damp(this.y, k.y - Math.sign(gap) * slack, k.grounded ? 3.2 : 4.5, dt)
    this.lead = damp(this.lead, clamp(k.vs / 4.5, -1, 1) * 0.9 + k.facing * 0.5, 1.5, dt)
    this.lift = damp(this.lift, k.flying ? 1 : 0, 1.3, dt)
    this.rush = damp(this.rush, Math.abs(k.vs) / 4.5, 1.2, dt)
    this.shake = damp(this.shake, 0, 5, dt)

    // Narrow screens step back, so there is always enough road ahead to see.
    const aspect = this.camera.aspect, narrow = clamp((1.5 - aspect) / 1.0), back = 1 + 0.72 * narrow * of('near', 1)
    const zoom = this.calm ? 1 : 1 + this.lift * 0.09 + this.rush * 0.03
    const distance = of('distance') * back * zoom, focus = this.s + of('ahead') * (0.35 + 0.65 * this.lead) * (aspect < 1 ? 0.5 : 1)
    const sway = this.calm ? 0 : 1
    const eyeS = focus - Math.sin(of('swing') * lerp(1, of('turn', 1), narrow)) * distance + wander(this.time * 0.16, 1) * 0.10 * sway
    this.position.copy(this.path.point(eyeS, this.y + of('height') * lerp(1, back, 0.4) + of('over') * narrow + wander(this.time * 0.13, 2) * 0.07 * sway, distance))
    this.target.copy(this.path.point(focus, this.y + of('look') + this.lift * 0.25, 0))
    // It stays under the ceiling, even while the robot is up against it.
    const roof = this.roofs.find((r) => focus >= r.from && focus <= r.to)?.y ?? this.y + 12
    this.roof = dt ? damp(this.roof, roof, 3, dt) : roof
    this.position.y = Math.min(this.position.y, this.roof)
    // A roof that ends in the open: the lens, often far away from the robot, has to pass below its edge as well.
    for (const r of this.roofs) if (r.rise && eyeS > r.from) { const most = r.y - 0.25 + Math.max(0, eyeS - r.to) * r.rise, over = this.position.y - most, soft = 0.3; if (over > -soft) this.position.y = over > soft ? most : this.position.y - (over + soft) ** 2 / (4 * soft) }
    const follow = pose(this.position, this.target, of('fov')), before = this.followed ?? follow, still = !dt || this.shot
    const want = this.shot ? pose(this.shot.position, this.shot.target, this.shot.fov * (aspect < 1 ? 1.45 : 1)) : follow
    if (this.changed) {
      this.changed = false
      if (this.wait && this.shown) { const last = this.shown, speed = this.speed; this.left.start(want.map((w, i) => last[i]! - w), want.map((w, i) => speed[i]! - (still ? 0 : (w - before[i]!) / dt)), this.wait) } else { this.left.clear(); this.shown = null }
    }
    this.followed = follow
    const rest = this.left.step(dt), now = rest ? want.map((w, i) => w + rest[i]!) : want, last = this.shown
    if (dt) this.speed = last ? now.map((n, i) => (n - last[i]!) / dt) : [0, 0, 0, 0, 0, 0]
    this.shown = now
    const [x, y, z, yaw, pitch, fov] = now as [number, number, number, number, number, number], j = this.shake * 0.14
    this.camera.position.set(x, y, z)
    this.camera.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z - Math.cos(yaw) * Math.cos(pitch))
    this.camera.position.add(new THREE.Vector3(wander(this.time * 23, 5) * j, wander(this.time * 27, 6) * j, 0))
    if (Math.abs(this.camera.fov - fov) > 0.0005) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    this.camera.updateMatrixWorld()
    this.distance = this.camera.position.distanceTo(this.path.point(k.s, k.y + 0.7, 0))
  }
}
