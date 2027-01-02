import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n } from '../lib/i18n'
import ExportButtons from '../components/ExportButtons'
import { Card, CardHead, Badge, statusTone, Spinner, Table, fmtDate, fmtTime, today, Tabs, useToast, Stat, downloadCSV, Input, Modal, Field, Select } from '../components/ui'
import { Clock, UserCheck, UserX, Timer, Download, Plus, CalendarClock, Check, X } from 'lucide-react'

export default function Attendance() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [date, setDate] = useState(today()); const [allEmps, setAllEmps] = useState<any[]>([]); const [recs, setRecs] = useState<any[]>([]); const [month, setMonth] = useState<any[]>([]); const [tab, setTab] = useState('daily'); const [loading, setLoading] = useState(true)
  const [hols, setHols] = useState<any[]>([])
  const [shifts, setShifts] = useState<any[]>([]); const [corr, setCorr] = useState<any[]>([]); const [openShift, setOpenShift] = useState(false)
  const [sf, setSf] = useState<any>({ name: '', start_time: '09:00', end_time: '17:00', grace_minutes: 15 })
  const [openCorr, setOpenCorr] = useState(false); const [cf, setCf] = useState<any>({ date: today(), check_in: '09:00', check_out: '17:00', reason: '' })

  const managed = useManagedEmployeeIds()
  const keep = (x: any) => inScope(managed, x?.employee_id ?? x?.id)

  const load = async () => {
    const from = new Date(); from.setDate(from.getDate() - 30)
    const [e, r, m, sh, co, ho] = await Promise.all([
      supabase.from('employees').select('id,code,first_name,last_name,first_name_ar,last_name_ar,status,department_id,shift_id,departments(name_en,name_ar)').neq('status', 'archived'),
      supabase.from('attendance').select('*').eq('date', date),
      supabase.from('attendance').select('employee_id,status,worked_minutes,late_minutes,overtime_minutes').gte('date', from.toISOString().slice(0, 10)),
      supabase.from('shifts').select('*').order('start_time'),
      supabase.from('attendance_corrections').select('*, employees(first_name,last_name,code)').order('created_at', { ascending: false }),
      supabase.from('holidays').select('day,name_ar,name_en,estimated,is_workday').gte('day', `${date.slice(0, 4)}-01-01`).lte('day', `${date.slice(0, 4)}-12-31`),
    ])
    setAllEmps((e.data || []).filter(keep)); setRecs((r.data || []).filter(keep)); setMonth((m.data || []).filter(keep)); setShifts(sh.data || []); setCorr((co.data || []).filter(keep)); setHols(ho.data || []); setLoading(false)
  }
  useEffect(() => { load() }, [date, managed])
  useRealtime(['attendance'], load)

  const holidayMap = useMemo(() => { const m: Record<string, any> = {}; hols.forEach((h) => { m[h.day] = h }); return m }, [hols])
  // A day nobody is expected to work: Friday/Saturday, or an official holiday. Never count it as absence.
  const isOff = (d: string) => { const h = holidayMap[d]; if (h) return !h.is_workday; const wd = new Date(d + 'T00:00:00').getDay(); return wd === 5 || wd === 6 }
  const visibleEmps = can('employees.view') ? allEmps : allEmps.filter((e) => e.id === profile.employee_id)
  const summary = useMemo(() => {
    const present = recs.filter((r) => ['present', 'late', 'remote'].includes(r.status)).length
    const late = recs.filter((r) => r.status === 'late').length
    const absent = isOff(date) ? 0 : visibleEmps.length - recs.length + recs.filter((r) => r.status === 'absent').length
    const ot = Math.round(recs.reduce((a, r) => a + (r.overtime_minutes || 0), 0) / 60)
    return { present, late, absent: Math.max(0, absent), ot }
  }, [recs, visibleEmps])

  const mark = async (empId: string, kind: 'in' | 'out') => {
    const now = new Date().toISOString(); const existing = recs.find((r) => r.employee_id === empId)
    if (!existing) {
      const { error } = await supabase.from('attendance').insert({ tenant_id: tenant.id, employee_id: empId, date, check_in: now, status: 'present', source: 'manual' })
      if (error) return toast(error.message, 'err')
    } else {
      const { error } = await supabase.from('attendance').update(kind === 'in' ? { check_in: now } : { check_out: now, worked_minutes: existing.check_in ? Math.round((Date.now() - new Date(existing.check_in).getTime()) / 60000) : 0 }).eq('id', existing.id)
      if (error) return toast(error.message, 'err')
    }
    toast(t('common.saved')); load()
  }
  const setStatus = async (empId: string, status: string) => {
    const existing = recs.find((r) => r.employee_id === empId)
    if (existing) await supabase.from('attendance').update({ status }).eq('id', existing.id)
    else await supabase.from('attendance').insert({ tenant_id: tenant.id, employee_id: empId, date, status, source: 'manual' })
    load()
  }
  const addShift = async () => {
    const { error } = await supabase.from('shifts').insert({ ...sf, tenant_id: tenant.id, grace_minutes: Number(sf.grace_minutes) })
    if (error) return toast(error.message, 'err'); setOpenShift(false); toast(t('common.saved')); load()
  }
  const assign = async (empId: string, shiftId: string) => { await supabase.from('employees').update({ shift_id: shiftId || null }).eq('id', empId); load() }
  const requestCorr = async () => {
    const empId = profile.employee_id || emps[0]?.id
    const d = cf.date
    await supabase.from('attendance_corrections').insert({ tenant_id: tenant.id, employee_id: empId, date: d, check_in: new Date(d + 'T' + cf.check_in).toISOString(), check_out: new Date(d + 'T' + cf.check_out).toISOString(), reason: cf.reason })
    setOpenCorr(false); toast(t('common.saved')); load()
  }
  const decideCorr = async (c: any, decision: 'approved' | 'rejected') => {
    await supabase.from('attendance_corrections').update({ status: decision, decided_by: profile.full_name, decided_at: new Date().toISOString() }).eq('id', c.id)
    if (decision === 'approved') {
      const existing = (await supabase.from('attendance').select('*').eq('employee_id', c.employee_id).eq('date', c.date).maybeSingle()).data
      const worked = Math.round((new Date(c.check_out).getTime() - new Date(c.check_in).getTime()) / 60000)
      if (existing) await supabase.from('attendance').update({ check_in: c.check_in, check_out: c.check_out, worked_minutes: worked, status: 'present', note: 'Corrected' }).eq('id', existing.id)
      else await supabase.from('attendance').insert({ tenant_id: tenant.id, employee_id: c.employee_id, date: c.date, check_in: c.check_in, check_out: c.check_out, worked_minutes: worked, status: 'present', source: 'correction' })
    }
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'attendance.' + decision, entity: 'attendance_corrections', entity_id: c.id, detail: `Correction ${c.date}` })
    toast(t('common.saved')); load()
  }

  const monthly = useMemo(() => {
    const byEmp: Record<string, any> = {}
    month.forEach((r) => { byEmp[r.employee_id] = byEmp[r.employee_id] || { present: 0, late: 0, absent: 0, hours: 0, ot: 0 }; const b = byEmp[r.employee_id]; if (['present', 'late', 'remote'].includes(r.status)) b.present++; if (r.status === 'late') b.late++; if (r.status === 'absent') b.absent++; b.hours += (r.worked_minutes || 0) / 60; b.ot += (r.overtime_minutes || 0) / 60 })
    return byEmp
  }, [month])

  if (loading) return <Spinner />
  const emps = visibleEmps
  const pendingCorr = corr.filter((c) => c.status === 'pending')
  const empName = (e: any) => (lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`).trim()
  const deptOf = (e: any) => (lang === 'ar' ? e.departments?.name_ar || e.departments?.name_en || '' : e.departments?.name_en || '')
  // the file carries exactly the rows this screen is showing, in the same order
  const exportArgs = () => {
    const ar = lang === 'ar'
    if (tab === 'monthly') return {
      filename: `attendance-summary-${date.slice(0, 7)}`, title: ar ? 'ملخص الحضور الشهري' : 'Monthly attendance summary', subtitle: fmtDate(date, lang), tenant, lang,
      head: [ar ? 'الموظف' : 'Employee', ar ? 'الكود' : 'Code', ar ? 'أيام حضور' : 'Present', ar ? 'تأخير' : 'Late', ar ? 'غياب' : 'Absent', ar ? 'ساعات العمل' : 'Hours', ar ? 'ساعات إضافي' : 'Overtime'],
      rows: emps.map((e) => { const s = monthly[e.id] || { present: 0, late: 0, absent: 0, hours: 0, ot: 0 }; return [empName(e), e.code, s.present, s.late, s.absent, Math.round(s.hours), Math.round(s.ot)] }),
    }
    return {
      filename: `attendance-${date}`, title: ar ? 'حضور اليوم' : 'Daily attendance', subtitle: fmtDate(date, lang), tenant, lang,
      head: [ar ? 'الموظف' : 'Employee', ar ? 'الكود' : 'Code', ar ? 'القسم' : 'Department', ar ? 'التاريخ' : 'Date', ar ? 'الحضور' : 'Check in', ar ? 'الانصراف' : 'Check out', ar ? 'ساعات العمل' : 'Worked (h)', ar ? 'تأخير (دقيقة)' : 'Late (min)', ar ? 'الحالة' : 'Status'],
      rows: emps.map((e) => { const r = recs.find((x) => x.employee_id === e.id); return [empName(e), e.code, deptOf(e), date, r?.check_in ? fmtTime(r.check_in) : '', r?.check_out ? fmtTime(r.check_out) : '', Math.round((r?.worked_minutes || 0) / 60), r?.late_minutes || 0, r?.status ? t('att.' + r.status) : t('att.absent')] }),
    }
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.attendance')}</h1><p className="text-xs text-slate-500">{fmtDate(date, lang)}{isOff(date) ? ` · ${holidayMap[date] ? (lang === 'ar' ? holidayMap[date].name_ar : holidayMap[date].name_en || holidayMap[date].name_ar) : (lang === 'ar' ? 'راحة أسبوعية' : 'Weekend')}` : ''}</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" value={date} onChange={(e: any) => setDate(e.target.value)} className="w-auto" />
        <button onClick={() => setOpenCorr(true)} className="btn-outline text-xs"><CalendarClock size={14} />{t('att.requestCorrection')}</button>
        <ExportButtons lang={lang} args={exportArgs} />
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={t('att.present')} value={summary.present} icon={<UserCheck size={18} />} tone="green" />
      <Stat label={t('att.late')} value={summary.late} icon={<Clock size={18} />} tone="amber" />
      <Stat label={t('att.absent')} value={summary.absent} icon={<UserX size={18} />} tone="rose" />
      <Stat label={t('att.overtime')} value={`${summary.ot}h`} icon={<Timer size={18} />} tone="cyan" />
    </div>
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'daily', label: lang === 'ar' ? 'الحضور اليومي' : 'Daily' }, { key: 'monthly', label: t('att.monthSummary') }, { key: 'shifts', label: t('att.shifts') }, { key: 'corrections', label: `${t('att.corrections')}${pendingCorr.length ? ` (${pendingCorr.length})` : ''}` }]} />

    {tab === 'daily' && <Card><Table head={[t('common.name'), t('att.shift'), t('att.checkIn'), t('att.checkOut'), t('att.worked'), t('common.status'), '']}>
      {emps.map((e) => { const r = recs.find((x) => x.employee_id === e.id); const sh = shifts.find((s) => s.id === e.shift_id); return <tr key={e.id} className="row-hover">
        <td className="td"><p className="font-semibold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</p><p className="text-[11px] text-slate-400">{e.code} · {e.departments?.name_en}</p></td>
        <td className="td text-slate-500">{sh ? `${sh.name} ${String(sh.start_time).slice(0, 5)}` : '—'}</td>
        <td className="td">{fmtTime(r?.check_in)}</td><td className="td">{fmtTime(r?.check_out)}</td><td className="td">{Math.round((r?.worked_minutes || 0) / 60)}h</td>
        <td className="td">{r ? <Badge tone={statusTone(r.status)}>{t('att.' + r.status) || r.status}</Badge>
          : isOff(date) ? <div className="flex flex-col gap-0.5"><Badge tone="slate">{lang === 'ar' ? 'عطلة' : 'Day off'}</Badge><span className="text-[10px] text-slate-400">{holidayMap[date] ? (lang === 'ar' ? holidayMap[date].name_ar : holidayMap[date].name_en || holidayMap[date].name_ar) : (lang === 'ar' ? 'راحة أسبوعية' : 'Weekend')}{holidayMap[date]?.estimated ? (lang === 'ar' ? ' · تقديري' : ' · est.') : ''}</span></div>
          : <Badge tone={statusTone('absent')}>{t('att.absent')}</Badge>}</td>
        <td className="td text-end">{can('attendance.manage') && <div className="flex justify-end gap-1">
          <button onClick={() => mark(e.id, 'in')} className="btn-ghost px-2 py-1 text-[11px]">{t('att.checkIn')}</button>
          <button onClick={() => mark(e.id, 'out')} className="btn-ghost px-2 py-1 text-[11px]">{t('att.checkOut')}</button>
          <button onClick={() => setStatus(e.id, r?.status === 'on_leave' ? 'present' : 'on_leave')} className="btn-ghost px-2 py-1 text-[11px]">{t('att.onLeave')}</button>
        </div>}</td>
      </tr> })}
    </Table></Card>}

    {tab === 'monthly' && <Card><Table head={[t('common.name'), t('att.present'), t('att.late'), t('att.absent'), t('att.worked'), t('att.overtime')]}>
      {emps.map((e) => { const s = monthly[e.id] || { present: 0, late: 0, absent: 0, hours: 0, ot: 0 }; return <tr key={e.id} className="row-hover">
        <td className="td font-semibold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</td>
        <td className="td">{s.present}</td><td className="td">{s.late}</td><td className="td">{s.absent}</td><td className="td">{Math.round(s.hours)}h</td><td className="td">{Math.round(s.ot)}h</td>
      </tr> })}
    </Table></Card>}

    {tab === 'shifts' && <div className="grid gap-4 lg:grid-cols-3">
      <Card><CardHead title={t('att.shifts')} right={can('attendance.manage') ? <button onClick={() => setOpenShift(true)} className="btn-ghost px-2 py-1 text-xs"><Plus size={13} /></button> : null} />
        <div className="space-y-2 px-4 pb-4">{shifts.map((s) => <div key={s.id} className="rounded-xl border border-slate-100 p-3 dark:border-white/10">
          <div className="flex items-center justify-between"><p className="text-sm font-bold">{s.name}</p><Badge tone="blue">{String(s.start_time).slice(0, 5)}–{String(s.end_time).slice(0, 5)}</Badge></div>
          <p className="mt-1 text-[11px] text-slate-400">{lang === 'ar' ? 'سماح' : 'Grace'} {s.grace_minutes} min · {emps.filter((e) => e.shift_id === s.id).length} {lang === 'ar' ? 'موظف' : 'assigned'}</p>
        </div>)}{shifts.length === 0 && <p className="py-6 text-center text-xs text-slate-400">{t('common.empty')}</p>}</div>
      </Card>
      <Card className="lg:col-span-2"><CardHead title={lang === 'ar' ? 'تعيين الشيفتات' : 'Shift assignment'} sub={lang === 'ar' ? 'اختر شيفت لكل موظف' : 'Pick a shift per employee'} />
        <div className="max-h-[420px] space-y-1 overflow-y-auto px-4 pb-4">{emps.map((e) => <div key={e.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs">{e.first_name} {e.last_name} <span className="text-slate-400">{e.code}</span></span>
          <select className="input w-auto py-1 text-xs" value={e.shift_id || ''} onChange={(ev) => assign(e.id, ev.target.value)} disabled={!can('attendance.manage')}>
            <option value="">—</option>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>)}</div>
      </Card>
    </div>}

    {tab === 'corrections' && <Card><CardHead title={t('att.corrections')} sub={lang === 'ar' ? 'طلبات تعديل وقت الحضور أو الانصراف' : 'Requests to fix a check-in or check-out'} />
      <Table head={[t('common.name'), t('common.date'), t('att.checkIn'), t('att.checkOut'), t('common.reason'), t('common.status'), '']} empty={corr.length === 0 ? t('common.empty') : null}>
        {corr.map((c) => <tr key={c.id} className="row-hover">
          <td className="td"><p className="font-semibold">{c.employees?.first_name} {c.employees?.last_name}</p><p className="text-[11px] text-slate-400">{c.employees?.code}</p></td>
          <td className="td">{fmtDate(c.date, lang)}</td><td className="td">{fmtTime(c.check_in)}</td><td className="td">{fmtTime(c.check_out)}</td>
          <td className="td max-w-[220px] truncate text-slate-500">{c.reason}</td>
          <td className="td"><Badge tone={statusTone(c.status)}>{t('common.' + c.status)}</Badge></td>
          <td className="td text-end">{c.status === 'pending' && can('attendance.manage') && <div className="flex justify-end gap-1">
            <button onClick={() => decideCorr(c, 'approved')} className="btn-ghost px-2 py-1 text-[11px] text-emerald-600"><Check size={13} />{t('common.approve')}</button>
            <button onClick={() => decideCorr(c, 'rejected')} className="btn-ghost px-2 py-1 text-[11px] text-rose-600"><X size={13} />{t('common.reject')}</button>
          </div>}</td>
        </tr>)}
      </Table></Card>}

    <Modal open={openShift} onClose={() => setOpenShift(false)} title={t('att.shifts')}>
      <div className="space-y-3">
        <Field label={t('common.name')}><Input value={sf.name} onChange={(e: any) => setSf({ ...sf, name: e.target.value })} placeholder="Morning" /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label={t('common.from')}><Input type="time" value={sf.start_time} onChange={(e: any) => setSf({ ...sf, start_time: e.target.value })} /></Field>
          <Field label={t('common.to')}><Input type="time" value={sf.end_time} onChange={(e: any) => setSf({ ...sf, end_time: e.target.value })} /></Field></div>
        <Field label={t('set.grace')}><Input type="number" value={sf.grace_minutes} onChange={(e: any) => setSf({ ...sf, grace_minutes: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpenShift(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={addShift}>{t('common.save')}</button></div>
      </div>
    </Modal>

    <Modal open={openCorr} onClose={() => setOpenCorr(false)} title={t('att.requestCorrection')}>
      <div className="space-y-3">
        <Field label={t('common.date')}><Input type="date" value={cf.date} onChange={(e: any) => setCf({ ...cf, date: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label={t('att.checkIn')}><Input type="time" value={cf.check_in} onChange={(e: any) => setCf({ ...cf, check_in: e.target.value })} /></Field>
          <Field label={t('att.checkOut')}><Input type="time" value={cf.check_out} onChange={(e: any) => setCf({ ...cf, check_out: e.target.value })} /></Field></div>
        <Field label={t('common.reason')}><textarea className="input min-h-[70px]" value={cf.reason} onChange={(e: any) => setCf({ ...cf, reason: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpenCorr(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={requestCorr}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
