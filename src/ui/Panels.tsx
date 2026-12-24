import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { resumeUrl } from '../config'
import { descriptions } from '../content/descriptions'
import { profile } from '../content/portfolio'
import type { CaseSection, CaseStudy, ContentLink, Entity } from '../content/types'
import type { Reading } from '../state/store'
import { degree, further, grade, others as studies, service } from '../world/chapter2/education'
import { groups, type Machine } from '../world/chapter3/skills'
import { market, shortener } from '../world/chapter4/projects'
import { simulation } from '../world/chapter5/record'
import { prize } from '../world/chapter6/prize'
import { contribution, github, leetcode, linkedin } from '../world/chapter7/signals'
import { type Post, posts, type Sheet } from '../world/places'
import { CloseIcon } from './icons'
import { VIRTUAL, virtual } from './rules'
import { About, AllSections, Links, sections } from './Sections'

/** Keeps something on the page for a moment after it is no longer wanted, so that it can leave instead of vanishing. */
export function useLeaving(wanted: boolean, ms: number): 'here' | 'leaving' | null {
  const [kept, keep] = useState(wanted)
  useEffect(() => { if (wanted) { keep(true); return } const t = setTimeout(() => keep(false), ms); return () => clearTimeout(t) }, [wanted, ms])
  return wanted ? 'here' : kept ? 'leaving' : null
}
interface Leaves { leaving: boolean }

/**
 * A modal dialog: the browser keeps focus inside, closes it on Escape, and gives focus back afterwards.
 * While it is leaving it is only a picture: the page behind it already works again.
 */
function Modal({ className, label, onClose, leaving, children }: Leaves & { className: string; label: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (leaving) return
    const d = ref.current!, before = document.activeElement as HTMLElement | null
    d.removeAttribute('open')
    d.showModal()
    d.querySelector<HTMLElement>('[data-first]')?.focus()
    return () => { d.close(); d.setAttribute('open', ''); before?.focus?.({ preventScroll: true }) }
  }, [leaving])
  return (
    <>
      <div className="shade" data-for={className} data-leaving={leaving || undefined} />
      <dialog ref={ref} className={className} data-leaving={leaving || undefined} inert={leaving} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>{children}</dialog>
    </>
  )
}

/** What the lab terminal shows once it has light again. */
function AboutTerminal({ onClose, leaving }: Leaves & { onClose: () => void }) {
  return (
    <Modal className="hologram" label="About" onClose={onClose} leaving={leaving}>
      <div className="projection">
        <h2>{profile.name}</h2>
        <About />
        <Links links={[profile.email, ...profile.links]} />
        <button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button>
      </div>
    </Modal>
  )
}

