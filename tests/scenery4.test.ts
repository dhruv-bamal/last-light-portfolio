import * as THREE from 'three'
import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { buildCity } from '../src/world/chapter4/build'
import { BRIDGE, CANAL, DOORS, PIT, PLAZA, STREET } from '../src/world/chapter4/layout'
import { compare } from './scenery'

describe('chapter 4: what you see is what you touch', () => compare({ chapter: 4, build: (m, p) => { const c = finish(buildCity(m, p)); return new THREE.Group().add(c.group, c.below) }, from: PLAZA.from, to: DOORS, start: { s: PLAZA.from + 2, y: STREET },
  loose: [360], // the ceiling of the dock belongs to chapter 3
  falling: (c) => (c.s > PIT.from && c.s < PIT.to && c.y < STREET - 1) || (c.s > CANAL.from && c.s < CANAL.to && c.y < BRIDGE.y - 1.6) }))
