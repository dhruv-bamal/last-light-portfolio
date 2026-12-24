import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { buildSet } from '../src/world/chapter1/build'
import { START } from '../src/world/level'
import { compare } from './scenery'

describe('chapter 1: what you see is what you touch', () => compare({ chapter: 1, build: (m, p) => finish(buildSet(m, p)), from: -7, to: 104, start: START, loose: [-0.4] }))
