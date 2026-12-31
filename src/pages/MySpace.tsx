import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Spinner, Table, Badge, statusTone, fmtDate, fmtTime, fmtMoney, Stat, Avatar, Progress } from '../components/ui'
import { CalendarDays, Clock, Wallet, FileText, User } from 'lucide-react'
export default function MySpace({ tab }: { tab: string }) {
  const { profile, tenant, lang } = useAuth(); const { t } = useI18n()
  const [e, setE] = useState<any>(null); const [att, setAtt] = useState<any[]>([]); const [bal, setBal] = useState<any[]>([]); const [reqs, setReqs] = useState<any[]>([]); const [pay, setPay] = useState<any[]>([]); const [tasks, setTasks] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  useEffect(() => { (async () => {
    if (!profile?.employee_id) { setLoading(false); return }
    const [emp, a, b, r, p, tk] = await Promise.all([
      supabase.from('employees').select('*').eq('id', profile.employee_id).maybeSingle(),
      supabase.from('attendance').select('*').eq('employee_id', profile.employee_id).order('date', { ascending: false }).limit(20),
      supabase.from('leave_balances').select('*, leave_types(name_en,name_ar)').eq('employee_id', profile.employee_id),
      supabase.from('requests').select('*').eq('employee_id', profile.employee_id).order('created_at', { ascending: false }),
      supabase.from('payroll_lines').select('*, payroll_runs(month,status)').eq('employee_id', profile.employee_id),
      supabase.from('tasks').select('*').eq('assignee_id', profile.employee_id)])
    setE(emp.data); setAtt(a.data || []); setBal(b.data || []); setReqs(r.data || []); setPay(p.data || []); setTasks(tk.data || []); setLoading(false) })() }, [profile])
  if (loading) return <Spinner />
  if (!e) return <Card className="p-8 text-center text-sm text-slate-500">{lang === 'ar' ? 'هذا الحساب غير مرتبط بملف موظف.' : 'This account is not linked to an employee record.'}</Card>
  const cur = tenant?.currency || 'EGP'
  const permLimit = Number(((tenant as any)?.settings?.leave_defaults?.permissions_per_month) ?? 2)
  const thisMonth = new Date().toISOString().slice(0, 7)
  const permUsed = reqs.filter((r: any) => r.type === 'permission' && ['pending', 'approved'].includes(r.status) && String(r.from_date || r.created_at || '').slice(0, 7) === thisMonth).length
  return <div className="space-y-4">
    <Card className="p-5"><div className="flex items-center gap-4"><Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={56} />
      <div><h1 className="text-lg font-extrabold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</h1>
        <p className="text-xs text-slate-500">{e.job_title} · {e.code}</p></div>
      <div className="ms-auto flex gap-2"><Badge tone={statusTone(e.status)}>{t('common.' + e.status) || e.status}</Badge></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t('emp.salary')} value={fmtMoney(e.basic_salary, cur, lang)} icon={<Wallet size={16} />} />
        <Stat label={t('leave.balance')} value={bal.reduce((a, b) => a + (Number(b.entitled) - Number(b.used)), 0)} sub={t('common.days')} icon={<CalendarDays size={16} />} tone="green" />
        <Stat label={lang === 'ar' ? 'أذوني هذا الشهر' : 'My permissions this month'} value={`${permUsed} / ${permLimit}`} sub={lang === 'ar' ? 'إذن صباحي أو مسائي' : 'morning or evening'} icon={<Clock size={16} />} tone="amber" />
        <Stat label={t('nav.myTasks')} value={tasks.filter((x) => x.status !== 'done').length} icon={<FileText size={16} />} tone="amber" />
      </div>
    </Card>
    {tab === 'attendance' && <Card><CardHead title={t('nav.myAttendance')} /><Table head={[t('common.date'), t('att.checkIn'), t('att.checkOut'), t('att.worked'), t('common.status')]}>
      {att.map((a) => <tr key={a.id} className="row-hover"><td className="td">{fmtDate(a.date, lang)}</td><td className="td">{fmtTime(a.check_in)}</td><td className="td">{fmtTime(a.check_out)}</td><td className="td">{Math.round((a.worked_minutes || 0) / 60)}h</td><td className="td"><Badge tone={statusTone(a.status)}>{t('att.' + a.status)}</Badge></td></tr>)}
    </Table></Card>}
    {tab === 'leave' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHead title={t('leave.balance')} /><div className="space-y-3 px-5 pb-5">{bal.map((b) => <div key={b.id}><div className="mb-1 flex justify-between text-xs"><span>{pick(b.leave_types || {}, 'name', lang)}</span><span className="font-bold">{Number(b.entitled) - Number(b.used) - Number(b.pending || 0)} / {b.entitled}{Number(b.pending || 0) > 0 ? <span className="ms-1 text-[10px] font-normal text-amber-600">({Number(b.pending)} {lang === 'ar' ? 'معلّق' : 'pending'})</span> : null}</span></div><Progress value={(Number(b.entitled) - Number(b.used) - Number(b.pending || 0)) / Math.max(1, Number(b.entitled)) * 100} /></div>)}</div></Card>
      <Card><CardHead title={t('nav.myRequests')} /><Table head={[t('common.reason'), t('common.days'), t('common.status')]}>{reqs.map((r) => <tr key={r.id} className="row-hover"><td className="td">{r.title}</td><td className="td">{r.days || '—'}</td><td className="td"><Badge tone={statusTone(r.status)}>{t('common.' + r.status)}</Badge></td></tr>)}</Table></Card>
    </div>}
    {tab === 'payslips' && <Card><CardHead title={t('nav.myPayslips')} /><Table head={[t('common.month'), t('pay.gross'), t('pay.net'), t('common.status')]}>
      {pay.map((p) => <tr key={p.id} className="row-hover"><td className="td">{fmtDate(p.payroll_runs?.month, lang)}</td><td className="td">{fmtMoney(p.gross, cur, lang)}</td><td className="td font-bold">{fmtMoney(p.net, cur, lang)}</td><td className="td"><Badge tone={statusTone(p.payroll_runs?.status)}>{t('pay.' + p.payroll_runs?.status)}</Badge></td></tr>)}
    </Table></Card>}
    {tab === 'tasks' && <Card><CardHead title={t('nav.myTasks')} /><Table head={[t('common.name'), t('common.priority'), t('common.due'), t('common.status')]}>
      {tasks.map((x) => <tr key={x.id} className="row-hover"><td className="td">{x.title}</td><td className="td"><Badge tone={statusTone(x.priority)}>{t('common.' + x.priority)}</Badge></td><td className="td">{fmtDate(x.due_date, lang)}</td><td className="td"><Badge tone={statusTone(x.status)}>{t('common.' + x.status) || x.status}</Badge></td></tr>)}
    </Table></Card>}
    {tab === 'profile' && <Card><CardHead title={t('nav.myProfile')} /><div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
      {[[t('common.email'), e.email], [t('common.phone'), e.phone], [t('common.joinDate'), fmtDate(e.join_date, lang)], [t('common.type'), e.employment_type], ['National ID', e.national_id || '—'], [t('common.status'), e.status]].map(([k, v]: any, i) => <div key={i}><p className="label">{k}</p><p className="text-sm">{v || '—'}</p></div>)}
    </div></Card>}
  </div>
}
