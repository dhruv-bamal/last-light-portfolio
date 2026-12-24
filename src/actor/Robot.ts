import * as THREE from 'three'
import { clamp, damp, lerp, smooth, Spring, TAU, wander } from '../core/math'
import type { Materials } from '../engine/materials'
import { buildRobot, LINKS, type RobotParts, track } from './robotParts'

export interface RobotInput {
  /** Speed along the path and upwards, metres a second. */
  vx: number; vy: number
  grounded: boolean
  flying: boolean
  /** 0..1, what is left for flying. */
  energy: number
  facing: 1 | -1
  /** Slope of the ground, radians. */
  slope: number
  /** The path's heading. */
  heading: number
  /** What it is curious about, in world space. */
  look: THREE.Vector3 | null
  /** 1 while it shares its light with a machine. */
  giving: number
  /** 0 asleep, 1 awake. Drives eyes, core and posture. */
  awake: number
}

/** How far it stays turned towards the viewer, so its face is never in pure profile. */
const OPEN = 0.40

/** Every pose is worked out from what the robot is doing, through springs, so any motion can flow into any other. */
export class Robot {
  readonly parts: RobotParts
  readonly object: THREE.Group
  private time = Math.random() * 20
  private yaw = new Spring(-OPEN, 70, 0.78)
  private pitch = new Spring(0, 95, 0.36)
  private squash = new Spring(0, 210, 0.32)
  private bob = new Spring(0, 160, 0.4)
  private headYaw = new Spring(0, 90, 0.66)
  private headPitch = new Spring(0.5, 90, 0.52)
  private headRoll = new Spring(0, 60, 0.5)
  private neckUp = new Spring(0, 130, 0.45)
  private ears = [new Spring(0, 150, 0.26), new Spring(0, 135, 0.26)]
  private shoulder = [new Spring(0, 80, 0.5), new Spring(0, 72, 0.5)]
  private elbow = [new Spring(0, 80, 0.5), new Spring(0, 76, 0.5)]
  private grip = new Spring(0.2, 120, 0.7)
  private unfold = new Spring(0, 85, 0.55)
  private roll = [0, 0]
  private spin = 0
  private lastVx = 0
  private accel = 0
  private wasGrounded = true
  private airVy = 0
  private blink = 2
  private blinkFor = 0
  private lidMood = 0
  private charge = 1
  private flicker = 1
  private idleFor = 0
  private glance = new THREE.Vector2()
  private nextGlance = 1
  private curious = 0
  private tmp = new THREE.Vector3()
  private matrix = new THREE.Matrix4()
  private turnQ = new THREE.Quaternion()
  /** Set for one frame when something happens that the world should hear or see. */
  readonly events = { landed: 0, step: 0 }

  constructor(materials: Materials) {
    this.parts = buildRobot(materials)
    this.object = this.parts.root
    this.pose(0)
  }
  /** Where its light comes from. */
  get corePosition() { return this.parts.core.getWorldPosition(new THREE.Vector3()) }
  get handPosition() { return this.parts.arms[0]!.wrist.getWorldPosition(new THREE.Vector3()) }
  get power() { return this.flicker }

  nod() { this.headPitch.kick(3.2); this.ears.forEach((e) => e.kick(5)) }
  /** Running into something: up into a ceiling, or nose first into a wall. */
  bump(k: number, up: boolean) { this.squash.kick(up ? -2.6 * k : -1.0 * k); this.headPitch.kick(up ? -3.5 * k : 5 * k); this.ears.forEach((e, i) => e.kick((up ? -13 : 9) * k + i)) }
  startle() { this.neckUp.kick(1.4); this.ears.forEach((e, i) => e.kick(12 + i * 2)); this.squash.kick(-1.2) }

