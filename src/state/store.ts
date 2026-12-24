import { useSyncExternalStore } from 'react'

export type Phase = 'loading' | 'boot' | 'play' | 'giving' | 'reading' | 'leaving' | 'ended' | 'failed'
export type Hint = 'move' | 'jump' | 'fly' | 'interact' | 'look' | 'read' | 'board' | null
/** A board for something that has no machine of its own (see world/places.ts). */
export type PostId = `post-${string}`
/** What can be read out in the world; each has its own panel. */
export type Reading = PostId | 'about' | 'degree' | 'service' | 'languages' | 'analytics' | 'backend' | 'databases' | 'exposure' | 'frontend' | 'practices' | 'tools' | 'shortener' | 'market' | 'simulation' | 'award' | 'github' | 'linkedin' | 'leetcode' | 'opensource'
export interface View {
  phase: Phase
  /** Seconds into the boot sequence, in steps. */
  boot: number
  hint: Hint
  /** What was opened last. It stays set while its panel leaves. */
  reading: Reading
  /** Words the world itself is showing right now, for screen readers and small screens. */
  caption: string | null
  /** 0..1 while flight energy matters, otherwise null. */
  energy: number | null
  menu: boolean
  muted: boolean
  /** The browser lets us play sound. */
  audible: boolean
  touch: boolean
}
let view: View = { phase: 'loading', boot: 0, hint: null, reading: 'about', caption: null, energy: null, menu: false, muted: false, audible: false, touch: false }
const listeners = new Set<() => void>()
export const getView = () => view
export function setView(change: Partial<View>) {
  if ((Object.keys(change) as (keyof View)[]).every((k) => Object.is(view[k], change[k]))) return
  view = { ...view, ...change }
  for (const l of listeners) l()
}
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l) }
export const useView = () => useSyncExternalStore(subscribe, getView)
