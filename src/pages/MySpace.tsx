import React, { useEffect, useState } from 'react'
import { statusLabel } from '../components/ui'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Spinner, Table, Badge, statusTone, fmtDate, fmtTime, fmtMoney, Stat, Avatar, Progress } from '../components/ui'
import { CalendarDays, Clock, Wallet, FileText, User, Megaphone } from 'lucide-react'
export default function MySpace({ tab }: { tab: string }) {
  const { profile, tenant, lang } = useAuth(); const { t } = useI18n()
  const [e, setE] = useState<any>(null); const [att, setAtt] = useState<any[]>([]); const [bal, setBal] = useState<any[]>([]); const [reqs, setReqs] = useState<any[]>([]); const [pay, setPay] = useState<any[]>([]); const [tasks, setTasks] = useState<any[]>([]); const [mis, setMis] = useState<any[]>([]); const [nt, setNt] = useState<any[]>([]); const [mmsg, setMmsg] = useState<any>(null); const [rule, setRule] = useState<any>(null); const [loading, setLoading] = useState(true)
  useEffect(() => { (async () => {
    if (!profile?.employee_id) { setLoading(false); return }
    const [emp, a, b, r, p, tk, ms, nf, mm] = await Promise.all([
      supabase.from('employees').select('*').eq('id', profile.employee_id).maybeSingle(),
      supabase.from('attendance').select('*').eq('employee_id', profile.employee_id).order('date', { ascending: false }).limit(20),
      supabase.from('leave_balances').select('*, leave_types(name_en,name_ar)').eq('employee_id', profile.employee_id),
      supabase.from('requests').select('*').eq('employee_id', profile.employee_id).order('created_at', { ascending: false }),
      supabase.from('payroll_lines').select('*, payroll_runs(month,status)').eq('employee_id', profile.employee_id),
      supabase.from('tasks').select('*').eq('assignee_id', profile.employee_id),
      supabase.from('missions').select('id,status,client_name,place_address,starts_planned,created_at').eq('employee_id', profile.employee_id).order('created_at', { ascending: false }).limit(5),
      supabase.from('notifications').select('id,title,title_ar,body,read_at,created_at').or(`profile_id.is.null,profile_id.eq.${profile.id}`).order('created_at', { ascending: false }).limit(5),
      supabase.from('morning_message_log').select('id,read_at,message_id,morning_messages(body)').eq('profile_id', profile.id).eq('sent_for', new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })).maybeSingle()])
    setE(emp.data); setAtt(a.data || []); setBal(b.data || []); setReqs(r.data || []); setPay(p.data || []); setTasks(tk.data || []); setMis(ms.data || []); setNt(nf.data || []); setMmsg(mm.data || null); setLoading(false) })() }, [profile])
  useEffect(() => { (async () => {
    if (!profile?.id) return
    const { data } = await supabase.from('company_rules').select('id,title,title_ar,body_ar,body,published_at').order('published_at', { ascending: false }).limit(1).maybeSingle()
    if (!data) return
    const days = Number(((tenant as any)?.settings?.rules_banner_days) ?? 5)
    if ((Date.now() - new Date((data as any).published_at).getTime()) / 86400000 > days) return
    const { data: rd } = await supabase.from('company_rule_reads').select('rule_id').eq('profile_id', profile.id).eq('rule_id', (data as any).id).maybeSingle()
    if (!rd) setRule(data)
  })() }, [profile])
  if (loading) return <Spinner />
  if (!e) return <Card className="p-8 text-center text-sm text-slate-500">{lang === 'ar' ? 'هذا الحساب غير مرتبط بملف موظف.' : 'This account is not linked to an employee record.'}</Card>
  const cur = tenant?.currency || 'EGP'
  const permLimit = Number(((tenant as any)?.settings?.leave_defaults?.permissions_per_month) ?? 2)
  const thisMonth = new Date().toISOString().slice(0, 7)
  const permUsed = reqs.filter((r: any) => r.type === 'permission' && ['pending', 'approved'].includes(r.status) && String(r.from_date || r.created_at || '').slice(0, 7) === thisMonth).length
  return <div className="space-y-4">
    <Card className="p-5"><div className="flex items-center gap-4"><Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={56} />
      <div><h1 className="text-lg font-extrabold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</h1>
        <p className="text-xs text-slate-500">{(lang === 'ar' ? (e.job_title_ar || e.job_title) : e.job_title)} · {e.code}</p></div>
      <div className="ms-auto flex gap-2"><Badge tone={statusTone(e.status)}>{statusLabel(e.status, lang)}</Badge></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t('emp.salary')} value={fmtMoney(e.basic_salary, cur, lang)} icon={<Wallet size={16} />} />
        <Stat label={t('leave.balance')} value={bal.reduce((a, b) => a + (Number(b.entitled) - Number(b.used)), 0)} sub={t('common.days')} icon={<CalendarDays size={16} />} tone="green" />
        <Stat label={lang === 'ar' ? 'أذوني هذا الشهر' : 'My permissions this month'} value={`${permUsed} / ${permLimit}`} sub={lang === 'ar' ? 'إذن صباحي أو مسائي' : 'morning or evening'} icon={<Clock size={16} />} tone="amber" />
        <Stat label={t('nav.myTasks')} value={tasks.filter((x) => x.status !== 'done').length} icon={<FileText size={16} />} tone="amber" />
      </div>
    </Card>
    {rule && <Card className="overflow-hidden border-brand-200/70 bg-gradient-to-l from-brand-50 via-white to-violet-50/60 dark:from-white/5 dark:via-transparent dark:to-white/5">
      <div className="flex flex-wrap items-start gap-3 p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white"><Megaphone size={18} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><p className="text-[11px] font-bold text-brand-700 dark:text-brand-400">{lang === 'ar' ? 'قرار جديد من الشركة' : 'New company decision'}</p><Badge tone="violet">{lang === 'ar' ? 'جديد' : 'New'}</Badge></div>
          <p className="mt-1 text-sm font-extrabold">{lang === 'ar' ? (rule.title_ar || rule.title) : rule.title}</p>
          <p className="mt-1 line-clamp-2 text-xs text-slate-500">{lang === 'ar' ? (rule.body_ar || rule.body) : (rule.body || rule.body_ar)}</p>
        </div>
        <Link to="/app/rules" className="btn-primary shrink-0 text-xs">{lang === 'ar' ? 'اقرأ القرار' : 'Read it'}</Link>
      </div>
    </Card>}
    {mmsg && <Card className="overflow-hidden border-amber-200/70 bg-gradient-to-l from-amber-50 via-white to-brand-50/60 dark:from-white/5 dark:via-transparent dark:to-white/5">
      <div className="flex items-start gap-3 p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15">☀️</div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">{lang === 'ar' ? 'رسالة الصباح' : 'Morning message'}</p>
          <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-700 dark:text-slate-200">{(mmsg as any).morning_messages?.body || ''}</p>
        </div>
        {!mmsg.read_at && <button onClick={async () => { await supabase.from('morning_message_log').update({ read_at: new Date().toISOString() }).eq('id', mmsg.id); setMmsg({ ...mmsg, read_at: new Date().toISOString() }) }} className="shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-amber-700 shadow-sm dark:bg-white/10">{lang === 'ar' ? 'تم' : 'OK'}</button>}
      </div>
    </Card>}
    {tab === 'profile' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHead title={lang === 'ar' ? 'مأمورياتي' : 'My missions'} right={<Link to="/app/missions" className="text-xs font-semibold text-brand-600">{t('common.details')}</Link>} />
        <div className="px-5 pb-5">
          {(() => { const act = mis.find((x: any) => x.status === 'active'); const last = mis.filter((x: any) => x.status !== 'active')[0]
            return <div className="space-y-3">
              {act ? <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <div className="flex items-center gap-2"><Badge tone="green">{lang === 'ar' ? 'شغالة دلوقتي' : 'Active now'}</Badge><span className="text-xs text-slate-500">{fmtDate(act.created_at, lang)}</span></div>
                <p className="mt-1 text-sm font-bold">{act.client_name || act.purpose || '-'}</p>
                <p className="text-xs text-slate-500">{act.place_address || '-'}</p></div>
              : <p className="text-xs text-slate-500">{lang === 'ar' ? 'مفيش مأمورية شغالة دلوقتي.' : 'No active mission right now.'}</p>}
              {last ? <div className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-2"><Badge tone={statusTone(last.status)}>{last.status}</Badge><span className="text-xs text-slate-500">{fmtDate(last.created_at, lang)}</span></div>
                <p className="mt-1 text-sm font-semibold">{last.client_name || last.purpose || '-'}</p>
                <p className="text-xs text-slate-500">{last.place_address || '-'}</p></div>
              : <p className="text-xs text-slate-500">{lang === 'ar' ? 'مفيش مأموريات سابقة.' : 'No past missions.'}</p>}
            </div> })()}
        </div></Card>
      <Card><CardHead title={lang === 'ar' ? 'آخر الإشعارات' : 'Latest notifications'} right={<Link to="/app/notifications" className="text-xs font-semibold text-brand-600">{t('common.details')}</Link>} />
        <div className="px-2 pb-3">
          {nt.length === 0 && <p className="px-3 py-2 text-xs text-slate-500">{lang === 'ar' ? 'مفيش إشعارات.' : 'No notifications.'}</p>}
          {nt.map((n: any) => <Link key={n.id} to="/app/notifications" className={`block rounded-lg px-3 py-2 hover:bg-slate-50 ${n.read_at ? '' : 'bg-brand-50/60'}`}>
            <p className="text-sm font-semibold">{lang === 'ar' ? (n.title_ar || n.title) : n.title}</p>
            <p className="truncate text-xs text-slate-500">{n.body || ''}</p>
            <p className="text-[10px] text-slate-400">{fmtDate(n.created_at, lang)}</p></Link>)}
        </div></Card>
    </div>}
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
      {[[t('common.email'), e.email], [t('common.phone'), e.phone], [t('common.joinDate'), fmtDate(e.join_date, lang)], [t('common.type'), (lang === 'ar' ? ({ full_time: 'دوام كامل', part_time: 'دوام جزئي', contract: 'عقد', intern: 'تدريب' } as any)[e.employment_type] : e.employment_type) || e.employment_type], [lang === 'ar' ? 'الرقم القومي' : 'National ID', e.national_id || '—'], [t('common.status'), statusLabel(e.status, lang)]].map(([k, v]: any, i) => <div key={i}><p className="label">{k}</p><p className="text-sm">{v || '—'}</p></div>)}
    </div></Card>}
  </div>
}
