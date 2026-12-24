import * as THREE from 'three'
import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { DOORS, STREET } from '../src/world/chapter4/layout'
import { buildArchives } from '../src/world/chapter5/build'
import { ATRIUM, END, LEVEL, ROOM } from '../src/world/chapter5/layout'
import { compare } from './scenery'

describe('chapter 5: what you see is what you touch', () => compare({ chapter: 5, build: (m, p) => { const set = finish(buildArchives(m, p)); return new THREE.Group().add(set.group, set.close.group) }, from: DOORS + 0.8, to: END, start: { s: DOORS + 5, y: STREET },
  falling: (c) => c.s > ATRIUM.from && c.s < ATRIUM.to && c.y < (c.s < ROOM.to + 0.6 ? STREET - 0.3 : LEVEL - 0.05) }))
