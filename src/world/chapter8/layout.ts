import type { Block } from '../../core/Controller'
import { APRON, B, GATE7, LEVEL7 } from '../chapter7/layout'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 8, The Last Departure: a launch site at the end of the ridge. Everybody else has gone. One ship is still standing. */
export const LEVEL8 = B, HIGH = B + 1.2, PAD = B - 7.5
export { APRON }
/** A fuel line in its concrete duct crosses the way. */
export const DUCT = { from: 895.4, to: 897.8, top: B + 0.85 }
/** Here the ridge ends in a wall. Between it and the pad there is only air, and what is left of a walkway. */
export const EDGE = 908
export const STUB = { from: EDGE, to: 910.6 }
export const WALK = { from: 916.2, to: 925 }
export const CLIMB = { from: 925, to: 931 }
/** The service tower stands behind the way; its deck and the arm to the ship are the last few metres. */
export const TOWER = { from: 931, to: 939.6, back: -10.8, front: -3.4, high: 33 }
export const ARM = { from: 940.4, to: 947.5 }
export const SHIP = { s: 950.7, radius: 3.2, foot: HIGH - 5.6, high: 27.4 }
export const HATCH = SHIP.s - SHIP.radius
/** Where the robot stops inside, and the wall behind that. */
export const SEAT = 949.5
export const PADS = { from: 918.4, to: 994, back: -38 }
/** The trench under the ship leads its fire away, out over the clouds. */
export const TRENCH = { from: SHIP.s - 4.2, to: SHIP.s + 4.2, front: 9.5, deep: PAD - 6.4 }
export const END = SEAT - 0.3

export const bends: Bend[] = []
const deep = LEVEL7 - 40, sky = B + 90
export const floors: Block[] = [
  { from: GATE7, to: EDGE, top: B, bottom: deep },
  { from: DUCT.from, to: DUCT.to, top: DUCT.top, bottom: B - 0.5 },
  { from: STUB.from, to: STUB.to, top: B, bottom: B - 0.5 },
  { from: WALK.from, to: WALK.to, top: B, bottom: B - 0.5 },
  { from: CLIMB.from, to: CLIMB.to, top: B, topEnd: HIGH, bottom: B - 0.5 },
  { from: CLIMB.to, to: SHIP.s + 2, top: HIGH, bottom: HIGH - 0.5 },
]
export const solids: Block[] = [
  // The roof of the small room at the end of the arm.
  { from: 945.56, to: HATCH - 0.35, top: HIGH + 2.52, bottom: HIGH + 2.36, unsafe: true },
  // The hull above the hatch, and the cabin's back wall.
  { from: HATCH - 0.35, to: SHIP.s + 2, top: sky, bottom: HIGH + 2.36 },
  { from: SHIP.s + 0.1, to: SHIP.s + 2, top: sky, bottom: HIGH - 0.5 },
]
export const roofs: Roof[] = [{ from: GATE7, to: 1100, y: B + 60 }]
export const lessons: Lesson[] = [{ from: 892.4, to: 895.4, act: 'jump' }, { from: 908.4, to: 916, act: 'fly' }]
export const framing: Framing[] = [
  { s: 878, distance: 21, height: 2.4, look: 5.2, ahead: 7, fov: 50, swing: 0.32, over: 0.6, near: 0.7 },
  { s: 892, distance: 23, height: 2.8, look: 6.8, ahead: 11, fov: 55, swing: 0.44, over: 0.6, near: 0.6 },
  { s: 904, distance: 23, height: 4.0, look: 5.6, ahead: 9.5, fov: 54, swing: 0.38, over: 0.8, near: 0.6 },
  { s: 914, distance: 21, height: 4.2, look: 3.0, ahead: 5, fov: 52, swing: 0.24, over: 1.0, near: 0.6 },
  { s: 925, distance: 25, height: 2.6, look: 7.0, ahead: 8, fov: 56, swing: 0.24, over: 0.6, near: 0.6 },
  { s: 936, distance: 24, height: 1.4, look: 6.8, ahead: 7, fov: 57, swing: 0.17, over: 0.4, near: 0.6 },
  { s: 946, distance: 24, height: 0.9, look: 6.9, ahead: 3, fov: 56, swing: 0.06, over: 0.4, near: 0.6 },
]
