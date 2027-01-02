import React, { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useRealtime } from '../lib/realtime'
import { useI18n } from '../lib/i18n'
import ExportButtons from '../components/ExportButtons'
import { Card, CardHead, Spinner, Table, Badge, statusTone, Field, Input, useToast, fmtDate, Modal } from '../components/ui'
import { MapPin, Play, Square, Send, Check, X, Navigation, AlertTriangle } from 'lucide-react'
import { notify } from '../lib/notify'

type Pt = { lat: number; lon: number; accuracy?: number; at: number }
const haversine = (a: Pt, b: Pt) => {
  const R = 6371, dLat = ((b.lat - a.lat) * Math.PI) / 180, dLon = ((b.lon - a.lon) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180, la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
const sumDistance = (pts: Pt[]) => pts.reduce((acc, p, i) => (i === 0 ? 0 : acc + haversine(pts[i - 1], p)), 0)
// a stop = two consecutive fixes more than 3 minutes apart that moved less than 120 m
const cairoTime = (d: any, lang = 'ar') => {
  if (!d) return '—'
  try { return new Date(d).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }) } catch { return new Date(d).toLocaleTimeString() }
}
const cairoDateTime = (d: any, lang = 'ar') => {
  if (!d) return '—'
  try { return new Date(d).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) } catch { return new Date(d).toLocaleString() }
}
const countStops = (pts: Pt[]) => pts.reduce((acc, p, i) => {
  if (i === 0) return 0
  const gapMin = (p.at - pts[i - 1].at) / 60000
  return acc + (gapMin >= 3 && haversine(pts[i - 1], p) < 0.12 ? 1 : 0)
}, 0)

function RouteMap({ points, height = 240, lang = 'ar' }: { points: Pt[]; height?: number; lang?: string }) {
  const box = useRef<HTMLDivElement | null>(null)
  const map = useRef<any>(null)
  useEffect(() => {
    if (!box.current) return
    // one map per container: drop a stale instance (or one attached to a replaced node)
    if (map.current && map.current.getContainer() !== box.current) {
      try { map.current.remove() } catch { /* already detached */ }
      map.current = null
    }
    if (!map.current) {
      map.current = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true })
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map.current)
    }
    const m = map.current
    m.eachLayer((l: any) => { if (l instanceof L.Polyline || l instanceof L.CircleMarker) m.removeLayer(l) })
    if (!points.length) { m.setView([30.0444, 31.2357], 11); setTimeout(() => m.invalidateSize(), 80); return }
    const line = points.map((p) => [p.lat, p.lon] as [number, number])
    L.polyline(line, { color: '#2563EB', weight: 4 }).addTo(m)
    L.circleMarker(line[0], { radius: 7, color: '#16A34A', fillColor: '#16A34A', fillOpacity: 1 }).addTo(m)
    if (line.length > 1) L.circleMarker(line[line.length - 1], { radius: 7, color: '#DC2626', fillColor: '#DC2626', fillOpacity: 1 }).addTo(m)
    m.fitBounds(L.latLngBounds(line).pad(0.25))
    setTimeout(() => m.invalidateSize(), 80)
  }, [points])
  useEffect(() => () => { if (map.current) { map.current.remove(); map.current = null } }, [])
  if (!points.length) return <div style={{ height }} className="grid w-full place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-[11px] text-slate-500 dark:border-white/15 dark:bg-white/5">
    <div><MapPin size={18} className="mx-auto mb-1 opacity-60" />{lang === 'ar' ? 'مفيش مسار متسجل للمأمورية دي' : 'No route recorded for this mission'}</div>
  </div>
  return <div ref={box} style={{ height }} className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-white/10" />
}

const nativeApp = () => (typeof window !== 'undefined' ? (window as any).SkillUpNative : undefined)

