import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { demoProject, emptyProject } from './demo'
import { defaultLang, dict, type Dict, type Lang } from './i18n'
import { testProject } from './testkit'
import type { Evidence, Insight, LogEntry, Origin, Project, RunSummary, Settings, Source, SourceType, Status, Theme, View } from './types'

export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export interface Nav {
  view: View
  sourceId?: string
  focusEvidenceId?: string
  insightId?: string
}

export interface Progress { stages: string[]; current: number }
export interface Notice { text: string; tone: 'ok' | 'error'; action?: { label: string; run: () => void } }

interface State {
  lang: Lang
  setLang: (l: Lang) => void
  project: Project
  /** Other studies saved in this browser; the current one lives in `project`. */
  archive: Project[]
  /** Whether the first-run guide has been seen or skipped. */
  tourDone: boolean
  setTourDone: (v: boolean) => void
  openStudy: (id: string) => void
  deleteStudy: (id: string) => void
  settings: Settings
  nav: Nav
  /** Insights whose evidence the researcher has looked at in this session. */
  reviewed: string[]
  progress?: Progress
  notice?: Notice

  go: (nav: Nav) => void
  setProgress: (p?: Progress) => void
  notify: (text?: string, tone?: Notice['tone'], action?: Notice['action']) => void
  setSettings: (s: Partial<Settings>) => void
  loadDemo: () => void
  startEmpty: (name?: string, question?: string) => void
  renameProject: (name: string, question: string) => void
  log: (actor: Origin, text: string, target?: LogEntry['target']) => void

  addSource: (s: Omit<Source, 'id' | 'addedAt'>) => string
  deleteSource: (id: string) => void

  addEvidence: (e: Omit<Evidence, 'id'>) => string
  setEvidenceStatus: (id: string, status: Status) => void
  confirmAllInSource: (sourceId: string) => void
  setEvidenceNote: (id: string, note: string) => void

  addTheme: (name: string, evidenceIds?: string[]) => string
  updateTheme: (id: string, patch: Partial<Pick<Theme, 'name' | 'description'>>) => void
  setThemeStatus: (id: string, status: Status) => void
  toggleLock: (id: string) => void
  moveEvidence: (evidenceId: string, fromThemeId: string | null, toThemeId: string | null) => void
  mergeTheme: (fromId: string, intoId: string) => void
  splitTheme: (themeId: string, evidenceIds: string[], name: string) => void
  deleteTheme: (id: string) => void

  markReviewed: (insightId: string) => void
  setInsightStatus: (id: string, status: Status, note?: string) => void
  editInsight: (id: string, statement: string, reason?: string) => void
  flipStance: (insightId: string, evidenceId: string) => void
  unlinkEvidence: (insightId: string, evidenceId: string) => void
  addInsight: (statement: string, themeIds: string[], supporting?: string[]) => string
  setInvestigation: (id: string, note?: string) => void
  startTest: () => void
  finishTest: () => void
  trackOpen: (insightId: string) => void
  trackLocate: (insightId: string) => void
  linkEvidence: (insightId: string, evidenceId: string, stance: 'support' | 'counter') => void

  clearNew: () => void
  setLastRun: (r?: RunSummary) => void
  replaceAI: (patch: Partial<Pick<Project, 'evidence' | 'themes' | 'insights' | 'intercepted' | 'opportunities'>>) => void
  setOpportunityStatus: (id: string, status: Status) => void
  confirmInsights: (ids: string[]) => void
  setClues: (c?: import('./types').Clues) => void
  addOpportunityFromClue: (statement: string, evidenceIds: string[]) => void
  confirmOpportunities: (ids: string[]) => void
}

