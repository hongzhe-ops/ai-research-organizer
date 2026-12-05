export type SourceType = 'interview' | 'observation' | 'paper' | 'survey' | 'review' | 'web' | 'pdf' | 'text'

/** Who produced an item, and what the researcher decided about it. */
export type Status = 'suggested' | 'confirmed' | 'edited' | 'rejected'
export type Origin = 'ai' | 'researcher'

export interface Source {
  id: string
  title: string
  type: SourceType
  /** A person whose words or behaviour this is. Counts towards participant coverage. */
  participant?: string
  /** Author, year, venue or platform. Does not count as a participant. */
  citation?: string
  url?: string
  content: string
  addedAt: number
}

export interface Evidence {
  id: string
  sourceId: string
  /** Verbatim text from the source. */
  quote: string
  rationale?: string
  note?: string
  origin: Origin
  status: Status
}

export interface Theme {
  id: string
  name: string
  description?: string
  evidenceIds: string[]
  origin: Origin
  status: Status
  /** Locked themes are never changed by AI re-clustering. */
  locked: boolean
  isNew?: boolean
  /** AI's short summary of what the quotes in this theme say together. */
  summary?: string
}

export interface InsightVersion {
  statement: string
  at: number
  actor: Origin
  reason?: string
}

export interface Insight {
  id: string
  statement: string
  themeIds: string[]
  supporting: string[]
  counter: string[]
  origin: Origin
  status: Status
  decisionNote?: string
  /** Earlier wordings, oldest first. */
  versions?: InsightVersion[]
  /** Set when something it depends on changed, e.g. a source was deleted. */
  needsReview?: string
  isNew?: boolean
  /** Parked by the researcher until more evidence is checked. */
  investigation?: { note: string; at: number }
  /** AI's one-line reason why each quote supports or challenges this insight. */
  linkNotes?: Record<string, string>
}

export type PlantedKind = 'stance' | 'overgeneral' | 'misread'
export interface Planted { kind: PlantedKind; insightId: string; evidenceId?: string }

/** A usability test session: planted AI errors plus timing, recorded in the browser. */
export interface TestSession {
  startedAt: number
  finishedAt?: number
  planted: Planted[]
  opened: Record<string, number>
  located: Record<string, number>
  decided: Record<string, number>
}

/** A design opportunity ("How might we…") that follows from one or more insights. */
export interface Opportunity {
  id: string
  statement: string
  insightIds: string[]
  /** Evidence an early opportunity rests on, before any insight exists. */
  evidenceIds?: string[]
  origin: Origin
  status: Status
  isNew?: boolean
}

/** A quote the AI proposed that did not appear in the source, so it was blocked. */
export interface Intercepted {
  id: string
  sourceId: string
  quote: string
  at: number
}

export interface LogEntry {
  id: string
  at: number
  actor: Origin
  text: string
  target?: { kind: 'source' | 'evidence' | 'theme' | 'insight'; id: string }
}

export interface RunSummary {
  at: number
  lines: string[]
}

export interface Project {
  /** Stable id for studies kept in the study history. Demo and test projects have none. */
  id?: string
  updatedAt?: number
  name: string
  question: string
  isDemo: boolean
  sources: Source[]
  evidence: Evidence[]
  themes: Theme[]
  insights: Insight[]
  opportunities: Opportunity[]
  intercepted: Intercepted[]
  log: LogEntry[]
  lastRun?: RunSummary
  /** Optional AI leads from step 02: keywords and early opportunities, each tied to quotes. */
  clues?: Clues
  test?: TestSession
}

export interface Clues {
  at: number
  keywords: Array<{ term: string; why?: string; evidenceIds: string[] }>
  opportunities: Array<{ statement: string; why?: string; evidenceIds: string[] }>
}

export type Provider = 'anthropic' | 'openai'

export interface Settings {
  provider: Provider
  apiKey: string
  model: string
}

export type View = 'overview' | 'sources' | 'evidence' | 'themes' | 'workspace' | 'validate' | 'export'
