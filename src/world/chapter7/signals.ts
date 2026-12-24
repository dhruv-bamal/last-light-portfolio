import { entities } from '../../content/portfolio'
import type { ContentLink, Entry } from '../../content/types'
import { fit, gap, pick } from '../words'

/** What the station still receives comes from the shared content. Its four desks belong to these four; anything else that is sent gets a board of its own (see places.ts). */
const profileOf = (id: string, name: string) => {
  const entity = entities.find((k) => k.id === id) ?? null, link: ContentLink | null = entity?.links[0] ?? null
  if (!link) gap(`The desk for ${name} (chapter 7)`, `the profile "${id}" and its link`)
  return { entity, link, name: entity?.title.replace(/ Profile$/, '') ?? '', says: entity?.bullets ?? [] }
}
const where = 'The desk for open source (chapter 7)', open = entities.find((k) => k.id === 'open-source') ?? null, entry: Entry | null = open?.entries?.[0] ?? null
if (!entry) gap(where, 'an entry under "open-source"')
const words = (what: string, pattern: RegExp) => entry ? pick(where, what, [entry.subtitle ?? '', ...entry.bullets], pattern)[0] ?? '' : ''
const [kind = '', merged = ''] = entry?.subtitle?.split(' | ') ?? []

export const contribution = {
  entity: open, entry, others: open?.entries?.slice(1) ?? [], kind, merged,
  /** The way it went, in the words of the content: talked over, merged, listed. */
  way: fit([words('"through GitHub Discussions"', /through (GitHub Discussions)/), words('"through merged PR #…"', /through (merged PR #\d+)/), words('"official ….md"', /official (\S+\.md)/)].filter(Boolean), 3),
}
/** Public code that the content links to, besides the contribution itself. */
const repositories: ContentLink[] = entities.filter((e) => e.kind === 'project').flatMap((e) => e.links.filter((l) => l.href.startsWith('https://github.com/')).map((l) => ({ label: e.title, href: l.href })))
export const github = { ...profileOf('github', 'GitHub'), repositories }
export const linkedin = profileOf('linkedin', 'LinkedIn')
const solved = profileOf('leetcode', 'LeetCode'), [many = '', problems = '', rating = '', contest = ''] = solved.entity ? pick('The desk for LeetCode (chapter 7)', '"Solved …+ coding problems; achieved a … contest rating."', solved.says, /^Solved ([\d,]+\+?) (coding problems); achieved an? ([\d,]+) (contest rating)\.$/) : []
export const leetcode = { ...solved, figures: [[many, problems], [rating, contest]] as const }
