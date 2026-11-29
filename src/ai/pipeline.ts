import { locate } from '../lib/text'
import { getT, uid } from '../store'
import type { Clues, Evidence, Insight, Intercepted, Opportunity, Project, Settings, Source, Theme } from '../types'
import { complete, parseJSON } from './llm'

const MAX_SOURCE_CHARS = 40_000
const langRule = () => `\nWrite every rationale, name, description and statement in ${getT().ai.outLang}. Quotes must stay exactly as written in the source, in its original language.`

/* ---------- 1. Evidence extraction ---------- */

const EXTRACT_SYSTEM = `You help a researcher find evidence in research material of any kind: interviews, observation notes, paper or report excerpts, survey answers, user reviews, articles or notes.
Return only quotes copied character-for-character from the source. Never paraphrase, merge or fix grammar.
For first-hand material, choose passages that reveal behaviour, needs, pain points, workarounds, attitudes or contradictions.
For papers, reports and articles, choose findings, claims, figures and limitations that bear on the research question.
Skip interviewer questions, headings, references and filler. Each quote should be one to three sentences.
Reply with JSON only: [{"quote": "...", "rationale": "why this matters, max 15 words"}]`

export async function extractEvidence(settings: Settings, project: Project, source: Source, signal?: AbortSignal) {
  const user = `Research question: ${project.question || 'not specified'}
Source: ${source.title} [type: ${source.type}]${source.participant ? ` (participant: ${source.participant})` : ''}${source.citation ? ` (${source.citation})` : ''}

<source>
${source.content.slice(0, MAX_SOURCE_CHARS)}
</source>

Extract 4 to 12 evidence quotes.`
  const raw = parseJSON<Array<{ quote: string; rationale?: string }>>(await complete(settings, EXTRACT_SYSTEM + langRule(), user, signal))
  const existing = new Set(project.evidence.filter((e) => e.sourceId === source.id).map((e) => e.quote))
  const kept: Evidence[] = []
  const blocked: Intercepted[] = []
  for (const r of Array.isArray(raw) ? raw : []) {
    if (!r?.quote) continue
    // Provenance check: a quote that is not in the source is never shown as evidence.
    const hit = locate(source.content, r.quote)
    if (!hit) { blocked.push({ id: uid('x'), sourceId: source.id, quote: r.quote, at: Date.now() }); continue }
    if (existing.has(hit.text)) continue
    existing.add(hit.text)
    kept.push({ id: uid('e'), sourceId: source.id, quote: hit.text, rationale: r.rationale, origin: 'ai', status: 'suggested' })
  }
  return { kept, blocked }
}

/* ---------- 2. Theme clustering ---------- */

const CLUSTER_SYSTEM = `You help a qualitative researcher group evidence into themes, like an affinity map.
A theme names a pattern in plain language (max 9 words) and is supported by at least two quotes where possible.
Give each new theme a one-sentence reason explaining what the quotes have in common.
Some themes are fixed by the researcher: never rename, split or remove them, but you may suggest new quotes for them.
Only use evidence ids that are given to you. A quote may belong to more than one theme. Quotes that fit nowhere can stay unsorted.
Reply with JSON only:
{"fixed": [{"id": "theme id", "add": ["evidence ids"]}], "new": [{"name": "...", "description": "why these quotes belong together, one sentence", "evidenceIds": ["..."]}]}`

export interface Prompt { system: string; user: string }

export function clusterPrompt(project: Project): Prompt {
  const ev = project.evidence.filter((e) => e.status !== 'rejected')
  const fixed = project.themes.filter((t) => t.locked || t.status === 'confirmed' || t.status === 'edited')
  const user = `Research question: ${project.question || 'not specified'}

Fixed themes:
${fixed.map((t) => `- ${t.id}: ${t.name} (has ${t.evidenceIds.join(', ') || 'no quotes'})`).join('\n') || 'none'}

Themes the researcher rejected (never propose these again):
${project.themes.filter((t) => t.status === 'rejected').map((t) => `- ${t.name}`).join('\n') || 'none'}

Evidence:
${ev.map((e) => `- ${e.id}: "${e.quote}"`).join('\n')}

Propose new themes for the evidence that is not covered by fixed themes.`
  return { system: CLUSTER_SYSTEM + langRule(), user }
}

