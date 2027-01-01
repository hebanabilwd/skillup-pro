import { supabase } from './supabase'

type Payload = { tenantId: string; profileId?: string | null; title: string; titleAr?: string; body?: string; kind?: string }

// One place that writes an in-app notification. profile_id null means "everyone in the company".
export async function notify({ tenantId, profileId = null, title, titleAr, body, kind = 'general' }: Payload) {
  if (!tenantId) return
  await supabase.from('notifications').insert({
    tenant_id: tenantId,
    profile_id: profileId,
    title,
    title_ar: titleAr || title,
    body: body || null,
    kind,
  })
}
