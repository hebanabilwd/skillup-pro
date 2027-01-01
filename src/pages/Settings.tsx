import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Field, Input, Select, useToast, Spinner, Tabs, Badge } from '../components/ui'
import { Palette, Building2, Clock, Save } from 'lucide-react'
import ChangePassword from '../components/ChangePassword'
export default function Settings() {
  const { tenant, lang, can, profile, refresh } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [f, setF] = useState<any>({ name: '', name_ar: '', primary_color: '#1E3A8A', secondary_color: '#7C3AED', accent_color: '#06B6D4', default_lang: 'en', logo_url: '', logo_height: 46 })
  const [s, setS] = useState<any>({ work_start: '09:00', work_end: '17:00', grace_minutes: 15, overtime_rate: 1.5, insurance_rate: 0.11, tax_rate: 0.10, tax_free_allowance: 2000, annual_leave_days: 21 })
  const [tab, setTab] = useState('branding'); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false)
  useEffect(() => { if (!tenant) return; setF({ name: tenant.name, name_ar: tenant.name_ar || '', primary_color: tenant.primary_color, secondary_color: tenant.secondary_color, accent_color: tenant.accent_color, default_lang: tenant.default_lang, logo_url: tenant.logo_url || '', logo_height: tenant.logo_height || 46 }); setS({ ...s, ...(tenant.settings || {}) }); setLoading(false) }, [tenant])
  const save = async () => {
    setBusy(true)
    const { error } = await supabase.from('tenants').update({ ...f, logo_height: f.logo_height || 46, settings: s }).eq('id', tenant.id)
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'settings.updated', entity: 'tenants', entity_id: tenant.id, detail: 'Branding and policy settings updated' })
    setBusy(false); if (error) return toast(error.message, 'err'); toast(t('common.saved')); refresh()
  }
  const upload = async (file: File) => {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase()
    const path = `${tenant.id}/logo-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('branding').upload(path, file, { contentType: file.type || 'image/png', upsert: true })
    if (error) return toast(error.message, 'err')
    const { data } = supabase.storage.from('branding').getPublicUrl(path)
    setF((x: any) => ({ ...x, logo_url: data.publicUrl }))
    toast(lang === 'ar' ? 'اللوجو اترفع — اضغط حفظ' : 'Logo uploaded — press Save')
  }
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.settings')}</h1><p className="text-xs text-slate-500">{tenant?.code} · {tenant?.industry}</p></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'branding', label: t('set.branding') }, { key: 'policies', label: t('set.policies') }, { key: 'subscription', label: t('plat.plan') }, { key: 'security', label: lang === 'ar' ? 'الأمان' : 'Security' }]} /></div>

    {tab === 'security' && <div className="grid gap-4 lg:grid-cols-2"><ChangePassword /></div>}

    {tab === 'branding' && <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2"><CardHead title={t('set.branding')} sub={lang === 'ar' ? 'تظهر الهوية داخل مساحة الشركة فقط' : 'Applies only inside this company workspace'} />
        <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
          <Field label={lang === 'ar' ? 'اسم الشركة (إنجليزي)' : 'Company name (EN)'}><Input value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="اسم الشركة (AR)"><Input dir="rtl" value={f.name_ar} onChange={(e: any) => setF({ ...f, name_ar: e.target.value })} /></Field>
          {[['primary_color', t('set.primary')], ['secondary_color', t('set.secondary')], ['accent_color', lang === 'ar' ? 'اللون المميز' : 'Accent']].map(([k, label]) => <Field key={k} label={label}>
            <div className="flex gap-2"><input type="color" className="h-9 w-12 rounded-lg border border-slate-300" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /><Input value={f[k]} onChange={(e: any) => setF({ ...f, [k]: e.target.value })} /></div></Field>)}
          <Field label={t('set.language')}><Select value={f.default_lang} onChange={(e: any) => setF({ ...f, default_lang: e.target.value })} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} /></Field>
          <Field label={t('set.logo')}><input type="file" accept="image/png,image/jpeg,image/svg+xml" className="input py-1.5 text-xs" onChange={(e: any) => e.target.files?.[0] && upload(e.target.files[0])} /></Field>
          <Field label={lang === 'ar' ? 'حجم اللوجو في التقارير' : 'Logo size on reports'}>
            <div className="flex items-center gap-3"><input type="range" min={28} max={96} step={2} value={f.logo_height || 46} onChange={(e: any) => setF({ ...f, logo_height: Number(e.target.value) })} className="w-full" /><span className="text-xs font-bold text-slate-500">{f.logo_height || 46}px</span></div>
          </Field>
        </div>
      </Card>
      <Card><CardHead title={lang === 'ar' ? 'معاينة' : 'Preview'} />
        <div className="px-5 pb-5">
          <div className="rounded-xl p-4 text-white" style={{ background: `linear-gradient(135deg, ${f.primary_color}, ${f.secondary_color})` }}>
            <div className="flex items-center gap-2">{f.logo_url && <img src={f.logo_url} alt="logo" className="rounded-lg object-contain bg-white p-1" style={{ height: Math.min(f.logo_height || 46, 60), maxWidth: 160 }} />}<p className="text-sm font-bold">{lang === 'ar' ? f.name_ar || f.name : f.name}</p></div>
            <div className="mt-3 h-1.5 w-16 rounded-full" style={{ background: f.accent_color }} />
          </div>
          <p className="mt-3 text-[11px] text-slate-400">{lang === 'ar' ? 'يظهر هذا الشعار واللون في الشريط الجانبي والتقارير.' : 'This logo and colour appear in the sidebar and on reports.'}</p>
        </div>
      </Card>
    </div>}

    {tab === 'policies' && <Card><CardHead title={t('set.policies')} sub={lang === 'ar' ? 'تُستخدم في حساب الحضور والرواتب' : 'Used by attendance and payroll calculations'} />
      <div className="grid gap-3 px-5 pb-5 sm:grid-cols-3">
        <Field label={t('set.workHours') + ' (from)'}><Input type="time" value={s.work_start} onChange={(e: any) => setS({ ...s, work_start: e.target.value })} /></Field>
        <Field label={t('set.workHours') + ' (to)'}><Input type="time" value={s.work_end} onChange={(e: any) => setS({ ...s, work_end: e.target.value })} /></Field>
        <Field label={t('set.grace')}><Input type="number" value={s.grace_minutes} onChange={(e: any) => setS({ ...s, grace_minutes: Number(e.target.value) })} /></Field>
        <Field label="Overtime rate"><Input type="number" step="0.1" value={s.overtime_rate} onChange={(e: any) => setS({ ...s, overtime_rate: Number(e.target.value) })} /></Field>
        <Field label="Insurance rate"><Input type="number" step="0.01" value={s.insurance_rate} onChange={(e: any) => setS({ ...s, insurance_rate: Number(e.target.value) })} /></Field>
        <Field label="Tax rate"><Input type="number" step="0.01" value={s.tax_rate} onChange={(e: any) => setS({ ...s, tax_rate: Number(e.target.value) })} /></Field>
        <Field label="Annual leave days"><Input type="number" value={s.annual_leave_days} onChange={(e: any) => setS({ ...s, annual_leave_days: Number(e.target.value) })} /></Field>
      </div>
    </Card>}

    {tab === 'subscription' && <Card><CardHead title={t('plat.plan')} />
      <div className="grid gap-3 px-5 pb-5 sm:grid-cols-4">
        {[['Plan', tenant?.plan_id ? 'Business' : '—'], [t('common.status'), tenant?.subscription_status], [t('common.from'), tenant?.subscription_start], [t('plat.expiry'), tenant?.subscription_end]].map(([k, v]: any, i) =>
          <div key={i} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] font-bold uppercase text-slate-400">{k}</p><p className="text-sm font-bold">{v || '—'}</p></div>)}
      </div></Card>}

    <div className="flex justify-end">{can('settings.manage') && <button onClick={save} disabled={busy} className="btn-primary text-xs"><Save size={14} />{busy ? t('common.loading') : t('common.save')}</button>}</div>
  </div>
}
