import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { notify } from '../lib/notify'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, Badge, Spinner, fmtDate, useToast, Modal, Field, Input } from '../components/ui'
import { useManagedDepartmentIds } from '../lib/scope'
import { Megaphone, Plus } from 'lucide-react'
export default function Announcements() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const managedDeps = useManagedDepartmentIds()
  const [rows, setRows] = useState<any[]>([]); const [deps, setDeps] = useState<any[]>([])
  const [loading, setLoading] = useState(true); const [open, setOpen] = useState(false)
  const [f, setF] = useState<any>({ title: '', title_ar: '', body: '', body_ar: '', department_id: '' })
  const load = async () => {
    const [{ data }, { data: d }] = await Promise.all([
      supabase.from('announcements').select('*').order('published_at', { ascending: false }),
      supabase.from('departments').select('id,name_en,name_ar'),
    ])
    setDeps(d || [])
    const all = data || []
    // Company-wide announcements (no department) are for everyone; the rest only for the manager's own departments.
    setRows(managedDeps ? all.filter((a: any) => !a.department_id || managedDeps.includes(a.department_id)) : all)
    setLoading(false)
  }
  useEffect(() => { load() }, [managedDeps])
  const depName = (id?: string | null) => {
    if (!id) return lang === 'ar' ? 'كل الشركة' : 'Company-wide'
    const d = deps.find((x: any) => x.id === id)
    return d ? pick(d, 'name', lang) : '—'
  }
  const add = async () => {
    const payload: any = { ...f, tenant_id: tenant.id, created_by: profile.full_name }
    if (!payload.department_id) delete payload.department_id
    const { error } = await supabase.from('announcements').insert(payload)
    if (error) return toast(error.message, 'err')
    const nTitle = `Announcement: ${f.title}`, nTitleAr = `إعلان: ${f.title}`
    if (payload.department_id) {
      // Department announcement: only the people in that department get the notification.
      const { data: emps } = await supabase.from('employees').select('id').eq('department_id', payload.department_id)
      const empIds = (emps || []).map((e: any) => e.id)
      const { data: profs } = empIds.length ? await supabase.from('profiles').select('id').in('employee_id', empIds) : { data: [] } as any
      await Promise.all(((profs || []) as any[]).map((p) => notify({ tenantId: tenant.id, profileId: p.id, title: nTitle, titleAr: nTitleAr, kind: 'announcement' })))
    } else {
      await notify({ tenantId: tenant.id, title: nTitle, titleAr: nTitleAr, kind: 'announcement' })
    }
    toast(t('common.saved')); setOpen(false); setF({ title: '', title_ar: '', body: '', body_ar: '', department_id: '' }); load()
  }
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex items-end justify-between"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.announcements')}</h1><p className="text-xs text-slate-500">{rows.length}</p></div>
      {can('announcements.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Plus size={14} />{t('common.add')}</button>}</div>
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map((a) => <Card key={a.id} className="p-4">
        <div className="flex items-start gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600"><Megaphone size={16} /></div>
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold">{pick(a, 'title', lang)}</p>
            <Badge tone={a.department_id ? 'blue' : 'slate'}>{depName(a.department_id)}</Badge></div>
            <p className="text-[11px] text-slate-400">{a.created_by} · {fmtDate(a.published_at, lang)}</p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{pick(a, 'body', lang)}</p></div></div>
      </Card>)}
    </div>
    <Modal open={open} onClose={() => setOpen(false)} title={t('common.add')}>
      <div className="space-y-3">
        <Field label={lang === 'ar' ? 'الجهة' : 'Audience'}>
          <select className="input" value={f.department_id} onChange={(e: any) => setF({ ...f, department_id: e.target.value })}>
            <option value="">{lang === 'ar' ? 'كل الشركة' : 'Company-wide'}</option>
            {deps.map((d: any) => <option key={d.id} value={d.id}>{pick(d, 'name', lang)}</option>)}
          </select>
        </Field>
        <Field label="Title (EN)"><Input value={f.title} onChange={(e: any) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="العنوان (AR)"><Input dir="rtl" value={f.title_ar} onChange={(e: any) => setF({ ...f, title_ar: e.target.value })} /></Field>
        <Field label="Body (EN)"><textarea className="input min-h-[70px]" value={f.body} onChange={(e: any) => setF({ ...f, body: e.target.value })} /></Field>
        <Field label="النص (AR)"><textarea dir="rtl" className="input min-h-[70px]" value={f.body_ar} onChange={(e: any) => setF({ ...f, body_ar: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={add}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
