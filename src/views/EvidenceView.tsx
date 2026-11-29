import { BookOpenText, CheckCheck, ChevronDown, Compass, Pencil, Plus, ShieldX, Wand2, X } from 'lucide-react'
import type { useAI } from '../ai/useAI'
import { BridgeDialog } from '../components/BridgeDialog'
import { keywords } from '../lib/keywords'
import { useMemo, useState } from 'react'
import { EvidenceCard } from '../components/EvidenceCard'
import { StepGuide } from '../components/Flow'
import { ReaderDialog } from '../components/ReaderDialog'
import { Button, Empty, SourceIcon, cx } from '../components/ui'
import { useStore, useT } from '../store'
import type { Status } from '../types'

type Filter = 'review' | 'decided' | 'rejected' | 'all'
const FILTERS: Array<{ id: Filter; match: (s: Status) => boolean }> = [
  { id: 'review', match: (s) => s === 'suggested' },
  { id: 'decided', match: (s) => s === 'confirmed' || s === 'edited' },
  { id: 'rejected', match: (s) => s === 'rejected' },
  { id: 'all', match: () => true },
]

type Filter2 = { label: string; ids: Set<string> } | null

/** Optional leads while collecting evidence: local recurring words, plus AI keywords and early opportunities. */
function Explore({ ai, onFilter }: { ai: ReturnType<typeof useAI>; onFilter: (f: Filter2) => void }) {
  const { project: p, lang, settings, progress, addOpportunityFromClue } = useStore()
  const T = useT()
  const t = T.explore
  const [open, setOpen] = useState(false)
  const [bridge, setBridge] = useState(false)
  const live = p.evidence.filter((e) => e.status !== 'rejected')
  const local = useMemo(() => keywords(live, lang), [live, lang])
  const clues = p.clues
  const kept = new Set(p.opportunities.map((o) => o.statement))
  const chip = 'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12.5px] hover:border-ink hover:text-ink'
  return (
    <section className="mb-5 rounded-xl border border-line bg-white">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <Compass size={17} className="shrink-0 text-ink" />
        <span className="flex-1">
          <span className="text-[13px] font-semibold">{t.title}</span> <span className="ml-1 rounded-full bg-graphite-soft px-1.5 py-0.5 text-[10px] text-muted">{t.optional}</span>
          <span className="block text-xs text-muted">{t.hint}</span>
        </span>
        <ChevronDown size={15} className={cx('text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="grid gap-5 border-t border-line p-4 lg:grid-cols-2">
          <div>
            <h3 className="text-[13px] font-semibold">{t.local}</h3>
            <p className="mb-2 text-xs text-muted">{t.localHint}</p>
            {!local.length ? <p className="text-xs text-muted">{t.localNone}</p> : (
              <div className="flex flex-wrap gap-1.5">
                {local.map((k) => (
                  <button key={k.term} onClick={() => onFilter({ label: k.term, ids: new Set(k.evidenceIds) })} className={cx(chip, 'border-line')}>
                    {k.term}<span className="text-[11px] text-muted tabular-nums">{k.evidenceIds.length}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-semibold">{t.ai}</h3>
                <p className="mb-2 text-xs text-muted">{t.aiHint}</p>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="primary" disabled={!!progress || !live.length} onClick={() => (settings.apiKey ? ai.clues() : setBridge(true))}><Wand2 size={13} />{clues ? t.rerun : t.run}</Button>
                {settings.apiKey && <Button size="sm" variant="ghost" disabled={!live.length} onClick={() => setBridge(true)}>{t.chat}</Button>}
              </div>
            </div>
            {clues && (
              <div className="space-y-3">
                <p className="flex items-center gap-1 text-[11px] text-graphite"><Pencil size={10} />{t.aiTag}</p>
                <div>
                  <p className="mb-1.5 text-xs font-medium">{t.keywords}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {clues.keywords.map((k) => (
                      <button key={k.term} title={k.why} onClick={() => onFilter({ label: k.term, ids: new Set(k.evidenceIds) })} className={cx(chip, 'border-dashed border-graphite/50')}>
                        {k.term}<span className="text-[11px] text-muted tabular-nums">{k.evidenceIds.length}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-medium">{t.opps}</p>
                  <ul className="space-y-1.5">
                    {clues.opportunities.map((o) => (
                      <li key={o.statement} className="pencil rounded-lg p-2.5">
                        <p className="quote text-[14px] leading-snug">{o.statement}</p>
                        {o.why && <p className="mt-0.5 text-[11.5px] text-graphite">{o.why}</p>}
                        <div className="mt-1.5 flex items-center gap-2">
                          <button onClick={() => onFilter({ label: o.statement.slice(0, 18) + '…', ids: new Set(o.evidenceIds) })} className="text-xs text-muted underline decoration-line underline-offset-2 hover:text-ink">{t.quotes(o.evidenceIds.length)}</button>
                          <span className="ml-auto" />
                          {kept.has(o.statement)
                            ? <span className="text-xs text-ink">{t.kept}</span>
                            : <Button size="sm" variant="outline" onClick={() => addOpportunityFromClue(o.statement, o.evidenceIds)}><Plus size={12} />{t.keep}</Button>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {bridge && <BridgeDialog task="clues" onClose={() => setBridge(false)} />}
    </section>
  )
}

function Intercepted() {
  const p = useStore((s) => s.project)
  const t = useT().evidence
  const [open, setOpen] = useState(false)
  if (!p.intercepted.length) return null
  return (
    <section className="mb-6 rounded-xl border border-counter/25 bg-white">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
        <ShieldX size={18} className="mt-0.5 shrink-0 text-counter" />
        <span className="flex-1">
          <span className="block text-[13px] font-semibold">{t.interceptedT} <span className="font-normal text-muted">{p.intercepted.length}</span></span>
          <span className="mt-0.5 block text-[13px] text-muted">{t.interceptedB(p.intercepted.length)}</span>
        </span>
        <span className="text-xs text-ink">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul className="space-y-2 border-t border-line p-4">
          {p.intercepted.map((x) => {
            const s = p.sources.find((y) => y.id === x.sourceId)
            return (
              <li key={x.id} className="rounded-lg bg-counter-soft/60 p-3">
                <p className="quote text-[14px] text-muted line-through decoration-counter/50">“{x.quote}”</p>
                <p className="mt-1 text-xs text-counter">{t.interceptedReason} · {s?.title}</p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function EvidenceView({ ai }: { ai: ReturnType<typeof useAI> }) {
  const { project: p, confirmAllInSource } = useStore()
  const T = useT()
  const t = T.evidence
  const [reading, setReading] = useState<string | null>(null)
  const [focus, setFocus] = useState<Filter2>(null)
  const toReview = p.evidence.filter((e) => e.status === 'suggested').length
  const [filter, setFilter] = useState<Filter>(toReview ? 'review' : 'all')
  const f0 = FILTERS.find((x) => x.id === filter)!
  const f = { ...f0, match: (st: Status, id?: string) => f0.match(st) && (!focus || (id ? focus.ids.has(id) : true)) }

  return (
    <>
      <StepGuide step="evidence" />
      {reading && <ReaderDialog sourceId={reading} onClose={() => setReading(null)} />}
      {p.sources.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-white px-4 py-3">
          <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] font-medium"><BookOpenText size={14} />{T.reader.open}</span>
          {p.sources.map((s) => (
            <button key={s.id} onClick={() => setReading(s.id)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[13px] hover:border-ink hover:text-ink">
              <SourceIcon type={s.type} size={12} />{s.title}
            </button>
          ))}
        </div>
      )}
      <Explore ai={ai} onFilter={(f) => { setFocus(f); setFilter('all') }} />
      {focus && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-ink-soft px-3 py-2 text-[13px] text-ink">
          <span className="flex-1">{T.explore.filtering(focus.label)}</span>
          <button onClick={() => setFocus(null)} className="inline-flex items-center gap-1 text-xs underline underline-offset-2"><X size={12} />{T.explore.clear}</button>
        </div>
      )}
      <Intercepted />
      <div role="tablist" className="mb-5 flex flex-wrap gap-1.5">
        {FILTERS.map((x) => (
          <button key={x.id} role="tab" aria-selected={filter === x.id} onClick={() => setFilter(x.id)}
            className={cx('rounded-full border px-3 py-1 text-[13px]', filter === x.id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted hover:text-text')}>
            {t[x.id]} <span className="tabular-nums opacity-70">{p.evidence.filter((e) => x.match(e.status)).length}</span>
          </button>
        ))}
      </div>

      {p.evidence.filter((e) => f.match(e.status, e.id)).length === 0 ? (
        <Empty title={filter === 'review' ? t.allDoneT : t.noneT} body={filter === 'review' ? t.allDoneB : t.noneB}
 />
      ) : (
        <div className="space-y-8">
          {p.sources.map((s) => {
            const list = p.evidence.filter((e) => e.sourceId === s.id && f.match(e.status, e.id))
            if (!list.length) return null
            const drafts = list.filter((e) => e.status === 'suggested').length
            return (
              <section key={s.id}>
                <div className="mb-3 flex items-center gap-3">
                  <button onClick={() => setReading(s.id)} className="flex items-center gap-2 text-left text-[13px] font-semibold hover:text-ink">
                    <SourceIcon type={s.type} /> {s.title}{(s.participant || s.citation) && <span className="font-normal text-muted">{s.participant || s.citation}</span>} <span className="font-normal text-muted">{list.length}</span>
                  </button>
                  <Button size="sm" variant="ghost" onClick={() => setReading(s.id)}><BookOpenText size={13} />{T.reader.open}</Button>
                  {drafts > 1 && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => confirmAllInSource(s.id)}><CheckCheck size={14} />{t.confirmAll(drafts)}</Button>}
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {list.map((e) => <EvidenceCard key={e.id} e={e} />)}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
