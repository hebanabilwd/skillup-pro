import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Spinner, Table, fmtDate, fmtMoney, downloadCSV, Tabs, Stat, BarChart } from '../components/ui'
import { Download, BarChart3 } from 'lucide-react'
export default function Reports() {
  const { tenant, lang } = useAuth(); const { t } = useI18n()
  const [tab, setTab] = useState('attendance'); const [loading, setLoading] = useState(true)
  const [emps, setEmps] = useState<any[]>([]); const [att, setAtt] = useState<any[]>([]); const [reqs, setReqs] = useState<any[]>([]); const [lines, setLines] = useState<any[]>([]); const [deps, setDeps] = useState<any[]>([])
  useEffect(() => { (async () => {
    const from = new Date(); from.setDate(from.getDate() - 30)
    const [e, a, r, l, d] = await Promise.all([
      supabase.from('employees').select('id,first_name,last_name,code,department_id,status,basic_salary'),
      supabase.from('attendance').select('*').gte('date', from.toISOString().slice(0, 10)),
      supabase.from('requests').select('*'),
      supabase.from('payroll_lines').select('*'),
      supabase.from('departments').select('*')])
    setEmps(e.data || []); setAtt(a.data || []); setReqs(r.data || []); setLines(l.data || []); setDeps(d.data || []); setLoading(false) })() }, [])
  const cur = tenant?.currency || 'EGP'
  const byDept = useMemo(() => deps.map((d) => ({ label: pick(d, 'name', lang).slice(0, 10), value: emps.filter((e) => e.department_id === d.id).length })).filter((x) => x.value), [deps, emps, lang])
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-xl font-extrabold tracking-tight">{t('rep.title')}</h1><p className="text-xs text-slate-500">{lang === 'ar' ? 'آخر ٣٠ يومًا' : 'Last 30 days'}</p></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'attendance', label: t('rep.attendance') }, { key: 'leave', label: t('rep.leave') }, { key: 'payroll', label: t('rep.payroll') }, { key: 'headcount', label: t('rep.headcount') }]} /></div>

    {tab === 'attendance' && <Card><CardHead title={t('rep.attendance')} right={<button onClick={() => downloadCSV('attendance-report.csv', [['Employee', 'Date', 'Status', 'Late (min)', 'Overtime (min)'], ...att.map((a) => [`${emps.find((e) => e.id === a.employee_id)?.first_name || ''} ${emps.find((e) => e.id === a.employee_id)?.last_name || ''}`, a.date, a.status, a.late_minutes, a.overtime_minutes])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-4">
        <Stat label={t('att.present')} value={att.filter((a) => ['present', 'late', 'remote'].includes(a.status)).length} tone="green" />
        <Stat label={t('att.late')} value={att.filter((a) => a.status === 'late').length} tone="amber" />
        <Stat label={t('att.absent')} value={att.filter((a) => a.status === 'absent').length} tone="rose" />
        <Stat label={t('att.overtime')} value={`${Math.round(att.reduce((x, a) => x + (a.overtime_minutes || 0), 0) / 60)}h`} tone="cyan" />
      </div></Card>}

    {tab === 'leave' && <Card><CardHead title={t('rep.leave')} right={<button onClick={() => downloadCSV('leave-report.csv', [['Employee', 'Type', 'From', 'To', 'Days', 'Status'], ...reqs.filter((r) => r.type === 'leave').map((r) => [`${emps.find((e) => e.id === r.employee_id)?.first_name || ''}`, r.title, r.from_date, r.to_date, r.days, r.status])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>} />
      <Table head={[t('common.name'), t('common.reason'), t('common.from'), t('common.to'), t('common.days'), t('common.status')]}>
        {reqs.filter((r) => r.type === 'leave').map((r) => <tr key={r.id} className="row-hover"><td className="td">{emps.find((e) => e.id === r.employee_id)?.first_name} {emps.find((e) => e.id === r.employee_id)?.last_name}</td><td className="td">{r.title}</td><td className="td">{fmtDate(r.from_date, lang)}</td><td className="td">{fmtDate(r.to_date, lang)}</td><td className="td">{r.days}</td><td className="td">{t('common.' + r.status)}</td></tr>)}
      </Table></Card>}

    {tab === 'payroll' && <Card><CardHead title={t('rep.payroll')} right={<button onClick={() => downloadCSV('payroll-report.csv', [['Employee', 'Gross', 'Net'], ...lines.map((l) => [`${emps.find((e) => e.id === l.employee_id)?.first_name || ''}`, l.gross, l.net])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        <Stat label={t('pay.gross')} value={fmtMoney(lines.reduce((a, l) => a + Number(l.gross), 0), cur, lang)} />
        <Stat label={t('pay.insurance')} value={fmtMoney(lines.reduce((a, l) => a + Number(l.insurance), 0), cur, lang)} tone="amber" />
        <Stat label={t('pay.net')} value={fmtMoney(lines.reduce((a, l) => a + Number(l.net), 0), cur, lang)} tone="green" />
      </div></Card>}

    {tab === 'headcount' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHead title={t('dash.headcountByDept')} /><div className="px-4 pb-4"><BarChart data={byDept} /></div></Card>
      <Card><CardHead title={t('rep.headcount')} /><div className="grid grid-cols-2 gap-3 px-4 pb-4">
        <Stat label={t('common.active')} value={emps.filter((e) => e.status === 'active').length} tone="green" />
        <Stat label={t('common.probation')} value={emps.filter((e) => e.status === 'probation').length} tone="amber" />
        <Stat label={t('att.onLeave')} value={emps.filter((e) => e.status === 'on_leave').length} tone="cyan" />
        <Stat label={t('common.total')} value={emps.length} />
      </div></Card></div>}
  </div>
}
