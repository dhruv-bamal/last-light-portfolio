import { describe } from 'vitest'
import { finish } from '../src/core/steps'
import { buildCampus } from '../src/world/chapter2/build'
import { END, PORCH } from '../src/world/chapter2/layout'
import { compare } from './scenery'

describe('chapter 2: what you see is what you touch', () => compare({ chapter: 2, build: (m, p) => finish(buildCampus(m, p)), from: 101, to: END, start: { s: 102, y: PORCH } }))
