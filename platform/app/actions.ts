'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const id = z.uuid()
const text = (max: number) => z.string().trim().min(1).max(max)

async function authenticatedClient() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')
  return { supabase, user }
}

function fail(error: unknown): never {
  console.error('CRM write failed', error)
  throw new Error('CRM 변경사항을 저장하지 못했습니다. 다시 시도하세요.')
}

export async function createAccount(formData: FormData) {
  const values = z.object({ organization_id: id, name: text(160) }).parse({
    organization_id: formData.get('organization_id'), name: formData.get('name'),
  })
  const { supabase } = await authenticatedClient()
  const { error } = await supabase.from('crm_accounts').insert(values)
  if (error) fail(error)
  revalidatePath('/')
}

export async function createContact(formData: FormData) {
  const values = z.object({ organization_id: id, account_id: id, name: text(160),
    email: z.union([z.email().max(320), z.literal('')]),
    phone_e164: z.union([z.string().regex(/^\+[1-9]\d{6,14}$/), z.literal('')]),
  }).parse({
    organization_id: formData.get('organization_id'), account_id: formData.get('account_id'),
    name: formData.get('name'), email: formData.get('email') ?? '', phone_e164: formData.get('phone_e164') ?? '',
  })
  const { supabase } = await authenticatedClient()
  const { error } = await supabase.from('crm_contacts').insert({ ...values,
    email: values.email || null, phone_e164: values.phone_e164 || null,
  })
  if (error) fail(error)
  revalidatePath('/')
}

export async function createDeal(formData: FormData) {
  const values = z.object({ organization_id: id, account_id: id, title: text(180),
    amount_krw: z.coerce.number().int().min(0).max(100000000000),
  }).parse({
    organization_id: formData.get('organization_id'), account_id: formData.get('account_id'),
    title: formData.get('title'), amount_krw: formData.get('amount_krw'),
  })
  const { supabase, user } = await authenticatedClient()
  const { error } = await supabase.from('crm_deals').insert({ ...values, owner_id: user.id })
  if (error) fail(error)
  revalidatePath('/')
}

export async function setDealStage(formData: FormData) {
  const values = z.object({ organization_id: id, deal_id: id,
    stage: z.enum(['inquiry', 'sample', 'quote', 'won', 'lost']),
  }).parse({ organization_id: formData.get('organization_id'), deal_id: formData.get('deal_id'), stage: formData.get('stage') })
  const { supabase } = await authenticatedClient()
  const { error } = await supabase.from('crm_deals').update({ stage: values.stage, updated_at: new Date().toISOString() })
    .eq('organization_id', values.organization_id).eq('id', values.deal_id)
  if (error) fail(error)
  revalidatePath('/')
}

export async function createTask(formData: FormData) {
  const values = z.object({ organization_id: id, title: text(240), due_on: z.union([z.iso.date(), z.literal('')]) }).parse({
    organization_id: formData.get('organization_id'), title: formData.get('title'), due_on: formData.get('due_on') ?? '',
  })
  const { supabase, user } = await authenticatedClient()
  const { error } = await supabase.from('crm_tasks').insert({ organization_id: values.organization_id,
    title: values.title, due_on: values.due_on || null, owner_id: user.id })
  if (error) fail(error)
  revalidatePath('/')
}

export async function completeTask(formData: FormData) {
  const values = z.object({ organization_id: id, task_id: id }).parse({
    organization_id: formData.get('organization_id'), task_id: formData.get('task_id'),
  })
  const { supabase } = await authenticatedClient()
  const { error } = await supabase.from('crm_tasks').update({ done_at: new Date().toISOString() })
    .eq('organization_id', values.organization_id).eq('id', values.task_id).is('done_at', null)
  if (error) fail(error)
  revalidatePath('/')
}

export async function createInquiry(formData: FormData) {
  const values = z.object({
    organization_id: id,
    source: z.enum(['personal_call', 'business_phone', 'whatsapp', 'telegram', 'email', 'web', 'meeting', 'other']),
    customer_label: z.string().trim().max(160),
    contact_method: z.string().trim().max(160),
    summary: text(2000),
    next_action: z.string().trim().max(240),
    due_on: z.union([z.iso.date(), z.literal('')]),
    received_at: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/), z.literal('')]),
  }).parse({
    organization_id: formData.get('organization_id'), source: formData.get('source'),
    customer_label: formData.get('customer_label') ?? '', contact_method: formData.get('contact_method') ?? '',
    summary: formData.get('summary'), next_action: formData.get('next_action') ?? '', due_on: formData.get('due_on') ?? '',
    received_at: formData.get('received_at') ?? '',
  })
  const { supabase, user } = await authenticatedClient()
  const { error } = await supabase.from('crm_inquiries').insert({ ...values,
    customer_label: values.customer_label || null, contact_method: values.contact_method || null,
    next_action: values.next_action || null, due_on: values.due_on || null, owner_id: user.id,
    ...(values.received_at ? { received_at: new Date(`${values.received_at}:00+09:00`).toISOString() } : {}),
  })
  if (error) fail(error)
  revalidatePath('/')
}

export async function resolveInquiry(formData: FormData) {
  const values = z.object({ organization_id: id, inquiry_id: id }).parse({
    organization_id: formData.get('organization_id'), inquiry_id: formData.get('inquiry_id'),
  })
  const { supabase } = await authenticatedClient()
  const { error } = await supabase.from('crm_inquiries').update({ status: 'resolved' })
    .eq('organization_id', values.organization_id).eq('id', values.inquiry_id)
  if (error) fail(error)
  revalidatePath('/')
}
