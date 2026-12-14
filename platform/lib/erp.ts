import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function erpIdentity() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')
  const { data: memberships, error: membershipError } = await supabase.from('crm_memberships')
    .select('organization_id,role').eq('user_id', user.id).limit(1)
  if (membershipError) throw new Error('ERP 조직 권한을 확인할 수 없습니다.')
  const membership = memberships?.[0]
  if (!membership) redirect('/')
  const organizationId = membership.organization_id as string
  const { data: isCeo, error: roleError } = await supabase.rpc('crm_is_ceo', {
    p_organization_id: organizationId,
  })
  if (roleError) throw new Error('CEO 권한을 확인할 수 없습니다. ERP 마이그레이션을 확인하세요.')
  return { supabase, user, organizationId, isCeo: isCeo === true }
}

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validAmount(value: string, max: number, allowZero = false) {
  return /^\d+(?:\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value)) &&
    Number(value) <= max && (allowZero ? Number(value) >= 0 : Number(value) > 0)
}

export function validCurrency(value: string) {
  return /^[A-Z]{3}$/.test(value)
}
