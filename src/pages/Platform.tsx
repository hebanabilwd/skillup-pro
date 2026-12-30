import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Stat, Spinner, Table, Badge, statusTone, fmtDate, fmtMoney, useToast, Modal, Field, Input, Select, BarChart, Donut, downloadCSV } from '../components/ui'
import { Building2, Users, Package, Activity, Plus, Power, Download } from 'lucide-react'
export default function Platform({ tab }: { tab: string }) {
  const { lang, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [tenants, setTenants] = useState<any[]>([]); const [plans, setPlans] = useState<any[]>([]); const [counts, setCounts] = useState<Record<string, number>>({}); const [logs, setLogs] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false); const [f, setF] = useState<any>({ name: '', code: '', industry: 'Technology', plan_id: '', status: 'trial' })

  const load = async () => {
    const [te, pl, hc, lg] = await Promise.all([
      supabase.from('tenants').select('*').order('created_at', { ascending: false }),
      supabase.from('plans').select('*').order('employee_limit'),
      supabase.rpc('platform_headcount'),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    ])
    const map: Record<string, number> = {}
    ;(hc.data || []).forEach((r: any) => { map[r.tenant_id] = Number(r.employees) })
    setTenants(te.data || []); setPlans(pl.data || []); setCounts(map); setLogs(lg.data || []); setLoading(false)
  }
  useEffect(() => { load() }, [])

  const toggle = async (tn: any) => {
    const status = tn.status === 'suspended' ? 'active' : 'suspended'
    await supabase.from('tenants').update({ status, subscription_status: status === 'suspended' ? 'suspended' : tn.subscription_status }).eq('id', tn.id)
    await supabase.from('audit_logs').insert({ tenant_id: tn.id, actor_id: profile.id, actor_name: profile.full_name, action: 'tenant.' + status, entity: 'tenants', entity_id: tn.id, detail: `${tn.name} → ${status}` })
    toast(t('common.saved')); load()
  }
  const addCompany = async () => {
    const { error } = await supabase.from('tenants').insert({ ...f, plan_id: f.plan_id || plans[0]?.id, subscription_start: new Date().toISOString().slice(0, 10), subscription_end: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), settings: {} })
    if (error) return toast(error.message, 'err')
    toast(t('common.saved')); setOpen(false); load()
  }
  if (loading) return <Spinner />
  const active = tenants.filter((x) => x.status === 'active').length
  const colors = ['#2563EB', '#7C3AED', '#06B6D4', '#10B981']
  const byPlan = plans.map((p, i) => ({ label: p.name, value: tenants.filter((x) => x.plan_id === p.id).length, color: colors[i % 4] })).filter((x) => x.value)
  const headcount = tenants.map((tn) => ({ label: tn.code, value: counts[tn.id] || 0 }))

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{tab === 'overview' ? t('nav.platform') : t('nav.' + tab)}</h1><p className="text-xs text-slate-500">{lang === 'ar' ? 'لوحة مالك المنصة' : 'Platform owner dashboard'} · SkillUp Pro</p></div>
      {tab === 'companies' && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('plat.newCompany')}</button>}
    </div>

    {tab === 'overview' && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t('plat.companies')} value={tenants.length} sub={`${active} ${t('common.active')}`} icon={<Building2 size={18} />} />
        <Stat label={t('plat.totalEmployees')} value={Object.values(counts).reduce((a, b) => a + b, 0)} icon={<Users size={18} />} tone="cyan" />
        <Stat label={t('plat.mrr')} value={tenants.filter((x) => x.subscription_status === 'active').length} sub={t('common.active')} icon={<Package size={18} />} tone="green" />
        <Stat label={t('nav.plans')} value={plans.length} icon={<Activity size={18} />} tone="amber" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHead title={lang === 'ar' ? 'الموظفون لكل شركة' : 'Employees per company'} /><div className="px-4 pb-4"><BarChart data={headcount} /></div></Card>
        <Card><CardHead title={lang === 'ar' ? 'الشركات حسب الخطة' : 'Companies by plan'} /><div className="flex items-center gap-3 px-4 pb-4"><Donut segments={byPlan} /><div className="space-y-1 text-[11px]">{byPlan.map((p) => <div key={p.label} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.label} <span className="font-bold">{p.value}</span></div>)}</div></div></Card>
      </div>
      <Card><CardHead title={t('plat.companies')} /><Table head={[t('common.name'), t('plat.plan'), t('common.status'), t('plat.expiry'), t('plat.totalEmployees')]}>
        {tenants.map((tn) => <tr key={tn.id} className="row-hover"><td className="td font-semibold">{tn.name}<p className="text-[11px] text-slate-400">{tn.code} · {tn.industry}</p></td>
          <td className="td">{plans.find((p) => p.id === tn.plan_id)?.name || '—'}</td>
          <td className="td"><Badge tone={statusTone(tn.status)}>{t('common.' + tn.status) || tn.status}</Badge></td>
          <td className="td">{fmtDate(tn.subscription_end, lang)}</td>
          <td className="td font-bold">{(counts[tn.id] || 0)}</td></tr>)}
      </Table></Card>
    </>}

    {tab === 'companies' && <Card><Table head={[t('common.name'), t('plat.plan'), t('common.status'), t('plat.expiry'), t('plat.totalEmployees'), '']}>
      {tenants.map((tn) => <tr key={tn.id} className="row-hover"><td className="td"><p className="font-semibold">{tn.name}</p><p className="text-[11px] text-slate-400">{tn.code} · {tn.industry}</p></td>
        <td className="td">{plans.find((p) => p.id === tn.plan_id)?.name || '—'}</td>
        <td className="td"><Badge tone={statusTone(tn.status)}>{t('common.' + tn.status) || tn.status}</Badge></td>
        <td className="td">{fmtDate(tn.subscription_end, lang)}</td>
        <td className="td">{(counts[tn.id] || 0)}</td>
        <td className="td text-end"><button onClick={() => toggle(tn)} className={`btn-ghost px-2 py-1 text-[11px] ${tn.status === 'suspended' ? 'text-emerald-600' : 'text-rose-600'}`}><Power size={13} />{tn.status === 'suspended' ? t('plat.activate') : t('plat.suspend')}</button></td></tr>)}
    </Table></Card>}

    {tab === 'plans' && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {plans.map((p) => <Card key={p.id} className="p-4">
        <div className="flex items-center justify-between"><p className="text-sm font-extrabold">{p.name}</p><Badge tone="violet">{p.support_level}</Badge></div>
        <p className="mt-2 text-2xl font-extrabold">{p.employee_limit}<span className="text-xs font-medium text-slate-400"> {lang === 'ar' ? 'موظف' : 'employees'}</span></p>
        <p className="text-[11px] text-slate-400">{p.user_limit} users · {p.storage_gb} GB</p>
        <div className="mt-2 flex flex-wrap gap-1">{p.modules.slice(0, 5).map((m: string) => <Badge key={m} tone="blue">{m}</Badge>)}{p.modules.length > 5 && <Badge tone="slate">+{p.modules.length - 5}</Badge>}</div>
        <p className="mt-2 text-[11px] text-slate-500">{tenants.filter((x) => x.plan_id === p.id).length} {lang === 'ar' ? 'شركة مشتركة' : 'companies subscribed'}</p>
      </Card>)}
    </div>}

    {tab === 'analytics' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHead title={lang === 'ar' ? 'الموظفون لكل شركة' : 'Employees per company'} /><div className="px-4 pb-4"><BarChart data={headcount} /></div></Card>
      <Card><CardHead title={lang === 'ar' ? 'حسب الخطة' : 'By plan'} /><div className="px-4 pb-4"><Donut segments={byPlan} /></div></Card>
      <Card className="lg:col-span-2"><CardHead title={lang === 'ar' ? 'حالة الاشتراكات' : 'Subscription status'} /><div className="grid grid-cols-2 gap-3 px-4 pb-4 sm:grid-cols-4">
        {['active', 'trial', 'suspended', 'expired'].map((s) => <div key={s} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] font-bold uppercase text-slate-400">{t('common.' + s) || s}</p><p className="text-xl font-extrabold">{tenants.filter((x) => x.subscription_status === s).length}</p></div>)}
      </div></Card></div>}

    {tab === 'logs' && <Card><CardHead title={t('nav.audit')} right={<button onClick={() => downloadCSV('platform-logs.csv', [['When', 'Company', 'User', 'Action', 'Detail'], ...logs.map((l) => [l.created_at, tenants.find((t2) => t2.id === l.tenant_id)?.name || '', l.actor_name, l.action, l.detail])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>} />
      <Table head={[t('audit.when'), t('common.name'), t('audit.actor'), t('audit.action'), t('common.details')]}>
        {logs.map((l) => <tr key={l.id} className="row-hover"><td className="td whitespace-nowrap text-slate-500">{new Date(l.created_at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB')}</td>
          <td className="td">{tenants.find((x) => x.id === l.tenant_id)?.name || '—'}</td><td className="td font-semibold">{l.actor_name}</td>
          <td className="td"><Badge tone="blue">{l.action}</Badge></td><td className="td text-slate-500">{l.detail}</td></tr>)}
      </Table></Card>}

    <Modal open={open} onClose={() => setOpen(false)} title={t('plat.newCompany')}>
      <div className="space-y-3">
        <Field label="Company name"><Input value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Code"><Input value={f.code} onChange={(e: any) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="ACME" /></Field>
        <Field label="Industry"><Input value={f.industry} onChange={(e: any) => setF({ ...f, industry: e.target.value })} /></Field>
        <Field label={t('plat.plan')}><Select value={f.plan_id} onChange={(e: any) => setF({ ...f, plan_id: e.target.value })} options={plans.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={addCompany}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
