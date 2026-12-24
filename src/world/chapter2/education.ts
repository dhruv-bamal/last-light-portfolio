import { entities } from '../../content/portfolio'
import type { Entity } from '../../content/types'
import { gap } from '../words'

/** Everything the campus shows comes from the education entries; nothing is written twice. The first one is on the board, further ones follow under it. */
const [first, ...rest] = entities.filter((e) => e.kind === 'education')
if (!first) gap('Notice board (chapter 2)', 'an education entry')
export const degree: Entity = first ?? { id: 'none', kind: 'education', label: '', title: '', bullets: [], links: [] }
export const others: readonly Entity[] = rest

const shown = new Set<string>()
const part = (name: string, where: string) => { const line = degree.bullets.find((b) => b.startsWith(`${name}:`)); if (!line) return gap(where, `the line "${name}: …" of ${degree.title || 'the education entry'}`); shown.add(line); return line.slice(name.length + 1).trim() }
export const grade = part('CGPA', 'Notice board (chapter 2)')
const subjects = part('Relevant Coursework', 'Lecture hall (chapter 2)').replace(/\.$/, '').split(', ').filter(Boolean)
/** One slide for each subject; without any, the lecture only has its first slide. */
export const coursework = subjects.length ? subjects : [degree.subtitle || degree.title]
export const service = part('Volunteering', 'Volunteer card (chapter 2)')
/** Lines that have no place of their own on the campus; the board lists them. */
export const further = degree.bullets.filter((b) => !shown.has(b))
