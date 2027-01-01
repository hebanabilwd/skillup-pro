import React, { useEffect, useState } from 'react'
import { permLabel } from '../lib/labels'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Badge, Spinner, useToast, Modal, Field, Input, Table } from '../components/ui'
import { Plus, ShieldCheck, Check } from 'lucide-react'
const ALL = ['dashboard.view', 'employees.view', 'employees.manage', 'attendance.view', 'attendance.manage', 'missions.view', 'leave.view', 'leave.approve', 'requests.view', 'requests.approve', 'payroll.view', 'payroll.manage', 'recruitment.view', 'recruitment.manage', 'performance.view', 'training.view', 'tasks.view', 'tasks.manage', 'documents.view', 'documents.manage', 'reports.view', 'announcements.view', 'announcements.manage', 'org.view', 'settings.view', 'settings.manage', 'audit.view']

const levels = [
  { key: 'super_admin', en: 'Platform owner', ar: 'صاحب المنصة', tone: 'violet', scope: 'All companies, plans, subscriptions, platform analytics. No company records.', scopeAr: 'كل الشركات والخطط والاشتراكات وإحصاءات المنصة. لا يرى سجلات الموظفين.' },
  { key: 'company_owner', en: 'Owner (view only)', ar: 'صاحب الشركة — اطلاع فقط', tone: 'blue', scope: 'Sees everything inside their company. Cannot edit, approve or change settings.', scopeAr: 'يشوف كل حاجة جوه شركته. مفيش تعديل ولا اعتماد ولا تغيير إعدادات.' },
  { key: 'executive', en: 'Executive (view only)', ar: 'تنفيذي — اطلاع فقط', tone: 'cyan', scope: 'Reads the dashboard, employees, payroll and reports. Cannot edit or approve.', scopeAr: 'يقرأ الداشبورد والموظفين والرواتب والتقارير. لا يعدّل ولا يوافق.' },
  { key: 'hr', en: 'HR (company admin)', ar: 'الموارد البشرية (HR) — أدمن الشركة', tone: 'green', scope: 'Runs the company HR work: employees, attendance, leave, payroll, hiring, missions, approvals and company settings.', scopeAr: 'يدير شغل الـHR كله: الموظفين والحضور والإجازات والمرتبات والتوظيف والمأموريات والاعتمادات وإعدادات الشركة.' },
  { key: 'employee', en: 'Employee', ar: 'موظف', tone: 'slate', scope: 'Own profile, attendance, leave balance, payslips. No edits.', scopeAr: 'ملفه وحضوره ورصيد إجازاته وقسائم راتبه. بدون تعديل.' },
]

export default function Roles() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [open, setOpen] = useState(false)
  const [f, setF] = useState<any>({ name_en: '', name_ar: '', permissions: [] as string[] })
  const load = async () => { const { data } = await supabase.from('roles').select('*').order('name_en'); setRows(data || []); setLoading(false) }
  useEffect(() => { load() }, [])
  const add = async () => {
    const { error } = await supabase.from('roles').insert({ ...f, tenant_id: tenant.id, key: f.name_en.toLowerCase().replace(/\s+/g, '_'), is_system: false })
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'role.created', entity: 'roles', detail: f.name_en })
    toast(t('common.saved')); setOpen(false); load()
  }
  const togglePerm = async (role: any, p: string) => {
    const perms = role.permissions.includes(p) ? role.permissions.filter((x: string) => x !== p) : [...role.permissions, p]
    await supabase.from('roles').update({ permissions: perms }).eq('id', role.id); load()
  }
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex items-end justify-between"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.roles')}</h1><p className="text-xs text-slate-500">{rows.length} {lang === 'ar' ? 'دور' : 'roles'}</p></div>
      {can('settings.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('roles.custom')}</button>}</div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {levels.map((lv, i) => <Card key={lv.key} className="p-3">
        <div className="flex items-center gap-1.5"><span className="grid h-5 w-5 place-items-center rounded-full bg-slate-900 text-[10px] font-bold text-white">{i + 1}</span>
          <p className="text-[11px] font-extrabold">{lang === 'ar' ? lv.ar : lv.en}</p></div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">{lang === 'ar' ? lv.scopeAr : lv.scope}</p>
      </Card>)}
    </div>
    <Card>
      <Table head={[t('common.name'), t('roles.permissions'), '']}>
      {rows.map((r) => <tr key={r.id} className="row-hover align-top">
        <td className="td"><div className="flex items-center gap-2"><ShieldCheck size={15} className="text-brand-600" /><div><p className="font-semibold">{lang === 'ar' ? r.name_ar : r.name_en}</p><p className="text-[11px] text-slate-400">{r.key} {r.is_system && '· system'}</p></div></div></td>
        <td className="td"><div className="flex flex-wrap gap-1">{r.permissions.includes('*') ? <Badge tone="violet">{lang === 'ar' ? 'كل الصلاحيات' : 'All permissions'}</Badge>
          : r.permissions.slice(0, 6).map((p: string) => <Badge key={p} tone="blue"><span title={p}>{permLabel(p, lang)}</span></Badge>)}{r.permissions.length > 6 && <Badge tone="slate">+{r.permissions.length - 6}</Badge>}</div></td>
        <td className="td text-end">{can('settings.manage') && !r.permissions.includes('*') && <details><summary className="cursor-pointer text-xs font-semibold text-brand-600">{t('common.edit')}</summary>
          <div className="mt-2 grid max-h-48 grid-cols-2 gap-1 overflow-y-auto text-start">{ALL.map((p) => <button key={p} onClick={() => togglePerm(r, p)} className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] ${r.permissions.includes(p) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{r.permissions.includes(p) && <Check size={10} />}{p}</button>)}</div>
        </details>}</td>
      </tr>)}
    </Table></Card>
    <Modal open={open} onClose={() => setOpen(false)} title={t('roles.custom')}>
      <div className="space-y-3"><Field label="Name (EN)"><Input value={f.name_en} onChange={(e: any) => setF({ ...f, name_en: e.target.value })} /></Field>
        <Field label="الاسم (AR)"><Input dir="rtl" value={f.name_ar} onChange={(e: any) => setF({ ...f, name_ar: e.target.value })} /></Field>
        <div><p className="label">{t('roles.permissions')}</p><div className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto">{ALL.map((p) => <button key={p} onClick={() => setF({ ...f, permissions: f.permissions.includes(p) ? f.permissions.filter((x: string) => x !== p) : [...f.permissions, p] })} className={`rounded px-1.5 py-1 text-[10px] font-medium ${f.permissions.includes(p) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{p}</button>)}</div></div>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={add}>{t('common.save')}</button></div></div>
    </Modal>
  </div>
}
