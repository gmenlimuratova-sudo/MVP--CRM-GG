import { boundedJson, constantTimeEqual, recordInbound } from '@/lib/inbound'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET
  if (!expected || !process.env.CRM_INBOUND_ORGANIZATION_ID || !process.env.CRM_INBOUND_OWNER_ID) {
    return new Response('Integration disabled', { status: 503 })
  }
  const supplied = request.headers.get('x-telegram-bot-api-secret-token')
  if (!supplied || !constantTimeEqual(supplied, expected)) return new Response('Forbidden', { status: 403 })
  try {
    const { body } = await boundedJson(request)
    if (!body || typeof body !== 'object' || !('update_id' in body) || !Number.isSafeInteger(body.update_id)) {
      return new Response('Bad request', { status: 400 })
    }
    if ('message' in body && body.message && typeof body.message === 'object' &&
      'chat' in body.message && body.message.chat && typeof body.message.chat === 'object' &&
      'type' in body.message.chat && body.message.chat.type === 'private' &&
      'id' in body.message.chat && (typeof body.message.chat.id === 'number' || typeof body.message.chat.id === 'string')) {
      await recordInbound('telegram', String(body.update_id), String(body.message.chat.id))
    }
    return new Response('OK')
  } catch {
    return new Response('Webhook unavailable', { status: 503 })
  }
}
