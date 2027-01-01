import React from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { I18nProvider } from './lib/i18n'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Employees from './pages/Employees'
import EmployeeDetail from './pages/EmployeeDetail'
import Attendance from './pages/Attendance'
import Leave from './pages/Leave'
import Requests from './pages/Requests'
import Payroll from './pages/Payroll'
import Recruitment from './pages/Recruitment'
import Performance from './pages/Performance'
import Training from './pages/Training'
import Tasks from './pages/Tasks'
import Documents from './pages/Documents'
import Announcements from './pages/Announcements'
import Notifications from './pages/Notifications'
import Missions from './pages/Missions'
import ChangePassword from './components/ChangePassword'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Roles from './pages/Roles'
import Audit from './pages/Audit'
import Org from './pages/Org'
import MySpace from './pages/MySpace'
import CompanyRules from './pages/CompanyRules'
import Holidays from './pages/Holidays'
import Platform from './pages/Platform'
import Onboarding from './pages/Onboarding'
import Careers from './pages/Careers'
import { Spinner } from './components/ui'

function Protected({ children }: { children: React.ReactNode }) {
  const { session, profile, loading, isSuper } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="grid min-h-full place-items-center"><Spinner /></div>
  if (!session) return <Navigate to="/" replace state={{ from: loc.pathname }} />
  if (!profile) return <div className="grid min-h-full place-items-center p-6 text-center text-sm text-slate-500">This account has no workspace profile yet.</div>
  if ((profile as any).must_change_password) return <ChangePassword forced />
  if (isSuper && loc.pathname.startsWith('/app')) return <Navigate to="/platform" replace />
  if (!isSuper && loc.pathname.startsWith('/platform')) return <Navigate to="/app" replace />
  return <Layout>{children}</Layout>
}

function Home() {
  const { role, loading } = useAuth()
  if (loading || !role) return <div className="grid min-h-full place-items-center"><Spinner /></div>
  const key = ((role as any)?.key as string) || ''
  const target = key === 'employee' ? '/app/me' : '/app/overview'
  return <Navigate to={target} replace />
}

export default function App() {
  const { lang, setLang, session, loading } = useAuth()
  return <I18nProvider lang={lang} setLang={setLang}>
    <Routes>
      <Route path="/" element={loading ? <div className="grid min-h-full place-items-center"><Spinner /></div> : session ? <Navigate to="/app" replace /> : <Login />} />
      <Route path="/careers" element={<Careers />} />
      <Route path="/app" element={<Protected><Home /></Protected>} />
      <Route path="/app/overview" element={<Protected><Dashboard /></Protected>} />
      <Route path="/app/employees" element={<Protected><Employees /></Protected>} />
      <Route path="/app/employees/:id" element={<Protected><EmployeeDetail /></Protected>} />
      <Route path="/app/attendance" element={<Protected><Attendance /></Protected>} />
      <Route path="/app/leave" element={<Protected><Leave /></Protected>} />
      <Route path="/app/requests" element={<Protected><Requests /></Protected>} />
      <Route path="/app/payroll" element={<Protected><Payroll /></Protected>} />
      <Route path="/app/recruitment" element={<Protected><Recruitment /></Protected>} />
      <Route path="/app/onboarding" element={<Protected><Onboarding /></Protected>} />
      <Route path="/app/performance" element={<Protected><Performance /></Protected>} />
      <Route path="/app/training" element={<Protected><Training /></Protected>} />
      <Route path="/app/tasks" element={<Protected><Tasks /></Protected>} />
      <Route path="/app/documents" element={<Protected><Documents /></Protected>} />
      <Route path="/app/announcements" element={<Protected><Announcements /></Protected>} />
      <Route path="/app/rules" element={<Protected><CompanyRules /></Protected>} />
      <Route path="/app/holidays" element={<Protected><Holidays /></Protected>} />
      <Route path="/app/notifications" element={<Protected><Notifications /></Protected>} />
      <Route path="/app/missions" element={<Protected><Missions /></Protected>} />
      <Route path="/app/reports" element={<Protected><Reports /></Protected>} />
      <Route path="/app/org" element={<Protected><Org /></Protected>} />
      <Route path="/app/roles" element={<Protected><Roles /></Protected>} />
      <Route path="/app/audit" element={<Protected><Audit /></Protected>} />
      <Route path="/app/settings" element={<Protected><Settings /></Protected>} />
      <Route path="/app/me" element={<Protected><MySpace tab="profile" /></Protected>} />
      <Route path="/app/me/attendance" element={<Protected><MySpace tab="attendance" /></Protected>} />
      <Route path="/app/me/leave" element={<Protected><MySpace tab="leave" /></Protected>} />
      <Route path="/app/me/payslips" element={<Protected><MySpace tab="payslips" /></Protected>} />
      <Route path="/app/me/tasks" element={<Protected><MySpace tab="tasks" /></Protected>} />
      <Route path="/platform" element={<Protected><Platform tab="overview" /></Protected>} />
      <Route path="/platform/companies" element={<Protected><Platform tab="companies" /></Protected>} />
      <Route path="/platform/plans" element={<Protected><Platform tab="plans" /></Protected>} />
      <Route path="/platform/analytics" element={<Protected><Platform tab="analytics" /></Protected>} />
      <Route path="/platform/logs" element={<Protected><Platform tab="logs" /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </I18nProvider>
}
