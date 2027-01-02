import { supabase } from './supabase'

type Payload = { tenantId: string; profileId?: string | null; title: string; titleAr?: string; body?: string; kind?: string }

// One place that writes an in-app notification. profile_id null means "everyone in the company".
export async function notify({ tenantId, profileId = null, title, titleAr, body, kind = 'general' }: Payload) {
  if (!tenantId) return
  const { error } = await supabase.from('notifications').insert({
    tenant_id: tenantId,
    profile_id: profileId,
    title,
    title_ar: titleAr || title,
    body: body || null,
    kind,
  })
  if (error) return
  // Push to phones and closed tabs. Fire-and-forget: the in-app row is already written.
  try {
    supabase.functions.invoke('push', { body: { tenantId, profileId, title, titleAr: titleAr || title, body: body || '', url: './#/app/notifications' } }).catch(() => {})
  } catch { /* functions not deployed yet */ }
  // In the Android shell the page posts the notification natively: the text crosses the
  // bridge as a Java string, so Arabic is never decoded from bytes (that was the "?????").
  const native = typeof window !== 'undefined' ? (window as any).SkillUpNative : undefined
  if (native && typeof native.notify === 'function') {
    try { native.notify(titleAr || title, body || '') } catch { /* older shell without the bridge */ }
  }
}
