import { caseStudyById } from '../../content/caseStudies'
import { entities } from '../../content/portfolio'
import type { CaseStudy, Entity } from '../../content/types'
import { fit, gap, pick } from '../words'

/**
 * What the two installations say comes from the shared content, so a sentence that changes there changes here. Each was built around one
 * project. Without it the machine still runs, but its signs are blank. Every other project gets a board of its own (see places.ts).
 */
const read = (id: string, where: string) => {
  const entity = entities.find((e) => e.id === id) ?? null, study = caseStudyById.get(id) ?? null
  if (!entity) gap(where, `the project "${id}"`)
  return { entity, study, title: entity?.title ?? '', stack: stackOf(entity) }
}
export const stackOf = (e: Entity | null) => e?.subtitle?.split(' | ') ?? []
const section = (study: CaseStudy | null, title: string) => study?.sections.find((k) => k.title === title)
const texts = (e: Entity | null, c: CaseStudy | null) => [...(e?.bullets ?? []), ...(c?.sections ?? []).flatMap((s) => [...(s.text ? [s.text] : []), ...(s.items ?? []).flatMap((i) => [i.lead, i.text, `${i.lead} ${i.text}`])])]
const number = (t: string | undefined) => Number(t?.replace(/[,KM%]/g, '') ?? NaN)

export const shortener = (() => {
  const where = 'Address exchange (chapter 4)', it = read('url-shortener', where), { entity, study } = it, all = entity ? texts(entity, study) : [], flow = section(study, 'How a request travels')?.flow
  if (entity && !flow) gap(where, 'the steps "How a request travels" of its case study')
  return { ...it, says: section(study, 'Problem')?.text ?? entity?.bullets[0] ?? '', steps: fit(flow ?? [], 6), check: entity ? pick(where, 'a check written as “WHERE …”', all, /“(WHERE [^”]+)”/)[0] ?? '' : '' }
})()

export const market = (() => {
  const where = 'Grain market (chapter 4)', it = read('blinkit-sales-analysis', where), { entity, study } = it, all = entity ? texts(entity, study) : []
  const get = (what: string, pattern: RegExp) => entity ? pick(where, what, all, pattern) : []
  const [records] = get('"… grocery sales records"', /([\d,]+) grocery sales records/), [weights = ''] = get('"… missing weights"', /^([\d,]+ missing weights)$/), [low = '', regular = ''] = get('"became two: … and …."', /became two: ([\w ]+) and (\w+)\./)
  const [outlet = '', , share = ''] = get('"Supermarket … made …K, or …% of total sales"', /^(Supermarket \w+) made ([\d.]+K), or ([\d.]+%) of total sales/), [tier = '', tierSales = ''] = get('"Tier … locations made …K"', /^(Tier \d) locations made ([\d.]+K)/)
  const [first = '', firstSales = '', second = '', secondSales = ''] = get('"… led the categories with …K, just ahead of … with …K"', /^(.+) led the categories with ([\d.]+K), just ahead of (.+) with ([\d.]+K)/), [total = ''] = get('"about …M in sales"', /about ([\d.]+M) in sales/)
  /** A share of all grains. Where the content gives no figure the machine still needs a heap to move, and its sign stays blank. */
  const part = (value: number, otherwise: number) => value > 0 && value < 1 ? value : otherwise, of = (sales: string, otherwise: number) => part(number(sales) / (number(total) * 1000), otherwise)
  /** One finding as a sentence of its own. */
  const finding = (lead: string) => { const i = lead ? section(study, 'Findings')?.items?.find((k) => k.lead === lead) : undefined; return i ? `${i.lead} ${i.text}` : '' }
  const n = number(records)
  return {
    ...it,
    // In the order the grains sort themselves: by outlet, by location, by product.
    says: [finding(outlet), finding(`${tier} locations`), finding(first)] as const,
    stages: section(study, 'Pipeline')?.flow ?? [], weights, fat: [low, regular] as const, total,
    /** One grain for each record, within what the machine can move. */
    records: n > 0 ? Math.round(Math.min(20000, Math.max(2000, n))) : 6000,
    outlet: { name: outlet, says: share, part: part(number(share) / 100, 0.5) }, tier: { name: tier, says: tierSales, part: of(tierSales, 0.4) },
    scale: [{ name: first, says: firstSales, part: of(firstSales, 0.15) }, { name: second, says: secondSales, part: of(secondSales, 0.14) }] as const,
  }
})()
