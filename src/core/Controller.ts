import { clamp } from './math'

/** Something solid: stand on it, run into it, or bump your head on it. `topEnd` makes a slope; `oneWay` can be jumped through from below. */
export interface Block { from: number; to: number; top: number; topEnd?: number; bottom: number; oneWay?: boolean; /** Never used as a place to come back to. */ unsafe?: boolean }
export interface Controls { left: boolean; right: boolean; jump: boolean }

export const TUNING = {
  speed: 4.5, accelerate: 15, brake: 20, air: 12, gravity: 26, jump: 9.2, coyote: 0.13, buffer: 0.14,
  /** Holding jump this long turns it into flight. */
  hold: 0.17, climb: 2.9, thrust: 30, burn: 1 / 3.6, recharge: 1 / 0.7, rechargeDelay: 0.12, flySpeed: 4.3,
  /** How far it can hang over an edge and still stand. */
  halfWidth: 0.36, step: 0.30, ledge: 0.55, fallSpeed: 14,
  /** Its outline against walls and ceilings: broad tracks, and a narrower body up to the tips of its ears. */
  base: 0.64, baseHeight: 0.5, body: 0.42, height: 1.5, duck: 0.5,
  /** How quickly it is eased out of something it brushes against. */
  ease: 2.5,
} as const
const T = TUNING
const topAt = (b: Block, s: number) => b.topEnd === undefined ? b.top : b.top + (b.topEnd - b.top) * clamp((s - b.from) / (b.to - b.from))

/** The robot as a small upright box in two dimensions. Predictable on purpose: no physics engine, no surprises. */
export class Controller {
  s: number; y: number
  vs = 0; vy = 0
  prevS: number; prevY: number
  grounded = true
  flying = false
  energy = 1
  facing: 1 | -1 = 1
  slope = 0
  /** Counts up on each jump and each fall, for sound and effects. */
  jumps = 0
  falls = 0
  /** The last time it ran into something: how hard, and which way it was going. */
  bumps = 0
  bump = { speed: 0, along: 0, up: 0 }
  safe: { s: number; y: number }
  /** Older places to come back to, for when the last one turns out not to hold, and how long it has been back. */
  private older: { s: number; y: number }[] = []
  private back = 9
  private sinceGround = 0
  private sinceJumpPress = 9
  private held = 0
  private jumpWas = false
  private ground: Block | null = null

  constructor(private blocks: Block[], private limits: { min: number; max: number; floor: (s: number) => number }, start: { s: number; y: number }) {
    this.s = this.prevS = start.s
    this.y = this.prevY = start.y
    this.safe = { ...start }
    this.older = [{ ...start }]
  }
  private knock(speed: number, along: number, up: number) { if (speed > 1.2) { this.bumps++; this.bump = { speed, along, up } } }
  private hits(b: Block, s: number) { return s + T.halfWidth > b.from && s - T.halfWidth < b.to }

