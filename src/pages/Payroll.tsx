import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { notify } from '../lib/notify'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Badge, statusTone, Spinner, Table, fmtDate, fmtMoney, useToast, Stat, Modal, downloadCSV, Input, Tabs } from '../components/ui'
import { Wallet, Play, FileText, Download, CheckCircle2 } from 'lucide-react'

export default function Payroll() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [runs, setRuns] = useState<any[]>([]); const [run, setRun] = useState<any>(null); const [lines, setLines] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false)
  const [slip, setSlip] = useState<any>(null); const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10) })
  const cur = tenant?.currency || 'EGP'

  const load = async () => {
    const [r, e] = await Promise.all([supabase.from('payroll_runs').select('*').order('month', { ascending: false }), supabase.from('employees').select('*').neq('status', 'archived')])
    setRuns(r.data || []); setEmps(e.data || [])
    const first = (r.data || [])[0] || null
    setRun(first)
    if (first) { const { data } = await supabase.from('payroll_lines').select('*').eq('run_id', first.id); setLines(data || []) }
    setLoading(false)
  }
  useEffect(() => { load() }, [])
  useRealtime(['payroll_runs','payroll_lines'], load)

  const openRun = async (r: any) => { setRun(r); const { data } = await supabase.from('payroll_lines').select('*').eq('run_id', r.id); setLines(data || []) }

  const process = async () => {
    setBusy(true)
    const settings = tenant?.settings || {}
    const insRate = Number(settings.insurance_rate ?? 0.11), taxRate = Number(settings.tax_rate ?? 0.10), free = Number(settings.tax_free_allowance ?? 2000)
    const { data: newRun, error } = await supabase.from('payroll_runs').insert({ tenant_id: tenant.id, month, status: 'draft', processed_by: profile.full_name, processed_at: new Date().toISOString() }).select().single()
    if (error) { setBusy(false); return toast(error.message, 'err') }
    const rows = emps.map((e) => {
      const allow = (e.housing_allowance || 0) + (e.transport_allowance || 0) + (e.other_allowance || 0)
      const gross = Number(e.basic_salary) + allow
      const insurance = Math.round((Number(e.basic_salary) + (e.housing_allowance || 0) + (e.transport_allowance || 0)) * insRate)
      const tax = Math.round(Math.max(0, gross - free) * taxRate)
      return { tenant_id: tenant.id, run_id: newRun.id, employee_id: e.id, basic: e.basic_salary, allowances: allow, overtime: 0, bonus: 0, absence_deduction: 0, penalties: 0, insurance, tax, advances: 0, gross, net: gross - insurance - tax }
    })
    const { error: e2 } = await supabase.from('payroll_lines').insert(rows)
    if (e2) { setBusy(false); return toast(e2.message, 'err') }
    await supabase.from('payroll_runs').update({ employee_count: rows.length, total_gross: rows.reduce((a, b) => a + b.gross, 0), total_net: rows.reduce((a, b) => a + b.net, 0) }).eq('id', newRun.id)
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'payroll.processed', entity: 'payroll_runs', entity_id: newRun.id, detail: `Payroll ${month}` })
    await notify({ tenantId: tenant.id, title: `Payroll for ${month} is ready`, titleAr: `مسير رواتب ${month} جاهز`, body: 'Draft created, waiting for approval.', kind: 'payroll' })
    setBusy(false); toast(t('common.saved')); load()
  }
  const approve = async () => {
    await supabase.from('payroll_runs').update({ status: 'approved' }).eq('id', run.id)
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'payroll.approved', entity: 'payroll_runs', entity_id: run.id, detail: `Approved ${run.month}` })
    toast(t('common.saved')); load()
  }
  const emp = (id: string) => emps.find((e) => e.id === id) || {}

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.payroll')}</h1><p className="text-xs text-slate-500">{runs.length} {t('pay.runs')}</p></div>
      {can('payroll.manage') && <div className="flex items-end gap-2">
        <Input type="month" value={month.slice(0, 7)} onChange={(e: any) => setMonth(e.target.value + '-01')} className="w-auto" />
        <button onClick={process} disabled={busy} className="btn-primary text-xs"><Play size={14} />{busy ? t('common.loading') : t('pay.run')}</button>
      </div>}
    </div>

    <div className="grid gap-3 sm:grid-cols-3">
      <Stat label={t('common.month')} value={run ? fmtDate(run.month, lang) : '—'} icon={<Wallet size={18} />} />
      <Stat label={t('pay.gross')} value={fmtMoney(run?.total_gross || 0, cur, lang)} tone="cyan" />
      <Stat label={t('pay.net')} value={fmtMoney(run?.total_net || 0, cur, lang)} tone="green" />
    </div>

    <div className="grid gap-4 lg:grid-cols-4">
      <Card className="lg:col-span-1"><CardHead title={t('pay.runs')} />
        <div className="space-y-1 px-3 pb-3">{runs.map((r) => <button key={r.id} onClick={() => openRun(r)} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-start text-xs transition ${run?.id === r.id ? 'bg-brand-50 text-brand-700 dark:bg-white/10' : 'hover:bg-slate-50 dark:hover:bg-white/5'}`}>
          <span className="font-semibold">{fmtDate(r.month, lang)}</span><Badge tone={statusTone(r.status)}>{t('pay.' + r.status)}</Badge></button>)}</div>
      </Card>
      <Card className="lg:col-span-3">
        <CardHead title={run ? `${t('pay.payslip')} · ${fmtDate(run.month, lang)}` : t('pay.runs')} right={<div className="flex gap-2">
          {run?.status === 'draft' && can('payroll.manage') && <button onClick={approve} className="btn-outline text-xs"><CheckCircle2 size={14} />{t('common.approve')}</button>}
          <button onClick={() => downloadCSV('payroll.csv', [['Employee', 'Basic', 'Allowances', 'Gross', 'Insurance', 'Tax', 'Net'], ...lines.map((l) => [`${emp(l.employee_id).first_name} ${emp(l.employee_id).last_name}`, l.basic, l.allowances, l.gross, l.insurance, l.tax, l.net])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>
        </div>} />
        <Table head={[t('common.name'), t('pay.basic'), t('pay.allowances'), t('pay.insurance'), t('pay.tax'), t('pay.net'), '']}>
          {lines.map((l) => <tr key={l.id} className="row-hover">
            <td className="td"><p className="font-semibold">{emp(l.employee_id).first_name} {emp(l.employee_id).last_name}</p><p className="text-[11px] text-slate-400">{emp(l.employee_id).code}</p></td>
            <td className="td">{fmtMoney(l.basic, cur, lang)}</td><td className="td">{fmtMoney(l.allowances, cur, lang)}</td>
            <td className="td text-rose-600">-{fmtMoney(l.insurance, cur, lang)}</td><td className="td text-rose-600">-{fmtMoney(l.tax, cur, lang)}</td>
            <td className="td font-bold">{fmtMoney(l.net, cur, lang)}</td>
            <td className="td text-end"><button onClick={() => setSlip(l)} className="btn-ghost px-2 py-1 text-[11px]"><FileText size={13} />{t('pay.payslip')}</button></td>
          </tr>)}
        </Table>
      </Card>
    </div>

    <Modal open={!!slip} onClose={() => setSlip(null)} title={t('pay.payslip')}>
      {slip && <div id="payslip" className="space-y-3">
        <div className="flex items-center justify-between border-b pb-3">
          <div><p className="text-sm font-extrabold">{tenant?.name}</p><p className="text-[11px] text-slate-500">{fmtDate(run?.month, lang)}</p></div>
          <div className="text-end"><p className="text-sm font-bold">{emp(slip.employee_id).first_name} {emp(slip.employee_id).last_name}</p><p className="text-[11px] text-slate-500">{emp(slip.employee_id).code} · {emp(slip.employee_id).job_title}</p></div>
        </div>
        {[[t('pay.basic'), slip.basic], [t('pay.allowances'), slip.allowances], [t('att.overtime'), slip.overtime], [t('pay.gross'), slip.gross], [t('pay.insurance'), -slip.insurance], [t('pay.tax'), -slip.tax], [t('pay.deductions'), -(slip.absence_deduction || 0)]].map(([k, v]: any, i) =>
          <div key={i} className="flex justify-between text-sm"><span className="text-slate-500">{k}</span><span className={v < 0 ? 'text-rose-600' : 'font-semibold'}>{fmtMoney(v, cur, lang)}</span></div>)}
        <div className="flex justify-between border-t pt-3 text-base font-extrabold"><span>{t('pay.net')}</span><span>{fmtMoney(slip.net, cur, lang)}</span></div>
        <button onClick={() => window.print()} className="btn-outline w-full text-xs">{t('common.print')}</button>
      </div>}
    </Modal>
  </div>
}
