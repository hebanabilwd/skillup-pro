import React, { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Modal, Field, Input, Table, Badge, useToast, cn } from './ui'
import { Upload, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react'

const ALIASES: Record<string, string[]> = {
  code: ['code', 'employee id', 'employeeid', 'id', 'كود', 'الكود', 'كود الموظف', 'الرقم الوظيفي', 'رقم الموظف'],
  first_name: ['first name', 'firstname', 'first', 'الاسم الأول', 'الاسم الاول', 'الاسم'],
  last_name: ['last name', 'lastname', 'last', 'surname', 'اسم العائلة', 'العائلة', 'اللقب'],
  first_name_ar: ['first name ar', 'arabic first name', 'الاسم بالعربي'],
  last_name_ar: ['last name ar', 'arabic last name', 'اسم العائلة بالعربي'],
  email: ['email', 'e-mail', 'البريد الإلكتروني', 'البريد الالكتروني', 'الايميل', 'ايميل'],
  phone: ['phone', 'mobile', 'telephone', 'الهاتف', 'الموبايل', 'الجوال', 'تليفون'],
  department: ['department', 'dept', 'الإدارة', 'الادارة', 'القسم'],
  job_title: ['job title', 'title', 'position', 'المسمى الوظيفي', 'الوظيفة', 'المسمى'],
  join_date: ['join date', 'joining date', 'start date', 'hire date', 'تاريخ الالتحاق', 'تاريخ التعيين', 'تاريخ الميلاد الوظيفي'],
  basic_salary: ['basic salary', 'salary', 'basic', 'الراتب', 'الراتب الأساسي', 'الراتب الاساسي'],
  status: ['status', 'الحالة'],
  employment_type: ['employment type', 'type', 'نوع التوظيف'],
}
const norm = (s: any) => String(s ?? '').trim().toLowerCase().replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ')
const mapHeader = (h: string) => {
  const n = norm(h)
  for (const [key, list] of Object.entries(ALIASES)) if (list.some((a) => norm(a) === n)) return key
  return null
}
const parseDate = (v: any) => {
  if (!v) return null
  if (typeof v === 'number') { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10) }
  const s = String(v).trim()
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/)
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` }
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`
  const d = new Date(s); return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}

