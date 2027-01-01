import React, { createContext, useContext, useState, useCallback } from 'react'
export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Card({ className, children }: any) { return <div className={cn('card', className)}>{children}</div> }
export function CardHead({ title, sub, right }: any) {
  return <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
    <div><h3 className="text-[15px] font-bold text-slate-800 dark:text-white">{title}</h3>{sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}</div>{right}
  </div>
}
export function Stat({ label, value, sub, icon, tone = 'brand' }: any) {
  const tones: any = { brand: 'from-brand-600/10 to-violet-500/10 text-brand-600', green: 'from-emerald-500/10 to-teal-500/10 text-emerald-600', amber: 'from-amber-500/10 to-orange-500/10 text-amber-600', rose: 'from-rose-500/10 to-pink-500/10 text-rose-600', cyan: 'from-cyan-500/10 to-sky-500/10 text-cyan-600' }
  return <Card className="p-4">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">{value}</p>
        {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
      </div>
      {icon && <div className={cn('h-10 w-10 rounded-xl bg-gradient-to-br grid place-items-center', tones[tone])}>{icon}</div>}
    </div>
  </Card>
}
const badgeTones: any = {
  green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', red: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', blue: 'bg-brand-500/10 text-brand-600 ring-1 ring-brand-500/25',
  slate: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200', violet: 'bg-violet-500/12 text-violet-700 ring-1 ring-violet-500/30',
  cyan: 'bg-cyan-400/15 text-cyan-700 ring-1 ring-cyan-400/40',
  navy: 'bg-navy-800/10 text-navy-800 ring-1 ring-navy-800/25',
}
export function Badge({ tone = 'slate', children }: any) { return <span className={cn('chip', badgeTones[tone])}>{children}</span> }
export const statusTone = (s: string) => ({ active: 'green', approved: 'green', present: 'green', done: 'green', completed: 'green', hired: 'green', paid: 'green', pending: 'amber', todo: 'slate', draft: 'slate', trial: 'cyan', in_progress: 'blue', review: 'violet', late: 'amber', remote: 'cyan', on_leave: 'violet', probation: 'amber', open: 'green', suspended: 'red', rejected: 'red', absent: 'red', blocked: 'red', expired: 'red', urgent: 'red', high: 'amber', medium: 'blue', low: 'slate' } as any)

export const statusLabel = (s: string, lang: string) => {
  const ar: any = { open: 'مفتوحة', on_hold: 'معلّقة', closed: 'مغلقة', active: 'نشط', probation: 'تحت التجربة', on_leave: 'في إجازة', suspended: 'موقوف', terminated: 'منتهي الخدمة', archived: 'مؤرشف', completed: 'مكتمل', planned: 'مخطَّط', in_progress: 'قيد التنفيذ', cancelled: 'ملغي', pending: 'قيد الانتظار', approved: 'مقبول', rejected: 'مرفوض', draft: 'مسودة', paid: 'مدفوع', hired: 'تم التعيين' }
  const en: any = { open: 'Open', on_hold: 'On hold', closed: 'Closed', active: 'Active', probation: 'Probation', on_leave: 'On leave', suspended: 'Suspended', terminated: 'Terminated', archived: 'Archived', completed: 'Completed', planned: 'Planned', in_progress: 'In progress', cancelled: 'Cancelled', pending: 'Pending', approved: 'Approved', rejected: 'Rejected', draft: 'Draft', paid: 'Paid', hired: 'Hired' }
  return (lang === 'ar' ? ar[s] : en[s]) || s
}

export function Modal({ open, onClose, title, children, wide }: any) {
  if (!open) return null
  return <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-900/50 p-3 backdrop-blur-sm sm:p-4" onClick={onClose}>
    <div className={cn('card my-6 max-h-[92dvh] w-full overflow-y-auto p-4 shadow-lift sm:my-8 sm:p-5', wide ? 'max-w-4xl' : 'max-w-lg')} onClick={(e) => e.stopPropagation()}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-bold">{title}</h3>
        <button className="btn-ghost px-2 py-1" onClick={onClose}>✕</button>
      </div>
      {children}
    </div>
  </div>
}
export function Field({ label, children, hint }: any) { return <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}</label> }
export function Input(props: any) { return <input {...props} className={cn('input', props.className)} /> }
export function Select({ options, ...props }: any) {
  return <select {...props} className={cn('input', props.className)}>{options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
}
export function Table({ head, children, empty, colSpan }: any) {
  return <div className="-mx-1 overflow-x-auto scrollbar"><table className="w-full min-w-[560px] border-collapse">
    <thead className="bg-slate-50/80 dark:bg-white/5 border-y border-slate-200/70 dark:border-white/10"><tr>{head.map((h: any, i: number) => <th key={i} className="th">{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-slate-100 dark:divide-white/5">{children}</tbody>
  </table>{empty && <div className="p-10 text-center text-sm text-slate-400">{empty}</div>}</div>
}
export function Empty({ text, action }: any) { return <div className="p-10 text-center"><p className="text-sm text-slate-400">{text}</p>{action}</div> }
export function Spinner() { return <div className="grid place-items-center p-10"><div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div> }
export function Tabs({ tabs, value, onChange }: any) {
  return <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 dark:bg-white/5 p-1">
    {tabs.map((t: any) => <button key={t.key} onClick={() => onChange(t.key)} className={cn('rounded-lg px-3 py-1.5 text-xs font-semibold transition', value === t.key ? 'bg-white dark:bg-navy-700 text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>{t.label}</button>)}
  </div>
}
export function Progress({ value, tone = 'brand' }: any) {
  const tones: any = { brand: 'bg-gradient-to-r from-brand-600 to-violet-500', green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-rose-500' }
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className={cn('h-full rounded-full', tones[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>
}
export function Avatar({ name, url, size = 36 }: any) {
  const initials = (name || '?').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
  return url ? <img src={url} alt={name} className="rounded-full object-cover" style={{ width: size, height: size }} />
    : <div className="grid place-items-center rounded-full bg-gradient-to-br from-brand-600 to-violet-500 text-white font-bold" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials}</div>
}
const ToastCtx = createContext<any>(null)
export function ToastProvider({ children }: any) {
  const [items, setItems] = useState<any[]>([])
  const push = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    const id = Math.random(); setItems((s) => [...s, { id, msg, tone }]); setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), 3200)
  }, [])
  return <ToastCtx.Provider value={push}>{children}
    <div className="fixed bottom-5 z-[60] flex flex-col gap-2 end-5">
      {items.map((i) => <div key={i.id} className={cn('rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lift', i.tone === 'ok' ? 'bg-emerald-600' : 'bg-rose-600')}>{i.msg}</div>)}
    </div>
  </ToastCtx.Provider>
}
export const useToast = () => useContext(ToastCtx)

export const APP_TZ = 'Africa/Cairo'
export const fmtDate = (d?: string | null, lang = 'en') => { if (!d) return '—'; const dt = new Date(d); return dt.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: APP_TZ, day: '2-digit', month: 'short', year: 'numeric' }) }
export const fmtMoney = (n?: number | null, cur = 'EGP', lang = 'en') => `${lang === 'ar' ? 'ج.م' : cur} ${Number(n || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 0 })}`
export const fmtTime = (d?: string | null) => d ? new Date(d).toLocaleTimeString([], { timeZone: APP_TZ, hour: '2-digit', minute: '2-digit' }) : '—'
export const today = () => new Date().toISOString().slice(0, 10)
export function downloadCSV(filename: string, rows: any[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href)
}
export function BarChart({ data, height = 160, tone = '#2563EB' }: any) {
  const max = Math.max(1, ...data.map((d: any) => d.value))
  return <div className="flex items-end gap-2" style={{ height }}>
    {data.map((d: any, i: number) => <div key={i} className="group flex flex-1 flex-col items-center justify-end gap-1">
      <span className="text-[10px] font-semibold text-slate-500 opacity-0 transition group-hover:opacity-100">{d.value}</span>
      <div className="w-full rounded-t-md transition-all" style={{ height: `${(d.value / max) * (height - 34)}px`, background: `linear-gradient(180deg, ${tone}, ${tone}99)`, minHeight: 3 }} />
      <span className="truncate text-[10px] text-slate-400" style={{ maxWidth: 56 }}>{d.label}</span>
    </div>)}
  </div>
}
export function Donut({ segments, size = 132, thickness = 16 }: any) {
  const total = segments.reduce((a: number, s: any) => a + s.value, 0) || 1
  let acc = 0
  const r = size / 2 - thickness / 2, c = 2 * Math.PI * r
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
    <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
      {segments.map((s: any, i: number) => { const len = (s.value / total) * c; const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={thickness} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} />; acc += len; return el })}
    </g>
  </svg>
}
export function LineChart({ points, height = 140, tone = '#7C3AED' }: any) {
  const max = Math.max(1, ...points.map((p: any) => p.value)); const w = 100, h = 40
  const step = points.length > 1 ? w / (points.length - 1) : w
  const path = points.map((p: any, i: number) => `${i === 0 ? 'M' : 'L'} ${i * step} ${h - (p.value / max) * h}`).join(' ')
  return <div style={{ height }}>
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-full w-full">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={tone} stopOpacity="0.35" /><stop offset="100%" stopColor={tone} stopOpacity="0" /></linearGradient></defs>
      <path d={`${path} L ${w} ${h} L 0 ${h} Z`} fill="url(#lg)" />
      <path d={path} fill="none" stroke={tone} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
    <div className="flex justify-between text-[10px] text-slate-400">{points.map((p: any, i: number) => <span key={i}>{p.label}</span>)}</div>
  </div>
}
