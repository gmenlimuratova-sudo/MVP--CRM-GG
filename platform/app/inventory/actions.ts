'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { inventoryIdentity, inventoryCodeHash, newInventoryCode, sendInventoryTelegramCode } from '@/lib/inventory'

export async function requestInventoryCode() {
  const context = await inventoryIdentity()
  if (!context?.authorized) redirect('/inventory?status=denied')
  const admin = createAdminClient()
  const { data: approval, error: approvalError } = await admin.from('crm_inventory_authorizations')
    .select('telegram_chat_id').eq('organization_id', context.organizationId).eq('user_id', context.user.id).single()
  if (approvalError || !approval?.telegram_chat_id) redirect('/inventory?status=telegram')
  const code = newInventoryCode()
  const codeHash = inventoryCodeHash(context.organizationId, context.user.id, code)
  const { error: challengeError } = await admin.rpc('crm_inventory_begin_challenge', {
    p_organization_id: context.organizationId, p_user_id: context.user.id, p_code_hash: codeHash,
  })
  if (challengeError) redirect('/inventory?status=wait')
  try {
    await sendInventoryTelegramCode(String(approval.telegram_chat_id), code)
  } catch {
    await admin.from('crm_inventory_challenges').delete()
      .eq('organization_id', context.organizationId).eq('user_id', context.user.id).eq('code_hash', codeHash)
    redirect('/inventory?status=delivery')
  }
  redirect('/inventory?status=sent')
}

export async function verifyInventoryCode(formData: FormData) {
  const context = await inventoryIdentity()
  if (!context?.authorized) redirect('/inventory?status=denied')
  const code = String(formData.get('code') ?? '').trim()
  if (!/^\d{8}$/.test(code)) redirect('/inventory?status=invalid')
  const { data: claimsData, error: claimsError } = await context.supabase.auth.getClaims()
  const sessionId = claimsData?.claims?.session_id
  if (claimsError || claimsData?.claims?.sub !== context.user.id || typeof sessionId !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(sessionId)) redirect('/inventory?status=denied')
  const admin = createAdminClient()
  const codeHash = inventoryCodeHash(context.organizationId, context.user.id, code)
  const { data: verified, error } = await admin.rpc('crm_inventory_verify_challenge', {
    p_organization_id: context.organizationId, p_user_id: context.user.id,
    p_session_id: sessionId, p_code_hash: codeHash,
  })
  if (error || verified !== true) redirect('/inventory?status=invalid')
  revalidatePath('/inventory')
  redirect('/inventory?status=verified')
}

async function verifiedInventoryIdentity() {
  const context = await inventoryIdentity()
  if (!context?.authorized) redirect('/inventory?status=denied')
  const { data: verified, error } = await context.supabase.rpc('crm_inventory_verified', {
    p_organization_id: context.organizationId,
  })
  if (error || verified !== true) redirect('/inventory?status=expired')
  return context
}

export async function createInventoryItem(formData: FormData) {
  const context = await verifiedInventoryIdentity()
  const sku = String(formData.get('sku') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim()
  const unit = String(formData.get('unit') ?? '').trim()
  if (!sku || sku.length > 80 || !name || name.length > 160 || !unit || unit.length > 20) {
    redirect('/inventory?status=item-invalid')
  }
  const { error } = await context.supabase.from('crm_inventory_items').insert({
    organization_id: context.organizationId, sku, name, unit, created_by: context.user.id,
  })
  if (error) redirect('/inventory?status=item-error')
  revalidatePath('/inventory')
  redirect('/inventory?status=item-saved')
}

export async function recordInventoryReceipt(formData: FormData) {
  const context = await verifiedInventoryIdentity()
  const itemId = String(formData.get('item_id') ?? '')
  const quantity = Number(formData.get('quantity'))
  const receivedOn = String(formData.get('received_on') ?? '')
  const reference = String(formData.get('reference') ?? '').trim()
  const notes = String(formData.get('notes') ?? '').trim()
  if (!/^[0-9a-f-]{36}$/i.test(itemId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1_000_000 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(receivedOn) || reference.length > 100 || notes.length > 1000) {
    redirect('/inventory?status=receipt-invalid')
  }
  const { error } = await context.supabase.from('crm_inventory_receipts').insert({
    organization_id: context.organizationId, item_id: itemId, quantity, received_on: receivedOn,
    reference: reference || null, notes: notes || null, created_by: context.user.id,
  })
  if (error) redirect('/inventory?status=receipt-error')
  revalidatePath('/inventory')
  redirect('/inventory?status=receipt-saved')
}
