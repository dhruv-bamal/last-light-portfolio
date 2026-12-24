import { caseStudyById } from '../content/caseStudies'
import { descriptions } from '../content/descriptions'
import { entities } from '../content/portfolio'
import type { CaseStudy, ContentLink, Entity, EntityKind, Entry } from '../content/types'
import type { PostId, Reading } from '../state/store'
import { degree, service } from './chapter2/education'
import { further, groups, isMachine } from './chapter3/skills'
import { market, shortener, stackOf } from './chapter4/projects'
import { simulation } from './chapter5/record'
import { prize } from './chapter6/prize'
import { contribution, github, leetcode, linkedin } from './chapter7/signals'

/**
 * Where new content goes. Some things have a machine that was built for them. Everything else gets a board: it stands in the chapter
 * its kind belongs to, on one of these spots beside the lane, and is only there if there is something to write on it.
 * More things than spots share the last one, so there is no limit.
 */
export type Where = 3 | 4 | 5 | 7
/** Along the path, and the height of the floor there, with ground as far as 3.4 m behind the lane. `tests/updates.test.ts` checks that the robot can reach each of them. */
export const spots: Record<Where, readonly (readonly [s: number, y: number])[]> = {
  3: [[302.5, -3.4]], 4: [[525.5, 20], [530.6, 20], [450.2, 20], [543, 20]], 5: [[628.4, 25], [633, 25], [571.8, 25]], 7: [[753.4, 25], [757.6, 25]],
}
const home: Record<EntityKind, Where | null> = { project: 4, experience: 5, achievement: 7, opensource: 7, profile: 7, identity: null, skill: null, education: null }
const called: Record<EntityKind | 'group', string> = { project: 'Projects', experience: 'Experience', achievement: 'Achievements', opensource: 'Open source', profile: 'Profiles', identity: '', skill: 'Skills', education: 'Education', group: 'Skills' }

/** One thing, complete, as a board shows it. */
export interface Sheet { id: string; kind: EntityKind; title: string; meta: readonly string[]; date?: string; says?: string; bullets: readonly string[]; entries: readonly Entry[]; skills: readonly { name: string; says: string }[]; study?: CaseStudy; links: readonly ContentLink[] }
export interface Post { id: PostId; where: Where; s: number; y: number; title: string; sheets: readonly Sheet[] }

const sheet = (e: Entity): Sheet => ({ id: e.id, kind: e.kind, title: e.title, meta: stackOf(e), date: e.date, says: descriptions[e.id], bullets: e.bullets, entries: e.entries ?? [], skills: [], study: caseStudyById.get(e.id), links: e.links })
const own = new Set([shortener, market, simulation, prize, contribution, github, linkedin, leetcode].map((m) => m.entity?.id))
const waiting = { 3: further.map((g): Sheet => ({ id: g.title, kind: 'skill', title: g.title, meta: [], bullets: [], entries: [], skills: g.skills, links: [] })), 4: [], 5: [], 7: [] } as Record<Where, Sheet[]>
for (const e of entities) { const where = home[e.kind]; if (where && !own.has(e.id)) waiting[where].push(sheet(e)) }

export const posts: readonly Post[] = ([3, 4, 5, 7] as const).flatMap((where) => spots[where].slice(0, waiting[where].length).map(([s, y], i, all): Post => {
  const sheets = i === all.length - 1 ? waiting[where].slice(i) : [waiting[where][i]!], [first] = sheets
  return { id: `post-${where}-${i}`, where, s, y, sheets, title: sheets.length > 1 ? [...new Set(sheets.map((k) => called[k.kind]))].join(', ') : first!.title }
}))

/** Whether there is anything to read once a machine has light. Without that it still does everything else it does. */
export function told(id: Reading): boolean {
  if (isMachine(id)) return groups[id].skills.length > 0
  const what = { degree: degree.title, service, shortener: shortener.entity, market: market.entity, simulation: simulation.entity, award: prize.entry, github: github.link, linkedin: linkedin.link, leetcode: leetcode.link, opensource: contribution.entry }
  return id in what ? !!what[id as keyof typeof what] : true
}
/** Where a visitor finds each thing in the 3D world; printed by `npm run content`. */
export function map(): [what: string, where: string][] {
  const at: [string, string][] = entities.filter((e) => e.kind === 'education').map((e) => [e.title, 'chapter 2, notice board'])
  for (const [id, g] of Object.entries(groups)) if (g.skills.length) at.push([`${g.title} (${g.skills.length} skills)`, `chapter 3, machine "${id}"`])
  const machine: [Entity | null, string][] = [[shortener.entity, 'chapter 4, address exchange'], [market.entity, 'chapter 4, grain market'], [simulation.entity, 'chapter 5, archive'], [prize.entity, 'chapter 6, arena'], [github.entity, 'chapter 7, desk'], [linkedin.entity, 'chapter 7, desk'], [leetcode.entity, 'chapter 7, desk'], [contribution.entity, 'chapter 7, desk']]
  for (const [e, where] of machine) if (e) at.push([e.title, where])
  for (const p of posts) for (const k of p.sheets) at.push([k.title, `chapter ${p.where}, a new board${p.sheets.length > 1 ? ' (shared)' : ''}`])
  return at
}
