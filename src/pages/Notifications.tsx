import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Spinner, Badge, fmtDate } from '../components/ui'
import { Bell, CheckCheck, Inbox } from 'lucide-react'

export default function Notifications() {
  const { profile, tenant } = useAuth()
  const { lang, t } = useI18n()
  const [rows, setRows] = useState<any[] | null>(null)
  const [tab, setTab] = useState<'all' | 'unread'>('all')

  async function load() {
    if (!profile) return
    const { data } = await supabase.from('notifications').select('*')
      .or(`profile_id.is.null,profile_id.eq.${profile.id}`)
      .order('created_at', { ascending: false }).limit(200)
    setRows(data || [])
  }
  useEffect(() => { load() }, [profile])

  async function markRead(id: string) {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id)
    setRows((s) => (s || []).map((r) => (r.id === id ? { ...r, read_at: new Date().toISOString() } : r)))
  }
  async function markAll() {
    const ids = (rows || []).filter((r) => !r.read_at).map((r) => r.id)
    if (!ids.length) return
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids)
    setRows((s) => (s || []).map((r) => (r.read_at ? r : { ...r, read_at: new Date().toISOString() })))
  }

  if (rows === null) return <Spinner />
  const list = tab === 'unread' ? rows.filter((r) => !r.read_at) : rows
  const unread = rows.filter((r) => !r.read_at).length
  const kindTone: any = { approval: 'amber', leave: 'violet', payroll: 'green', task: 'brand', attendance: 'cyan', announcement: 'slate' }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">{t('notif.title')}</h1>
        <p className="text-xs text-slate-500">{lang === 'ar' ? 'كل ما يخصك في مكان واحد — اقرأ، علّم كمقروء، وتابع' : 'Everything that concerns you — read, mark as read, keep track'}</p>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-white/5">
          <button onClick={() => setTab('all')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'all' ? 'bg-white text-brand-600 shadow-sm dark:bg-navy-700' : 'text-slate-500'}`}>{lang === 'ar' ? 'الكل' : 'All'} ({rows.length})</button>
          <button onClick={() => setTab('unread')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'unread' ? 'bg-white text-brand-600 shadow-sm dark:bg-navy-700' : 'text-slate-500'}`}>{lang === 'ar' ? 'غير مقروء' : 'Unread'} ({unread})</button>
        </div>
        <button onClick={markAll} disabled={!unread} className="btn-outline text-xs"><CheckCheck size={14} />{lang === 'ar' ? 'تعليم الكل كمقروء' : 'Mark all read'}</button>
      </div>
    </div>

    <Card>
      <CardHead title={lang === 'ar' ? 'الإشعارات' : 'Notifications'} right={<Badge tone={unread ? 'red' : 'green'}>{unread} {lang === 'ar' ? 'غير مقروء' : 'unread'}</Badge>} />
      {list.length === 0 && <div className="grid place-items-center gap-2 px-4 py-14 text-center text-xs text-slate-400"><Inbox size={26} />{t('notif.empty')}</div>}
      <div className="divide-y divide-slate-100 dark:divide-white/5">
        {list.map((n) => <div key={n.id} className={`flex items-start gap-3 px-4 py-3 ${n.read_at ? '' : 'bg-brand-50/40 dark:bg-white/5'}`}>
          <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${n.read_at ? 'bg-slate-100 text-slate-400 dark:bg-white/5' : 'bg-brand-600/10 text-brand-600'}`}><Bell size={15} /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold">{lang === 'ar' ? n.title_ar || n.title : n.title}</p>
              {n.kind && <Badge tone={kindTone[n.kind] || 'slate'}>{n.kind}</Badge>}
              {!n.read_at && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
            </div>
            {n.body && <p className="text-[11px] text-slate-500">{n.body}</p>}
            <p className="text-[10px] text-slate-400">{fmtDate(n.created_at, lang)}{n.profile_id ? '' : ` · ${lang === 'ar' ? 'لكل الشركة' : 'company-wide'}`}</p>
          </div>
          {!n.read_at && <button onClick={() => markRead(n.id)} className="btn-ghost px-2 py-1 text-[11px]">{lang === 'ar' ? 'مقروء' : 'Mark read'}</button>}
        </div>)}
      </div>
    </Card>
  </div>
}
