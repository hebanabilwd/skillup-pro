import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Card, CardHead, Field, Input, useToast } from './ui'
import { KeyRound, ShieldCheck } from 'lucide-react'

export default function ChangePassword({ forced = false }: { forced?: boolean }) {
  const { profile, refresh, signOut } = useAuth()
  const { lang } = useI18n()
  const toast = useToast()
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false)
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  const rules = [pw.length >= 10, /[A-Z]/.test(pw), /[a-z]/.test(pw), /[0-9]/.test(pw), /[^A-Za-z0-9]/.test(pw)]
  const ok = rules.every(Boolean) && pw === pw2

  async function save() {
    if (!ok) return
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) { setBusy(false); return toast(error.message, 'err') }
    await supabase.rpc('clear_must_change')
    await supabase.from('audit_logs').insert({ tenant_id: profile?.tenant_id || null, actor_id: profile?.id, actor_name: profile?.full_name || '', action: 'password.changed', entity: 'profiles', entity_id: profile?.id, detail: 'Password changed by the user' })
    setBusy(false); setPw(''); setPw2(''); setDone(true); refresh()
    toast(L('تم تغيير الباسورد', 'Password changed'))
  }

  const body = <div className="grid gap-3 px-5 pb-5 sm:max-w-md">
    <Field label={L('الباسورد الجديد', 'New password')}><Input type="password" value={pw} onChange={(e: any) => setPw(e.target.value)} placeholder="••••••••••" /></Field>
    <Field label={L('تأكيد الباسورد', 'Confirm password')}><Input type="password" value={pw2} onChange={(e: any) => setPw2(e.target.value)} placeholder="••••••••••" /></Field>
    <ul className="space-y-1 text-[11px]">
      {[[rules[0], L('١٠ حروف على الأقل', 'At least 10 characters')], [rules[1], L('حرف كبير', 'An uppercase letter')], [rules[2], L('حرف صغير', 'A lowercase letter')], [rules[3], L('رقم', 'A number')], [rules[4], L('رمز', 'A symbol')], [pw.length > 0 && pw === pw2, L('التأكيد مطابق', 'Confirmation matches')]].map(([pass, label]: any, i) => <li key={i} className={pass ? 'text-emerald-600' : 'text-slate-400'}>{pass ? '✓' : '•'} {label}</li>)}
    </ul>
    <button onClick={save} disabled={!ok || busy} className="btn-primary w-full"><KeyRound size={15} />{busy ? L('جاري الحفظ...', 'Saving...') : L('تغيير الباسورد', 'Change password')}</button>
    {done && <p className="text-[11px] font-semibold text-emerald-600">{L('تم. الباسورد الجديد شغال من دلوقتي.', 'Done. Your new password is active.')}</p>}
  </div>

  if (forced) return <div className="grid min-h-full place-items-center bg-slate-50 p-4 dark:bg-navy-900">
    <Card className="w-full max-w-lg">
      <CardHead title={L('لازم تغيّر الباسورد الأول', 'Change your password first')} sub={L('الباسورد اللي دخلت بيه مؤقت. اختار باسورد خاص بيك قبل ما تكمّل.', 'The password you signed in with is temporary. Set your own before continuing.')} />
      {body}
      <div className="border-t border-slate-100 px-5 py-3 text-end dark:border-white/10"><button onClick={async () => { await signOut() }} className="text-[11px] font-semibold text-slate-500">{L('تسجيل الخروج', 'Sign out')}</button></div>
    </Card>
  </div>

  return <Card><CardHead title={L('الأمان والباسورد', 'Security & password')} sub={L('غيّر باسورد حسابك في أي وقت', 'Change your account password at any time')} right={<ShieldCheck size={16} className="text-emerald-500" />} />{body}</Card>
}