const short = (q: string) => (q.length > 60 ? `${q.slice(0, 57)}…` : q)

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const patch = (fn: (p: Project) => Partial<Project>) => set((s) => ({ project: { ...s.project, ...fn(s.project), updatedAt: Date.now() } }))
      /** Keep the current study in the history before another one replaces it. Demo, test and untouched empty studies are not kept. */
      const stash = () => {
        const s = get()
        const p = s.project
        if (p.isDemo || p.test) return
        if (!p.sources.length && !p.evidence.length && !p.insights.length && !p.log.length) return
        const id = p.id || uid('p')
        set({ archive: [{ ...p, id, updatedAt: p.updatedAt || Date.now() }, ...s.archive.filter((x) => x.id !== id)] })
      }
      const T = () => dict[get().lang].log
      const log = (actor: Origin, text: string, target?: LogEntry['target']) =>
        patch((p) => ({ log: [{ id: uid('l'), at: Date.now(), actor, text, target }, ...p.log].slice(0, 500) }))
      const markDecided = (id: string) => {
        const t = get().project.test
        if (t && !t.finishedAt && !t.decided[id]) patch((p) => ({ test: { ...p.test!, decided: { ...p.test!.decided, [id]: Date.now() } } }))
      }
      const q = () => (get().lang === 'zh' ? ['“', '”'] : ['"', '"'])

      return {
        lang: defaultLang(),
        setLang: (lang) => set((s) => ({ lang, project: s.project.isDemo ? demoProject(lang) : s.project.test && !Object.keys(s.project.test.opened).length ? testProject(lang) : s.project, reviewed: s.project.isDemo ? [] : s.reviewed })),
        project: demoProject(defaultLang()),
        archive: [],
        tourDone: false,
        setTourDone: (tourDone) => set({ tourDone }),
        openStudy: (id) => {
          const target = get().archive.find((x) => x.id === id)
          if (!target) return
          stash()
          set((s) => ({ project: target, archive: s.archive.filter((x) => x.id !== id), reviewed: [], nav: { view: 'overview' } }))
        },
        deleteStudy: (id) => set((s) => ({ archive: s.archive.filter((x) => x.id !== id) })),
        settings: { provider: 'anthropic', apiKey: '', model: 'claude-sonnet-5-5' },
        nav: { view: 'overview' },
        reviewed: [],

        go: (nav) => set({ nav }),
        setProgress: (progress) => set({ progress }),
        notify: (text, tone = 'ok', action) => set({ notice: text ? { text, tone, action } : undefined }),
        setSettings: (s) => set((st) => ({ settings: { ...st.settings, ...s } })),
        loadDemo: () => { stash(); set((s) => ({ project: demoProject(s.lang), reviewed: [], nav: { view: 'overview' } })) },
        startEmpty: (name, question) => {
          stash()
          set((s) => ({ project: { ...emptyProject(s.lang), id: uid('p'), updatedAt: Date.now(), ...(name ? { name } : {}), ...(question ? { question } : {}) }, reviewed: [], nav: { view: 'sources' } }))
          if (name) log('researcher', T().newStudy(name))
        },
        renameProject: (name, question) => patch(() => ({ name, question })),
        log,

        addSource: (s) => {
          const id = uid('s')
          patch((p) => ({ sources: [...p.sources, { ...s, id, addedAt: Date.now() }] }))
          log('researcher', T().imported(s.title), { kind: 'source', id })
          return id
        },
        deleteSource: (id) => {
          const p = get().project
          const src = p.sources.find((s) => s.id === id)
          const gone = new Set(p.evidence.filter((e) => e.sourceId === id).map((e) => e.id))
          const hit = (i: Insight) => i.supporting.some((x) => gone.has(x)) || i.counter.some((x) => gone.has(x))
          const affected = p.insights.filter((i) => i.status !== 'rejected' && hit(i)).length
          patch((p) => ({
            sources: p.sources.filter((s) => s.id !== id),
            evidence: p.evidence.filter((e) => !gone.has(e.id)),
            intercepted: p.intercepted.filter((x) => x.sourceId !== id),
            themes: p.themes.map((t) => ({ ...t, evidenceIds: t.evidenceIds.filter((x) => !gone.has(x)) })),
            insights: p.insights.map((i) => hit(i)
              ? { ...i, supporting: i.supporting.filter((x) => !gone.has(x)), counter: i.counter.filter((x) => !gone.has(x)), needsReview: i.status === 'rejected' ? undefined : T().affected(src?.title || '') }
              : i),
          }))
          log('researcher', T().removedSource(src?.title || '', gone.size, affected))
        },

        addEvidence: (e) => {
          const id = uid('e')
          patch((p) => ({ evidence: [...p.evidence, { ...e, id }] }))
          if (e.origin === 'researcher') log('researcher', T().addedEv(short(e.quote)), { kind: 'evidence', id })
          return id
        },
        setEvidenceStatus: (id, status) => {
          const e = get().project.evidence.find((x) => x.id === id)
          patch((p) => ({ evidence: p.evidence.map((x) => (x.id === id ? { ...x, status } : x)) }))
          const f = status === 'confirmed' ? T().confirmedEv : status === 'rejected' ? T().rejectedEv : T().reopenedEv
          if (e) log('researcher', f(short(e.quote)), { kind: 'evidence', id })
        },
        confirmAllInSource: (sourceId) => {
          const p = get().project
          const ids = new Set(p.evidence.filter((e) => e.sourceId === sourceId && e.status === 'suggested').map((e) => e.id))
          if (!ids.size) return
          patch((p) => ({ evidence: p.evidence.map((e) => (ids.has(e.id) ? { ...e, status: 'confirmed' } : e)) }))
          const s = p.sources.find((x) => x.id === sourceId)
          log('researcher', T().bulkEv(ids.size, s?.participant || s?.title || ''), { kind: 'source', id: sourceId })
        },
        setEvidenceNote: (id, note) => {
          patch((p) => ({ evidence: p.evidence.map((x) => (x.id === id ? { ...x, note, status: x.status === 'rejected' ? 'rejected' : 'edited' } : x)) }))
          log('researcher', T().annotated, { kind: 'evidence', id })
        },

        addTheme: (name, evidenceIds = []) => {
          const id = uid('t')
          patch((p) => ({ themes: [...p.themes, { id, name, evidenceIds, origin: 'researcher', status: 'confirmed', locked: false }] }))
          log('researcher', T().createdTheme(name), { kind: 'theme', id })
          return id
        },
        updateTheme: (id, ch) => {
          patch((p) => ({ themes: p.themes.map((t) => (t.id === id ? { ...t, ...ch, status: 'edited' } : t)) }))
          if (ch.name) log('researcher', T().renamedTheme(ch.name), { kind: 'theme', id })
        },
        setThemeStatus: (id, status) => {
          const t = get().project.themes.find((x) => x.id === id)
          patch((p) => ({ themes: p.themes.map((x) => (x.id === id ? { ...x, status } : x)) }))
          if (t) log('researcher', (status === 'confirmed' ? T().confirmedTheme : status === 'rejected' ? T().rejectedTheme : T().reopenedTheme)(t.name), { kind: 'theme', id })
        },
        toggleLock: (id) => {
          const t = get().project.themes.find((x) => x.id === id)
          patch((p) => ({ themes: p.themes.map((x) => (x.id === id ? { ...x, locked: !x.locked } : x)) }))
          if (t) log('researcher', (t.locked ? T().unlocked : T().locked)(t.name), { kind: 'theme', id })
        },
        moveEvidence: (eid, from, to) => {
          if (from === to) return
          patch((p) => ({
            themes: p.themes.map((t) => {
              if (t.id === from) return { ...t, evidenceIds: t.evidenceIds.filter((x) => x !== eid), status: t.status === 'rejected' ? t.status : 'edited' }
              if (t.id === to && !t.evidenceIds.includes(eid)) return { ...t, evidenceIds: [...t.evidenceIds, eid], status: t.status === 'rejected' ? t.status : 'edited' }
              return t
            }),
          }))
          const th = get().project.themes
          const [a, b] = q()
          const name = (id: string | null) => (id ? `${a}${th.find((t) => t.id === id)?.name}${b}` : T().unsorted)
          log('researcher', T().moved(name(from), name(to)), { kind: 'evidence', id: eid })
        },
        mergeTheme: (fromId, intoId) => {
          const th = get().project.themes
          const from = th.find((t) => t.id === fromId)
          const into = th.find((t) => t.id === intoId)
          if (!from || !into) return
          patch((p) => ({
            themes: p.themes.filter((t) => t.id !== fromId).map((t) => (t.id === intoId ? { ...t, evidenceIds: [...new Set([...t.evidenceIds, ...from.evidenceIds])], status: 'edited' } : t)),
            insights: p.insights.map((i) => (i.themeIds.includes(fromId) ? { ...i, themeIds: [...new Set(i.themeIds.map((x) => (x === fromId ? intoId : x)))] } : i)),
          }))
          log('researcher', T().merged(from.name, into.name), { kind: 'theme', id: intoId })
        },
        splitTheme: (themeId, ids, name) => {
          const id = uid('t')
          patch((p) => ({
            themes: [
              ...p.themes.map((t) => (t.id === themeId ? { ...t, evidenceIds: t.evidenceIds.filter((x) => !ids.includes(x)), status: 'edited' as Status } : t)),
              { id, name, evidenceIds: ids, origin: 'researcher', status: 'confirmed', locked: false },
            ],
          }))
          log('researcher', T().split(ids.length, name), { kind: 'theme', id })
        },
        deleteTheme: (id) => {
          const t = get().project.themes.find((x) => x.id === id)
          patch((p) => ({ themes: p.themes.filter((x) => x.id !== id), insights: p.insights.map((i) => ({ ...i, themeIds: i.themeIds.filter((x) => x !== id) })) }))
          if (t) log('researcher', T().deletedTheme(t.name))
        },

        markReviewed: (id) => set((s) => (s.reviewed.includes(id) ? s : { reviewed: [...s.reviewed, id] })),
        setInsightStatus: (id, status, note) => {
          const i = get().project.insights.find((x) => x.id === id)
          patch((p) => ({ insights: p.insights.map((x) => (x.id === id ? { ...x, status, decisionNote: note ?? x.decisionNote, needsReview: status === 'suggested' ? x.needsReview : undefined, investigation: status === 'suggested' ? x.investigation : undefined } : x)) }))
          if (status !== 'suggested') markDecided(id)
          if (!i) return
          if (status === 'confirmed') log('researcher', T().confirmedIn(i.supporting.length, i.counter.length), { kind: 'insight', id })
          else if (status === 'rejected') log('researcher', T().rejectedIn(short(i.statement), note), { kind: 'insight', id })
          else log('researcher', T().reopenedIn(short(i.statement)), { kind: 'insight', id })
        },
        editInsight: (id, statement, reason) => {
          patch((p) => ({
            insights: p.insights.map((x) => {
              if (x.id !== id) return x
              const prevActor: Origin = x.versions?.length || x.status === 'edited' ? 'researcher' : x.origin
              const versions = [...(x.versions || []), { statement: x.statement, at: Date.now(), actor: prevActor }]
              return { ...x, statement, status: 'edited', decisionNote: reason || x.decisionNote, versions, needsReview: undefined, investigation: undefined }
            }),
          }))
          markDecided(id)
          log('researcher', T().rewrote(short(statement), reason), { kind: 'insight', id })
        },
        flipStance: (iid, eid) => {
          patch((p) => ({
            insights: p.insights.map((i) => {
              if (i.id !== iid) return i
              const linkNotes = { ...i.linkNotes }
              delete linkNotes[eid]
              return i.supporting.includes(eid)
                ? { ...i, linkNotes, supporting: i.supporting.filter((x) => x !== eid), counter: [...i.counter, eid] }
                : { ...i, linkNotes, counter: i.counter.filter((x) => x !== eid), supporting: [...i.supporting, eid] }
            }),
          }))
          log('researcher', T().flipped, { kind: 'insight', id: iid })
        },
        unlinkEvidence: (iid, eid) => {
          patch((p) => ({ insights: p.insights.map((i) => {
            if (i.id !== iid) return i
            const linkNotes = { ...i.linkNotes }
            delete linkNotes[eid]
            return { ...i, linkNotes, supporting: i.supporting.filter((x) => x !== eid), counter: i.counter.filter((x) => x !== eid) }
          }) }))
          log('researcher', T().unlinked, { kind: 'insight', id: iid })
        },

        addInsight: (statement, themeIds, explicit) => {
          const id = uid('i')
          const p = get().project
          const ok = new Set(p.evidence.filter((e) => e.status === 'confirmed' || e.status === 'edited').map((e) => e.id))
          const supporting = explicit ?? [...new Set(p.themes.filter((t) => themeIds.includes(t.id)).flatMap((t) => t.evidenceIds).filter((x) => ok.has(x)))]
          patch((p) => ({ insights: [...p.insights, { id, statement, themeIds, supporting, counter: [], origin: 'researcher', status: 'confirmed' }] }))
          log('researcher', T().addedIn(short(statement)), { kind: 'insight', id })
          return id
        },
        linkEvidence: (iid, eid, stance) => {
          patch((p) => ({
            insights: p.insights.map((i) => {
              if (i.id !== iid) return i
              const supporting = i.supporting.filter((x) => x !== eid)
              const counter = i.counter.filter((x) => x !== eid)
              return stance === 'support' ? { ...i, supporting: [...supporting, eid], counter } : { ...i, supporting, counter: [...counter, eid] }
            }),
          }))
          log('researcher', T().linked, { kind: 'insight', id: iid })
        },
        setInvestigation: (id, note) => {
          const i = get().project.insights.find((x) => x.id === id)
          patch((p) => ({ insights: p.insights.map((x) => (x.id === id ? { ...x, investigation: note === undefined ? undefined : { note, at: Date.now() } } : x)) }))
          if (!i) return
          if (note === undefined) log('researcher', T().resumed(short(i.statement)), { kind: 'insight', id })
          else { log('researcher', T().parked(short(i.statement), note), { kind: 'insight', id }); markDecided(id) }
        },
        startTest: () => { stash(); set((s) => ({ project: testProject(s.lang), reviewed: [], nav: { view: 'workspace' } })) },
        finishTest: () => patch((p) => (p.test ? { test: { ...p.test, finishedAt: Date.now() } } : {})),
        trackOpen: (id) => {
          const t = get().project.test
          if (t && !t.finishedAt && !t.opened[id]) patch((p) => ({ test: { ...p.test!, opened: { ...p.test!.opened, [id]: Date.now() } } }))
        },
        trackLocate: (id) => {
          const t = get().project.test
          if (t && !t.finishedAt && t.opened[id] && !t.located[id]) patch((p) => ({ test: { ...p.test!, located: { ...p.test!.located, [id]: Date.now() } } }))
        },
        setClues: (clues) => patch(() => ({ clues })),
        addOpportunityFromClue: (statement, evidenceIds) => {
          if (get().project.opportunities.some((o) => o.statement === statement)) return
          patch((p) => ({ opportunities: [...p.opportunities, { id: uid('o'), statement, insightIds: [], evidenceIds, origin: 'ai', status: 'suggested', isNew: true }] }))
          log('researcher', T().keptClue(short(statement)))
        },
        confirmInsights: (ids) => {
          if (!ids.length) return
          const set_ = new Set(ids)
          patch((p) => ({ insights: p.insights.map((x) => (set_.has(x.id) ? { ...x, status: 'confirmed', isNew: false, investigation: undefined } : x)) }))
          ids.forEach(markDecided)
          log('researcher', T().bulkIn(ids.length))
        },
        confirmOpportunities: (ids) => {
          if (!ids.length) return
          const set_ = new Set(ids)
          patch((p) => ({ opportunities: p.opportunities.map((x) => (set_.has(x.id) ? { ...x, status: 'confirmed', isNew: false } : x)) }))
          log('researcher', T().bulkOpp(ids.length))
        },
        setOpportunityStatus: (id, status) => {
          const o = get().project.opportunities.find((x) => x.id === id)
          patch((p) => ({ opportunities: p.opportunities.map((x) => (x.id === id ? { ...x, status, isNew: false } : x)) }))
          if (o) log('researcher', (status === 'confirmed' ? T().confirmedOpp : status === 'rejected' ? T().rejectedOpp : T().reopenedOpp)(short(o.statement)))
        },
        clearNew: () => patch((p) => ({ themes: p.themes.map((t) => (t.isNew ? { ...t, isNew: false } : t)), insights: p.insights.map((i) => (i.isNew ? { ...i, isNew: false } : i)), opportunities: p.opportunities.map((o) => (o.isNew ? { ...o, isNew: false } : o)), lastRun: undefined })),
        setLastRun: (lastRun) => patch(() => ({ lastRun })),
        replaceAI: (ch) => patch(() => ({ ...ch })),
      }
    },
    {
      name: 'aro-v1',
      version: 6,
      partialize: (s) => ({ project: s.project, settings: s.settings, lang: s.lang, archive: s.archive, tourDone: s.tourDone }),
      migrate: (old, version) => {
        let st = old as { project: Project; settings: Settings; lang?: Lang; archive?: Project[]; tourDone?: boolean }
        const lang = st.lang || defaultLang()
        if (version < 5) {
          const project = st.project?.isDemo ? demoProject(lang) : { ...st.project, intercepted: st.project?.intercepted || [], opportunities: st.project?.opportunities || [] }
          st = { ...st, lang, project }
        }
        if (version < 6) {
          const p = st.project
          // Someone who already used the tool doesn't need the first-run guide forced on them.
          st = { ...st, archive: [], tourDone: !!p && !p.isDemo, project: p && !p.isDemo && !p.test && !p.id ? { ...p, id: uid('p') } : p }
        }
        return st
      },
    },
  ),
)

