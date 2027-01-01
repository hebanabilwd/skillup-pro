import React, { useEffect, useState } from 'react'
import { actionLabel, entityLabel, detailLabel } from '../lib/labels'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, Spinner, Table, fmtDate, Badge, downloadCSV } from '../components/ui'
import { Download } from 'lucide-react'
export default function Audit() {
  const { lang } = useAuth(); const { t } = useI18n()
  const [rows, setRows] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  useEffect(() => { supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200).then(({ data }) => { setRows(data || []); setLoading(false) }) }, [])
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex items-end justify-between"><div><h1 className="text-xl font-extrabold tracking-tight">{t('nav.audit')}</h1><p className="text-xs text-slate-500">{rows.length} {lang === 'ar' ? 'حدث' : 'events'}</p></div>
      <button onClick={() => downloadCSV('audit-log.csv', [['When', 'User', 'Action', 'Entity', 'Detail'], ...rows.map((r) => [r.created_at, r.actor_name, r.action, r.entity, r.detail])])} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button></div>
    <Card><Table head={[t('audit.when'), t('audit.actor'), t('audit.action'), t('audit.entity'), t('common.details')]}>
      {rows.map((r) => <tr key={r.id} className="row-hover">
        <td className="td whitespace-nowrap text-slate-500">{new Date(r.created_at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB')}</td>
        <td className="td font-semibold">{r.actor_name}</td>
        <td className="td"><Badge tone="blue"><span title={r.action}>{actionLabel(r.action, lang)}</span></Badge></td>
        <td className="td text-slate-500"><span title={r.entity}>{entityLabel(r.entity, lang)}</span></td>
        <td className="td text-slate-500">{detailLabel(r.detail, lang)}</td>
      </tr>)}
    </Table></Card>
  </div>
}
