import type { CollectionAfterChangeHook } from 'payload'

import { revalidateTag } from '../utilities/next-cache'

export const revalidateRedirects: CollectionAfterChangeHook = async ({
  doc,
  req: { context, payload },
}) => {
  if (context?.disableRevalidate) return doc

  payload.logger.info(`Revalidating redirects`)

  await revalidateTag('redirects')

  return doc
}
