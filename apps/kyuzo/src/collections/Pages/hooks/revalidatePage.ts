import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

import type { Page } from '@/payload-types'

export const revalidatePage: CollectionAfterChangeHook<Page> = ({
  doc,
  previousDoc: _previousDoc,
  req: { payload, context: _context },
}) => {
  if (!_context.disableRevalidate) {
    const path = doc.slug === 'home' ? '/' : `/${doc.slug}`

    payload.logger.info(`Revalidating page at path: ${path}`)

    revalidatePath(path)
    revalidateTag('pages-sitemap', { expire: 0 })

    // If the slug changed, also revalidate the old slug path
    if (_previousDoc && _previousDoc.slug !== doc.slug) {
      revalidatePath(`/${_previousDoc.slug}`)
    }
  }

  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Page> = ({
  doc,
  req: { context: _context },
}) => {
  if (!_context.disableRevalidate) {
    const path = doc?.slug === 'home' ? '/' : `/${doc?.slug}`
    revalidatePath(path)
    revalidateTag('pages-sitemap', { expire: 0 })
  }

  return doc
}