  step(input: Controls, dt: number) {
    this.prevS = this.s
    this.prevY = this.y
    this.back += dt
    const pressed = input.jump && !this.jumpWas
    this.jumpWas = input.jump
    this.sinceJumpPress = pressed ? 0 : this.sinceJumpPress + dt
    this.held = input.jump ? this.held + dt : 0
    this.sinceGround = this.grounded ? 0 : this.sinceGround + dt

    // ── Along ──
    const want = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    if (want) this.facing = want as 1 | -1
    const target = want * (this.flying ? T.flySpeed : T.speed)
    // Braking and reversing are quicker than setting off: weight you can still steer.
    const rate = !this.grounded ? T.air : want && want * this.vs >= 0 ? T.accelerate : T.brake
    this.vs = this.vs < target ? Math.min(target, this.vs + rate * dt) : Math.max(target, this.vs - rate * dt)

    // ── Up ──
    if (this.sinceJumpPress < T.buffer && this.sinceGround < T.coyote && this.vy <= 0.01) {
      this.vy = T.jump
      this.grounded = false
      this.sinceGround = 9
      this.sinceJumpPress = 9
      this.jumps++
    } else if (pressed && !this.grounded && this.energy > 0.02) this.held = T.hold // pressing again in the air flies at once
    this.flying = !this.grounded && input.jump && this.held >= T.hold && this.energy > 0
    if (this.flying) {
      this.energy = Math.max(0, this.energy - T.burn * dt)
      this.vy = this.vy > T.climb ? Math.max(T.climb, this.vy - T.gravity * 0.55 * dt) : Math.min(T.climb, this.vy + T.thrust * dt)
    } else this.vy = Math.max(-T.fallSpeed, this.vy - T.gravity * dt)

    // ── Move, then resolve along before up ──
    this.s = clamp(this.s + this.vs * dt, this.limits.min, this.limits.max)
    if (this.s === this.limits.min || this.s === this.limits.max) this.vs = 0
    for (const b of this.blocks) {
      if (b.oneWay) continue
      const side = this.s <= b.from ? -1 : this.s >= b.to ? 1 : 0, face = side < 0 ? b.from : b.to, short = topAt(b, side ? face : this.s) - this.y, over = this.y + T.height - b.bottom
      if (short <= 0.001 || over <= 0.001) continue // clear above or below it
      const push = 3.4 + short * 3
      if (!side) { if (!this.grounded && short < T.ledge) this.vy = Math.max(this.vy, push); continue }
      const gap = Math.abs(this.s - face), wide = this.y + T.baseHeight > b.bottom ? T.base : T.body, towards = this.vs * side < 0
      if (gap >= wide || (short <= T.step && this.grounded)) continue // small steps are simply driven over
      // Almost made it: a last push over the ledge instead of a fall.
      if (!this.grounded && short < T.ledge && this.vy > -6 && towards) { this.vy = Math.max(this.vy, push); continue }
      // Only its head would touch: it ducks and slips under.
      const duck = !this.grounded && over < T.duck
      if (duck) this.vy = Math.min(this.vy, -2.6)
      if (towards) {
        if (!duck) this.knock(Math.abs(this.vs), side < 0 ? 1 : -1, 0)
        this.vs = duck ? -side * Math.min(Math.abs(this.vs), 2) : 0
        this.s = side < 0 ? Math.min(this.s, this.prevS) : Math.max(this.s, this.prevS)
      }
      this.s += side * clamp(wide - Math.abs(this.s - face), 0, T.ease * dt)
    }
    const before = this.y, wasGrounded = this.grounded
    this.y += this.vy * dt
    this.grounded = false
    this.ground = null
    for (const b of this.blocks) {
      // Head against a ceiling.
      if (!b.oneWay && this.vy > 0 && this.s + T.body > b.from && this.s - T.body < b.to && before + T.height <= b.bottom + 0.02 && this.y + T.height > b.bottom) { this.knock(this.vy, 0, 1); this.y = b.bottom - T.height; this.vy = 0 }
      if (!this.hits(b, this.s)) continue
      const top = topAt(b, this.s)
      const reach = wasGrounded ? T.step : 0.02 // stick to slopes and steps instead of hopping down them
      if (this.vy <= 0 && before >= top - (b.oneWay ? 0.02 : T.step) && this.y <= top + (wasGrounded ? reach : 0) && (!this.ground || top > topAt(this.ground, this.s))) this.ground = b
    }
    if (this.ground) {
      const b = this.ground
      this.y = topAt(b, this.s)
      this.vy = 0
      this.grounded = true
      this.flying = false
      this.slope = b.topEnd === undefined ? 0 : Math.atan2(b.topEnd - b.top, b.to - b.from)
      if (this.sinceGround > 0 || wasGrounded) this.rest(dt)
      if (!b.unsafe && this.s > b.from + 0.7 && this.s < b.to - 0.7 && this.y > this.limits.floor(this.s) + 1) this.keep()
    } else { this.slope = 0; this.settled = 0 }
    return this.y < this.limits.floor(this.s)
  }
  private settled = 0
  private rest(dt: number) {
    this.settled += dt
    if (this.settled > T.rechargeDelay) this.energy = Math.min(1, this.energy + T.recharge * dt)
  }
  private keep() {
    const last = this.older[this.older.length - 1]
    this.safe = { s: this.s, y: this.y }
    if (this.back > 1 && (!last || Math.hypot(last.s - this.s, last.y - this.y) > 4)) { this.older.push({ ...this.safe }); if (this.older.length > 12) this.older.splice(1, 1) }
  }
  /** Back to the last safe ground, with full energy and no penalty. If that did not hold it for even a moment, to the one before. */
  respawn() {
    if (this.back < 0.3) this.safe = (this.older.length > 1 ? this.older.pop() : this.older[0]) ?? this.safe
    this.back = 0
    this.s = this.prevS = this.safe.s
    this.y = this.prevY = this.safe.y
    this.vs = this.vy = 0
    this.energy = 1
    this.grounded = true
    this.flying = false
    this.falls++
  }
  /** Lets go of the controls without stopping it dead; a held jump must be pressed again. */
  release() { this.jumpWas = true; this.held = 0 }
  /** Stops it dead, for cuts. */
  halt() { this.vs = 0; this.prevS = this.s; this.prevY = this.y; this.jumpWas = true; this.held = 0 }
}
