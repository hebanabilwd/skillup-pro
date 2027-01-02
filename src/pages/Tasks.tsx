import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { notify } from '../lib/notify'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, Badge, statusTone, Spinner, useToast, Modal, Field, Input, Select, fmtDate, Tabs, cn } from '../components/ui'
import { Plus, MessageSquare } from 'lucide-react'

const cols = [{ k: 'todo', tone: 'slate' }, { k: 'in_progress', tone: 'blue' }, { k: 'review', tone: 'violet' }, { k: 'done', tone: 'green' }]
export default function Tasks() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false); const [detail, setDetail] = useState<any>(null); const [comments, setComments] = useState<any[]>([]); const [text, setText] = useState('')
  const [f, setF] = useState<any>({ title: '', description: '', assignee_id: '', priority: 'medium', status: 'todo', due_date: '' })

  const managed = useManagedEmployeeIds()

  const load = async () => {
    const [r, e] = await Promise.all([supabase.from('tasks').select('*').order('created_at', { ascending: false }), supabase.from('employees').select('id,first_name,last_name')])
    setRows((r.data || []).filter((x: any) => inScope(managed, x.assignee_id))); setEmps((e.data || []).filter((x: any) => inScope(managed, x.id))); setLoading(false)
  }
  useEffect(() => { load() }, [managed])
  const add = async () => {
    const { error } = await supabase.from('tasks').insert({ ...f, tenant_id: tenant.id, assignee_id: f.assignee_id || null, due_date: f.due_date || null, created_by: profile.full_name })
    await notify({ tenantId: tenant.id, title: `New task: ${f.title}`, titleAr: `مهمة جديدة: ${f.title}`, body: f.priority ? `Priority: ${f.priority}` : undefined, kind: 'task' })
    if (error) return toast(error.message, 'err')
    toast(t('common.saved')); setOpen(false); load()
  }
  const setStatus = async (task: any, status: string) => { await supabase.from('tasks').update({ status, completed_at: status === 'done' ? new Date().toISOString() : null }).eq('id', task.id); load() }
  const openDetail = async (task: any) => { setDetail(task); const { data } = await supabase.from('task_comments').select('*').eq('task_id', task.id).order('created_at'); setComments(data || []) }
  const addComment = async () => {
    if (!text.trim()) return
    await supabase.from('task_comments').insert({ tenant_id: tenant.id, task_id: detail.id, author_name: profile.full_name, body: text })
    setText(''); openDetail(detail)
  }
  const emp = (id: string) => emps.find((e) => e.id === id)

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.tasks')}</h1><p className="text-xs text-slate-500">{rows.length} {lang === 'ar' ? 'مهمة' : 'tasks'}</p></div>
      {can('tasks.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('common.add')}</button>}
    </div>
    <div className="grid gap-3 lg:grid-cols-4">
      {cols.map((c) => <Card key={c.k} className="p-3">
        <div className="mb-2 flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('common.' + c.k) || c.k}</p><span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold dark:bg-white/10">{rows.filter((r) => r.status === c.k).length}</span></div>
        <div className="space-y-2">{rows.filter((r) => r.status === c.k).map((r) => <div key={r.id} onClick={() => openDetail(r)} className="cursor-pointer rounded-xl border border-slate-100 p-2.5 transition hover:shadow-sm dark:border-white/10">
          <div className="flex items-start justify-between gap-1"><p className="text-xs font-bold leading-snug">{r.title}</p><Badge tone={statusTone(r.priority)}>{t('common.' + r.priority)}</Badge></div>
          <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{r.description}</p>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400"><span>{emp(r.assignee_id)?.first_name || '—'}</span><span>{fmtDate(r.due_date, lang)}</span></div>
          {can('tasks.manage') && <div className="mt-1.5 flex gap-1">{cols.filter((x) => x.k !== r.status).slice(0, 2).map((x) => <button key={x.k} onClick={(e) => { e.stopPropagation(); setStatus(r, x.k) }} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200 dark:bg-white/10">{t('common.' + x.k)}</button>)}</div>}
        </div>)}</div>
      </Card>)}
    </div>

    <Modal open={open} onClose={() => setOpen(false)} title={t('common.add')}>
      <div className="space-y-3">
        <Field label={t('common.name')}><Input value={f.title} onChange={(e: any) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label={t('common.details')}><textarea className="input min-h-[70px]" value={f.description} onChange={(e: any) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('common.assignee')}><Select value={f.assignee_id} onChange={(e: any) => setF({ ...f, assignee_id: e.target.value })} options={[{ value: '', label: '—' }, ...emps.map((e) => ({ value: e.id, label: `${e.first_name} ${e.last_name}` }))]} /></Field>
          <Field label={t('common.priority')}><Select value={f.priority} onChange={(e: any) => setF({ ...f, priority: e.target.value })} options={['low', 'medium', 'high', 'urgent'].map((p) => ({ value: p, label: t('common.' + p) }))} /></Field>
        </div>
        <Field label={t('common.due')}><Input type="date" value={f.due_date} onChange={(e: any) => setF({ ...f, due_date: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={add}>{t('common.save')}</button></div>
      </div>
    </Modal>

    <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title || ''}>
      {detail && <div className="space-y-3">
        <div className="flex gap-2"><Badge tone={statusTone(detail.status)}>{t('common.' + detail.status)}</Badge><Badge tone={statusTone(detail.priority)}>{t('common.' + detail.priority)}</Badge><span className="text-xs text-slate-400">{fmtDate(detail.due_date, lang)}</span></div>
        <p className="text-sm text-slate-600">{detail.description}</p>
        <div><p className="label">{t('task.comments')}</p>
          <div className="space-y-1.5">{(comments || []).map((c) => <div key={c.id} className="rounded-lg bg-slate-50 p-2 text-xs dark:bg-white/5"><p className="font-semibold">{c.author_name}</p><p className="text-slate-600 dark:text-slate-300">{c.body}</p></div>)}</div>
          <div className="mt-2 flex gap-2"><Input value={text} onChange={(e: any) => setText(e.target.value)} placeholder={t('task.comments')} /><button onClick={addComment} className="btn-primary text-xs"><MessageSquare size={13} /></button></div>
        </div>
      </div>}
    </Modal>
  </div>
}