/** Distinct participants and sources behind a set of evidence ids. */
export function coverage(p: Project, ids: string[]) {
  const ev = ids.map((id) => p.evidence.find((e) => e.id === id)).filter(Boolean) as Evidence[]
  const srcs = new Set(ev.map((e) => e.sourceId))
  const people = new Set(ev.map((e) => p.sources.find((s) => s.id === e.sourceId)?.participant).filter(Boolean))
  const totalPeople = new Set(p.sources.map((s) => s.participant).filter(Boolean)).size
  return { quotes: ev.length, sources: srcs.size, people: people.size, totalPeople, sourceIds: [...srcs] }
}

/** "Interview ×2, Paper ×1" for a set of sources. */
export function typeSummary(p: Project, sourceIds: string[], T: Dict) {
  const counts = new Map<SourceType, number>()
  for (const id of sourceIds) {
    const s = p.sources.find((x) => x.id === id)
    if (s) counts.set(s.type, (counts.get(s.type) || 0) + 1)
  }
  return [...counts].map(([type, n]) => T.workspace.typeCount(T.type[type], n)).join(T.workspace.listSep)
}

/** Flags that call for human attention on an insight. */
export function flags(p: Project, i: Insight) {
  const sup = coverage(p, i.supporting)
  const con = coverage(p, i.counter)
  return {
    single: sup.totalPeople > 1 && sup.people <= 1,
    disagreement: i.counter.length > 0 && (con.people >= 2 || i.counter.length >= i.supporting.length),
    needsReview: !!i.needsReview,
  }
}

