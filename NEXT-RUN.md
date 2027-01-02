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

## Videos (2 Jan)
- `video/make_walkthrough.py` builds a screencast-style walkthrough: per scene a real screenshot,
  slow push-in, yellow highlight ring on the described control, navy/violet lower-third bottom-left,
  clean subtitle (Noto Sans Arabic via raqm). Frames are piped to ffmpeg; render in two halves
  (FROM=0 TO=5 then FROM=5 TO=9) with the same work dir, because one call cannot exceed ~115s.
- HR video: `video/hr-spec.json` + the 9 narration WAVs in /downloads (1-0736f5aa.wav ... 9-2fe2b1d4.wav).
  Output /downloads/skillup-hr-v2.mp4 (55s, 1920x1080). Awaiting the user's verdict on rhythm/labels.
- Remaining three videos (employee, department manager, platform owner) need screenshots captured while
  signed in as each role; scripts are in VIDEO-SCRIPTS.md.

## Open
- APK v1.2 (versionCode 2) is BUILT at android/build/aligned.apk, UNSIGNED. Signing needs the keystore
  password via `tools vault write-file --name "SkillUp Pro APK signing keystore"` (user approval pending).
  Try once per run; do not report each refusal.
- Reporting lines are now populated (2 Jan): every one of the 17 departments has manager_id set to its first
  employee by code (Heba approved applying the default), and 36 of 53 employees point at their department
  manager; the 17 department managers themselves have no manager above them. HR can change any of them from
  "تعيين مدير للقسم" in the requests page. Note: two different employees are both named هبة نبيل
  (one in التسويق, one in الموارد البشرية / hr@isg-arias.com).
- Job descriptions and the company tagline stay English until HR writes them.
- Arabic UI is complete: statusLabel / permLabel / actionLabel / entityLabel / detailLabel / cycleLabel in
  src/lib/labels.ts cover the technical keys; only data (names, emails, department English names) stays Latin.
