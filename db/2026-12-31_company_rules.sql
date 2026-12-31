-- «قوانين وقرارات الشركة» — DRAFT, not yet applied.
-- Apply in the Supabase SQL editor, then verify with the checks at the bottom.
-- Column names for notifications/tenants were read from the working app code
-- (src/lib/notify.ts, src/pages/Requests.tsx, src/pages/Settings.tsx).

create table if not exists public.company_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null,
  title_ar text,
  body text,
  body_ar text,
  attachment_path text,
  attachment_name text,
  published_by uuid references public.profiles(id),
  published_at timestamptz not null default now(),
  banner_days int,                      -- null = use tenants.settings.rules_banner_days (default 5)
  created_at timestamptz not null default now()
);
create index if not exists company_rules_tenant_pub_idx
  on public.company_rules (tenant_id, published_at desc);

create table if not exists public.company_rule_reads (
  rule_id uuid not null references public.company_rules(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (rule_id, profile_id)
);

grant select, insert, update, delete on public.company_rules to authenticated;
grant select, insert, update, delete on public.company_rule_reads to authenticated;

alter table public.company_rules enable row level security;
alter table public.company_rule_reads enable row level security;

-- helper: is the caller a member of this tenant, and can they publish?
create or replace function public.same_tenant(p_tenant uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.tenant_id = p_tenant);
$$;

create or replace function public.can_publish_rules(p_tenant uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    join public.roles r on r.id = p.role_id
    where p.id = auth.uid()
      and p.tenant_id = p_tenant
      and (r.key = 'company_owner' or 'announcements.manage' = any(r.permissions))
  );
$$;

-- rules: everyone in the tenant reads; only owner / HR (announcements.manage) writes
drop policy if exists rules_read on public.company_rules;
create policy rules_read on public.company_rules
  for select to authenticated using (public.same_tenant(tenant_id));

drop policy if exists rules_insert on public.company_rules;
create policy rules_insert on public.company_rules
  for insert to authenticated with check (public.can_publish_rules(tenant_id));

drop policy if exists rules_update on public.company_rules;
create policy rules_update on public.company_rules
  for update to authenticated
  using (public.can_publish_rules(tenant_id))
  with check (public.can_publish_rules(tenant_id));

drop policy if exists rules_delete on public.company_rules;
create policy rules_delete on public.company_rules
  for delete to authenticated using (public.can_publish_rules(tenant_id));

-- reads: an employee sees and writes only their own read state
drop policy if exists rule_reads_select on public.company_rule_reads;
create policy rule_reads_select on public.company_rule_reads
  for select to authenticated using (
    profile_id = auth.uid()
    or exists (select 1 from public.company_rules r
               where r.id = rule_id and public.can_publish_rules(r.tenant_id))
  );

drop policy if exists rule_reads_insert on public.company_rule_reads;
create policy rule_reads_insert on public.company_rule_reads
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists rule_reads_update on public.company_rule_reads;
create policy rule_reads_update on public.company_rule_reads
  for update to authenticated using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- notification fan-out: one broadcast row per published rule (profile_id null = everyone in tenant)
create or replace function public.notify_company_rule()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (tenant_id, profile_id, title, title_ar, body, kind, created_at)
  values (new.tenant_id, null,
          coalesce(nullif(new.title, ''), 'New company policy'),
          coalesce(nullif(new.title_ar, ''), new.title),
          left(coalesce(new.body_ar, new.body, ''), 180),
          'announcement', now());
  return new;
end $$;

drop trigger if exists company_rule_notify on public.company_rules;
create trigger company_rule_notify after insert on public.company_rules
  for each row execute function public.notify_company_rule();

-- verify after applying:
--   select count(*) from public.company_rules;                    -- 0
--   select relrowsecurity from pg_class where relname='company_rules';  -- t
--   insert a rule as HR -> expect 1 notification row with profile_id null
--   select as employee -> expect to read the rule, not to insert one
