import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Card, Badge, Spinner, Field, Input, useToast, fmtDate } from '../components/ui'
import logo from '../assets/logo.jpg'
import { MapPin, Briefcase, Upload, CheckCircle2, ArrowLeft } from 'lucide-react'

export default function Careers() {
  const [vacs, setVacs] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<any>(null); const [form, setForm] = useState<any>({ full_name: '', email: '', phone: '', notes: '' })
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false)
  const toast = useToast()

  useEffect(() => { supabase.from('vacancies').select('id,title,title_ar,location,openings,description,requirements,posted_at,tenant_id,status').eq('status', 'open').order('posted_at', { ascending: false }).then(({ data }) => { setVacs(data || []); setLoading(false) }) }, [])

  const apply = async () => {
    if (!open || !form.full_name || !form.email) return
    setBusy(true)
    let path: string | null = null
    if (file) {
      const p = `${open.id}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`
      const { error: upErr } = await supabase.storage.from('cvs').upload(p, file, { contentType: file.type, upsert: false })
      if (!upErr) path = p
    }
    const { error } = await supabase.from('candidates').insert({
      tenant_id: open.tenant_id, vacancy_id: open.id, full_name: form.full_name, email: form.email, phone: form.phone,
      stage: 'applied', source: 'Careers page', cv_name: file?.name || null, cv_path: path, notes: form.notes,
    })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    setDone(true)
  }

  return <div className="min-h-full bg-slate-50">
    <header className="grad-navy px-6 py-5 text-white">
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <img src={logo} alt="SkillUp Pro" className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/20" />
        <div><p className="text-sm font-extrabold">SkillUp Pro</p><p className="text-[11px] text-slate-400">Careers</p></div>
        <a href="#/" className="ms-auto text-xs text-slate-300 hover:text-white"><ArrowLeft size={12} className="inline" /> Staff sign-in</a>
      </div>
    </header>
    <main className="mx-auto max-w-5xl px-5 py-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Open roles</h1>
      <p className="mt-1 text-sm text-slate-500">Apply in two minutes. Upload your CV and we will come back to you.</p>
      {loading ? <Spinner /> : <div className="mt-6 grid gap-3 md:grid-cols-2">
        {vacs.map((v) => <Card key={v.id} className="p-4">
          <div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold">{v.title}</p><p className="text-[11px] text-slate-400">{v.title_ar}</p></div><Badge tone="green">{v.openings} open</Badge></div>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500"><span className="flex items-center gap-1"><MapPin size={12} />{v.location || '—'}</span><span className="flex items-center gap-1"><Briefcase size={12} />{fmtDate(v.posted_at)}</span></div>
          <p className="mt-2 line-clamp-3 text-xs text-slate-600">{v.description}</p>
          <button onClick={() => { setOpen(v); setDone(false); setForm({ full_name: '', email: '', phone: '', notes: '' }); setFile(null) }} className="btn-primary mt-3 w-full text-xs">Apply</button>
        </Card>)}
        {vacs.length === 0 && <Card className="p-8 text-center text-sm text-slate-400 md:col-span-2">No open roles right now. Check back soon.</Card>}
      </div>}
    </main>

    {open && <div className="fixed inset-0 z-50 overflow-y-auto bg-navy-900/60 p-4 backdrop-blur-sm">
      <div className="card mx-auto my-8 max-w-lg p-5">
        {done ? <div className="py-6 text-center">
          <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
          <h2 className="mt-3 text-lg font-extrabold">Application received</h2>
          <p className="mt-1 text-sm text-slate-500">Thank you, {form.full_name}. Your application for {open.title} is with the hiring team.</p>
          <button onClick={() => setOpen(null)} className="btn-outline mt-4 text-xs">Close</button>
        </div> : <>
          <div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-bold">Apply — {open.title}</h2><p className="text-[11px] text-slate-400">{open.location}</p></div><button className="btn-ghost px-2 py-1" onClick={() => setOpen(null)}>✕</button></div>
          <div className="space-y-3">
            <Field label="Full name"><Input value={form.full_name} onChange={(e: any) => setForm({ ...form, full_name: e.target.value })} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={(e: any) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e: any) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="CV (PDF or Word)"><label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500 hover:border-brand-500">
              <Upload size={14} />{file ? file.name : 'Choose a file'}
              <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e: any) => setFile(e.target.files?.[0] || null)} />
            </label></Field>
            <Field label="Anything we should know? (optional)"><textarea className="input min-h-[70px]" value={form.notes} onChange={(e: any) => setForm({ ...form, notes: e.target.value })} /></Field>
            <button onClick={apply} disabled={busy || !form.full_name || !form.email} className="btn-primary w-full text-xs">{busy ? 'Sending…' : 'Send application'}</button>
          </div>
        </>}
      </div>
    </div>}
  </div>
}
