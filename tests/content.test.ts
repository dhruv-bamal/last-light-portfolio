import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { seoBody, seoHead } from '../seo.ts'
import { entities, linksOf, profile } from '../src/content/portfolio'
import { caseStudyById } from '../src/content/caseStudies'
import { boards, readings } from '../src/ui/Panels'
import { VIRTUAL, virtual, workTitle } from '../src/ui/rules'
import { AllSections, sections } from '../src/ui/Sections'
import { Departed } from '../src/ui/Contact'
import { further, groups, spoken } from '../src/world/chapter3/skills'
import { market, shortener } from '../src/world/chapter4/projects'
import { simulation } from '../src/world/chapter5/record'
import { prize } from '../src/world/chapter6/prize'
import { contribution, github, leetcode, linkedin } from '../src/world/chapter7/signals'
import { posts, told } from '../src/world/places'
import { descriptions } from '../src/content/descriptions'
import { resumeUrl } from '../src/config'

const ending = renderToStaticMarkup(createElement(Departed, { leaving: false, onBack: () => {} }))
const decode = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const menuHtml = renderToStaticMarkup(createElement(AllSections)), menu = decode(menuHtml), plain = decode(seoBody())

/** The rules below hold for any content. They compare what is shown with what stands in src/content; no fact is repeated here. */
describe('what visitors can read', () => {
  it('has every section that has something in it, in the order a recruiter asks', () => {
    const filled = sections.map((s) => s.title), order = ['About', 'Projects', 'Skills', workTitle(entities.filter((e) => e.kind === 'experience')), 'Achievements', 'Open source', 'Education', 'Profiles', 'Résumé', 'Contact']
    expect(filled).toEqual(order.filter((k) => filled.includes(k)))
    for (const k of ['About', 'Résumé', 'Contact']) expect(filled).toContain(k)
  })
  it('shows every fact of the shared content, both in the menu and without JavaScript', () => {
    for (const e of entities) for (const item of e.entries ?? [e]) {
      if (e.kind === 'identity') continue
      if (e.kind !== 'profile') for (const page of [menu, plain]) expect(page).toContain(item.title)
      for (const b of item.bullets) { expect(menu).toContain(b); if (e.kind !== 'profile') expect(plain).toContain(b) }
    }
    for (const l of [profile.email, ...entities.flatMap(linksOf)]) expect(menuHtml).toContain(`href="${l.href.replace(/&/g, '&amp;')}"`)
  })
  it('calls a simulation a simulation, and the target roles a target', () => {
    for (const e of entities.filter((k) => /simulation|forage/i.test(`${k.title} ${k.subtitle}`))) { expect(virtual(e), e.id).toBe(true); for (const page of [menu, plain]) expect(page).toContain(VIRTUAL) }
    expect(profile.target).toMatch(/^Targeting /)
    for (const page of [menu, plain]) expect(page).toContain(profile.target)
  })
  it('names the hackathon award and the teamwork', () => {
    const won = entities.flatMap((e) => (e.entries ?? [e])).filter((e) => /Prompt Rachna/.test(e.title))
    for (const e of won) { expect(e.bullets.map((b) => b.split(' ').slice(0, 3).join(' '))).toEqual(['Won first place', 'Demonstrated rapid prototyping,']); expect(e.links).toEqual([]) }
    expect(entities.filter((e) => e.kind === 'project').some((e) => /hackathon|prompt rachna|techstacy/i.test(JSON.stringify(e)))).toBe(false)
  })
  it('lets the machines of the Data Core show every skill of the résumé once, in its own words, and rate none', () => {
    const skills = entities.filter((e) => e.kind === 'skill'), shown = [...Object.values(groups), ...further].flatMap((g) => g.skills.map((k) => ({ ...k, group: g.title })))
    expect(shown.map((k) => `${k.group}: ${k.name.toLowerCase()}`).sort()).toEqual(skills.map((e) => `${e.group}: ${e.title.toLowerCase()}`).sort())
    for (const k of shown) { expect(k.says.length, k.name).toBeGreaterThan(10); expect(`${k.name} ${k.says}`).not.toMatch(/%|\b\d+\s*(\/|out of)\s*\d+|\byears?\b|\bexpert|\bproficien|\badvanced\b/i) }
    for (const m of Object.keys(groups) as (keyof typeof groups)[]) expect(spoken(m)).toContain(groups[m].title)
  })
  it('gives each completed project a place of its own, with everything known about it and nothing else', () => {
    const projects = entities.filter((e) => e.kind === 'project'), built = [['shortener', shortener], ['market', market]] as const
    expect([...built.flatMap(([, p]) => p.entity?.id ?? []), ...posts.flatMap((p) => p.sheets.filter((k) => k.kind === 'project').map((k) => k.id))].sort()).toEqual(projects.map((e) => e.id).sort())
    for (const [id, { entity }] of built) if (entity) {
      const html = renderToStaticMarkup(createElement(readings[id], { leaving: false, onClose: () => {} })), said = decode(html)
      const facts = [entity.title, ...(entity.subtitle?.split(' | ') ?? []), ...entity.bullets, ...(caseStudyById.get(entity.id)?.sections ?? []).flatMap((s) => [s.title, ...(s.text ? [s.text] : []), ...(s.flow ?? []), ...(s.items ?? []).flatMap((i) => [i.lead, i.text])])]
      for (const f of facts) expect(said, id).toContain(f)
      // Whatever remains once all of that is taken away are headings and buttons.
      let rest = said; for (const f of [...facts, ...entity.links.map((l) => l.label)].sort((a, b) => b.length - a.length)) rest = rest.split(f).join(' ')
      expect(rest.replace(/\s+/g, ' ').trim(), id).toBe('What was built Drive on Esc')
      expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(entity.links.map((l) => l.href))
    }
  })
  it('restores the record of the simulation as it is: virtual, no employment, no invented result', () => {
    const { entity, records, kind, not, platform, form, date, tools } = simulation
    if (!entity) return
    const html = renderToStaticMarkup(createElement(readings.simulation, { leaving: false, onClose: () => {} })), said = decode(html)
    expect(said.trim()).toMatch(/^Virtual job simulation\s*, not employment/) // before anything else, even before its name
    const facts = [entity.title, kind, not, platform, form, date, ...tools, ...entity.bullets].filter(Boolean), source = JSON.stringify(entities)
    for (const f of facts) { expect(said).toContain(f); if (f !== kind) expect(source).toContain(f) }
    let rest = said; for (const f of [...facts].sort((a, b) => b.length - a.length)) rest = rest.split(f).join(' ')
    for (const word of rest.replace(/[\s,]+/g, ' ').trim().split(' ')) expect(['Platform', 'Date', 'Tools', 'Drive', 'on', 'Esc']).toContain(word)
    expect(html).not.toContain('href=')
    // The signs in the room: words from the same sentences, and not one figure.
    for (const r of records) { expect(r.says).toContain(r.name); expect(r.name).not.toMatch(/\d/) }
  })
  it('writes on the trophy what the résumé says, and nothing else', () => {
    const { entity, entry, others, place, event, venue, team, steps, shown } = prize
    if (!entity || !entry) return
    const said = decode(renderToStaticMarkup(createElement(readings.award, { leaving: false, onClose: () => {} })))
    const facts = [entity.title, place, event, venue, ...entry.bullets, ...steps, ...others.flatMap((o) => [o.title, o.subtitle ?? '', ...o.bullets, ...o.links.map((l) => l.label)])].filter(Boolean)
    for (const f of facts) expect(said).toContain(f)
    let rest = said; for (const f of [...facts].sort((a, b) => b.length - a.length)) rest = rest.split(f).join(' ')
    expect(rest.replace(/[\s,]+/g, ' ').trim()).toBe('Drive on Esc')
    // What lights up in the hall is taken from the same sentences. How many took part is only said in the sentence itself.
    const source = [entry.title, entry.subtitle, ...entry.bullets].join(' ')
    for (const w of [place, event, venue, team, ...steps, ...shown]) { expect(source).toContain(w); expect(w).not.toMatch(/participants|100/) }
  })
  it('receives at the station what the content says, and opens every line safely', () => {
    const panel = (id: 'github' | 'linkedin' | 'leetcode' | 'opensource') => { const html = renderToStaticMarkup(createElement(readings[id], { leaving: false, onClose: () => {} })); return { html, said: decode(html), links: [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>/g)] } }
    const rest = (said: string, facts: readonly (string | undefined)[]) => { const real = facts.filter((f): f is string => !!f); for (const f of real) expect(said).toContain(f); let left = said; for (const f of [...real].sort((a, b) => b.length - a.length)) left = left.split(f).join(' '); return left.split('(opens in a new tab)').join(' ').replace(/[\s,]+/g, ' ').trim() }
    const g = panel('github'), l = panel('linkedin'), c = panel('leetcode'), o = panel('opensource'), { entity, entry, others, kind, way } = contribution, spoken_ = leetcode.figures.flat().some(Boolean) ? leetcode.figures.flat() : leetcode.says
    if (told('github')) expect(rest(g.said, [github.name, descriptions['github-tool'], github.link!.label, ...github.repositories.map((r) => r.label)])).toBe(`Open my profile ${github.repositories.length ? 'Repositories shown on this journey ' : ''}Drive on Esc`)
    if (told('linkedin')) expect(rest(l.said, [linkedin.name, profile.name, ...profile.headline.split(' | '), linkedin.link!.label])).toBe('Open my profile Drive on Esc')
    if (told('leetcode')) expect(rest(c.said, [leetcode.name, ...spoken_, leetcode.link!.label])).toBe('Open my profile Drive on Esc')
    if (told('opensource')) expect(rest(o.said, [entity!.title, entry!.title, kind, entry!.date, ...way, descriptions[entity!.id], ...entry!.bullets, ...entry!.links.map((k) => k.label), ...others.flatMap((x) => [x.title, x.subtitle, ...x.bullets, ...x.links.map((k) => k.label)])])).toMatch(/^(Read it on GitHub |Read more )?Drive on Esc$/)
    // Only addresses that stand in the content, each in a tab of its own that cannot reach back.
    const known = entities.flatMap((e) => linksOf(e).map((k) => k.href)), more = [...boards.values()].map((b) => ({ links: [...renderToStaticMarkup(createElement(b, { leaving: false, onClose: () => {} })).matchAll(/<a [^>]*href="([^"]*)"[^>]*>/g)] }))
    for (const p of [g, l, c, o, ...more]) for (const [tag, href] of p.links) { expect(known).toContain(href); if (href!.startsWith('mailto:')) continue; expect(href).toMatch(/^https:/); expect(tag).toContain('target="_blank"'); expect(tag).toContain('rel="noopener noreferrer"') }
  })
  it('weighs the numbers in the market as the analysis found them', () => {
    const { entity, study, outlet, tier, scale, weights, fat, total, records } = market
    if (!entity) return
    const source = JSON.stringify([entity, study]), n = (t: string) => Number(t.replace(/[,KM%]/g, ''))
    for (const w of [outlet.name, outlet.says, tier.name, tier.says, ...scale.flatMap((k) => [k.name, k.says]), weights, ...fat, total]) expect(source).toContain(w)
    if (source.includes(records.toLocaleString('en-US'))) expect(records).toBeGreaterThan(0)
    // The heaps are as large as the figures on their signs.
    if (outlet.says) expect(outlet.part).toBeCloseTo(n(outlet.says) / 100, 4)
    for (const k of [tier, ...scale]) if (k.says && total) expect(k.part).toBeCloseTo(n(k.says) / (n(total) * 1000), 4)
  })
  it('ends with a form that asks for three things, the approved contacts, the résumé and the way back', () => {
    for (const html of [ending, menuHtml]) {
      expect([...html.matchAll(/<(?:input|textarea)[^>]* name="([^"]+)"/g)].map((m) => m[1])).toEqual(['name', 'email', 'message', 'site'])
      for (const [, id] of html.matchAll(/<(?:input|textarea)[^>]* id="([^"]+)"/g)) expect(html, id).toContain(`<label for="${id}"`)
    }
    const end = decode(ending)
    for (const l of [profile.email, ...profile.links]) { expect(end).toContain(l.label); expect(ending).toContain(`href="${l.href}"`) }
    expect([...ending.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !h!.startsWith('http://localhost'))).toEqual([profile.email.href, ...profile.links.map((l) => l.href), resumeUrl, resumeUrl])
    for (const what of ['View résumé', 'Download résumé', 'Send message']) expect(end).toContain(what)
    for (const [tag] of ending.matchAll(/<a [^>]*href="https:[^>]*>/g)) expect(tag).toContain('rel="noopener noreferrer"')
    expect(end).not.toMatch(/sent|delivered|on its way/i) // never before it is true
  })
  it('publishes no phone number', () => { for (const page of [menu, plain, decode(ending), seoHead('https://example.com')]) expect(page).not.toMatch(/(\+91|\b[6-9]\d{4}[\s-]?\d{5}\b)/) })
  it('opens every outside link safely', () => {
    for (const [tag] of menuHtml.matchAll(/<a [^>]*href="https:[^>]*>/g)) expect(tag).toContain('rel="noopener noreferrer"')
  })
  it('leads back to portfolio 1 without scripts too, and says that both are about one person', () => {
    const there = 'https://one.example', here = 'https://two.example', head = seoHead(here, there)
    expect(seoBody(there)).toContain(`href="${there}/"`); expect(seoBody()).not.toContain('Constellation')
    const [page, person] = JSON.parse(head.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!)['@graph']
    expect(page.mainEntity['@id']).toBe(person['@id']); expect(person['@id']).toBe(`${there}/#person`); expect(person.sameAs).toContain(here); expect(page.relatedLink).toBe(`${there}/`)
    expect(head).toContain(`<link rel="canonical" href="${here}/" />`); expect(seoHead(here)).not.toContain('relatedLink')
  })
  it('hard-codes no address for portfolio 1', () => { expect(readFileSync('src/config.ts', 'utf8')).not.toMatch(/https:\/\/[a-z0-9-]+\./) })
})
