import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import type { Lang } from './i18n'

export type Profile = any
type Ctx = {
  session: any; profile: Profile | null; tenant: any | null; role: any | null
  permissions: string[]; isSuper: boolean; loading: boolean
  lang: Lang; setLang: (l: Lang) => void; theme: 'light' | 'dark'; setTheme: (t: 'light' | 'dark') => void
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  can: (p: string) => boolean
  refresh: () => Promise<void>
}
const AuthCtx = createContext<Ctx>(null as any)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [tenant, setTenant] = useState<any>(null)
  const [role, setRole] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [lang, setLangState] = useState<Lang>((localStorage.getItem('sp.lang') as Lang) || 'en')
  const [theme, setThemeState] = useState<'light' | 'dark'>((localStorage.getItem('sp.theme') as any) || 'light')

  const load = async (s: any) => {
    setSession(s)
    if (!s?.user) { setProfile(null); setTenant(null); setRole(null); setLoading(false); return }
    const { data: p } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle()
    setProfile(p || null)
    if (p?.tenant_id) {
      const [{ data: t }, { data: r }] = await Promise.all([
        supabase.from('tenants').select('*').eq('id', p.tenant_id).maybeSingle(),
        p.role_id ? supabase.from('roles').select('*').eq('id', p.role_id).maybeSingle() : Promise.resolve({ data: null } as any),
      ])
      setTenant(t || null); setRole(r || null)
      if (p.lang && !localStorage.getItem('sp.lang')) setLangState(p.lang)
    } else { setTenant(null); setRole(null) }
    setLoading(false)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { load(s) })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const setLang = (l: Lang) => { setLangState(l); localStorage.setItem('sp.lang', l); if (profile) supabase.from('profiles').update({ lang: l }).eq('id', profile.id).then(() => {}) }
  const setTheme = (t: 'light' | 'dark') => { setThemeState(t); localStorage.setItem('sp.theme', t); if (profile) supabase.from('profiles').update({ theme: t }).eq('id', profile.id).then(() => {}) }

  const permissions = useMemo(() => role?.permissions || [], [role])
  const isSuper = !!profile?.is_super_admin
  const can = (p: string) => isSuper || permissions.includes('*') || permissions.includes(p)

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error ? error.message : null
  }
  const signOut = async () => { await supabase.auth.signOut(); setProfile(null); setTenant(null) }
  const refresh = async () => { const { data } = await supabase.auth.getSession(); await load(data.session) }

  return <AuthCtx.Provider value={{ session, profile, tenant, role, permissions, isSuper, loading, lang, setLang, theme, setTheme, signIn, signOut, can, refresh }}>{children}</AuthCtx.Provider>
}
export const useAuth = () => useContext(AuthCtx)
