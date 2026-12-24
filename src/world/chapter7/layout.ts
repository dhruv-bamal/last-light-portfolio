import type { Block } from '../../core/Controller'
import { smooth } from '../../core/math'
import { LEVEL } from '../chapter5/layout'
import { GATE6 } from '../chapter6/layout'
import type { Bend } from '../path'
import type { Framing, Lesson, Roof } from '../types'

/** Chapter 7, The Network: a listening station on a ridge above the clouds. Nobody has answered it for a long time. */
export const LEVEL7 = LEVEL, A = LEVEL + 2.2, B = LEVEL + 4.4, C = B + 1.2
export const TERRACE = { from: GATE6, to: 771 }
export const RAMP = { from: 771, to: 779 }
/** The ridge is cut in two here. Of the footbridge one span is left, and one pier without any. */
export const RAVINE = { from: 792, to: 812 }
export const SPAN = { from: 793.5, to: 799.9, y0: A + 0.45, y1: A + 1.45 }
export const PYLON = { from: 803.4, to: 808.4, y: A + 1.5 }
/** The steel deck under the great dish, and the ramps up to it. */
export const DECK = { from: 839, to: 856, ramp: 4 }
/** Where the four terminals stand, and what they are wired to. */
export const POSTS = { github: 765, linkedin: 786.2, leetcode: 822, open: 843.4 }
/** Three relays between the last terminal and the great dish. */
export const RELAYS = [846.9, 850.2, 853.5] as const
export const TOWER7 = { s: 789.2, d: -8.4, high: 36 }
export const GREAT = { s: 850.5, d: -19, radius: 11.5, high: 14.5 }
export const CLOUDS = LEVEL - 9.5
export const GATE7 = 872
/** Where the grass ends and the concrete of the launch site begins. */
export const APRON = 888.5

/** Height of the way. */
export const way = (s: number) => {
  if (s < RAVINE.from + 4) return LEVEL + (A - LEVEL) * Math.min(1, Math.max(0, (s - RAMP.from) / (RAMP.to - RAMP.from)))
  const up = Math.min(1, Math.max(0, (s - (DECK.from - DECK.ramp)) / DECK.ramp)), down = Math.min(1, Math.max(0, (s - DECK.to) / DECK.ramp))
  return B + (C - B) * (up - down)
}
/** The height of the floor that mirrors the scene, blended where the way climbs. */
export const mirror7 = (s: number) => (s < RAVINE.from + 10 ? LEVEL + (A - LEVEL) * smooth(RAMP.from, RAMP.to, s) : B + (C - B) * smooth(DECK.from - DECK.ramp, DECK.from, s) * smooth(DECK.to + DECK.ramp, DECK.to, s))

export const bends: Bend[] = [{ from: 776, to: 794, turn: 0.17 }, { from: 834, to: 856, turn: -0.12 }]
const deep = LEVEL - 40
export const floors: Block[] = [
  { from: TERRACE.from, to: TERRACE.to, top: LEVEL, bottom: deep },
  { from: RAMP.from, to: RAMP.to, top: LEVEL, topEnd: A, bottom: deep },
  { from: RAMP.to, to: RAVINE.from, top: A, bottom: deep },
  { from: SPAN.from, to: SPAN.to, top: SPAN.y0, topEnd: SPAN.y1, bottom: SPAN.y0 - 1.2 },
  { from: PYLON.from, to: PYLON.to, top: PYLON.y, bottom: deep },
  { from: RAVINE.to, to: DECK.from - DECK.ramp, top: B, bottom: deep },
  { from: DECK.from - DECK.ramp, to: DECK.from, top: B, topEnd: C, bottom: deep },
  { from: DECK.from, to: DECK.to, top: C, bottom: deep },
  { from: DECK.to, to: DECK.to + DECK.ramp, top: C, topEnd: B, bottom: deep },
  { from: DECK.to + DECK.ramp, to: GATE7, top: B, bottom: deep },
]
/** Nothing hangs over this way but the sky. */
export const solids: Block[] = []
export const roofs: Roof[] = [{ from: GATE6 + 1.5, to: GATE7, y: LEVEL + 40 }]
export const lessons: Lesson[] = [
  { from: 789.4, to: 793, act: 'jump' }, { from: 797.6, to: 804, act: 'fly' }, { from: 805.6, to: 811, act: 'fly' },
]
export const framing: Framing[] = [
  { s: 747.5, distance: 13.5, height: 1.9, look: 2.2, ahead: 3.0, fov: 44, swing: 0.34 },
  { s: 756, distance: 23, height: 3.0, look: 4.6, ahead: 6.5, fov: 50, swing: 0.24, over: 1.0, near: 0.7 },
  { s: 765, distance: 17, height: 2.3, look: 3.2, ahead: 1.6, fov: 45, swing: 0.10, over: 0.6, near: 0.8 },
  { s: 775, distance: 20, height: 2.8, look: 4.6, ahead: 4.0, fov: 49, swing: 0.16, over: 0.8, near: 0.7 },
  { s: 786, distance: 20, height: 1.7, look: 6.0, ahead: 1.8, fov: 52, swing: 0.10, over: 0.4, near: 0.7 },
  { s: 796, distance: 25, height: 5.2, look: 1.6, ahead: 4.5, fov: 50, swing: 0.14, over: 1.0, near: 0.6 },
  { s: 808, distance: 24, height: 4.6, look: 2.0, ahead: 4.5, fov: 50, swing: 0.16, over: 1.0, near: 0.6 },
  { s: 822, distance: 17, height: 2.2, look: 3.2, ahead: 1.6, fov: 45, swing: 0.10, over: 0.6, near: 0.8 },
  { s: 834, distance: 23, height: 2.4, look: 6.4, ahead: 5.0, fov: 52, swing: 0.14, over: 0.6, near: 0.7 },
  { s: 846.5, distance: 25, height: 2.0, look: 8.0, ahead: 1.6, fov: 54, swing: 0.04, over: 0.4, near: 0.7 },
  { s: 860, distance: 21, height: 2.4, look: 5.0, ahead: 5.0, fov: 49, swing: 0.22, over: 0.6, near: 0.7 },
  { s: 868, distance: 18, height: 2.2, look: 4.0, ahead: 5.0, fov: 47, swing: 0.28, over: 0.6, near: 0.7 },
]
