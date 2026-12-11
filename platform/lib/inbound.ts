import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'

const uuid = z.uuid()

export function constantTimeEqual(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function verifyMetaSignature(rawBody: string, signature: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET
  if (!secret || !signature?.startsWith('sha256=')) return false
  const expected = 'sha256=' + createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  return constantTimeEqual(expected, signature)
}

export async function boundedJson(request: Request) {
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > 262144) throw new Error('Payload too large')
  const raw = await request.text()
  if (Buffer.byteLength(raw, 'utf8') > 262144) throw new Error('Payload too large')
  return { raw, body: JSON.parse(raw) as unknown }
}

export async function recordInbound(provider: 'whatsapp' | 'telegram', eventId: string, externalRef: string) {
  const organizationId = uuid.parse(process.env.CRM_INBOUND_ORGANIZATION_ID)
  const ownerId = uuid.parse(process.env.CRM_INBOUND_OWNER_ID)
  if (!eventId || eventId.length > 200 || externalRef.length > 100) throw new Error('Invalid provider event')
  const admin = createAdminClient()
  const { error } = await admin.rpc('crm_ingest_inbound_event', {
    p_organization_id: organizationId,
    p_owner_id: ownerId,
    p_provider: provider,
    p_event_id: eventId,
    p_kind: 'message',
    p_external_ref: externalRef || null,
  })
  if (error) throw new Error('CRM inbound storage failed')
}
