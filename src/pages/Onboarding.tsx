import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { statusLabel, Card, CardHead, Badge, Spinner, Progress, Tabs, useToast, Modal, Field, Input, Select, Avatar, fmtDate, statusTone } from '../components/ui'
import { CheckCircle2, Circle, Plus, ClipboardList, LogOut, UserPlus } from 'lucide-react'

const templates: Record<string, string[]> = {
  onboarding: ['Signed employment contract', 'National ID and personal documents', 'Laptop and email account', 'Access card and desk', 'HR induction session', 'Product and safety training'],
  offboarding: ['Resignation letter on file', 'Knowledge handover to team', 'Return laptop and access card', 'Final settlement calculated', 'Exit interview', 'Access revoked'],
}

export default function Onboarding() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [tab, setTab] = useState<'onboarding' | 'offboarding'>('onboarding')
  const [emps, setEmps] = useState<any[]>([]); const [tasks, setTasks] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<any>(null); const [nf, setNf] = useState<any>({ title: '', category: 'documents', due_date: '' })

  const load = async () => {
    const [e, tk] = await Promise.all([
      supabase.from('employees').select('id,code,first_name,last_name,first_name_ar,last_name_ar,job_title,status,join_date,photo_url').neq('status', 'archived').order('join_date', { ascending: false }),
      supabase.from('onboarding_tasks').select('*').order('created_at'),
    ])
    setEmps(e.data || []); setTasks(tk.data || []); setLoading(false)
  }
  useEffect(() => { load() }, [])

  const forEmp = (id: string, kind: string) => tasks.filter((x) => x.employee_id === id && x.kind === kind)
  const active = useMemo(() => emps.filter((e) => forEmp(e.id, tab).length > 0), [emps, tasks, tab])

  const start = async (emp: any, kind: 'onboarding' | 'offboarding') => {
    const rows = templates[kind].map((title, i) => ({ tenant_id: tenant.id, employee_id: emp.id, kind, title, category: i < 2 ? 'documents' : i < 4 ? 'equipment' : 'training', due_date: new Date(Date.now() + (i - 1) * 864e5).toISOString().slice(0, 10) }))
    const { error } = await supabase.from('onboarding_tasks').insert(rows)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: kind + '.started', entity: 'employees', entity_id: emp.id, detail: `${kind} checklist for ${emp.first_name} ${emp.last_name}` })
    toast(t('common.saved')); load()
  }
  const toggle = async (task: any) => {
    await supabase.from('onboarding_tasks').update({ done: !task.done, done_at: !task.done ? new Date().toISOString() : null }).eq('id', task.id)
    if (!task.done) await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: task.kind + '.task_done', entity: 'onboarding_tasks', entity_id: task.id, detail: task.title })
    load()
  }
  const addTask = async () => {
    if (!open || !nf.title) return
    await supabase.from('onboarding_tasks').insert({ ...nf, tenant_id: tenant.id, employee_id: open.id, kind: tab, due_date: nf.due_date || null })
    setOpen(null); setNf({ title: '', category: 'documents', due_date: '' }); load()
  }

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{lang === 'ar' ? 'التعيين والإنهاء' : 'Onboarding & offboarding'}</h1>
        <p className="text-xs text-slate-500">{lang === 'ar' ? 'قوائم المهام والتهيئة للموظفين الجدد والخارجين' : 'Checklists for people joining and leaving'}</p></div>
      <Tabs value={tab} onChange={(v: any) => setTab(v)} tabs={[{ key: 'onboarding', label: lang === 'ar' ? 'تعيين' : 'Onboarding' }, { key: 'offboarding', label: lang === 'ar' ? 'إنهاء خدمة' : 'Offboarding' }]} />
    </div>

    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2"><CardHead title={tab === 'onboarding' ? (lang === 'ar' ? 'قوائم التعيين الجارية' : 'Onboarding in progress') : (lang === 'ar' ? 'قوائم الإنهاء الجارية' : 'Offboarding in progress')} sub={`${active.length} ${lang === 'ar' ? 'موظف' : 'employees'}`} />
        <div className="space-y-3 px-4 pb-4">
          {active.map((e) => {
            const list = forEmp(e.id, tab); const done = list.filter((x) => x.done).length; const pct = Math.round((done / list.length) * 100)
            return <div key={e.id} className="rounded-xl border border-slate-100 p-3 dark:border-white/10">
              <div className="flex items-center gap-3">
                <Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</p>
                  <p className="text-[11px] text-slate-400">{e.job_title} · {e.code} · {fmtDate(e.join_date, lang)}</p>
                </div>
                <div className="text-end"><p className="text-xs font-bold">{done}/{list.length}</p><p className="text-[10px] text-slate-400">{pct}%</p></div>
              </div>
              <div className="mt-2"><Progress value={pct} tone={pct === 100 ? 'green' : 'brand'} /></div>
              <div className="mt-2 space-y-1">
                {list.map((task) => <button key={task.id} onClick={() => can('employees.manage') && toggle(task)} className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-start text-xs hover:bg-slate-50 dark:hover:bg-white/5">
                  {task.done ? <CheckCircle2 size={14} className="shrink-0 text-emerald-500" /> : <Circle size={14} className="shrink-0 text-slate-300" />}
                  <span className={task.done ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-200'}>{task.title}</span>
                  <Badge tone="slate">{task.category}</Badge>
                  <span className="ms-auto text-[10px] text-slate-400">{fmtDate(task.due_date, lang)}</span>
                </button>)}
              </div>
              {can('employees.manage') && <button onClick={() => setOpen(e)} className="mt-2 text-[11px] font-semibold text-brand-600">+ {lang === 'ar' ? 'إضافة مهمة' : 'Add task'}</button>}
            </div>
          })}
          {active.length === 0 && <p className="py-8 text-center text-xs text-slate-400">{lang === 'ar' ? 'لا توجد قوائم جارية' : 'No checklists running'}</p>}
        </div>
      </Card>

      <Card><CardHead title={lang === 'ar' ? 'ابدأ قائمة' : 'Start a checklist'} right={<ClipboardList size={15} className="text-slate-400" />} />
        <div className="space-y-2 px-4 pb-4">
          {emps.filter((e) => forEmp(e.id, tab).length === 0).slice(0, 8).map((e) => <div key={e.id} className="flex items-center gap-2">
            <Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={26} />
            <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold">{e.first_name} {e.last_name}</p><p className="text-[10px] text-slate-400">{statusLabel(e.status, lang)} · {fmtDate(e.join_date, lang)}</p></div>
            {can('employees.manage') && <button onClick={() => start(e, tab)} className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:bg-white/10">
              {tab === 'onboarding' ? <UserPlus size={11} className="inline" /> : <LogOut size={11} className="inline" />} {lang === 'ar' ? 'ابدأ' : 'Start'}</button>}
          </div>)}
        </div>
      </Card>
    </div>

    <Modal open={!!open} onClose={() => setOpen(null)} title={lang === 'ar' ? 'مهمة جديدة' : 'New task'}>
      <div className="space-y-3">
        <Field label={t('common.name')}><Input value={nf.title} onChange={(e: any) => setNf({ ...nf, title: e.target.value })} /></Field>
        <Field label={t('doc.category')}><Select value={nf.category} onChange={(e: any) => setNf({ ...nf, category: e.target.value })} options={['documents', 'equipment', 'training', 'access', 'other'].map((c) => ({ value: c, label: c }))} /></Field>
        <Field label={t('common.due')}><Input type="date" value={nf.due_date} onChange={(e: any) => setNf({ ...nf, due_date: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(null)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={addTask}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
