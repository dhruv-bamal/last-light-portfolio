import type { Block } from '../core/Controller'
import type { Bend } from './path'

/** Camera keys along the path; everything in between is blended. `swing` looks a little along the path. */
export interface Framing {
  s: number; distance: number; height: number; look: number; ahead: number; fov: number; swing: number
  /** For upright screens only: how much higher the camera goes, and which part of its usual step back and of its swing it takes. Without them, 0, 1 and 1. */
  over?: number; near?: number; turn?: number
}
/** Where a hint is worth showing: from, to, and what to do. `always` hints stay even once it has been learned. */
export interface Lesson { from: number; to: number; act: 'move' | 'jump' | 'fly'; always?: boolean }
/** How high the camera may rise: it stays under the ceiling it is filming. */
/** `rise`: the roof ends in the open, and from there on the lens may climb this steeply. */
export interface Roof { from: number; to: number; y: number; rise?: number }

/** A chapter as something you can play. Everything visible is built around these numbers. */
export interface Layout {
  bends: Bend[]
  /** What the robot can stand on. */
  floors: Block[]
  /** Walls, ceilings and what hangs from them, as low as they are seen on the robot's own line. A test compares them with the scenery. */
  solids: Block[]
  roofs: Roof[]
  lessons: Lesson[]
  framing: Framing[]
}
