import type { Block } from '../../core/Controller'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 3, The Data Core: from the end of the ramp, through a machine that never stopped, to the lift that leads out of it. */
export const BASE = -4.4
/** Past the first shaft everything lies a little higher. */
export const DECK = -3.4
/** Where the corridor ends and the great hall begins. */
export const MOUTH = 247
/** Seven valves, one for each language. */
export const VALVES = { from: 253.4, each: 1.9, count: 7 }
/** The first shaft: two of the towers in it end just below the way. */
export const SHAFT = { from: 268.4, to: 279.6 }
export const TOPS = [{ from: 270.1, to: 273.1, y: -4.15 }, { from: 275.0, to: 277.7, y: -3.75 }] as const
/** Where raw data goes in, and where it comes out. */
export const REFINERY = { s: 286.6, from: 281.2, to: 292 }
/** The wall across the hall with its round door. */
export const LOCK = { from: 298, to: 299.6, r: 2.15 }
export const VAULT = { from: 301.6, to: 319.4 }
/** The great well with the processor in it, and the island in front of that. */
export const WELL = { from: 322.4, to: 339.6 }
export const ISLAND = { from: 326.9, to: 335.1, y: DECK }
export const CORE = { s: 331, y: DECK + 4.4, d: -14.5 }
/** Where people used to work: a wall of screens, and a bench. */
export const SCREENS = { from: 344.2, each: 2.75, count: 4 }
export const BENCH = 361
export const DOCK = { from: 367, to: 390, lift: 377.4 }
export const END = 380.6

export const bends: Bend[] = [
  { from: 240, to: 249, turn: 0.24 }, { from: 270, to: 297, turn: -0.30 }, { from: 303, to: 318, turn: 0.20 }, { from: 342, to: 360, turn: -0.24 }, { from: 362, to: 374, turn: 0.14 },
]
const deep = -18, sky = 40
export const floors: Block[] = [
  { from: 233, to: SHAFT.from, top: BASE, bottom: deep },
  ...TOPS.map((t) => ({ from: t.from, to: t.to, top: t.y, bottom: t.y - 0.5 })),
  { from: SHAFT.to, to: WELL.from, top: DECK, bottom: deep },
  { from: ISLAND.from, to: ISLAND.to, top: ISLAND.y, bottom: ISLAND.y - 0.7 },
  { from: WELL.to, to: DOCK.to, top: DECK, bottom: deep },
]
export const solids: Block[] = [
  ...TOPS.map((t) => ({ from: t.from + 0.1, to: t.to - 0.1, top: t.y - 0.5, bottom: -40 })), // the towers themselves
  { from: 233, to: 240, top: sky, bottom: 3.0 },
  { from: 240, to: MOUTH + 0.2, top: sky, bottom: BASE + 3.04 }, // the last few metres are low, and then there is no ceiling at all
  { from: LOCK.from - 0.17, to: LOCK.to + 0.17, top: sky, bottom: DECK + 3.3 },
  { from: LOCK.to, to: VAULT.to, top: sky, bottom: DECK + 6.6 },
  { from: VAULT.to - 0.15, to: 321.15, top: sky, bottom: DECK + 3.6 }, // the arch into the well
  { from: ISLAND.from + 2.4, to: ISLAND.to - 2.4, top: ISLAND.y - 0.7, bottom: -40 }, // the column under the island
  { from: 340.91, to: 342.49, top: sky, bottom: DECK + 3.6 },
  { from: 342.4, to: 366, top: sky, bottom: DECK + 4.7 },
  { from: 365.91, to: 367.29, top: sky, bottom: DECK + 3.6 },
  { from: DOCK.to - 0.1, to: DOCK.to + 1.1, top: DECK + 16, bottom: -40 }, // the far wall of the dock, up to the street above it
]
export const roofs: Roof[] = [
  { from: 240, to: MOUTH + 0.5, y: -1.7 }, { from: LOCK.from - 0.4, to: 321, y: DECK + 5.9 }, { from: 341, to: 367, y: DECK + 4.1 },
]
export const lessons: Lesson[] = [
  { from: 266.4, to: 276, act: 'jump' }, { from: 319.8, to: 326, act: 'fly', always: true }, { from: 333.4, to: 338.6, act: 'fly', always: true },
]
export const framing: Framing[] = [
  { s: 236, distance: 10, height: 1.9, look: 1.1, ahead: 2.4, fov: 37, swing: 0.24 },
  { s: 245, distance: 11, height: 1.9, look: 1.5, ahead: 3.0, fov: 40, swing: 0.30 },
  { s: 251, distance: 16.5, height: 2.7, look: 3.0, ahead: 2.6, fov: 43, swing: 0.12 },
  { s: 259, distance: 13.5, height: 2.3, look: 2.0, ahead: 1.6, fov: 40, swing: 0.05 },
  { s: 266, distance: 14, height: 3.2, look: 1.4, ahead: 2.2, fov: 41, swing: 0.12 },
  { s: 274, distance: 15, height: 4.0, look: 0.7, ahead: 1.8, fov: 43, swing: 0.06 },
  { s: 282, distance: 13.5, height: 2.5, look: 1.9, ahead: 1.8, fov: 39, swing: 0.05 },
  { s: 290, distance: 13, height: 2.2, look: 1.9, ahead: 1.8, fov: 39, swing: 0.05 },
  { s: 297, distance: 12, height: 2.0, look: 1.8, ahead: 1.8, fov: 39, swing: 0.10 },
  { s: 305, distance: 12.5, height: 2.6, look: 2.5, ahead: 1.8, fov: 40, swing: 0.08 },
  { s: 317, distance: 12.5, height: 2.6, look: 2.4, ahead: 2.4, fov: 40, swing: 0.14 },
  { s: 324, distance: 16, height: 3.2, look: 2.9, ahead: 2.4, fov: 44, swing: 0.10 },
  { s: 331, distance: 16.5, height: 3.0, look: 3.2, ahead: 0.6, fov: 45, swing: 0.0 },
  { s: 338, distance: 15.5, height: 3.0, look: 2.7, ahead: 1.8, fov: 43, swing: -0.04 },
  { s: 345, distance: 12, height: 2.0, look: 1.9, ahead: 1.8, fov: 39, swing: 0.10 },
  { s: 356, distance: 12, height: 2.0, look: 1.8, ahead: 1.6, fov: 38, swing: 0.05 },
  { s: 364, distance: 11.5, height: 1.9, look: 1.7, ahead: 1.8, fov: 38, swing: 0.06 },
  { s: 372, distance: 13.5, height: 2.3, look: 2.4, ahead: 2.0, fov: 41, swing: 0.10 },
  { s: 381, distance: 14, height: 2.0, look: 3.4, ahead: 1.4, fov: 43, swing: 0.0 },
]
