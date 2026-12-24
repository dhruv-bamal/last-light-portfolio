import * as THREE from 'three'
import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { buildStation } from '../src/world/chapter7/build'
import { A, B, GATE7, LEVEL7, RAVINE, TERRACE } from '../src/world/chapter7/layout'
import { compare } from './scenery'

describe('chapter 7: what you see is what you touch', () => compare({ chapter: 7, build: (m, p) => { const set = finish(buildStation(m, p)); return new THREE.Group().add(set.shell, set.group) }, from: TERRACE.from + 0.8, to: GATE7 - 6, start: { s: TERRACE.from + 2, y: LEVEL7 },
  falling: (c) => c.s > RAVINE.from - 0.7 && c.s < RAVINE.to + 0.7 && c.y < (c.s < RAVINE.from + 10 ? A : B) - 0.6 }))
