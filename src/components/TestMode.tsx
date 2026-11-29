import { CheckCircle2, ClipboardCopy, FlaskConical, RotateCcw, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore, useT } from '../store'
import { fmtDuration, testResults } from '../testkit'
import { Button, Dialog } from './ui'

export function TestIntroDialog({ onClose }: { onClose: () => void }) {
  const t = useT().test
  return (
    <Dialog title={t.introT} onClose={onClose} width={520}>
      <p className="text-[14px] leading-relaxed">{t.introB}</p>
      <div className="mt-5 flex justify-end"><Button variant="primary" onClick={onClose}>{t.go}</Button></div>
    </Dialog>
  )
}

/** Header pill while a test runs: elapsed time and a finish button. */
export function TestBar({ onShowResults }: { onShowResults: () => void }) {
  const { project, finishTest } = useStore()
  const t = useT().test
  const [, tick] = useState(0)
  const test = project.test
  useEffect(() => {
    if (!test || test.finishedAt) return
    const id = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(id)
  }, [test])
  if (!test) return null
  if (test.finishedAt) return <Button size="sm" variant="outline" onClick={onShowResults}><FlaskConical size={14} />{t.view}</Button>
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-ink-soft py-0.5 pr-0.5 pl-3 text-[12px] font-medium text-ink">
      <FlaskConical size={13} />{t.badge} <span className="tabular-nums">{fmtDuration(Date.now() - test.startedAt)}</span>
      <Button size="sm" variant="primary" className="h-6 rounded-full" onClick={() => { finishTest(); onShowResults() }}>{t.finish}</Button>
    </span>
  )
}

export function TestResultsDialog({ onClose }: { onClose: () => void }) {
  const { project, startTest, loadDemo, notify } = useStore()
  const T = useT()
  const t = T.test
  if (!project.test) return null
  const r = testResults(project)
  const rows: Array<[string, string]> = [
    [t.duration, fmtDuration(r.duration) || t.none],
    [t.decidedN, `${r.decided} / ${r.total}`],
    [t.avgDecide, fmtDuration(r.avgDecide) || t.none],
    [t.avgLocate, fmtDuration(r.avgLocate) || t.none],
    [t.unsupported, String(r.unsupported)],
  ]
  const text = [t.resultsT, t.found(r.found, r.caught.length), ...r.caught.map((c) => `- ${t.kinds[c.kind]}: ${c.caught ? t.yes : t.no}`), ...rows.map(([k, v]) => `${k}${T.common.colon}${v}`)].join('\n')
  const copy = async () => { try { await navigator.clipboard.writeText(text); notify(t.copied) } catch { /* blocked */ } }
  return (
    <Dialog title={t.resultsT} onClose={onClose} width={520}>
      <p className="text-[20px] font-semibold">{t.found(r.found, r.caught.length)}</p>
      <ul className="mt-3 space-y-1.5">
        {r.caught.map((c) => (
          <li key={c.kind} className="flex items-center gap-2 text-[13px]">
            {c.caught ? <CheckCircle2 size={16} className="text-ink" /> : <XCircle size={16} className="text-counter" />}
            <span className="flex-1">{t.kinds[c.kind]}</span>
            <span className={c.caught ? 'text-ink' : 'text-counter'}>{c.caught ? t.yes : t.no}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 divide-y divide-line rounded-lg border border-line text-[13px]">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between px-3 py-2"><dt className="text-muted">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>)}
      </dl>
      <div className="mt-5 flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => { loadDemo(); onClose() }}>{t.exit}</Button>
          <Button variant="ghost" onClick={() => { startTest(); onClose() }}><RotateCcw size={14} />{t.restart}</Button>
        </div>
        <Button variant="primary" onClick={copy}><ClipboardCopy size={14} />{t.copy}</Button>
      </div>
    </Dialog>
  )
}
