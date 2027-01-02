import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { notify } from '../lib/notify'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Badge, Spinner, Table, Progress, Modal, Field, Input, Select, useToast, fmtDate, Tabs } from '../components/ui'
import Requests from './Requests'
import ExportButtons from '../components/ExportButtons'
import { Plus, CalendarDays } from 'lucide-react'

export default function Leave() {
  const { tenant, lang, profile, can } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [tab, setTab] = useState('requests')
  const [types, setTypes] = useState<any[]>([]); const [bal, setBal] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false); const [noBalance, setNoBalance] = useState<null | 'leave' | 'permission'>(null); const [form, setForm] = useState<any>({ type: 'leave', leave_type_id: '', from_date: '', to_date: '', reason: '', title: '' })

  const managed = useManagedEmployeeIds()
  const keep = (x: any) => inScope(managed, x?.employee_id ?? x?.id)

  const load = async () => {
    const [ty, b, e] = await Promise.all([
      supabase.from('leave_types').select('*'),
      supabase.from('leave_balances').select('*, employees(first_name,last_name,first_name_ar,last_name_ar,code), leave_types(name_en,name_ar,color)'),
      supabase.from('employees').select('id,first_name,last_name,first_name_ar,last_name_ar,code').neq('status', 'archived'),
    ])
    setTypes(ty.data || []); setBal((b.data || []).filter(keep)); setEmps((e.data || []).filter(keep)); setLoading(false)
  }
  useEffect(() => { load() }, [managed])
  useRealtime(['requests'], load)

  const submit = async () => {
    const empId = profile.employee_id || emps[0]?.id
    if (!empId) return toast('No employee record linked to this account', 'err')
    const days = form.from_date && form.to_date ? Math.max(1, Math.round((new Date(form.to_date).getTime() - new Date(form.from_date).getTime()) / 864e5) + 1) : null
    const { error } = await supabase.from('requests').insert({
      tenant_id: tenant.id, employee_id: empId, type: form.type, leave_type_id: form.leave_type_id || null,
      title: form.title || `${form.type} request`, reason: form.reason, from_date: form.from_date || null, to_date: form.to_date || null, days, status: 'pending',
    })
    if (error) {
      const m = error.message || ''
      if (m.includes('leave_balance_exhausted')) { setNoBalance('leave'); setOpen(false); return }
      if (m.includes('permission_quota_exhausted')) { setNoBalance('permission'); setOpen(false); return }
      return toast(m, 'err')
    }
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'request.created', entity: 'requests', detail: form.type })
    // The department manager gets the push; if the department has no manager we fall back to the whole company.
    let targets: string[] = []
    try {
      const { data: emp } = await supabase.from('employees').select('id,department_id').eq('id', empId).maybeSingle()
      if (emp?.department_id) {
        const { data: dep } = await supabase.from('departments').select('manager_id').eq('id', emp.department_id).maybeSingle()
        if (dep?.manager_id) {
          const { data: profs } = await supabase.from('profiles').select('id').eq('tenant_id', tenant.id).eq('employee_id', dep.manager_id)
          targets = (profs || []).map((p: any) => p.id)
        }
      }
    } catch { /* fall back to broadcast below */ }
    const nTitle = `New ${form.type} request from ${profile.full_name}`
    const nTitleAr = `طلب ${form.type} جديد من ${profile.full_name}`
    if (targets.length) {
      await Promise.all(targets.map((pid) => notify({ tenantId: tenant.id, profileId: pid, title: nTitle, titleAr: nTitleAr, kind: 'leave' })))
    } else {
      await notify({ tenantId: tenant.id, title: nTitle, titleAr: nTitleAr, kind: 'leave' })
    }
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
        {tab === 'balances' && <ExportButtons lang={lang} args={() => {
          const ar = lang === 'ar'
          const nameOf = (e: any) => (ar ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`).trim()
          return {
            filename: `leave-balances-${new Date().toISOString().slice(0, 10)}`, title: ar ? 'أرصدة الإجازات' : 'Leave balances', tenant, lang,
            head: [ar ? 'الموظف' : 'Employee', ar ? 'الكود' : 'Code', ...types.flatMap((ty) => [`${pick(ty, 'name', lang)} (${ar ? 'متبقي' : 'left'})`, `${pick(ty, 'name', lang)} (${ar ? 'مستخدم' : 'used'})`])],
            rows: emps.map((e) => [nameOf(e), e.code, ...types.flatMap((ty) => { const b = (byEmp[e.id] || []).find((x) => x.leave_type_id === ty.id); const left = b ? Number(b.entitled) - Number(b.used) : 0; return [left, b ? Number(b.used) : 0] })]),
          }
        }} />}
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
      <Modal open={!!noBalance} onClose={() => setNoBalance(null)} title={noBalance === 'permission' ? (lang === 'ar' ? 'الأذون خلصت' : 'No permissions left') : (lang === 'ar' ? 'الرصيد خلص' : 'No balance left')}>
        <div className="space-y-4 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-600/15 to-violet-500/15">
            <CalendarDays size={28} className="text-brand-600" />
          </div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {noBalance === 'permission'
              ? (lang === 'ar' ? 'استخدمت الإذنين المسموحين لك هذا الشهر' : 'You already used your two permissions this month')
              : (lang === 'ar' ? 'مفيش رصيد كفاية من نوع الإجازة ده' : 'Not enough balance for this leave type')}
          </p>
          <p className="text-xs leading-6 text-slate-500">
            {noBalance === 'permission'
              ? (lang === 'ar' ? 'لكل موظف إذنان شهريًا (صباحي أو مسائي) وبيتجدّدوا أول الشهر الجاي. لو محتاج أكتر كلّم الـHR.' : 'Each employee gets two permissions a month; they renew next month. Talk to HR if you need more.')
              : (lang === 'ar' ? 'الرصيد المتاح بيظهر في كارت «رصيد الإجازات» في صفحتك. لو محتاج استثناء كلّم الـHR.' : 'Your available balance is on the leave balance card. Talk to HR if you need an exception.')}
          </p>
          <button className="btn-primary w-full text-xs" onClick={() => setNoBalance(null)}>{lang === 'ar' ? 'تمام، فهمت' : 'Got it'}</button>
        </div>
      </Modal>
  </div>
}
