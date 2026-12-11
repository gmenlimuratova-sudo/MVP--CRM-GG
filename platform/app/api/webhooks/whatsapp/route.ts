import { boundedJson, constantTimeEqual, recordInbound, verifyMetaSignature } from '@/lib/inbound'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const mode = url.searchParams.get('hub.mode')
  const token = url.searchParams.get('hub.verify_token')
  const challenge = url.searchParams.get('hub.challenge')
  const expected = process.env.WHATSAPP_VERIFY_TOKEN
  if (mode !== 'subscribe' || !token || !expected || !challenge || !constantTimeEqual(token, expected)) {
    return new Response('Forbidden', { status: 403 })
  }
  return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } })
}

export async function POST(request: Request) {
  if (!process.env.CRM_INBOUND_ORGANIZATION_ID || !process.env.CRM_INBOUND_OWNER_ID) {
    return new Response('Integration disabled', { status: 503 })
  }
  try {
    const { raw, body } = await boundedJson(request)
    if (!verifyMetaSignature(raw, request.headers.get('x-hub-signature-256'))) {
      return new Response('Forbidden', { status: 403 })
    }
    if (!body || typeof body !== 'object' || !('entry' in body) || !Array.isArray(body.entry)) {
      return new Response('Bad request', { status: 400 })
    }
    for (const entry of body.entry) {
      if (!entry || !Array.isArray(entry.changes)) continue
      for (const change of entry.changes) {
        const messages = change?.value?.messages
        if (!Array.isArray(messages)) continue
        for (const message of messages) {
          if (typeof message?.id === 'string' && typeof message?.from === 'string') {
            await recordInbound('whatsapp', message.id, message.from)
          }
        }
      }
    }
    return new Response('OK')
  } catch {
    return new Response('Webhook unavailable', { status: 503 })
  }
}
