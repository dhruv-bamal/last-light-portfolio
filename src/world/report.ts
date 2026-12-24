import { caseStudies } from '../content/caseStudies'
import { descriptions } from '../content/descriptions'
import { entities, profile } from '../content/portfolio'
import { map } from './places'
import { gaps } from './words'

/** Names of the larger things, to notice later that one of them has gone. */
export const names = () => entities.filter((e) => !['identity', 'skill'].includes(e.kind)).flatMap((e) => [e.label, e.title, ...(e.entries ?? []).map((x) => x.title.split(' – ')[0]!)])

/** What `npm run content` says after an update. Nothing in it stops the site; each line is something to look at. */
export function report(before: readonly string[] = []) {
  const now = new Set(names()), ids = new Set(entities.map((e) => e.id)), text = JSON.stringify([descriptions, caseStudies, profile, entities]), list = (title: string, lines: string[]) => lines.length ? ['', title, ...lines.map((l) => `  ${l}`)] : []
  return [
    ...list('Where it is in the 3D world:', map().map(([what, where]) => `${where.padEnd(34)} ${what}`)),
    ...list('Signs that stay blank, because these words are not in the content:', gaps.map((g) => `${g.where}: ${g.what}`)),
    ...list('Without a sentence in descriptions.ts:', entities.filter((e) => ['skill', 'project', 'experience', 'achievement', 'opensource', 'education'].includes(e.kind) && !e.offGraph && !descriptions[e.id] && !(e.kind === 'experience' && e.bullets.length)).map((e) => e.id)),
    ...list('Texts that belong to nothing any more:', [...Object.keys(descriptions).filter((id) => !ids.has(id)).map((id) => `descriptions.ts: ${id}`), ...caseStudies.filter((c) => !ids.has(c.id)).map((c) => `caseStudies.ts: ${c.id}`)]),
    ...list('Gone, but still mentioned in some sentence:', [...new Set(before)].filter((n) => n && !now.has(n) && text.includes(n))),
    '',
  ].join('\n')
}
