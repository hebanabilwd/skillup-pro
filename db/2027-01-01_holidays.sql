-- Official holidays + the weekly rest days, so a day nobody works is never counted as absence.
create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  day date not null,
  name_ar text not null,
  name_en text,
  estimated boolean not null default false,
  is_workday boolean not null default false, -- true = HR says this day IS a working day (beats the weekend rule)
  created_at timestamptz not null default now(),
  unique (tenant_id, day)
);

alter table public.holidays enable row level security;

drop policy if exists holidays_read on public.holidays;
create policy holidays_read on public.holidays for select using (tenant_id is null or tenant_id = public.current_tenant_id());

drop policy if exists holidays_write on public.holidays;
create policy holidays_write on public.holidays for all using (tenant_id = public.current_tenant_id()) with check (tenant_id = public.current_tenant_id());

-- Egypt, 2027. Fixed national days are certain; the Islamic ones follow the moon sighting,
-- so they are stored as estimates and HR can edit the date.
insert into public.holidays (tenant_id, day, name_ar, name_en, estimated) values
  ('20000000-0000-0000-0000-000000000001','2027-01-01','رأس السنة الميلادية','New Year''s Day',false),
  ('20000000-0000-0000-0000-000000000001','2027-01-07','عيد الميلاد المجيد','Coptic Christmas',false),
  ('20000000-0000-0000-0000-000000000001','2027-01-25','عيد الشرطة وثورة ٢٥ يناير','Police Day & January 25 Revolution',false),
  ('20000000-0000-0000-0000-000000000001','2027-03-20','عيد الفطر (تقديري)','Eid al-Fitr (estimated)',true),
  ('20000000-0000-0000-0000-000000000001','2027-03-21','إجازة عيد الفطر (تقديري)','Eid al-Fitr holiday (estimated)',true),
  ('20000000-0000-0000-0000-000000000001','2027-04-25','عيد تحرير سيناء','Sinai Liberation Day',false),
  ('20000000-0000-0000-0000-000000000001','2027-05-01','عيد العمال','Labour Day',false),
  ('20000000-0000-0000-0000-000000000001','2027-05-02','عيد القيامة (الشرقي)','Coptic Easter',false),
  ('20000000-0000-0000-0000-000000000001','2027-05-03','شم النسيم','Sham El Nessim',false),
  ('20000000-0000-0000-0000-000000000001','2027-05-27','وقفة عرفات وعيد الأضحى (تقديري)','Arafat & Eid al-Adha (estimated)',true),
  ('20000000-0000-0000-0000-000000000001','2027-05-28','إجازة عيد الأضحى (تقديري)','Eid al-Adha holiday (estimated)',true),
  ('20000000-0000-0000-0000-000000000001','2027-06-30','عيد ثورة ٣٠ يونيو','June 30 Revolution',false),
  ('20000000-0000-0000-0000-000000000001','2027-07-23','عيد ثورة ٢٣ يوليو','July 23 Revolution',false),
  ('20000000-0000-0000-0000-000000000001','2027-10-06','عيد القوات المسلحة','Armed Forces Day',false)
on conflict (tenant_id, day) do update set name_ar = excluded.name_ar, name_en = excluded.name_en, estimated = excluded.estimated;
