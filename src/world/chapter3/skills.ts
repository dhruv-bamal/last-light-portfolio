import { descriptions } from '../../content/descriptions'
import { entities } from '../../content/portfolio'
import type { Reading } from '../../state/store'
import { gap } from '../words'

/**
 * Which machine stands for which group. Names, groups and sentences come from the shared content; nothing is written twice.
 * A group that was renamed gets the machine that has lost its own. Groups beyond these eight get a board (see places.ts).
 */
const machines = {
  languages: 'Programming Languages', analytics: 'Python and Analytics', backend: 'Backend Engineering', databases: 'Databases and Data Services',
  exposure: 'Additional Exposure', frontend: 'Frontend Development', practices: 'Working Practices', tools: 'Tools and Deployment',
} as const satisfies Partial<Record<Reading, string>>
export type Machine = keyof typeof machines

export interface SkillGroup { title: string; skills: { name: string; says: string }[] }
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
/** Names that begin with a small letter wherever they stand. */
const small = new Set(['bcrypt'])
const all = new Map<string, SkillGroup>()
for (const e of entities) if (e.kind === 'skill') {
  const title = e.group ?? 'More Skills', group = all.get(title) ?? { title, skills: [] }
  // A name that begins its own line gets a capital, except where lower case is how it is spelled.
  group.skills.push({ name: small.has(e.id) ? e.title : capital(e.title), says: descriptions[e.id] ?? '' }); all.set(title, group)
}
const known = new Set<string>(Object.values(machines)), free = [...all.values()].filter((g) => !known.has(g.title))
export const groups = Object.fromEntries((Object.entries(machines) as [Machine, string][]).map(([k, name]) => {
  const group = all.get(name) ?? free.shift()
  if (!group) gap(`The machine for "${name}" (chapter 3)`, 'a group of skills')
  return [k, group ?? { title: '', skills: [] }]
})) as Record<Machine, SkillGroup>
/** Groups that are left once every machine has one. */
export const further: readonly SkillGroup[] = free
export const namesOf = (m: Machine) => groups[m].skills.map((k) => k.name)
export const isMachine = (id: string): id is Machine => id in machines
/** One line that says it all, for screen readers and for screens too narrow to read the machines themselves. */
export const spoken = (m: Machine) => groups[m].skills.length ? `${groups[m].title}: ${namesOf(m).join(', ')}` : ''
