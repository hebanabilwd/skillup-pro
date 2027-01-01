import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n, pick } from '../lib/i18n'
import ExportButtons from '../components/ExportButtons'
import { Card, Badge, statusTone, Spinner, Table, fmtDate, Tabs, useToast, Modal, Field, Input, Select } from '../components/ui'
import { Check, X, Clock } from 'lucide-react'

export default function Requests({ onlyLeave = false }: { onlyLeave?: boolean }) {
  const { tenant, lang, can, profile, isSuper, role } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [tab, setTab] = useState('pending'); const [loading, setLoading] = useState(true)
  const [trail, setTrail] = useState<any>(null); const [detail, setDetail] = useState<any>(null)
  const [assignOpen, setAssignOpen] = useState(false); const [depts, setDepts] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([])
  const [pickedDept, setPickedDept] = useState(''); const [pickedMgr, setPickedMgr] = useState('')
  const [deptList, setDeptList] = useState<any[]>([])
  const [flt, setFlt] = useState({ emp: '', dept: '', type: '', from: '', to: '' })
  useEffect(() => { supabase.from('departments').select('id,name_en,name_ar').order('name_en').then(({ data }) => setDeptList(data || [])) }, [])

  const loadOrg = async () => {
    const [d, e] = await Promise.all([
      supabase.from('departments').select('id,name_en,name_ar,manager_id').order('name_en'),
      supabase.from('employees').select('id,first_name,last_name,code').order('code'),
    ])
    setDepts(d.data || []); setEmps(e.data || [])
  }
  const assignManager = async () => {
    if (!pickedDept || !pickedMgr) return toast(lang === 'ar' ? 'اختار القسم والمدير' : 'Pick a department and a manager', 'err')
    const { error } = await supabase.from('departments').update({ manager_id: pickedMgr }).eq('id', pickedDept)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'department.manager_set', entity: 'departments', entity_id: pickedDept, detail: pickedMgr })
    toast(lang === 'ar' ? 'اتعيّن مدير القسم' : 'Department manager set')
    setAssignOpen(false); setPickedDept(''); setPickedMgr(''); loadOrg(); load()
  }

  const load = async () => {
    const { data } = await supabase.from('requests').select('*, employees(first_name,last_name,first_name_ar,last_name_ar,code,job_title,manager_id,department_id), leave_types(name_en,name_ar)').order('created_at', { ascending: false })
    setRows(onlyLeave ? (data || []).filter((r) => r.type === 'leave') : (data || [])); setLoading(false)
  }
  useEffect(() => { load() }, [])
  useRealtime(['requests','request_approvals'], load)
  const [deptManagers, setDeptManagers] = useState<Record<string, string>>({})
  const [mgrsOf, setMgrsOf] = useState<string[]>([])
  useEffect(() => {
    supabase.from('departments').select('id,manager_id').then(({ data }) => {
      const m: Record<string, string> = {}
      ;(data || []).forEach((d: any) => { if (d.manager_id) m[d.id] = d.manager_id })
      setDeptManagers(m)
      setMgrsOf(Object.values(m))
    })
    supabase.from('employees').select('id,manager_id').then(({ data }) => {
      const list = (data || []).map((e: any) => e.manager_id).filter(Boolean)
      setMgrsOf((prev) => Array.from(new Set([...prev, ...list])))
    })
  }, [])
  const isOwnerRole = (role as any)?.key === 'company_owner'
  const myEmpId = (profile as any)?.employee_id || null
  // A request is decided by the requester's own manager: direct manager first, then the department manager.
  const requesterIsManager = (r: any) => mgrsOf.includes(r.employee_id)
  const isMyCall = (r: any) => {
    if (isSuper) return true
    if (!myEmpId) return false
    const direct = r.employees?.manager_id
    if (direct) return direct === myEmpId
    const dept = r.employees?.department_id ? deptManagers[r.employees.department_id] : null
    if (dept) return dept === myEmpId
    // no manager on the department: only the owner decides, and only for a manager's own request
    return isOwnerRole && requesterIsManager(r)
  }
  const hasApprover = (r: any) => !!(r.employees?.manager_id || (r.employees?.department_id && deptManagers[r.employees.department_id]))
  const list = useMemo(() => rows.filter((r) => tab === 'all' || r.status === tab)
    .filter((r) => !flt.emp || r.employee_id === flt.emp)
    .filter((r) => !flt.dept || r.employees?.department_id === flt.dept)
    .filter((r) => !flt.type || r.type === flt.type)
    .filter((r) => !flt.from || (r.from_date || r.created_at || '').slice(0, 10) >= flt.from)
    .filter((r) => !flt.to || (r.from_date || r.created_at || '').slice(0, 10) <= flt.to), [rows, tab, flt])

  const decide = async (r: any, decision: 'approved' | 'rejected', comment = '') => {
    const total = r.total_steps || 1
    const step = r.current_step || 1
    // an approval that still has steps left only advances the chain
    const advances = decision === 'approved' && step < total
    const patch = advances ? { current_step: step + 1 } : { status: decision, decided_at: new Date().toISOString() }
    const { error } = await supabase.from('requests').update(patch).eq('id', r.id)
    if (error) return toast(error.message, 'err')
    await supabase.from('request_approvals').insert({ tenant_id: tenant.id, request_id: r.id, step, approver_id: profile.id, approver_name: profile.full_name, decision, comment: advances ? (comment || 'Approved at this level, forwarded') : comment, decided_at: new Date().toISOString() })
    if (advances) {
      await supabase.from('notifications').insert({ tenant_id: tenant.id, profile_id: null, title: 'Request moved to the next approver', title_ar: 'انتقل الطلب للمرحلة التالية', body: r.title, kind: 'approval' })
      toast(`${t('req.step')} ${step}/${total} · ${t('common.saved')}`); load(); return
    }
    if (r.type === 'leave' && r.leave_type_id && decision === 'approved') {
      const { data: bal } = await supabase.from('leave_balances').select('*').eq('employee_id', r.employee_id).eq('leave_type_id', r.leave_type_id).maybeSingle()
      if (bal) await supabase.from('leave_balances').update({ used: Number(bal.used) + Number(r.days || 0), pending: Math.max(0, Number(bal.pending) - Number(r.days || 0)) }).eq('id', bal.id)
    }
    await supabase.from('notifications').insert({ tenant_id: tenant.id, profile_id: null, title: `Request ${decision}`, title_ar: `تم ${decision === 'approved' ? 'قبول' : 'رفض'} الطلب`, body: r.title, kind: 'approval' })
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'request.' + decision, entity: 'requests', entity_id: r.id, detail: r.title })
    toast(t('common.saved')); load()
  }

  const openTrail = async (r: any) => {
    const { data } = await supabase.from('request_approvals').select('*').eq('request_id', r.id).order('step')
    setTrail(data || []); setDetail(r)
  }

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{onlyLeave ? t('nav.leave') : t('nav.requests')}</h1><p className="text-xs text-slate-500">{list.length} {lang === 'ar' ? 'طلب' : 'requests'}</p></div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ExportButtons lang={lang} args={() => ({
          filename: `requests-${new Date().toISOString().slice(0, 10)}`,
          title: onlyLeave ? (lang === 'ar' ? 'الإجازات' : 'Leave') : (lang === 'ar' ? 'الطلبات' : 'Requests'),
          subtitle: tab === 'all' ? undefined : t('common.' + tab),
          tenant, lang,
          head: [lang === 'ar' ? 'النوع' : 'Type', lang === 'ar' ? 'الموظف' : 'Employee', lang === 'ar' ? 'العنوان' : 'Title', lang === 'ar' ? 'السبب' : 'Reason', lang === 'ar' ? 'من' : 'From', lang === 'ar' ? 'إلى' : 'To', lang === 'ar' ? 'الأيام' : 'Days', lang === 'ar' ? 'الحالة' : 'Status'],
          rows: list.map((r: any) => [r.type, `${r.employees?.first_name || ''} ${r.employees?.last_name || ''}`.trim(), r.title || '', r.reason || '', r.from_date || '', r.to_date || '', r.days || '', r.status]),
        })} />
        {can('employees.manage') && <button onClick={() => { setAssignOpen(true); loadOrg() }} className="btn-outline text-xs">{lang === 'ar' ? 'تعيين مدير للقسم' : 'Assign a department manager'}</button>}
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'pending', label: t('common.pending') }, { key: 'approved', label: t('common.approved') }, { key: 'rejected', label: t('common.rejected') }, { key: 'all', label: t('common.all') }]} />
    </div>
    <Card className="p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={flt.emp} onChange={(e: any) => setFlt({ ...flt, emp: e.target.value })} style={{ width: 'auto', minWidth: 150 }} options={[{ value: '', label: lang === 'ar' ? 'كل الموظفين' : 'All employees' }, ...emps.map((e) => ({ value: e.id, label: `${e.first_name} ${e.last_name} · ${e.code}` }))]} />
        <Select value={flt.dept} onChange={(e: any) => setFlt({ ...flt, dept: e.target.value })} style={{ width: 'auto', minWidth: 150 }} options={[{ value: '', label: lang === 'ar' ? 'كل الأقسام' : 'All departments' }, ...deptList.map((d) => ({ value: d.id, label: pick(d, 'name', lang) }))]} />
        <Select value={flt.type} onChange={(e: any) => setFlt({ ...flt, type: e.target.value })} style={{ width: 'auto', minWidth: 150 }} options={[{ value: '', label: lang === 'ar' ? 'كل الأنواع' : 'All types' }, ...[['leave', t('nav.leave')], ['permission', lang === 'ar' ? 'إذن' : 'Permission'], ['mission', lang === 'ar' ? 'مأمورية' : 'Mission'], ['overtime', lang === 'ar' ? 'إضافي' : 'Overtime'], ['advance', lang === 'ar' ? 'سلفة' : 'Advance']].map(([v, l]) => ({ value: v as string, label: l as string }))]} />
        <Input type="date" value={flt.from} onChange={(e: any) => setFlt({ ...flt, from: e.target.value })} style={{ width: 'auto' }} />
        <Input type="date" value={flt.to} onChange={(e: any) => setFlt({ ...flt, to: e.target.value })} style={{ width: 'auto' }} />
        {(flt.emp || flt.dept || flt.type || flt.from || flt.to) && <button onClick={() => setFlt({ emp: '', dept: '', type: '', from: '', to: '' })} className="btn-ghost text-xs">{lang === 'ar' ? 'امسح الفلاتر' : 'Clear'}</button>}
        <span className="ms-auto text-[11px] text-slate-400">{list.length} {lang === 'ar' ? 'طلب بعد الفلترة' : 'matching'}</span>
      </div>
    </Card>
    <Card><Table head={[t('common.type'), t('common.name'), t('common.reason'), t('common.date'), t('common.status'), '']} empty={list.length === 0 ? t('common.empty') : null}>
      {list.map((r) => <tr key={r.id} className="row-hover">
        <td className="td"><Badge tone={r.type === 'leave' ? 'violet' : r.type === 'advance' ? 'amber' : 'blue'}>{t('common.' + r.type) || r.type}</Badge></td>
        <td className="td"><p className="font-semibold">{lang === 'ar' ? `${r.employees?.first_name_ar || r.employees?.first_name} ${r.employees?.last_name_ar || r.employees?.last_name}` : `${r.employees?.first_name} ${r.employees?.last_name}`}</p><p className="text-[11px] text-slate-400">{r.employees?.code} · {r.title}</p></td>
        <td className="td max-w-[220px] truncate text-slate-500">{r.reason}</td>
        <td className="td">{fmtDate(r.from_date || r.created_at, lang)}{r.days ? ` · ${r.days} ${t('common.days')}` : ''}</td>
        <td className="td"><div className="flex flex-col gap-1"><Badge tone={statusTone(r.status)}>{t('common.' + r.status)}</Badge>{r.status === 'pending' && <span className="text-[10px] text-slate-400">{t('req.step')} {r.current_step || 1} / {r.total_steps || 1}</span>}{r.status === 'pending' && !hasApprover(r) && <span className="text-[10px] font-bold text-amber-600">{lang === 'ar' ? 'معلّق — مفيش مدير للقسم' : 'Blocked — no manager for the department'}</span>}</div></td>
        <td className="td text-end"><div className="flex justify-end gap-1">
          <button onClick={() => openTrail(r)} className="btn-ghost px-2 py-1 text-[11px]">{t('common.details')}</button>
          {r.status === 'pending' && isMyCall(r) && <>
            <button onClick={() => decide(r, 'approved')} className="btn-ghost px-2 py-1 text-[11px] text-emerald-600"><Check size={13} />{t('common.approve')}</button>
            <button onClick={() => decide(r, 'rejected')} className="btn-ghost px-2 py-1 text-[11px] text-rose-600"><X size={13} />{t('common.reject')}</button>
          </>}
        </div></td>
      </tr>)}
    </Table></Card>

    <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title || t('common.details')}>
      {detail && <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><p className="label">{t('common.type')}</p><p className="font-semibold">{detail.type}</p></div>
          <div><p className="label">{t('common.status')}</p><Badge tone={statusTone(detail.status)}>{t('common.' + detail.status)}</Badge></div>
          <div><p className="label">{t('common.from')}</p><p>{fmtDate(detail.from_date, lang)}</p></div>
          <div><p className="label">{t('common.to')}</p><p>{fmtDate(detail.to_date, lang)}</p></div>
          <div className="col-span-2"><p className="label">{t('common.reason')}</p><p className="text-slate-600">{detail.reason}</p></div>
        </div>
        <div><p className="label">{t('req.history')}</p>
          <div className="space-y-1.5">{(trail || []).map((s: any) => <div key={s.id} className="flex items-center gap-2 rounded-lg border border-slate-100 p-2 text-xs dark:border-white/10">
            <Clock size={13} className="text-slate-400" /><span className="flex-1">{s.approver_name} · {t('req.step')} {s.step}</span>
            <Badge tone={statusTone(s.decision || 'pending')}>{t('common.' + (s.decision || 'pending'))}</Badge>
          </div>)}
            {(trail || []).length === 0 && <p className="text-xs text-slate-400">{t('common.empty')}</p>}
          </div>
        </div>
      </div>}
    </Modal>

      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title={lang === 'ar' ? 'تعيين مدير للقسم' : 'Assign a department manager'}>
        <div className="space-y-3">
          <p className="text-[11px] text-slate-500">{lang === 'ar' ? 'الـHR بيعيّن المدير بس — قرار الطلبات بيفضل لمدير القسم.' : 'HR only assigns the manager — decisions stay with the department manager.'}</p>
          <Field label={lang === 'ar' ? 'القسم' : 'Department'}>
            <select className="input" value={pickedDept} onChange={(e: any) => setPickedDept(e.target.value)}>
              <option value="">{lang === 'ar' ? 'اختار القسم' : 'Pick a department'}</option>
              {depts.map((d: any) => <option key={d.id} value={d.id}>{(lang === 'ar' ? d.name_ar || d.name_en : d.name_en)}{d.manager_id ? (lang === 'ar' ? ' — له مدير' : ' — has a manager') : (lang === 'ar' ? ' — بدون مدير' : ' — no manager')}</option>)}
            </select>
          </Field>
          <Field label={lang === 'ar' ? 'المدير' : 'Manager'}>
            <select className="input" value={pickedMgr} onChange={(e: any) => setPickedMgr(e.target.value)}>
              <option value="">{lang === 'ar' ? 'اختار الموظف' : 'Pick an employee'}</option>
              {emps.map((e: any) => <option key={e.id} value={e.id}>{e.first_name} {e.last_name} ({e.code})</option>)}
            </select>
          </Field>
          <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setAssignOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={assignManager}>{lang === 'ar' ? 'تعيين' : 'Assign'}</button></div>
        </div>
      </Modal>
  </div>
}
