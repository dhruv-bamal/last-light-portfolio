import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { buildCore } from '../src/world/chapter3/build'
import { BASE, DOCK } from '../src/world/chapter3/layout'
import { compare } from './scenery'

describe('chapter 3: what you see is what you touch', () => compare({ chapter: 3, build: (m, p) => finish(buildCore(m, p)), from: 241, to: DOCK.to, start: { s: 243, y: BASE } }))