/** The one sheet on the board that still matters. */
function Notice({ onClose, leaving }: Leaves & { onClose: () => void }) {
  return (
    <Modal className="notice" label="Education" onClose={onClose} leaving={leaving}>
      <div className="sheet">
        <h2>{degree.title}</h2>
        <p className="lead">{degree.subtitle}</p>
        <dl>
          {degree.date && <div><dt>Years</dt><dd>{degree.date}</dd></div>}
          {grade && <div><dt>CGPA</dt><dd>{grade}</dd></div>}
        </dl>
        {further.length > 0 && <ul className="more">{further.map((b) => <li key={b}>{b}</li>)}</ul>}
        {studies.map((e) => <section key={e.id} className="more"><h3>{e.title}</h3>{e.subtitle && <p>{e.subtitle}</p>}{e.date && <p>{e.date}</p>}<ul>{e.bullets.map((b) => <li key={b}>{b}</li>)}</ul></section>)}
        <button type="button" className="act dark" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button>
      </div>
    </Modal>
  )
}
/** A volunteer's card, still on its strap. */
function Badge({ onClose, leaving }: Leaves & { onClose: () => void }) {
  return (
    <Modal className="badge" label="Volunteering" onClose={onClose} leaving={leaving}>
      <div className="card">
        <h2>{profile.name}</h2>
        <p className="lead">{service}</p>
        <p>{degree.title}</p>
        <button type="button" className="act dark" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button>
      </div>
    </Modal>
  )
}
/** What a machine reports about itself: each skill, and what it was used for. */
const report = (machine: Machine) => function Report({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { title, skills } = groups[machine]
  return (
    <Modal className="report" label={title} onClose={onClose} leaving={leaving}>
      <div className="readout">
        <h2>{title}</h2>
        <dl tabIndex={0} aria-label={title}>{skills.map((s, i) => <div key={s.name} style={{ '--i': i } as React.CSSProperties}><dt>{s.name}</dt><dd>{s.says}</dd></div>)}</dl>
        <button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button>
      </div>
    </Modal>
  )
}
/** The address archive: the way of a request as a line with a stop for every step, and what is written at each. */
function Route({ onClose, leaving }: Leaves & { onClose: () => void }) {
  return <Modal className="archive route" label={shortener.title} onClose={onClose} leaving={leaving}><Archive project={shortener} onClose={onClose} /></Modal>
}
/** The market's ledger: a long slip of paper with everything that was counted. */
function Ledger({ onClose, leaving }: Leaves & { onClose: () => void }) {
  return <Modal className="archive ledger" label={market.title} onClose={onClose} leaving={leaving}><Archive project={market} onClose={onClose} /></Modal>
}
/** One project, complete: what it is, what question it answers, how it works, what was built and decided, and where the code is. */
function Archive({ project: { entity, study, stack }, onClose }: { project: { entity: Entity | null; study: CaseStudy | null; stack: readonly string[] }; onClose: () => void }) {
  const leaves = useRef<HTMLDivElement>(null)
  /** Up and down turn the pages even while the button has the focus. */
  const turn = (e: React.KeyboardEvent) => { const by = { ArrowDown: 64, ArrowUp: -64 }[e.key]; if (by && e.target !== leaves.current) { e.preventDefault(); leaves.current!.scrollBy({ top: by }) } }
  if (!entity) return null
  return (
    <div className="file" onKeyDown={turn}>
      <h2>{entity.title}</h2>
      {stack.length > 0 && <ul className="stack" aria-label="Technologies">{stack.map((t) => <li key={t}>{t}</li>)}</ul>}
      <div className="leaves" ref={leaves} tabIndex={0} role="group" aria-label={`About ${entity.title}`}>
        {study?.sections[0] && <Leaf section={study.sections[0]} />}
        <section><h3>What was built</h3><ul>{entity.bullets.map((b) => <li key={b}>{b}</li>)}</ul></section>
        {study?.sections.slice(1).map((s) => <Leaf key={s.title} section={s} />)}
      </div>
      <div className="row"><Links links={entity.links} /><button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button></div>
    </div>
  )
}
const Leaf = ({ section: { title, text, flow, items } }: { section: CaseSection }) => (
  <section>
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {flow && <ol className="line">{flow.map((f) => <li key={f}>{f}</li>)}</ol>}
    {items && <ul className="points">{items.map((i) => <li key={i.lead}><b>{i.lead}</b> {i.text}</li>)}</ul>}
  </section>
)
/** What each record of the archive looked like, drawn with a few lines: a file being searched, readings over time, a table put into classes. None of them has a scale. */
const classes = ['low', 'mid', 'high', 'mid', 'mid']
const drawings = [
  <svg key="0" viewBox="0 0 72 56" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <path key={i} className={i === 2 ? 'found' : undefined} d={`M${8 + i * 7} ${17 - i * 2 - (i === 2 ? 5 : 0)}h26v32h-26z`} />)}<path className="beam" d="M4 34h64" /></svg>,
  <svg key="1" viewBox="0 0 72 56" aria-hidden="true"><path className="faint" d="M6 6v44h62M6 36h62M6 22h62" /><path className="trace" pathLength={1} d="M6 40l8-3 7 4 8-12 7 5 8-3 6 6 7-21 5 9 6-2" /><circle className="found" cx="57" cy="16" r="4.5" /></svg>,
  <svg key="2" viewBox="0 0 72 56" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <rect key={i} className={i === 13 ? 'found' : classes[(i * 7 + (i >> 2)) % 5]} x={6 + (i % 6) * 10.4} y={6 + Math.floor(i / 6) * 11.4} width="8.6" height="9.4" style={{ '--i': i % 6 } as React.CSSProperties} />)}</svg>,
]
/** The restored archive. What this was stands above everything else in it: a simulation, and not a job. */
function Records({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { title, bullets, kind, not, platform, form, date, tools, records } = simulation
  return (
    <Modal className="archive record" label={title} onClose={onClose} leaving={leaving}>
      <div className="file">
        <p className="plain-words"><b>{kind}</b>{not && `, ${not}`}</p>
        <h2>{title}</h2>
        <dl className="slip">
          {platform && <div><dt>Platform</dt><dd>{platform}, {form}</dd></div>}
          {date && <div><dt>Date</dt><dd>{date}</dd></div>}
          {tools.length > 0 && <div><dt>Tools</dt><dd>{tools.map((t) => <span key={t}>{t}</span>)}</dd></div>}
        </dl>
        <ul className="leaves" tabIndex={0} aria-label="What I did">{bullets.map((says, i) => { const which = records.findIndex((r) => r.name && r.says === says); return <li key={says} style={{ '--n': i } as React.CSSProperties}>{drawings[which < 0 ? i % drawings.length : which]}<p>{says}</p></li> })}</ul>
        <div className="row"><button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button></div>
      </div>
    </Modal>
  )
}
/** The trophy's own light, written on: which place it was, where, and what it took. */
function Award({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { entity, entry, others, place, event, venue, steps } = prize, way = steps.filter(Boolean)
  if (!entity || !entry) return null
  return (
    <Modal className="award" label={entity.title} onClose={onClose} leaving={leaving}>
      <div className="citation">
        <p className="kind">{entity.title}</p>
        <h2>{place}</h2>
        {event && <p className="event">{event}</p>}
        {venue && <p className="venue">{venue}</p>}
        {way.length > 0 && <ol className="way" aria-label="The way there">{way.map((s, i) => <li key={s} style={{ '--n': i } as React.CSSProperties}>{s}</li>)}</ol>}
        <div className="says" tabIndex={0} role="group" aria-label="About it">
          {entry.bullets.map((b) => <p key={b}>{b}</p>)}
          {others.map((o) => <section key={o.title}><h3>{o.title}</h3>{o.subtitle && <p>{o.subtitle}</p>}{o.bullets.map((b) => <p key={b}>{b}</p>)}<Links links={o.links} /></section>)}
        </div>
        <div className="row"><button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button></div>
      </div>
    </Modal>
  )
}
/** The four desks of the station share one receiver: whose signal this is, what it says, and the way out to it. Links open in a tab of their own. */
function Receiver({ kind, name, onClose, leaving, children }: Leaves & { kind: string; name: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal className={`signal ${kind}`} label={name} onClose={onClose} leaving={leaving}>
      <div className="receiver">
        {children}
        <div className="row"><button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button></div>
      </div>
    </Modal>
  )
}
/** The one thing each desk is for: a line out. */
const Out = ({ link, lead }: { link: ContentLink | null; lead: string }) => link && <a className="out" href={link.href} target="_blank" rel="noopener noreferrer"><span>{lead}</span><b>{link.label}</b><span className="unseen"> (opens in a new tab)</span></a>
function GitHub({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { link, name, repositories } = github
  return (
    <Receiver kind="github" name={name} onClose={onClose} leaving={leaving}>
      <h2>{name}</h2>
      <p className="lead">{descriptions['github-tool']}</p>
      <Out lead="Open my profile" link={link} />
      {repositories.length > 0 && <h3>Repositories shown on this journey</h3>}
      <ul className="lines">{repositories.map((r, i) => <li key={r.href} style={{ '--n': i } as React.CSSProperties}><a href={r.href} target="_blank" rel="noopener noreferrer">{r.label}<span className="unseen"> (opens in a new tab)</span></a></li>)}</ul>
    </Receiver>
  )
}
function LinkedIn({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { link, name } = linkedin
  return (
    <Receiver kind="linkedin" name={name} onClose={onClose} leaving={leaving}>
      <h2>{name}</h2>
      <p className="lead">{profile.name}<span>{profile.headline.split(' | ').join(', ')}</span></p>
      <svg className="masts" viewBox="0 0 320 74" aria-hidden="true">{[[24, 52], [92, 30], [160, 44], [232, 20], [298, 36]].map(([x, y], i, all) => <g key={x} style={{ '--n': i } as React.CSSProperties}>{i > 0 && <path className="hop" pathLength={1} d={`M${all[i - 1]![0]} ${all[i - 1]![1]}L${x} ${y}`} />}<path className="mast" d={`M${x! - 5} 74L${x} ${y}L${x! + 5} 74M${x! - 3.4} ${74 - (74 - y!) * 0.33}h6.8M${x! - 1.8} ${74 - (74 - y!) * 0.66}h3.6`} /><circle cx={x} cy={y} r="3" /></g>)}</svg>
      <Out lead="Open my profile" link={link} />
    </Receiver>
  )
}
function LeetCode({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { link, name, says } = leetcode, figures = leetcode.figures.filter(([value]) => value)
  return (
    <Receiver kind="leetcode" name={name} onClose={onClose} leaving={leaving}>
      <h2>{name}</h2>
      {figures.length > 0 ? <dl className="figures">{figures.map(([value, what]) => <div key={what}><dt>{what}</dt><dd>{value}</dd></div>)}</dl> : says.map((b) => <p key={b} className="lead">{b}</p>)}
      <svg className="wave" viewBox="0 0 320 50" aria-hidden="true" preserveAspectRatio="none"><path pathLength={1} d={`M0 25${Array.from({ length: 80 }, (_, i) => { const x = (i + 1) * 4, k = Math.max(0, 1 - x / 190); return `L${x} ${(25 + Math.sin(x * 0.085) * 15 * (1 - k * 0.6) + (((i * 7919) % 23) / 23 - 0.5) * 42 * k).toFixed(1)}` }).join('')}`} /></svg>
      <Out lead="Open my profile" link={link} />
    </Receiver>
  )
}
/** The way of one contribution, stop by stop, in the words of the content. */
function OpenSource({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const { entity, entry, others, kind } = contribution, way = contribution.way.filter(Boolean)
  if (!entity || !entry) return null
  return (
    <Receiver kind="open" name={entity.title} onClose={onClose} leaving={leaving}>
      <p className="kind">{entity.title}</p>
      <h2>{entry.title}</h2>
      <p className="lead">{kind}{entry.date && <span>{entry.date}</span>}</p>
      {way.length > 0 && <ol className="line">{way.map((w, i) => <li key={w} style={{ '--n': i } as React.CSSProperties}>{w}</li>)}</ol>}
      <div className="says" tabIndex={0} role="group" aria-label="About it">
        <p>{descriptions[entity.id]}</p>
        <ul>{entry.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
        {others.map((o) => <section key={o.title}><h3>{o.title}</h3>{o.subtitle && <p>{o.subtitle}</p>}<ul>{o.bullets.map((b) => <li key={b}>{b}</li>)}</ul><Links links={o.links} /></section>)}
      </div>
      <Out lead={entry.links[0]?.href.startsWith('https://github.com/') ? 'Read it on GitHub' : 'Read more'} link={entry.links[0] ?? null} />
    </Receiver>
  )
}
/** What a board says: one thing complete, or several of them under each other. */
const board = (post: Post) => function Board({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const leaves = useRef<HTMLDivElement>(null), [only] = post.sheets, alone = post.sheets.length === 1 && only ? only : null
  const turn = (e: React.KeyboardEvent) => { const by = { ArrowDown: 64, ArrowUp: -64 }[e.key]; if (by && e.target !== leaves.current) { e.preventDefault(); leaves.current!.scrollBy({ top: by }) } }
  return (
    <Modal className="archive route" label={post.title} onClose={onClose} leaving={leaving}>
      <div className="file" onKeyDown={turn}>
        <h2>{post.title}</h2>
        {alone && <Meta sheet={alone} />}
        <div className="leaves" ref={leaves} tabIndex={0} role="group" aria-label={`About ${post.title}`}>
          {alone ? <Matter sheet={alone} /> : post.sheets.map((s) => <section key={s.id} className="one"><h3 className="name">{s.title}</h3><Meta sheet={s} /><Matter sheet={s} /><Links links={s.links} /></section>)}
        </div>
        <div className="row"><Links links={alone?.links ?? []} /><button type="button" className="act" onClick={onClose} data-first>Drive on<kbd>Esc</kbd></button></div>
      </div>
    </Modal>
  )
}
const Meta = ({ sheet: { meta, date } }: { sheet: Sheet }) => <>{(meta.length > 0 || date) && <ul className="stack">{[...meta, ...(date ? [date] : [])].map((t) => <li key={t}>{t}</li>)}</ul>}</>
const Matter = ({ sheet: { kind, title, meta, says, bullets, entries, skills, study } }: { sheet: Sheet }) => (
  <>
    {virtual({ title, subtitle: meta.join(' ') }) && <section><p><b>{VIRTUAL}</b></p></section>}
    {study?.sections[0] ? <Leaf section={study.sections[0]} /> : says && <section><p>{says}</p></section>}
    {bullets.length > 0 && <section>{kind === 'project' && <h3>What was built</h3>}<ul>{bullets.map((b) => <li key={b}>{b}</li>)}</ul></section>}
    {study?.sections.slice(1).map((s) => <Leaf key={s.title} section={s} />)}
    {skills.length > 0 && <section><ul className="points">{skills.map((k) => <li key={k.name}><b>{k.name}</b> {k.says}</li>)}</ul></section>}
    {entries.map((x) => <section key={x.title}><h3>{x.title}</h3>{(x.subtitle || x.date) && <p>{[x.subtitle, x.date].filter(Boolean).join(', ')}</p>}<ul>{x.bullets.map((b) => <li key={b}>{b}</li>)}</ul><Links links={x.links} /></section>)}
  </>
)
type Panel = (p: Leaves & { onClose: () => void }) => React.ReactNode
export const boards: ReadonlyMap<string, Panel> = new Map(posts.map((p) => [p.id, board(p)]))
export const panelOf = (id: Reading): Panel => boards.get(id) ?? readings[id] ?? AboutTerminal
export const readings: Record<Reading, Panel> = {
  about: AboutTerminal, degree: Notice, service: Badge,
  languages: report('languages'), analytics: report('analytics'), backend: report('backend'), databases: report('databases'),
  exposure: report('exposure'), frontend: report('frontend'), practices: report('practices'), tools: report('tools'),
  shortener: Route, market: Ledger, simulation: Records, award: Award,
  github: GitHub, linkedin: LinkedIn, leetcode: LeetCode, opensource: OpenSource,
}

export function Menu({ onClose, leaving }: Leaves & { onClose: () => void }) {
  const [here, setHere] = useState('about'), body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = body.current!, seen = () => {
      const line = root.getBoundingClientRect().top + 90, all = sections.map((s) => document.getElementById(s.id)!)
      const end = root.scrollTop + root.clientHeight >= root.scrollHeight - 4
      setHere(end ? sections[sections.length - 1]!.id : [...all].reverse().find((e) => e.getBoundingClientRect().top <= line)?.id ?? 'about')
    }
    root.addEventListener('scroll', seen, { passive: true })
    return () => root.removeEventListener('scroll', seen)
  }, [])
  const go = (id: string) => { const e = document.getElementById(id)!; e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); e.focus({ preventScroll: true }); setHere(id) }
  return (
    <Modal className="menu" label={`Everything about ${profile.name}`} onClose={onClose} leaving={leaving}>
      <header>
        <p className="name">{profile.name}</p>
        <a className="act dark" href={resumeUrl} target="_blank" rel="noopener noreferrer">Résumé</a>
        <button type="button" className="act plain" onClick={() => go('contact')}>Contact</button>
        <button type="button" className="icon" onClick={onClose} aria-label="Close and return to the robot"><CloseIcon /></button>
      </header>
      <nav aria-label="Sections">{sections.map((s) => <button type="button" key={s.id} aria-current={here === s.id ? 'true' : undefined} onClick={() => go(s.id)}>{s.title}</button>)}</nav>
      <div className="pages" ref={body}><AllSections /></div>
    </Modal>
  )
}

export const Failed = () => (
  <main className="paper">
    <h1>{profile.name}</h1>
    <p className="note">This device could not start the 3D world, so here is everything it holds.</p>
    <AllSections />
  </main>
)
