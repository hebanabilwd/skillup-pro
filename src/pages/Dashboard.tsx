import React, { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Stat, Badge, statusTone, BarChart, Donut, LineChart, Avatar, fmtDate, fmtMoney, Spinner, Progress, cn } from '../components/ui'
import { Users, UserCheck, CalendarDays, Inbox, Wallet, TrendingUp, Cake, Clock, ArrowRight, Megaphone, CheckSquare } from 'lucide-react'

export default function Dashboard() {
  const { tenant, profile, lang, can, isSuper, role, loading: authLoading } = useAuth()
  const isDeptScoped = ['department_manager', 'team_leader'].includes(((role as any)?.key as string) || '')
  const noDash = !authLoading && !!role && !can('dashboard.view') && !isDeptScoped
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [d, setD] = useState<any>({ emps: [], deps: [], att: [], trend: [], reqs: [], run: null, anns: [], tasks: [] })

  useEffect(() => {
    if (!tenant) return
    ;(async () => {
      const today = new Date().toISOString().slice(0, 10)
      const from = new Date(); from.setDate(from.getDate() - 20)
      let depId: string | null = null
      if (isDeptScoped && profile?.employee_id) {
        const { data: me } = await supabase.from('employees').select('department_id').eq('id', profile.employee_id).maybeSingle()
        depId = ((me as any)?.department_id as string) || null
      }
      const [emps, deps, att, trend, reqs, run, anns, tasks] = await Promise.all([
        can('employees.view') ? supabase.from('employees').select('id,first_name,last_name,first_name_ar,last_name_ar,status,department_id,birth_date,join_date,basic_salary,photo_url') : Promise.resolve({ data: [] } as any),
        supabase.from('departments').select('id,name_en,name_ar'),
        can('attendance.view') ? supabase.from('attendance').select('employee_id,status,date').eq('date', today) : Promise.resolve({ data: [] } as any),
        can('attendance.view') ? supabase.from('attendance').select('date,status').gte('date', from.toISOString().slice(0, 10)) : Promise.resolve({ data: [] } as any),
        can('requests.view') ? supabase.from('requests').select('id,type,title,status,created_at,employee_id').eq('status', 'pending') : Promise.resolve({ data: [] } as any),
        can('payroll.view') ? supabase.from('payroll_runs').select('*').order('month', { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null } as any),
        supabase.from('announcements').select('*').order('published_at', { ascending: false }).limit(3),
        supabase.from('tasks').select('id,status,priority,due_date'),
      ])
      const ids = depId ? new Set((emps.data || []).filter((x: any) => x.department_id === depId).map((x: any) => x.id)) : null
      const sc = (rows: any[]) => (ids ? rows.filter((r: any) => ids.has(r.employee_id)) : rows)
      setD({
        emps: ids ? (emps.data || []).filter((x: any) => x.department_id === depId) : (emps.data || []),
        deps: deps.data || [],
        att: sc(att.data || []),
        trend: trend.data || [],
        reqs: sc(reqs.data || []),
        run: run.data, anns: anns.data || [], tasks: tasks.data || [], depId,
        depName: depId ? (((deps.data || []) as any[]).find((x: any) => x.id === depId) || {}) : null,
      })
      setLoading(false)
    })()
  }, [tenant, isDeptScoped, profile])

  if (noDash) return <Navigate to="/app/me" replace />
  const m = useMemo(() => {
    const active = d.emps.filter((e: any) => e.status === 'active' || e.status === 'probation')
    const present = d.att.filter((a: any) => ['present', 'late', 'remote'].includes(a.status)).length
    const absent = d.att.filter((a: any) => a.status === 'absent').length
    const late = d.att.filter((a: any) => a.status === 'late').length
    const onLeave = d.att.filter((a: any) => a.status === 'on_leave').length
    const rate = active.length ? Math.round((present / active.length) * 100) : 0
    const byDept = d.deps.map((dep: any) => ({ label: pick(dep, 'name', lang).slice(0, 12), value: d.emps.filter((e: any) => e.department_id === dep.id).length, id: dep.id })).filter((x: any) => x.value > 0)
    const days: Record<string, { p: number; total: number }> = {}
    d.trend.forEach((a: any) => { const k = a.date; days[k] = days[k] || { p: 0, total: 0 }; days[k].total++; if (['present', 'late', 'remote'].includes(a.status)) days[k].p++ })
    const trendPts = Object.keys(days).sort().slice(-10).map((k) => ({ label: k.slice(5), value: Math.round((days[k].p / Math.max(1, days[k].total)) * 100) }))
    const month = new Date().getMonth() + 1
    const bdays = d.emps.filter((e: any) => e.birth_date && new Date(e.birth_date).getMonth() + 1 === month)
    const anniv = d.emps.filter((e: any) => e.join_date && new Date(e.join_date).getMonth() + 1 === month)
    const colors = ['#2563EB', '#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#EF4444']
    const donut = byDept.map((x: any, i: number) => ({ ...x, color: colors[i % colors.length] }))
    return { active, present, absent, late, onLeave, rate, byDept, trendPts, bdays, anniv, donut }
  }, [d, lang])

  if (loading) return <Spinner />
  const cur = tenant?.currency || 'EGP'

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">{d.depName ? (lang === 'ar' ? 'لوحة القسم' : 'Department dashboard') : t('nav.dashboard')}</h1>
        {d.depName && <p className="text-xs font-semibold text-brand-600">{pick(d.depName, 'name', lang)}</p>}
        <p className="text-xs text-slate-500">{lang === 'ar' ? `مرحبًا ${profile?.full_name}` : `Welcome back, ${profile?.full_name}`} · {fmtDate(new Date().toISOString(), lang)}</p>
      </div>
      <div className="flex gap-2">
        <Link to="/app/employees" className="btn-outline text-xs"><Users size={14} />{t('nav.employees')}</Link>
        <Link to="/app/requests" className="btn-primary text-xs"><Inbox size={14} />{t('dash.pendingApprovals')} <span className="rounded-full bg-white/25 px-1.5">{d.reqs.length}</span></Link>
      </div>
    </div>

    {can('payroll.view') && !(Number(d.run?.total_net) > 0) && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
        <div className="flex items-start gap-2">
          <Wallet size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold">{lang === 'ar' ? 'المرتبات لسه مش متسجّلة' : 'Payroll is not recorded yet'}</p>
            <p className="text-[11px] leading-5">{lang === 'ar' ? 'كل أرقام المرتبات في الشاشات والتقارير بتطلع صفر لأن مفيش دورة رواتب متسجّلة — مش معناها إن المرتبات صفر. سجّل مرتبات الشهر الأول عشان الأرقام تبقى حقيقية.' : 'Every payroll number on the screens and reports shows zero because no payroll run exists — that does not mean salaries are zero. Record the first run to make the numbers real.'}</p>
          </div>
        </div>
        <Link to="/app/payroll" className="btn-primary text-xs">{lang === 'ar' ? 'افتح المرتبات' : 'Open payroll'}<ArrowRight size={14} className="rtl:rotate-180" /></Link>
      </div>
    )}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={t('dash.totalEmployees')} value={d.emps.length} sub={`${m.active.length} ${t('common.active')}`} icon={<Users size={18} />} />
      <Stat label={t('dash.presentToday')} value={m.present} sub={`${m.late} ${t('att.late')} · ${m.absent} ${t('att.absent')}`} icon={<UserCheck size={18} />} tone="green" />
      <Stat label={t('dash.onLeave')} value={m.onLeave} sub={`${m.rate}% ${t('dash.attendanceRate')}`} icon={<CalendarDays size={18} />} tone="cyan" />
      <Stat label={t('dash.payrollCost')} value={fmtMoney(d.run?.total_net || 0, cur, lang)} sub={d.run ? fmtDate(d.run.month, lang) : '—'} icon={<Wallet size={18} />} tone="amber" />
    </div>

    <div className="grid gap-4 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <CardHead title={t('dash.attendanceTrend')} sub={lang === 'ar' ? 'نسبة الحضور اليومية' : 'Daily attendance rate, last working days'} right={<Badge tone="blue">{m.rate}% {t('common.today')}</Badge>} />
        <div className="px-4 pb-4"><LineChart points={m.trendPts.length ? m.trendPts : [{ label: '—', value: 0 }]} /></div>
      </Card>
      <Card>
        <CardHead title={t('dash.headcountByDept')} />
        <div className="flex items-center gap-4 px-4 pb-4">
          <Donut segments={m.donut} />
          <div className="flex-1 space-y-1.5">
            {m.donut.map((s: any) => <div key={s.id} className="flex items-center gap-2 text-[11px]">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              <span className="flex-1 truncate text-slate-600 dark:text-slate-300">{s.label}</span>
              <span className="font-bold tabular-nums">{s.value}</span>
            </div>)}
          </div>
        </div>
      </Card>
    </div>

    <div className="grid gap-4 xl:grid-cols-3">
      <Card>
        <CardHead title={t('dash.pendingApprovals')} right={<Link to="/app/requests" className="text-xs font-semibold text-brand-600">{t('common.details')}</Link>} />
        <div className="space-y-2 px-4 pb-4">
          {d.reqs.slice(0, 4).map((r: any) => <div key={r.id} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2.5 dark:border-white/10">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-600"><Clock size={15} /></div>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{r.title}</p><p className="text-[10px] text-slate-400">{t('common.' + r.type)} · {fmtDate(r.created_at, lang)}</p></div>
            <Badge tone={statusTone(r.status)}>{t('common.' + r.status)}</Badge>
          </div>)}
          {d.reqs.length === 0 && <p className="py-6 text-center text-xs text-slate-400">{t('common.empty')}</p>}
        </div>
      </Card>
      <Card>
        <CardHead title={t('nav.announcements')} right={<Link to="/app/announcements" className="text-xs font-semibold text-brand-600">{t('common.details')}</Link>} />
        <div className="space-y-2 px-4 pb-4">
          {d.anns.map((a: any) => <div key={a.id} className="rounded-xl border border-slate-100 p-2.5 dark:border-white/10">
            <div className="flex items-center gap-1.5"><Megaphone size={12} className="text-violet-500" /><p className="truncate text-xs font-semibold">{pick(a, 'title', lang)}</p></div>
            <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{pick(a, 'body', lang)}</p>
          </div>)}
        </div>
      </Card>
      <Card>
        <CardHead title={lang === 'ar' ? 'مهام مفتوحة' : 'Open tasks'} right={<Link to="/app/tasks" className="text-xs font-semibold text-brand-600">{t('common.details')}</Link>} />
        <div className="space-y-2.5 px-4 pb-4">
          {['todo', 'in_progress', 'review', 'blocked'].map((s) => {
            const n = d.tasks.filter((x: any) => x.status === s).length
            return <div key={s}><div className="mb-1 flex items-center justify-between text-[11px]"><span className="text-slate-500">{t('common.' + s) || s}</span><span className="font-bold">{n}</span></div><Progress value={(n / Math.max(1, d.tasks.length)) * 100} tone={s === 'blocked' ? 'red' : s === 'review' ? 'amber' : 'brand'} /></div>
          })}
        </div>
      </Card>
    </div>

    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHead title={t('dash.birthdays')} right={<Cake size={16} className="text-pink-500" />} />
        <div className="space-y-2 px-4 pb-4">
          {m.bdays.slice(0, 4).map((e: any) => <div key={e.id} className="flex items-center gap-2.5">
            <Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={30} />
            <div className="flex-1"><p className="text-xs font-semibold">{lang === 'ar' ? `${e.first_name_ar} ${e.last_name_ar}` : `${e.first_name} ${e.last_name}`}</p><p className="text-[10px] text-slate-400">{fmtDate(e.birth_date, lang)}</p></div>
            <Badge tone="violet">{lang === 'ar' ? 'عيد ميلاد' : 'Birthday'}</Badge>
          </div>)}
          {m.bdays.length === 0 && <p className="py-4 text-center text-xs text-slate-400">{t('common.empty')}</p>}
        </div>
      </Card>
      <Card>
        <CardHead title={t('dash.anniversaries')} right={<TrendingUp size={16} className="text-emerald-500" />} />
        <div className="space-y-2 px-4 pb-4">
          {m.anniv.slice(0, 4).map((e: any) => { const yrs = new Date().getFullYear() - new Date(e.join_date).getFullYear(); return <div key={e.id} className="flex items-center gap-2.5">
            <Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={30} />
            <div className="flex-1"><p className="text-xs font-semibold">{lang === 'ar' ? `${e.first_name_ar} ${e.last_name_ar}` : `${e.first_name} ${e.last_name}`}</p><p className="text-[10px] text-slate-400">{fmtDate(e.join_date, lang)}</p></div>
            <Badge tone="green">{yrs} {lang === 'ar' ? 'سنوات' : 'yrs'}</Badge>
          </div> })}
          {m.anniv.length === 0 && <p className="py-4 text-center text-xs text-slate-400">{t('common.empty')}</p>}
        </div>
      </Card>
    </div>
  </div>
}
