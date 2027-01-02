import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { statusLabel, Card, CardHead, Badge, statusTone, Spinner, fmtDate, useToast, Modal, Field, Input } from '../components/ui'
import { GraduationCap, Plus, Users } from 'lucide-react'
export default function Training() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [parts, setParts] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false); const [f, setF] = useState<any>({ title: '', provider: '', start_date: '', end_date: '', seats: 15, status: 'planned', description: '' })
  const managed = useManagedEmployeeIds()
  const load = async () => { const [r, p, e] = await Promise.all([supabase.from('trainings').select('*').order('start_date'), supabase.from('training_participants').select('*'), supabase.from('employees').select('id,first_name,last_name')]); setRows(r.data || []); setParts((p.data || []).filter((x: any) => inScope(managed, x.employee_id))); setEmps((e.data || []).filter((x: any) => inScope(managed, x.id))); setLoading(false) }
  useEffect(() => { load() }, [managed])
  const add = async () => {
    const { error } = await supabase.from('trainings').insert({ ...f, tenant_id: tenant.id, seats: Number(f.seats) })
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'training.created', entity: 'trainings', detail: f.title })
    toast(t('common.saved')); setOpen(false); load()
  }
  const enroll = async (tr: any, empId: string) => { await supabase.from('training_participants').insert({ tenant_id: tenant.id, training_id: tr.id, employee_id: empId }); load() }
  const toggle = async (p: any) => { await supabase.from('training_participants').update({ attended: !p.attended, certificate: !p.attended }).eq('id', p.id); load() }
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex items-end justify-between"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.training')}</h1><p className="text-xs text-slate-500">{rows.length} {t('train.programs')}</p></div>
      {can('training.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('common.add')}</button>}</div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((tr) => { const list = parts.filter((p) => p.training_id === tr.id); return <Card key={tr.id} className="p-4">
        <div className="flex items-start justify-between gap-2"><div className="flex items-center gap-2"><div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-violet-600"><GraduationCap size={16} /></div>
          <div><p className="text-sm font-bold leading-tight">{pick(tr, 'title', lang)}</p><p className="text-[11px] text-slate-400">{tr.provider}</p></div></div>
          <Badge tone={statusTone(tr.status)}>{statusLabel(tr.status, lang)}</Badge></div>
        <p className="mt-2 text-[11px] text-slate-500">{fmtDate(tr.start_date, lang)} → {fmtDate(tr.end_date, lang)}</p>
        <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{tr.description}</p>
        <div className="mt-3 space-y-1">{list.map((p) => { const e = emps.find((x) => x.id === p.employee_id); return <div key={p.id} className="flex items-center justify-between text-[11px]">
          <span>{e?.first_name} {e?.last_name}</span>
          <button onClick={() => toggle(p)} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${p.attended ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>{p.attended ? t('train.attended') : t('common.pending')}</button></div> })}</div>
        {can('training.manage') && <select className="input mt-2 text-[11px]" onChange={(e) => e.target.value && enroll(tr, e.target.value)} defaultValue=""><option value="">+ {t('train.participants')}</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}</select>}
      </Card> })}
    </div>
    <Modal open={open} onClose={() => setOpen(false)} title={t('common.add')}>
      <div className="space-y-3"><Field label={t('common.name')}><Input value={f.title} onChange={(e: any) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Provider"><Input value={f.provider} onChange={(e: any) => setF({ ...f, provider: e.target.value })} /></Field><Field label="Seats"><Input type="number" value={f.seats} onChange={(e: any) => setF({ ...f, seats: e.target.value })} /></Field></div>
        <div className="grid grid-cols-2 gap-3"><Field label={t('common.from')}><Input type="date" value={f.start_date} onChange={(e: any) => setF({ ...f, start_date: e.target.value })} /></Field><Field label={t('common.to')}><Input type="date" value={f.end_date} onChange={(e: any) => setF({ ...f, end_date: e.target.value })} /></Field></div>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={add}>{t('common.save')}</button></div></div>
    </Modal>
  </div>
}
