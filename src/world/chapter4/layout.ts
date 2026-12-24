import type { Block } from '../../core/Controller'
import { DECK, DOCK } from '../chapter3/layout'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 4, The Engineering District: up the lift shaft into a city where it has not stopped raining, past two places that still work. */
export const STREET = 20
/** The ceiling of the dock below: between it and the street lies everything a city keeps under its feet. */
export const CEIL = DECK + 16
export const SHAFT = { s: DOCK.lift + 1.4, half: 2.9 }
/** The square around the lift, and the avenue that leads away from it. */
export const PLAZA = { from: 381.85, to: 403.6 }
export const AVENUE = { s: 393.6, half: 7.2 }
/** Where the road fell in. A tram went down with it and still carries whoever crosses. */
export const PIT = { from: 403.6, to: 413.0, y: STREET - 3.1 }
export const TRAM = { from: 405.4, to: 411.1, y: STREET - 0.45 }
/** The dispatch hall of the URL Shortener: one gate for each step a request takes. */
export const EXCHANGE = { from: 417.6, to: 445.4, d: -4.3, first: 421.4, each: 4.05, desk: 433.2 }
/** A tower that fell against the bridge: its front is a ramp now. */
export const FALLEN = { from: 454.6, to: 466 }
export const BRIDGE = { y: STREET + 4.6, from: 466, gap: 472.4, on: 477.0, to: 484.4 }
/** The water below the bridge. */
export const CANAL = { from: 467, to: 493.4, y: STREET - 1.7 }
/** The market hall of the grocery analysis. */
export const HALL = { y: STREET, from: 495.2, to: 521.6, desk: 508.4 }
/** Glass doors, and an office tower above them. */
export const DOORS = 535.2
export const END = 531.6

export const bends: Bend[] = [
  { from: 386, to: 400, turn: 0.24 }, { from: 402, to: 420, turn: -0.34 }, { from: 445, to: 461, turn: 0.26 }, { from: 463, to: 483, turn: -0.22 }, { from: 521, to: 534, turn: 0.16 },
]
const B = BRIDGE, deep = STREET - 40
export const floors: Block[] = [
  { from: PLAZA.from, to: PLAZA.to, top: STREET, bottom: CEIL },
  { from: TRAM.from, to: TRAM.to, top: TRAM.y, bottom: TRAM.y - 2.6 },
  { from: PIT.to, to: CANAL.from, top: STREET, bottom: deep },
  { from: FALLEN.from, to: FALLEN.to, top: STREET, topEnd: B.y, bottom: STREET },
  { from: B.from, to: B.gap, top: B.y, bottom: B.y - 0.6 },
  { from: B.on, to: B.to, top: B.y, bottom: B.y - 0.6 },
  { from: B.to, to: HALL.from, top: B.y, topEnd: HALL.y, bottom: HALL.y - 0.6 },
  { from: HALL.from, to: DOORS + 4, top: HALL.y, bottom: deep },
]
const sky = STREET + 70
export const solids: Block[] = [
  { from: 360, to: SHAFT.s - SHAFT.half - 0.28, top: sky, bottom: CEIL }, // the house the lift is built against
  { from: SHAFT.s - SHAFT.half - 0.28, to: SHAFT.s + SHAFT.half + 0.95, top: STREET + 8.1, bottom: STREET + 6.0, unsafe: true }, // the head of the shaft, with a roof over its wheel
  { from: HALL.from - 0.4, to: HALL.from + 0.4, top: sky, bottom: HALL.y + 3.6 }, // the way into the market
  { from: HALL.from + 0.4, to: HALL.to - 0.4, top: sky, bottom: HALL.y + 6.2 },
  { from: HALL.to - 0.4, to: HALL.to + 0.4, top: sky, bottom: HALL.y + 3.6 },
  { from: DOORS - 1.25, to: DOORS + 0.76, top: sky, bottom: STREET + 3.86 }, // the canopy over the last doors, and the front of the tower on top of it
]
export const roofs: Roof[] = [{ from: HALL.from - 0.6, to: HALL.to + 0.6, y: HALL.y + 5.8 }]
export const lessons: Lesson[] = [
  { from: 401.2, to: 412.6, act: 'jump' }, { from: 468.6, to: 476.2, act: 'fly', always: true },
]
export const framing: Framing[] = [
  { s: 384, distance: 16, height: 1.9, look: 3.5, ahead: 1.6, fov: 45, swing: 0.0 },
  { s: 393, distance: 17, height: 1.7, look: 3.9, ahead: 1.0, fov: 46, swing: 0.0 },
  { s: 402, distance: 14, height: 2.6, look: 1.9, ahead: 2.4, fov: 42, swing: 0.10 },
  { s: 409, distance: 14.5, height: 3.2, look: 1.2, ahead: 1.8, fov: 42, swing: 0.05 },
  { s: 417, distance: 13.5, height: 2.1, look: 2.3, ahead: 2.0, fov: 41, swing: 0.06 },
  { s: 433, distance: 14, height: 2.0, look: 2.5, ahead: 1.6, fov: 42, swing: 0.0 },
  { s: 446, distance: 13.5, height: 2.1, look: 2.4, ahead: 2.2, fov: 41, swing: 0.12 },
  { s: 458, distance: 15, height: 2.4, look: 2.4, ahead: 2.2, fov: 43, swing: 0.10 },
  { s: 467, distance: 18, height: 2.6, look: 2.4, ahead: 2.4, fov: 47, swing: 0.04 },
  { s: 478, distance: 18, height: 2.8, look: 2.2, ahead: 2.2, fov: 47, swing: 0.0 },
  { s: 491, distance: 14, height: 2.4, look: 1.7, ahead: 2.2, fov: 42, swing: 0.10 },
  { s: 500, distance: 13, height: 2.2, look: 2.5, ahead: 1.8, fov: 42, swing: 0.06 },
  { s: 508.4, distance: 13.5, height: 2.2, look: 2.8, ahead: 0.8, fov: 43, swing: 0.0 },
  { s: 517, distance: 13, height: 2.2, look: 2.3, ahead: 2.0, fov: 41, swing: 0.10 },
  { s: 525, distance: 15, height: 1.9, look: 3.6, ahead: 2.2, fov: 44, swing: 0.14 },
  { s: 532, distance: 15, height: 1.7, look: 4.2, ahead: 2.0, fov: 45, swing: 0.16 },
]