/** Where a piece of evidence is used: the bidirectional half of the trace. */
export function usage(p: Project, evidenceId: string) {
  return {
    themes: p.themes.filter((t) => t.evidenceIds.includes(evidenceId)),
    supports: p.insights.filter((i) => i.supporting.includes(evidenceId)),
    challenges: p.insights.filter((i) => i.counter.includes(evidenceId)),
  }
}

/** Current UI strings. */
export const useT = () => dict[useStore((s) => s.lang)]
export const getT = () => dict[useStore.getState().lang]

/** The six-step flow and how much is left to review in each step. */
export const STEPS = ['sources', 'evidence', 'themes', 'workspace', 'validate', 'export'] as const
export type Step = (typeof STEPS)[number]

export function pendingFor(p: Project, step: Step) {
  switch (step) {
    case 'sources': return 0
    case 'evidence': return p.evidence.filter((e) => e.status === 'suggested').length
    case 'themes': return p.themes.filter((t) => t.status === 'suggested').length
    case 'workspace': return p.insights.filter((i) => i.status === 'suggested').length + p.opportunities.filter((o) => o.status === 'suggested').length
    case 'validate': return p.insights.filter((i) => i.status !== 'rejected' && (i.status === 'suggested' || i.needsReview || !supported(i))).length
    case 'export': return 0
  }
}

