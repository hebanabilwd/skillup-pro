// One place that turns a table the user is already looking at into a file.
// Numbers come from the rows the page shows, so the file always matches the screen.
import { downloadCSV } from '../components/ui'

export type ExportArgs = {
  filename: string
  title: string
  subtitle?: string
  head: string[]
  rows: (string | number)[][]
  tenant?: any
  lang?: string
}

const esc = (v: any) => String(v ?? '')

export function exportCsv(a: ExportArgs) {
  downloadCSV(a.filename.endsWith('.csv') ? a.filename : `${a.filename}.csv`, [a.head, ...a.rows.map((r) => r.map(esc))])
}

export async function exportPdf(a: ExportArgs) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const ar = a.lang === 'ar'
  const dir = ar ? 'rtl' : 'ltr'
  const primary = a.tenant?.primary_color || '#1D4ED8'
  const secondary = a.tenant?.secondary_color || '#7C3AED'
  const logo = a.tenant?.logo_url || ''
  const node = document.createElement('div')
  node.setAttribute('dir', dir)
  node.style.cssText = `position:fixed;left:-10000px;top:0;width:900px;background:#fff;padding:28px;font-family:Cairo,Inter,Arial,sans-serif;color:#0B1220`
  const head = a.head.map((h) => `<th style="border-bottom:2px solid ${primary};padding:8px;text-align:${ar ? 'right' : 'left'};font-size:12px;color:#334155">${esc(h)}</th>`).join('')
  const body = a.rows.map((r, i) => `<tr style="background:${i % 2 ? '#F8FAFC' : '#fff'}">${r.map((c) => `<td style="border-bottom:1px solid #E2E8F0;padding:7px;font-size:11px">${esc(c)}</td>`).join('')}</tr>`).join('')
  node.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid ${secondary};padding-bottom:12px;margin-bottom:14px">
      ${logo ? `<img src="${logo}" style="height:44px;width:44px;border-radius:10px;object-fit:cover" crossorigin="anonymous" />` : ''}
      <div style="flex:1">
        <div style="font-size:18px;font-weight:800;color:${primary}">${esc(a.tenant?.name_ar && ar ? a.tenant.name_ar : a.tenant?.name || 'SkillUp Pro')}</div>
        <div style="font-size:11px;color:#64748B">${esc(a.title)}${a.subtitle ? ' · ' + esc(a.subtitle) : ''}</div>
      </div>
      <div style="font-size:10px;color:#94A3B8;text-align:${ar ? 'left' : 'right'}">${new Date().toLocaleString(ar ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo' })}</div>
    </div>
    <table style="width:100%;border-collapse:collapse"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
    <div style="margin-top:14px;font-size:9px;color:#94A3B8">SkillUp Pro · ${esc(a.rows.length)} ${ar ? 'صف' : 'rows'}</div>`
  document.body.appendChild(node)
  try {
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
    const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' })
    const pw = pdf.internal.pageSize.getWidth()
    const ph = pdf.internal.pageSize.getHeight()
    const m = 24
    const w = pw - m * 2
    const h = (canvas.height * w) / canvas.width
    const img = canvas.toDataURL('image/jpeg', 0.92)
    let y = m
    let left = h
    pdf.addImage(img, 'JPEG', m, y, w, h)
    left -= ph - m * 2
    while (left > 0) { pdf.addPage(); y = y - (ph - m * 2); pdf.addImage(img, 'JPEG', m, y, w, h); left -= ph - m * 2 }
    pdf.save(a.filename.endsWith('.pdf') ? a.filename : `${a.filename}.pdf`)
  } finally { node.remove() }
}
