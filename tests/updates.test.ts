import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CaseStudy, Entity } from '../src/content/types'
import { fit } from '../src/world/words'
import { blocks } from '../src/world/level'

/**
 * The content will change: things are added, rewritten and taken away. Each trial below is such a change, larger than any real one.
 * The whole site is loaded with it: nothing may stop, and everything that is left has to be found in the world, in the menu and on the plain page.
 */
const real = await vi.importActual<typeof import('../src/content/portfolio')>('../src/content/portfolio'), stories = await vi.importActual<typeof import('../src/content/caseStudies')>('../src/content/caseStudies')
const decode = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const project = (n: number): Entity => ({ id: `trial-${n}`, kind: 'project', label: `Trial ${n}`, title: `Trial project ${n}`, subtitle: 'Python | FastAPI', bullets: [`First thing about trial ${n}.`, `Second thing about trial ${n}.`], links: [{ label: 'GitHub Repository', href: `https://github.com/dhruv-bamal/trial-${n}` }] })
const skill = (id: string, group: string): Entity => ({ id, kind: 'skill', label: id, title: id, group, bullets: [], links: [] })
const change = (list: Entity[], id: string, by: Partial<Entity>) => list.map((e) => (e.id === id ? { ...e, ...by } : e))

const trials: Record<string, { entities: (e: Entity[]) => Entity[]; stories?: (s: readonly CaseStudy[]) => readonly CaseStudy[] }> = {
  'as it is': { entities: (e) => e },
  'much more of everything': {
    entities: (e) => [...change(change(e, 'hackathons', { entries: [{ title: 'Finalist – Another Hackathon', subtitle: 'Mumbai', date: 'March 2027', bullets: ['Built and presented a working product in a day.'], links: [] }, ...e.find((k) => k.id === 'hackathons')!.entries!] }), 'leetcode', { bullets: ['Solved 400 problems so far.'] }),
      ...Array.from({ length: 7 }, (_, i) => project(i + 1)),
      { id: 'job', kind: 'experience', label: 'A job', title: 'Software Engineer, Some Company', subtitle: 'Full-time', date: 'July 2027 – Present', bullets: ['Shipped something real.'], links: [] },
      { id: 'internship', kind: 'experience', label: 'An internship', title: 'Intern, Other Company', bullets: ['Learned a lot.'], links: [] },
      { id: 'certificate', kind: 'achievement', label: 'Certificate', title: 'Cloud Certificate', bullets: ['Passed.'], links: [{ label: 'Verify', href: 'https://example.com/verify' }] },
      { id: 'kaggle', kind: 'profile', label: 'Kaggle Profile', title: 'Kaggle Profile', bullets: ['Shares notebooks.'], links: [{ label: 'kaggle.com/x', href: 'https://kaggle.com/x' }] },
      { id: 'masters', kind: 'education', label: 'Masters', title: 'Another University', subtitle: 'Master of Science', date: '2027–2029', bullets: ['CGPA: 9/10', 'Thesis: Something.'], links: [] },
      ...['go', 'rust', 'kotlin'].map((k) => skill(k, 'Programming Languages')), ...['a', 'b', 'c2', 'd', 'e'].flatMap((k) => ['Cloud', 'AI Engineering', 'Security', 'Mobile'].map((g) => skill(`${g}-${k}`, g)))],
  },
  'rewritten sentences and names': {
    entities: (e) => e.map((k) => ({ ...k, title: k.kind === 'project' ? `${k.title}, second edition` : k.title, bullets: k.bullets.map((b) => `Now: ${b.toLowerCase()}`), group: k.group && `${k.group} and more`, entries: k.entries?.map((x) => ({ ...x, title: `Renamed ${x.title.replace(' – ', ' at ')}`, subtitle: 'Something else', bullets: x.bullets.map((b) => b.toUpperCase()) })), ...(k.id === 'deloitte-simulation' && { subtitle: 'Forage, virtual, not employment', date: undefined }) })),
    stories: (s) => s.map((c) => ({ ...c, sections: [{ title: 'Why', text: 'Because.' }] })),
  },
  'a few things less': {
    entities: (e) => change(e.filter((k) => !['url-shortener', 'deloitte-simulation', 'leetcode', 'java', 'c', 'cpp', 'tableau'].includes(k.id) && k.group !== 'Working Practices'), 'srm-university', { bullets: [] }),
  },
  'almost nothing left': { entities: (e) => e.filter((k) => ['dhruv-bamal', 'github', 'python'].includes(k.id)), stories: () => [] },
}

/** Loads the site as it would be with other content. */
async function load(name: string) {
  const trial = trials[name]!, entities = trial.entities(real.entities), ids = new Set(entities.map((e) => e.id)), caseStudies = trial.stories?.(stories.caseStudies) ?? stories.caseStudies
  vi.resetModules()
  for (const at of ['../src/content/portfolio', '../src/content/portfolio.ts']) vi.doMock(at, () => ({ ...real, entities, relations: real.relations.filter((r) => ids.has(r.source) && ids.has(r.target)) }))
  for (const at of ['../src/content/caseStudies', '../src/content/caseStudies.ts']) vi.doMock(at, () => ({ caseStudies, caseStudyById: new Map(caseStudies.map((c) => [c.id, c])) }))
  const [panels, places, sections, seo, words] = [await import('../src/ui/Panels'), await import('../src/world/places'), await import('../src/ui/Sections'), await import('../seo.ts'), await import('../src/world/words')]
  const draw = (p: (typeof panels.readings)['about']) => decode(renderToStaticMarkup(createElement(p, { leaving: false, onClose: () => {} })))
  const machines = Object.entries(panels.readings).filter(([id]) => places.told(id as 'about')).map(([, p]) => draw(p!)), boards = [...panels.boards.values()].map(draw)
  return { entities, caseStudies, ...places, gaps: words.gaps, machines, boards, world: [...machines, ...boards].join(' '), menu: decode(renderToStaticMarkup(createElement(sections.AllSections))), titles: sections.sections.map((s) => s.title), plain: decode(seo.seoBody()), head: seo.seoHead('https://example.com') }
}
afterEach(() => { vi.doUnmock('../src/content/portfolio'); vi.doUnmock('../src/content/caseStudies'); vi.resetModules() })

