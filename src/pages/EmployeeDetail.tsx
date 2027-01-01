import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Badge, statusTone, Tabs, Avatar, Spinner, fmtDate, fmtMoney, fmtTime, Field, Input, Modal, useToast, Table, Progress } from '../components/ui'
import { ArrowLeft, Mail, Phone, Building2, CalendarDays, Wallet, FileText, Archive, KeyRound, UserPlus, Copy, Eye } from 'lucide-react'
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_KEY } from '../lib/supabase'

export default function EmployeeDetail() {
  const { id } = useParams(); const nav = useNavigate()
  const { tenant, lang, can, profile, permissions, isSuper } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [e, setE] = useState<any>(null); const [deps, setDeps] = useState<any[]>([]); const [att, setAtt] = useState<any[]>([]); const [leave, setLeave] = useState<any[]>([]); const [docs, setDocs] = useState<any[]>([]); const [pay, setPay] = useState<any[]>([]); const [reqs, setReqs] = useState<any[]>([]); const [mis, setMis] = useState<any[]>([])
  const liveLabel: any = { mission: ['في مأمورية', 'On a mission'], present: ['حاضر', 'Present'], leave: ['في إجازة', 'On leave'], absent: ['غايب', 'Absent'], not_in: ['لسه مسجلش', 'Not checked in'] }
  const liveTone: any = { mission: 'violet', present: 'green', leave: 'blue', absent: 'red', not_in: 'slate' }
  const [tab, setTab] = useState('profile'); const [edit, setEdit] = useState(false); const [form, setForm] = useState<any>({})
  const [acc, setAcc] = useState<any>(null); const [accBusy, setAccBusy] = useState(false); const [showPw, setShowPw] = useState(false); const [accEmail, setAccEmail] = useState(''); const [accPw, setAccPw] = useState('')
  const genPw = () => { const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%*-_'; const a = new Uint32Array(12); crypto.getRandomValues(a); return 'Emp' + Array.from(a).map((n) => set[n % set.length]).join('') }
  const [roles, setRoles] = useState<any[]>([]); const [roleId, setRoleId] = useState<string>('')
  const myPerms = permissions || []
  // HR can hand out a role only if it grants nothing beyond what HR itself has
  // HR runs the company, so any role inside the company can be assigned. Only platform-level
  // roles are out of reach (that is the platform owner's), and other companies are blocked by RLS.
  const PLATFORM_ROLES = ['super_admin', 'platform_owner', 'platform_admin']
  const assignable = (r: any) => isSuper || !PLATFORM_ROLES.includes(r.key)
  const loadAcc = async () => {
    const { data } = await supabase.from('profiles').select('id,email,role_id').eq('employee_id', id).maybeSingle()
    setAcc(data); setRoleId(data?.role_id || '')
    const { data: rs } = await supabase.from('roles').select('id,key,name_en,name_ar,permissions').order('name_en')
    setRoles(rs || [])
    if (!data?.role_id && rs) { const emp = rs.find((r: any) => r.key === 'employee'); if (emp) setRoleId(emp.id) }
  }
  useEffect(() => { loadAcc() }, [id])

  const changeRole = async (newId: string) => {
    const r = roles.find((x: any) => x.id === newId)
    if (!r) return
    if (!assignable(r)) return toast(lang === 'ar' ? 'الدور ده أعلى من صلاحياتك — الترقية دي عند صاحب الشركة أو صاحب المنصة' : 'That role is above your permissions — only the owner or platform owner can assign it', 'err')
    const { error } = await supabase.from('profiles').update({ role_id: newId }).eq('id', acc.id)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'user.role_changed', entity: 'profiles', entity_id: acc.id, detail: `${acc.email} → ${r.key}` })
    setRoleId(newId); toast(lang === 'ar' ? 'اتغيّر الدور — بيسري على السايدبار والصلاحيات فورًا' : 'Role changed — applies to the sidebar and permissions immediately')
  }
  const createAccount = async () => {
    if (!e) return
    const email = (accEmail || e.email || '').trim().toLowerCase()
    const pw = accPw || genPw()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast(lang === 'ar' ? 'اكتب إيميل صحيح' : 'Enter a valid email', 'err')
    setAccBusy(true)
    try {
      const tmp = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'emp-' + id } })
      const { data: up, error } = await tmp.auth.signUp({ email, password: pw })
      if (error) throw error
      const uid = up.user?.id
      if (!uid) throw new Error('no user id')
      const chosen = roles.find((r: any) => r.id === roleId)
      if (chosen && !assignable(chosen)) throw new Error(lang === 'ar' ? 'الدور المختار أعلى من صلاحياتك' : 'The selected role is above your permissions')
      const { error: pErr } = await supabase.from('profiles').insert({ id: uid, tenant_id: tenant.id, role_id: chosen?.id, full_name: `${e.first_name} ${e.last_name}`.trim(), email, employee_id: id, must_change_password: true, lang: lang })
      if (pErr) throw pErr
      await supabase.from('employees').update({ email, initial_password: pw }).eq('id', id)
      await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'user.created', entity: 'profiles', entity_id: uid, detail: `Login account for ${e.code} (${email})` })
      toast(lang === 'ar' ? 'اتعمل حساب الدخول' : 'Login account created')
      setAccPw(''); loadAcc(); load()
    } catch (err: any) { toast(String(err.message || err), 'err') } finally { setAccBusy(false) }
  }

  const load = async () => {
    const { data } = await supabase.from('employees').select('*').eq('id', id).maybeSingle()
    setE(data); setForm(data || {})
    const [d, a, l, doc, p, rq, ms] = await Promise.all([
      supabase.from('departments').select('*'),
      supabase.from('attendance').select('*').eq('employee_id', id).order('date', { ascending: false }).limit(20),
      supabase.from('leave_balances').select('*, leave_types(name_en,name_ar,color)').eq('employee_id', id),
      supabase.from('documents').select('*').eq('employee_id', id),
      supabase.from('payroll_lines').select('*, payroll_runs(month,status)').eq('employee_id', id).limit(12),
      supabase.from('requests').select('id,type,title,status,from_date,to_date,created_at').eq('employee_id', id).order('created_at', { ascending: false }).limit(10),
      supabase.from('missions').select('id,destination,purpose,status,started_at,ended_at,distance_km,client_name,driver_name,transport').eq('employee_id', id).order('created_at', { ascending: false }).limit(10),
    ])
    setDeps(d.data || []); setAtt(a.data || []); setLeave(l.data || []); setDocs(doc.data || []); setPay(p.data || []); setReqs(rq.data || []); setMis(ms.data || [])
  }
  useEffect(() => { load() }, [id])

  if (!e) return <Spinner />
  const cur = tenant?.currency || 'EGP'
  const save = async () => {
    const { error } = await supabase.from('employees').update({
      first_name: form.first_name, last_name: form.last_name, first_name_ar: form.first_name_ar, last_name_ar: form.last_name_ar,
      email: form.email, phone: form.phone, job_title: form.job_title, department_id: form.department_id || null,
      basic_salary: Number(form.basic_salary || 0), housing_allowance: Number(form.housing_allowance || 0), transport_allowance: Number(form.transport_allowance || 0), status: form.status,
    }).eq('id', id)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'employee.updated', entity: 'employees', entity_id: id, detail: `Updated ${form.first_name} ${form.last_name}` })
    toast(t('common.saved')); setEdit(false); load()
  }
  const archive = async () => {
    await supabase.from('employees').update({ status: 'archived' }).eq('id', id)
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'employee.archived', entity: 'employees', entity_id: id, detail: `Archived ${e.first_name} ${e.last_name}` })
    toast(t('common.saved')); load()
  }

  const todayCairo = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
  const liveMis = mis.find((m) => m.status === 'active')
  const todayAtt = att.find((a) => String(a.date).slice(0, 10) === todayCairo)
  const liveKey = liveMis ? 'mission' : !todayAtt ? 'not_in' : todayAtt.status === 'on_leave' ? 'leave' : ['present', 'late', 'remote'].includes(todayAtt.status) ? 'present' : todayAtt.status === 'absent' ? 'absent' : 'not_in'
  return <div className="space-y-4">
    <button onClick={() => nav('/app/employees')} className="btn-ghost text-xs"><ArrowLeft size={14} className="rtl:rotate-180" />{t('nav.employees')}</button>
    <Card className="p-5">
      <div className="flex flex-wrap items-start gap-4">
        <Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-extrabold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</h1>
            <Badge tone={statusTone(e.status)}>{t('common.' + e.status) || e.status}</Badge>
            <Badge tone={liveTone[liveKey]}>{lang === 'ar' ? liveLabel[liveKey][0] : liveLabel[liveKey][1]}</Badge>
            <span className="font-mono text-[11px] text-slate-400">{e.code}</span>
          </div>
          <p className="text-sm text-slate-500">{e.job_title} · {pick(deps.find((d) => d.id === e.department_id) || {}, 'name', lang)}</p>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1"><Mail size={13} />{e.email || '—'}</span>
            <span className="flex items-center gap-1"><Phone size={13} />{e.phone || '—'}</span>
            <span className="flex items-center gap-1"><CalendarDays size={13} />{fmtDate(e.join_date, lang)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {can('employees.manage') && <button onClick={() => setEdit(true)} className="btn-outline text-xs">{t('common.edit')}</button>}
          {can('employees.manage') && e.status !== 'archived' && <button onClick={archive} className="btn-ghost text-xs text-rose-600"><Archive size={14} />{t('emp.archive')}</button>}
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] font-bold uppercase text-slate-400">{t('emp.salary')}</p><p className="text-sm font-extrabold">{fmtMoney(e.basic_salary, cur, lang)}</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] font-bold uppercase text-slate-400">{t('pay.allowances')}</p><p className="text-sm font-extrabold">{fmtMoney((e.housing_allowance || 0) + (e.transport_allowance || 0) + (e.other_allowance || 0), cur, lang)}</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] font-bold uppercase text-slate-400">{t('common.manager')}</p><p className="text-sm font-extrabold">{e.manager_id ? '—' : t('common.none')}</p></div>
      </div>
    </Card>

    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'profile', label: t('emp.personal') }, { key: 'attendance', label: t('emp.attendance') }, { key: 'leave', label: t('emp.leave') }, { key: 'payslips', label: t('emp.payroll') }, { key: 'documents', label: t('emp.documents') }, { key: 'activity', label: lang === 'ar' ? 'الحالة والنشاط' : 'Status & activity' }, { key: 'account', label: lang === 'ar' ? 'حساب الدخول' : 'Login account' }]} />

    {tab === 'profile' && <Card className="p-5"><div className="grid gap-4 sm:grid-cols-2">
      {[[t('common.department'), pick(deps.find((d) => d.id === e.department_id) || {}, 'name', lang)], [t('common.branch'), '—'], [t('common.joinDate'), fmtDate(e.join_date, lang)], [t('common.type'), e.employment_type], ['National ID', e.national_id || '—'], ['Birth date', fmtDate(e.birth_date, lang)], ['Address', e.address || '—'], ['Emergency', e.emergency_name ? `${e.emergency_name} · ${e.emergency_phone}` : '—']].map(([k, v], i) =>
        <div key={i}><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</p><p className="text-sm">{v || '—'}</p></div>)}
    </div></Card>}

    {tab === 'activity' && <div className="space-y-4">
      <Card><CardHead title={lang === 'ar' ? 'الرصيد المتبقي' : 'Remaining balance'} />
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
          {leave.length === 0 && <p className="text-xs text-slate-500">{lang === 'ar' ? 'مفيش أرصدة مسجلة.' : 'No balances recorded.'}</p>}
          {leave.map((l) => <div key={l.id} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
            <p className="text-[11px] font-bold text-slate-500">{lang === 'ar' ? (l.leave_types?.name_ar || l.leave_types?.name_en) : (l.leave_types?.name_en || l.leave_types?.name_ar)}</p>
            <p className="text-lg font-extrabold">{Number(l.entitled || 0) - Number(l.used || 0)} <span className="text-xs font-semibold text-slate-400">/ {Number(l.entitled || 0)}</span></p>
            <p className="text-[10px] text-slate-400">{lang === 'ar' ? 'مستخدم' : 'used'}: {Number(l.used || 0)}</p>
          </div>)}
        </div></Card>
      <Card><CardHead title={lang === 'ar' ? 'آخر الطلبات' : 'Latest requests'} />
        <Table head={[lang === 'ar' ? 'النوع' : 'Type', lang === 'ar' ? 'العنوان' : 'Title', lang === 'ar' ? 'من' : 'From', lang === 'ar' ? 'إلى' : 'To', t('common.status')]} empty={reqs.length === 0 ? t('common.empty') : null}>
          {reqs.map((r) => <tr key={r.id} className="row-hover"><td className="td">{r.type}</td><td className="td">{r.title || '—'}</td><td className="td">{fmtDate(r.from_date, lang)}</td><td className="td">{fmtDate(r.to_date, lang)}</td><td className="td"><Badge tone={statusTone(r.status)}>{t('common.' + r.status) || r.status}</Badge></td></tr>)}
        </Table></Card>
      <Card><CardHead title={lang === 'ar' ? 'المأموريات' : 'Missions'} sub={liveMis ? (lang === 'ar' ? 'فيه مأمورية شغالة دلوقتي' : 'A mission is running now') : undefined} />
        <Table head={[lang === 'ar' ? 'الجهة' : 'Client', lang === 'ar' ? 'السبب' : 'Purpose', lang === 'ar' ? 'البداية' : 'Start', lang === 'ar' ? 'المسافة' : 'Distance', t('common.status')]} empty={mis.length === 0 ? t('common.empty') : null}>
          {mis.map((m) => <tr key={m.id} className="row-hover"><td className="td">{m.destination || m.client_name || '—'}{m.driver_name ? <p className="text-[11px] text-slate-400">{lang === 'ar' ? 'سائق' : 'Driver'}: {m.driver_name}</p> : null}</td><td className="td">{m.purpose || '—'}</td><td className="td">{fmtDate(m.started_at, lang)}</td><td className="td">{Number(m.distance_km || 0).toFixed(1)} km</td><td className="td"><Badge tone={statusTone(m.status) || 'slate'}>{m.status === 'active' ? (lang === 'ar' ? 'شغالة' : 'Running') : m.status}</Badge></td></tr>)}
        </Table></Card>
    </div>}

    {tab === 'attendance' && <Card><Table head={[t('common.date'), t('att.checkIn'), t('att.checkOut'), t('att.worked'), t('att.lateMin'), t('common.status')]}>
      {att.map((a) => <tr key={a.id} className="row-hover"><td className="td">{fmtDate(a.date, lang)}</td><td className="td">{fmtTime(a.check_in)}</td><td className="td">{fmtTime(a.check_out)}</td><td className="td">{Math.round((a.worked_minutes || 0) / 60)}h</td><td className="td">{a.late_minutes || 0}</td><td className="td"><Badge tone={statusTone(a.status)}>{t('att.' + a.status) || a.status}</Badge></td></tr>)}
    </Table></Card>}

    {tab === 'leave' && <Card><Table head={[t('leave.type'), t('leave.entitled'), t('leave.used'), t('leave.pending'), t('leave.balance')]}>
      {leave.map((l) => { const bal = Number(l.entitled) - Number(l.used); return <tr key={l.id} className="row-hover"><td className="td">{pick(l.leave_types || {}, 'name', lang)}</td><td className="td">{l.entitled}</td><td className="td">{l.used}</td><td className="td">{l.pending}</td>
        <td className="td"><div className="flex items-center gap-2"><Progress value={(bal / Math.max(1, Number(l.entitled))) * 100} /><span className="text-xs font-bold">{bal}</span></div></td></tr> })}
    </Table></Card>}

    {tab === 'payslips' && <Card><Table head={[t('common.month'), t('pay.gross'), t('pay.deductions'), t('pay.net'), t('common.status')]}>
      {pay.map((p) => <tr key={p.id} className="row-hover"><td className="td">{fmtDate(p.payroll_runs?.month, lang)}</td><td className="td">{fmtMoney(p.gross, cur, lang)}</td><td className="td">{fmtMoney((p.insurance || 0) + (p.tax || 0) + (p.absence_deduction || 0), cur, lang)}</td><td className="td font-bold">{fmtMoney(p.net, cur, lang)}</td><td className="td"><Badge tone={statusTone(p.payroll_runs?.status)}>{t('pay.' + p.payroll_runs?.status)}</Badge></td></tr>)}
    </Table></Card>}

    {tab === 'account' && <Card><CardHead title={lang === 'ar' ? 'حساب الدخول' : 'Login account'} sub={lang === 'ar' ? 'الحساب بيتعمل من الـ HR ومربوط بملف الموظف' : 'Created by HR and linked to this employee record'} />
      <div className="space-y-3 px-5 pb-5">
        {acc ? <>
          <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <div className="flex justify-between"><span className="text-slate-500">{t('common.email')}</span><span className="font-mono text-xs font-bold">{acc.email}</span></div>
            <div className="mt-1 flex items-center justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الباسورد الأولي' : 'Initial password'}</span>
              <span className="flex items-center gap-2 font-mono text-xs font-bold">{e.initial_password ? (showPw ? e.initial_password : '••••••••') : '—'}
                {e.initial_password && <><button onClick={() => setShowPw((v) => !v)} className="btn-ghost p-1"><Eye size={13} /></button>
                <button onClick={() => { navigator.clipboard?.writeText(`Email: ${acc.email}\nPassword: ${e.initial_password}\nLogin: https://hebanabilwd.github.io/skillup-pro/`); toast('Copied') }} className="btn-ghost p-1"><Copy size={13} /></button></>}</span></div>
          </div>
          <Field label={lang === 'ar' ? 'الدور والصلاحيات' : 'Role & permissions'}>
            <select className="input" value={roleId} onChange={(ev: any) => changeRole(ev.target.value)}>
              {roles.map((r: any) => <option key={r.id} value={r.id} disabled={!assignable(r)}>{lang === 'ar' ? r.name_ar : r.name_en}{assignable(r) ? '' : ' — ' + (lang === 'ar' ? 'دور منصة — لصاحب المنصة فقط' : 'platform role — platform owner only')}</option>)}
            </select>
          </Field>
          <p className="text-[11px] text-slate-500">{e.initial_password ? (lang === 'ar' ? 'الباسورد ده ظاهر لك لحد ما الموظف يغيّره بنفسه، وبعدها بيختفي نهائي.' : 'Visible to you until the employee changes it, then it is cleared for good.') : (lang === 'ar' ? 'الموظف غيّر الباسورد، فمبقاش ظاهر.' : 'The employee changed their password, so it is no longer stored.')}</p>
          <p className="text-[11px] text-slate-400">{lang === 'ar' ? 'أول دخول الموظف لازم يغيّر الباسورد (تأكيد بالإيميل).' : 'On first sign-in the employee must set a new password (email confirmation).'}</p>
        </> : <>
          <Field label={t('common.email')}><Input value={accEmail || e.email || ''} onChange={(ev: any) => setAccEmail(ev.target.value)} placeholder="name@isg-arias.com" /></Field>
          <Field label={lang === 'ar' ? 'الباسورد الأولي (هيتسلم للموظف)' : 'Initial password (handed to the employee)'}>
            <div className="flex gap-2"><Input value={accPw} onChange={(ev: any) => setAccPw(ev.target.value)} placeholder={lang === 'ar' ? 'اتركه فاضي لتوليد واحد' : 'Leave empty to generate one'} /><button className="btn-outline text-xs" onClick={() => setAccPw(genPw())}>{lang === 'ar' ? 'توليد' : 'Generate'}</button></div>
          </Field>
          <Field label={lang === 'ar' ? 'الدور' : 'Role'}>
            <select className="input" value={roleId} onChange={(ev: any) => setRoleId(ev.target.value)}>
              {roles.map((r: any) => <option key={r.id} value={r.id} disabled={!assignable(r)}>{lang === 'ar' ? r.name_ar : r.name_en}{assignable(r) ? '' : ' — ' + (lang === 'ar' ? 'دور منصة — لصاحب المنصة فقط' : 'platform role — platform owner only')}</option>)}
            </select>
          </Field>
          <button onClick={createAccount} disabled={accBusy} className="btn-primary text-xs"><UserPlus size={14} />{accBusy ? t('common.loading') : (lang === 'ar' ? 'إنشاء حساب دخول' : 'Create login account')}</button>
          <p className="text-[11px] text-slate-400">{lang === 'ar' ? 'الموظف مش بيسجل بنفسه — الحساب بيتعمل هنا وبيتسلم له الإيميل والباسورد.' : 'Employees do not self-register: the account is created here and the credentials are handed over.'}</p>
        </>}
      </div></Card>}

    {tab === 'documents' && <Card><Table head={[t('common.name'), t('doc.category'), t('common.date')]}>
      {docs.map((d) => <tr key={d.id} className="row-hover"><td className="td flex items-center gap-2"><FileText size={14} className="text-slate-400" />{d.name}</td><td className="td">{d.category}</td><td className="td">{fmtDate(d.uploaded_at, lang)}</td></tr>)}
      {docs.length === 0 && <tr><td className="td text-slate-400" colSpan={3}>{t('common.empty')}</td></tr>}
    </Table></Card>}

    <Modal open={edit} onClose={() => setEdit(false)} title={t('emp.edit')} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('emp.firstName')}><Input value={form.first_name || ''} onChange={(ev: any) => setForm({ ...form, first_name: ev.target.value })} /></Field>
        <Field label={t('emp.lastName')}><Input value={form.last_name || ''} onChange={(ev: any) => setForm({ ...form, last_name: ev.target.value })} /></Field>
        <Field label={t('common.email')}><Input value={form.email || ''} onChange={(ev: any) => setForm({ ...form, email: ev.target.value })} /></Field>
        <Field label={t('common.phone')}><Input value={form.phone || ''} onChange={(ev: any) => setForm({ ...form, phone: ev.target.value })} /></Field>
        <Field label={t('common.jobTitle')}><Input value={form.job_title || ''} onChange={(ev: any) => setForm({ ...form, job_title: ev.target.value })} /></Field>
        <Field label={t('common.department')}><select className="input" value={form.department_id || ''} onChange={(ev: any) => setForm({ ...form, department_id: ev.target.value })}>{deps.map((d) => <option key={d.id} value={d.id}>{pick(d, 'name', lang)}</option>)}</select></Field>
        <Field label={t('emp.salary')}><Input type="number" value={form.basic_salary || 0} onChange={(ev: any) => setForm({ ...form, basic_salary: ev.target.value })} /></Field>
        <Field label={t('common.status')}><select className="input" value={form.status} onChange={(ev: any) => setForm({ ...form, status: ev.target.value })}>{['active', 'probation', 'on_leave', 'terminated', 'archived'].map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setEdit(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={save}>{t('common.save')}</button></div>
    </Modal>
  </div>
}
