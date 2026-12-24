/** What a visitor may send, and the only place where it is checked. It uses nothing of the page, so a server can use the same rules. */
export interface Message { name: string; email: string; message: string }
export type Field = keyof Message
export const LIMITS = { name: 80, email: 254, message: 4000, least: 10 } as const
export const EMPTY: Message = { name: '', email: '', message: '' }

const text = (v: unknown) => (typeof v === 'string' ? v : '').normalize('NFC')
/** One line, without anything that could end it: no line breaks, no control or invisible direction characters. */
const line = (v: unknown) => text(v).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim()
const prose = (v: unknown) => text(v).replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{4,}/g, '\n\n\n').trim()

/** Whatever came in, as plain text. It is never treated as markup, here or anywhere else. */
export function clean(v: unknown): Message {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  return { name: line(o.name), email: line(o.email), message: prose(o.message) }
}
/** What is wrong, in words for the person who wrote it. Empty if it can be sent. */
export function check(m: Message): Partial<Record<Field, string>> {
  const wrong: Partial<Record<Field, string>> = {}
  if (!m.name) wrong.name = 'Enter your name.'
  else if (m.name.length > LIMITS.name) wrong.name = `Use ${LIMITS.name} characters or fewer for your name.`
  if (!m.email) wrong.email = 'Enter your email address, so I can answer.'
  else if (m.email.length > LIMITS.email || !/^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\.]+(\.[^\s@<>(),;:"[\]\\.]+)+$/.test(m.email)) wrong.email = 'Enter a complete email address, like name@example.com.'
  if (!m.message) wrong.message = 'Write a message.'
  else if (m.message.length < LIMITS.least) wrong.message = `Write at least ${LIMITS.least} characters.`
  else if (m.message.length > LIMITS.message) wrong.message = `Shorten your message to ${LIMITS.message} characters. It has ${m.message.length}.`
  return wrong
}
