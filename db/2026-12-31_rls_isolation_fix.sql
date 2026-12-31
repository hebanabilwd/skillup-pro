-- Tenant isolation hardening (applied 2026-12-31)
-- Before: any self-signed-up user could insert a profiles row with another tenant's id
-- and read that tenant's rows through the REST API. Verified, then fixed, then re-verified.

-- 1) profiles: only the platform owner or the tenant's HR can create a profile
drop policy if exists profile_insert on public.profiles;
create policy profile_insert on public.profiles for insert with check (
  public.is_super() or (tenant_id = public.auth_tenant() and public.has_perm('employees.manage'))
);

-- 2) profiles: self-update allowed, but tenant / role / employee link are guarded
drop policy if exists profile_update_self on public.profiles;
create policy profile_update_self on public.profiles for update using (id = auth.uid() or public.is_super())
  with check (id = auth.uid() or public.is_super());
create or replace function public.profiles_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_super() then return new; end if;
  if new.tenant_id is distinct from old.tenant_id then raise exception 'tenant_id is immutable'; end if;
  if new.role_id is distinct from old.role_id and not public.has_perm('employees.manage') then
    raise exception 'role change not allowed';
  end if;
  if new.employee_id is distinct from old.employee_id and not public.has_perm('employees.manage') then
    raise exception 'employee link change not allowed';
  end if;
  return new;
end $$;
drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- 3) employees: own row, or employees.view for the company
drop policy if exists tenant_read on public.employees;
create policy tenant_read on public.employees for select using (
  public.is_super() or (tenant_id = public.auth_tenant() and (public.has_perm('employees.view') or id = public.my_employee_id()))
);

-- 4) documents: own documents, or documents.view for the company
drop policy if exists tenant_read on public.documents;
create policy tenant_read on public.documents for select using (
  public.is_super() or (tenant_id = public.auth_tenant() and (public.has_perm('documents.view') or employee_id = public.my_employee_id()))
);

-- 5) profiles read: self, or people who can view employees
drop policy if exists profile_self on public.profiles;
create policy profile_self on public.profiles for select using (
  id = auth.uid() or public.is_super() or (tenant_id = public.auth_tenant() and public.has_perm('employees.view'))
);
