import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n, pick } from '../lib/i18n'
import { Card, Badge, statusTone, Spinner, Table, fmtDate, Tabs, useToast, Modal, Field, Input, Select } from '../components/ui'
import { Check, X, Clock } from 'lucide-react'

export default function Requests({ onlyLeave = false }: { onlyLeave?: boolean }) {
  const { tenant, lang, can, profile, isSuper } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [rows, setRows] = useState<any[]>([]); const [tab, setTab] = useState('pending'); const [loading, setLoading] = useState(true)
  const [trail, setTrail] = useState<any>(null); const [detail, setDetail] = useState<any>(null)

  const load = async () => {
    const { data } = await supabase.from('requests').select('*, employees(first_name,last_name,first_name_ar,last_name_ar,code,job_title), leave_types(name_en,name_ar)').order('created_at', { ascending: false })
    setRows(onlyLeave ? (data || []).filter((r) => r.type === 'leave') : (data || [])); setLoading(false)
  }
  useEffect(() => { load() }, [])
  useRealtime(['requests','request_approvals'], load)
  const list = useMemo(() => rows.filter((r) => tab === 'all' || r.status === tab), [rows, tab])

  const decide = async (r: any, decision: 'approved' | 'rejected', comment = '') => {
    const total = r.total_steps || 1
    const step = r.current_step || 1
    // an approval that still has steps left only advances the chain
    const advances = decision === 'approved' && step < total
    const patch = advances ? { current_step: step + 1 } : { status: decision, decided_at: new Date().toISOString() }
    const { error } = await supabase.from('requests').update(patch).eq('id', r.id)
    if (error) return toast(error.message, 'err')
    await supabase.from('request_approvals').insert({ tenant_id: tenant.id, request_id: r.id, step, approver_id: profile.id, approver_name: profile.full_name, decision, comment: advances ? (comment || 'Approved at this level, forwarded') : comment, decided_at: new Date().toISOString() })
    if (advances) {
      await supabase.from('notifications').insert({ tenant_id: tenant.id, profile_id: null, title: 'Request moved to the next approver', title_ar: 'انتقل الطلب للمرحلة التالية', body: r.title, kind: 'approval' })
      toast(`${t('req.step')} ${step}/${total} · ${t('common.saved')}`); load(); return
    }
    if (r.type === 'leave' && r.leave_type_id && decision === 'approved') {
      const { data: bal } = await supabase.from('leave_balances').select('*').eq('employee_id', r.employee_id).eq('leave_type_id', r.leave_type_id).maybeSingle()
      if (bal) await supabase.from('leave_balances').update({ used: Number(bal.used) + Number(r.days || 0), pending: Math.max(0, Number(bal.pending) - Number(r.days || 0)) }).eq('id', bal.id)
    }
    await supabase.from('notifications').insert({ tenant_id: tenant.id, profile_id: null, title: `Request ${decision}`, title_ar: `تم ${decision === 'approved' ? 'قبول' : 'رفض'} الطلب`, body: r.title, kind: 'approval' })
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'request.' + decision, entity: 'requests', entity_id: r.id, detail: r.title })
    toast(t('common.saved')); load()
  }

  const openTrail = async (r: any) => {
    const { data } = await supabase.from('request_approvals').select('*').eq('request_id', r.id).order('step')
    setTrail(data || []); setDetail(r)
  }

  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{onlyLeave ? t('nav.leave') : t('nav.requests')}</h1><p className="text-xs text-slate-500">{list.length} {lang === 'ar' ? 'طلب' : 'requests'}</p></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'pending', label: t('common.pending') }, { key: 'approved', label: t('common.approved') }, { key: 'rejected', label: t('common.rejected') }, { key: 'all', label: t('common.all') }]} />
    </div>
    <Card><Table head={[t('common.type'), t('common.name'), t('common.reason'), t('common.date'), t('common.status'), '']} empty={list.length === 0 ? t('common.empty') : null}>
      {list.map((r) => <tr key={r.id} className="row-hover">
        <td className="td"><Badge tone={r.type === 'leave' ? 'violet' : r.type === 'advance' ? 'amber' : 'blue'}>{t('common.' + r.type) || r.type}</Badge></td>
        <td className="td"><p className="font-semibold">{lang === 'ar' ? `${r.employees?.first_name_ar || r.employees?.first_name} ${r.employees?.last_name_ar || r.employees?.last_name}` : `${r.employees?.first_name} ${r.employees?.last_name}`}</p><p className="text-[11px] text-slate-400">{r.employees?.code} · {r.title}</p></td>
        <td className="td max-w-[220px] truncate text-slate-500">{r.reason}</td>
        <td className="td">{fmtDate(r.from_date || r.created_at, lang)}{r.days ? ` · ${r.days} ${t('common.days')}` : ''}</td>
        <td className="td"><div className="flex flex-col gap-1"><Badge tone={statusTone(r.status)}>{t('common.' + r.status)}</Badge>{r.status === 'pending' && <span className="text-[10px] text-slate-400">{t('req.step')} {r.current_step || 1} / {r.total_steps || 1}</span>}</div></td>
        <td className="td text-end"><div className="flex justify-end gap-1">
          <button onClick={() => openTrail(r)} className="btn-ghost px-2 py-1 text-[11px]">{t('common.details')}</button>
          {r.status === 'pending' && can('requests.approve') && <>
            <button onClick={() => decide(r, 'approved')} className="btn-ghost px-2 py-1 text-[11px] text-emerald-600"><Check size={13} />{t('common.approve')}</button>
            <button onClick={() => decide(r, 'rejected')} className="btn-ghost px-2 py-1 text-[11px] text-rose-600"><X size={13} />{t('common.reject')}</button>
          </>}
        </div></td>
      </tr>)}
    </Table></Card>

    <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title || t('common.details')}>
      {detail && <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><p className="label">{t('common.type')}</p><p className="font-semibold">{detail.type}</p></div>
          <div><p className="label">{t('common.status')}</p><Badge tone={statusTone(detail.status)}>{t('common.' + detail.status)}</Badge></div>
          <div><p className="label">{t('common.from')}</p><p>{fmtDate(detail.from_date, lang)}</p></div>
          <div><p className="label">{t('common.to')}</p><p>{fmtDate(detail.to_date, lang)}</p></div>
          <div className="col-span-2"><p className="label">{t('common.reason')}</p><p className="text-slate-600">{detail.reason}</p></div>
        </div>
        <div><p className="label">{t('req.history')}</p>
          <div className="space-y-1.5">{(trail || []).map((s: any) => <div key={s.id} className="flex items-center gap-2 rounded-lg border border-slate-100 p-2 text-xs dark:border-white/10">
            <Clock size={13} className="text-slate-400" /><span className="flex-1">{s.approver_name} · {t('req.step')} {s.step}</span>
            <Badge tone={statusTone(s.decision || 'pending')}>{t('common.' + (s.decision || 'pending'))}</Badge>
          </div>)}
            {(trail || []).length === 0 && <p className="text-xs text-slate-400">{t('common.empty')}</p>}
          </div>
        </div>
      </div>}
    </Modal>
  </div>
}
