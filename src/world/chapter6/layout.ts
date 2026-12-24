import type { Block } from '../../core/Controller'
import { GATE, LEVEL } from '../chapter5/layout'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 6, The Arena: through the tunnel the players used to take, and out into the place where it was decided. */
export const FLOOR = LEVEL - 6
export const TUNNEL = { from: GATE, to: 653, ceil: LEVEL + 3.6 }
/**
 * The bowl is round. Its middle, where the trophy stands, lies a little behind the way, so that the robot passes in front of it.
 * All radii are measured from there: the floor, the lower stand, the gallery around it, and the upper stand.
 */
export const BOWL = { s: 692, d: -3, floor: 24, rows: 35, wall: 39, upper: 37, back: 52, roof: FLOOR + 27 }
/** Where a circle of this radius crosses the way, left and right of the middle. */
export const crossing = (radius: number) => Math.sqrt(radius ** 2 - BOWL.d ** 2)
/** How far the walls above the doors reach into the hall. */
export const LIP = { left: BOWL.s - crossing(BOWL.upper), right: BOWL.s + crossing(BOWL.upper) }
export const GALLERY = { left: BOWL.s - crossing(BOWL.rows), right: BOWL.s + crossing(BOWL.rows) }
/** Stairs down through the stand. A few steps have fallen in. */
export const STAIRS = { from: GALLERY.left, to: BOWL.s - crossing(BOWL.floor), gap: [661.2, 664.1] as const }
/** Two screens beside the way say how far one has come. */
export const FIRST = 674.4, SECOND = 680.6
export const STAGE = { radius: 7, y: FLOOR + 1, from: BOWL.s - crossing(7), to: BOWL.s + crossing(7), ramp: 3.3 }
/** On the far side the floor gave way, and took the lower half of the stairs with it. */
export const HOLE = { from: 708.4, to: 721.2 }
export const TRUSS = { from: 710.1, to: 713.7, y: FLOOR + 1.2 }
export const WRECK = { from: 715.7, to: 719.3, y: FLOOR + 2.2 }
/** Height of the stairs, by where one stands. */
export const stairs = (s: number) => FLOOR + 6 * (s < BOWL.s ? (STAIRS.to - s) / (STAIRS.to - STAIRS.from) : (s - (BOWL.s + crossing(BOWL.floor))) / (GALLERY.right - (BOWL.s + crossing(BOWL.floor))))
export const WAY_OUT = { from: BOWL.s + crossing(BOWL.wall), ceil: LEVEL + 3.6 }
/** The last doors of this chapter stand open. The wind comes in. */
export const GATE6 = 746
export const END = 741.4

export const bends: Bend[] = [{ from: 637, to: 650, turn: 0.18 }, { from: 733, to: 748, turn: -0.2 }]
const deep = FLOOR - 40, sky = LEVEL + 70
export const floors: Block[] = [
  { from: GATE, to: GALLERY.left, top: LEVEL, bottom: deep },
  { from: GALLERY.left, to: STAIRS.gap[0], top: LEVEL, topEnd: stairs(STAIRS.gap[0]), bottom: deep },
  { from: STAIRS.gap[1], to: STAIRS.to, top: stairs(STAIRS.gap[1]), topEnd: FLOOR, bottom: deep },
  { from: STAIRS.to, to: HOLE.from, top: FLOOR, bottom: deep },
  { from: STAGE.from - STAGE.ramp, to: STAGE.from, top: FLOOR, topEnd: STAGE.y, bottom: FLOOR - 0.5 },
  { from: STAGE.from, to: STAGE.to, top: STAGE.y, bottom: FLOOR - 0.5 },
  { from: STAGE.to, to: STAGE.to + STAGE.ramp, top: STAGE.y, topEnd: FLOOR, bottom: FLOOR - 0.5 },
  { from: TRUSS.from, to: TRUSS.to, top: TRUSS.y, bottom: TRUSS.y - 0.62 },
  { from: WRECK.from, to: WRECK.to, top: WRECK.y, bottom: WRECK.y - 1.7 },
  { from: HOLE.to, to: GALLERY.right, top: stairs(HOLE.to), topEnd: LEVEL, bottom: deep },
  { from: GALLERY.right, to: GATE6, top: LEVEL, bottom: deep },
]
export const solids: Block[] = [
  // Beams hang a little lower than the ceilings they carry.
  { from: TUNNEL.from - 0.32, to: TUNNEL.to, top: sky, bottom: TUNNEL.ceil - 0.42 },
  { from: TUNNEL.to, to: LIP.left + 0.35, top: sky, bottom: TUNNEL.ceil },
  { from: LIP.right - 0.35, to: WAY_OUT.from, top: sky, bottom: WAY_OUT.ceil },
  { from: WAY_OUT.from, to: GATE6 + 0.35, top: sky, bottom: WAY_OUT.ceil - 0.36 },
]
export const roofs: Roof[] = [
  { from: GATE - 1, to: TUNNEL.to + 1, y: TUNNEL.ceil - 0.4 }, { from: TUNNEL.to + 1, to: WAY_OUT.from + 1, y: BOWL.roof - 4 }, { from: WAY_OUT.from + 1, to: GATE6 + 1.5, y: WAY_OUT.ceil - 0.4, rise: 0.35 },
]
export const lessons: Lesson[] = [
  { from: 658.6, to: 662.4, act: 'jump' }, { from: 706.2, to: 709.4, act: 'jump' }, { from: 710.4, to: 720.6, act: 'fly' },
]
export const framing: Framing[] = [
  { s: 639, distance: 12, height: 1.8, look: 1.9, ahead: 2.8, fov: 42, swing: 0.34 },
  { s: 646, distance: 12.5, height: 1.9, look: 2.0, ahead: 3.2, fov: 44, swing: 0.38 },
  { s: 651.5, distance: 16, height: 2.4, look: 2.4, ahead: 5.0, fov: 48, swing: 0.42, over: 0, near: 0.75, turn: 0.4 },
  { s: 656.6, distance: 25, height: 3.4, look: 1.8, ahead: 11, fov: 54, swing: 0.42, over: 3.0, near: 0.45, turn: 0.4 },
  { s: 663, distance: 24, height: 3.4, look: 2.6, ahead: 8.5, fov: 52, swing: 0.30, over: 3.6, near: 0.45, turn: 0.5 },
  { s: 670, distance: 20, height: 2.8, look: 3.8, ahead: 4.0, fov: 48, swing: 0.16, over: 2.6, near: 0.6 },
  { s: 680, distance: 19.5, height: 2.6, look: 4.3, ahead: 3.0, fov: 48, swing: 0.08, over: 2.2, near: 0.7 },
  { s: 692, distance: 19, height: 2.2, look: 4.4, ahead: 0.4, fov: 48, swing: 0, over: 1.6, near: 0.8 },
  { s: 702, distance: 19, height: 2.6, look: 3.6, ahead: 2.4, fov: 47, swing: 0.04, over: 2.2, near: 0.7 },
  { s: 712, distance: 19, height: 3.0, look: 2.8, ahead: 2.6, fov: 47, swing: 0.08, over: 2.0, near: 0.7 },
  { s: 722, distance: 17, height: 2.6, look: 2.4, ahead: 2.4, fov: 45, swing: 0.10, over: 1.0, near: 0.8 },
  { s: 730, distance: 13.5, height: 2.0, look: 2.1, ahead: 2.6, fov: 43, swing: 0.24 },
  { s: 742, distance: 12.5, height: 1.8, look: 2.0, ahead: 2.6, fov: 42, swing: 0.32 },
]
