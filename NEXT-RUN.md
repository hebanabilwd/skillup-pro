# State — 1 Jan 2027, 17:35

Live: https://hebanabilwd.github.io/skillup-pro/ (gh-pages), repo hebanabilwd/skillup-pro.
Deploy with `bash deploy.sh` (build 5-40s, Pages CDN keeps old index.html ~10 min: verify with ?v=rand).
Supabase project iwxtafkfgligjzrsxqjs. Build the APK with `bash android/build-apk.sh` (needs KS_PASS_FILE).

## Done and verified live today
- Exports: branded Excel/CSV + PDF on requests/leave, missions, attendance (daily + monthly), leave balances;
  request filters (employee/department/type/date) and the export follows the filtered rows.
- Holidays: `public.holidays` (tenant, day, name_ar, name_en, estimated, is_workday) + grants + RLS via
  same_tenant(); 14 Egypt-2027 rows, 1 Jan = holiday; HR screen /app/holidays (add/edit/delete);
  attendance + reports treat holidays and Fri/Sat as days off, never absence.
- Dashboard banner when payroll has no run / zero net.
- Heba's profile linked to employee 900 (HR dept), leave balances for 2027 created (38 days total).
  profiles_guard trigger must be disabled around a profiles.employee_id change.
- Arabic labels: statuses (statusLabel), permissions (permLabel), audit actions (actionLabel),
  audit entities (entityLabel), audit detail strings at render time (detailLabel), job titles (job_title_ar),
  employment type + national id on MySpace; department name_ar filled for IT / Marketing / Marketing Manager / HR.
- Missions: employee search box. Documents: Arabic categories, category chips, upload verified end to end.
- Org: manager badge "مدير الإدارة" + "مدير + N موظف" (only shows for departments with manager_id set).
- Fixed: white screen caused by CalendarOff used in Layout without import; added dist/404.html.

## Open
- APK v1.2 (versionCode 2) is BUILT at android/build/aligned.apk, UNSIGNED. Signing needs the keystore
  password via `tools vault write-file --name "SkillUp Pro APK signing keystore"` (user approval pending).
  Try once per run; do not report each refusal.
- employees.manager_id is empty for all 53 employees: no reporting lines. HR must set department managers
  from "تعيين مدير للقسم" in the requests page.
- Job descriptions and the company tagline stay English until HR writes them.
