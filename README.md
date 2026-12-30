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

## Demo accounts

All use the password `SkillUp2026!`

| Email | Role |
| --- | --- |
| owner@skillup.pro | Platform owner (Super Admin) |
| hr@isg-arias.com | Company owner / HR director at ISG \| ARIAS EGYPT |
| manager@isg-arias.com | Department manager (approvals, team) |
| employee@isg-arias.com | Employee self-service |
| finance@isg-arias.com | Finance manager (payroll) |
| admin@nilepharma.com | Company admin of a second tenant (isolation check) |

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
