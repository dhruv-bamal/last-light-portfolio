import { caseStudyById } from './src/content/caseStudies.ts'
import { entities, profile } from './src/content/portfolio.ts'
import { VIRTUAL, virtual, workTitle } from './src/ui/rules.ts'
import type { Entity, EntityKind } from './src/content/types'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const title = `${profile.name} | Last Light, an interactive portfolio`
/** Everything here follows the content. Search results show about 155 characters of the description. */
const description = `Explore ${profile.name}’s projects and skills in an interactive 3D world. ${profile.target}`
const imageAlt = 'A small robot with a glowing lantern for a body, facing a huge dormant machine in an abandoned hall'

/** `terminal` is the address of Constellation. Both sites are about one person, so the person described there is the one described here. */
function structuredData(siteUrl: string | null, terminal: string | null) {
  const id = (name: string) => `${(name === 'person' && terminal) || (siteUrl ?? '')}/#${name}`
  const school = entities.find((e) => e.kind === 'education')
  const person = {
    '@type': 'Person', '@id': id('person'), name: profile.name, description: profile.headline,
    ...((terminal ?? siteUrl) && { url: `${terminal ?? siteUrl}/` }), ...(siteUrl && { image: `${siteUrl}/og.jpg` }),
    sameAs: [...profile.links.map((l) => l.href), ...(terminal && siteUrl ? [siteUrl] : [])],
    ...(school && { affiliation: { '@type': 'CollegeOrUniversity', name: school.title.split(',')[0], alternateName: school.label } }),
    knowsAbout: entities.filter((e) => e.kind === 'skill').map((e) => e.title),
  }
  const projects = entities.filter((e) => e.kind === 'project').map((e) => ({
    '@type': 'SoftwareSourceCode', name: e.title, description: e.bullets[0], author: { '@id': id('person') },
    ...(e.links[0]?.href.startsWith('https://github.com/') ? { codeRepository: e.links[0].href } : e.links[0] && { url: e.links[0].href }),
  }))
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'ProfilePage', '@id': id('page'), name: title, description, inLanguage: 'en', ...(siteUrl && { url: `${siteUrl}/` }), ...(terminal && { relatedLink: `${terminal}/` }), mainEntity: { '@id': id('person') } },
      person, ...projects,
    ],
  }
}

/** `siteUrl` is unknown in local builds; tags that need an absolute address are left out there. */
export function seoHead(siteUrl: string | null, terminal: string | null = null) {
  const property = (name: string, content: string) => `<meta property="${name}" content="${esc(content)}" />`
  const meta = (name: string, content: string) => `<meta name="${name}" content="${esc(content)}" />`
  return [
    `<title>${esc(title)}</title>`,
    meta('description', description),
    meta('author', profile.name),
    meta('robots', 'index, follow, max-image-preview:large'),
    property('og:type', 'profile'), property('og:site_name', profile.name), property('og:locale', 'en_US'),
    property('og:title', title), property('og:description', description),
    meta('twitter:card', 'summary_large_image'),
    ...(siteUrl ? [
      `<link rel="canonical" href="${siteUrl}/" />`, property('og:url', `${siteUrl}/`),
      property('og:image', `${siteUrl}/og.jpg`), property('og:image:type', 'image/jpeg'), property('og:image:width', '1200'), property('og:image:height', '630'), property('og:image:alt', imageAlt),
    ] : []),
    `<script type="application/ld+json">${JSON.stringify(structuredData(siteUrl, terminal)).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ')
}

/** The same content as plain HTML, shown only when JavaScript is unavailable. */
export function seoBody(terminal: string | null = null) {
  const sections: [string, EntityKind][] = [
    ['Projects', 'project'], [workTitle(entities.filter((e) => e.kind === 'experience')), 'experience'],
    ['Hackathons', 'achievement'], ['Open source contributions', 'opensource'], ['Education', 'education'], ['Profiles', 'profile'],
  ]
  const links = (l: { label: string; href: string }[]) => l.map((x) => `<a href="${esc(x.href)}">${esc(x.label)}</a>`).join(' ')
  const story = (id: string) => (caseStudyById.get(id)?.sections ?? []).map((s) =>
    `<h4>${esc(s.title)}</h4>${s.text ? `<p>${esc(s.text)}</p>` : ''}${s.flow ? `<p>${esc(s.flow.join(' → '))}</p>` : ''}${s.items ? `<ul>${s.items.map((i) => `<li>${esc(`${i.lead} ${i.text}`)}</li>`).join('')}</ul>` : ''}`).join('')
  type Item = Pick<Entity, 'title' | 'subtitle' | 'date' | 'bullets' | 'links'>
  const item = (e: Item, extra = '') => `<h3>${esc(e.title)}</h3>${virtual(e) ? `<p>${VIRTUAL}</p>` : ''}` +
    [[e.subtitle, e.date].filter(Boolean).join(', ')].filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('') +
    `${e.bullets.length ? `<ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}${extra}${e.links.length ? `<p>${links(e.links)}</p>` : ''}`
  const section = ([title, kind]: [string, EntityKind]) => !entities.some((e) => e.kind === kind) ? '' : `<h2>${title}</h2>` +
    entities.filter((e) => e.kind === kind).map((e) => (e.entries ? e.entries.map((x) => item(x)).join('') : item(e, story(e.id)))).join('')
  const skills = entities.filter((e) => e.kind === 'skill').map((e) => esc(e.title)).join(', ')
  return `<div id="static"><h1>${esc(profile.name)}</h1><p>${esc(profile.headline)}</p><p>${esc(profile.location)}</p><p>${esc(profile.target)}</p>` +
    `<p>${links([profile.email, ...profile.links])}</p>${sections.map(section).join('')}<h2>Skills</h2><p>${skills}</p><h2>Résumé</h2><p><a href="/resume.pdf">Résumé (PDF)</a></p>${terminal ? `<p><a href="${esc(terminal)}/">Constellation, my portfolio with a terminal</a></p>` : ''}</div>`
}

export const robots = (siteUrl: string | null) => `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ''}`
export const sitemap = (siteUrl: string, day = new Date().toISOString().slice(0, 10)) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteUrl}/</loc><lastmod>${day}</lastmod></url>
</urlset>
`