export function applyCluster(project: Project, reply: string) {
  const raw = parseJSON<{ fixed?: Array<{ id: string; add?: string[] }>; new?: Array<{ name: string; description?: string; evidenceIds?: string[] }> }>(reply)
  const ev = project.evidence.filter((e) => e.status !== 'rejected')
  const fixed = project.themes.filter((t) => t.locked || t.status === 'confirmed' || t.status === 'edited')
  const valid = new Set(ev.map((e) => e.id))
  const keep = (ids?: string[]) => [...new Set((ids || []).filter((x) => valid.has(x)))]
  const themes: Theme[] = project.themes
    .filter((t) => fixed.includes(t) || t.status === 'rejected')
    .map((t) => {
      // Locked themes are never touched. Other kept themes may receive suggestions.
      if (t.locked || t.status === 'rejected') return t
      const add = keep(raw.fixed?.find((f) => f.id === t.id)?.add).filter((x) => !t.evidenceIds.includes(x))
      return add.length ? { ...t, evidenceIds: [...t.evidenceIds, ...add] } : t
    })
  for (const n of raw.new || []) {
    const ids = keep(n.evidenceIds)
    if (!n.name || !ids.length) continue
    themes.push({ id: uid('t'), name: n.name, description: n.description, evidenceIds: ids, origin: 'ai', status: 'suggested', locked: false, isNew: true })
  }
  const added = themes.filter((t) => t.isNew).length
  const replaced = project.themes.filter((t) => t.status === 'suggested' && !fixed.includes(t)).length
  return { themes, added, kept: fixed.length, replaced }
}

export async function clusterThemes(settings: Settings, project: Project, signal?: AbortSignal) {
  const pr = clusterPrompt(project)
  return applyCluster(project, await complete(settings, pr.system, pr.user, signal))
}

/* ---------- 3. Synthesis: key points, insights and opportunities ---------- */

const SYNTH_SYSTEM = `You help a qualitative researcher synthesise evidence into key points, insights and design opportunities.
1. Key points: for each theme, summarise in one or two sentences what its quotes say together. Stay close to the evidence.
2. Insights: an insight explains what the evidence reveals and why it matters (max 30 words). It is not a restated theme or a bare observation.
   For every insight list the evidence that supports it AND any evidence that challenges, limits or contradicts it. Actively look for counter-evidence.
   Do not overstate: if only one participant or one source says something, say so in the wording.
   Each quote is labelled with its source type. Distinguish first-hand evidence (interviews, observation, surveys, reviews) from secondary evidence (papers, articles), and do not present a single paper's claim as what users do.
   Give a reason for every supporting and counter id, based only on what the quote actually says.
3. Opportunities: phrase each as "How might we…" and base it on one or more insights, referenced by their position in your insights list (0, 1, 2…) or by an existing insight id.
Only use ids that are given to you. Reply with JSON only:
{"themes": [{"id": "theme id", "summary": "..."}],
 "insights": [{"statement": "...", "themeIds": ["..."], "supporting": ["evidence ids"], "counter": ["evidence ids"], "reasons": {"evidence id": "max 15 words"}}],
 "opportunities": [{"statement": "How might we ...", "basedOn": [0]}]}`

export function synthesisPrompt(project: Project): Prompt {
  const ev = project.evidence.filter((e) => e.status !== 'rejected')
  const themes = project.themes.filter((t) => t.status !== 'rejected')
  const kept = project.insights.filter((i) => i.status !== 'suggested')
  const who = (e: Evidence) => { const s = project.sources.find((x) => x.id === e.sourceId); return s ? `${s.type}: ${s.participant || s.citation || s.title}` : '' }
  const user = `Research question: ${project.question || 'not specified'}

Themes:
${themes.map((t) => `- ${t.id}: ${t.name} -> ${t.evidenceIds.join(', ')}`).join('\n') || 'none yet (work from the evidence directly)'}

Evidence:
${ev.map((e) => `- ${e.id} [${who(e)}]: "${e.quote}"`).join('\n')}

Insights the researcher already decided on (do not repeat these; you may base opportunities on them by id):
${kept.filter((i) => i.status !== 'rejected').map((i) => `- ${i.id}: ${i.statement}`).join('\n') || 'none'}

Write key points for every theme, draft 3 to 6 new insights, and suggest 2 to 4 opportunities.`
  return { system: SYNTH_SYSTEM + langRule(), user }
}

type SynthReply = {
  themes?: Array<{ id: string; summary?: string }>
  insights?: Array<{ statement: string; themeIds?: string[]; supporting?: string[]; counter?: string[]; reasons?: Record<string, string> }>
  opportunities?: Array<{ statement: string; basedOn?: Array<number | string> }>
}

