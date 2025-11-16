export function decodeJwsPayload<T = Record<string, unknown>>(token: string): T {
  const parts = token.split('.')
  if (parts.length !== 3) {
    throw new Error('Formato JWS inválido')
  }

  const payloadSegment = parts[1]
  const pad = payloadSegment + '==='.slice((payloadSegment.length + 3) % 4)
  const base64 = pad.replace(/-/g, '+').replace(/_/g, '/')
  const json = Buffer.from(base64, 'base64').toString('utf-8')
  return JSON.parse(json)
}
