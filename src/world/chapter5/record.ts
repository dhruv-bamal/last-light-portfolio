import { entities, relations } from '../../content/portfolio'
import { gap, pick } from '../words'

/** What the archive says comes from the shared content. It was built around the job simulation; every other experience gets a board of its own (see places.ts). */
const where = 'Archive (chapter 5)', entity = entities.find((e) => e.id === 'deloitte-simulation') ?? null, subtitle = entity?.subtitle ?? '', bullets = entity?.bullets ?? []
if (!entity) gap(where, 'the job simulation')
/** Finds the one bullet with this wording, and returns it with the part that is shown under its installation. */
const about = (i: number, what: string, pattern: RegExp) => { const name = entity ? pick(where, what, bullets, pattern)[0] ?? '' : ''; return { says: bullets.find((b) => name && b.includes(name)) ?? bullets[i] ?? '', name } }
const [platform = '', form = '', not = ''] = entity ? pick(where, '"Platform; … (not employment)" in its subtitle', [subtitle], /^(\w+); (.+) \((not employment)\)$/) : []
const [sheets] = entity ? pick(where, '"Used Google Sheets …"', bullets, /^Used (Google Sheets) /) : []
const tools = [...relations.filter((r) => entity && r.source === entity.id && r.type === 'uses').flatMap((r) => entities.find((e) => e.id === r.target)?.label ?? []), ...(sheets ? [sheets] : [])]

export const simulation = {
  entity, title: entity?.title ?? '', platform, form, not, date: entity?.date ?? '', tools, bullets,
  /** Said wherever the archive is named: this was a simulation. */
  kind: /simulation/i.test(entity?.title ?? '') ? 'Virtual job simulation' : '',
  /** From left to right: the turning file, the dashboard, the sorted table. */
  records: [about(0, '"… data analytics and forensic technology tasks"', /(data analytics and forensic technology) tasks/), about(1, '"… investigate machine telemetry and operational trends"', /investigate (machine telemetry and operational trends)/), about(2, '"… classify compensation equality scores"', /classify (compensation equality scores)/)] as const,
}
