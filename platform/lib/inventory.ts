import 'server-only'
import { createHmac, randomInt } from 'node:crypto'
import { createClient } from '@/lib/supabase/server'

export async function inventoryIdentity() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return null
  const { data: memberships, error: membershipError } = await supabase.from('crm_memberships')
    .select('organization_id').eq('user_id', user.id).limit(1)
  if (membershipError || !memberships?.length) return null
  const organizationId = memberships[0].organization_id as string
  const { data: authorized, error: permissionError } = await supabase.rpc('crm_inventory_authorized', {
    p_organization_id: organizationId,
  })
  if (permissionError) throw new Error('재고 권한을 확인할 수 없습니다. 마이그레이션을 확인하세요.')
  return { supabase, user, organizationId, authorized: authorized === true }
}

export function newInventoryCode() {
  return randomInt(0, 100_000_000).toString().padStart(8, '0')
}

export function inventoryCodeHash(organizationId: string, userId: string, code: string) {
  const secret = process.env.CRM_INVENTORY_OTP_SECRET
  if (!secret || secret.length < 32) throw new Error('Inventory OTP secret is not configured')
  return createHmac('sha256', secret).update(`${organizationId}:${userId}:${code}`).digest('hex')
}

export async function sendInventoryTelegramCode(chatId: string, code: string) {
  const token = process.env.CRM_INVENTORY_TELEGRAM_BOT_TOKEN
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) throw new Error('Inventory Telegram bot is not configured')
  if (!/^[1-9]\d{0,19}$/.test(chatId)) throw new Error('Inventory Telegram chat is invalid')
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: `BiDiBi 재고 입고 일회용 인증번호: ${code}\n5분 안에 CRM에 입력하세요. 본인이 요청하지 않았다면 관리자에게 알려 주세요.`, disable_notification: false }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error('Inventory Telegram delivery failed')
  const result = await response.json() as { ok?: boolean }
  if (!result.ok) throw new Error('Inventory Telegram delivery failed')
}
