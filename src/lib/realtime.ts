import { useEffect } from 'react'
import { supabase } from './supabase'

/**
 * Live updates over Supabase Realtime (free tier).
 * Every page that shows rows subscribes to the tables it reads; when another
 * device (web or the Android app) writes, the open page refetches.
 */
export function useRealtime(tables: string[], onChange: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled || !tables.length) return
    const key = 'su-' + tables.join('-') + '-' + Math.random().toString(36).slice(2, 8)
    let timer: any = null
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => onChange(), 400) }
    const channel = supabase.channel(key)
    for (const t of tables) channel.on('postgres_changes' as any, { event: '*', schema: 'public', table: t }, bump)
    channel.subscribe()
    return () => { clearTimeout(timer); supabase.removeChannel(channel) }
  }, [tables.join(','), enabled])
}
