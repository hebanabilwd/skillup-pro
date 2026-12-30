import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, Badge, Spinner, Table, fmtDate, useToast, Modal, Field, Input, Select, downloadCSV } from '../components/ui'
import { Upload, FileText, Download, Trash2 } from 'lucide-react'
export default function Documents() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [open, setOpen] = useState(false)
  const [f, setF] = useState<any>({ name: '', category: 'contract', employee_id: '', expires_at: '', file_type: 'pdf' })
  const load = async () => { const [r, e] = await Promise.all([supabase.from('documents').select('*').order('uploaded_at', { ascending: false }), supabase.from('employees').select('id,first_name,last_name')]); setRows(r.data || []); setEmps(e.data || []); setLoading(false) }
  useEffect(() => { load() }, [])
  const add = async () => {
    const { error } = await supabase.from('documents').insert({ ...f, tenant_id: tenant.id, employee_id: f.employee_id || null, expires_at: f.expires_at || null, uploaded_by: profile.full_name, size_bytes: Math.floor(80000 + Math.random() * 400000) })
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'document.uploaded', entity: 'documents', detail: f.name })
    toast(t('common.saved')); setOpen(false); load()
  }
  const del = async (d: any) => { await supabase.from('documents').delete().eq('id', d.id); toast(t('common.saved')); load() }
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex items-end justify-between"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.documents')}</h1><p className="text-xs text-slate-500">{rows.length} {lang === 'ar' ? 'مستند' : 'documents'}</p></div>
      <div className="flex gap-2"><button onClick={() => downloadCSV('documents.csv', [['Name', 'Category', 'Employee', 'Uploaded', 'Expires'], ...rows.map((r) => [r.name, r.category, emps.find((e) => e.id === r.employee_id)?.first_name || '', r.uploaded_at, r.expires_at || ''])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>
        {can('documents.manage') && <button onClick={() => setOpen(true)} className="btn-primary text-xs"><Upload size={14} />{t('doc.upload')}</button>}</div></div>
    <Card><Table head={[t('common.name'), t('doc.category'), t('common.name'), t('doc.expires'), t('common.date'), '']}>
      {rows.map((d) => <tr key={d.id} className="row-hover">
        <td className="td"><div className="flex items-center gap-2"><FileText size={15} className="text-slate-400" /><span className="font-medium">{d.name}</span></div></td>
        <td className="td"><Badge tone="blue">{d.category}</Badge></td>
        <td className="td text-slate-500">{emps.find((e) => e.id === d.employee_id) ? `${emps.find((e) => e.id === d.employee_id)!.first_name} ${emps.find((e) => e.id === d.employee_id)!.last_name}` : '—'}</td>
        <td className="td">{d.expires_at ? fmtDate(d.expires_at, lang) : '—'}</td>
        <td className="td">{fmtDate(d.uploaded_at, lang)}</td>
        <td className="td text-end">{can('documents.manage') && <button onClick={() => del(d)} className="btn-ghost px-2 py-1 text-rose-500"><Trash2 size={13} /></button>}</td>
      </tr>)}
    </Table></Card>
    <Modal open={open} onClose={() => setOpen(false)} title={t('doc.upload')}>
      <div className="space-y-3">
        <Field label={t('common.name')}><Input value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder="Employment contract — …" /></Field>
        <Field label={t('doc.category')}><Select value={f.category} onChange={(e: any) => setF({ ...f, category: e.target.value })} options={['contract', 'id', 'certificate', 'letter', 'policy', 'other'].map((c) => ({ value: c, label: c }))} /></Field>
        <Field label={t('common.name')}><Select value={f.employee_id} onChange={(e: any) => setF({ ...f, employee_id: e.target.value })} options={[{ value: '', label: lang === 'ar' ? 'مستند عام للشركة' : 'Company-wide document' }, ...emps.map((e) => ({ value: e.id, label: `${e.first_name} ${e.last_name}` }))]} /></Field>
        <Field label={t('doc.expires')}><Input type="date" value={f.expires_at} onChange={(e: any) => setF({ ...f, expires_at: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={add}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
