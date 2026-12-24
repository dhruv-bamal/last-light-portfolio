import type { Block, Controller, Controls } from './Controller'
import { clamp } from './math'

const SPEED = 6.2, RATE = 3.2
/** Height of the cage above its platform, and how thick its sides are. */
export const CAGE = 4.0
const WALL = 0.12

/**
 * A cage that carries the robot between two floors. It starts by itself once the robot stands in it, and lets it out at the other end;
 * to ride back, the robot has to leave it first. Its floor, sides and roof are ordinary solid blocks that happen to move.
 */
export class Lift {
  y: number
  prevY: number
  /** 0 with its sides down, 1 closed; only for the eye, they hold from the first moment. */
  closed = 0
  /** Counts departures and arrivals, for sound. */
  starts = 0
  stops = 0
  /** Where it is drawn, between two steps. */
  shown: number
  readonly blocks: Block[]
  private speed = 0
  private goal: number
  private armed = true
  private moved = 0
  private floor: Block
  private roof: Block
  private sides: Block[]

  constructor(readonly s: number, readonly half: number, readonly low: number, readonly high: number) {
    this.y = this.prevY = this.goal = this.shown = low
    this.floor = { from: s - half, to: s + half, top: low, bottom: low - 0.3, unsafe: true }
    this.roof = { from: s - half, to: s + half, top: 0, bottom: 0, unsafe: true }
    this.sides = [{ from: s - half - WALL, to: s - half, top: 0, bottom: 0, unsafe: true }, { from: s + half, to: s + half + WALL, top: 0, bottom: 0, unsafe: true }]
    this.blocks = [this.floor, this.roof, ...this.sides]
    this.settle()
  }
  get moving() { return this.y !== this.goal }
  /** How far up it is, 0..1. */
  get height() { return (this.y - this.low) / (this.high - this.low) }
  private settle() {
    this.floor.top = this.y; this.floor.bottom = this.y - 0.3
    this.roof.top = this.y + CAGE + 0.22; this.roof.bottom = this.y + CAGE
    // With the sides down there is nothing to run into: they lie flat in the platform.
    for (const b of this.sides) { b.bottom = this.moving ? this.y : this.y - 0.3; b.top = this.moving ? this.y + CAGE : this.y - 0.29 }
  }
  private holds(c: Controller) { return Math.abs(c.s - this.s) < this.half && c.y > this.y - 0.05 && c.y < this.y + CAGE - 1 }
  /** Moves it, with whoever is inside, and then moves the robot itself. True once the robot has fallen out of the world. */
  advance(c: Controller, input: Controls, dt: number) {
    const inside = this.holds(c), away = Math.abs(c.s - this.s)
    if (away > this.half + 0.5) this.armed = true
    if (!this.moving) {
      if (this.armed && inside && c.grounded && away < this.half - 0.85) { this.goal = this.y === this.low ? this.high : this.low; this.armed = false; this.starts++ }
      // Somebody is waiting on the other floor.
      else if (away > this.half + 1 && Math.abs(c.y - this.y) > (this.high - this.low) * 0.6) { this.goal = this.y === this.low ? this.high : this.low; this.starts++ }
    }
    this.prevY = this.y
    if (this.moving) {
      const left = Math.abs(this.goal - this.y), way = Math.sign(this.goal - this.y)
      this.speed = Math.min(SPEED, this.speed + RATE * dt, Math.sqrt(2 * RATE * left) + 0.02)
      this.y = left <= this.speed * dt ? this.goal : this.y + way * this.speed * dt
      if (!this.moving) { this.speed = 0; this.stops++ }
      this.settle()
    }
    this.closed = clamp(this.closed + (this.moving ? dt : -dt) / 0.45)
    this.moved = this.y - this.prevY
    if (inside && this.moved) c.y += this.moved
    const fell = c.step(input, dt)
    if (inside && this.moved) c.prevY -= this.moved
    return fell
  }
  /** Puts it on one of its floors at once. */
  place(up: boolean) { this.y = this.prevY = this.shown = this.goal = up ? this.high : this.low; this.speed = this.closed = 0; this.armed = true; this.settle() }
}
