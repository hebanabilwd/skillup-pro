import React, { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Spinner, Table, Badge, statusTone, Field, Input, useToast, fmtDate, Modal } from '../components/ui'
import { MapPin, Play, Square, Send, Check, X, Camera, Navigation, AlertTriangle } from 'lucide-react'
import { notify } from '../lib/notify'

type Pt = { lat: number; lon: number; accuracy?: number; at: number }
const haversine = (a: Pt, b: Pt) => {
  const R = 6371, dLat = ((b.lat - a.lat) * Math.PI) / 180, dLon = ((b.lon - a.lon) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180, la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export default function Missions() {
  const { tenant, profile, lang, can } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  const [rows, setRows] = useState<any[] | null>(null)
  const [emps, setEmps] = useState<any[]>([])
  const [myEmp, setMyEmp] = useState<string>('')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState<any>({ destination: '', purpose: '', employee_id: '' })
  const [active, setActive] = useState<any>(null)
  const [tracking, setTracking] = useState(false)
  const [points, setPoints] = useState<Pt[]>([])
  const [distance, setDistance] = useState(0)
  const [gpsError, setGpsError] = useState('')
  const watchRef = useRef<number | null>(null)
  const lastSave = useRef<number>(0)
  const [reportFor, setReportFor] = useState<any>(null)
  const [rep, setRep] = useState<any>({ expenses: '', notes: '', files: [] as File[] })
  const [busy, setBusy] = useState(false); const [formError, setFormError] = useState('')

  const load = async () => {
    const [m, e] = await Promise.all([
      supabase.from('missions').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('employees').select('id,code,first_name,last_name').order('code'),
    ])
    setRows(m.data || []); setEmps(e.data || [])
  }
  useEffect(() => {
    load()
    if (profile?.employee_id) setMyEmp(profile.employee_id)
  }, [profile])

  const empName = (id: string) => { const e = emps.find((x) => x.id === id); return e ? `${e.first_name} ${e.last_name}`.trim() : '—' }

  const start = async () => {
    const empId = f.employee_id || myEmp
    if (!empId) return toast(L('الموظف مش مربوط بحساب — اختار الموظف', 'This account is not linked to an employee — pick one'), 'err')
    if (!f.destination) return toast(L('اكتب الوجهة', 'Enter the destination'), 'err')
    const { error } = await supabase.from('missions').insert({ tenant_id: tenant.id, employee_id: empId, destination: f.destination, purpose: f.purpose, status: 'active', created_by: profile.id })
    if (error) { setFormError(error.message); return toast(error.message, 'err') }
    const { data: created } = await supabase.from('missions').select('*').eq('employee_id', empId).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle()
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'mission.started', entity: 'missions', entity_id: created?.id || null, detail: f.destination })
    setOpen(false); setFormError(''); setActive(created || null); setF({ destination: '', purpose: '', employee_id: '' })
    if (created) beginTracking(created.id)
    load()
  }

  const beginTracking = (missionId: string) => {
    if (!('geolocation' in navigator)) { setGpsError(L('المتصفح لا يدعم تحديد الموقع', 'This browser has no geolocation')); return }
    setTracking(true); setGpsError('')
    let prev: Pt | null = null
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const p: Pt = { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy, at: Date.now() }
        setPoints((old) => {
          if (prev) { const d = haversine(prev!, p); if (d > 0.01) setDistance((x) => x + d) }
          prev = p
          return [...old, p]
        })
        if (Date.now() - lastSave.current > 20000) {
          lastSave.current = Date.now()
          supabase.from('mission_points').insert({ mission_id: missionId, tenant_id: tenant.id, lat: p.lat, lon: p.lon, accuracy: p.accuracy }).then(() => {})
        }
      },
      (err) => { setGpsError(err.message || L('مرفوض الوصول للموقع', 'Location permission denied')); setTracking(false) },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    )
  }

  const stopTracking = () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current)
    watchRef.current = null; setTracking(false)
  }
  useEffect(() => () => { if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current) }, [])

  const submitReport = async () => {
    if (!reportFor) return
    setBusy(true)
    const photos: string[] = []
    for (const file of rep.files) {
      const path = `${tenant.id}/${reportFor.id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`
      const { error } = await supabase.storage.from('mission-photos').upload(path, file, { contentType: file.type || 'image/jpeg' })
      if (!error) photos.push(path)
    }
    const { error } = await supabase.from('missions').update({
      ended_at: new Date().toISOString(), distance_km: Number(distance.toFixed(2)), expenses: Number(rep.expenses || 0),
      notes: rep.notes, photos, status: 'submitted',
    }).eq('id', reportFor.id)
    setBusy(false)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'mission.submitted', entity: 'missions', entity_id: reportFor.id, detail: `${reportFor.destination} · ${distance.toFixed(1)} km · ${rep.expenses || 0}` })
    await notify({ tenantId: tenant.id, title: `Mission report ready: ${reportFor.destination}`, titleAr: `تقرير مأمورية جاهز: ${reportFor.destination}`, body: `${empName(reportFor.employee_id)} · ${distance.toFixed(1)} km`, kind: 'mission' })
    setReportFor(null); setRep({ expenses: '', notes: '', files: [] }); setActive(null); setPoints([]); setDistance(0)
    toast(L('اترفع للمدير للموافقة', 'Sent to the manager for approval')); load()
  }

  const decide = async (m: any, status: 'approved' | 'rejected', note = '') => {
    const { error } = await supabase.from('missions').update({ status, manager_note: note, decided_by: profile.full_name, decided_at: new Date().toISOString() }).eq('id', m.id)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'mission.' + status, entity: 'missions', entity_id: m.id, detail: m.destination })
    toast(t('common.saved')); load()
  }

  if (rows === null) return <Spinner />
  const mine = rows.filter((m) => m.employee_id === myEmp)
  const pending = rows.filter((m) => m.status === 'submitted')
  const canManage = can('employees.manage')

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{L('المأموريات', 'Field missions')}</h1>
        <p className="text-xs text-slate-500">{L('مأمورية بوجهة ومسار وتقرير ومصاريف، وبتتقدم للمدير للموافقة', 'A mission with a route, a report and expenses, submitted to the manager for approval')}</p></div>
      <button onClick={() => setOpen(true)} className="btn-primary text-xs"><MapPin size={14} />{L('مأمورية جديدة', 'New mission')}</button>
    </div>

    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      <span>{L('تسجيل الموقع بيشتغل بس طول ما الصفحة مفتوحة وقدام المستخدم. التتبع في الخلفية (والتطبيق مقفول) محتاج تطبيق الموبايل، مش المتصفح.', 'Location tracking runs only while this page is open and in the foreground. Background tracking (app closed) needs the mobile app, not the browser.')}</span>
    </div>

    {active && <Card><CardHead title={L('مأمورية شغالة', 'Mission in progress')} sub={`${active.destination} · ${active.purpose || ''}`} right={<Badge tone={tracking ? 'green' : 'amber'}>{tracking ? L('بيتسجل', 'Recording') : L('واقف', 'Paused')}</Badge>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L('المسافة', 'Distance')}</p><p className="text-lg font-extrabold">{distance.toFixed(2)} km</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L('نقاط المسار', 'Route points')}</p><p className="text-lg font-extrabold">{points.length}</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L('آخر إشارة', 'Last fix')}</p><p className="text-xs font-bold">{points.length ? new Date(points[points.length - 1].at).toLocaleTimeString() : '—'}</p></div>
      </div>
      {gpsError && <p className="px-4 pb-2 text-[11px] text-rose-600">{gpsError}</p>}
      <div className="flex flex-wrap gap-2 px-4 pb-4">
        {!tracking && <button onClick={() => beginTracking(active.id)} className="btn-primary text-xs"><Play size={14} />{L('ابدأ التسجيل', 'Start recording')}</button>}
        {tracking && <button onClick={stopTracking} className="btn-outline text-xs"><Square size={14} />{L('إيقاف مؤقت', 'Pause')}</button>}
        <button onClick={() => { stopTracking(); setReportFor(active) }} className="btn-outline text-xs"><Send size={14} />{L('إنهاء وكتابة التقرير', 'Finish & write the report')}</button>
      </div></Card>}

    {canManage && pending.length > 0 && <Card><CardHead title={L('مستنية موافقتك', 'Waiting for your approval')} />
      <Table head={[L('الموظف', 'Employee'), L('الوجهة', 'Destination'), L('المسافة', 'Distance'), L('المصاريف', 'Expenses'), L('ملاحظات', 'Notes'), '']}>
        {pending.map((m) => <tr key={m.id} className="row-hover"><td className="td">{empName(m.employee_id)}</td><td className="td">{m.destination}</td><td className="td">{Number(m.distance_km).toFixed(1)} km</td><td className="td">{m.expenses || 0}</td><td className="td text-[11px] text-slate-500">{m.notes || '—'}</td>
          <td className="td text-end"><div className="flex justify-end gap-1"><button onClick={() => decide(m, 'approved')} className="btn-ghost px-2 py-1 text-emerald-600"><Check size={14} /></button><button onClick={() => decide(m, 'rejected')} className="btn-ghost px-2 py-1 text-rose-600"><X size={14} /></button></div></td></tr>)}
      </Table></Card>}

    <Card><CardHead title={L('كل المأموريات', 'All missions')} />
      <Table head={[L('الموظف', 'Employee'), L('الوجهة', 'Destination'), L('البداية', 'Started'), L('المسافة', 'Distance'), L('المصاريف', 'Expenses'), L('الحالة', 'Status')]}>
        {(canManage ? rows : mine).map((m) => <tr key={m.id} className="row-hover"><td className="td">{empName(m.employee_id)}</td><td className="td">{m.destination}<p className="text-[11px] text-slate-400">{m.purpose}</p></td><td className="td">{fmtDate(m.started_at, lang)}</td><td className="td">{Number(m.distance_km || 0).toFixed(1)} km</td><td className="td">{m.expenses || 0}</td><td className="td"><Badge tone={statusTone(m.status) || 'slate'}>{m.status}</Badge></td></tr>)}
        {(canManage ? rows : mine).length === 0 && <tr><td className="td text-slate-400" colSpan={6}>{t('common.empty')}</td></tr>}
      </Table></Card>

    <Modal open={open} onClose={() => setOpen(false)} title={L('مأمورية جديدة', 'New mission')}>
      <div className="space-y-3">
        <Field label={L('الوجهة', 'Destination')}><Input value={f.destination} onChange={(e: any) => setF({ ...f, destination: e.target.value })} placeholder={L('مثال: عميل مدينة نصر', 'e.g. Nasr City client')} /></Field>
        <Field label={L('سبب المأمورية', 'Purpose')}><Input value={f.purpose} onChange={(e: any) => setF({ ...f, purpose: e.target.value })} /></Field>
        {canManage && <Field label={L('الموظف', 'Employee')}><select className="input" value={f.employee_id} onChange={(e: any) => setF({ ...f, employee_id: e.target.value })}><option value="">{L('أنا', 'Me')}</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}</select></Field>}
        {formError && <p className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600">{formError}</p>}
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button type="button" className="btn-primary text-xs" onClick={start}><Navigation size={14} />{L('ابدأ المأمورية', 'Start mission')}</button></div>
      </div>
    </Modal>

    <Modal open={!!reportFor} onClose={() => setReportFor(null)} title={L('تقرير المأمورية', 'Mission report')}>
      <div className="space-y-3">
        <p className="text-[11px] text-slate-500">{reportFor?.destination} · {distance.toFixed(2)} km</p>
        <Field label={L('المصاريف', 'Expenses')}><Input type="number" value={rep.expenses} onChange={(e: any) => setRep({ ...rep, expenses: e.target.value })} /></Field>
        <Field label={L('ملاحظات التقرير', 'Report notes')}><textarea className="input min-h-24" value={rep.notes} onChange={(e: any) => setRep({ ...rep, notes: e.target.value })} /></Field>
        <Field label={L('صور (اختياري)', 'Photos (optional)')}><input type="file" accept="image/*" multiple className="input py-1.5 text-xs" onChange={(e: any) => setRep({ ...rep, files: Array.from(e.target.files || []) })} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setReportFor(null)}>{t('common.cancel')}</button><button className="btn-primary text-xs" disabled={busy} onClick={submitReport}>{busy ? t('common.loading') : <><Camera size={14} />{L('إرسال للمدير', 'Send to manager')}</>}</button></div>
      </div>
    </Modal>
  </div>
}