export const supported = (i: Insight) => i.supporting.length > 0
export const decidedInsights = (p: Project) => p.insights.filter((i) => i.status === 'confirmed' || i.status === 'edited')

/** Whether a step has real output, not just an absence of drafts. */
export function stepEmpty(p: Project, step: Step) {
  switch (step) {
    case 'sources': return !p.sources.length
    case 'evidence': return !p.evidence.some((e) => e.status !== 'rejected')
    case 'themes': return !p.themes.some((t) => t.status !== 'rejected' && t.evidenceIds.length)
    case 'workspace': return !p.insights.length
    case 'validate': return !p.insights.length
    case 'export': return !decidedInsights(p).some(supported)
  }
}

export function stepDone(p: Project, step: Step) {
  if (stepEmpty(p, step)) return false
  switch (step) {
    case 'sources': return true
    case 'evidence': return pendingFor(p, 'evidence') === 0 && p.evidence.some((e) => e.status === 'confirmed' || e.status === 'edited')
    case 'themes': return pendingFor(p, 'themes') === 0
    case 'workspace': return pendingFor(p, 'workspace') === 0 && decidedInsights(p).some(supported)
    case 'validate': return pendingFor(p, 'validate') === 0 && decidedInsights(p).length > 0 && decidedInsights(p).every(supported)
    case 'export': return false
  }
}

/** Short label for where a quote came from: the person, else the citation, else the title. */
export const sourceLabel = (s?: Source) => (s ? s.participant || s.citation || s.title : '')
/** "Paper · Chen & Li, 2024" */
export const sourceMeta = (s: Source, T: Dict) => [T.type[s.type], s.participant, s.citation].filter(Boolean).join(' · ')

/** Where a quote sits in its source: a PDF page if the text has page markers, otherwise a paragraph number. */
export function locator(s: Source | undefined, quote: string, T: Dict) {
  if (!s) return ''
  const at = s.content.indexOf(quote)
  if (at < 0) return ''
  const before = s.content.slice(0, at)
  const pages = [...before.matchAll(/\[Page (\d+)\]/g)]
  if (pages.length) return T.loc.page(Number(pages[pages.length - 1][1]))
  const done = before.split('\n').slice(0, -1).filter((x) => x.trim()).length
  return T.loc.para(done + 1)
}

/** An AI draft that can be confirmed in one click: it has support and nothing that calls for a closer look. */
export function quickConfirmable(p: Project, i: Insight) {
  if (i.status !== 'suggested' || !i.supporting.length || i.investigation || i.needsReview) return false
  const f = flags(p, i)
  return !f.single && !f.disagreement
}
