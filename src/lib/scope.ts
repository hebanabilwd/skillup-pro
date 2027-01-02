import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'

// A department manager only sees the people in the departments they manage.
// HR, the company owner and the platform owner get null (no restriction).
export function useManagedEmployeeIds(): string[] | null {
  const { profile, role, tenant } = useAuth()
  const [ids, setIds] = useState<string[] | null>(null)
  const key = String((role as any)?.key || '')
  const restricted = key === 'department_manager' || key === 'team_lead'
  const empId = profile?.employee_id || null
  const tenantId = tenant?.id || null
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!restricted || !empId || !tenantId) { if (alive) setIds(null); return }
      const { data: deps } = await supabase.from('departments').select('id').eq('tenant_id', tenantId).eq('manager_id', empId)
      const depIds = (deps || []).map((d: any) => d.id)
      if (!depIds.length) { if (alive) setIds([empId]); return }
      const { data: emps } = await supabase.from('employees').select('id').in('department_id', depIds)
      const list = (emps || []).map((e: any) => e.id)
      if (alive) setIds(list.length ? list : [empId])
    })()
    return () => { alive = false }
  }, [restricted, empId, tenantId])
  return restricted ? ids : null
}

export const inScope = (ids: string[] | null, value?: string | null) => !ids || (!!value && ids.includes(value))

// Same rule as useManagedEmployeeIds, for use inside an async data load.
export async function resolveManagedIds(restricted: boolean, employeeId?: string | null): Promise<string[] | null> {
  if (!restricted || !employeeId) return null
  const { data: deps } = await supabase.from('departments').select('id').eq('manager_id', employeeId)
  const depIds = (deps || []).map((d: any) => d.id)
  if (!depIds.length) return [employeeId]
  const { data: emps } = await supabase.from('employees').select('id').in('department_id', depIds)
  const list = (emps || []).map((e: any) => e.id)
  return list.length ? list : [employeeId]
}

// Department ids a department manager is responsible for (null = unrestricted).
export function useManagedDepartmentIds(): string[] | null {
  const { profile, role } = useAuth()
  const [ids, setIds] = useState<string[] | null>(null)
  const key = String((role as any)?.key || '')
  const restricted = key === 'department_manager' || key === 'team_lead'
  const empId = profile?.employee_id || null
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!restricted || !empId) { if (alive) setIds(null); return }
      const { data } = await supabase.from('departments').select('id').eq('manager_id', empId)
      if (alive) setIds((data || []).map((d: any) => d.id))
    })()
    return () => { alive = false }
  }, [restricted, empId])
  return restricted ? ids : null
}
