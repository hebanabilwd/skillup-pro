import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useManagedDepartmentIds } from '../lib/scope'
import { useI18n, pick } from '../lib/i18n'
import { statusLabel, Card, CardHead, Badge, statusTone, Spinner, useToast, Modal, Field, Input, fmtDate, Tabs, Progress } from '../components/ui'
import { Plus, Users, ArrowRight, Briefcase } from 'lucide-react'

const stages = ['applied', 'screening', 'interview', 'evaluation', 'offer', 'hired']

export default function Recruitment() {
  const { tenant, lang, can, profile } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [vacs, setVacs] = useState<any[]>([]); const [cands, setCands] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [openV, setOpenV] = useState(false); const [openC, setOpenC] = useState<any>(null)
  const [vf, setVf] = useState<any>({ title: '', location: 'Cairo', openings: 1, status: 'open', description: '', requirements: '' })
  const [cf, setCf] = useState<any>({ full_name: '', email: '', phone: '', source: 'LinkedIn', vacancy_id: '' })

  const managedDeps = useManagedDepartmentIds()
  const load = async () => {
    const [v, c] = await Promise.all([supabase.from('vacancies').select('*').order('posted_at', { ascending: false }), supabase.from('candidates').select('*').order('applied_at', { ascending: false })])
    const mds = managedDeps
    const vv = mds ? ((v.data || []) as any[]).filter((x) => !x.department_id || mds.includes(x.department_id)) : (v.data || [])
    const keep = new Set(vv.map((x: any) => x.id))
    const cc = mds ? ((c.data || []) as any[]).filter((x) => !x.vacancy_id || keep.has(x.vacancy_id)) : (c.data || [])
    setVacs(vv); setCands(cc); setLoading(false)
  }
  useEffect(() => { load() }, [managedDeps])

  const addVac = async () => {
    const { error } = await supabase.from('vacancies').insert({ ...vf, tenant_id: tenant.id, openings: Number(vf.openings), created_by: profile.full_name })
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'vacancy.created', entity: 'vacancies', detail: vf.title })
    toast(t('common.saved')); setOpenV(false); load()
  }
  const addCand = async () => {
    const { error } = await supabase.from('candidates').insert({ ...cf, tenant_id: tenant.id, vacancy_id: cf.vacancy_id || openC })
    if (error) return toast(error.message, 'err')
    toast(t('common.saved')); setOpenC(null); setCf({ full_name: '', email: '', phone: '', source: 'LinkedIn', vacancy_id: '' }); load()
  }
  const move = async (c: any, dir: number) => {
    const i = stages.indexOf(c.stage); const next = stages[Math.min(stages.length - 1, Math.max(0, i + dir))]
    await supabase.from('candidates').update({ stage: next }).eq('id', c.id); load()
  }
  const hire = async (c: any) => {
    const vac = vacs.find((v) => v.id === c.vacancy_id)
    const { data: emp, error } = await supabase.from('employees').insert({ tenant_id: tenant.id, code: `ISG-${1000 + Math.floor(Math.random() * 8000)}`, first_name: c.full_name.split(' ')[0], last_name: c.full_name.split(' ').slice(1).join(' ') || '-', email: c.email, phone: c.phone, job_title: vac?.title, department_id: vac?.department_id, join_date: new Date().toISOString().slice(0, 10), status: 'probation', basic_salary: 0 }).select().single()
    if (error) return toast(error.message, 'err')
    await supabase.from('candidates').update({ stage: 'hired', hired_employee_id: emp.id }).eq('id', c.id)
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'candidate.hired', entity: 'candidates', entity_id: c.id, detail: `${c.full_name} → employee ${emp.code}` })
    toast(t('common.saved')); load()
  }

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.recruitment')}</h1><p className="text-xs text-slate-500">{vacs.filter((v) => v.status === 'open').length} {t('dash.openPositions')} · {cands.length} {t('dash.candidates')}</p></div>
      {can('recruitment.manage') && <button onClick={() => setOpenV(true)} className="btn-primary text-xs"><Plus size={14} />{t('rec.newVacancy')}</button>}
    </div>
    <div className="grid gap-4 lg:grid-cols-4">
      <Card className="lg:col-span-1"><CardHead title={t('rec.vacancies')} />
        <div className="space-y-2 px-3 pb-3">{vacs.map((v) => <div key={v.id} className="rounded-xl border border-slate-100 p-3 dark:border-white/10">
          <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold">{pick(v, 'title', lang)}</p><Badge tone={statusTone(v.status)}>{statusLabel(v.status, lang)}</Badge></div>
          <p className="mt-1 text-[11px] text-slate-400">{v.location} · {v.openings} {lang === 'ar' ? 'شاغر' : 'openings'}</p>
          <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">{v.description}</p>
          {can('recruitment.manage') && <button onClick={() => setOpenC(v.id)} className="mt-2 text-[11px] font-semibold text-brand-600">+ {t('rec.addCandidate')}</button>}
        </div>)}</div>
      </Card>
      <Card className="lg:col-span-3"><CardHead title={t('rec.pipeline')} sub={lang === 'ar' ? 'اسحب المتقدم بين المراحل بالأزرار' : 'Move candidates through the pipeline'} />
        <div className="grid gap-2 px-3 pb-4 sm:grid-cols-3 xl:grid-cols-6">
          {stages.map((s) => { const list = cands.filter((c) => c.stage === s); return <div key={s} className="rounded-xl bg-slate-50 p-2 dark:bg-white/5">
            <div className="mb-2 flex items-center justify-between"><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('common.' + s) || s}</p><span className="rounded-full bg-white px-1.5 text-[10px] font-bold dark:bg-navy-700">{list.length}</span></div>
            <div className="space-y-1.5">{list.map((c) => <div key={c.id} className="rounded-lg bg-white p-2 shadow-sm dark:bg-navy-800">
              <p className="text-[11px] font-bold leading-tight">{c.full_name}</p>
              <p className="text-[10px] text-slate-400">{c.source} · {c.score || 0}</p>
              {can('recruitment.manage') && <div className="mt-1 flex gap-1">
                <button onClick={() => move(c, -1)} className="rounded px-1 text-[10px] text-slate-400 hover:bg-slate-100">←</button>
                <button onClick={() => move(c, 1)} className="rounded px-1 text-[10px] text-slate-400 hover:bg-slate-100">→</button>
                {s === 'offer' && <button onClick={() => hire(c)} className="ms-auto rounded bg-emerald-50 px-1.5 text-[10px] font-bold text-emerald-600">{t('rec.hire')}</button>}
              </div>}
            </div>)}</div>
          </div> })}
        </div>
      </Card>
    </div>

    <Modal open={openV} onClose={() => setOpenV(false)} title={t('rec.newVacancy')}>
      <div className="space-y-3">
        <Field label={t('common.jobTitle')}><Input value={vf.title} onChange={(e: any) => setVf({ ...vf, title: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Location"><Input value={vf.location} onChange={(e: any) => setVf({ ...vf, location: e.target.value })} /></Field>
          <Field label={lang === 'ar' ? 'عدد الشواغر' : 'Openings'}><Input type="number" value={vf.openings} onChange={(e: any) => setVf({ ...vf, openings: e.target.value })} /></Field></div>
        <Field label="Description"><textarea className="input min-h-[70px]" value={vf.description} onChange={(e: any) => setVf({ ...vf, description: e.target.value })} /></Field>
        <Field label="Requirements"><textarea className="input min-h-[60px]" value={vf.requirements} onChange={(e: any) => setVf({ ...vf, requirements: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpenV(false)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={addVac}>{t('common.save')}</button></div>
      </div>
    </Modal>

    <Modal open={!!openC} onClose={() => setOpenC(null)} title={t('rec.addCandidate')}>
      <div className="space-y-3">
        <Field label={t('common.name')}><Input value={cf.full_name} onChange={(e: any) => setCf({ ...cf, full_name: e.target.value })} /></Field>
        <Field label={t('common.email')}><Input value={cf.email} onChange={(e: any) => setCf({ ...cf, email: e.target.value })} /></Field>
        <Field label={t('common.phone')}><Input value={cf.phone} onChange={(e: any) => setCf({ ...cf, phone: e.target.value })} /></Field>
        <Field label="Source"><Input value={cf.source} onChange={(e: any) => setCf({ ...cf, source: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpenC(null)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={addCand}>{t('common.save')}</button></div>
      </div>
    </Modal>
  </div>
}
