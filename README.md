# SkillUp Pro

Multi-tenant HR platform. One deployment, many companies, each with its own workspace, staff, policies and branding. Arabic and English, RTL and LTR, per user.

Live demo: https://hebanabilwd.github.io/skillup-pro/

## What is real here

- **Database:** PostgreSQL on Supabase (free plan). 28 tables: tenants, plans, profiles, roles, branches, departments, employees, attendance, leave types and balances, requests and approval steps, payroll runs and lines, vacancies, candidates, interviews, review cycles, reviews, trainings and participants, tasks and comments, documents, announcements and reads, notifications, audit logs, support requests.
- **Tenant isolation:** enforced in the database with row-level security on every tenant table (`tenant_id = auth.tenant()`), not in the interface. A second demo company exists specifically so isolation can be tested.
- **Authentication:** Supabase Auth, email and password, JWT session. Role and permissions are read from `roles.permissions` and drive both the navigation and the actions.
- **Persistence:** every list, statistic and form writes to and reads from Postgres. There is no mock data layer in the app.
- **Cross-module behaviour:** approving a leave request updates the employee's balance and writes an audit entry; running payroll computes insurance and tax from the company's policy settings and stores a line per employee; hiring a candidate creates an employee record.

## Run locally

```bash
npm install
npm run dev
```

The Supabase URL and publishable key are in `src/lib/supabase.ts`. They are safe in a browser: the publishable key can only do what row-level security allows.

Build and preview:

```bash
npm run build
npm run preview
```

## Deploy

The site is a static build (Vite), so it deploys anywhere:

- **GitHub Pages** (what the demo uses): `npm run build`, then publish `dist/` to the `gh-pages` branch. Routing is hash-based, so no server rewrites are needed.
- **Netlify / Vercel / Cloudflare Pages:** build command `npm run build`, publish directory `dist`. If you deploy at a domain root, set `base: '/'` in `vite.config.ts`.

## Accounts

There are no public demo logins in this repository. Access is created per company:

- **Platform owner** — one account, created manually in Supabase Auth and linked to the `platform` profile with `is_super_admin = true`. It sees company-level counts only, never employee rows.
- **Company accounts** — when the platform owner creates a company from `/platform/companies`, the same screen creates that company's admin sign-in (name, email, password) and shows the credentials once.
- **Employees** — imported employees get a placeholder address `emp<code>@isg-arias.local` until HR replaces it with a real address. A placeholder address cannot sign in.

Passwords are stored only in the password vault and in Supabase Auth (hashed). Nothing here lists them.

## Backups and restore

The free Supabase plan has no automatic daily backups, so backups are explicit:

- **Manual, from the app:** sign in as the platform owner, open **Platform → Overview**, and press **Download backup now**. It downloads a JSON file with every table that holds business data (companies, departments, employees, profiles, roles, attendance, requests, leave balances, payroll runs and lines, documents, tasks, announcements, audit log). The download is recorded in the audit log.
- **What it does not include:** file bytes in Storage (`employee-docs`), and the auth users' password hashes. Uploaded documents keep their path in the JSON, so the files can be re-downloaded from Storage separately.
- **Daily:** to run it on a schedule, a free GitHub Actions workflow on a private runner or a scheduled job on any machine can call the same RPC with a platform-owner session. That part is not set up in this repository.

### Restore

1. Create an empty Supabase project, run the schema SQL, then set the app's `SUPABASE_URL` and key.
2. Insert rows back in dependency order: `tenants`, `departments`, `roles`, `employees`, `profiles`, then the transactional tables (`attendance`, `requests`, `leave_balances`, `payroll_runs`, `payroll_lines`, `documents`, `tasks`, `announcements`, `audit_logs`).
3. Auth users cannot be restored from the JSON (passwords are hashed by Supabase). Re-create them, or use the platform's reset-password action to issue a temporary password per admin, and HR can re-issue employee accounts from each employee's **Login account** tab.
4. Upload document files back to the `employee-docs` bucket at the `storage_path` recorded in the JSON.

## Project layout

```
src/lib/         supabase client, auth context, i18n dictionary
src/components/  app shell (sidebar, topbar, notifications) and UI kit
src/pages/       one file per module
sql/             the schema and the row-level-security policies as applied
```

## Before selling this

- Turn email confirmation back on in Supabase Auth (it is off so the demo logins work instantly).
- Move payroll and salary columns behind column-level privileges, not only row-level policies.
- Add rate limiting and server-side validation on writes (Supabase Edge Functions or a small API).
- Real file storage for documents and logos (Supabase Storage) instead of metadata-only records.
- Subscription billing, and a hard tenant-switch guard for platform admins.

## Known limits

- Document uploads store metadata only; no file bytes are uploaded yet.
- Payroll uses a simple configurable insurance/tax model, not an Egyptian tax engine.
- The public career page and email notifications are not built.