export default function Missions() {
  const { tenant, profile, lang, can } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const L10 = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  const [rows, setRows] = useState<any[] | null>(null)
  const [empQ, setEmpQ] = useState('')
  const [emps, setEmps] = useState<any[]>([])
  const [myEmp, setMyEmp] = useState<string>('')
  const [f, setF] = useState<any>({ client_name: '', place_address: '', starts_planned: '', transport: 'self', driver_name: '', purpose: '', employee_id: '' })
  const [active, setActive] = useState<any>(null)
  const [tracking, setTracking] = useState(false)
  const [points, setPoints] = useState<Pt[]>([])
  const [gpsError, setGpsError] = useState('')
  const watchRef = useRef<number | null>(null)
  const lastSave = useRef<number>(0)
  const [reportFor, setReportFor] = useState<any>(null)
  const [rep, setRep] = useState<any>({ expenses: '', notes: '', files: [] as File[] })
  const [detail, setDetail] = useState<any>(null)
  const [detailPts, setDetailPts] = useState<Pt[]>([])
  const [rejectFor, setRejectFor] = useState<any>(null)
  const [rejectNote, setRejectNote] = useState('')
  const [busy, setBusy] = useState(false); const [formError, setFormError] = useState('')
  const [drivers, setDrivers] = useState<any[]>([])
  const [showForm, setShowForm] = useState(false)

  const canManage = can('employees.manage')
  const canApprove = canManage || can('leave.approve')

  const managed = useManagedEmployeeIds()

  const load = async () => {
    const [m, e] = await Promise.all([
      supabase.from('missions').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('employees').select('id,code,first_name,last_name').order('code'),
    ])
    setRows((m.data || []).filter((x: any) => inScope(managed, x.employee_id))); setEmps((e.data || []).filter((x: any) => inScope(managed, x.id)))
    const dr = await supabase.rpc('list_drivers')
    setDrivers(((dr.data || []) as any[]))
    const mine = (m.data || []).find((x: any) => x.employee_id === (profile?.employee_id || myEmp) && x.status === 'active')
    // keep a mission we just started in this session even when it belongs to another employee (HR case)
    setActive((prev: any) => {
      if (prev && (m.data || []).some((x: any) => x.id === prev.id && x.status === 'active')) return prev
      return mine || null
    })
  }
  useEffect(() => { load(); if (profile?.employee_id) setMyEmp(profile.employee_id) }, [profile, managed])
  useRealtime(['missions','mission_points'], load)

  const empName = (id: string) => { const e = emps.find((x) => x.id === id); return e ? `${e.first_name} ${e.last_name}`.trim() : '—' }
  const statusLabel = (s: string) => ({
    draft: L10('مسودة', 'Draft'), active: L10('شغالة', 'Running'), submitted: L10('مرسلة للموافقة', 'Submitted'),
    approved: L10('موافَق عليها', 'Approved'), rejected: L10('مرفوضة', 'Rejected'),
  } as any)[s] || s

  const myActiveElsewhere = (rows || []).find((m) => m.employee_id === myEmp && m.status === 'active')

  const createMission = async (startNow: boolean) => {
    const empId = f.employee_id || myEmp
    if (!empId) return toast(L10('الحساب مش مربوط بموظف', 'This account is not linked to an employee'), 'err')
    if (startNow && myActiveElsewhere) return toast(L10('عندك مأمورية شغالة بالفعل — أنهيها الأول', 'You already have a running mission — end it first'), 'err')
    const destination = f.client_name?.trim() || f.place_address?.trim() || `${L10('مأمورية', 'Mission')} ${new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB')}`
    setBusy(true)
    const { error } = await supabase.from('missions').insert({
      tenant_id: tenant.id, employee_id: empId, destination, purpose: f.purpose || null,
      client_name: f.client_name || null, place_address: f.place_address || null,
      starts_planned: f.starts_planned ? new Date(f.starts_planned).toISOString() : null,
      transport: f.transport || 'self', driver_name: f.transport === 'driver' ? (f.driver_name || null) : null,
      status: startNow ? 'active' : 'draft',
      started_at: startNow ? new Date().toISOString() : null, created_by: profile.id,
    })
    setBusy(false)
    if (error) { setFormError(error.message); return toast(error.message, 'err') }
    const { data: created } = await supabase.from('missions').select('*').eq('employee_id', empId).order('created_at', { ascending: false }).limit(1).maybeSingle()
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: startNow ? 'mission.started' : 'mission.drafted', entity: 'missions', entity_id: created?.id || null, detail: destination })
    setFormError(''); setShowForm(false); setF({ client_name: '', place_address: '', starts_planned: '', transport: 'self', driver_name: '', purpose: '', employee_id: '' })
    if (startNow && created) {
      setActive(created)
      const nat = nativeApp()
      if (nat && nat.startMission) {
        try {
          const { data: { session } } = await supabase.auth.getSession()
          nat.startMission(created.id, tenant.id, session?.access_token || '')
        } catch { beginTracking(created.id) }
      } else {
        beginTracking(created.id)
      }
    }
    load()
  }

  const beginTracking = (missionId: string) => {
    if (!('geolocation' in navigator)) { setGpsError(L10('المتصفح لا يدعم تحديد الموقع', 'This browser has no geolocation')); return }
    setTracking(true); setGpsError('')
    let prev: Pt | null = null
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const p: Pt = { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy, at: Date.now() }
        prev = p
        setPoints((old) => {
          if (old.length === 0) supabase.from('missions').update({ start_lat: p.lat, start_lon: p.lon }).eq('id', missionId).then(() => {})
          return [...old, p]
        })
        if (Date.now() - lastSave.current > 20000) {
          lastSave.current = Date.now()
          supabase.from('mission_points').insert({ mission_id: missionId, tenant_id: tenant.id, lat: p.lat, lon: p.lon, accuracy: p.accuracy }).then(() => {})
        }
      },
      (err) => { setGpsError(err.message || L10('مرفوض الوصول للموقع', 'Location permission denied')); setTracking(false) },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    )
  }
  const stopTracking = () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current)
    watchRef.current = null; setTracking(false)
  }
  useEffect(() => () => { if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current) }, [])

  const endMission = () => { try { nativeApp()?.stopMission?.() } catch {} ; stopTracking(); setReportFor(active); setRep({ expenses: '', notes: '', files: [] }) }

  const submitReport = async () => {
    if (!reportFor) return
    setBusy(true)
    const photos: string[] = []
    for (const file of rep.files) {
      const path = `${tenant.id}/${reportFor.id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`
      const { error } = await supabase.storage.from('mission-photos').upload(path, file, { contentType: file.type || 'image/jpeg' })
      if (!error) photos.push(path)
    }
    const distance = sumDistance(points)
    const { error } = await supabase.from('missions').update({
      ended_at: new Date().toISOString(), distance_km: Number(distance.toFixed(2)),
      notes: rep.notes, photos, status: 'submitted',
    }).eq('id', reportFor.id)
    setBusy(false)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'mission.submitted', entity: 'missions', entity_id: reportFor.id, detail: `${reportFor.destination} · ${distance.toFixed(1)} km` })
    const { data: reviewers } = await supabase.from('profiles').select('id,roles(key)')
    const targets = ((reviewers || []) as any[]).filter((r) => ['hr_director', 'department_manager', 'company_owner'].includes(r.roles?.key))
    for (const r of targets) {
      await notify({ tenantId: tenant.id, profileId: r.id, title: `Mission report ready: ${reportFor.destination}`, titleAr: `تقرير مأمورية جاهز: ${reportFor.destination}`, body: `${empName(reportFor.employee_id)} · ${distance.toFixed(1)} km`, kind: 'mission' })
    }
    setReportFor(null); setRep({ expenses: '', notes: '', files: [] }); setActive(null); setPoints([])
    toast(L10('اترفعت للمدير للموافقة', 'Sent to the manager for approval')); load()
  }

  const decide = async (m: any, status: 'approved' | 'rejected', note = '') => {
    const { error } = await supabase.from('missions').update({ status, manager_note: note, decided_by: profile.full_name, decided_at: new Date().toISOString() }).eq('id', m.id)
    if (error) return toast(error.message, 'err')
    await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'mission.' + status, entity: 'missions', entity_id: m.id, detail: m.destination })
    const target = await supabase.from('profiles').select('id').eq('employee_id', m.employee_id).maybeSingle()
    await notify({
      tenantId: tenant.id, profileId: target.data?.id || null,
      title: status === 'approved' ? `Mission approved: ${m.destination}` : `Mission rejected: ${m.destination}`,
      titleAr: status === 'approved' ? `مأموريتك اتحققت: ${m.destination}` : `مأموريتك اترفضت: ${m.destination}`,
      body: note || (status === 'approved' ? L10('تمت الموافقة', 'Approved') : L10('مرفوضة', 'Rejected')), kind: 'mission',
    })
    toast(t('common.saved')); setRejectFor(null); setRejectNote(''); setDetail(null); load()
  }

  useEffect(() => {
    if (!detail || detail.status !== 'active') return
    const id = setInterval(async () => {
      const { data } = await supabase.from('mission_points').select('lat,lon,accuracy,recorded_at').eq('mission_id', detail.id).order('recorded_at').limit(2000)
      setDetailPts(((data || []) as any[]).map((p) => ({ lat: p.lat, lon: p.lon, accuracy: p.accuracy, at: new Date(p.recorded_at).getTime() })))
    }, 15000)
    return () => clearInterval(id)
  }, [detail])

  const openDetail = async (m: any) => {
    setDetail(m); setDetailPts([])
    const { data } = await supabase.from('mission_points').select('lat,lon,accuracy,recorded_at').eq('mission_id', m.id).order('recorded_at').limit(2000)
    setDetailPts((data || []).map((p: any) => ({ lat: p.lat, lon: p.lon, accuracy: p.accuracy, at: new Date(p.recorded_at).getTime() })))
  }

  const durationMin = (m: any) => {
    if (!m?.started_at) return 0
    const end = m.ended_at ? new Date(m.ended_at).getTime() : Date.now()
    return Math.max(0, Math.round((end - new Date(m.started_at).getTime()) / 60000))
  }

  if (rows === null) return <Spinner />
  const mine = rows.filter((m) => m.employee_id === myEmp)
  const pending = rows.filter((m) => m.status === 'submitted')
  const visible = canManage ? rows : mine

  return <div className="space-y-4 pb-24">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{canManage ? L10('المأموريات', 'Field missions') : L10('مأمورياتي', 'My missions')}</h1>
        <p className="text-xs text-slate-500">{canManage ? L10('مأموريات الموظفين: المسار، المدة، والتقرير والموافقة', 'Employee missions: route, duration, report and approval') : L10('ابدأ مأمورية، سجّل مسارك، واكتب تقريرك وابعته للمدير', 'Start a mission, record your route, write your report and send it to your manager')}</p></div>
      <ExportButtons lang={lang} args={() => ({
        filename: `missions-${new Date().toISOString().slice(0, 10)}`,
        title: L10('المأموريات', 'Field missions'), tenant, lang,
        head: [L10('الموظف', 'Employee'), L10('الجهة', 'Client'), L10('المكان', 'Place'), L10('السبب', 'Purpose'), L10('البداية', 'Start'), L10('النهاية', 'End'), L10('المسافة', 'Distance'), L10('السائق', 'Driver'), L10('الحالة', 'Status')],
        rows: visible.map((m: any) => [empName(m.employee_id), m.destination || m.client_name || '', m.place_address || '', m.purpose || '', cairoDateTime(m.started_at, lang), cairoDateTime(m.ended_at, lang), Number(m.distance_km || 0).toFixed(2), m.driver_name || '', statusLabel(m.status)]),
      })} />
    </div>

    {!canManage && !active && !showForm && <Card className="border-brand-200/70 bg-gradient-to-l from-brand-50/70 to-white dark:from-white/5 dark:to-transparent">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white"><Navigation size={20} /></div>
          <div><p className="text-sm font-extrabold">{L10('ابدأ مأمورية جديدة', 'Start a new mission')}</p>
            <p className="text-[11px] text-slate-500">{L10('اكتب المكان والسبب، وسجّل مسارك لحد ما ترجع', 'Add the place and purpose, and record your route until you are back')}</p></div>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary text-xs"><Navigation size={14} />{L10('ابدأ مأمورية', 'Start mission')}</button>
      </div>
    </Card>}

    {!canManage && !active && showForm && <Card>
      <CardHead title={L10('مأمورية جديدة', 'New mission')} right={<button onClick={() => setShowForm(false)} className="btn-ghost text-xs text-slate-500">{L10('إلغاء', 'Cancel')}</button>} sub={L10('املأ الجهة والمكان والسبب، وبعدها اضغط ابدأ', 'Fill in the client, place and purpose, then press start')} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={L10('اسم الجهة / العميل', 'Client / site')}><Input value={f.client_name} onChange={(e: any) => setF({ ...f, client_name: e.target.value })} placeholder={L10('مثال: شركة النور', 'e.g. Al Nour Co.')} /></Field>
        <Field label={L10('المكان (العنوان)', 'Place (address)')}><Input value={f.place_address} onChange={(e: any) => setF({ ...f, place_address: e.target.value })} placeholder={L10('مدينة نصر، عباس العقاد', 'Nasr City, Abbas El Akkad')} /></Field>
        <Field label={L10('تاريخ ووقت البداية', 'Start date & time')}><Input type="datetime-local" value={f.starts_planned} onChange={(e: any) => setF({ ...f, starts_planned: e.target.value })} /></Field>
        <Field label={L10('الذهاب', 'Transport')}><select className="input" value={f.transport} onChange={(e: any) => setF({ ...f, transport: e.target.value })}><option value="self">{L10('بالذاتي (عربيتي)', 'Own car')}</option><option value="driver">{L10('مع سائق', 'With a driver')}</option></select></Field>
        {f.transport === 'driver' && <Field label={L10('اسم السائق (من قسم السائقين)', 'Driver (from the drivers department)')}>
          <select className="input" value={f.driver_name} onChange={(e: any) => setF({ ...f, driver_name: e.target.value })}>
            <option value="">{L10('اختر السائق', 'Pick a driver')}</option>
            {drivers.map((d: any) => <option key={d.id} value={d.full_name}>{d.full_name}</option>)}
          </select>
          {drivers.length === 0 && <p className="mt-1 text-[11px] text-amber-600">{L10('مفيش موظفين في قسم السائقين — كلّم الـHR', 'No employees in the drivers department — ask HR')}</p>}
        </Field>}
        <Field label={L10('سبب المأمورية', 'Purpose')}><Input value={f.purpose} onChange={(e: any) => setF({ ...f, purpose: e.target.value })} placeholder={L10('زيارة عميل', 'Client visit')} /></Field>
        <div className="flex items-end gap-2">
          <button onClick={() => createMission(true)} disabled={busy} className="btn-primary flex-1 text-xs"><Navigation size={14} />{L10('ابدأ مأمورية', 'Start mission')}</button>
          <button onClick={() => createMission(false)} disabled={busy} className="btn-outline text-xs">{L10('حفظ كمسودة', 'Save draft')}</button>
        </div>
      </div>
      {formError && <p className="px-4 pb-3 text-[11px] font-semibold text-rose-600">{formError}</p>}
      {gpsError && <p className="px-4 pb-3 text-[11px] text-rose-600">{gpsError}</p>}
    </Card>}

    {canManage && <Card><CardHead title={L10('مأمورية جديدة لموظف', 'New mission for an employee')} right={<button onClick={() => createMission(true)} className="btn-primary text-xs"><MapPin size={14} />{L10('ابدأ مأمورية', 'Start mission')}</button>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={L10('الموظف', 'Employee')}>
          <input className="input mb-2" placeholder={L10('دوّر بالاسم أو الكود…', 'Search by name or code…')} value={empQ} onChange={(e: any) => setEmpQ(e.target.value)} />
          <select className="input" value={f.employee_id} onChange={(e: any) => setF({ ...f, employee_id: e.target.value })}>
            <option value="">{L10('أنا', 'Me')}</option>
            {emps.filter((e) => { const q = empQ.trim().toLowerCase(); if (!q) return true; return `${e.first_name} ${e.last_name} ${e.first_name_ar || ''} ${e.last_name_ar || ''} ${e.code || ''}`.toLowerCase().includes(q) }).map((e) => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}{e.code ? ` · ${e.code}` : ''}</option>)}
          </select>
        </Field>
        <Field label={L10('اسم الجهة / العميل', 'Client / site')}><Input value={f.client_name} onChange={(e: any) => setF({ ...f, client_name: e.target.value })} /></Field>
        <Field label={L10('المكان (العنوان)', 'Place (address)')}><Input value={f.place_address} onChange={(e: any) => setF({ ...f, place_address: e.target.value })} /></Field>
        <Field label={L10('سبب المأمورية', 'Purpose')}><Input value={f.purpose} onChange={(e: any) => setF({ ...f, purpose: e.target.value })} /></Field>
        <Field label={L10('تاريخ ووقت البداية', 'Start date & time')}><Input type="datetime-local" value={f.starts_planned} onChange={(e: any) => setF({ ...f, starts_planned: e.target.value })} /></Field>
        <Field label={L10('الذهاب', 'Transport')}><select className="input" value={f.transport} onChange={(e: any) => setF({ ...f, transport: e.target.value })}><option value="self">{L10('بالذاتي', 'Own car')}</option><option value="driver">{L10('مع سائق', 'With a driver')}</option></select></Field>
        {f.transport === 'driver' && <Field label={L10('اسم السائق', 'Driver name')}><Input value={f.driver_name} onChange={(e: any) => setF({ ...f, driver_name: e.target.value })} /></Field>}
      </div></Card>}

    {active && <Card><CardHead title={L10('مأمورية شغالة', 'Mission in progress')} sub={`${active.destination} · ${active.purpose || ''}`} right={<Badge tone={tracking ? 'green' : 'amber'}>{tracking ? L10('بيتسجل', 'Recording') : L10('واقف', 'Paused')}</Badge>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('المسافة', 'Distance')}</p><p className="text-lg font-extrabold">{sumDistance(points).toFixed(2)} km</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('المدة', 'Duration')}</p><p className="text-lg font-extrabold">{durationMin(active)} {L10('دقيقة', 'min')}</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('نقاط المسار', 'Route points')}</p><p className="text-lg font-extrabold">{points.length}</p></div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('آخر إشارة', 'Last fix')}</p><p className="text-xs font-bold">{points.length ? new Date(points[points.length - 1].at).toLocaleTimeString() : '—'}</p></div>
      </div>
      {gpsError && <p className="px-4 pb-2 text-[11px] text-rose-600">{gpsError}</p>}
      <div className="px-4 pb-4"><RouteMap points={points} height={200} lang={lang} /></div>
      <div className="flex flex-wrap gap-2 px-4 pb-4">
        {!tracking && <button onClick={() => beginTracking(active.id)} className="btn-outline text-xs"><Play size={14} />{L10('ابدأ التسجيل', 'Start recording')}</button>}
        {tracking && <button onClick={stopTracking} className="btn-outline text-xs"><Square size={14} />{L10('إيقاف مؤقت', 'Pause')}</button>}
        <button onClick={endMission} className="btn-primary text-xs"><Send size={14} />{L10('أنهي المأمورية', 'End mission')}</button>
      </div></Card>}

    {canApprove && pending.length > 0 && <Card><CardHead title={L10('مستنية موافقتك', 'Waiting for your approval')} sub={`${pending.length}`} />
      <Table head={[L10('الموظف', 'Employee'), L10('الوجهة', 'Destination'), L10('المسافة', 'Distance'), L10('المدة', 'Duration'), '']}>
        {pending.map((m) => <tr key={m.id} className="row-hover"><td className="td">{empName(m.employee_id)}</td><td className="td">{m.destination}</td><td className="td">{Number(m.distance_km || 0).toFixed(1)} km</td><td className="td">{durationMin(m)} {L10('د', 'min')}</td>
          <td className="td text-end"><button onClick={() => openDetail(m)} className="btn-outline px-2 py-1 text-[11px]">{L10('التفاصيل', 'Details')}</button></td></tr>)}
      </Table></Card>}

    <Card><CardHead title={canManage ? L10('كل المأموريات', 'All missions') : L10('مأمورياتي', 'My missions')} />
      <Table head={[L10('الموظف', 'Employee'), L10('الوجهة', 'Destination'), L10('البداية', 'Started'), L10('المسافة', 'Distance'), L10('الحالة', 'Status'), '']}>
        {visible.map((m) => <tr key={m.id} className="row-hover"><td className="td">{empName(m.employee_id)}</td><td className="td">{m.destination}<p className="text-[11px] text-slate-400">{m.purpose}</p></td><td className="td">{fmtDate(m.started_at || m.created_at, lang)}</td><td className="td">{Number(m.distance_km || 0).toFixed(1)} km</td><td className="td"><Badge tone={statusTone(m.status) || 'slate'}>{statusLabel(m.status)}</Badge></td>
          <td className="td text-end">{m.status === 'draft' && m.employee_id === myEmp && <button onClick={async () => { await supabase.from('missions').update({ status: 'active', started_at: new Date().toISOString() }).eq('id', m.id); setActive({ ...m, status: 'active' }); beginTracking(m.id); load() }} className="btn-ghost px-2 py-1 text-[11px] text-brand-600">{L10('ابدأ', 'Start')}</button>}
            <button onClick={() => openDetail(m)} className="btn-ghost px-2 py-1 text-[11px]">{L10('تفاصيل', 'View')}</button></td></tr>)}
        {visible.length === 0 && <tr><td className="td text-slate-400" colSpan={6}>{t('common.empty')}</td></tr>}
      </Table></Card>

    {tracking && <div className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-200 bg-brand-600 px-4 py-2 text-white shadow-lift">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />{L10('تسجيل المسار شغال', 'Route recording is on')}<span className="hidden sm:inline">· {sumDistance(points).toFixed(2)} km · {points.length} {L10('نقطة', 'points')}</span></div>
        <div className="flex gap-2"><button onClick={stopTracking} className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold">{L10('إيقاف مؤقت', 'Pause')}</button><button onClick={endMission} className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-brand-700">{L10('أنهي', 'End')}</button></div>
      </div></div>}

    <Modal open={!!reportFor} onClose={() => setReportFor(null)} title={L10('تقرير المأمورية', 'Mission report')}>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('المسافة', 'Distance')}</p><p className="font-extrabold">{sumDistance(points).toFixed(2)} km</p></div>
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('المدة', 'Duration')}</p><p className="font-extrabold">{durationMin(reportFor)} {L10('د', 'min')}</p></div>
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-white/5"><p className="text-[10px] text-slate-500">{L10('نقاط التوقف', 'Stops')}</p><p className="font-extrabold">{countStops(points)}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-600 dark:bg-white/5 dark:text-slate-300">
          <span>{L10('الجهة', 'Client')}: <b>{reportFor?.client_name || reportFor?.destination || '—'}</b></span>
          <span>{L10('المكان', 'Place')}: <b>{reportFor?.place_address || '—'}</b></span>
          <span>{L10('البداية', 'Start')}: <b>{cairoTime(reportFor?.started_at, lang)}</b></span>
          <span>{L10('النهاية', 'End')}: <b>{cairoTime(new Date().toISOString(), lang)}</b></span>
          <span className="col-span-2">{L10('الذهاب', 'Transport')}: <b>{reportFor?.transport === 'driver' ? L10('مع سائق', 'Driver') + (reportFor?.driver_name ? ` (${reportFor.driver_name})` : '') : L10('بالذاتي', 'Own car')}</b></span>
        </div>
        <Field label={L10('فيدباك المأمورية', 'Mission feedback')} hint={L10('اكتب اللي حصل في المأمورية — التقرير بيروح لمديرك والـHR', 'What happened on the mission — the report goes to your manager and HR')}>
          <textarea className="input min-h-28" value={rep.notes} onChange={(e: any) => setRep({ ...rep, notes: e.target.value })} placeholder={L10('مثال: قابلت العميل، اتفقنا على عرض السعر الأسبوع الجاي', 'e.g. Met the client, agreed on a quote next week')} />
        </Field>
        <div>
          <p className="label">{L10('مسار المأمورية', 'Mission route')}</p>
          <RouteMap points={points} height={180} lang={lang} />
        </div>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setReportFor(null)}>{t('common.cancel')}</button><button className="btn-primary text-xs" disabled={busy} onClick={submitReport}>{busy ? t('common.loading') : <><Send size={14} />{L10('إرسال للموافقة', 'Send for approval')}</>}</button></div>
      </div>
    </Modal>

    <Modal open={!!detail} onClose={() => setDetail(null)} title={L10('تفاصيل المأمورية', 'Mission details')}>
      {detail && <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div><p className="text-[10px] text-slate-500">{L10('الموظف', 'Employee')}</p><p className="font-bold">{empName(detail.employee_id)}</p></div>
          <div><p className="text-[10px] text-slate-500">{L10('المسافة', 'Distance')}</p><p className="font-bold">{Number(detail.distance_km || 0).toFixed(2)} km</p></div>
          <div><p className="text-[10px] text-slate-500">{L10('المدة', 'Duration')}</p><p className="font-bold">{durationMin(detail)} {L10('د', 'min')}</p></div>
          <div><p className="text-[10px] text-slate-500">{L10('الحالة', 'Status')}</p><p className="font-bold">{statusLabel(detail.status)}</p></div>
        </div>
        <RouteMap points={detailPts} height={220} lang={lang} />
        <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-500 sm:grid-cols-3">
          <span>{L10('الجهة', 'Client')}: {detail.client_name || '—'}</span>
          <span>{L10('المكان', 'Place')}: {detail.place_address || '—'}</span>
          <span>{L10('الذهاب', 'Transport')}: {detail.transport === 'driver' ? L10('مع سائق', 'Driver') + (detail.driver_name ? ` (${detail.driver_name})` : '') : L10('بالذاتي', 'Own car')}</span>
          <span>{L10('البداية', 'Start')}: {cairoDateTime(detail.started_at, lang)}</span>
          <span>{L10('النهاية', 'End')}: {cairoDateTime(detail.ended_at, lang)}</span>
        </div>
        <p className="text-[11px] text-slate-500">{detail.notes || L10('مفيش ملاحظات', 'No notes')} · {L10('نقاط المسار', 'Points')}: {detailPts.length}</p>
        {detail.manager_note && <p className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600">{L10('سبب الرفض', 'Rejection reason')}: {detail.manager_note}</p>}
        {detail.status === 'submitted' && canApprove && <div className="flex justify-end gap-2">
          <button onClick={() => setRejectFor(detail)} className="btn-outline text-xs text-rose-600"><X size={14} />{L10('رفض', 'Reject')}</button>
          <button onClick={() => decide(detail, 'approved')} className="btn-primary text-xs"><Check size={14} />{L10('موافقة', 'Approve')}</button>
        </div>}
      </div>}
    </Modal>

    <Modal open={!!rejectFor} onClose={() => setRejectFor(null)} title={L10('سبب الرفض', 'Rejection reason')}>
      <div className="space-y-3">
        <Field label={L10('السبب', 'Reason')}><Input value={rejectNote} onChange={(e: any) => setRejectNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><button className="btn-outline text-xs" onClick={() => setRejectFor(null)}>{t('common.cancel')}</button><button className="btn-primary text-xs" onClick={() => decide(rejectFor, 'rejected', rejectNote)}>{L10('تأكيد الرفض', 'Confirm rejection')}</button></div>
      </div>
    </Modal>
  </div>
}
