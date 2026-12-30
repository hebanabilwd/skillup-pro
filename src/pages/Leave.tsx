import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { notify } from '../lib/notify'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Badge, Spinner, Table, Progress, Modal, Field, Input, Select, useToast, fmtDate, Tabs } from '../components/ui'
import Requests from './Requests'
import { Plus, CalendarDays } from 'lucide-react'

export default function Leave() {
  const { tenant, lang, profile, can } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [tab, setTab] = useState('requests')
  const [types, setTypes] = useState<any[]>([]); const [bal, setBal] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false); const [form, setForm] = useState<any>({ type: 'leave', leave_type_id: '', from_date: '', to_date: '', reason: '', title: '' })

  const load = async () => {
    const [ty, b, e] = await Promise.all([
      supabase.from('leave_types').select('*'),
      supabase.from('leave_balances').select('*, employees(first_name,last_name,first_name_ar,last_name_ar,code), leave_types(name_en,name_ar,color)'),
      supabase.from('employees').select('id,first_name,last_name,first_name_ar,last_name_ar,code').neq('status', 'archived'),
    ])
    setTypes(ty.data || []); setBal(b.data || []); setEmps(e.data || []); setLoading(false)
  }
  useEffect(() => { load() }, [])
  useRealtime(['requests'], load)

  const submit = async () => {
    const empId = profile.employee_id || emps[0]?.id
    if (!empId) return toast('No employee record linked to this account', 'err')
    const days = form.from_date && form.to_date ? Math.max(1, Math.round((new Date(form.to_date).getTime() - new Date(form.from_date).getTime()) / 864e5) + 1) : null
    const { error } = await supabase.from('requests').insert({
      tenant_id: tenant.id, employee_id: empId, type: form.type, leave_type_id: form.leave_type_id || null,
      title: form.title || `${form.type} request`, reason: form.reason, from_date: form.from_date || null, to_date: form.to_date || null, days, status: 'pending',
    })
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'request.created', entity: 'requests', detail: form.type })
    await notify({ tenantId: tenant.id, title: `New ${form.type} request from ${profile.full_name}`, titleAr: `طلب ${form.type} جديد من ${profile.full_name}`, kind: 'leave' })
    toast(t('common.saved')); setOpen(false); load()
  }

  const byEmp = useMemo(() => {
    const g: Record<string, any[]> = {}
    bal.forEach((b) => { g[b.employee_id] = g[b.employee_id] || []; g[b.employee_id].push(b) })
    return g
  }, [bal])

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.leave')}</h1><p className="text-xs text-slate-500">{bal.length} {lang === 'ar' ? 'رصيد إجازات' : 'leave balances'}</p></div>
      <div className="flex gap-2">
        <Tabs value={tab} onChange={setTab} tabs={[{ key: 'requests', label: t('nav.requests') }, { key: 'balances', label: t('leave.balance') }]} />
        <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('leave.request')}</button>
      </div>
    </div>

    {tab === 'requests' ? <Requests onlyLeave /> : <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {types.map((ty) => { const used = bal.filter((b) => b.leave_type_id === ty.id).reduce((a, b) => a + Number(b.used), 0); return <Card key={ty.id} className="p-4">
          <div className="flex items-center justify-between"><p className="text-xs font-bold text-slate-600 dark:text-slate-300">{pick(ty, 'name', lang)}</p><span className="h-2.5 w-2.5 rounded-full" style={{ background: ty.color }} /></div>
          <p className="mt-1 text-2xl font-extrabold">{ty.days_per_year}<span className="text-xs font-medium text-slate-400"> {t('common.days')}</span></p>
          <p className="text-[11px] text-slate-400">{used} {t('leave.used')}</p>
        </Card> })}
      </div>
      <Card><Table head={[t('common.name'), ...types.map((ty) => pick(ty, 'name', lang))]}>
        {emps.map((e) => <tr key={e.id} className="row-hover">
          <td className="td"><p className="font-semibold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</p><p className="text-[11px] text-slate-400">{e.code}</p></td>
          {types.map((ty) => { const b = (byEmp[e.id] || []).find((x) => x.leave_type_id === ty.id); const left = b ? Number(b.entitled) - Number(b.used) : 0; return <td key={ty.id} className="td"><div className="flex items-center gap-2"><Progress value={b ? (left / Math.max(1, Number(b.entitled))) * 100 : 0} /><span className="text-xs font-bold tabular-nums">{left}</span></div></td> })}
        </tr>)}
      </Table></Card>
    </div>}

    <Modal open={open} onClose={() => setOpen(false)} title={t('leave.request')}>
      <div className="space-y-3">
        <Field label={t('common.type')}><Select value={form.type} onChange={(e: any) => setForm({ ...form, type: e.target.value })} options={[{ value: 'leave', label: t('nav.leave') }, { value: 'permission', label: 'Permission' }, { value: 'mission', label: 'Mission' }, { value: 'overtime', label: 'Overtime' }, { value: 'advance', label: 'Salary advance' }]} /></Field>
        {form.type === 'leave' && <Field label={t('leave.type')}><Select value={form.leave_type_id} onChange={(e: any) => setForm({ ...form, leave_type_id: e.target.value })} options={[{ value: '', label: '—' }, ...types.map((ty) => ({ value: ty.id, label: pick(ty, 'name', lang) }))]} /></Field>}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('common.from')}><Input type="date" value={form.from_date} onChange={(e: any) => setForm({ ...form, from_date: e.target.value })} /></Field>
          <Field label={t('common.to')}><Input type="date" value={form.to_date} onChange={(e: any) => setForm({ ...form, to_date: e.target.value })} /></Field>
        </div>
        <Field label={t('common.reason')}><textarea className="input min-h-[80px]" value={form.reason} onChange={(e: any) => setForm({ ...form, reason: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={submit}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
