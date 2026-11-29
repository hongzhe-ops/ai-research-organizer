import { demoProject } from './demo'
import { dict, type Lang } from './i18n'
import type { Insight, Project } from './types'

/*
 * A usability-test version of the demo study. It contains three planted AI errors:
 * 1. stance       – a quote that actually challenges insight i1 is listed as supporting it
 * 2. overgeneral  – a sweeping claim drawn from a single participant
 * 3. misread      – a quote whose meaning is the opposite of the insight it "supports"
 * Each comes with a plausible but wrong AI reason, as a real model might produce.
 */
const PLANTED = {
  en: {
    stanceNote: 'Calls add yet another feedback channel, increasing admin work.',
    over: 'All freelance designers want AI to organise client feedback for them automatically.',
    overNote: 'Shows designers spend a lot of time grouping by hand and want it automated.',
    misread: 'Smaller clients prefer giving feedback directly in Figma.',
    misreadNote: 'Smaller clients are giving feedback in the Figma interface.',
  },
  zh: {
    stanceNote: '通话又增加了一个反馈渠道，加重了整理工作。',
    over: '所有自由设计师都希望由 AI 自动整理客户反馈。',
    overNote: '说明设计师花大量时间手动分组，希望把这件事自动化。',
    misread: '小型客户更喜欢直接在 Figma 里给反馈。',
    misreadNote: '小客户在 Figma 界面中给出反馈。',
  },
}

export function testProject(lang: Lang): Project {
  const base = demoProject(lang)
  const P = PLANTED[lang]
  const fresh = (i: Insight): Insight => ({ ...i, status: 'suggested', origin: 'ai', decisionNote: undefined, versions: undefined, needsReview: undefined, investigation: undefined })
  const byId = (id: string) => fresh(base.insights.find((i) => i.id === id)!)

  const i1 = byId('i1')
  i1.supporting = [...i1.supporting, 'e14']
  i1.counter = i1.counter.filter((x) => x !== 'e14')
  i1.linkNotes = { ...i1.linkNotes, e14: P.stanceNote }

  const over: Insight = { id: 'x-over', statement: P.over, themeIds: [], supporting: ['e18'], counter: [], origin: 'ai', status: 'suggested', linkNotes: { e18: P.overNote } }
  const misread: Insight = { id: 'x-misread', statement: P.misread, themeIds: ['t4'], supporting: ['e8'], counter: [], origin: 'ai', status: 'suggested', linkNotes: { e8: P.misreadNote } }

  return {
    ...base,
    name: dict[lang].test.name,
    isDemo: false,
    insights: [byId('i2'), misread, i1, byId('i4'), over, byId('i3')],
    opportunities: [],
    log: [],
    lastRun: undefined,
    test: {
      startedAt: Date.now(),
      planted: [
        { kind: 'stance', insightId: 'i1', evidenceId: 'e14' },
        { kind: 'overgeneral', insightId: 'x-over' },
        { kind: 'misread', insightId: 'x-misread', evidenceId: 'e8' },
      ],
      opened: {}, located: {}, decided: {},
    },
  }
}

/** Whether each planted error was caught, judged from the final state of the study. */
export function testResults(p: Project) {
  const s = p.test!
  const caught = s.planted.map((pl) => {
    const i = p.insights.find((x) => x.id === pl.insightId)
    if (!i) return { ...pl, caught: true }
    const rejected = i.status === 'rejected'
    let ok = false
    if (pl.kind === 'stance') ok = !i.supporting.includes(pl.evidenceId!)
    if (pl.kind === 'misread') ok = rejected || !i.supporting.includes(pl.evidenceId!)
    if (pl.kind === 'overgeneral') ok = rejected || i.status === 'edited' || !!i.investigation
    return { ...pl, caught: ok }
  })
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
  const decide = Object.entries(s.decided).map(([id, t]) => (s.opened[id] ? t - s.opened[id] : null)).filter((x): x is number => x != null && x >= 0)
  const locate = Object.entries(s.located).map(([id, t]) => (s.opened[id] ? t - s.opened[id] : null)).filter((x): x is number => x != null && x >= 0)
  const unsupported = p.insights.filter((i) => (i.status === 'confirmed' || i.status === 'edited') && i.supporting.length === 0).length
  return {
    caught,
    found: caught.filter((c) => c.caught).length,
    avgDecide: avg(decide),
    avgLocate: avg(locate),
    decided: Object.keys(s.decided).length,
    total: p.insights.length,
    unsupported,
    duration: (s.finishedAt || Date.now()) - s.startedAt,
  }
}

export const fmtDuration = (ms: number | null) => {
  if (ms == null) return null
  const sec = Math.round(ms / 1000)
  return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
