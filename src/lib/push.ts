import { supabase } from './supabase'

// Web Push: the browser's push service wakes the service worker even when the tab is closed.
// The public key is the VAPID pair generated for this deployment; the private half lives only
// in the Supabase Edge Function that sends the notifications.
export const VAPID_PUBLIC_KEY = 'BKv2yTsIlu0RL5EtP_TLRedt-pAKlIDd7ecFt0ZAxZGBaQxzMYLYvWBmW4EY4tRF4j2poOGHCmAx9n-8CZAeos0'

const b64ToBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const pushPermission = () =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission

// Ask for permission (must be called from a click) and store the subscription for this profile.
export async function enablePush(profileId: string, tenantId: string): Promise<{ ok: boolean; message: string }> {
  if (!pushSupported()) return { ok: false, message: 'المتصفح أو التطبيق مش بيدعم الإشعارات' }
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return { ok: false, message: 'الإشعارات مرفوضة من إعدادات المتصفح' }
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY),
    })
  }
  const json: any = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert({
    profile_id: profileId,
    tenant_id: tenantId,
    endpoint: json.endpoint,
    p256dh: json.keys?.p256dh || null,
    auth: json.keys?.auth || null,
    user_agent: navigator.userAgent.slice(0, 200),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' })
  if (error) return { ok: false, message: error.message }
  return { ok: true, message: 'الإشعارات شغالة على الجهاز ده' }
}

export async function pushEnabled(): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== 'granted') return false
  const reg = await navigator.serviceWorker.ready
  return !!(await reg.pushManager.getSubscription())
}
