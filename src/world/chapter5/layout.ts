import type { Block } from '../../core/Controller'
import { DOORS, STREET } from '../chapter4/layout'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 5, The Corporate Archives: out of the rain, through a tower of glass where the lights still notice whoever walks by. */
export const LOBBY = { from: DOORS, to: 553.4, ceil: STREET + 5.2 }
/** Barriers that used to ask for a card. */
export const GATES = 546.6
/** The hollow middle of the tower. A bridge came down in it, and a meeting room still hangs from its rods. */
export const ATRIUM = { from: 553.4, to: 570.4, bottom: STREET - 14, top: STREET + 27 }
export const SPAN = { from: 555.5, to: 560.4, y0: STREET - 0.1, y1: STREET + 1.5 }
export const ROOM = { from: 562.0, to: 566.9, y: STREET + 1.9, h: 2.7 }
/** One floor up. */
export const LEVEL = STREET + 5
export const OFFICE = { from: 570.4, to: 596.2, ceil: LEVEL + 3.5 }
export const ARCHIVE = { from: 597.4, to: 622.6, desk: 610, ceil: LEVEL + 7.2 }
export const CORRIDOR = { from: 624, ceil: LEVEL + 3.6 }
/** The next doors. Something golden shines through the gap between them. */
export const GATE = 636.6
export const END = 632.8

export const bends: Bend[] = [
  { from: 551, to: 567, turn: -0.24 }, { from: 568, to: 584, turn: 0.22 }, { from: 594, to: 606, turn: 0.18 }, { from: 620, to: 634, turn: -0.18 },
]
const deep = STREET - 40, sky = STREET + 70
export const floors: Block[] = [
  { from: DOORS + 4, to: LOBBY.to, top: STREET, bottom: deep },
  { from: SPAN.from, to: SPAN.to, top: SPAN.y0, topEnd: SPAN.y1, bottom: SPAN.y0 - 0.5 },
  { from: ROOM.from, to: ROOM.to, top: ROOM.y, bottom: ROOM.y - ROOM.h },
  { from: OFFICE.from, to: GATE, top: LEVEL, bottom: deep },
]
export const solids: Block[] = [
  { from: DOORS + 0.65, to: LOBBY.to, top: sky, bottom: LOBBY.ceil },
  { from: OFFICE.from, to: OFFICE.to, top: sky, bottom: OFFICE.ceil },
  { from: OFFICE.to, to: ARCHIVE.from, top: sky, bottom: LEVEL + 3.2 }, // the way into the archive
  { from: ARCHIVE.from, to: ARCHIVE.to, top: sky, bottom: ARCHIVE.ceil },
  { from: ARCHIVE.to, to: CORRIDOR.from, top: sky, bottom: LEVEL + 3.2 },
  { from: CORRIDOR.from, to: GATE, top: sky, bottom: CORRIDOR.ceil },
]
export const roofs: Roof[] = [
  { from: DOORS + 1, to: LOBBY.to - 1, y: LOBBY.ceil - 0.5 }, { from: OFFICE.from - 1.5, to: ARCHIVE.from - 0.5, y: OFFICE.ceil - 0.4 },
  { from: ARCHIVE.from - 0.5, to: ARCHIVE.to + 0.5, y: ARCHIVE.ceil - 0.6 }, { from: ARCHIVE.to + 0.5, to: GATE - 1, y: CORRIDOR.ceil - 0.4 },
]
export const lessons: Lesson[] = [
  { from: 551.6, to: 561.5, act: 'jump' }, { from: 563.2, to: 570, act: 'fly', always: true },
]
export const framing: Framing[] = [
  { s: 539, distance: 13.5, height: 1.9, look: 2.5, ahead: 2.0, fov: 43, swing: 0.10 },
  { s: 546, distance: 13, height: 2.0, look: 2.3, ahead: 2.0, fov: 42, swing: 0.06 },
  { s: 552, distance: 15.5, height: 2.6, look: 2.8, ahead: 2.2, fov: 45, swing: 0.08 },
  { s: 560, distance: 18.5, height: 3.0, look: 3.3, ahead: 1.4, fov: 47, swing: 0.02 },
  { s: 567, distance: 18, height: 2.8, look: 2.8, ahead: 1.0, fov: 46, swing: 0.06 },
  { s: 574, distance: 13, height: 2.35, look: 1.8, ahead: 1.8, fov: 41, swing: 0.10 },
  { s: 582, distance: 12.6, height: 2.45, look: 1.6, ahead: 1.8, fov: 41, swing: 0.05 },
  { s: 591, distance: 12.6, height: 2.4, look: 1.65, ahead: 1.8, fov: 41, swing: 0.05 },
  { s: 597, distance: 13, height: 2.0, look: 2.1, ahead: 2.2, fov: 41, swing: 0.10 },
  { s: 604, distance: 15.5, height: 2.4, look: 3.0, ahead: 1.6, fov: 44, swing: 0.05 },
  { s: 610, distance: 16, height: 2.4, look: 3.2, ahead: 0.6, fov: 45, swing: 0.0 },
  { s: 617, distance: 14.5, height: 2.3, look: 2.7, ahead: 1.8, fov: 43, swing: 0.05 },
  { s: 625, distance: 12.5, height: 1.9, look: 2.0, ahead: 2.2, fov: 41, swing: 0.16 },
  { s: 633, distance: 12.5, height: 1.8, look: 2.3, ahead: 2.2, fov: 41, swing: 0.22 },
]
