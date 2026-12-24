import type { Entity, Entry } from '../content/types'

/** A simulation says so above everything else, so that it can never be taken for one of the jobs around it. */
export const virtual = (item: Pick<Entry | Entity, 'title' | 'subtitle'>) => /simulation/i.test(item.title) && /not employment/i.test(item.subtitle ?? '')
/** "Experience" needs at least one real job; until then the heading says what is really there. */
export const workTitle = (items: readonly Pick<Entity, 'title' | 'subtitle'>[]) => (items.every(virtual) ? 'Job simulation' : 'Experience')
export const VIRTUAL = 'A virtual job simulation, not employment.'
