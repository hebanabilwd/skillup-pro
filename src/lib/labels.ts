// Arabic labels for the technical keys the UI would otherwise print raw.
const PERMS: Record<string, [string, string]> = {
  'dashboard.view': ['يشوف لوحة التحكم', 'View dashboard'],
  'employees.view': ['يشوف الموظفين', 'View employees'],
  'employees.manage': ['يضيف ويعدّل الموظفين', 'Add and edit employees'],
  'attendance.view': ['يشوف الحضور', 'View attendance'],
  'attendance.manage': ['يعدّل الحضور', 'Manage attendance'],
  'leave.view': ['يشوف الإجازات', 'View leave'],
  'leave.approve': ['يعتمد الإجازات', 'Approve leave'],
  'requests.view': ['يشوف الطلبات', 'View requests'],
  'requests.approve': ['يعتمد الطلبات', 'Approve requests'],
  'missions.view': ['يشوف المأموريات', 'View missions'],
  'missions.manage': ['يدير المأموريات', 'Manage missions'],
  'payroll.view': ['يشوف الرواتب', 'View payroll'],
  'payroll.manage': ['يدير الرواتب', 'Manage payroll'],
  'recruitment.view': ['يشوف التوظيف', 'View recruitment'],
  'recruitment.manage': ['يدير التوظيف', 'Manage recruitment'],
  'performance.view': ['يشوف الأداء', 'View performance'],
  'training.view': ['يشوف التدريب', 'View training'],
  'tasks.view': ['يشوف المهام', 'View tasks'],
  'documents.view': ['يشوف المستندات', 'View documents'],
  'documents.manage': ['يدير المستندات', 'Manage documents'],
  'reports.view': ['يشوف التقارير', 'View reports'],
  'announcements.view': ['يشوف الإعلانات', 'View announcements'],
  'announcements.manage': ['ينشر الإعلانات', 'Publish announcements'],
  'org.view': ['يشوف الهيكل التنظيمي', 'View org chart'],
  'settings.view': ['يشوف الإعدادات', 'View settings'],
  'settings.manage': ['يعدّل إعدادات الشركة', 'Manage company settings'],
  'audit.view': ['يشوف سجل النشاط', 'View audit log'],
  'rules.write': ['ينشر قوانين الشركة', 'Publish company rules'],
}

const ACTIONS: Record<string, [string, string]> = {
  'mission.approved': ['اعتماد مأمورية', 'Mission approved'],
  'mission.started': ['بدء مأمورية', 'Mission started'],
  'mission.submitted': ['إنهاء مأمورية', 'Mission submitted'],
  'mission.rejected': ['رفض مأمورية', 'Mission rejected'],
  'request.created': ['إنشاء طلب', 'Request created'],
  'request.approved': ['اعتماد طلب', 'Request approved'],
  'request.rejected': ['رفض طلب', 'Request rejected'],
  'password.changed': ['تغيير باسورد', 'Password changed'],
  'document.uploaded': ['رفع مستند', 'Document uploaded'],
  'department.manager_set': ['تعيين مدير قسم', 'Department manager set'],
  'calendar.day_saved': ['حفظ يوم في التقويم', 'Calendar day saved'],
  'calendar.day_removed': ['حذف يوم من التقويم', 'Calendar day removed'],
  'attendance.approved': ['اعتماد تصحيح حضور', 'Attendance correction approved'],
  'attendance.rejected': ['رفض تصحيح حضور', 'Attendance correction rejected'],
  'user.password_reset': ['إعادة تعيين باسورد', 'Password reset'],
  'user.email_changed': ['تعديل إيميل الأدمن', 'Admin email changed'],
  'tenant.created': ['إنشاء شركة', 'Company created'],
  'tenant.deleted': ['حذف شركة', 'Company deleted'],
  'tenant.suspended': ['إيقاف شركة', 'Company suspended'],
  'tenant.active': ['تنشيط شركة', 'Company activated'],
  'backup.downloaded': ['تنزيل نسخة احتياطية', 'Backup downloaded'],
}

const ENTITIES: Record<string, [string, string]> = {
  missions: ['المأموريات', 'Missions'],
  requests: ['الطلبات', 'Requests'],
  documents: ['المستندات', 'Documents'],
  profiles: ['الحسابات', 'Accounts'],
  employees: ['الموظفين', 'Employees'],
  departments: ['الإدارات', 'Departments'],
  attendance: ['الحضور', 'Attendance'],
  attendance_corrections: ['تصحيحات الحضور', 'Attendance corrections'],
  payroll_runs: ['مسيرات الرواتب', 'Payroll runs'],
  company_rules: ['قوانين الشركة', 'Company rules'],
  holidays: ['الأعياد والعطلات', 'Holidays'],
  roles: ['الأدوار', 'Roles'],
  announcements: ['الإعلانات', 'Announcements'],
  leave_balances: ['أرصدة الإجازات', 'Leave balances'],
}

const DETAILS: [RegExp, string][] = [
  [/^password changed by the user$/i, 'تم تغيير الباسورد بواسطة المستخدم'],
  [/^leave request$/i, 'طلب إجازة'],
  [/^permission request$/i, 'طلب إذن'],
  [/^mission request$/i, 'طلب مأمورية'],
  [/^advance request$/i, 'طلب سلفة'],
  [/^correction (.+)$/i, 'تصحيح حضور $1'],
  [/^(\d+) (?:rows?|employees?) imported$/i, 'استيراد $1 موظف'],
]

// Only the display changes: the row in the database keeps exactly what was written.
export const detailLabel = (d: string, lang: string) => {
  if (lang !== 'ar' || !d) return d || ''
  for (const [re, ar] of DETAILS) { const m = d.match(re); if (m) return ar.replace('$1', m[1] || '') }
  return d
}

// Review cycles are created with English names like "H2 2026 Performance Review".
export const cycleLabel = (name: string, lang: string) => {
  if (lang !== 'ar' || !name) return name || ''
  const m = name.match(/^H([12])\s+(\d{4})\s+Performance Review$/i)
  if (m) return `تقييم الأداء — النصف ${m[1] === '1' ? 'الأول' : 'الثاني'} ${m[2]}`
  return name
}

export const entityLabel = (k: string, lang: string) => { const m = ENTITIES[k]; return m ? (lang === 'ar' ? m[0] : m[1]) : k }
const MODULES: Record<string, [string, string]> = {
  employees: ['الموظفون', 'Employees'], attendance: ['الحضور', 'Attendance'], leave: ['الإجازات', 'Leave'],
  requests: ['الطلبات', 'Requests'], payroll: ['الرواتب', 'Payroll'], recruitment: ['التوظيف', 'Recruitment'],
  performance: ['الأداء', 'Performance'], training: ['التدريب', 'Training'], tasks: ['المهام', 'Tasks'],
  documents: ['المستندات', 'Documents'], reports: ['التقارير', 'Reports'], announcements: ['الإعلانات', 'Announcements'],
  org: ['الهيكل التنظيمي', 'Org chart'], missions: ['المأموريات', 'Missions'], settings: ['الإعدادات', 'Settings'],
}
export const moduleLabel = (k: string, lang: string) => { const m = MODULES[k]; return m ? (lang === 'ar' ? m[0] : m[1]) : k }

export const permLabel = (k: string, lang: string) => { const m = PERMS[k]; return m ? (lang === 'ar' ? m[0] : m[1]) : k }
export const actionLabel = (k: string, lang: string) => { const m = ACTIONS[k]; return m ? (lang === 'ar' ? m[0] : m[1]) : k }
