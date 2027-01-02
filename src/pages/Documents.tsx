import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { cn, Card, Badge, Spinner, Table, fmtDate, useToast, Modal, Field, Input, Select, downloadCSV } from '../components/ui'
import { Upload, FileText, Download, Trash2, ExternalLink } from 'lucide-react'
export default function Documents() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [open, setOpen] = useState(false)
  const [f, setF] = useState<any>({ name: '', category: 'contract', employee_id: '', expires_at: '', file_type: 'pdf' })
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false)
  const [catFilter, setCatFilter] = useState('')
  const CATS: [string, string, string][] = [['contract', 'عقد', 'Contract'], ['id', 'إثبات هوية', 'ID'], ['certificate', 'شهادة', 'Certificate'], ['letter', 'خطاب', 'Letter'], ['policy', 'سياسة', 'Policy'], ['other', 'أخرى', 'Other']]
  const catLabel = (c: string) => { const m = CATS.find((x) => x[0] === c); return m ? (lang === 'ar' ? m[1] : m[2]) : c }
  const managed = useManagedEmployeeIds()
  const load = async () => { const [r, e] = await Promise.all([supabase.from('documents').select('*').order('uploaded_at', { ascending: false }), supabase.from('employees').select('id,first_name,last_name')]); setRows((r.data || []).filter((x: any) => inScope(managed, x.employee_id))); setEmps((e.data || []).filter((x: any) => inScope(managed, x.id))); setLoading(false) }
  useEffect(() => { load() }, [managed])
  const add = async () => {
    if (!file) return toast(lang === 'ar' ? 'اختار ملف الأول' : 'Choose a file first', 'err')
    setBusy(true)
    const safe = file.name.replace(/[^\w.\-]+/g, '_')
    const path = `${tenant.id}/${f.employee_id || 'company'}/${Date.now()}-${safe}`
    const { error: upErr } = await supabase.storage.from('employee-docs').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false })
    if (upErr) { setBusy(false); return toast(upErr.message, 'err') }
    const { error } = await supabase.from('documents').insert({ ...f, name: f.name || file.name, tenant_id: tenant.id, employee_id: f.employee_id || null, expires_at: f.expires_at || null, uploaded_by: profile.full_name, size_bytes: file.size, mime_type: file.type || null, storage_path: path })
    if (error) { setBusy(false); return toast(error.message, 'err') }
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'document.uploaded', entity: 'documents', detail: `${f.name || file.name} (${Math.round(file.size / 1024)} KB)` })
    setBusy(false); setFile(null); setF({ ...f, name: '', expires_at: '' })
    toast(t('common.saved')); setOpen(false); load()
  }
  const openFile = async (d: any) => {
    if (!d.storage_path) return toast(lang === 'ar' ? 'المستند ده من غير ملف مرفوع' : 'This document has no uploaded file', 'err')
    const { data, error } = await supabase.storage.from('employee-docs').createSignedUrl(d.storage_path, 60)
    if (error || !data?.signedUrl) return toast(error?.message || 'error', 'err')
    window.open(data.signedUrl, '_blank')
  }
  const del = async (d: any) => { if (d.storage_path) await supabase.storage.from('employee-docs').remove([d.storage_path]); await supabase.from('documents').delete().eq('id', d.id); toast(t('common.saved')); load() }
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex items-end justify-between"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.documents')}</h1><p className="text-xs text-slate-500">{rows.length} {lang === 'ar' ? 'مستند' : 'documents'}</p></div>
      <div className="flex gap-2"><button onClick={() => downloadCSV('documents.csv', [['Name', 'Category', 'Employee', 'Uploaded', 'Expires'], ...rows.map((r) => [r.name, r.category, emps.find((e) => e.id === r.employee_id)?.first_name || '', r.uploaded_at, r.expires_at || ''])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>
        {can('documents.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Upload size={14} />{t('doc.upload')}</button>}</div></div>
    <Card className="p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setCatFilter('')} className={cn('chip', catFilter === '' ? 'bg-brand-600 text-white' : '')}>{lang === 'ar' ? 'الكل' : 'All'} · {rows.length}</button>
        {CATS.map(([v, ar, en]) => { const n = rows.filter((r) => r.category === v).length; return <button key={v} onClick={() => setCatFilter(v)} className={cn('chip', catFilter === v ? 'bg-brand-600 text-white' : '')}>{lang === 'ar' ? ar : en} · {n}</button> })}
      </div>
    </Card>
    <Card><Table head={[t('common.name'), t('doc.category'), t('common.name'), t('doc.expires'), t('common.date'), '']}>
      {rows.filter((d) => !catFilter || d.category === catFilter).map((d) => <tr key={d.id} className="row-hover">
        <td className="td"><div className="flex items-center gap-2"><FileText size={15} className="text-slate-400" /><span className="font-medium">{d.name}</span></div></td>
        <td className="td"><Badge tone="blue">{catLabel(d.category)}</Badge></td>
        <td className="td text-slate-500">{emps.find((e) => e.id === d.employee_id) ? `${emps.find((e) => e.id === d.employee_id)!.first_name} ${emps.find((e) => e.id === d.employee_id)!.last_name}` : '—'}</td>
        <td className="td">{d.expires_at ? fmtDate(d.expires_at, lang) : '—'}</td>
        <td className="td">{fmtDate(d.uploaded_at, lang)}</td>
        <td className="td text-end"><div className="flex items-center justify-end gap-1">{d.storage_path && <button onClick={() => openFile(d)} className="btn-ghost px-2 py-1 text-brand-600" title="Open"><ExternalLink size={13} /></button>}
          {d.size_bytes ? <span className="text-[10px] text-slate-400">{Math.round(d.size_bytes / 1024)} KB</span> : null}
          {can('documents.manage') && <button onClick={() => del(d)} className="btn-ghost px-2 py-1 text-rose-500"><Trash2 size={13} /></button>}</div></td>
      </tr>)}
    </Table></Card>
    <Modal open={open} onClose={() => setOpen(false)} title={t('doc.upload')}>
      <div className="space-y-3">
        <Field label={t('common.name')}><Input value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder="Employment contract — …" /></Field>
        <Field label={t('doc.category')}><Select value={f.category} onChange={(e: any) => setF({ ...f, category: e.target.value })} options={CATS.map(([v, ar, en]) => ({ value: v, label: lang === 'ar' ? ar : en }))} /></Field>
        <Field label={t('common.name')}><Select value={f.employee_id} onChange={(e: any) => setF({ ...f, employee_id: e.target.value })} options={[{ value: '', label: lang === 'ar' ? 'مستند عام للشركة' : 'Company-wide document' }, ...emps.map((e) => ({ value: e.id, label: `${e.first_name} ${e.last_name}` }))]} /></Field>
        <Field label={t('doc.expires')}><Input type="date" value={f.expires_at} onChange={(e: any) => setF({ ...f, expires_at: e.target.value })} /></Field>
        <Field label={lang === 'ar' ? 'الملف' : 'File'}><input type="file" className="input" onChange={(e: any) => { const fl = e.target.files?.[0] || null; setFile(fl); if (fl && !f.name) setF((x: any) => ({ ...x, name: fl.name.replace(/\.[^.]+$/, '') })) }} /></Field>
        {file && <p className="text-[11px] text-slate-500">{file.name} · {Math.round(file.size / 1024)} KB</p>}
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" disabled={busy} onClick={add}>{busy ? t('common.loading') : t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
