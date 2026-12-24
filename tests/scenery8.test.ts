import * as THREE from 'three'
import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { buildSite } from '../src/world/chapter8/build'
import { EDGE, END, LEVEL8, SHIP, WALK } from '../src/world/chapter8/layout'
import { GATE7 } from '../src/world/chapter7/layout'
import { compare } from './scenery'

// The ship and what swings away from it are separate, but until the end they stand as solid as the rest.
describe('chapter 8: what you see is what you touch', () => compare({ chapter: 8, build: (m, p) => { const set = finish(buildSite(m, p)); set.hatch.rotation.y = -0.93; for (const a of set.arms) { a.group.matrixAutoUpdate = false; a.group.matrix.copy(a.at) } return new THREE.Group().add(set.group, set.ship, ...set.arms.map((a) => a.group)) }, from: GATE7 + 0.8, to: END - 0.4, start: { s: GATE7 + 2, y: LEVEL8 }, loose: [SHIP.s + 0.1], // the back of the cabin, which stands on its floor
 
  falling: (c) => c.s > EDGE - 0.7 && c.s < WALK.from + 0.7 && c.y < LEVEL8 - 0.6 }))
