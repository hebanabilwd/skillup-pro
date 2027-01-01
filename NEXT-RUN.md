# State for the next run (1 Jan 2027, 09:46)

## Live now
- Deployed bundle: index-3tUFEl2Z.js (the last one verified working). gh-pages = this build.
- DB (Supabase project iwxtafkfgligjzrsxqjs): table `public.holidays` created with 14 Egypt-2027 rows
  (1 Jan 2027 marked holiday, Islamic days flagged estimated), column `is_workday` included,
  RLS policies holidays_read/write/update/delete using public.same_tenant(tenant_id). Verified Success.
- public/sw.js in gh-pages has push + notificationclick handlers (harmless, unused until a sender exists).

## Broken and reverted (do not ship as-is)
Commit f32ae6d ("deploy 09:40") contains the holidays feature that blanked the app:
  git checkout f32ae6d -- src/ && rm -f src/pages/Holidays.tsx   # brings it back for debugging
Files: src/pages/Holidays.tsx (new), route in App.tsx (/app/holidays), nav item in Layout.tsx
(nav.holidays key in i18n.tsx), icons.ts +CalendarOff +Info, Attendance.tsx isOff/holidayMap,
notify.ts native bridge call.
Symptom: #root empty on every route with that bundle, no visible error.
Likely suspects, in order: (1) the icon export/alias for CalendarOff in Layout (undefined component
throws "Element type is invalid" and kills the whole tree), (2) something in Holidays.tsx module init.

## Fastest way to diagnose
Add to index.html a tiny inline script: window.addEventListener('error', e => { document.title = 'ERR: ' + e.message })
and read document.title with cloud_browser execute-js after load. Removes the guesswork.

## Still owed (parent's list)
1. Holidays screen for HR + attendance/report rule (weekend Fri/Sat + holidays are not absence),
   1 Jan must show as a holiday for employee and manager too.
2. Payroll-zero banner for HR on the dashboard.
3. Full self-review of every screen (employee/manager/HR/owner) -> a written list of gaps and
   English strings leaking into the Arabic UI. Do not fix, just list.
4. Notifications: Web Push sender (VAPID keys generated in .vapid.json - public key
   BDs4G4OyyMmMSFDL7li8PUMZOBkJ4-RHKUxnMGjYqYs7JGBga8q0rKpGuCva9_NpDkFohDFNLZ4yfPmH2PuwdZU),
   FCM for Android, and the ????? notification bug (native bridge + channel skillup_app_v2 already
   written in MainActivity.java; APK not rebuilt).
