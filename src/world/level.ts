import type { Block } from '../core/Controller'
import { Lift } from '../core/Lift'
import { clamp, lerp, smooth } from '../core/math'
import * as one from './chapter1/layout'
import * as two from './chapter2/layout'
import * as three from './chapter3/layout'
import * as four from './chapter4/layout'
import * as five from './chapter5/layout'
import * as six from './chapter6/layout'
import * as seven from './chapter7/layout'
import * as eight from './chapter8/layout'
import { Path } from './path'
import type { Layout } from './types'

/** The whole journey in order, joined into one path without a seam. A new chapter is one more line here. */
export const chapters: Layout[] = [one, two, three, four, five, six, seven, eight]
const all = <K extends keyof Layout>(key: K) => chapters.flatMap((c) => c[key] as unknown[]) as unknown as Layout[K]

export const START = one.START
export const floors = all('floors'), solids = all('solids'), roofs = all('roofs'), lessons = all('lessons'), framing = all('framing')
/** The one thing the robot can stand on that moves: from the dock of chapter 3 up to the street. */
export const lift = new Lift(four.SHAFT.s, four.SHAFT.half, three.DECK, four.STREET)
export const blocks: Block[] = [...floors, ...solids, ...lift.blocks]
export const makePath = () => new Path(all('bends'), -60, 1130)
/** How far down the robot may fall before it is brought back: into the dark, or under water. Always well below everything one can stand on there; the dock reaches a good way under the square. */
const floor = (s: number) => (s > eight.EDGE - 1 ? eight.PAD - 1.2 : s > six.GATE6 + 2 ? seven.CLOUDS - 1.5 : s > six.GALLERY.left && s < six.GALLERY.right ? six.FLOOR - 8 : s > four.DOORS ? four.STREET - 9 : s > four.PIT.from - 1 ? (s < four.PIT.to + 1 ? four.PIT.y : four.CANAL.y) - 1.2 : s > two.WATER.from - 1 && s < two.WATER.to + 1 ? two.WATER.y - 1.5 : s > two.GATE ? three.BASE - 9 : -9)
/** Its last place is the seat in the ship. */
export const END = eight.END
export const BOUNDS = { min: -9, max: eight.SHIP.s + 1, floor }

/**
 * There is one mirror, and here it moves from one floor to the next: where, and within how many metres to either side the
 * reflection fades out and in again, so that nobody sees it jump. It belongs where as little as possible of both floors is in the picture.
 */
const SWAPS = [[111, 1.6], [two.WATER.from - 1.2, 1.2], [two.WATER.to + 0.4, 1.2], [653.4, 2.2], [719.4, 2.2], [seven.RAVINE.from + 10, 1.8]] as const
/** How strongly floors mirror, 0 to 1. */
export const glossAt = (s: number) => Math.min(...SWAPS.map(([at, within]) => smooth(0, within, Math.abs(s - at))))
/** The height of the floor that mirrors the scene. */
export const mirrorAt = (s: number, y: number) => s > six.GATE6 ? seven.mirror7(s) : s > 652 ? lerp(s > SWAPS[3][0] && s < SWAPS[4][0] ? six.FLOOR : five.LEVEL, six.STAGE.y, smooth(six.STAGE.from - 2.4, six.STAGE.from - 0.6, s) * smooth(six.STAGE.to + 2.4, six.STAGE.to + 0.6, s)) : s > 556 ? lerp(four.STREET, five.LEVEL, smooth(561, 569.8, s)) : y > four.CEIL ? lerp(four.STREET, four.CANAL.y, smooth(458, 468, s) * smooth(494, 487, s)) : s < 73.5 ? 0 : s < 111 ? two.PORCH : s > two.WATER.from - 1.2 && s < two.WATER.to + 0.4 ? two.WATER.y : s < 215.5 ? 0 : s < 240 ? lerp(0, three.BASE, clamp((s - 215.5) / 17.5)) : s < 274.1 ? three.BASE : three.DECK
/**
 * How far along the journey a place is, for light, sound and camera. The ride up happens at one spot of the path, but it is a
 * stretch of its own: it blends from the dock into the city.
 */
export const stage = (s: number, y: number) => s < four.SHAFT.s - 4 || s > four.PLAZA.from + 10 ? s : lerp(Math.min(s, 381.5), Math.max(s, four.PLAZA.from + 3.2), smooth(three.DECK + 8, four.STREET - 1.5, y))
/** 0 under a roof, 1 under the sky, for wind and birds. */
export const outdoors = (s: number) => smooth(70, 82, s) * (1 - 0.65 * smooth(one.DOOR - 14, one.DOOR - 4, s) * smooth(one.DOOR + 3, one.DOOR, s)) * (1 - 0.8 * smooth(160, 164, s) * smooth(189, 185, s)) * (1 - smooth(214, 222, s) * smooth(384.5, 381, s)) * (1 - 0.94 * smooth(four.DOORS - 1, four.DOORS + 3, s) * (1 - 0.6 * smooth(728, 740, s)) * smooth(six.GATE6 + 2, six.GATE6 - 5, s))
