import { resumeUrl } from '../config'
import { caseStudyById } from '../content/caseStudies'
import { entities, profile } from '../content/portfolio'
import { ContactForm } from './Contact'
import { VIRTUAL, virtual, workTitle } from './rules'
import type { ContentLink, Entity, EntityKind, Entry } from '../content/types'

export const Links = ({ links }: { links: readonly ContentLink[] }) => links.length === 0 ? null : (
  <ul className="links">{links.map((l) => <li key={l.href}><a href={l.href} {...(l.href.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a></li>)}</ul>
)
const of = (kind: EntityKind) => entities.filter((e) => e.kind === kind)

function Item({ item, children }: { item: Entry | Entity; children?: React.ReactNode }) {
  return (
    <article className="item">
      <h3>{item.title}</h3>
      {virtual(item) && <p className="note">{VIRTUAL}</p>}
      {(item.subtitle || item.date) && <p className="meta">{[item.subtitle, item.date].filter(Boolean).join(' · ')}</p>}
      <ul className="facts">{item.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
      {children}
      <Links links={item.links} />
    </article>
  )
}
function Story({ id }: { id: string }) {
  const story = caseStudyById.get(id)
  if (!story) return null
  return (
    <details className="story">
      <summary>How it was built</summary>
      {story.sections.map((s) => (
        <section key={s.title}>
          <h4>{s.title}</h4>
          {s.text && <p>{s.text}</p>}
          {s.flow && <ol className="flow">{s.flow.map((f) => <li key={f}>{f}</li>)}</ol>}
          {s.items && <ul className="facts">{s.items.map((i) => <li key={i.lead}><strong>{i.lead}</strong> {i.text}</li>)}</ul>}
        </section>
      ))}
    </details>
  )
}
const List = ({ kind }: { kind: EntityKind }) => <>{of(kind).flatMap((e) => (e.entries ?? [e]).map((x) => <Item key={x.title} item={x}><Story id={e.id} /></Item>))}</>

function Skills() {
  const groups = new Map<string, string[]>()
  for (const e of of('skill')) { const group = e.group ?? 'More Skills'; groups.set(group, [...(groups.get(group) ?? []), e.title]) }
  return <dl className="skills">{[...groups].map(([group, names]) => <div key={group}><dt>{group}</dt><dd>{names.join(', ')}</dd></div>)}</dl>
}
export function About() {
  const study = of('education')[0]
  return (
    <>
      <p className="lead">{profile.headline}</p>
      <p>{profile.target}</p>
      {study && <p>{[study.subtitle, study.title].filter(Boolean).join(', ')}.{study.date && ` ${study.date}.`}</p>}
      <p>{profile.location}</p>
    </>
  )
}
const Contact = () => <><ContactForm /><p>You can also write to me directly.</p><Links links={[profile.email]} /></>
const Resume = () => <ul className="links"><li><a href={resumeUrl} target="_blank" rel="noopener noreferrer">View résumé (PDF)</a></li><li><a href={resumeUrl} download="Dhruv_Bamal_Resume.pdf">Download résumé</a></li></ul>

/** Everything a visitor may want to read, used by the menu and wherever the 3D world cannot run. The order is the one a recruiter asks in, not that of the journey. */
const everything: { id: string; title: string; kind?: EntityKind; body: () => React.ReactNode }[] = [
  { id: 'about', title: 'About', body: () => <About /> },
  { id: 'projects', title: 'Projects', kind: 'project', body: () => <List kind="project" /> },
  { id: 'skills', title: 'Skills', kind: 'skill', body: () => <Skills /> },
  { id: 'experience', title: workTitle(of('experience')), kind: 'experience', body: () => <List kind="experience" /> },
  { id: 'achievements', title: 'Achievements', kind: 'achievement', body: () => <List kind="achievement" /> },
  { id: 'open-source', title: 'Open source', kind: 'opensource', body: () => <List kind="opensource" /> },
  { id: 'education', title: 'Education', kind: 'education', body: () => <List kind="education" /> },
  { id: 'profiles', title: 'Profiles', kind: 'profile', body: () => <>{of('profile').map((e) => <div key={e.id} className="profile"><Links links={e.links} />{e.bullets.map((b) => <p key={b}>{b}</p>)}</div>)}</> },
  { id: 'resume', title: 'Résumé', body: () => <Resume /> },
  { id: 'contact', title: 'Contact', body: () => <Contact /> },
]
/** A section that has nothing in it is left out. */
export const sections = everything.filter((s) => !s.kind || of(s.kind).length > 0)
export const AllSections = () => <>{sections.map((s) => <section key={s.id} id={s.id} tabIndex={-1} aria-labelledby={`${s.id}-title`}><h2 id={`${s.id}-title`}>{s.title}</h2>{s.body()}</section>)}</>