export default function ImportEmployees({ open, onClose, deps, existingCodes, onDone }: any) {
  const { tenant, profile, lang } = useAuth(); const { t } = useI18n(); const toast = useToast()
  const [step, setStep] = useState<'file' | 'preview' | 'done'>('file')
  const [rows, setRows] = useState<any[]>([]); const [fileName, setFileName] = useState(''); const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<any>({ imported: 0, failed: [] })

  const reset = () => { setStep('file'); setRows([]); setFileName(''); setResult({ imported: 0, failed: [] }) }

  const readFile = async (file: File) => {
    const XLSX = await import('xlsx')
    setFileName(file.name)
    const buf = await file.arrayBuffer()
    const isCsv = /\.(csv|txt)$/i.test(file.name) || file.type === 'text/csv'
    const wb = isCsv
      ? XLSX.read(new TextDecoder('utf-8').decode(buf), { cellDates: false, type: 'string' })
      : XLSX.read(buf, { cellDates: false })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const json: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true })
    const parsed = json.map((raw, i) => {
      const mapped: any = {}
      Object.keys(raw).forEach((h) => { const k = mapHeader(h); if (k) mapped[k] = raw[h] })
      const dept = String(mapped.department || '').trim()
      const dep = deps.find((d: any) => norm(d.name_en) === norm(dept) || norm(d.name_ar) === norm(dept))
      const errors: string[] = []
      if (!String(mapped.first_name || '').trim()) errors.push(lang === 'ar' ? 'الاسم الأول ناقص' : 'missing first name')
      if (!String(mapped.last_name || '').trim()) errors.push(lang === 'ar' ? 'اسم العائلة ناقص' : 'missing last name')
      if (mapped.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(mapped.email).trim())) errors.push(lang === 'ar' ? 'بريد غير صحيح' : 'invalid email')
      const code = String(mapped.code || '').trim()
      if (code && existingCodes.includes(code)) errors.push(lang === 'ar' ? `الكود ${code} مستخدم` : `code ${code} already exists`)
      if (dept && !dep) errors.push(lang === 'ar' ? `الإدارة "${dept}" غير موجودة` : `department "${dept}" not found`)
      return {
        _row: i + 2, code: code || `${tenant.code}-${String(existingCodes.length + i + 1).padStart(4, '0')}`,
        first_name: String(mapped.first_name || '').trim(), last_name: String(mapped.last_name || '').trim(),
        first_name_ar: String(mapped.first_name_ar || '').trim() || null, last_name_ar: String(mapped.last_name_ar || '').trim() || null,
        email: String(mapped.email || '').trim() || null, phone: String(mapped.phone || '').trim() || null,
        department_id: dep?.id || null, department_label: dep ? (lang === 'ar' ? dep.name_ar || dep.name_en : dep.name_en) : dept,
        job_title: String(mapped.job_title || '').trim() || null,
        join_date: parseDate(mapped.join_date) || new Date().toISOString().slice(0, 10),
        basic_salary: Number(String(mapped.basic_salary || 0).replace(/[^\d.]/g, '')) || 0,
        status: ['active', 'probation', 'on_leave', 'terminated'].includes(norm(mapped.status)) ? norm(mapped.status) : 'active',
        employment_type: String(mapped.employment_type || 'full_time').trim() || 'full_time',
        errors, included: errors.length === 0,
      }
    })
    setRows(parsed); setStep('preview')
  }

  const importRows = async () => {
    setBusy(true)
    const valid = rows.filter((r) => r.included && r.errors.length === 0)
    const failed: any[] = rows.filter((r) => !r.included || r.errors.length > 0).map((r) => ({ row: r._row, name: `${r.first_name} ${r.last_name}`.trim() || '—', errors: r.errors }))
    if (valid.length) {
      const payload = valid.map((r) => ({ tenant_id: tenant.id, code: r.code, first_name: r.first_name, last_name: r.last_name, first_name_ar: r.first_name_ar, last_name_ar: r.last_name_ar, email: r.email, phone: r.phone, department_id: r.department_id, job_title: r.job_title, join_date: r.join_date, basic_salary: r.basic_salary, status: r.status, employment_type: r.employment_type }))
      const { data, error } = await supabase.from('employees').insert(payload).select('id,code')
      if (error) { setBusy(false); return toast(error.message, 'err') }
      await supabase.from('audit_logs').insert({ tenant_id: tenant.id, actor_id: profile.id, actor_name: profile.full_name, action: 'employees.imported', entity: 'employees', detail: `Imported ${data?.length || 0} employees from ${fileName}` })
      setResult({ imported: data?.length || 0, failed })
    } else setResult({ imported: 0, failed })
    setBusy(false); setStep('done'); onDone()
  }

  const validCount = useMemo(() => rows.filter((r) => r.included && r.errors.length === 0).length, [rows])
  const badCount = rows.length - validCount

  return <Modal open={open} onClose={() => { reset(); onClose() }} title={lang === 'ar' ? 'استيراد موظفين من ملف' : 'Import employees from a file'} wide>
    {step === 'file' && <div className="space-y-3">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center hover:border-brand-500">
        <Upload size={22} className="text-brand-600" />
        <p className="text-sm font-bold">{lang === 'ar' ? 'اختر ملف Excel أو CSV' : 'Choose an Excel or CSV file'}</p>
        <p className="text-[11px] text-slate-500">{lang === 'ar' ? 'الأعمدة بالعربي أو الإنجليزي: الكود، الاسم الأول، اسم العائلة، البريد، الهاتف، الإدارة، المسمى، تاريخ الالتحاق، الراتب' : 'Columns in Arabic or English: code, first name, last name, email, phone, department, job title, join date, salary'}</p>
        <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
      </label>
      <p className="text-[11px] text-slate-400">{lang === 'ar' ? 'أول صف في الملف لازم يكون أسماء الأعمدة.' : 'The first row must be the column headers.'}</p>
    </div>}

    {step === 'preview' && <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge tone="blue">{fileName}</Badge>
        <Badge tone="green">{validCount} {lang === 'ar' ? 'جاهز' : 'ready'}</Badge>
        {badCount > 0 && <Badge tone="red">{badCount} {lang === 'ar' ? 'فيه مشكلة' : 'with issues'}</Badge>}
        <span className="ms-auto text-[11px] text-slate-400">{lang === 'ar' ? 'عدّل الصفوف أو استبعدها قبل التأكيد' : 'Fix or skip the flagged rows before confirming'}</span>
      </div>
      <div className="max-h-[380px] overflow-auto rounded-xl border border-slate-200 dark:border-white/10">
        <table className="w-full min-w-[820px] text-xs">
          <thead className="sticky top-0 bg-slate-50 dark:bg-navy-700"><tr>
            {['#', lang === 'ar' ? 'الكود' : 'Code', lang === 'ar' ? 'الاسم' : 'Name', 'Email', lang === 'ar' ? 'الإدارة' : 'Department', lang === 'ar' ? 'المسمى' : 'Job title', lang === 'ar' ? 'الحالة' : 'Check'].map((h) => <th key={h} className="th">{h}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {rows.map((r, idx) => <tr key={idx} className={r.errors.length ? 'bg-rose-50/60 dark:bg-rose-500/10' : ''}>
              <td className="td text-slate-400">{r._row}</td>
              <td className="td"><input className="input w-24 px-1 py-0.5 text-[11px]" value={r.code} onChange={(e) => setRows((s) => s.map((x, i) => i === idx ? { ...x, code: e.target.value, errors: existingCodes.includes(e.target.value) ? [...x.errors.filter((q: string) => !q.startsWith('code') && !q.includes('الكود')), lang === 'ar' ? `الكود ${e.target.value} مستخدم` : `code ${e.target.value} already exists`] : x.errors.filter((q: string) => !q.startsWith('code') && !q.includes('الكود')) } : x))} /></td>
              <td className="td"><input className="input w-40 px-1 py-0.5 text-[11px]" value={`${r.first_name} ${r.last_name}`.trim()} onChange={(e) => { const [f, ...rest] = e.target.value.split(' '); setRows((s) => s.map((x, i) => i === idx ? { ...x, first_name: f || '', last_name: rest.join(' ') } : x)) }} /></td>
              <td className="td text-slate-500">{r.email || '—'}</td>
              <td className="td">{r.department_label || '—'}</td>
              <td className="td text-slate-500">{r.job_title || '—'}</td>
              <td className="td">{r.errors.length ? <div className="space-y-0.5">{r.errors.map((e: string, i: number) => <p key={i} className="flex items-center gap-1 text-[10px] text-rose-600"><AlertTriangle size={10} />{e}</p>)}</div> : <CheckCircle2 size={14} className="text-emerald-500" />}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end gap-2">
        <button className="btn-outline text-xs" onClick={reset}>{lang === 'ar' ? 'ملف تاني' : 'Another file'}</button>
        <button className="btn-primary text-xs" disabled={busy || validCount === 0} onClick={importRows}>{busy ? t('common.loading') : `${lang === 'ar' ? 'إضافة' : 'Import'} ${validCount}`} <ArrowRight size={13} className="rtl:rotate-180" /></button>
      </div>
    </div>}

    {step === 'done' && <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700"><CheckCircle2 size={18} />{lang === 'ar' ? `تمت إضافة ${result.imported} موظف` : `${result.imported} employees added`}</div>
      {result.failed.length > 0 && <div>
        <p className="label">{lang === 'ar' ? 'صفوف لم تُضف' : 'Rows that were not added'}</p>
        <div className="space-y-1">{result.failed.map((f: any, i: number) => <div key={i} className="flex items-start gap-2 rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] text-rose-700">
          <span className="font-bold">#{f.row}</span><span className="font-semibold">{f.name}</span><span className="text-rose-500">{f.errors.join(' · ')}</span></div>)}</div>
      </div>}
      <div className="flex justify-end"><button className="btn-primary text-xs" onClick={() => { reset(); onClose() }}>{t('common.close')}</button></div>
    </div>}
  </Modal>
}
