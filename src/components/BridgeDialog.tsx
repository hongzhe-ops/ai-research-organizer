import { ClipboardCopy, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { applyClues, applyCluster, applySynthesis, chatPrompt, cluesPrompt, clusterPrompt, synthesisPrompt } from '../ai/pipeline'
import { LLMError } from '../ai/llm'
import { useStore, useT } from '../store'
import { Button, Dialog, cx, inputCls } from './ui'

/**
 * Runs an AI step without an API key: the researcher copies a prompt into an AI chat
 * they already use and pastes the reply back. The reply goes through the same checks
 * as an API call, so invented ids and quotes are dropped.
 */
export function BridgeDialog({ task, onClose }: { task: 'themes' | 'synthesis' | 'clues'; onClose: () => void }) {
  const { project, replaceAI, log, setLastRun, notify, setClues } = useStore()
  const T = useT()
  const t = T.bridge
  const prompt = useMemo(() => chatPrompt(task === 'themes' ? clusterPrompt(project) : task === 'clues' ? cluesPrompt(project) : synthesisPrompt(project)), [task, project])
  const [reply, setReply] = useState('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); notify(t.copied) } catch { /* select manually */ }
  }
  const apply = () => {
    if (!reply.trim()) return setErr(t.errEmpty)
    try {
      const L = T.runLines
      if (task === 'clues') {
        const c = applyClues(project, reply)
        setClues(c)
        log('ai', T.log.clues(c.keywords.length, c.opportunities.length))
      } else if (task === 'themes') {
        const r = applyCluster(project, reply)
        replaceAI({ themes: r.themes })
        log('ai', T.log.clustered(r.added, r.kept))
        setLastRun({ at: Date.now(), lines: [L.themesNew(r.added), ...(r.kept ? [L.themesKept(r.kept)] : []), ...(r.replaced ? [L.themesReplaced(r.replaced)] : [])] })
      } else {
        const r = applySynthesis(project, reply)
        replaceAI({ themes: r.themes, insights: r.insights, opportunities: r.opportunities })
        log('ai', T.log.synthesizedAll(r.summaries, r.added, r.oppAdded))
        setLastRun({ at: Date.now(), lines: [...(r.summaries ? [L.summaries(r.summaries)] : []), L.insNew(r.added), ...(r.oppAdded ? [L.oppNew(r.oppAdded)] : []), ...(r.kept ? [L.insKept(r.kept)] : [])] })
      }
      notify(t.done)
      onClose()
    } catch (e) {
      setErr(e instanceof LLMError ? e.message : T.ai.unreadable)
    }
  }

  return (
    <Dialog title={task === 'themes' ? t.titleThemes : task === 'clues' ? t.titleClues : t.titleSynth} onClose={onClose} width={720}>
      <ol className="space-y-5">
        <li>
          <p className="text-[13px] font-semibold"><span className="mr-1.5 text-ink tabular-nums">1</span>{t.step1}</p>
          <p className="mt-0.5 mb-2 text-xs text-muted">{t.step1Hint}</p>
          <textarea readOnly value={prompt} rows={6} onFocus={(e) => e.currentTarget.select()} className={cx(inputCls, 'font-mono text-[11.5px] text-muted')} />
          <Button className="mt-2" variant={copied ? 'outline' : 'primary'} onClick={copy}><ClipboardCopy size={14} />{t.copy}</Button>
        </li>
        <li>
          <p className="text-[13px] font-semibold"><span className="mr-1.5 text-ink tabular-nums">2</span>{t.step2}</p>
          <textarea value={reply} rows={6} placeholder={t.step2Ph} onChange={(e) => { setReply(e.target.value); setErr('') }} className={cx(inputCls, 'mt-2 font-mono text-[11.5px]')} />
        </li>
      </ol>
      <p className="mt-3 text-xs leading-relaxed text-muted">{t.note}</p>
      {err && <p role="alert" className="mt-2 text-[13px] text-counter">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>{T.common.cancel}</Button>
        <Button variant="primary" onClick={apply}><Download size={14} />{t.apply}</Button>
      </div>
    </Dialog>
  )
}
