import type { Message } from './message'

/**
 * `sent` only ever means that whatever delivers the message has confirmed it.
 * `unconnected`: no way of delivery has been chosen yet, so nothing left this page.
 */
export type Outcome = 'sent' | 'unconnected' | 'busy' | 'refused' | 'failed'
/** What tells a person from a script: a field nobody sees, and how long the writing took. */
export interface Signs { trap: string; took: number }

export async function send(message: Message, signs: Signs): Promise<Outcome> {
  void message; void signs
  return 'unconnected'
}
