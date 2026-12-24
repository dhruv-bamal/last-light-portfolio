import { entities } from '../../content/portfolio'
import type { Entry } from '../../content/types'
import { fit, gap, pick } from '../words'

/** What the arena remembers comes from the shared content: the first entry under Hackathons. Further entries join the panel by themselves. */
const where = 'Arena (chapter 6)', entity = entities.find((e) => e.id === 'hackathons') ?? null, entry: Entry | null = entity?.entries?.[0] ?? null
if (!entry) gap(where, 'an entry under "hackathons"')
const [place = '', event = ''] = entry?.title.split(' – ') ?? []
/** Finds the words that light up in the arena inside the sentences themselves. */
const words = (what: string, pattern: RegExp) => entry ? pick(where, what, entry.bullets, pattern) : []
const [won = '', team = '', first = '', second = ''] = words('"Won first place as part of a … team after progressing through a … to the …"', /^Won (first place) as part of a (two-member team) after progressing through a (virtual qualifier) to the (on-site finals)/)
const shown = words('"Demonstrated …, …, … and … under …"', /^Demonstrated (.+?), (.+?), (.+?) and (.+?) under /)

export const prize = {
  entity, entry, others: entity?.entries?.slice(1) ?? [], place, event, venue: entry?.subtitle ?? '', won, team, steps: [first, second, won] as const,
  /** Runs around the hall. Without those words, its own name does. */
  shown: shown.length ? shown : fit([place, event].filter(Boolean), 2).filter(Boolean),
}
