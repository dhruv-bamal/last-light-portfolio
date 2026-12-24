import { useEffect, useId, useRef, useState } from 'react'
import { resumeUrl, terminalUrl } from '../config'
import { check, clean, EMPTY, type Field, LIMITS, type Message } from '../contact/message'
import { type Outcome, send } from '../contact/send'
import { profile } from '../content/portfolio'

/** What has been written so far. It outlives the form, so opening the menu loses nothing; it is never stored. */
let draft: Message = EMPTY
/** When the writing began. It belongs to the draft: closing the menu in between must not make someone look like a script. */
let began = 0
const fields: Field[] = ['name', 'email', 'message']
const mail = <a href={profile.email.href}>{profile.email.label}</a>
const said: Record<Outcome, React.ReactNode> = {
  sent: <>Your message is on its way. I will answer by email.</>,
  unconnected: <>Nothing was sent: this form is not connected yet. Your message is still here. Please write to {mail}.</>,
  busy: <>Too many messages in a short time, so this one was not sent. Wait a few minutes, or write to {mail}.</>,
  refused: <>This message was not accepted, so it was not sent. Check what you wrote, or write to {mail}.</>,
  failed: <>I could not confirm that your message was sent. It is still here: try again (it will not arrive twice), or write to {mail}.</>,
}

/** Three things are asked for, because three are needed to answer. */
export function ContactForm() {
  const id = useId(), form = useRef<HTMLFormElement>(null), trap = useRef<HTMLInputElement>(null)
  const [m, setM] = useState(draft), [wrong, setWrong] = useState<Partial<Record<Field, string>>>({}), [state, setState] = useState<'writing' | 'sending' | Outcome>('writing')
  const write = (field: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    began ||= Date.now()
    const next = draft = { ...m, [field]: e.target.value }
    setM(next)
    if (state !== 'writing') setState('writing')
    // A mistake that was pointed out goes away as soon as it is corrected.
    if (wrong[field]) { const { [field]: now, ...rest } = wrong; void now; const still = check(clean(next))[field]; setWrong(still ? { ...rest, [field]: still } : rest) }
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (state === 'sending') return
    const ready = clean(m), found = check(ready), first = fields.find((f) => found[f])
    setWrong(found)
    if (first) { setState('writing'); (form.current!.elements.namedItem(first) as HTMLElement).focus(); return }
    setState('sending')
    const outcome = await send(ready, { trap: trap.current!.value, took: began ? Date.now() - began : 0 }).catch((): Outcome => 'failed')
    if (outcome === 'sent') { draft = EMPTY; setM(EMPTY); began = 0 }
    setState(outcome)
  }
  const shared = (field: Field) => ({ id: `${id}-${field}`, name: field, value: m[field], onChange: write(field), required: true, maxLength: LIMITS[field], 'aria-invalid': wrong[field] ? true : undefined, 'aria-describedby': wrong[field] ? `${id}-${field}-wrong` : undefined })
  const says = (field: Field) => wrong[field] && <p className="wrong" id={`${id}-${field}-wrong`}>{wrong[field]}</p>
  return (
    <form ref={form} className="letter" noValidate onSubmit={(e) => void submit(e)} aria-label="Write to me">
      <div className="field"><label htmlFor={`${id}-name`}>Your name</label><input type="text" autoComplete="name" {...shared('name')} />{says('name')}</div>
      <div className="field"><label htmlFor={`${id}-email`}>Your email</label><input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} {...shared('email')} />{says('email')}</div>
      <div className="field wide"><label htmlFor={`${id}-message`}>Message</label><textarea rows={4} {...shared('message')} />{says('message')}</div>
      {/* Only scripts fill this in. */}
      <div className="trap" aria-hidden="true"><label htmlFor={`${id}-site`}>Leave this empty</label><input ref={trap} id={`${id}-site`} name="site" type="text" tabIndex={-1} autoComplete="off" /></div>
      <div className="foot">
        <button type="submit" className="act" aria-disabled={state === 'sending' || undefined}>{state === 'sending' ? 'Sending' : 'Send message'}</button>
        <p className="outcome" role="status" data-kind={state === 'sent' ? 'good' : state === 'writing' || state === 'sending' ? undefined : 'bad'}>{state === 'writing' || state === 'sending' ? '' : said[state]}</p>
      </div>
    </form>
  )
}

/** Above the clouds. The journey is over, and this is how to reach the person who built it. */
export function Departed({ onBack, leaving }: { onBack: () => void; leaving: boolean }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  return (
    <section className="departed" data-leaving={leaving || undefined} inert={leaving} aria-labelledby="departed-title">
      <div className="words">
        <h2 id="departed-title" ref={title} tabIndex={-1}>It was not the last light after all.</h2>
        <p className="lead">Thank you for bringing it here. If you would like to build something together, write to me.</p>
        <ContactForm />
        <ul className="ways" aria-label="Email and profiles">
          <li><a href={profile.email.href}>{profile.email.label}</a></li>
          {profile.links.map((l) => <li key={l.href}><a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}<span className="unseen"> (opens in a new tab)</span></a></li>)}
        </ul>
        <div className="row">
          <a className="act plain" href={resumeUrl} target="_blank" rel="noopener noreferrer">View résumé<span className="unseen"> (PDF, opens in a new tab)</span></a>
          <a className="act plain" href={resumeUrl} download="Dhruv_Bamal_Resume.pdf">Download résumé</a>
          {terminalUrl && <a className="act plain" href={terminalUrl}>Return to terminal</a>}
          <button type="button" className="act plain" onClick={onBack}>Back to the launch pad</button>
        </div>
      </div>
    </section>
  )
}
