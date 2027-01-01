import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Card, CardHead, Badge, Spinner, Table, Input, Field, Select, Modal, useToast, fmtDate } from '../components/ui'
import { CalendarOff, Plus, Trash2, Pencil, Info } from 'lucide-react'

/**
 * HR owns the calendar: every official holiday is a day nobody is absent on,
 * and any day HR marks as a working day counts normally even if it is a weekend.
 */
export default function Holidays() {
  const { tenant, lang, can, profile } = useAuth()
  const toast = useToast()
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  const year = new Date().getFullYear()
  const [rows, setRows] = useState<any[] | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState<any>({ day: '', name_ar: '', name_en: '', kind: 'holiday' })

  const load = async () => {
    const { data, error } = await supabase.from('holidays').select('*').gte('day', `${year}-01-01`).lte('day', `${year}-12-31`).order('day')
    if (error) { toast(error.message, 'err'); setRows([]); return }
    setRows(data || [])
  }
  useEffect(() => { load() }, [])
  const canEdit = can('settings.manage')

  const save = async () => {
    if (!form.day || !form.name_ar) return toast(L('اكتب التاريخ والاسم', 'Date and name are required'), 'err')
    setBusy(true)
    const payload: any = {
      tenant_id: tenant.id, day: form.day, name_ar: form.name_ar, name_en: form.name_en || form.name_ar,
      is_workday: form.kind === 'workday',
    }
    const { error } = await supabase.from('holidays').upsert(payload, { onConflict: 'tenant_id,day' })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'calendar.day_saved', entity: 'holidays', entity_id: form.day, detail: `${form.day} ${form.kind}` })
    toast(L('اتحفظ', 'Saved')); setOpen(false); setForm({ day: '', name_ar: '', name_en: '', kind: 'holiday' }); load()
  }

  const remove = async (r: any) => {
    const { error } = await supabase.from('holidays').delete().eq('id', r.id)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'calendar.day_removed', entity: 'holidays', entity_id: r.day, detail: r.day })
    toast(L('اتشال', 'Removed')); load()
  }

  const edit = (r: any) => { setForm({ day: r.day, name_ar: r.name_ar, name_en: r.name_en || '', kind: r.is_workday ? 'workday' : 'holiday' }); setOpen(true) }

  const stats = useMemo(() => {
    const list = rows || []
    return { holidays: list.filter((r) => !r.is_workday).length, workdays: list.filter((r) => r.is_workday).length }
  }, [rows])

  if (rows === null) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">{L('الأعياد والعطلات', 'Holidays & working days')}</h1>
        <p className="text-xs text-slate-500">{L(`سنة ${year} · ${stats.holidays} عطلة رسمية · ${stats.workdays} يوم عمل استثنائي`, `${year} · ${stats.holidays} holidays · ${stats.workdays} extra working days`)}</p>
      </div>
      {canEdit && <button className="btn-primary text-xs" onClick={() => { setForm({ day: '', name_ar: '', name_en: '', kind: 'holiday' }); setOpen(true) }}><Plus size={14} />{L('ضيف يوم', 'Add a day')}</button>}
    </div>

    <Card className="p-3">
      <div className="flex items-start gap-2 text-[11px] leading-6 text-slate-500">
        <Info size={14} className="mt-1 shrink-0 text-brand-600" />
        <p>{L('الجمعة والسبت راحة أسبوعية مش غياب. أي يوم مسجّل هنا «عطلة رسمية» مش بيتحسب غياب، وأي يوم مسجّل «يوم عمل» بيتحسب فيه الغياب حتى لو وقع في الويك إند. الاختيار ده بيمشي على الحضور والتقارير وشاشة الموظف والمدير.', 'Friday and Saturday are the weekend, never absence. A day saved here as a holiday is never counted as absence; a day saved as a working day counts normally even if it falls on a weekend. The same rule drives attendance, reports and the employee/manager screens.')}</p>
      </div>
    </Card>

    <Card>
      <CardHead title={L('أيام السنة', 'Days of the year')} sub={L('مرتبة بالتاريخ', 'Sorted by date')} right={<span className="text-[11px] text-slate-400">{rows.length} {L('يوم', 'days')}</span>} />
      <Table head={[L('التاريخ', 'Date'), L('اليوم', 'Weekday'), L('الاسم', 'Name'), L('القرار', 'Decision'), '']} empty={rows.length === 0 ? L('مفيش أيام مسجلة', 'No days saved yet') : null}>
        {rows.map((r) => {
          const wd = new Date(r.day + 'T00:00:00').toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', timeZone: 'Africa/Cairo' })
          return <tr key={r.id} className="row-hover">
            <td className="td font-semibold tabular-nums">{fmtDate(r.day, lang)}</td>
            <td className="td text-slate-500">{wd}</td>
            <td className="td">{lang === 'ar' ? r.name_ar : r.name_en || r.name_ar}{r.estimated ? <span className="ms-2 text-[10px] text-amber-600">{L('تقديري', 'est.')}</span> : null}</td>
            <td className="td">{r.is_workday ? <Badge tone="blue">{L('يوم عمل عادي', 'Working day')}</Badge> : <Badge tone="violet">{L('عطلة رسمية', 'Official holiday')}</Badge>}</td>
            <td className="td text-end">{canEdit && <div className="flex justify-end gap-1">
              <button className="btn-ghost px-2 py-1" onClick={() => edit(r)} title={L('تعديل', 'Edit')}><Pencil size={13} /></button>
              <button className="btn-ghost px-2 py-1 text-red-600" onClick={() => remove(r)} title={L('شيل', 'Remove')}><Trash2 size={13} /></button>
            </div>}</td>
          </tr>
        })}
      </Table>
    </Card>

    <Modal open={open} onClose={() => setOpen(false)} title={L('يوم في التقويم', 'A day in the calendar')}>
      <div className="space-y-3">
        <Field label={L('التاريخ', 'Date')}><Input type="date" value={form.day} onChange={(e: any) => setForm({ ...form, day: e.target.value })} /></Field>
        <Field label={L('الاسم بالعربي', 'Name in Arabic')}><Input value={form.name_ar} onChange={(e: any) => setForm({ ...form, name_ar: e.target.value })} placeholder={L('مثال: عيد تحرير سيناء', 'e.g. Sinai Liberation Day')} /></Field>
        <Field label={L('الاسم بالإنجليزي', 'Name in English')}><Input value={form.name_en} onChange={(e: any) => setForm({ ...form, name_en: e.target.value })} /></Field>
        <Field label={L('القرار', 'Decision')}>
          <Select value={form.kind} onChange={(e: any) => setForm({ ...form, kind: e.target.value })} options={[
            { value: 'holiday', label: L('عطلة رسمية — مش غياب', 'Official holiday — never absence') },
            { value: 'workday', label: L('يوم عمل عادي — الغياب بيتحسب', 'Working day — absence counts') },
          ]} />
        </Field>
        <div className="flex justify-end gap-2">
          <button className="btn-outline text-xs" onClick={() => setOpen(false)}>{L('إلغاء', 'Cancel')}</button>
          <button className="btn-primary text-xs" disabled={busy} onClick={save}><CalendarOff size={14} />{busy ? L('بيتحفظ…', 'Saving…') : L('احفظ', 'Save')}</button>
        </div>
      </div>
    </Modal>
  </div>
}
