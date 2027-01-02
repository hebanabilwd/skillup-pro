import React, { useEffect, useState } from 'react'
import { actionLabel, moduleLabel } from '../lib/labels'
import { supabase, SUPABASE_URL, SUPABASE_KEY } from '../lib/supabase'
import { createClient } from '@supabase/supabase-js'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Stat, Spinner, Table, Badge, statusTone, fmtDate, fmtMoney, useToast, Modal, Field, Input, Select, BarChart, Donut, downloadCSV } from '../components/ui'
import { Building2, Users, Package, Activity, Plus, Power, Download, KeyRound, Pencil, Check, Trash2, DatabaseBackup } from 'lucide-react'
export default function Platform({ tab }: { tab: string }) {
  const { lang, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [tenants, setTenants] = useState<any[]>([]); const [plans, setPlans] = useState<any[]>([]); const [counts, setCounts] = useState<Record<string, number>>({}); const [logs, setLogs] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false); const [f, setF] = useState<any>({ name: '', code: '', industry: 'Technology', plan_id: '', status: 'trial' })
  const [admin, setAdmin] = useState<any>({ full_name: '', email: '', password: '' }); const [created, setCreated] = useState<any>(null); const [busy, setBusy] = useState(false)
  const [admins, setAdmins] = useState<any[]>([]); const [logoFile, setLogoFile] = useState<File | null>(null); const [logoPreview, setLogoPreview] = useState(''); const [logoHeight, setLogoHeight] = useState(46); const [reset, setReset] = useState<any>(null); const [editEmail, setEditEmail] = useState<any>(null)

  const adminRow = (tid: string) => admins.filter((a) => a.tenant_id === tid).sort((a, b) => (a.role_name === 'Company Owner' ? -1 : 0) - (b.role_name === 'Company Owner' ? -1 : 0))[0]
  const genPassword = () => { const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%*-_'; const a = new Uint32Array(20); crypto.getRandomValues(a); return 'Tmp' + Array.from(a).map((n) => set[n % set.length]).join('') }
  const doReset = async (tn: any) => {
    const a = adminRow(tn.id)
    if (!a?.email) return toast(lang === 'ar' ? 'مفيش حساب أدمن للشركة دي' : 'No admin account for this company', 'err')
    const pw = genPassword()
    const { data, error } = await supabase.rpc('platform_reset_password', { p_email: a.email, p_password: pw })
    if (error) return toast(error.message, 'err')
    if (!data) return toast(lang === 'ar' ? 'الحساب مش موجود في Auth' : 'Account not found in Auth', 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tn.id, actor_id: profile.id, actor_name: profile.full_name, action: 'user.password_reset', entity: 'profiles', entity_id: a.user_id, detail: `Temporary password issued for ${a.email}; must be changed on next sign-in` })
    setReset({ company: tn.name, email: a.email, password: pw })
    load()
  }
  const backup = async () => {
    const { data, error } = await supabase.rpc('platform_backup')
    if (error) return toast(error.message, 'err')
    const json = JSON.stringify(data)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `skillup-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
    const kb = Math.round(json.length / 1024)
    await supabase.from('audit_logs').insert({ tenant_id: null, actor_id: profile.id, actor_name: profile.full_name, action: 'backup.downloaded', entity: 'platform', detail: `Backup downloaded (${kb} KB)` })
    toast(lang === 'ar' ? `اتنزلت نسخة احتياطية (${kb} كيلوبايت)` : `Backup downloaded (${kb} KB)`)
  }
  const removeTenant = async (tn: any) => {
    const msg = lang === 'ar' ? `حذف شركة ${tn.name} نهائيًا؟ كل بياناتها هتتشال. الخطوة دي مش بترجع.` : `Delete ${tn.name} permanently? All its data will be removed. This cannot be undone.`
    if (!window.confirm(msg)) return
    const { data, error } = await supabase.rpc('platform_delete_tenant', { p_tenant: tn.id })
    if (error) return toast(error.message, 'err')
    if (!data) return toast(lang === 'ar' ? 'الشركة مش موجودة' : 'Company not found', 'err')
    await supabase.from('audit_logs').insert({ tenant_id: null, actor_id: profile.id, actor_name: profile.full_name, action: 'tenant.deleted', entity: 'tenants', entity_id: tn.id, detail: `Deleted company ${tn.name} (${tn.code})` })
    toast(lang === 'ar' ? 'اتمسحت' : 'Deleted'); load()
  }
  const saveEmail = async (tn: any) => {
    const next = String(editEmail?.email || '').trim()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next)) return toast(lang === 'ar' ? 'إيميل غير صالح' : 'Invalid email', 'err')
    const { data, error } = await supabase.rpc('platform_set_admin_email', { p_tenant: tn.id, p_email: next })
    if (error || !data) return toast(error?.message || 'No admin account', 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tn.id, actor_id: profile.id, actor_name: profile.full_name, action: 'user.email_changed', entity: 'profiles', detail: `Admin email changed to ${next}` })
    setEditEmail(null); toast(t('common.saved')); load()
  }
  const load = async () => {
    const [te, pl, hc, ad, lg] = await Promise.all([
      supabase.from('tenants').select('*').order('created_at', { ascending: false }),
      supabase.from('plans').select('*').order('employee_limit'),
      supabase.rpc('platform_headcount'),
      supabase.rpc('platform_company_admins'),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    ])
    const map: Record<string, number> = {}
    ;(hc.data || []).forEach((r: any) => { map[r.tenant_id] = Number(r.employees) })
    setTenants(te.data || []); setAdmins((ad as any)?.data || []); setPlans(pl.data || []); setCounts(map); setLogs(lg.data || []); setLoading(false)
  }
  useEffect(() => { load() }, [])

  const toggle = async (tn: any) => {
    const status = tn.status === 'suspended' ? 'active' : 'suspended'
    await supabase.from('tenants').update({ status, subscription_status: status === 'suspended' ? 'suspended' : tn.subscription_status }).eq('id', tn.id)
    await supabase.from('audit_logs').insert({ tenant_id: tn.id, actor_id: profile.id, actor_name: profile.full_name, action: 'tenant.' + status, entity: 'tenants', entity_id: tn.id, detail: `${tn.name} → ${status}` })
    toast(t('common.saved')); load()
  }
  const ROLE_SEED = [
    ['company_owner','Owner (view only)','صاحب الشركة — اطلاع فقط',['dashboard.view','employees.view','attendance.view','missions.view','leave.view','requests.view','payroll.view','recruitment.view','performance.view','training.view','tasks.view','documents.view','reports.view','announcements.view','org.view','audit.view','settings.view']],
    ['hr_director','HR','الموارد البشرية (HR)',['dashboard.view','employees.view','employees.manage','attendance.view','attendance.manage','missions.view','leave.view','leave.manage','leave.approve','requests.view','requests.approve','payroll.view','payroll.manage','recruitment.view','recruitment.manage','performance.view','performance.manage','training.view','training.manage','tasks.view','documents.view','documents.manage','reports.view','announcements.view','announcements.manage','org.view','org.manage','settings.view','settings.manage','audit.view']],
    ['finance_manager','Finance Manager','مدير الشؤون المالية',['dashboard.view','employees.view','attendance.view','leave.view','payroll.view','payroll.manage','reports.view','requests.view','tasks.view','org.view']],
    ['department_manager','Department Manager','مدير إدارة',['dashboard.view','employees.view','attendance.view','leave.view','leave.approve','requests.view','requests.approve','performance.view','performance.manage','training.view','tasks.view','tasks.manage','documents.view','reports.view','announcements.view','org.view']],
    ['executive','Executive (view only)','تنفيذي — اطلاع فقط',['dashboard.view','employees.view','attendance.view','leave.view','requests.view','payroll.view','recruitment.view','performance.view','training.view','tasks.view','documents.view','reports.view','announcements.view','org.view','audit.view','settings.view']],
    ['employee','Employee','موظف',['dashboard.view','attendance.view','leave.view','requests.view','documents.view','tasks.view','announcements.view']],
  ]
  const addCompany = async () => {
    if (!f.name || !f.code) return toast('Company name and code are required', 'err')
    if (!admin.email || !admin.password || !admin.full_name) return toast('Admin name, email and password are required', 'err')
    setBusy(true)
    const { data: tn, error } = await supabase.from('tenants').insert({ ...f, plan_id: f.plan_id || plans[0]?.id, subscription_start: new Date().toISOString().slice(0, 10), subscription_end: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), settings: {} }).select().single()
    if (error) { setBusy(false); return toast(error.message, 'err') }
    if (logoFile) {
      const ext = (logoFile.name.split('.').pop() || 'png').toLowerCase()
      const path = `${tn.id}/logo-${Date.now()}.${ext}`
      const { error: lErr } = await supabase.storage.from('branding').upload(path, logoFile, { contentType: logoFile.type || 'image/png', upsert: true })
      if (!lErr) {
        const { data: pub } = supabase.storage.from('branding').getPublicUrl(path)
        await supabase.from('tenants').update({ logo_url: pub.publicUrl, logo_height: logoHeight }).eq('id', tn.id)
      }
    } else if (logoHeight !== 46) {
      await supabase.from('tenants').update({ logo_height: logoHeight }).eq('id', tn.id)
    }
    // default roles for the new tenant
    await supabase.from('roles').insert(ROLE_SEED.map(([key, en, ar, perms]: any) => ({ tenant_id: tn.id, key, name_en: en, name_ar: ar, permissions: perms, is_system: true })))
    const { data: roleRow } = await supabase.from('roles').select('id').eq('tenant_id', tn.id).eq('key', 'company_owner').maybeSingle()
    // create the admin's sign-in without touching this session
    const tmp = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'provision-' + tn.id } })
    const { data: up, error: upErr } = await tmp.auth.signUp({ email: admin.email.trim(), password: admin.password })
    if (upErr || !up.user) { setBusy(false); return toast(upErr?.message || 'Could not create the admin account', 'err') }
    const { error: pErr } = await supabase.from('profiles').insert({ id: up.user.id, tenant_id: tn.id, role_id: roleRow?.id, full_name: admin.full_name, email: admin.email.trim(), lang: 'en' })
    if (pErr) { setBusy(false); return toast(pErr.message, 'err') }
    await supabase.from('audit_logs').insert({ tenant_id: tn.id, actor_id: profile.id, actor_name: profile.full_name, action: 'tenant.created', entity: 'tenants', entity_id: tn.id, detail: `${tn.name} with admin ${admin.email}` })
    setBusy(false); setCreated({ company: tn.name, code: tn.code, email: admin.email.trim(), password: admin.password })
    setAdmin({ full_name: '', email: '', password: '' }); setF({ name: '', code: '', industry: 'Technology', plan_id: '', status: 'trial' }); setLogoFile(null); setLogoPreview(''); setLogoHeight(46)
    load()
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
      {tab === 'overview' && <button onClick={backup} className="btn-outline text-xs"><DatabaseBackup size={14} />{lang === 'ar' ? 'نسخة احتياطية الآن' : 'Download backup now'}</button>}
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
          <td className="td">{editEmail?.tenant === tn.id
          ? <div className="flex items-center gap-1"><input className="input h-7 w-44 px-2 text-[11px]" value={editEmail.email} onChange={(e) => setEditEmail({ ...editEmail, email: e.target.value })} /><button onClick={() => saveEmail(tn)} className="btn-primary px-2 py-1 text-[10px]"><Check size={12} /></button></div>
          : <div className="flex items-center gap-1.5"><span className="font-mono text-[11px]">{adminRow(tn.id)?.email || '—'}</span>
            {adminRow(tn.id)?.email && <><button title={lang === 'ar' ? 'تعديل' : 'Edit'} onClick={() => setEditEmail({ tenant: tn.id, email: adminRow(tn.id).email })} className="btn-ghost p-1"><Pencil size={12} /></button>
            <button title={lang === 'ar' ? 'إعادة تعيين الباسورد' : 'Reset password'} onClick={() => doReset(tn)} className="btn-ghost px-1.5 py-1 text-[10px] font-bold text-brand-600"><KeyRound size={12} /></button></>}
          </div>}</td>
        <td className="td">{plans.find((p) => p.id === tn.plan_id)?.name || '—'}</td>
          <td className="td"><Badge tone={statusTone(tn.status)}>{t('common.' + tn.status) || tn.status}</Badge></td>
          <td className="td">{fmtDate(tn.subscription_end, lang)}</td>
          <td className="td font-bold">{(counts[tn.id] || 0)}</td></tr>)}
      </Table></Card>
    </>}

    {tab === 'companies' && <Card><Table head={[t('common.name'), lang === 'ar' ? 'إيميل الأدمن' : 'Admin email', t('plat.plan'), t('common.status'), t('plat.expiry'), t('plat.totalEmployees'), '']}>
      {tenants.map((tn) => <tr key={tn.id} className="row-hover"><td className="td"><p className="font-semibold">{tn.name}</p><p className="text-[11px] text-slate-400">{tn.code} · {tn.industry}</p></td>
        <td className="td">{editEmail?.tenant === tn.id
          ? <div className="flex items-center gap-1"><input className="input h-7 w-44 px-2 text-[11px]" value={editEmail.email} onChange={(e) => setEditEmail({ ...editEmail, email: e.target.value })} /><button onClick={() => saveEmail(tn)} className="btn-primary px-2 py-1 text-[10px]"><Check size={12} /></button></div>
          : <div className="flex items-center gap-1.5"><span className="font-mono text-[11px]">{adminRow(tn.id)?.email || '—'}</span>
            {adminRow(tn.id)?.email && <><button title={lang === 'ar' ? 'تعديل' : 'Edit'} onClick={() => setEditEmail({ tenant: tn.id, email: adminRow(tn.id).email })} className="btn-ghost p-1"><Pencil size={12} /></button>
            <button title={lang === 'ar' ? 'إعادة تعيين الباسورد' : 'Reset password'} onClick={() => doReset(tn)} className="btn-ghost px-1.5 py-1 text-[10px] font-bold text-brand-600"><KeyRound size={12} /></button></>}
          </div>}</td>
        <td className="td">{plans.find((p) => p.id === tn.plan_id)?.name || '—'}</td>
        <td className="td"><Badge tone={statusTone(tn.status)}>{t('common.' + tn.status) || tn.status}</Badge></td>
        <td className="td">{fmtDate(tn.subscription_end, lang)}</td>
        <td className="td">{(counts[tn.id] || 0)}</td>
        <td className="td text-end"><div className="flex items-center justify-end gap-1"><button onClick={() => toggle(tn)} className={`btn-ghost px-2 py-1 text-[11px] ${tn.status === 'suspended' ? 'text-emerald-600' : 'text-rose-600'}`}><Power size={13} />{tn.status === 'suspended' ? t('plat.activate') : t('plat.suspend')}</button>
          <button onClick={() => removeTenant(tn)} title={lang === 'ar' ? 'حذف الشركة' : 'Delete company'} className="btn-ghost px-2 py-1 text-[11px] text-rose-600"><Trash2 size={13} /></button></div></td></tr>)}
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
          <td className="td"><Badge tone="blue"><span title={l.action}>{actionLabel(l.action, lang)}</span></Badge></td><td className="td text-slate-500">{l.detail}</td></tr>)}
      </Table></Card>}

    {reset && <div className="fixed inset-0 z-50 grid place-items-center bg-navy-900/60 p-4">
      <div className="card w-full max-w-md p-5">
        <p className="text-sm font-extrabold">{lang === 'ar' ? 'باسورد مؤقت جديد' : 'New temporary password'}</p>
        <p className="mt-1 text-[11px] text-slate-500">{lang === 'ar' ? 'هيظهر مرة واحدة بس. انسخه وابعته للأدمن دلوقت.' : 'Shown once only. Copy it now and send it to the admin.'}</p>
        <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الشركة' : 'Company'}</span><span className="font-bold">{reset.company}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'البريد' : 'Email'}</span><span className="font-mono text-xs font-bold">{reset.email}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الباسورد المؤقت' : 'Temporary password'}</span><span className="font-mono text-xs font-bold">{reset.password}</span></div>
        </div>
        <p className="mt-2 text-[11px] text-amber-600">{lang === 'ar' ? 'مش هيتخزن مقروء في الداتابيز، والأدمن هيُطلب منه يغيّره أول دخول.' : 'Not stored in plain text. The admin is forced to change it on the next sign-in.'}</p>
        <div className="mt-3 flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => { navigator.clipboard?.writeText(`Email: ${reset.email}\nTemporary password: ${reset.password}\nLogin: https://hebanabilwd.github.io/skillup-pro/`); toast('Copied') }}>{lang === 'ar' ? 'نسخ' : 'Copy'}</button>
          <button className="btn-primary text-xs" onClick={() => setReset(null)}>{t('common.close')}</button></div>
      </div>
    </div>}

    {created && <div className="fixed inset-0 z-50 grid place-items-center bg-navy-900/60 p-4">
      <div className="card w-full max-w-md p-5">
        <p className="text-sm font-extrabold">{lang === 'ar' ? 'الشركة وحساب الأدمن جاهزين' : 'Company and admin account created'}</p>
        <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الشركة' : 'Company'}</span><span className="font-bold">{created.company} ({created.code})</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'البريد' : 'Email'}</span><span className="font-mono text-xs font-bold">{created.email}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'كلمة المرور' : 'Password'}</span><span className="font-mono text-xs font-bold">{created.password}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الدور' : 'Role'}</span><span className="font-bold">{lang === 'ar' ? 'مالك الشركة' : 'Company Owner'}</span></div>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{lang === 'ar' ? 'الأدمن يدخل من نفس رابط المنصة ويشوف شركته بس.' : 'The admin signs in from the same link and sees only their company.'}</p>
        <div className="mt-3 flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => { navigator.clipboard?.writeText(`Email: ${created.email}\nPassword: ${created.password}\nLogin: https://hebanabilwd.github.io/skillup-pro/`); toast('Copied') }}>{lang === 'ar' ? 'نسخ' : 'Copy'}</button>
          <button className="btn-primary text-xs" onClick={() => setCreated(null)}>{t('common.close')}</button></div>
      </div>
    </div>}
    <Modal open={open} onClose={() => setOpen(false)} title={t('plat.newCompany')}>
      <div className="space-y-3">
        <Field label="Company name"><Input value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Code"><Input value={f.code} onChange={(e: any) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="ACME" /></Field>
        <Field label="Industry"><Input value={f.industry} onChange={(e: any) => setF({ ...f, industry: e.target.value })} /></Field>
        <Field label={lang === 'ar' ? 'لوجو الشركة (PNG/JPG/SVG)' : 'Company logo (PNG/JPG/SVG)'}>
          <input type="file" accept="image/png,image/jpeg,image/svg+xml" className="input py-1.5 text-xs" onChange={(e: any) => { const fl = e.target.files?.[0]; if (!fl) return; setLogoFile(fl); const r = new FileReader(); r.onload = () => setLogoPreview(String(r.result)); r.readAsDataURL(fl) }} />
        </Field>
        <Field label={lang === 'ar' ? 'حجم اللوجو في التقارير' : 'Logo size on reports'}>
          <div className="flex items-center gap-3"><input type="range" min={28} max={96} step={2} value={logoHeight} onChange={(e: any) => setLogoHeight(Number(e.target.value))} className="w-full" /><span className="text-xs font-bold text-slate-500">{logoHeight}px</span></div>
        </Field>
        <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">{lang === 'ar' ? 'معاينة على هيدر أبيض' : 'Preview on a white header'}</p>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: '#fff', border: '1px solid #E2E8F0' }}>
            {logoPreview ? <img src={logoPreview} alt="logo" style={{ height: Math.min(logoHeight, 72), maxWidth: 180, objectFit: 'contain' }} />
              : <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-xs font-extrabold text-slate-500">{(f.name || 'CO').slice(0, 2).toUpperCase()}</div>}
            <div><p className="text-sm font-extrabold text-slate-800">{f.name || (lang === 'ar' ? 'اسم الشركة' : 'Company name')}</p><p className="text-[11px] text-slate-400">{f.code || 'CODE'} · SkillUp Pro</p></div>
          </div>
        </div>
        <Field label={t('plat.plan')}><Select value={f.plan_id} onChange={(e: any) => setF({ ...f, plan_id: e.target.value })} options={plans.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{lang === 'ar' ? 'حساب أدمن الشركة' : 'Company admin account'}</p>
          <div className="space-y-2">
            <Field label={lang === 'ar' ? 'الاسم' : 'Admin name'}><Input value={admin.full_name} onChange={(e: any) => setAdmin({ ...admin, full_name: e.target.value })} placeholder="Heba Nabil" /></Field>
            <Field label={lang === 'ar' ? 'البريد الإلكتروني' : 'Admin email'}><Input type="email" value={admin.email} onChange={(e: any) => setAdmin({ ...admin, email: e.target.value })} placeholder="hr@company.com" /></Field>
            <Field label={lang === 'ar' ? 'كلمة المرور' : 'Password'} hint={lang === 'ar' ? 'سلّمها للأدمن مع رابط الدخول' : 'Hand these credentials to the admin with the login link'}><Input value={admin.password} onChange={(e: any) => setAdmin({ ...admin, password: e.target.value })} placeholder="••••••••" /></Field>
          </div>
        </div>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" disabled={busy} onClick={addCompany}>{busy ? t('common.loading') : t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
