import type { Payload, PayloadRequest } from 'payload'

export async function revokeMcpTokens(args: {
  payload: Payload
  userId?: number
  tenantId?: number
  req?: PayloadRequest
}): Promise<number> {
  const now = new Date().toISOString()
  let revoked = 0

  const whereUser =
    args.userId != null ? [{ userId: { equals: String(args.userId) } }] : []
  const whereTenant =
    args.tenantId != null ? [{ referenceId: { equals: String(args.tenantId) } }] : []
  const where = { and: [...whereUser, ...whereTenant, { revoked: { exists: false } }] }

  for (const collection of ['oauthAccessToken', 'oauthRefreshToken'] as const) {
    const found = await args.payload.find({
      collection,
      where,
      limit: 500,
      depth: 0,
      overrideAccess: true,
      req: args.req,
    })
    for (const doc of found.docs) {
      await args.payload.update({
        collection,
        id: doc.id,
        data: { revoked: now },
        overrideAccess: true,
        req: args.req,
      })
      revoked += 1
    }
  }

  if (args.userId != null) {
    const pins = await args.payload.find({
      collection: 'mcp-oauth-pins',
      where: {
        and: [
          { userId: { equals: args.userId } },
          ...(args.tenantId != null ? [{ tenantId: { equals: args.tenantId } }] : []),
        ],
      },
      limit: 100,
      depth: 0,
      overrideAccess: true,
      req: args.req,
    })
    for (const pin of pins.docs) {
      await args.payload.delete({
        collection: 'mcp-oauth-pins',
        id: pin.id,
        overrideAccess: true,
        req: args.req,
      })
    }
  }

  return revoked
}
