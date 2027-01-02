import React, { useEffect, useState } from 'react'
import { cycleLabel } from '../lib/labels'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Badge, statusTone, Spinner, Table, Progress, fmtDate, Stat } from '../components/ui'
import { Target, TrendingUp } from 'lucide-react'
export default function Performance() {
  const { lang } = useAuth(); const { t } = useI18n()
  const managed = useManagedEmployeeIds()
  const [cycles, setCycles] = useState<any[]>([]); const [rows, setRows] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  useEffect(() => { (async () => {
    const [c, r, e] = await Promise.all([supabase.from('review_cycles').select('*'), supabase.from('reviews').select('*'), supabase.from('employees').select('id,first_name,last_name,first_name_ar,last_name_ar,code')])
    setCycles(c.data || []); setRows((r.data || []).filter((x: any) => inScope(managed, x.employee_id))); setEmps((e.data || []).filter((x: any) => inScope(managed, x.id))); setLoading(false) })() }, [managed])
  const emp = (id: string) => emps.find((e) => e.id === id) || {}
  if (loading) return <Spinner />
  const avg = rows.filter((r) => r.final_score).reduce((a, r) => a + Number(r.final_score), 0) / Math.max(1, rows.filter((r) => r.final_score).length)
  return <div className="space-y-4">
    <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.performance')}</h1><p className="text-xs text-slate-500">{cycleLabel(cycles[0]?.name, lang)} · {rows.length} {t('perf.reviews')}</p></div>
    <div className="grid gap-3 sm:grid-cols-3">
      <Stat label={t('perf.final')} value={avg.toFixed(1)} sub="/ 5" icon={<Target size={18} />} />
      <Stat label={t('common.completed')} value={rows.filter((r) => r.status === 'completed').length} icon={<TrendingUp size={18} />} tone="green" />
      <Stat label={t('common.pending')} value={rows.filter((r) => r.status !== 'completed').length} tone="amber" />
    </div>
    <Card><CardHead title={t('perf.reviews')} sub={cycles[0] ? `${fmtDate(cycles[0].period_start, lang)} → ${fmtDate(cycles[0].period_end, lang)}` : ''} />
      <Table head={[t('common.name'), t('perf.self'), t('perf.managerScore'), t('perf.final'), t('common.status')]}>
        {rows.map((r) => <tr key={r.id} className="row-hover">
          <td className="td"><p className="font-semibold">{lang === 'ar' ? `${emp(r.employee_id).first_name_ar || emp(r.employee_id).first_name} ${emp(r.employee_id).last_name_ar || emp(r.employee_id).last_name}` : `${emp(r.employee_id).first_name} ${emp(r.employee_id).last_name}`}</p><p className="text-[11px] text-slate-400">{emp(r.employee_id).code}</p></td>
          <td className="td">{r.self_score || '—'}</td><td className="td">{r.manager_score || '—'}</td>
          <td className="td"><div className="flex items-center gap-2"><Progress value={(Number(r.final_score || 0) / 5) * 100} /><span className="text-xs font-bold">{r.final_score || '—'}</span></div></td>
          <td className="td"><Badge tone={statusTone(r.status)}>{t('common.' + r.status) || r.status}</Badge></td>
        </tr>)}
      </Table></Card>
  </div>
}
