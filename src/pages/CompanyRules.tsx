import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Spinner, Badge, Field, Input, useToast, fmtDate, Modal } from '../components/ui'
import { Megaphone, Plus, FileText, X, Paperclip } from 'lucide-react'

export default function CompanyRules() {
  const { tenant, profile, lang, can } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  const canPublish = can('announcements.manage')
  const [rows, setRows] = useState<any[] | null>(null)
  const [reads, setReads] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<any>(null)
  const [form, setForm] = useState(false)
  const [f, setF] = useState<any>({ title: '', title_ar: '', body: '', body_ar: '' })
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const [r, rd] = await Promise.all([
      supabase.from('company_rules').select('*').order('published_at', { ascending: false }),
      supabase.from('company_rule_reads').select('rule_id').eq('profile_id', profile.id),
    ])
    setRows(r.data || [])
    setReads(new Set(((rd.data || []) as any[]).map((x) => x.rule_id)))
  }
  useEffect(() => { load() }, [profile])

  const markRead = async (rule: any) => {
    if (reads.has(rule.id)) return
    await supabase.from('company_rule_reads').insert({ rule_id: rule.id, profile_id: profile.id })
    setReads((s) => new Set([...s, rule.id]))
  }
  const openRule = async (rule: any) => { setOpen(rule); await markRead(rule) }

  const publish = async () => {
    if (!f.title.trim() && !f.title_ar.trim()) return toast(L('اكتب عنوان القرار', 'Add a title'), 'err')
    setBusy(true)
    let attachment_path: string | null = null; let attachment_name: string | null = null
    if (file) {
      const path = `${tenant.id}/rules/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`
      const { error } = await supabase.storage.from('documents').upload(path, file)
      if (!error) { attachment_path = path; attachment_name = file.name }
    }
    const { error } = await supabase.from('company_rules').insert({
      tenant_id: tenant.id, title: f.title || f.title_ar, title_ar: f.title_ar || f.title,
      body: f.body || null, body_ar: f.body_ar || null, attachment_path, attachment_name, published_by: profile.id,
    })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    setF({ title: '', title_ar: '', body: '', body_ar: '' }); setFile(null); setForm(false)
    toast(L('اتنشر القرار، وكل الموظفين هيشوفوه', 'Published — everyone can see it')); load()
  }

  const openFile = async (rule: any) => {
    const { data } = await supabase.storage.from('documents').createSignedUrl(rule.attachment_path, 3600)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank')
  }

  if (rows === null) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{L('قوانين وقرارات الشركة', 'Company rules & decisions')}</h1>
        <p className="text-xs text-slate-500">{L('كل قرارات الشركة الأحدث الأول — وأي قرار جديد بيوصلك إشعار', 'Every company decision, newest first — new ones notify you')}</p></div>
      {canPublish && <button onClick={() => setForm(true)} className="btn-primary text-xs"><Plus size={14} />{L('قرار جديد', 'New decision')}</button>}
    </div>

    {rows.length === 0 && <Card className="p-8 text-center text-sm text-slate-500">{L('مفيش قرارات منشورة لحد الآن.', 'No decisions published yet.')}</Card>}

    <div className="space-y-3">
      {rows.map((r) => <Card key={r.id} className="overflow-hidden">
        <button onClick={() => openRule(r)} className="flex w-full items-start gap-3 p-4 text-start">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-white/10"><Megaphone size={18} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-extrabold">{lang === 'ar' ? (r.title_ar || r.title) : r.title}</p>
              {!reads.has(r.id) && <Badge tone="violet">{L('جديد', 'New')}</Badge>}
              {r.attachment_path && <Paperclip size={13} className="text-slate-400" />}
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{lang === 'ar' ? (r.body_ar || r.body) : (r.body || r.body_ar)}</p>
            <p className="mt-1 text-[11px] text-slate-400">{fmtDate(r.published_at, lang)}</p>
          </div>
        </button>
      </Card>)}
    </div>

    <Modal open={!!open} onClose={() => setOpen(null)} title={L('قرار الشركة', 'Company decision')}>
      {open && <div className="space-y-3">
        <h3 className="text-base font-extrabold">{lang === 'ar' ? (open.title_ar || open.title) : open.title}</h3>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{lang === 'ar' ? (open.body_ar || open.body) : (open.body || open.body_ar)}</p>
        {open.attachment_path && <button onClick={() => openFile(open)} className="btn-outline text-xs"><FileText size={14} />{open.attachment_name || L('المرفق', 'Attachment')}</button>}
        <p className="text-[11px] text-slate-400">{fmtDate(open.published_at, lang)}</p>
      </div>}
    </Modal>

    <Modal open={form} onClose={() => setForm(false)} title={L('قرار جديد', 'New decision')}>
      <div className="space-y-3">
        <Field label={L('العنوان (عربي)', 'Title (Arabic)')}><Input value={f.title_ar} onChange={(e: any) => setF({ ...f, title_ar: e.target.value })} placeholder={L('مثال: سياسة الإجازات الجديدة', 'e.g. New leave policy')} /></Field>
        <Field label={L('العنوان (إنجليزي)', 'Title (English)')}><Input value={f.title} onChange={(e: any) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label={L('نص القرار (عربي)', 'Body (Arabic)')}><textarea className="input min-h-28" value={f.body_ar} onChange={(e: any) => setF({ ...f, body_ar: e.target.value })} /></Field>
        <Field label={L('نص القرار (إنجليزي)', 'Body (English)')}><textarea className="input min-h-20" value={f.body} onChange={(e: any) => setF({ ...f, body: e.target.value })} /></Field>
        <Field label={L('مرفق (صورة أو PDF) — اختياري', 'Attachment (image or PDF) — optional')}>
          <input type="file" accept="image/*,application/pdf" onChange={(e: any) => setFile(e.target.files?.[0] || null)} className="text-xs" />
        </Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setForm(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" disabled={busy} onClick={publish}>{busy ? t('common.loading') : L('انشر القرار', 'Publish')}</button></div>
      </div>
    </Modal>
  </div>
}
