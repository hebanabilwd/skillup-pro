import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import logo from '../assets/logo.jpg'
import { Globe, Lock, Mail, ArrowRight, ShieldCheck, Users, Sparkles } from 'lucide-react'

const demos = [
  { email: 'owner@skillup.pro', en: 'Platform owner', ar: 'مالك المنصة' },
  { email: 'hr@isg-arias.com', en: 'Company admin (ISG)', ar: 'مدير الشركة (ISG)' },
  { email: 'ceo@isg-arias.com', en: 'Executive — view only', ar: 'مدير عام — اطلاع فقط' },
  { email: 'manager@isg-arias.com', en: 'Department manager', ar: 'مدير إدارة' },
  { email: 'employee@isg-arias.com', en: 'Employee', ar: 'موظف' },
  { email: 'finance@isg-arias.com', en: 'Finance manager', ar: 'مدير مالي' },
]

export default function Login() {
  const { signIn, lang, setLang } = useAuth()
  const { t, dir } = useI18n()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e?: React.FormEvent, e2?: string) => {
    e?.preventDefault()
    setBusy(true); setErr('')
    const mail = e2 || email
    const pass = e2 ? 'SkillUp2026!' : password
    const error = await signIn(mail, pass)
    setBusy(false)
    if (error) { setErr(t('auth.error')); return }
    nav('/app', { replace: true })
  }

  return <div className="flex min-h-full flex-col lg:flex-row" dir={dir}>
    <div className="relative flex flex-1 flex-col justify-between overflow-hidden grad-navy p-8 text-white lg:p-12">
      <div className="absolute -end-24 -top-24 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="absolute -bottom-24 -start-24 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative flex items-center gap-3">
        <img src={logo} alt="SkillUp Pro" className="h-12 w-12 rounded-2xl object-cover ring-1 ring-white/20" />
        <div>
          <p className="text-lg font-extrabold tracking-tight">SkillUp Pro</p>
          <p className="text-[11px] text-slate-400">{t('app.tagline')}</p>
        </div>
      </div>
      <div className="relative my-10 max-w-lg">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{lang === 'ar' ? 'منصة واحدة لكل شركة.' : 'One platform. Every company.'}</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{lang === 'ar'
          ? 'نظام موارد بشرية متعدد الشركات: موظفون، حضور، إجازات، رواتب، توظيف وأداء — مع عزل كامل لبيانات كل شركة.'
          : 'Multi-tenant HR: employees, attendance, leave, payroll, recruitment and performance — with every company\'s data isolated at the database level.'}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[{ i: <ShieldCheck size={16} />, en: 'Row-level isolation', ar: 'عزل على مستوى الصفوف' },
            { i: <Users size={16} />, en: 'Roles & permissions', ar: 'أدوار وصلاحيات' },
            { i: <Sparkles size={16} />, en: 'Arabic & English', ar: 'عربي وإنجليزي' }].map((f, k) =>
            <div key={k} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="mb-1.5 text-cyan-300">{f.i}</div>
              <p className="text-[11px] font-semibold text-slate-200">{lang === 'ar' ? f.ar : f.en}</p>
            </div>)}
        </div>
      </div>
      <p className="relative text-[11px] text-slate-500">© 2027 SkillUp Pro. {lang === 'ar' ? 'كل الحقوق محفوظة.' : 'All rights reserved.'}</p>
    </div>

    <div className="flex flex-1 items-center justify-center bg-slate-50 p-6 dark:bg-navy-900">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold">{t('auth.welcome')}</h2>
            <p className="text-xs text-slate-500">{t('auth.sub')}</p>
          </div>
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="btn-ghost px-2.5 text-xs"><Globe size={14} />{lang === 'ar' ? 'EN' : 'ع'}</button>
        </div>
        <form onSubmit={submit} className="card space-y-3 p-5">
          <label className="block">
            <span className="label">{t('auth.email')}</span>
            <div className="relative"><Mail size={15} className="absolute start-3 top-2.5 text-slate-400" />
              <input className="input ps-9" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required /></div>
          </label>
          <label className="block">
            <span className="label">{t('auth.password')}</span>
            <div className="relative"><Lock size={15} className="absolute start-3 top-2.5 text-slate-400" />
              <input className="input ps-9" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required /></div>
          </label>
          {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">{err}</p>}
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-1.5 text-slate-500"><input type="checkbox" defaultChecked className="rounded border-slate-300" />{t('auth.remember')}</label>
            <span className="text-slate-400">{t('auth.forgot')}</span>
          </div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? t('common.loading') : t('auth.signin')}<ArrowRight size={15} className="rtl:rotate-180" /></button>
        </form>
        <div className="mt-5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{t('auth.demo')}</p>
          <div className="space-y-1.5">
            {demos.map((d) => <button key={d.email} onClick={() => submit(undefined, d.email)} disabled={busy}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-start text-xs transition hover:border-brand-500 hover:shadow-sm dark:border-white/10 dark:bg-navy-800">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{lang === 'ar' ? d.ar : d.en}</span>
              <span className="text-[10px] text-slate-400">{d.email}</span>
            </button>)}
          </div>
          <p className="mt-2 text-[10px] text-slate-400">{lang === 'ar' ? 'كلمة المرور لكل الحسابات: SkillUp2026!' : 'Password for every demo account: SkillUp2026!'}</p>
        </div>
      </div>
    </div>
  </div>
}
