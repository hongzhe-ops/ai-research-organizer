import { AlertTriangle, CheckCheck, CheckCircle2, ChevronDown, CircleDashed, Pencil, Scale, Search, Signature, XCircle } from 'lucide-react'
import { useState } from 'react'
import { StepGuide } from '../components/Flow'
import { Button, StatusChip, cx } from '../components/ui'
import { flags, quickConfirmable, stepDone, useStore, useT } from '../store'
import type { Insight, LogEntry, Origin } from '../types'

type Issue = { tone: 'bad' | 'warn' | 'ok' | 'muted'; icon: typeof Pencil; text: string }

export function ValidateView() {
  const { project: p, go, confirmInsights, setInsightStatus } = useStore()
  const T = useT()
  const t = T.validate
  const W = T.workspace
  const [who, setWho] = useState<Origin | 'all'>('all')
  const [showLog, setShowLog] = useState(false)
  const fmt = new Intl.DateTimeFormat(T.date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  const order = (i: Insight) => (i.status === 'rejected' ? 3 : !i.supporting.length ? 0 : i.status === 'suggested' || i.needsReview ? 1 : 2)
  const rows = [...p.insights].sort((a, b) => order(a) - order(b))
  const issuesOf = (i: Insight): Issue[] => {
    if (i.status === 'rejected') return []
    const f = flags(p, i)
    const out: Issue[] = []
    if (!i.supporting.length) out.push({ tone: 'bad', icon: XCircle, text: t.noSupport })
    if (i.needsReview) out.push({ tone: 'warn', icon: AlertTriangle, text: t.needsReview })
    if (i.investigation) out.push({ tone: 'warn', icon: Search, text: t.parked })
    if (f.single) out.push({ tone: 'warn', icon: AlertTriangle, text: t.single })
    if (f.disagreement) out.push({ tone: 'warn', icon: Scale, text: t.disagreement })
    if (i.status === 'suggested' && !i.investigation) out.push({ tone: 'muted', icon: Pencil, text: t.undecided })
    if (!out.length) out.push({ tone: 'ok', icon: CheckCircle2, text: t.ok })
    return out
  }
  const evDrafts = p.evidence.filter((e) => e.status === 'suggested').length
  const thDrafts = p.themes.filter((x) => x.status === 'suggested').length
  const done = stepDone(p, 'validate')

  const log = p.log.filter((l) => who === 'all' || l.actor === who)
  const open = (target?: LogEntry['target']) => {
    if (!target) return
    if (target.kind === 'insight') go({ view: 'workspace', insightId: target.id })
    else if (target.kind === 'theme') go({ view: 'themes' })
    else if (target.kind === 'source') go({ view: 'workspace', sourceId: target.id })
    else {
      const e = p.evidence.find((x) => x.id === target.id)
      if (e) go({ view: 'workspace', sourceId: e.sourceId, focusEvidenceId: e.id })
    }
  }

  return (
    <>
      <StepGuide step="validate" />

      {!p.insights.length ? (
        <div className="flex gap-3 rounded-xl border border-dashed border-line bg-white p-5">
          <CircleDashed size={18} className="shrink-0 text-graphite" />
          <div><p className="text-[14px] font-semibold">{t.noneT}</p><p className="mt-1 text-[13px] text-muted">{t.noneB}</p>
            <Button className="mt-3" variant="primary" size="sm" onClick={() => go({ view: 'workspace' })}>04 {T.steps.workspace.label}</Button></div>
        </div>
      ) : (
        <section className="rounded-xl border border-line bg-white">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold">{t.checklist}</h2>
              <p className="mt-0.5 text-xs text-muted">{t.checklistSub}</p>
            </div>
            <div className="flex gap-2">
              {p.insights.some((i) => quickConfirmable(p, i)) && <Button size="sm" variant={done ? 'outline' : 'primary'} title={W.bulkHint} onClick={() => confirmInsights(p.insights.filter((i) => quickConfirmable(p, i)).map((i) => i.id))}><CheckCheck size={14} />{W.bulkConfirm(p.insights.filter((i) => quickConfirmable(p, i)).length)}</Button>}
              {done && <Button size="sm" variant="primary" onClick={() => go({ view: 'export' })}><CheckCircle2 size={14} />06 {T.steps.export.label}</Button>}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">{t.colInsight}</th>
                  <th className="px-3 py-2 font-medium">{t.colStatus}</th>
                  <th className="px-3 py-2 text-center font-medium">{t.colSup}</th>
                  <th className="px-3 py-2 text-center font-medium">{t.colCon}</th>
                  <th className="px-3 py-2 font-medium">{t.colIssue}</th>
                  <th className="px-5 py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className={cx('border-b border-line last:border-b-0 align-top', i.status === 'rejected' && 'opacity-55')}>
                    <td className="max-w-[420px] px-5 py-3"><p className={cx('quote text-[14.5px] leading-snug', i.status === 'rejected' && 'line-through')}>{i.statement}</p>
                      {(i.needsReview || i.investigation?.note) && <p className="mt-1 text-xs text-warn">{i.needsReview || i.investigation?.note}</p>}</td>
                    <td className="px-3 py-3"><StatusChip status={i.status} origin={i.origin} /></td>
                    <td className={cx('px-3 py-3 text-center font-semibold tabular-nums', i.supporting.length ? 'text-ink' : 'text-counter')}>{i.supporting.length}</td>
                    <td className="px-3 py-3 text-center tabular-nums text-counter">{i.counter.length || '–'}</td>
                    <td className="px-3 py-3">
                      <ul className="space-y-1">
                        {issuesOf(i).map((x, k) => (
                          <li key={k} className={cx('flex items-center gap-1.5 text-xs whitespace-nowrap', x.tone === 'bad' ? 'font-medium text-counter' : x.tone === 'warn' ? 'text-warn' : x.tone === 'ok' ? 'text-ink' : 'text-graphite')}>
                            <x.icon size={12} />{x.text}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {quickConfirmable(p, i) && <Button size="sm" variant="primary" className="mr-1.5" onClick={() => setInsightStatus(i.id, 'confirmed')}><CheckCircle2 size={12} />{W.quickConfirm}</Button>}
                      <Button size="sm" variant="outline" onClick={() => go({ view: 'workspace', insightId: i.id })}>{t.open}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(evDrafts > 0 || thDrafts > 0) && (
            <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3 text-[13px]">
              {evDrafts > 0 && <button onClick={() => go({ view: 'evidence' })} className="rounded-full border border-dashed border-graphite/60 px-3 py-1 text-graphite hover:text-ink">{t.evDrafts(evDrafts)}</button>}
              {thDrafts > 0 && <button onClick={() => go({ view: 'themes' })} className="rounded-full border border-dashed border-graphite/60 px-3 py-1 text-graphite hover:text-ink">{t.thDrafts(thDrafts)}</button>}
            </div>
          )}
        </section>
      )}

      <section className="mt-6">
        <button onClick={() => setShowLog(!showLog)} aria-expanded={showLog} className="inline-flex items-center gap-1.5 text-[13px] font-semibold hover:text-ink">
          {t.logToggle(p.log.length)} <ChevronDown size={14} className={cx('transition-transform', showLog && 'rotate-180')} />
        </button>
        {showLog && (
          <div className="mt-3 max-w-3xl">
            <p className="mb-3 text-xs text-muted">{t.logSub}</p>
            <div className="mb-4 flex gap-1.5">
              {([['all', t.all], ['ai', t.ai], ['researcher', t.you]] as const).map(([id, label]) => (
                <button key={id} onClick={() => setWho(id)} className={cx('rounded-full border px-3 py-1 text-[13px]', who === id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted')}>{label}</button>
              ))}
            </div>
            {!log.length ? <p className="text-[13px] text-muted">{t.emptyT}</p> : (
              <ol className="relative border-l border-line pl-6">
                {log.slice(0, 80).map((l) => (
                  <li key={l.id} className="relative mb-4">
                    <span className={cx('absolute top-0.5 -left-[35px] flex h-[22px] w-[22px] items-center justify-center rounded-full', l.actor === 'ai' ? 'border border-dashed border-graphite bg-white text-graphite' : 'bg-ink text-white')}>
                      {l.actor === 'ai' ? <Pencil size={11} /> : <Signature size={11} />}
                    </span>
                    <div className="text-xs text-muted">{l.actor === 'ai' ? t.ai : t.you} · {fmt.format(l.at)}</div>
                    {l.target ? <button onClick={() => open(l.target)} className="text-left text-[13px] leading-snug hover:text-ink hover:underline">{l.text}</button> : <p className="text-[13px] leading-snug">{l.text}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>
    </>
  )
}
