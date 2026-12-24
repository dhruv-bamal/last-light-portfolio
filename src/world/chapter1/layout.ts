import type { Block } from '../../core/Controller'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 1, The Awakening, as something you can play. Everything visible is built around these numbers. */
export const START = { s: 0, y: 0.32 }
export const DOOR = 98
export const TERMINAL = 52

export const bends: Bend[] = [
  { from: 10, to: 26, turn: 0.30 }, { from: 32, to: 46, turn: -0.42 }, { from: 63, to: 77, turn: 0.36 }, { from: 79, to: 95, turn: -0.22 },
]
const deep = -14, sky = 40
/** What it can stand on. */
export const floors: Block[] = [
  { from: -9, to: 34.5, top: 0, bottom: deep },
  { from: -1.15, to: 1.15, top: 0.32, bottom: 0 }, // its cradle
  { from: 28.2, to: 29.9, top: 0.72, bottom: 0 }, // a toppled crate, the first thing to jump
  { from: 36.7, to: 63, top: 0, bottom: deep },
  { from: 68.4, to: 72.4, top: 1.0, bottom: 0.4 }, // what is left of the bridge
  { from: 76, to: DOOR + 10, top: 2.4, bottom: deep }, // the gallery, and the terrace outside its door
]
/** Walls, ceilings and what hangs from them, as low as they are seen on the robot's own line. A test compares them with the scenery. */
export const solids: Block[] = [
  { from: -12, to: -7.62, top: sky, bottom: deep }, // the wall behind the first cradle
  { from: -12, to: 17.36, top: sky, bottom: 8.34 }, // beams of the first hall
  { from: -0.4, to: 0.4, top: sky, bottom: 4.94 }, // the lamp above its cradle
  { from: 17.36, to: 18.44, top: sky, bottom: 3.62 }, // doorway to the workshop
  { from: 18.44, to: 37.14, top: sky, bottom: 5.15 }, // workshop beams
  { from: 37.14, to: 38.06, top: sky, bottom: 5.5 }, // the wall above the way out
  { from: 69.4, to: 71.4, top: 0.4, bottom: -1.0 }, // under the bridge: its bracket and its pillar
  { from: 69.88, to: 70.92, top: 0.4, bottom: -40 },
  { from: 76, to: 97.7, top: sky, bottom: 7.84 }, // gallery beams
  { from: 97.7, to: 99.5, top: sky, bottom: 5.96 }, // the last door
]
export const roofs: Roof[] = [{ from: -12, to: 17.9, y: 6.9 }, { from: 17.9, to: 37.6, y: 4.0 }, { from: 76, to: DOOR + 1.4, y: 6.3 }]
export const lessons: Lesson[] = [
  { from: -2, to: 7, act: 'move' }, { from: 25.2, to: 28.2, act: 'jump', always: true }, { from: 32, to: 35.4, act: 'jump', always: true }, { from: 59.5, to: 64, act: 'fly', always: true },
]

export const framing: Framing[] = [
  { s: -4, distance: 9.2, height: 1.9, look: 1.25, ahead: 0.6, fov: 34, swing: 0.10 },
  { s: 6, distance: 10, height: 2.1, look: 1.5, ahead: 1.4, fov: 34, swing: 0.12 },
  { s: 20, distance: 9, height: 1.8, look: 1.3, ahead: 1.4, fov: 34, swing: -0.04 },
  { s: 31, distance: 9.4, height: 2.4, look: 1.0, ahead: 1.6, fov: 34, swing: 0.10 },
  { s: 38, distance: 11, height: 2.4, look: 1.7, ahead: 1.6, fov: 36, swing: 0.06 },
  { s: 46, distance: 15.5, height: 2.6, look: 3.3, ahead: 2.0, fov: 38, swing: 0.0 },
  { s: 56, distance: 15.5, height: 2.8, look: 3.2, ahead: 1.5, fov: 38, swing: -0.03 },
  { s: 65, distance: 13.5, height: 3.4, look: 1.0, ahead: 1.6, fov: 38, swing: 0.10 },
  { s: 74, distance: 13, height: 2.6, look: 1.4, ahead: 1.6, fov: 37, swing: 0.08 },
  { s: 84, distance: 12, height: 1.6, look: 2.0, ahead: 1.8, fov: 36, swing: 0.0 },
  { s: 96, distance: 10.5, height: 1.7, look: 1.7, ahead: 1.6, fov: 35, swing: 0.16 },
]
