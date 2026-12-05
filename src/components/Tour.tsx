import { X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useT } from '../store'
import { Button } from './ui'

/** Elements each step points at, matched by data-tour. Step 0 is a centred welcome card. */
const TARGETS: Array<string | null> = [null, 'steps', 'next', 'legend', 'ai', 'studies', 'help']
const PAD = 6
const CARD_W = 340

interface Box { top: number; left: number; width: number; height: number }

function findBox(key: string | null): Box | null {
  if (!key) return null
  const el = document.querySelector<HTMLElement>(`[data-tour="${key}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return null
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }
}

export function Tour({ onClose }: { onClose: () => void }) {
  const t = useT().tour
  const total = t.steps.length
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const measure = useCallback(() => {
    const key = TARGETS[i] ?? null
    if (key) document.querySelector(`[data-tour="${key}"]`)?.scrollIntoView({ block: 'nearest' })
    setBox(findBox(key))
  }, [i])

  useLayoutEffect(measure, [measure])
  useEffect(() => {
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [measure])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => (x < total - 1 ? x + 1 : x))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose, total])

  const step = t.steps[i]
  const last = i === total - 1
  const vw = window.innerWidth
  const vh = window.innerHeight
  // Place the card below the target if there is room, otherwise above, otherwise beside it.
  let cardStyle: React.CSSProperties
  if (!box) cardStyle = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  else {
    const left = Math.min(Math.max(12, box.left), vw - CARD_W - 12)
    if (box.top + box.height + 220 < vh) cardStyle = { top: box.top + box.height + 12, left }
    else if (box.top > 240) cardStyle = { top: box.top - 12, left, transform: 'translateY(-100%)' }
    else cardStyle = { top: Math.max(12, box.top), left: Math.min(box.left + box.width + 12, vw - CARD_W - 12) }
  }

  return (
    <div className="fixed inset-0 z-[70] print:hidden" role="dialog" aria-modal="true" aria-label={step.title}>
      {box ? (
        <div aria-hidden="true" className="pointer-events-none absolute rounded-xl ring-2 ring-mark transition-all duration-200"
          style={{ ...box, boxShadow: '0 0 0 9999px rgba(15,20,40,.55)' }} />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgba(15,20,40,.55)]" />
      )}
      <div className="absolute rounded-xl bg-white p-5 shadow-[0_16px_48px_rgba(15,20,40,.28)]" style={{ width: CARD_W, ...cardStyle }}>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-ink tabular-nums">{t.count(i + 1, total)}</span>
          <button aria-label={t.skip} onClick={onClose} className="rounded p-1 text-muted hover:bg-graphite-soft"><X size={14} /></button>
        </div>
        <h2 className="text-[16px] font-semibold">{step.title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{step.body}</p>
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {t.steps.map((_, k) => <span key={k} className={`h-1.5 rounded-full ${k === i ? 'w-4 bg-ink' : 'w-1.5 bg-line'}`} />)}
        </div>
        <div className="mt-4 flex items-center gap-2">
          {!last && <button onClick={onClose} className="text-xs text-muted underline-offset-2 hover:underline">{t.skip}</button>}
          <span className="flex-1" />
          {i > 0 && <Button size="sm" onClick={() => setI(i - 1)}>{t.prev}</Button>}
          <Button size="sm" variant="primary" autoFocus onClick={() => (last ? onClose() : setI(i + 1))}>{last ? t.done : t.next}</Button>
        </div>
      </div>
    </div>
  )
}
