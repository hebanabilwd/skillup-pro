import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Spinner, Avatar, Badge } from '../components/ui'
import { Users } from 'lucide-react'
export default function Org() {
  const { lang } = useAuth(); const { t } = useI18n()
  const [deps, setDeps] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  useEffect(() => { (async () => { const [d, e] = await Promise.all([supabase.from('departments').select('*'), supabase.from('employees').select('id,first_name,last_name,first_name_ar,last_name_ar,job_title,job_title_ar,department_id,manager_id,photo_url,status')]); setDeps(d.data || []); setEmps(e.data || []); setLoading(false) })() }, [])
  if (loading) return <Spinner />
  const gm = emps.find((e) => !e.manager_id)
  return <div className="space-y-4">
    <div><h1 className="text-xl font-extrabold tracking-tight">{t('org.title')}</h1><p className="text-xs text-slate-500">{deps.length} {lang === 'ar' ? 'إدارة' : 'departments'} · {emps.length} {lang === 'ar' ? 'موظف' : 'people'}</p></div>
    {gm && <Card className="p-4"><div className="flex items-center gap-3"><Avatar name={`${gm.first_name} ${gm.last_name}`} url={gm.photo_url} size={48} />
      <div><p className="text-sm font-extrabold">{lang === 'ar' ? `${gm.first_name_ar || gm.first_name} ${gm.last_name_ar || gm.last_name}` : `${gm.first_name} ${gm.last_name}`}</p><p className="text-xs text-slate-500">{lang === 'ar' ? (gm.job_title_ar || gm.job_title) : gm.job_title}</p></div><Badge tone="violet">{lang === 'ar' ? 'الإدارة العامة' : 'General Management'}</Badge></div></Card>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {deps.map((d) => { const list = emps.filter((e) => e.department_id === d.id); const mgr = emps.find((e) => e.id === d.manager_id); return <Card key={d.id}>
        <CardHead title={pick(d, 'name', lang)} sub={mgr ? `${lang === 'ar' ? 'مدير' : 'manager'} + ${Math.max(0, list.length - 1)} ${lang === 'ar' ? 'موظف' : 'people'}` : `${list.length} ${lang === 'ar' ? 'موظف' : 'people'}`} right={<Users size={15} className="text-slate-400" />} />
        <div className="space-y-1.5 px-4 pb-4">
          {mgr && <div className="mb-1 flex items-center gap-2 rounded-lg bg-brand-50/60 p-2 dark:bg-white/5"><Avatar name={`${mgr.first_name} ${mgr.last_name}`} url={mgr.photo_url} size={26} />
            <div><p className="text-[11px] font-bold">{lang === 'ar' ? `${mgr.first_name_ar || mgr.first_name} ${mgr.last_name_ar || mgr.last_name}` : `${mgr.first_name} ${mgr.last_name}`} <span className="ms-1 rounded bg-brand-600/10 px-1.5 py-0.5 text-[9px] font-bold text-brand-700 dark:text-brand-300">{lang === 'ar' ? 'مدير الإدارة' : 'Manager'}</span></p><p className="text-[10px] text-slate-500">{lang === 'ar' ? (mgr.job_title_ar || mgr.job_title) : mgr.job_title}</p></div></div>}
          {list.filter((e) => e.id !== d.manager_id).map((e) => <div key={e.id} className="flex items-center gap-2">
            <Avatar name={`${e.first_name} ${e.last_name}`} url={e.photo_url} size={24} />
            <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-medium">{lang === 'ar' ? `${e.first_name_ar || e.first_name} ${e.last_name_ar || e.last_name}` : `${e.first_name} ${e.last_name}`}</p></div>
            <span className="truncate text-[10px] text-slate-400">{lang === 'ar' ? (e.job_title_ar || e.job_title) : e.job_title}</span></div>)}
        </div>
      </Card> })}
    </div>
  </div>
}
