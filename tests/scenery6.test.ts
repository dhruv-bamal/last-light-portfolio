import * as THREE from 'three'
import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { LEVEL } from '../src/world/chapter5/layout'
import { buildArena } from '../src/world/chapter6/build'
import { END, FLOOR, HOLE, STAIRS, stairs, TUNNEL } from '../src/world/chapter6/layout'
import { compare } from './scenery'

describe('chapter 6: what you see is what you touch', () => compare({ chapter: 6, build: (m, p) => { const set = finish(buildArena(m, p)); return new THREE.Group().add(set.front, set.group) }, from: TUNNEL.from + 0.8, to: END, start: { s: TUNNEL.from + 2, y: LEVEL },
  falling: (c) => (c.s > STAIRS.gap[0] - 0.7 && c.s < STAIRS.gap[1] + 0.7 && c.y < stairs(c.s) - 0.5) || (c.s > HOLE.from - 0.7 && c.s < HOLE.to + 0.7 && c.y < FLOOR - 0.05) }))
