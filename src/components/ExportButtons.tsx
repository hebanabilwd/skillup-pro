import React, { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { exportCsv, exportPdf } from '../lib/export'
import type { ExportArgs } from '../lib/export'
import { useToast } from './ui'

export default function ExportButtons({ args, lang }: { args: () => ExportArgs; lang: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  return <div className="flex gap-2">
    <button onClick={() => { const a = args(); if (!a.rows.length) return toast(L('مفيش بيانات تتصدّر', 'Nothing to export'), 'err'); exportCsv(a) }} className="btn-outline text-xs"><Download size={14} />{L('تصدير Excel/CSV', 'Export Excel/CSV')}</button>
    <button disabled={busy} onClick={async () => { const a = args(); if (!a.rows.length) return toast(L('مفيش بيانات تتصدّر', 'Nothing to export'), 'err'); setBusy(true); try { await exportPdf(a); toast(L('اتعمل ملف PDF', 'PDF created')) } catch (e: any) { toast(e.message || 'PDF failed', 'err') } finally { setBusy(false) } }} className="btn-outline text-xs"><FileText size={14} />{busy ? L('بيتعمل…', 'Building…') : L('تصدير PDF', 'Export PDF')}</button>
  </div>
}
