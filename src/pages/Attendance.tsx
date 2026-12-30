import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Badge, statusTone, Spinner, Table, fmtDate, fmtTime, today, Tabs, useToast, Stat, downloadCSV, Input } from '../components/ui'
import { Clock, UserCheck, UserX, Timer, Download } from 'lucide-react'

export default function Attendance() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [date, setDate] = useState(today()); const [emps, setEmps] = useState<any[]>([]); const [recs, setRecs] = useState<any[]>([]); const [month, setMonth] = useState<any[]>([]); const [tab, setTab] = useState('daily'); const [loading, setLoading] = useState(true)

  const load = async () => {
    const from = new Date(); from.setDate(from.getDate() - 30)
    const [e, r, m] = await Promise.all([
      supabase.from('employees').select('id,code,first_name,last_name,first_name_ar,last_name_ar,status,department_id,departments(name_en,name_ar)').neq('status', 'archived'),
      supabase.from('attendance').select('*').eq('date', date),
      supabase.from('attendance').select('employee_id,status,worked_minutes,late_minutes,overtime_minutes').gte('date', from.toISOString().slice(0, 10)),
    ])
    setEmps(e.data || []); setRecs(r.data || []); setMonth(m.data || []); setLoading(false)
  }
  useEffect(() => { load() }, [date])

  const summary = useMemo(() => {
    const present = recs.filter((r) => ['present', 'late', 'remote'].includes(r.status)).length
    const late = recs.filter((r) => r.status === 'late').length
    const absent = emps.length - recs.length + recs.filter((r) => r.status === 'absent').length
    const ot = Math.round(recs.reduce((a, r) => a + (r.overtime_minutes || 0), 0) / 60)
    return { present, late, absent: Math.max(0, absent), ot }
  }, [recs, emps])

  const mark = async (empId: string, kind: 'in' | 'out') => {
    const now = new Date().toISOString()
    const existing = recs.find((r) => r.employee_id === empId)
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

  const monthly = useMemo(() => {
    const byEmp: Record<string, any> = {}
    month.forEach((r) => { byEmp[r.employee_id] = byEmp[r.employee_id] || { present: 0, late: 0, absent: 0, hours: 0, ot: 0 }; const b = byEmp[r.employee_id]; if (['present', 'late', 'remote'].includes(r.status)) b.present++; if (r.status === 'late') b.late++; if (r.status === 'absent') b.absent++; b.hours += (r.worked_minutes || 0) / 60; b.ot += (r.overtime_minutes || 0) / 60 })
    return byEmp
  }, [month])

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.attendance')}</h1><p className="text-xs text-slate-500">{fmtDate(date, lang)}</p></div>
      <div className="flex items-center gap-2">
        <Input type="date" value={date} onChange={(e: any) => setDate(e.target.value)} className="w-auto" />
        <button onClick={() => downloadCSV('attendance.csv', [['Employee', 'Date', 'Check in', 'Check out', 'Status', 'Worked (min)', 'Late (min)'], ...recs.map((r) => { const e = emps.find((x) => x.id === r.employee_id); return [`${e?.first_name} ${e?.last_name}`, r.date, r.check_in || '', r.check_out || '', r.status, r.worked_minutes, r.late_minutes] })])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={t('att.present')} value={summary.present} icon={<UserCheck size={18} />} tone="green" />
      <Stat label={t('att.late')} value={summary.late} icon={<Clock size={18} />} tone="amber" />
      <Stat label={t('att.absent')} value={summary.absent} icon={<UserX size={18} />} tone="rose" />
      <Stat label={t('att.overtime')} value={`${summary.ot}h`} icon={<Timer size={18} />} tone="cyan" />
    </div>
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'daily', label: lang === 'ar' ? 'الحضور اليومي' : 'Daily' }, { key: 'monthly', label: t('att.monthSummary') }]} />
    {tab === 'daily' && <Card><Table head={[t('common.name'), t('att.checkIn'), t('att.checkOut'), t('att.worked'), t('common.status'), '']} empty={null}>
      {emps.map((e) => { const r = recs.find((x) => x.employee_id === e.id); return <tr key={e.id} className="row-hover">
        <td className="td"><p className="font-semibold">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</p><p className="text-[11px] text-slate-400">{e.code} · {e.departments?.name_en}</p></td>
        <td className="td">{fmtTime(r?.check_in)}</td><td className="td">{fmtTime(r?.check_out)}</td><td className="td">{Math.round((r?.worked_minutes || 0) / 60)}h</td>
        <td className="td"><Badge tone={statusTone(r?.status || 'absent')}>{r ? (t('att.' + r.status) || r.status) : t('att.absent')}</Badge></td>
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
  </div>
}