export function applySynthesis(project: Project, reply: string) {
  const parsed = parseJSON<SynthReply | SynthReply['insights']>(reply)
  const raw: SynthReply = Array.isArray(parsed) ? { insights: parsed } : parsed || {}
  const ev = project.evidence.filter((e) => e.status !== 'rejected')
  const validE = new Set(ev.map((e) => e.id))
  const validT = new Set(project.themes.filter((t) => t.status !== 'rejected').map((t) => t.id))
  const kept = project.insights.filter((i) => i.status !== 'suggested')

  // Key points: only for themes that exist; never overwrite a locked theme's summary.
  let summaries = 0
  const themes = project.themes.map((t) => {
    const s = raw.themes?.find((x) => x.id === t.id)?.summary
    if (!s || !validT.has(t.id) || t.locked) return t
    summaries++
    return { ...t, summary: s }
  })

  // Insights: each must rest on at least one real quote.
  const fresh: Insight[] = []
  const indexToId = new Map<number, string>()
  ;(raw.insights || []).forEach((r, k) => {
    const supporting = [...new Set((r.supporting || []).filter((x) => validE.has(x)))]
    if (!r.statement || !supporting.length) return
    const counter = [...new Set((r.counter || []).filter((x) => validE.has(x) && !supporting.includes(x)))]
    const linkNotes = Object.fromEntries(Object.entries(r.reasons || {}).filter(([id, v]) => (supporting.includes(id) || counter.includes(id)) && typeof v === 'string'))
    const id = uid('i')
    indexToId.set(k, id)
    fresh.push({ id, statement: r.statement, themeIds: (r.themeIds || []).filter((x) => validT.has(x)), supporting, counter, linkNotes, origin: 'ai', status: 'suggested', isNew: true })
  })

  // Opportunities: each must point at an insight that exists.
  const keptIds = new Set(kept.filter((i) => i.status !== 'rejected').map((i) => i.id))
  // Keep decided opportunities and early leads the researcher chose to keep from step 02.
  const keptOpps = project.opportunities.filter((o) => o.status !== 'suggested' || (!o.insightIds.length && !!o.evidenceIds?.length))
  const freshOpps: Opportunity[] = []
  for (const o of raw.opportunities || []) {
    const ids = [...new Set((o.basedOn || []).map((b) => (typeof b === 'number' ? indexToId.get(b) : keptIds.has(b) ? b : undefined)).filter(Boolean) as string[])]
    if (!o.statement || !ids.length) continue
    freshOpps.push({ id: uid('o'), statement: o.statement, insightIds: ids, origin: 'ai', status: 'suggested', isNew: true })
  }

  return {
    themes, summaries,
    insights: [...kept, ...fresh], added: fresh.length, kept: kept.filter((i) => i.status !== 'rejected').length,
    replaced: project.insights.filter((i) => i.status === 'suggested').length,
    opportunities: [...keptOpps, ...freshOpps], oppAdded: freshOpps.length,
  }
}

export async function synthesizeInsights(settings: Settings, project: Project, signal?: AbortSignal) {
  const pr = synthesisPrompt(project)
  return applySynthesis(project, await complete(settings, pr.system, pr.user, signal))
}

/* ---------- Optional leads in step 02: keywords and early opportunities ---------- */

const CLUES_SYSTEM = `You help a researcher explore evidence early, before themes exist.
Suggest keywords: recurring concepts, tensions or terms worth tracking (max 4 words each), each with the quotes where it appears.
Suggest early opportunities phrased as "How might we…", each grounded in specific quotes. Prefer ones the researcher might not see at first glance.
For both, add a one-line reason (max 15 words) based only on what the quotes say.
Only use evidence ids that are given to you. Reply with JSON only:
{"keywords": [{"term": "...", "why": "...", "evidenceIds": ["..."]}], "opportunities": [{"statement": "How might we ...", "why": "...", "evidenceIds": ["..."]}]}`

export function cluesPrompt(project: Project): Prompt {
  const ev = project.evidence.filter((e) => e.status !== 'rejected')
  const user = `Research question: ${project.question || 'not specified'}

Evidence:
${ev.map((e) => `- ${e.id}: "${e.quote}"`).join('\n')}

Suggest 6 to 10 keywords and 3 to 5 early opportunities.`
  return { system: CLUES_SYSTEM + langRule(), user }
}

export function applyClues(project: Project, reply: string): Clues {
  const raw = parseJSON<{ keywords?: Array<{ term: string; why?: string; evidenceIds?: string[] }>; opportunities?: Array<{ statement: string; why?: string; evidenceIds?: string[] }> }>(reply)
  const valid = new Set(project.evidence.filter((e) => e.status !== 'rejected').map((e) => e.id))
  const keep = (ids?: string[]) => [...new Set((ids || []).filter((x) => valid.has(x)))]
  return {
    at: Date.now(),
    keywords: (raw.keywords || []).map((k) => ({ term: k.term, why: k.why, evidenceIds: keep(k.evidenceIds) })).filter((k) => k.term && k.evidenceIds.length),
    opportunities: (raw.opportunities || []).map((o) => ({ statement: o.statement, why: o.why, evidenceIds: keep(o.evidenceIds) })).filter((o) => o.statement && o.evidenceIds.length),
  }
}

export async function findClues(settings: Settings, project: Project, signal?: AbortSignal) {
  const pr = cluesPrompt(project)
  return applyClues(project, await complete(settings, pr.system, pr.user, signal))
}

/** One block of text to paste into an AI chat, for people without an API key. */
export const chatPrompt = (p: Prompt) => `${p.system}\n\n---\n\n${p.user}\n\nReply with the JSON only, no explanation.`

/** Guard against drawing insights from too little evidence. */
export function evidenceSufficiency(project: Project) {
  const ev = project.evidence.filter((e) => e.status === 'confirmed' || e.status === 'edited')
  const people = new Set(ev.map((e) => project.sources.find((s) => s.id === e.sourceId)?.participant || e.sourceId))
  return { quotes: ev.length, people: people.size, enough: ev.length >= 6 && people.size >= 2 }
}
