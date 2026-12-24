/** Framework-free content model. The future GUI portfolio can import this folder unchanged. */
export type EntityKind =
  | 'identity' | 'skill' | 'project' | 'education'
  | 'experience' | 'achievement' | 'opensource' | 'profile'

export type SafeUrl = `https://${string}` | `mailto:${string}`

export interface ContentLink { label: string; href: SafeUrl }

/** One hackathon, one contribution: an item inside a node that stands for a whole category. */
export interface Entry {
  title: string
  subtitle?: string
  date?: string
  bullets: string[]
  links: ContentLink[]
}

export interface Entity {
  id: string
  kind: EntityKind
  /** Short name shown next to the node. */
  label: string
  title: string
  subtitle?: string
  date?: string
  /** Résumé statements, kept verbatim (enforced by tests/content.test.ts). */
  bullets: string[]
  links: ContentLink[]
  entries?: Entry[]
  /** Listed in the terminal only. */
  offGraph?: boolean
  /** Skill category, exactly as the résumé groups it. */
  group?: string
}

export interface Relation {
  source: string
  target: string
  /** Reads source → target, e.g. "uses". */
  type: string
  /** Résumé wording that supports this edge, verbatim. */
  evidence: string
}

/** Each section holds one of: a paragraph, a list, or the steps of a process. */
export interface CaseSection {
  title: string
  text?: string
  items?: { lead: string; text: string }[]
  flow?: string[]
}
/** The longer story behind an entity with the same id. */
export interface CaseStudy { id: string; sections: CaseSection[] }
