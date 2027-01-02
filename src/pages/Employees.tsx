import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n, pick } from '../lib/i18n'
import { Card, Badge, statusTone, Modal, Field, Input, Select, Avatar, Spinner, useToast, fmtDate, downloadCSV, Table } from '../components/ui'
import { Plus, Search, Download, Users, Upload } from 'lucide-react'
import ImportEmployees from '../components/ImportEmployees'

const blank = { code: '', first_name: '', last_name: '', first_name_ar: '', last_name_ar: '', email: '', phone: '', department_id: '', branch_id: '', job_title: '', manager_id: '', join_date: new Date().toISOString().slice(0, 10), employment_type: 'full_time', status: 'active', basic_salary: 0, housing_allowance: 0, transport_allowance: 0 }

export default function Employees() {
  const { tenant, lang, can, profile } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [deps, setDeps] = useState<any[]>([]); const [branches, setBranches] = useState<any[]>([])
  const [q, setQ] = useState(''); const [dep, setDep] = useState(''); const [st, setSt] = useState('')
  const [loading, setLoading] = useState(true); const [open, setOpen] = useState(false); const [form, setForm] = useState<any>(blank); const [busy, setBusy] = useState(false); const [imp, setImp] = useState(false)
  const [att, setAtt] = useState<any[]>([]); const [mis, setMis] = useState<any[]>([]); const [live, setLive] = useState('')

  const managed = useManagedEmployeeIds()

  const load = async () => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
    const [e, d, b, a, m] = await Promise.all([
      supabase.from('employees').select('*').order('code'),
      supabase.from('departments').select('*'),
      supabase.from('branches').select('*'),
      supabase.from('attendance').select('employee_id,status,date').eq('date', today),
      supabase.from('missions').select('employee_id,status').eq('status', 'active'),
    ])
    setRows((e.data || []).filter((x: any) => inScope(managed, x.id))); setDeps(d.data || []); setBranches(b.data || []); setAtt((a.data || []).filter((x: any) => inScope(managed, x.employee_id))); setMis((m.data || []).filter((x: any) => inScope(managed, x.employee_id))); setLoading(false)
  }
  useEffect(() => { load() }, [managed])
  useRealtime(['employees', 'attendance', 'missions'], load)

  // live status: an active mission beats attendance, attendance beats "not checked in"
  const liveOf = (id: string) => {
    if (mis.some((m) => m.employee_id === id)) return 'mission'
    const a = att.find((x) => x.employee_id === id)
    if (!a) return 'not_in'
    if (a.status === 'on_leave') return 'leave'
    if (['present', 'late', 'remote'].includes(a.status)) return 'present'
    if (a.status === 'absent') return 'absent'
    return 'not_in'
  }
  const liveLabel: any = { mission: ['في مأمورية', 'On a mission'], present: ['حاضر', 'Present'], leave: ['في إجازة', 'On leave'], absent: ['غايب', 'Absent'], not_in: ['لسه مسجلش', 'Not checked in'] }
  const liveTone: any = { mission: 'violet', present: 'green', leave: 'blue', absent: 'red', not_in: 'slate' }
  const filtered = useMemo(() => rows.filter((r) => {
    const name = `${r.first_name} ${r.last_name} ${r.first_name_ar || ''} ${r.last_name_ar || ''} ${r.code} ${r.email || ''}`.toLowerCase()
    return (!q || name.includes(q.toLowerCase())) && (!dep || r.department_id === dep) && (!st || r.status === st) && (!live || liveOf(r.id) === live)
  }), [rows, q, dep, st, live, att, mis])

  const save = async () => {
    setBusy(true)
    const payload: any = { ...form, tenant_id: tenant.id }
    Object.keys(payload).forEach((k) => { if (payload[k] === '') payload[k] = null })
    payload.basic_salary = Number(payload.basic_salary || 0); payload.housing_allowance = Number(payload.housing_allowance || 0); payload.transport_allowance = Number(payload.transport_allowance || 0)
    const { error } = await supabase.from('employees').insert(payload)
    if (!error) await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'employee.created', entity: 'employees', detail: `${payload.first_name} ${payload.last_name} (${payload.code})` })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    toast(t('common.saved')); setOpen(false); setForm(blank); load()
  }

  const exportCsv = () => downloadCSV('employees.csv', [['Code', 'Name', 'Email', 'Phone', 'Department', 'Job title', 'Status', 'Join date', 'Basic salary'],
    ...filtered.map((r) => [r.code, `${r.first_name} ${r.last_name}`, r.email, r.phone, pick(deps.find((d) => d.id === r.department_id) || {}, 'name', lang), r.job_title, r.status, r.join_date, r.basic_salary])])

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.employees')}</h1><p className="text-xs text-slate-500">{filtered.length} {lang === 'ar' ? 'موظف' : 'employees'}</p></div>
      <div className="flex gap-2">
        <button onClick={exportCsv} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>
        {can('employees.manage') && <button onClick={() => setImp(true)} className="btn-outline text-xs"><Upload size={14} />{lang === 'ar' ? 'استيراد' : 'Import'}</button>}
        {can('employees.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('emp.add')}</button>}
      </div>
    </div>
    <Card className="p-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1"><Search size={15} className="absolute start-3 top-2.5 text-slate-400" />
          <input className="input ps-9" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto" value={dep} onChange={(e) => setDep(e.target.value)}><option value="">{t('common.department')}: {t('common.all')}</option>{deps.map((d) => <option key={d.id} value={d.id}>{pick(d, 'name', lang)}</option>)}</select>
        <select className="input w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option value="">{t('common.status')}: {t('common.all')}</option>{['active', 'probation', 'on_leave', 'terminated', 'archived'].map((s) => <option key={s} value={s}>{t('common.' + s) || s}</option>)}</select>
        <select className="input w-auto" value={live} onChange={(e) => setLive(e.target.value)}>
          <option value="">{lang === 'ar' ? 'الحالة دلوقتي' : 'Live status'}: {t('common.all')}</option>
          {['mission', 'present', 'leave', 'absent', 'not_in'].map((k) => <option key={k} value={k}>{lang === 'ar' ? liveLabel[k][0] : liveLabel[k][1]}</option>)}
        </select>
      </div>
    </Card>
    <Card>
      <Table head={[t('emp.code'), t('common.name'), t('common.jobTitle'), t('common.department'), lang === 'ar' ? 'الحالة دلوقتي' : 'Live status', t('common.status'), '']} empty={filtered.length === 0 ? t('common.empty') : null}>
        {filtered.map((r) => <tr key={r.id} className="row-hover">
          <td className="td font-mono text-xs text-slate-500">{r.code}</td>
          <td className="td"><div className="flex items-center gap-2.5"><Avatar name={`${r.first_name} ${r.last_name}`} url={r.photo_url} size={30} />
            <div><p className="font-semibold text-slate-800 dark:text-white">{lang === 'ar' ? `${r.first_name_ar || r.first_name} ${r.last_name_ar || r.last_name}` : `${r.first_name} ${r.last_name}`}</p><p className="text-[11px] text-slate-400">{r.email}</p></div></div></td>
          <td className="td">{lang === 'ar' ? (r.job_title_ar || r.job_title) : r.job_title}</td>
          <td className="td">{pick(deps.find((d) => d.id === r.department_id) || {}, 'name', lang) || '—'}</td>
          <td className="td"><Badge tone={liveTone[liveOf(r.id)]}>{lang === 'ar' ? liveLabel[liveOf(r.id)][0] : liveLabel[liveOf(r.id)][1]}</Badge></td>
          <td className="td"><Badge tone={statusTone(r.status)}>{t('common.' + r.status) || r.status}</Badge></td>
          <td className="td text-end"><Link to={`/app/employees/${r.id}`} className="text-xs font-semibold text-brand-600 hover:underline">{t('common.details')}</Link></td>
        </tr>)}
      </Table>
    </Card>

    <Modal open={open} onClose={() => setOpen(false)} title={t('emp.add')} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('emp.code')}><Input value={form.code} onChange={(e: any) => setForm({ ...form, code: e.target.value })} placeholder="ISG-0019" /></Field>
        <Field label={t('common.status')}><Select value={form.status} onChange={(e: any) => setForm({ ...form, status: e.target.value })} options={['active', 'probation', 'on_leave'].map((s) => ({ value: s, label: t('common.' + s) || s }))} /></Field>
        <Field label={t('emp.firstName') + ' (EN)'}><Input value={form.first_name} onChange={(e: any) => setForm({ ...form, first_name: e.target.value })} /></Field>
        <Field label={t('emp.lastName') + ' (EN)'}><Input value={form.last_name} onChange={(e: any) => setForm({ ...form, last_name: e.target.value })} /></Field>
        <Field label={t('emp.firstName') + ' (AR)'}><Input value={form.first_name_ar} onChange={(e: any) => setForm({ ...form, first_name_ar: e.target.value })} dir="rtl" /></Field>
        <Field label={t('emp.lastName') + ' (AR)'}><Input value={form.last_name_ar} onChange={(e: any) => setForm({ ...form, last_name_ar: e.target.value })} dir="rtl" /></Field>
        <Field label={t('common.email')}><Input type="email" value={form.email} onChange={(e: any) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label={t('common.phone')}><Input value={form.phone} onChange={(e: any) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label={t('common.department')}><Select value={form.department_id} onChange={(e: any) => setForm({ ...form, department_id: e.target.value })} options={[{ value: '', label: '—' }, ...deps.map((d) => ({ value: d.id, label: pick(d, 'name', lang) }))]} /></Field>
        <Field label={t('common.branch')}><Select value={form.branch_id} onChange={(e: any) => setForm({ ...form, branch_id: e.target.value })} options={[{ value: '', label: '—' }, ...branches.map((b) => ({ value: b.id, label: pick(b, 'name', lang) }))]} /></Field>
        <Field label={t('common.jobTitle')}><Input value={form.job_title} onChange={(e: any) => setForm({ ...form, job_title: e.target.value })} /></Field>
        <Field label={t('common.joinDate')}><Input type="date" value={form.join_date} onChange={(e: any) => setForm({ ...form, join_date: e.target.value })} /></Field>
        <Field label={t('emp.salary')}><Input type="number" value={form.basic_salary} onChange={(e: any) => setForm({ ...form, basic_salary: e.target.value })} /></Field>
        <Field label={t('emp.housing')}><Input type="number" value={form.housing_allowance} onChange={(e: any) => setForm({ ...form, housing_allowance: e.target.value })} /></Field>
        <Field label={t('emp.transport')}><Input type="number" value={form.transport_allowance} onChange={(e: any) => setForm({ ...form, transport_allowance: e.target.value })} /></Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button>
        <button className="btn-primary text-xs" disabled={busy || !form.code || !form.first_name || !form.last_name} onClick={save}>{busy ? t('common.loading') : t('common.save')}</button>
      </div>
    </Modal>
    <ImportEmployees open={imp} onClose={() => setImp(false)} deps={deps} existingCodes={rows.map((r) => r.code)} onDone={load} />
  </div>
}