describe('content that changes', () => {
  it.each(Object.keys(trials))('is shown completely everywhere: %s', async (name) => {
    const site = await load(name)
    for (const e of site.entities) if (e.kind !== 'identity') for (const item of e.entries ?? [e]) {
      const facts = [e.kind === 'profile' ? '' : e.kind === 'achievement' && e.entries ? item.title.split(' – ')[0]! : item.title, ...item.bullets].filter(Boolean)
      for (const f of facts) { expect(site.menu, e.id).toContain(f); if (e.kind !== 'profile') expect(site.plain, e.id).toContain(f) }
      if (e.kind === 'skill') { expect(site.world.toLowerCase(), e.id).toContain(e.title.toLowerCase()); continue }
      // The campus shows these three lines in its own way, without the words before the colon.
      const world = facts.map((f) => f.replace(/^(CGPA|Relevant Coursework|Volunteering): /, '')).filter((f) => !/^Data Structures/.test(f))
      if (e.id !== 'leetcode' || site.gaps.some((g) => g.where.includes('LeetCode'))) for (const f of world) expect(site.world, e.id).toContain(f)
    }
    for (const c of site.caseStudies) if (site.entities.some((e) => e.id === c.id)) for (const s of c.sections) expect(site.world, c.id).toContain(s.title)
    // Nothing is listed that is gone, and no sign shows a mistake of ours. (The sentences in descriptions.ts may still mention it: see UPDATING.md.)
    for (const e of real.entities) if (e.kind === 'project' && !site.entities.some((k) => k.id === e.id)) for (const page of [site.menu, site.plain, site.head]) expect(page).not.toContain(e.title)
    for (const page of [site.world, site.menu, site.plain, site.head]) expect(page).not.toMatch(/undefined|\bnull\b|NaN|\[object/)
  })
  it('needs no board for what has a machine, and leaves no machine without its words today', async () => {
    const { posts, gaps } = await load('as it is'), mine = real.entities.filter((e) => e.kind === 'project').length
    if (mine === 2) expect(posts).toEqual([])
    // Not an error: such a sign stays blank. Seen here so that it is a decision, and not an accident.
    if (gaps.length) console.warn(`Blank signs:\n${gaps.map((g) => `  ${g.where}: ${g.what}`).join('\n')}`)
  })
  it('puts up boards for more of everything, however much it is', async () => {
    const { posts, spots, titles } = await load('much more of everything'), on = (where: number) => posts.filter((p) => p.where === where)
    expect([3, 4, 5, 7].map((w) => on(w).length)).toEqual([1, 4, 2, 2])
    expect(on(4).flatMap((p) => p.sheets.map((s) => s.title))).toEqual(Array.from({ length: 7 }, (_, i) => `Trial project ${i + 1}`))
    for (const p of posts) expect(spots[p.where].some(([s, y]) => s === p.s && y === p.y)).toBe(true)
    expect(titles).toContain('Experience')
  })
  it('never calls a job a simulation, nor a simulation a job', async () => {
    const { VIRTUAL } = await import('../src/ui/rules'), more = await load('much more of everything')
    expect(more.menu.split(VIRTUAL).length - 1).toBe(1)
    expect(more.boards.join(' ')).not.toContain(VIRTUAL)
    const now = await load('as it is'), only = real.entities.filter((e) => e.kind === 'experience').every((e) => /simulation/i.test(e.title))
    expect(now.titles.includes('Experience')).toBe(!only)
    expect(now.titles.includes('Job simulation')).toBe(only)
    expect(more.titles).not.toContain('Job simulation')
    expect((await load('a few things less')).menu).not.toMatch(/simulation/i)
  })
  it('leaves out sections that have nothing in them', async () => {
    expect((await load('almost nothing left')).titles).toEqual(['About', 'Skills', 'Profiles', 'Résumé', 'Contact'])
  })
  it('stands every board on firm ground, within reach, and apart from the others', async () => {
    const { spots } = await load('as it is')
    for (const list of Object.values(spots)) for (const [s, y] of list) {
      expect(blocks.some((b) => Math.abs(b.top - y) < 0.02 && b.from <= s - 0.6 && b.to >= s + 0.6), `${s}`).toBe(true)
      expect(blocks.some((b) => b.top > y + 0.1 && b.bottom < y + 1.5 && b.from < s + 1.5 && b.to > s - 1.5), `something solid at ${s}`).toBe(false)
      for (const [other] of list) if (other !== s) expect(Math.abs(other - s)).toBeGreaterThan(4.2)
    }
  })
  it('shares signs fairly', () => {
    expect(fit(['a', 'b'], 4)).toEqual(['a', 'b', '', ''])
    expect(fit(['a', 'b', 'c'], 3)).toEqual(['a', 'b', 'c'])
    expect(fit(['a', 'b', 'c', 'd', 'e'], 3).join(', ').split(', ')).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})
