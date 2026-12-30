import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import * as XLSX from 'xlsx'

export type DailyRow = {
  code: string; name: string; department: string
  checkIn: string; checkOut: string; status: string; late: number; overtime: number
  leave: string; tasks: string
}

export type DailyReportInput = {
  tenantName: string; tenantNameAr?: string | null; logo?: string | null
  primary: string; secondary: string; accent: string
  date: string; lang: 'ar' | 'en'
  scope: 'company' | 'employee'
  rows: DailyRow[]
  summary: { employees: number; present: number; late: number; absent: number; onLeave: number; tasks: number }
}

const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))

export function buildReportNode(d: DailyReportInput): HTMLElement {
  const ar = d.lang === 'ar'
  const dir = ar ? 'rtl' : 'ltr'
  const title = d.scope === 'employee' ? (ar ? 'تقرير يوم الموظف' : 'Employee daily report') : (ar ? 'التقرير اليومي للموظفين' : 'Daily attendance report')
  const company = ar ? (d.tenantNameAr || d.tenantName) : d.tenantName
  const initials = (company || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('')
  const head = [ar ? 'الكود' : 'Code', ar ? 'الاسم' : 'Employee', ar ? 'الإدارة' : 'Department', ar ? 'الحضور' : 'Check-in', ar ? 'الانصراف' : 'Check-out', ar ? 'الحالة' : 'Status', ar ? 'تأخير' : 'Late (min)', ar ? 'إضافي' : 'Overtime', ar ? 'إجازة' : 'Leave', ar ? 'مهام' : 'Tasks']
  const cells = d.rows.map((r) => [r.code, r.name, r.department, r.checkIn, r.checkOut, r.status, r.late || '—', r.overtime || '—', r.leave || '—', r.tasks || '—'])
  const box = (label: string, value: any, color: string) => `<div style="flex:1;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;background:#fff">
      <div style="font-size:10px;color:#64748B;margin-bottom:4px">${esc(label)}</div>
      <div style="font-size:20px;font-weight:800;color:${color}">${esc(value)}</div></div>`
  const el = document.createElement('div')
  el.setAttribute('dir', dir)
  el.style.cssText = `width:794px;background:#fff;font-family:${ar ? "'Cairo','Segoe UI',sans-serif" : "'Inter','Segoe UI',sans-serif"};color:#0F172A`
  el.innerHTML = `
  <div style="padding:28px 32px 0 32px">
    <div style="display:flex;align-items:center;justify-content:space-between;background:linear-gradient(120deg,${d.primary},${d.secondary});border-radius:14px;padding:18px 22px;color:#fff">
      <div style="display:flex;align-items:center;gap:14px">
        ${d.logo ? `<img src="${esc(d.logo)}" style="height:46px;width:46px;border-radius:10px;object-fit:cover;background:#fff" crossorigin="anonymous"/>`
          : `<div style="height:46px;width:46px;border-radius:10px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px">${esc(initials)}</div>`}
        <div>
          <div style="font-size:18px;font-weight:800;line-height:1.2">${esc(company)}</div>
          <div style="font-size:11px;opacity:.85">${esc(title)}</div>
        </div>
      </div>
      <div style="text-align:${ar ? 'left' : 'right'}">
        <div style="font-size:11px;opacity:.85">${ar ? 'التاريخ' : 'Date'}</div>
        <div style="font-size:15px;font-weight:700">${esc(d.date)}</div>
      </div>
    </div>
    <div style="display:flex;gap:10px;margin-top:14px">
      ${box(ar ? 'إجمالي الموظفين' : 'Employees', d.summary.employees, d.primary)}
      ${box(ar ? 'حاضر' : 'Present', d.summary.present, '#059669')}
      ${box(ar ? 'متأخر' : 'Late', d.summary.late, '#D97706')}
      ${box(ar ? 'غائب' : 'Absent', d.summary.absent, '#E11D48')}
      ${box(ar ? 'في إجازة' : 'On leave', d.summary.onLeave, d.accent)}
    </div>
    <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:11px">
      <thead><tr style="background:${d.primary}12">
        ${head.map((h) => `<th style="text-align:${ar ? 'right' : 'left'};padding:8px 8px;font-size:10px;color:#334155;border-bottom:2px solid ${d.primary}33;white-space:nowrap">${esc(h)}</th>`).join('')}
      </tr></thead>
      <tbody>
        ${cells.map((r, i) => `<tr style="background:${i % 2 ? '#F8FAFC' : '#fff'}">
          ${r.map((c, j) => `<td style="padding:7px 8px;border-bottom:1px solid #EEF2F7;${j === 1 ? 'font-weight:700' : ''};white-space:nowrap">${esc(c)}</td>`).join('')}
        </tr>`).join('')}
        ${cells.length === 0 ? `<tr><td colspan="${head.length}" style="padding:18px;text-align:center;color:#94A3B8">${ar ? 'لا توجد بيانات لهذا اليوم' : 'No data for this day'}</td></tr>` : ''}
      </tbody>
    </table>
    <div style="display:flex;justify-content:space-between;margin-top:16px;padding-top:10px;border-top:1px solid #E2E8F0;font-size:10px;color:#94A3B8">
      <span>${esc(company)} · ${esc(title)}</span>
      <span>SkillUp Pro</span>
    </div>
  </div>`
  return el
}

export async function downloadPdf(d: DailyReportInput) {
  const node = buildReportNode(d)
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;background:#fff;z-index:-1'
  holder.appendChild(node); document.body.appendChild(holder)
  try {
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
    const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' })
    const pw = pdf.internal.pageSize.getWidth()
    const ph = pdf.internal.pageSize.getHeight()
    const margin = 24
    const imgW = pw - margin * 2
    const imgH = (canvas.height * imgW) / canvas.width
    const img = canvas.toDataURL('image/jpeg', 0.95)
    if (imgH <= ph - margin * 2) {
      pdf.addImage(img, 'JPEG', margin, margin, imgW, imgH)
    } else {
      // one page only: scale down to fit
      const fit = (ph - margin * 2) / imgH
      pdf.addImage(img, 'JPEG', margin, margin, imgW * fit, imgH * fit)
    }
    pdf.save(`skillup-${d.scope}-daily-${d.date}.pdf`)
  } finally { holder.remove() }
}

export function downloadXlsx(d: DailyReportInput) {
  const ar = d.lang === 'ar'
  const head = ar ? ['الكود', 'الاسم', 'الإدارة', 'الحضور', 'الانصراف', 'الحالة', 'تأخير (دقيقة)', 'إضافي (دقيقة)', 'إجازة', 'مهام']
    : ['Code', 'Employee', 'Department', 'Check-in', 'Check-out', 'Status', 'Late (min)', 'Overtime (min)', 'Leave', 'Tasks']
  const data = [head, ...d.rows.map((r) => [r.code, r.name, r.department, r.checkIn, r.checkOut, r.status, r.late || 0, r.overtime || 0, r.leave || '', r.tasks || ''])]
  const ws = XLSX.utils.aoa_to_sheet(data)
  ws['!cols'] = head.map(() => ({ wch: 18 }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, ar ? 'تقرير اليوم' : 'Daily report')
  XLSX.writeFile(wb, `skillup-${d.scope}-daily-${d.date}.xlsx`)
}
