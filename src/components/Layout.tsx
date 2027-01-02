import React, { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { cn, Avatar, Badge, fmtDate } from './ui'
import { supabase } from '../lib/supabase'
import { enablePush, pushEnabled, pushSupported } from '../lib/push'
import logo from '../assets/logo.jpg'
import {
  LayoutDashboard, Users, Clock, CalendarDays, Inbox, Wallet, UserPlus, Target, GraduationCap,
  CheckSquare, FolderOpen, BarChart3, Megaphone, Network, ShieldCheck, ScrollText, Settings, ClipboardCheck,
  Building2, Package, PieChart, Bell, LogOut, Menu, X, Globe, Moon, Sun, User, FileText, ClipboardList,
  MapPin, CalendarOff,
} from 'lucide-react'

type Item = { to: string; key: string; icon: any; perm?: string }

const groups: { label?: string; items: Item[] }[] = [
  { items: [
    { to: '/app/overview', key: 'nav.dashboard', icon: LayoutDashboard, perm: 'dashboard.view' },
    { to: '/app/employees', key: 'nav.employees', icon: Users, perm: 'employees.view' },
    { to: '/app/attendance', key: 'nav.attendance', icon: Clock, perm: 'attendance.view' },
    { to: '/app/leave', key: 'nav.leave', icon: CalendarDays, perm: 'leave.view' },
    { to: '/app/requests', key: 'nav.requests', icon: Inbox, perm: 'requests.view' },
    { to: '/app/missions', key: 'nav.missions', icon: MapPin, perm: 'missions.view' },
    { to: '/app/payroll', key: 'nav.payroll', icon: Wallet, perm: 'payroll.view' },
  ] },
  { items: [
    { to: '/app/recruitment', key: 'nav.recruitment', icon: UserPlus, perm: 'recruitment.view' },
    { to: '/app/onboarding', key: 'nav.onboarding', icon: ClipboardList, perm: 'employees.view' },
    { to: '/app/performance', key: 'nav.performance', icon: Target, perm: 'performance.view' },
    { to: '/app/training', key: 'nav.training', icon: GraduationCap, perm: 'training.view' },
    { to: '/app/tasks', key: 'nav.tasks', icon: CheckSquare, perm: 'tasks.view' },
    { to: '/app/documents', key: 'nav.documents', icon: FolderOpen, perm: 'documents.view' },
  ] },
  { items: [
    { to: '/app/reports', key: 'nav.reports', icon: BarChart3, perm: 'reports.view' },
    { to: '/app/announcements', key: 'nav.announcements', icon: Megaphone, perm: 'announcements.view' },
    { to: '/app/rules', key: 'rules.title', icon: Megaphone },
    { to: '/app/org', key: 'nav.org', icon: Network, perm: 'org.view' },
  ] },
  { items: [
    { to: '/app/roles', key: 'nav.roles', icon: ShieldCheck, perm: 'settings.manage' },
    { to: '/app/audit', key: 'nav.audit', icon: ScrollText, perm: 'audit.view' },
    { to: '/app/settings', key: 'nav.settings', icon: Settings, perm: 'settings.view' },
    { to: '/app/holidays', key: 'nav.holidays', icon: CalendarOff, perm: 'employees.view' },
  ] },
]
const platformGroups: { label?: string; items: Item[] }[] = [
  { items: [
    { to: '/platform', key: 'nav.overview', icon: LayoutDashboard },
    { to: '/platform/companies', key: 'nav.companies', icon: Building2 },
    { to: '/platform/plans', key: 'nav.plans', icon: Package },
    { to: '/platform/analytics', key: 'nav.analytics', icon: PieChart },
    { to: '/platform/logs', key: 'nav.audit', icon: ScrollText },
  ] },
]
const MANAGER_HIDDEN = ['/app/recruitment','/app/onboarding','/app/payroll','/app/roles','/app/audit','/app/settings','/app/holidays']
const mySpace: Item[] = [
  { to: '/app/me', key: 'nav.myProfile', icon: User },
  { to: '/app/me/attendance', key: 'nav.myAttendance', icon: Clock },
  { to: '/app/me/leave', key: 'nav.myLeave', icon: CalendarDays },
  { to: '/app/me/payslips', key: 'nav.myPayslips', icon: FileText },
  { to: '/app/me/tasks', key: 'nav.myTasks', icon: ClipboardList },
  { to: '/app/notifications', key: 'notif.title', icon: Bell },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const { profile, tenant, role, isSuper, can, signOut, lang, setLang, theme, setTheme } = useAuth()
  const { t, dir } = useI18n()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState<any[]>([])
  const [pushOn, setPushOn] = useState(false)
  const [pushMsg, setPushMsg] = useState('')
  const [showNotifs, setShowNotifs] = useState(false)
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  useEffect(() => {
    if (!profile) return
    supabase.from('notifications').select('*').or(`profile_id.is.null,profile_id.eq.${profile.id}`).order('created_at', { ascending: false }).limit(12).then(({ data }) => setNotifs(data || []))
  }, [profile])

  const isDeptMgr = ['department_manager', 'team_lead'].includes(String((role as any)?.key || ''))
  const base = isSuper ? platformGroups : groups.map((g) => ({ ...g, items: g.items.filter((i) => (!i.perm || can(i.perm)) && !(isDeptMgr && MANAGER_HIDDEN.includes(i.to))) })).filter((g) => g.items.length)
  const brand = tenant?.primary_color || '#1E3A8A'
  useEffect(() => { if (pushSupported()) pushEnabled().then(setPushOn).catch(() => {}) }, [])
  const unread = notifs.filter((n) => !n.read_at).length

  const Sidebar = (onClose?: () => void) => (
    <aside className="flex h-[100dvh] w-full flex-col grad-navy text-slate-300">
      <div className="flex items-center gap-3 px-4 py-4">
        {onClose && <button onClick={onClose} className="me-1 rounded-lg bg-white/10 p-2 text-white active:bg-white/20" aria-label="close"><X size={18} /></button>}
        <img src={logo} alt="SkillUp Pro" className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/15" />
        <div className="leading-tight">
          <p className="text-sm font-extrabold tracking-tight text-white">SkillUp Pro</p>
          <p className="text-[10px] text-slate-400">{isSuper ? t('nav.platform') : (lang === 'ar' ? tenant?.name_ar || tenant?.name : tenant?.name)}</p>
        </div>
      </div>
      <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {!isSuper && <div>
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('nav.mySpace')}</p>
          {mySpace.map((i) => <NavItem key={i.to} item={i} t={t} onGo={() => setOpen(false)} />)}
        </div>}
        {base.map((g, gi) => <div key={gi} className="space-y-0.5">{g.items.map((i) => <NavItem key={i.to} item={i} t={t} onGo={() => setOpen(false)} />)}</div>)}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2 rounded-xl bg-white/5 p-2">
          <Avatar name={profile?.full_name} size={32} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-bold text-white">{profile?.full_name}</p>
            <p className="truncate text-[10px] text-slate-400">{lang === 'ar' ? role?.name_ar : role?.name_en}</p>
          </div>
          <button onClick={async () => { await signOut(); nav('/') }} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" title={t('auth.signout')}><LogOut size={15} /></button>
        </div>
      </div>
    </aside>
  )

  return <div className="flex h-[100dvh] overflow-hidden" dir={dir}>
    <style>{`
      .no-scrollbar{scrollbar-width:none;-ms-overflow-style:none}
      .no-scrollbar::-webkit-scrollbar{display:none;width:0;height:0}
      @keyframes suDrawerIn{from{opacity:.5;transform:translateX(${dir === 'rtl' ? '100%' : '-100%'})}to{opacity:1;transform:translateX(0)}}
      .drawer-panel{animation:suDrawerIn .22s ease-out;will-change:transform}
      @media (prefers-reduced-motion: reduce){.drawer-panel{animation:none}}
    `}</style>
    <div className="hidden w-[248px] shrink-0 lg:block">{Sidebar()}</div>
    {open && <>
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />
      <div className="drawer-panel fixed inset-y-0 start-0 z-50 h-[100dvh] w-[85vw] max-w-[320px] overflow-hidden shadow-2xl lg:hidden">
        {Sidebar(() => setOpen(false))}
      </div>
    </>}
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur dark:border-white/10 dark:bg-navy-900/80">
        <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)}><Menu size={18} /></button>
        <div className="flex items-center gap-2">
          {!isSuper && tenant && <span className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white sm:flex" style={{ background: brand }}>
            {lang === 'ar' ? tenant.name_ar || tenant.name : tenant.name}
          </span>}
          {!isSuper && <Badge tone={tenant?.subscription_status === 'active' ? 'green' : 'amber'}>{t('common.' + (tenant?.subscription_status || 'trial'))}</Badge>}
        </div>
        <div className="ms-auto flex items-center gap-1.5">
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="btn-ghost px-2.5" title="Language"><Globe size={16} /><span className="text-xs font-bold">{lang === 'ar' ? 'EN' : 'ع'}</span></button>
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="btn-ghost px-2.5">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
          <div className="relative">
            <button onClick={() => setShowNotifs((s) => !s)} className="btn-ghost relative px-2.5">
              <Bell size={16} />{unread > 0 && <span className="absolute -end-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{unread}</span>}
            </button>
            {showNotifs && <div className="absolute end-0 mt-2 w-80 card p-2 shadow-lift">
              <div className="flex items-center justify-between px-2 py-1"><p className="text-xs font-bold text-slate-500">{t('notif.title')}</p>
                {unread > 0 && <button className="text-[10px] font-bold text-brand-600" onClick={async () => { const ids = notifs.filter((n) => !n.read_at).map((n) => n.id); await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids); setNotifs((s2) => s2.map((n) => ({ ...n, read_at: new Date().toISOString() }))) }}>{lang === 'ar' ? 'تعليم الكل كمقروء' : 'Mark all read'}</button>}
              </div>
              {notifs.length === 0 && <p className="px-2 py-3 text-xs text-slate-400">{t('notif.empty')}</p>}
              {notifs.map((n) => <div key={n.id} onClick={async () => { if (!n.read_at) { await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); setNotifs((s2) => s2.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x))) } }} className={`cursor-pointer rounded-lg px-2 py-2 hover:bg-slate-50 dark:hover:bg-white/5 ${n.read_at ? '' : 'bg-brand-50/50 dark:bg-white/5'}`}>
                <p className="text-xs font-semibold">{lang === 'ar' ? n.title_ar || n.title : n.title}</p>
                <p className="text-[11px] text-slate-500">{n.body}</p>
                <p className="text-[10px] text-slate-400">{fmtDate(n.created_at, lang)}</p>
              </div>)}
              <button className="mt-1 w-full rounded-lg px-2 py-1.5 text-center text-[11px] font-bold text-brand-600 hover:bg-slate-50 dark:hover:bg-white/5" onClick={() => { setShowNotifs(false); nav('/app/notifications') }}>{lang === 'ar' ? 'كل الإشعارات' : 'View all notifications'}</button>
              {pushSupported() && profile && tenant && !pushOn && <button className="mt-1 w-full rounded-lg bg-brand-600 px-2 py-1.5 text-center text-[11px] font-bold text-white hover:bg-brand-700" onClick={async () => { const r = await enablePush(profile.id, tenant.id); setPushMsg(r.message); if (r.ok) setPushOn(true) }}>{lang === 'ar' ? 'شغّل الإشعارات على الجهاز ده' : 'Turn on notifications on this device'}</button>}
              {pushOn && <p className="mt-1 px-2 text-center text-[10px] font-bold text-emerald-600">{lang === 'ar' ? 'الإشعارات شغالة على الجهاز ده' : 'Notifications are on for this device'}</p>}
              {pushMsg && !pushOn && <p className="mt-1 px-2 text-center text-[10px] text-rose-500">{pushMsg}</p>}
            </div>}
          </div>
        </div>
      </header>
      <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6 scrollbar">{children}</main>
    </div>
  </div>
}

function NavItem({ item, t, onGo }: any) {
  const Icon = item.icon
  return <NavLink to={item.to} onClick={onGo} end={item.to === '/app' || item.to === '/platform'} className={({ isActive }) => cn('flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition', isActive ? 'bg-white/12 text-white shadow-inner' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100')}>
    <Icon size={16} className="shrink-0 opacity-90" /><span className="truncate">{t(item.key)}</span>
  </NavLink>
}
