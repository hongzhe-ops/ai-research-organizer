import { BookOpen, FilePlus2, FolderOpen, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useStore, useT } from '../store'
import type { Project } from '../types'
import { Button, Dialog, cx } from './ui'

function StudyRow({ p, current, onOpen, onDelete }: { p: Project; current?: boolean; onOpen?: () => void; onDelete?: () => void }) {
  const T = useT()
  const t = T.studies
  const [asking, setAsking] = useState(false)
  const decided = p.insights.filter((i) => i.status === 'confirmed' || i.status === 'edited').length
  const when = p.updatedAt ? new Date(p.updatedAt).toLocaleString(T.date, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
  return (
    <li className={cx('rounded-lg border p-4', current ? 'ink border-ink/30 bg-ink-soft/40' : 'border-line bg-white')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[14px] font-semibold">{p.name}</p>
            {current && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-medium text-white">{t.current}</span>}
          </div>
          {p.question && <p className="mt-0.5 truncate text-[13px] text-muted">{p.question}</p>}
          <p className="mt-1.5 text-xs text-muted">
            {t.meta(p.sources.length, p.insights.length, decided)}{when && <span>{T.common.colon === '：' ? '，' : ', '}{t.updated(when)}</span>}
          </p>
        </div>
        {!current && !asking && (
          <div className="flex shrink-0 gap-1.5">
            <Button size="sm" variant="primary" onClick={onOpen}><FolderOpen size={13} /> {t.open}</Button>
            <Button size="sm" variant="ghost" aria-label={`${t.del} ${p.name}`} onClick={() => setAsking(true)}><Trash2 size={13} /></Button>
          </div>
        )}
      </div>
      {asking && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-counter/5 px-3 py-2 text-[13px]">
          <span className="flex-1 text-counter">{t.delConfirm(p.name)}</span>
          <Button size="sm" onClick={() => setAsking(false)}>{t.cancel}</Button>
          <Button size="sm" variant="danger" onClick={onDelete}>{t.confirmDel}</Button>
        </div>
      )}
    </li>
  )
}

export function StudiesDialog({ onClose, onNew }: { onClose: () => void; onNew: () => void }) {
  const { project, archive, openStudy, deleteStudy, loadDemo, notify } = useStore()
  const t = useT().studies
  const others = [...archive].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  return (
    <Dialog title={t.title} onClose={onClose} width={640}>
      <p className="mb-4 text-[13px] leading-relaxed text-muted">{t.hint}</p>
      {project.isDemo || project.test ? (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-dashed border-line px-4 py-3 text-[13px] text-muted">
          <BookOpen size={14} /> {t.demoCurrent}
        </div>
      ) : (
        <ul className="mb-3"><StudyRow p={project} current /></ul>
      )}
      {others.length ? (
        <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
          {others.map((p) => (
            <StudyRow key={p.id} p={p}
              onOpen={() => { openStudy(p.id!); notify(t.opened(p.name)); onClose() }}
              onDelete={() => { deleteStudy(p.id!); notify(t.deleted(p.name)) }} />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-graphite-soft px-4 py-5 text-center text-[13px] text-muted">{t.empty}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <p className="flex-1 text-xs text-muted">{t.demoNote}</p>
        {!project.isDemo && <Button onClick={() => { loadDemo(); onClose() }}><BookOpen size={14} /> {t.demo}</Button>}
        <Button variant="primary" onClick={() => { onClose(); onNew() }}><FilePlus2 size={14} /> {t.newBtn}</Button>
      </div>
    </Dialog>
  )
}
