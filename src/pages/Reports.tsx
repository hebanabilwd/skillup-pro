import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useManagedEmployeeIds, inScope } from '../lib/scope'
import { useAuth } from '../lib/auth'
import { useI18n, pick } from '../lib/i18n'
import { Card, CardHead, Spinner, Table, fmtDate, fmtMoney, downloadCSV, Tabs, Stat, BarChart } from '../components/ui'
import { Download, Printer, FileSpreadsheet, FileText as FileIcon } from 'lucide-react'
import { downloadPdf, downloadXlsx, buildReportNode, openPdf } from '../lib/dailyReport'

const iso = (d: Date) => d.toISOString().slice(0, 10)

export default function Reports() {
  const { tenant, lang } = useAuth(); const { t } = useI18n()
  const now = new Date()
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1)))
  const [to, setTo] = useState(iso(now))
  const [dept, setDept] = useState('')
  const [tab, setTab] = useState('attendance'); const [loading, setLoading] = useState(true)
  const [day, setDay] = useState(iso(new Date())); const [who, setWho] = useState(''); const [busy, setBusy] = useState(false); const [pdfInfo, setPdfInfo] = useState(''); const [pdfUrl, setPdfUrl] = useState('')
  const [tasks, setTasks] = useState<any[]>([])
  const [emps, setEmps] = useState<any[]>([]); const [att, setAtt] = useState<any[]>([]); const [reqs, setReqs] = useState<any[]>([])
  const [lines, setLines] = useState<any[]>([]); const [deps, setDeps] = useState<any[]>([])
  const [hols, setHols] = useState<any[]>([])

  const managed = useManagedEmployeeIds()
  useEffect(() => { (async () => {
    const [e, a, r, l, d, tk, ho] = await Promise.all([
      supabase.from('employees').select('id,first_name,last_name,code,department_id,status,basic_salary,join_date'),
      supabase.from('attendance').select('*').gte('date', from).lte('date', to).order('date'),
      supabase.from('requests').select('*').gte('from_date', from),
      supabase.from('payroll_lines').select('*, payroll_runs(month,status)'),
      supabase.from('departments').select('*'),
      supabase.from('tasks').select('id,title,assignee_id,status,due_date'),
      supabase.from('holidays').select('day,name_ar,name_en,is_workday').gte('day', from).lte('day', to)])
    setEmps((e.data || []).filter((x: any) => inScope(managed, x.id))); setAtt((a.data || []).filter((x: any) => inScope(managed, x.employee_id))); setReqs((r.data || []).filter((x: any) => inScope(managed, x.employee_id))); setLines(l.data || []); setDeps(d.data || []); setTasks(tk.data || []); setHols(ho.data || []); setLoading(false) })() }, [from, to, managed])

  const cur = tenant?.currency || 'EGP'
  const L = (k: string, en: string) => (lang === 'ar' ? k : en)
  const scope = useMemo(() => (dept ? emps.filter((e) => e.department_id === dept) : emps), [emps, dept])
  const ids = useMemo(() => new Set(scope.map((e) => e.id)), [scope])
  const name = (id: string) => { const e = emps.find((x) => x.id === id); return e ? `${e.first_name} ${e.last_name}`.trim() : '—' }
  const deptName = (id: string) => { const d = deps.find((x) => x.id === id); return d ? pick(d, 'name', lang) : '—' }
  const attF = att.filter((a) => ids.has(a.employee_id))
  const reqF = reqs.filter((r) => ids.has(r.employee_id))
  const linesF = lines.filter((l) => ids.has(l.employee_id))
  const leaveReqs = reqF.filter((r) => r.type === 'leave')
  const holidaySet = new Set(hols.filter((h) => !h.is_workday).map((h) => h.day))
  // A day HR saved as an official holiday is never absence, whatever a stale row says.
  const absences = attF.filter((a) => a.status === 'absent' && !holidaySet.has(a.date))
  const lates = attF.filter((a) => (a.late_minutes || 0) > 0 || a.status === 'late')
  const terminated = scope.filter((e) => ['terminated', 'archived'].includes(e.status))
  const byDept = deps.map((d) => ({ label: pick(d, 'name', lang).slice(0, 12), value: emps.filter((e) => e.department_id === d.id).length })).filter((x) => x.value)
  const print = () => window.print()
  const ExportBtn = ({ name: f, rows }: { name: string; rows: any[][] }) => <button onClick={() => downloadCSV(f, rows)} className="btn-outline text-xs"><Download size={14} />{t('common.export')}</button>
  const PrintBtn = () => <button onClick={print} className="btn-outline text-xs"><Printer size={14} />{L('طباعة', 'Print')}</button>

  const previewRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (tab !== 'daily' || !previewRef.current) return
    const node = buildReportNode(dailyInput())
    previewRef.current.innerHTML = ''
    previewRef.current.appendChild(node)
  })
  const dayList = () => { const out: string[] = []; const a = new Date(from + 'T00:00:00'); const b = new Date(to + 'T00:00:00'); for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) out.push(iso(d)); return out }
  const reportRows = (): { head: string[]; rows: string[][]; mode: 'days' | 'employees' } => {
    const ar = lang === 'ar'
    if (who) {
      const e = scope.find((x) => x.id === who)
      const head = ar ? ['التاريخ', 'الحضور', 'الانصراف', 'الحالة', 'تأخير (دقيقة)', 'إضافي (دقيقة)', 'إجازة', 'مهام'] : ['Date', 'Check-in', 'Check-out', 'Status', 'Late (min)', 'Overtime (min)', 'Leave', 'Tasks']
      const rows = dayList().map((d) => {
        const a = att.find((x) => x.employee_id === who && x.date === d)
        const lv = reqs.find((r) => r.type === 'leave' && r.employee_id === who && r.status === 'approved' && r.from_date <= d && (r.to_date || r.from_date) >= d)
        const openT = tasks.filter((tk) => tk.assignee_id === who && tk.status !== 'done').length
        return [fmtDate(d, lang), a?.check_in ? String(a.check_in).slice(0, 5) : '—', a?.check_out ? String(a.check_out).slice(0, 5) : '—',
          a ? (a.status === 'late' ? L('متأخر', 'Late') : a.status === 'absent' ? L('غائب', 'Absent') : a.status === 'remote' ? L('عن بعد', 'Remote') : L('حاضر', 'Present')) : L('لم يسجل', 'No record'),
          String(a?.late_minutes || 0), String(a?.overtime_minutes || 0), lv ? (lv.title || L('إجازة', 'Leave')) : '—', openT ? String(openT) : '—']
      })
      return { head, rows, mode: 'days' }
    }
    const head = ar ? ['الكود', 'الاسم', 'الإدارة', 'أيام حضور', 'أيام تأخير', 'أيام غياب', 'إجازات (يوم)', 'مهام مفتوحة'] : ['Code', 'Employee', 'Department', 'Days present', 'Late days', 'Absent days', 'Leave days', 'Open tasks']
    const rows = scope.map((e) => {
      const mine = att.filter((a) => a.employee_id === e.id)
      const leaveDays = reqs.filter((r) => r.type === 'leave' && r.employee_id === e.id && r.status === 'approved').reduce((x, r) => x + Number(r.days || 0), 0)
      return [e.code || '', `${e.first_name} ${e.last_name}`.trim(), deptName(e.department_id),
        String(mine.filter((a) => ['present', 'late', 'remote'].includes(a.status)).length),
        String(mine.filter((a) => (a.late_minutes || 0) > 0 || a.status === 'late').length),
        String(mine.filter((a) => a.status === 'absent').length),
        String(leaveDays),
        String(tasks.filter((tk) => tk.assignee_id === e.id && tk.status !== 'done').length)]
    })
    return { head, rows, mode: 'employees' }
  }
  const dailyInput = () => {
    const r = reportRows()
    const rr = reportRows()
    const presentCount = who ? rr.rows.filter((x) => ['Present', 'Late', 'Remote', 'حاضر', 'متأخر', 'عن بعد'].includes(x[3])).length : rr.rows.reduce((a, x) => a + Number(x[3] || 0), 0)
    return {
      tenantName: tenant?.name || '', tenantNameAr: tenant?.name_ar, logo: tenant?.logo_url || null, logoHeight: (tenant as any)?.logo_height || 46,
      primary: tenant?.primary_color || '#1E3A8A', secondary: tenant?.secondary_color || '#7C3AED', accent: tenant?.accent_color || '#06B6D4',
      date: from === to ? fmtDate(from, lang) : `${L('من', 'From')} ${fmtDate(from, lang)} ${L('إلى', 'to')} ${fmtDate(to, lang)}`, lang: lang as 'ar' | 'en', scope: (who ? 'employee' : 'company') as 'employee' | 'company',
      mode: r.mode, head: r.head, rows: r.rows,
      summary: { employees: who ? 1 : scope.length, present: presentCount, late: rr.rows.filter((x) => Number(x[4] || 0) > 0).length, absent: rr.rows.filter((x) => Number(x[5] || 0) > 0 || x[3] === 'Absent' || x[3] === 'غائب').length, onLeave: who ? rr.rows.filter((x) => (x[6] || '—') !== '—').length : rr.rows.filter((x) => Number(x[6] || 0) > 0).length, tasks: tasks.filter((t) => t.status !== 'done').length },
    }
  }
  const doPdf = async () => { setBusy(true); setPdfInfo(''); try { const pages = await downloadPdf(dailyInput()); setPdfInfo(L(`تم تنزيل PDF — ${pages} صفحة`, `PDF downloaded — ${pages} page${pages > 1 ? 's' : ''}`)) } finally { setBusy(false) } }
  const doXlsx = () => downloadXlsx(dailyInput())
  if (loading) return <Spinner />
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-extrabold tracking-tight">{t('rep.title')}</h1>
        <p className="text-xs text-slate-500">{fmtDate(from, lang)} → {fmtDate(to, lang)} · {dept ? deptName(dept) : L('كل الإدارات', 'All departments')}</p></div>
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'attendance', label: L('الحضور الشهري', 'Monthly attendance') },
        { key: 'leave', label: L('الإجازات', 'Leave') },
        { key: 'payroll', label: L('تكلفة الرواتب', 'Payroll cost') },
        { key: 'absence', label: L('الغياب والتأخير', 'Absence & lateness') },
        { key: 'turnover', label: L('دوران الموظفين', 'Turnover') },
        { key: 'department', label: L('تقرير الإدارة', 'By department') },
        { key: 'daily', label: L('تقرير اليوم', 'Daily report') }]} />
    </div>

    <Card><div className="flex flex-wrap items-end gap-3 p-3">
      <div><label className="mb-1 block text-[11px] font-bold text-slate-500">{L('من', 'From')}</label><input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
      <div><label className="mb-1 block text-[11px] font-bold text-slate-500">{L('إلى', 'To')}</label><input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      <div><label className="mb-1 block text-[11px] font-bold text-slate-500">{L('الإدارة', 'Department')}</label>
        <select className="input w-auto" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">{L('كل الإدارات', 'All departments')}</option>{deps.map((d) => <option key={d.id} value={d.id}>{pick(d, 'name', lang)}</option>)}</select></div>
      <p className="ms-auto text-[11px] text-slate-500">{scope.length} {L('موظف', 'employees')}</p>
    </div></Card>

    {pdfUrl && <div className="fixed inset-0 z-50 flex flex-col bg-navy-900/70 p-4" onClick={() => setPdfUrl('')}>
      <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
          <p className="text-sm font-extrabold">{L('معاينة الـ PDF', 'PDF preview')}</p>
          <button onClick={() => setPdfUrl('')} className="btn-ghost px-2 py-1 text-xs">✕</button>
        </div>
        <iframe title="pdf" src={pdfUrl} className="h-full w-full" />
      </div>
    </div>}

    {tab === 'daily' && <Card><CardHead title={L('تقارير PDF و Excel', 'PDF & Excel reports')} sub={L('موظف واحد أو كل الموظفين · يوم واحد أو فترة كاملة · بلوجو الشركة وألوانها', 'One employee or everyone · a single day or a full period · with the company logo and colours')} />
      <div className="flex flex-wrap items-end gap-3 px-4 pb-3">
        <div><label className="mb-1 block text-[11px] font-bold text-slate-500">{L('من', 'From')}</label><input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="mb-1 block text-[11px] font-bold text-slate-500">{L('إلى', 'To')}</label><input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <div><label className="mb-1 block text-[11px] font-bold text-slate-500">{L('الموظف', 'Employee')}</label>
          <select className="input w-auto" value={who} onChange={(e) => setWho(e.target.value)}><option value="">{L('كل الموظفين', 'All employees')}</option>{scope.map((e) => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}</select></div>
        <button onClick={() => { setFrom(iso(new Date())); setTo(iso(new Date())) }} className="btn-ghost text-[11px]">{L('يوم واحد', 'One day')}</button>
        <button onClick={() => { const n = new Date(); setFrom(iso(new Date(n.getFullYear(), n.getMonth(), 1))); setTo(iso(n)) }} className="btn-ghost text-[11px]">{L('هذا الشهر', 'This month')}</button>
        <button onClick={doPdf} disabled={busy} className="btn-primary text-xs"><FileIcon size={14} />{busy ? L('جاري التحضير...', 'Preparing...') : 'PDF'}</button>
        <button onClick={() => { setBusy(true); openPdf(dailyInput()).then((u) => setPdfUrl(u)).finally(() => setBusy(false)) }} disabled={busy} className="btn-outline text-xs"><FileIcon size={14} />{L('معاينة PDF', 'Preview PDF')}</button>
        <button onClick={doXlsx} className="btn-outline text-xs"><FileSpreadsheet size={14} />Excel (.xlsx)</button>
        {pdfInfo && <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/10">{pdfInfo}</span>}
      </div>
      <p className="px-4 pb-2 text-[11px] text-slate-500">{L('دي معاينة مطابقة للـ PDF. لو الفترة طويلة التقرير بيتقسم صفحات مرتبة من غير ما يقطع صف.', 'This preview matches the PDF. Long periods are split across pages without cutting a row.')}</p>
      <div className="overflow-auto px-4 pb-4"><div ref={previewRef} className="mx-auto w-[794px] origin-top scale-[0.72] shadow-lift" style={{ marginBottom: -220 }} /></div>
    </Card>}

    {tab === 'attendance' && <Card><CardHead title={L('الحضور الشهري', 'Monthly attendance')} right={<div className="flex gap-2"><PrintBtn /><ExportBtn name="attendance-monthly.csv" rows={[['Code', 'Employee', 'Department', 'Date', 'Status', 'Late (min)', 'Overtime (min)'], ...attF.map((a) => [emps.find((e) => e.id === a.employee_id)?.code || '', name(a.employee_id), deptName(emps.find((e) => e.id === a.employee_id)?.department_id), a.date, a.status, a.late_minutes || 0, a.overtime_minutes || 0])]} /></div>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-4">
        <Stat label={t('att.present')} value={attF.filter((a) => ['present', 'late', 'remote'].includes(a.status)).length} tone="green" />
        <Stat label={t('att.late')} value={lates.length} tone="amber" />
        <Stat label={t('att.absent')} value={absences.length} tone="rose" />
        <Stat label={t('att.overtime')} value={`${Math.round(attF.reduce((x, a) => x + (a.overtime_minutes || 0), 0) / 60)}h`} tone="cyan" />
      </div>
      <Table head={[L('الكود', 'Code'), t('common.name'), L('الإدارة', 'Department'), L('أيام حضور', 'Days present'), L('تأخير', 'Late'), L('غياب', 'Absent')]}>
        {scope.map((e) => { const rows = attF.filter((a) => a.employee_id === e.id); return <tr key={e.id} className="row-hover">
          <td className="td">{e.code}</td><td className="td">{name(e.id)}</td><td className="td">{deptName(e.department_id)}</td>
          <td className="td">{rows.filter((a) => ['present', 'late', 'remote'].includes(a.status)).length}</td>
          <td className="td">{rows.filter((a) => (a.late_minutes || 0) > 0 || a.status === 'late').length}</td>
          <td className="td">{rows.filter((a) => a.status === 'absent').length}</td></tr> })}
      </Table></Card>}

    {tab === 'leave' && <Card><CardHead title={L('الإجازات', 'Leave')} right={<div className="flex gap-2"><PrintBtn /><ExportBtn name="leave-report.csv" rows={[['Employee', 'Type', 'From', 'To', 'Days', 'Status'], ...leaveReqs.map((r) => [name(r.employee_id), r.title, r.from_date, r.to_date, r.days, r.status])]} /></div>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        <Stat label={L('طلبات إجازة', 'Leave requests')} value={leaveReqs.length} />
        <Stat label={L('أيام معتمدة', 'Approved days')} value={leaveReqs.filter((r) => r.status === 'approved').reduce((a, r) => a + Number(r.days || 0), 0)} tone="green" />
        <Stat label={L('قيد الانتظار', 'Pending')} value={leaveReqs.filter((r) => r.status === 'pending').length} tone="amber" />
      </div>
      <Table head={[t('common.name'), t('common.reason'), t('common.from'), t('common.to'), t('common.days'), t('common.status')]}>
        {leaveReqs.map((r) => <tr key={r.id} className="row-hover"><td className="td">{name(r.employee_id)}</td><td className="td">{r.title}</td><td className="td">{fmtDate(r.from_date, lang)}</td><td className="td">{fmtDate(r.to_date, lang)}</td><td className="td">{r.days}</td><td className="td">{t('common.' + r.status)}</td></tr>)}
      </Table></Card>}

    {tab === 'payroll' && <Card><CardHead title={L('تكلفة الرواتب', 'Payroll cost')} right={<div className="flex gap-2"><PrintBtn /><ExportBtn name="payroll-cost.csv" rows={[['Code', 'Employee', 'Department', 'Gross', 'Insurance', 'Tax', 'Net'], ...linesF.map((l) => [emps.find((e) => e.id === l.employee_id)?.code || '', name(l.employee_id), deptName(emps.find((e) => e.id === l.employee_id)?.department_id), l.gross, l.insurance, l.tax, l.net])]} /></div>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-4">
        <Stat label={t('pay.gross')} value={fmtMoney(linesF.reduce((a, l) => a + Number(l.gross), 0), cur, lang)} />
        <Stat label={t('pay.insurance')} value={fmtMoney(linesF.reduce((a, l) => a + Number(l.insurance), 0), cur, lang)} tone="amber" />
        <Stat label={L('ضرايب', 'Tax')} value={fmtMoney(linesF.reduce((a, l) => a + Number(l.tax || 0), 0), cur, lang)} tone="cyan" />
        <Stat label={t('pay.net')} value={fmtMoney(linesF.reduce((a, l) => a + Number(l.net), 0), cur, lang)} tone="green" />
      </div>
      <Table head={[t('common.name'), L('الإدارة', 'Department'), t('pay.gross'), t('pay.net')]}>
        {linesF.slice(0, 60).map((l) => <tr key={l.id} className="row-hover"><td className="td">{name(l.employee_id)}</td><td className="td">{deptName(emps.find((e) => e.id === l.employee_id)?.department_id)}</td><td className="td">{fmtMoney(Number(l.gross), cur, lang)}</td><td className="td">{fmtMoney(Number(l.net), cur, lang)}</td></tr>)}
      </Table></Card>}

    {tab === 'absence' && <Card><CardHead title={L('الغياب والتأخير', 'Absence & lateness')} right={<div className="flex gap-2"><PrintBtn /><ExportBtn name="absence-lateness.csv" rows={[['Employee', 'Department', 'Absent days', 'Late days', 'Late minutes'], ...scope.map((e) => [name(e.id), deptName(e.department_id), attF.filter((a) => a.employee_id === e.id && a.status === 'absent').length, attF.filter((a) => a.employee_id === e.id && ((a.late_minutes || 0) > 0 || a.status === 'late')).length, attF.filter((a) => a.employee_id === e.id).reduce((x, a) => x + (a.late_minutes || 0), 0)])]} /></div>} />
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        <Stat label={L('أيام غياب', 'Absent days')} value={absences.length} tone="rose" />
        <Stat label={L('أيام عطلة رسمية في الفترة', 'Official holidays in range')} value={holidaySet.size} tone="violet" />
        <Stat label={L('مرات تأخير', 'Late days')} value={lates.length} tone="amber" />
        <Stat label={L('دقايق تأخير', 'Late minutes')} value={attF.reduce((x, a) => x + (a.late_minutes || 0), 0)} tone="cyan" />
      </div>
      <Table head={[t('common.name'), L('الإدارة', 'Department'), L('غياب', 'Absent'), L('تأخير', 'Late'), L('دقايق', 'Minutes')]}>
        {scope.map((e) => { const rows = attF.filter((a) => a.employee_id === e.id); const ab = rows.filter((a) => a.status === 'absent').length; const la = rows.filter((a) => (a.late_minutes || 0) > 0 || a.status === 'late').length; return <tr key={e.id} className="row-hover"><td className="td">{name(e.id)}</td><td className="td">{deptName(e.department_id)}</td><td className="td">{ab}</td><td className="td">{la}</td><td className="td">{rows.reduce((x, a) => x + (a.late_minutes || 0), 0)}</td></tr> })}
      </Table></Card>}

    {tab === 'turnover' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHead title={L('دوران الموظفين', 'Turnover')} right={<div className="flex gap-2"><PrintBtn /><ExportBtn name="turnover.csv" rows={[['Employee', 'Code', 'Department', 'Status', 'Join date'], ...terminated.map((e) => [name(e.id), e.code, deptName(e.department_id), e.status, e.join_date])]} /></div>} />
        <div className="grid grid-cols-2 gap-3 px-4 pb-4">
          <Stat label={L('إجمالي', 'Headcount')} value={scope.length} />
          <Stat label={L('منتهي الخدمة', 'Left')} value={terminated.length} tone="rose" />
          <Stat label={L('نسبة الدوران', 'Turnover rate')} value={`${scope.length ? Math.round((terminated.length / scope.length) * 100) : 0}%`} tone="amber" />
          <Stat label={t('common.active')} value={scope.filter((e) => e.status === 'active').length} tone="green" />
        </div>
        <p className="px-4 pb-4 text-[11px] text-slate-500">{L('النسبة محسوبة على الموظفين اللي حالتهم "منتهي الخدمة" أو "مؤرشف" مقسومة على إجمالي الموظفين في النطاق المختار.', 'Rate = employees marked terminated or archived ÷ total employees in scope.')}</p>
      </Card>
      <Card><CardHead title={t('dash.headcountByDept')} /><div className="px-4 pb-4"><BarChart data={byDept} /></div></Card>
    </div>}

    {tab === 'department' && <Card><CardHead title={L('تقرير لكل إدارة', 'Report by department')} right={<div className="flex gap-2"><PrintBtn /><ExportBtn name="by-department.csv" rows={[['Department', 'Employees', 'Present days', 'Absent days', 'Late days', 'Leave days', 'Payroll net'], ...deps.map((d) => { const staff = emps.filter((e) => e.department_id === d.id); const sids = new Set(staff.map((e) => e.id)); const ar = att.filter((a) => sids.has(a.employee_id)); return [pick(d, 'name', lang), staff.length, ar.filter((a) => ['present', 'late', 'remote'].includes(a.status)).length, ar.filter((a) => a.status === 'absent').length, ar.filter((a) => (a.late_minutes || 0) > 0 || a.status === 'late').length, reqs.filter((r) => r.type === 'leave' && sids.has(r.employee_id)).reduce((x, r) => x + Number(r.days || 0), 0), lines.filter((l) => sids.has(l.employee_id)).reduce((x, l) => x + Number(l.net), 0)] })]} /></div>} />
      <Table head={[L('الإدارة', 'Department'), L('موظفين', 'Employees'), L('حضور', 'Present'), L('غياب', 'Absent'), L('تأخير', 'Late'), L('إجازات (يوم)', 'Leave days'), L('صافي الرواتب', 'Payroll net')]}>
        {deps.map((d) => { const staff = emps.filter((e) => e.department_id === d.id); const sids = new Set(staff.map((e) => e.id)); const ar = att.filter((a) => sids.has(a.employee_id)); const net = lines.filter((l) => sids.has(l.employee_id)).reduce((x, l) => x + Number(l.net), 0); return <tr key={d.id} className="row-hover">
          <td className="td font-semibold">{pick(d, 'name', lang)}</td><td className="td">{staff.length}</td>
          <td className="td">{ar.filter((a) => ['present', 'late', 'remote'].includes(a.status)).length}</td>
          <td className="td">{ar.filter((a) => a.status === 'absent').length}</td>
          <td className="td">{ar.filter((a) => (a.late_minutes || 0) > 0 || a.status === 'late').length}</td>
          <td className="td">{reqs.filter((r) => r.type === 'leave' && sids.has(r.employee_id)).reduce((x, r) => x + Number(r.days || 0), 0)}</td>
          <td className="td">{fmtMoney(net, cur, lang)}</td></tr> })}
      </Table></Card>}
  </div>
}