  update(i: RobotInput, dt: number) {
    const { parts: p } = this
    this.time += dt
    const t = this.time, awake = clamp(i.awake), speed = Math.abs(i.vx)
    this.accel = damp(this.accel, clamp((i.vx - this.lastVx) / Math.max(dt, 0.001), -40, 40) * i.facing, 14, dt)
    this.lastVx = i.vx
    this.events.landed = 0
    if (i.grounded && !this.wasGrounded) {
      const hit = clamp(-this.airVy / 11, 0.1, 1)
      this.events.landed = hit
      this.squash.kick(-3.6 * hit)
      this.headPitch.kick(5.5 * hit)
      this.ears.forEach((e) => e.kick(-15 * hit))
    }
    if (!i.grounded && this.wasGrounded && i.vy > 2) { this.squash.kick(2.0); this.ears.forEach((e) => e.kick(-9)); this.headPitch.kick(-2.5) }
    this.wasGrounded = i.grounded
    this.airVy = i.vy
    this.idleFor = speed < 0.2 && i.grounded ? this.idleFor + dt : 0

    // ── Body ──
    const target = i.facing > 0 ? -OPEN : Math.PI + OPEN
    // Turning always swings through the camera side, so we see its face as it changes its mind.
    p.root.rotation.y = i.heading + this.yaw.update(target > 0 ? target - TAU : target, dt)
    const turning = clamp(Math.abs(this.yaw.velocity) / 9)
    const side = Math.cos(p.root.rotation.y - i.heading) >= 0 ? 1 : -1
    const lean = clamp(this.accel * 0.011, -0.20, 0.22) + (i.flying ? clamp(i.vx * i.facing * -0.045, -0.24, 0.2) : 0) + (i.grounded ? 0 : clamp(i.vy * 0.018, -0.16, 0.14))
    this.pitch.update(lean * awake + i.slope * side, dt)
    const hum = i.grounded ? speed * 0.0016 * Math.sin(t * 47) + speed * 0.0012 * Math.sin(t * 71) : 0
    const drift = i.flying ? Math.sin(t * 2.6) * 0.035 : 0
    p.tilt.rotation.z = this.pitch.value + hum * 0.8
    p.tilt.position.y = this.bob.update(drift, dt) + hum
    p.tilt.rotation.x = i.flying ? Math.sin(t * 1.9) * 0.05 : 0
    // Suspension: hull sinks between the tracks on landing and rises when they leave the ground.
    const s = this.squash.update(i.grounded ? 0 : 0.10, dt), breath = Math.sin(t * 1.7) * 0.006 * awake
    p.chassis.position.y = 0.27 + clamp(s * 0.30, -0.075, 0.05) - (1 - awake) * 0.03
    p.torso.position.y = 0.20 + clamp(s * 0.22, -0.055, 0.045) + breath - (1 - awake) * 0.012
    p.torso.rotation.z = clamp(this.accel * -0.006, -0.12, 0.12) * awake + (1 - awake) * -0.05
    p.torso.rotation.y = Math.sin(t * 0.7) * 0.02 * awake

    // ── Tracks: each side runs at its own speed while turning on the spot ──
    const forward = i.vx * side * (i.grounded ? 1 : 0.35), pivot = this.yaw.velocity * 0.315 * (i.grounded ? 1 : 0)
    for (const [k, mesh] of p.links.entries()) {
      this.roll[k]! += (forward + (k ? pivot : -pivot)) * dt
      const run = this.roll[k]!
      for (let l = 0; l < LINKS; l++) {
        const q = track.sample((l / LINKS) * track.total - run)
        this.matrix.makeRotationZ(q.angle + Math.PI).setPosition(q.x, q.y, 0)
        mesh.setMatrixAt(l, this.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      p.wheels[k]!.forEach((w, n) => { w.rotation.z = -run / [0.145, 0.098, 0.098, 0.098, 0.125][n]! })
      p.pods[k]!.rotation.z = i.grounded ? hum * (k ? 2 : -2) : clamp(-i.vy * 0.015, -0.10, 0.14)
      p.pods[k]!.position.y = i.grounded ? 0 : -clamp(s, 0, 0.1) * 0.35
    }

    // ── Head ──
    this.curious = damp(this.curious, i.look ? 1 : 0, 4, dt)
    let yaw = 0, pitch = 0
    if (i.look) {
      const local = p.neck.worldToLocal(this.tmp.copy(i.look))
      yaw = clamp(Math.atan2(-local.z, local.x), -1.25, 1.25)
      pitch = clamp(Math.atan2(local.y - 0.1, Math.hypot(local.x, local.z)), -0.55, 0.75)
    } else if (this.idleFor > 1.4) {
      if ((this.nextGlance -= dt) < 0) { this.nextGlance = 1.2 + Math.random() * 3; this.glance.set((Math.random() - 0.35) * 1.5, (Math.random() - 0.4) * 0.6) }
      yaw = this.glance.x
      pitch = this.glance.y
    } else yaw = -0.12
    const sleep = 1 - awake
    p.neck.rotation.y = this.headYaw.update(yaw * awake, dt)
    p.head.rotation.z = this.headPitch.update((pitch - clamp(this.accel * 0.010, -0.2, 0.2) + (i.flying ? 0.08 : 0)) * awake - sleep * 0.52, dt)
    p.head.rotation.x = this.headRoll.update((this.curious * Math.sin(t * 0.8) * 0.16 + (this.idleFor > 5 ? wander(t * 0.35, 4) * 0.24 : 0) + i.giving * 0.10) * awake + sleep * 0.08, dt)
    p.head.position.y = 0.10 + clamp(this.neckUp.update(this.curious * 0.035 + (i.grounded ? 0 : 0.02) - sleep * 0.05 - i.giving * 0.02, dt), -0.06, 0.09)

    // ── Fins say what it feels: up when curious, back at speed, down when asleep ──
    const mood = lerp(1.15, 0.05 - this.curious * 0.34 + clamp(speed * 0.11, 0, 0.55) + (i.grounded ? 0 : clamp(i.vy * 0.075, -0.75, 0.55)), awake)
    this.ears.forEach((e, k) => {
      const twitch = this.idleFor > 2 && Math.sin(t * (1.3 + k * 0.17) + k * 2) > 0.985 ? 0.4 : 0
      p.ears[k]!.rotation.z = clamp(e.update(mood + twitch, dt), -0.9, 1.6)
      p.ears[k]!.rotation.x = (k ? -1 : 1) * (0.16 + clamp(e.value, 0, 1) * 0.22)
    })

    // ── Eyes ──
    if ((this.blink -= dt) < 0) { this.blink = Math.random() < 0.2 ? 0.22 : 1.8 + Math.random() * 4; this.blinkFor = 0.13 }
    this.blinkFor = Math.max(0, this.blinkFor - dt)
    const shut = this.blinkFor > 0 ? 1 : 0
    this.lidMood = damp(this.lidMood, i.giving * 0.5 + (i.grounded ? 0 : -0.12) - this.curious * 0.10 + 0.16, 9, dt)
    p.eyes.forEach((eye, k) => {
      const closed = clamp(Math.max(this.lidMood + (k ? this.curious * 0.16 : 0), shut, 1 - smooth(0.15, 0.85, awake + (k ? -0.1 : 0))))
      eye.upper.rotation.z = lerp(2.05, 0.79, closed)
      eye.lower.rotation.z = lerp(-2.1, -0.79, clamp(closed * 1.1 - 0.12))
      const u = eye.material.uniforms
      u.uPower!.value = smooth(0.25, 0.6, awake) * this.flicker
      u.uOpen!.value = damp(u.uOpen!.value as number, clamp(0.40 + this.curious * 0.4 + wander(t * 0.8, k) * 0.12 + (i.flying ? 0.15 : 0)), 7, dt)
      const gaze = u.uGaze!.value as THREE.Vector2
      gaze.set(damp(gaze.x, clamp(this.headYaw.velocity * -0.16 + wander(t * 0.9, 9) * 0.5, -1, 1), 14, dt), damp(gaze.y, clamp(this.headPitch.velocity * 0.16 + wander(t * 0.7, 12) * 0.35, -1, 1), 14, dt))
    })

    // ── Arms ──
    for (const k of [0, 1]) {
      const sway = Math.sin(t * 1.7 + k) * 0.03 + (i.grounded ? Math.sin(t * 9 + k * 2.4) * clamp(speed * 0.012, 0, 0.05) : 0)
      let up = 0.18 + clamp(this.accel * -0.012, -0.35, 0.35) + sway, bend = 0.62
      if (!i.grounded) { up = i.flying ? -0.55 + Math.sin(t * 2.6 + k) * 0.07 : 0.5 - clamp(i.vy * 0.10, -0.75, 0.6); bend = i.flying ? 0.45 : 0.85 }
      if (i.giving && k === 0) { up = lerp(up, 1.35, i.giving); bend = lerp(bend, 0.16, i.giving) }
      if (this.curious > 0.5 && k === 1 && !i.giving) { up += 0.35; bend += 0.65 }
      const a = p.arms[k]!, spread = (k ? 1 : -1) * (i.grounded ? 0.06 : 0.40)
      a.shoulder.rotation.z = this.shoulder[k]!.update(lerp(0.02, up, awake), dt)
      a.shoulder.rotation.x = damp(a.shoulder.rotation.x, spread * awake, 9, dt)
      a.elbow.rotation.z = this.elbow[k]!.update(lerp(0.10, bend, awake), dt)
      a.wrist.rotation.z = -0.15 + Math.sin(t * 1.1 + k * 2) * 0.05
    }
    const grip = this.grip.update(i.giving ? 0.75 : 0.18 + turning * 0.2, dt)
    for (const a of p.arms) a.fingers.forEach((f, n) => { f.rotation.z = (n ? -1 : 1) * grip * 0.8 })

    // ── Anti-gravity: rings swing out and spin up ──
    const out = this.unfold.update(i.flying ? 1 : i.grounded ? 0 : 0.35, dt)
    this.spin = damp(this.spin, i.flying ? 26 : 0, i.flying ? 9 : 2.5, dt)
    p.thrusters.forEach((th, k) => {
      const z = k ? -1 : 1
      th.hinge.rotation.x = z * lerp(1.42, 0.10, clamp(out, -0.1, 1.15)) + (i.flying ? Math.sin(t * 3.1 + k) * 0.05 : 0)
      th.hinge.rotation.z = this.pitch.value * -0.7 + (i.flying ? -i.vx * side * 0.05 : 0)
      th.ring.rotation.y += this.spin * dt * z
      const g = (th.glow.material as THREE.ShaderMaterial).uniforms
      g.uPower!.value = damp(g.uPower!.value as number, i.flying ? 0.85 + Math.sin(t * 41 + k) * 0.15 : 0, 12, dt)
    })

    // ── Light: the core is its energy ──
    this.charge = damp(this.charge, i.energy, 12, dt)
    const low = smooth(0.35, 0.05, i.energy), waking = awake < 1 ? (wander(t * 17, 3) > lerp(0.7, -1, awake) ? 1 : 0.25) : 1
    this.flicker = awake <= 0 ? 0 : waking * (0.94 + wander(t * 2.3) * 0.06) * (1 - low * (0.35 + 0.35 * wander(t * 19, 5)))
    const c = p.coreMaterial.uniforms
    c.uPower!.value = this.flicker * smooth(0, 0.4, awake) * (1 + i.giving * 0.9)
    c.uCharge!.value = lerp(0.12, 1.1, this.charge)
    ;((p.halo.material as THREE.ShaderMaterial).uniforms.uPower!.value as number) = this.flicker * smooth(0, 0.5, awake) * (0.30 + this.charge * 0.55 + i.giving * 0.7)
  }
  /** Keeps the glow facing the viewer. */
  face(camera: THREE.Camera) {
    this.parts.halo.quaternion.copy(this.parts.torso.getWorldQuaternion(this.turnQ).invert()).multiply(camera.quaternion)
  }
  /** Settles into a still pose, for siblings that never woke. */
  pose(awake: number) {
    for (let k = 0; k < 120; k++) this.update({ vx: 0, vy: 0, grounded: true, flying: false, energy: 1, facing: 1, slope: 0, heading: 0, look: null, giving: 0, awake }, 1 / 60)
  }
}
