import type { Block } from '../../core/Controller'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 2, The Forgotten Academy: from the terrace behind the last door to the way underground. */
export const PORCH = 2.4
/** The notice board in the court. */
export const BOARD = 129
/** The lecture theatre: its walls, its floor, and the middle of its screen. */
export const HALL = { from: 163, to: 185.6, y: 1.2, screen: 174.4 }
/** Each stretch of the aisle shows the next slide. */
export const SLIDES = { from: 164.6, each: 3.35 }
/** The volunteers' table at the festival ground. */
export const DESK = 197.4
export const GATE = 218.6
export const END = 226
/** Still water under the collapsed walkway. */
export const WATER = { from: 147, to: 160.4, y: -3.3 }

export const bends: Bend[] = [
  { from: 101, to: 114, turn: -0.24 }, { from: 142, to: 159, turn: 0.30 }, { from: 187, to: 203, turn: -0.34 }, { from: 206, to: 219, turn: 0.28 },
]
const deep = -14, sky = 40
export const floors: Block[] = [
  { from: 108, to: 115, top: PORCH, topEnd: 0, bottom: deep }, // the ramp beside the steps
  { from: 115, to: WATER.from, top: 0, bottom: deep },
  { from: 120.2, to: 121.5, top: 0.62, bottom: 0 }, // a planter across the way
  { from: 137.1, to: 138.1, top: 0.92, bottom: 0 }, // a tree that came down
  { from: 149.4, to: 152, top: 0.75, bottom: 0.25 }, // two pieces of the covered walkway
  { from: 154.7, to: 157.3, top: 1.9, bottom: 1.4 },
  { from: WATER.to, to: 188, top: HALL.y, bottom: deep },
  { from: 188, to: 193, top: HALL.y, topEnd: 0, bottom: deep },
  { from: 193, to: 215.5, top: 0, bottom: deep },
  { from: 204, to: 208.6, top: 0.85, bottom: 0 }, // the festival's stage boards
  { from: 215.5, to: 233, top: 0, topEnd: -4.4, bottom: deep }, // down, to whatever still hums there
]
export const solids: Block[] = [
  { from: 150.2, to: 151.2, top: 0.25, bottom: -40 }, // the columns under both pieces
  { from: 155.5, to: 156.5, top: 1.4, bottom: -40 },
  { from: 161.9, to: HALL.from, top: sky, bottom: 4.5 }, // into the lecture theatre
  { from: HALL.from, to: HALL.to, top: sky, bottom: 8.2 },
  { from: HALL.to, to: 186.7, top: sky, bottom: 4.5 },
  { from: GATE - 0.12, to: 233, top: sky, bottom: 3.0 }, // the ceiling of the way down
]
export const roofs: Roof[] = [{ from: 162, to: 186.6, y: 7.0 }, { from: GATE, to: 240, y: 2.6 }]
export const lessons: Lesson[] = [
  { from: 117.5, to: 120.2, act: 'jump' }, { from: 144, to: 154.5, act: 'fly', always: true },
]
export const framing: Framing[] = [
  { s: 104, distance: 13, height: 1.7, look: 2.4, ahead: 2.2, fov: 37, swing: 0.10 },
  { s: 115, distance: 14, height: 2.0, look: 2.9, ahead: 2.0, fov: 38, swing: 0.05 },
  { s: 129, distance: 13.5, height: 1.7, look: 2.8, ahead: 1.6, fov: 38, swing: 0.0 },
  { s: 142, distance: 13, height: 2.2, look: 2.0, ahead: 1.8, fov: 37, swing: 0.06 },
  { s: 153, distance: 14, height: 2.8, look: 1.2, ahead: 1.8, fov: 38, swing: 0.08 },
  { s: 162, distance: 12, height: 2.4, look: 2.3, ahead: 3.2, fov: 38, swing: 0.16 },
  { s: 168, distance: 12.5, height: 4.9, look: 2.1, ahead: 2.6, fov: 39, swing: 0.16 },
  { s: 180, distance: 12.5, height: 4.9, look: 2.1, ahead: 0.6, fov: 39, swing: -0.14 },
  { s: 188, distance: 12.5, height: 2.0, look: 2.2, ahead: 2.0, fov: 37, swing: 0.10 },
  { s: 198, distance: 13.5, height: 1.9, look: 2.4, ahead: 1.8, fov: 38, swing: 0.0 },
  { s: 210, distance: 13, height: 2.0, look: 2.2, ahead: 1.8, fov: 37, swing: 0.08 },
  { s: 219, distance: 11, height: 1.9, look: 1.3, ahead: 2.2, fov: 36, swing: 0.16 },
  { s: 226, distance: 10, height: 2.2, look: 1.0, ahead: 2.0, fov: 36, swing: 0.20 },
]
