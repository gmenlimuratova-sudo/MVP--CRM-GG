'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { erpIdentity, validAmount, validCurrency, validDate } from '@/lib/erp'
import { validMonth } from '@/lib/erp-math'

const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

async function ceoIdentity() {
  const context = await erpIdentity()
  if (!context.isCeo) redirect('/erp?status=denied')
  return context
}

export async function createErpProduct(formData: FormData) {
  const context = await ceoIdentity()
  const sku = String(formData.get('sku') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim()
  const unit = String(formData.get('unit') ?? '').trim()
  const price = String(formData.get('selling_price_amount') ?? '').trim()
  const currency = String(formData.get('selling_currency') ?? '').trim().toUpperCase()
  if (!sku || sku.length > 80 || !name || name.length > 160 || !unit || unit.length > 20 ||
      !validAmount(price, 1_000_000_000) || !validCurrency(currency)) redirect('/erp?status=product-invalid')
  const { error } = await context.supabase.from('crm_erp_products').insert({
    organization_id: context.organizationId, sku, name, unit,
    selling_price_amount: price, selling_currency: currency, created_by: context.user.id,
  })
  if (error) redirect('/erp?status=product-error')
  revalidatePath('/erp')
  redirect('/erp?status=product-saved')
}

export async function updateErpProduct(formData: FormData) {
  const context = await ceoIdentity()
  const productId = String(formData.get('product_id') ?? '')
  const price = String(formData.get('selling_price_amount') ?? '').trim()
  const currency = String(formData.get('selling_currency') ?? '').trim().toUpperCase()
  if (!uuid(productId) || !validAmount(price, 1_000_000_000) || !validCurrency(currency)) redirect('/erp?status=product-invalid')
  const { error } = await context.supabase.from('crm_erp_products').update({
    selling_price_amount: price, selling_currency: currency, updated_at: new Date().toISOString(),
  }).eq('organization_id', context.organizationId).eq('id', productId)
  if (error) redirect('/erp?status=product-error')
  revalidatePath('/erp')
  redirect('/erp?status=product-saved')
}

export async function saveMonthlyTarget(formData: FormData) {
  const context = await ceoIdentity()
  const productId = String(formData.get('product_id') ?? '')
  const month = String(formData.get('target_month') ?? '')
  const amount = String(formData.get('target_amount') ?? '').trim()
  const currency = String(formData.get('target_currency') ?? '').trim().toUpperCase()
  const rateDate = String(formData.get('rate_date') ?? '')
  if (!uuid(productId) || !validMonth(month) || !validAmount(amount, 1_000_000_000_000, true) ||
      !validCurrency(currency) || !validDate(rateDate)) redirect('/erp?status=target-invalid')
  const { error } = await context.supabase.from('crm_erp_monthly_targets').upsert({
    organization_id: context.organizationId, product_id: productId, target_month: `${month}-01`,
    target_amount: amount, target_currency: currency, rate_date: rateDate,
    updated_by: context.user.id, updated_at: new Date().toISOString(),
  }, { onConflict: 'organization_id,product_id,target_month' })
  if (error) redirect('/erp?status=target-error')
  revalidatePath('/erp')
  redirect(`/erp?month=${month}&status=target-saved`)
}

export async function saveProductCost(formData: FormData) {
  const context = await ceoIdentity()
  const productId = String(formData.get('product_id') ?? '')
  const amount = String(formData.get('unit_cost_amount') ?? '').trim()
  const currency = String(formData.get('cost_currency') ?? '').trim().toUpperCase()
  if (!uuid(productId) || !validAmount(amount, 1_000_000_000, true) || !validCurrency(currency)) redirect('/erp?status=cost-invalid')
  const { error } = await context.supabase.from('crm_erp_product_costs').upsert({
    organization_id: context.organizationId, product_id: productId,
    unit_cost_amount: amount, cost_currency: currency,
    updated_by: context.user.id, updated_at: new Date().toISOString(),
  }, { onConflict: 'organization_id,product_id' })
  if (error) redirect('/erp?status=cost-error')
  revalidatePath('/erp')
  redirect('/erp?status=cost-saved')
}

export async function selectErpBank(formData: FormData) {
  const context = await ceoIdentity()
  const bankCode = String(formData.get('bank_code') ?? '')
  const bankName = String(formData.get('bank_name') ?? '').trim()
  const sourceUrl = String(formData.get('official_rates_url') ?? '').trim()
  let validUrl = false
  try {
    const url = new URL(sourceUrl)
    validUrl = url.protocol === 'https:' && !url.username && !url.password && sourceUrl.length <= 300
  } catch { /* invalid URL */ }
  if (!['kb', 'shinhan', 'hana', 'woori', 'other'].includes(bankCode) ||
      !bankName || bankName.length > 120 || !validUrl) redirect('/erp?status=bank-invalid')
  const { error } = await context.supabase.from('crm_erp_bank_settings').insert({
    organization_id: context.organizationId, bank_code: bankCode, bank_name: bankName,
    official_rates_url: sourceUrl, selected_by: context.user.id,
  })
  if (error) redirect('/erp?status=bank-error')
  revalidatePath('/erp')
  redirect('/erp?status=bank-saved')
}

export async function recordSoldUnits(formData: FormData) {
  const context = await erpIdentity()
  const productId = String(formData.get('product_id') ?? '')
  const soldOn = String(formData.get('sold_on') ?? '')
  const quantity = Number(formData.get('quantity'))
  if (!uuid(productId) || !validDate(soldOn) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
    redirect('/erp?status=sale-invalid')
  }
  const { error } = await context.supabase.from('crm_erp_sales_entries').insert({
    organization_id: context.organizationId, product_id: productId, sold_on: soldOn,
    quantity, created_by: context.user.id,
  })
  if (error) redirect('/erp?status=sale-error')
  revalidatePath('/erp')
  redirect('/erp?status=sale-saved')
}
