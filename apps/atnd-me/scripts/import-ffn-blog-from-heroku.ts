#!/usr/bin/env tsx
/**
 * Import Female Fight Nutritionist blog posts from the legacy Heroku/Django site
 * into the atnd-me `posts` collection for tenant `ffn`.
 *
 * Scrapes https://femalefightnutritionist.herokuapp.com/blog/, uploads inline
 * images to `media`, builds Lexical (paragraphs + mediaBlock), and upserts
 * published posts using the original Heroku slugs (so `/blog/:slug` →
 * `/posts/:slug` redirects stay 1:1).
 *
 * Also updates the three seed stubs (different slugs, same titles) in place when
 * found, and can create Payload redirects + remove leftover stub slugs.
 *
 * Usage (from apps/atnd-me):
 *   DATABASE_URI=... PAYLOAD_SECRET=... \
 *     pnpm exec tsx scripts/import-ffn-blog-from-heroku.ts --dry-run
 *
 *   DATABASE_URI=... PAYLOAD_SECRET=... \
 *     pnpm exec tsx scripts/import-ffn-blog-from-heroku.ts \
 *       --with-redirects --cleanup-stubs
 *
 * Production:
 *   NODE_ENV=production ... --allow-production
 *
 * Options:
 *   --dry-run           Log actions without writing
 *   --with-redirects    Create `/blog` and `/blog/:slug` → `/posts…` redirects
 *   --cleanup-stubs     Delete leftover seed stub posts (old slugs) after import
 *   --source-url=URL    Override blog index (default: Heroku /blog/)
 *   --allow-production  Required when NODE_ENV=production
 */

import 'dotenv/config'

import { createHash } from 'node:crypto'
import { JSDOM } from 'jsdom'

import { createLocalReq, type File, type Payload, type PayloadRequest } from 'payload'

import { getPayload } from '../src/lib/payload'
import type { Media, Post, Tenant } from '../src/payload-types'

type LexicalTextNode = {
  type: 'text'
  detail: 0
  format: number
  mode: 'normal'
  style: string
  text: string
  version: 1
}

type LexicalParagraphNode = {
  type: 'paragraph'
  children: LexicalTextNode[]
  direction: 'ltr'
  format: ''
  indent: 0
  textFormat: 0
  version: 1
}

type LexicalMediaBlockNode = {
  type: 'block'
  fields: {
    blockName: string
    blockType: 'mediaBlock'
    media: number
  }
  format: ''
  version: 2
}

type LexicalState = {
  root: {
    type: 'root'
    children: Array<LexicalParagraphNode | LexicalMediaBlockNode>
    direction: 'ltr'
    format: ''
    indent: 0
    version: 1
  }
}

const TENANT_SLUG = 'ffn'
const DEFAULT_SOURCE = 'https://femalefightnutritionist.herokuapp.com/blog/'

/** Seeded by `seed-ffn-tenant.ts` with different slugs than Heroku. */
const SEED_STUB_SLUGS = [
  'low-residue-diet-fight-week',
  'the-weight-cut-trap',
  'nutrition-priorities-pyramid',
] as const

const DRY_RUN = process.argv.includes('--dry-run')
const WITH_REDIRECTS = process.argv.includes('--with-redirects')
const CLEANUP_STUBS = process.argv.includes('--cleanup-stubs')
const ALLOW_PRODUCTION = process.argv.includes('--allow-production')

function argValue(prefix: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(prefix))
  if (!hit) return undefined
  const value = hit.slice(prefix.length)
  return value || undefined
}

const SOURCE_INDEX = argValue('--source-url=') || DEFAULT_SOURCE

type ScrapedIndexEntry = {
  path: string
  slug: string
  title: string
  excerpt: string
  publishedAt: string | null
}

function decodeEntities(value: string): string {
  return new JSDOM(`<!DOCTYPE html><body>${value}</body>`).window.document.body.textContent || ''
}

function parsePublishedAt(raw: string | null | undefined): string | null {
  if (!raw) return null
  const cleaned = raw.replace(/,/g, '').trim()
  // "Fri 15 December 2023"
  const match = cleaned.match(
    /(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i,
  )
  if (!match) return null
  const [, day, month, year] = match
  const date = new Date(`${month} ${day}, ${year} 12:00:00 UTC`)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { 'user-agent': 'atnd-me-ffn-blog-import/1.0' },
  })
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`)
  return res.text()
}

function scrapeIndex(html: string, baseUrl: string): ScrapedIndexEntry[] {
  const dom = new JSDOM(html, { url: baseUrl })
  const doc = dom.window.document
  const seen = new Set<string>()
  const entries: ScrapedIndexEntry[] = []

  for (const el of Array.from(doc.querySelectorAll('a[href*="/blog/"]'))) {
    const anchor = el as HTMLAnchorElement
    const href = anchor.getAttribute('href') || ''
    const pathMatch = href.match(/\/blog\/([^/?#]+)\/?/)
    if (!pathMatch) continue
    const slug = pathMatch[1]
    if (!slug || slug === 'page' || seen.has(slug)) continue

    const titleEl = anchor.querySelector('h6, h1, h2, h3, h4, h5')
    const excerptEl = anchor.querySelector('p')
    const text = anchor.textContent || ''
    const dateMatch = text.match(
      /(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s+\d{1,2}\s+[A-Za-z]+,\s+\d{4}/,
    )

    const title = (titleEl?.textContent || '').trim()
    if (!title) continue

    seen.add(slug)
    entries.push({
      path: `/blog/${slug}/`,
      slug,
      title: decodeEntities(title),
      excerpt: decodeEntities((excerptEl?.textContent || '').trim()),
      publishedAt: parsePublishedAt(dateMatch?.[0] || null),
    })
  }

  return entries
}

function extractPostBody(html: string): { title: string; bodyHtml: string } {
  const dom = new JSDOM(html)
  const doc = dom.window.document
  const title =
    decodeEntities((doc.querySelector('h1')?.textContent || '').trim()) || 'Untitled'
  const prose =
    doc.querySelector('div.prose') ||
    doc.querySelector('[class*="prose"]') ||
    doc.querySelector('article') ||
    doc.querySelector('main')

  if (!prose) {
    throw new Error('Could not find post body (.prose)')
  }

  // Drop nested title if the CMS put the h1 inside the prose wrapper.
  for (const heading of Array.from(prose.querySelectorAll('h1'))) {
    ;(heading as HTMLHeadingElement).remove()
  }

  return { title, bodyHtml: prose.innerHTML }
}

function mimeToExt(mime: string): string {
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('gif')) return 'gif'
  if (mime.includes('svg')) return 'svg'
  return 'jpg'
}

async function materializeImageSrc(
  src: string,
): Promise<{ data: Buffer; mimetype: string; ext: string } | null> {
  if (src.startsWith('data:')) {
    const match = src.match(/^data:([^;]+);base64,([\s\S]+)$/)
    if (!match?.[1] || !match[2]) return null
    const mimetype = match[1]
    const data = Buffer.from(match[2], 'base64')
    return { data, mimetype, ext: mimeToExt(mimetype) }
  }

  if (/^https?:\/\//i.test(src)) {
    const res = await fetch(src, {
      headers: { 'user-agent': 'atnd-me-ffn-blog-import/1.0' },
    })
    if (!res.ok) return null
    const data = Buffer.from(await res.arrayBuffer())
    const mimetype = res.headers.get('content-type')?.split(';')[0] || 'image/jpeg'
    return { data, mimetype, ext: mimeToExt(mimetype) }
  }

  return null
}

function textFormatFromElement(el: Element): number {
  // Lexical bit flags: bold=1, italic=2, underline=8, strikethrough=4
  let format = 0
  const tag = el.tagName.toLowerCase()
  if (tag === 'strong' || tag === 'b') format |= 1
  if (tag === 'em' || tag === 'i') format |= 2
  if (tag === 'u') format |= 8
  if (tag === 's' || tag === 'strike') format |= 4
  return format
}

function collectTextNodes(node: Node, inheritedFormat = 0): LexicalTextNode[] {
  if (node.nodeType === node.TEXT_NODE) {
    const text = (node.textContent || '').replace(/\u00a0/g, ' ')
    if (!text) return []
    return [
      {
        type: 'text',
        detail: 0,
        format: inheritedFormat,
        mode: 'normal',
        style: '',
        text,
        version: 1,
      },
    ]
  }

  if (node.nodeType !== node.ELEMENT_NODE) return []
  const el = node as Element
  const tag = el.tagName.toLowerCase()
  if (tag === 'br') {
    return [
      {
        type: 'text',
        detail: 0,
        format: inheritedFormat,
        mode: 'normal',
        style: '',
        text: '\n',
        version: 1,
      },
    ]
  }
  if (tag === 'img') return []

  const nextFormat = inheritedFormat | textFormatFromElement(el)
  const out: LexicalTextNode[] = []
  for (const child of Array.from(el.childNodes)) {
    out.push(...collectTextNodes(child, nextFormat))
  }
  return out
}

function mergeAdjacentText(nodes: LexicalTextNode[]): LexicalTextNode[] {
  const merged: LexicalTextNode[] = []
  for (const node of nodes) {
    const prev = merged[merged.length - 1]
    if (prev && prev.format === node.format && prev.style === node.style) {
      prev.text += node.text
    } else {
      merged.push({ ...node })
    }
  }
  return merged
    .map((n) => ({ ...n, text: n.text.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n') }))
    .filter((n) => n.text.replace(/\s+/g, '').length > 0 || n.text.includes('\n'))
}

function paragraphNode(children: LexicalTextNode[]): LexicalParagraphNode {
  return {
    type: 'paragraph',
    children,
    direction: 'ltr',
    format: '',
    indent: 0,
    textFormat: 0,
    version: 1,
  }
}

function mediaBlockNode(mediaId: number): LexicalMediaBlockNode {
  return {
    type: 'block',
    fields: {
      blockName: '',
      blockType: 'mediaBlock',
      media: mediaId,
    },
    format: '',
    version: 2,
  }
}

async function ensureMediaFromSrc(args: {
  payload: Payload
  tenantId: number
  slug: string
  imageIndex: number
  src: string
  alt: string
  req?: PayloadRequest
}): Promise<Media | null> {
  const { payload, tenantId, slug, imageIndex, src, alt, req } = args
  const materialized = await materializeImageSrc(src)
  if (!materialized) {
    payload.logger.warn(`Skipping unreadable image in ${slug}`)
    return null
  }

  const hash = createHash('sha256')
    .update(Uint8Array.from(materialized.data))
    .digest('hex')
    .slice(0, 12)
  const filename = `ffn-blog-${slug}-${imageIndex}-${hash}.${materialized.ext}`

  const existing = await payload.find({
    collection: 'media',
    where: {
      and: [{ filename: { equals: filename } }, { tenant: { equals: tenantId } }],
    },
    limit: 1,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  if (existing.docs[0]) return existing.docs[0] as Media

  if (DRY_RUN) {
    payload.logger.info(
      `[dry-run] would upload media ${filename} (${materialized.data.byteLength} bytes)`,
    )
    return null
  }

  const file: File = {
    name: filename,
    data: materialized.data,
    mimetype: materialized.mimetype,
    size: materialized.data.byteLength,
  }
  const created = (await payload.create({
    collection: 'media',
    data: { alt, tenant: tenantId, isPublic: true },
    file,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })) as Media
  payload.logger.info(`Uploaded media ${filename} → ${created.id}`)
  return created
}

/**
 * Build seed-compatible Lexical JSON from legacy HTML.
 * Images become mediaBlock nodes (not upload nodes) so they validate against
 * the posts editor's BlocksFeature.
 */
async function bodyHtmlToLexical(args: {
  payload: Payload
  tenantId: number
  slug: string
  bodyHtml: string
  req?: PayloadRequest
}): Promise<{ content: LexicalState; firstMediaId: number | null; plainText: string }> {
  const { payload, tenantId, slug, req } = args
  const dom = new JSDOM(`<!DOCTYPE html><div id="root">${args.bodyHtml}</div>`)
  const root = dom.window.document.getElementById('root')
  const children: Array<LexicalParagraphNode | LexicalMediaBlockNode> = []
  let firstMediaId: number | null = null
  let imageIndex = 0
  const plainParts: string[] = []

  const pushParagraphFrom = (el: Element) => {
    const textNodes = mergeAdjacentText(collectTextNodes(el))
    if (textNodes.length === 0) return
    children.push(paragraphNode(textNodes))
    plainParts.push(textNodes.map((t) => t.text).join(''))
  }

  const handleImage = async (img: HTMLImageElement) => {
    imageIndex += 1
    const src = img.getAttribute('src') || ''
    if (!src) return
    const alt =
      decodeEntities(img.getAttribute('alt') || '').trim() || `Illustration for ${slug}`
    const media = await ensureMediaFromSrc({
      payload,
      tenantId,
      slug,
      imageIndex,
      src,
      alt,
      req,
    })
    if (!media) return
    if (firstMediaId == null) firstMediaId = media.id
    children.push(mediaBlockNode(media.id))
  }

  if (root) {
    for (const childNode of Array.from(root.childNodes)) {
      const node = childNode as ChildNode
      if (node.nodeType === node.TEXT_NODE) {
        const text = (node.textContent || '').replace(/\u00a0/g, ' ').trim()
        if (!text) continue
        children.push(
          paragraphNode([
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
              version: 1,
            },
          ]),
        )
        plainParts.push(text)
        continue
      }
      if (node.nodeType !== node.ELEMENT_NODE) continue
      const el = node as Element
      const tag = el.tagName.toLowerCase()

      if (tag === 'p' || tag === 'div') {
        const imgs = Array.from(el.querySelectorAll('img'))
        if (imgs.length === 0) {
          pushParagraphFrom(el)
          continue
        }
        // Split paragraph around images: text before / image / text after.
        const buffer = el.ownerDocument!.createElement('div')
        const flushText = () => {
          if (!buffer.hasChildNodes()) return
          pushParagraphFrom(buffer)
          buffer.innerHTML = ''
        }
        for (const child of Array.from(el.childNodes)) {
          if (child.nodeType === child.ELEMENT_NODE && (child as Element).tagName.toLowerCase() === 'img') {
            flushText()
            await handleImage(child as HTMLImageElement)
            continue
          }
          if (
            child.nodeType === child.ELEMENT_NODE &&
            (child as Element).querySelector?.('img')
          ) {
            // Nested wrappers containing images — recurse shallowly
            for (const nested of Array.from((child as Element).childNodes)) {
              if (
                nested.nodeType === nested.ELEMENT_NODE &&
                (nested as Element).tagName.toLowerCase() === 'img'
              ) {
                flushText()
                await handleImage(nested as HTMLImageElement)
              } else {
                buffer.appendChild(nested.cloneNode(true))
              }
            }
            continue
          }
          buffer.appendChild(child.cloneNode(true))
        }
        flushText()
        continue
      }

      if (tag === 'img') {
        await handleImage(el as HTMLImageElement)
        continue
      }

      if (tag === 'ul' || tag === 'ol') {
        for (const li of Array.from(el.querySelectorAll(':scope > li'))) {
          pushParagraphFrom(li)
        }
        continue
      }

      if (/^h[1-6]$/.test(tag)) {
        pushParagraphFrom(el)
        continue
      }

      pushParagraphFrom(el)
    }
  }

  if (children.length === 0) {
    children.push(
      paragraphNode([
        {
          type: 'text',
          detail: 0,
          format: 0,
          mode: 'normal',
          style: '',
          text: '',
          version: 1,
        },
      ]),
    )
  }

  return {
    content: {
      root: {
        type: 'root',
        children,
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
      },
    },
    firstMediaId,
    plainText: plainParts.join(' ').replace(/\s+/g, ' ').trim(),
  }
}

function formatValidationError(error: unknown): string {
  if (!error || typeof error !== 'object') return String(error)
  const err = error as {
    message?: string
    data?: { errors?: Array<{ message?: string; path?: string; field?: string }> }
  }
  const parts = (err.data?.errors || [])
    .map((e) => `${e.path || e.field || '?'}: ${e.message || 'invalid'}`)
    .filter(Boolean)
  if (parts.length) return `${err.message || 'ValidationError'} — ${parts.join('; ')}`
  return err.message || String(error)
}

async function findTenant(payload: Payload): Promise<Tenant> {
  const result = await payload.find({
    collection: 'tenants',
    where: { slug: { equals: TENANT_SLUG } },
    limit: 1,
    overrideAccess: true,
  })
  const tenant = result.docs[0] as Tenant | undefined
  if (!tenant) {
    throw new Error(
      `Tenant "${TENANT_SLUG}" not found. Run scripts/seed-ffn-tenant.ts first.`,
    )
  }
  return tenant
}

async function findExistingPost(args: {
  payload: Payload
  tenantId: number
  slug: string
  title: string
  req?: PayloadRequest
}): Promise<Post | null> {
  const { payload, tenantId, slug, title, req } = args

  const bySlug = await payload.find({
    collection: 'posts',
    where: {
      and: [{ tenant: { equals: tenantId } }, { slug: { equals: slug } }],
    },
    limit: 1,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  if (bySlug.docs[0]) return bySlug.docs[0] as Post

  // Seed stubs used nicer slugs; match by title so we update those docs in place.
  const byTitle = await payload.find({
    collection: 'posts',
    where: {
      and: [{ tenant: { equals: tenantId } }, { title: { equals: title } }],
    },
    limit: 1,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })
  return (byTitle.docs[0] as Post | undefined) || null
}

async function upsertRedirect(args: {
  payload: Payload
  from: string
  toUrl: string
  postId?: number
}): Promise<void> {
  const { payload, from, toUrl, postId } = args
  const existing = await payload.find({
    collection: 'redirects',
    where: { from: { equals: from } },
    limit: 1,
    overrideAccess: true,
  })

  const data =
    postId != null
      ? {
          from,
          to: {
            type: 'reference' as const,
            reference: { relationTo: 'posts' as const, value: postId },
          },
        }
      : {
          from,
          to: { type: 'custom' as const, url: toUrl },
        }

  if (DRY_RUN) {
    payload.logger.info(
      `[dry-run] would ${existing.docs[0] ? 'update' : 'create'} redirect ${from} → ${toUrl}`,
    )
    return
  }

  if (existing.docs[0]) {
    await payload.update({
      collection: 'redirects',
      id: existing.docs[0].id,
      data,
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
    payload.logger.info(`Updated redirect ${from} → ${toUrl}`)
    return
  }

  await payload.create({
    collection: 'redirects',
    data,
    overrideAccess: true,
    context: { disableRevalidate: true },
  })
  payload.logger.info(`Created redirect ${from} → ${toUrl}`)
}

async function cleanupSeedStubs(args: {
  payload: Payload
  tenantId: number
  importedSlugs: Set<string>
  remappedPostIds: Set<number>
}): Promise<void> {
  const { payload, tenantId, importedSlugs, remappedPostIds } = args
  for (const stubSlug of SEED_STUB_SLUGS) {
    if (importedSlugs.has(stubSlug)) continue
    const existing = await payload.find({
      collection: 'posts',
      where: {
        and: [{ tenant: { equals: tenantId } }, { slug: { equals: stubSlug } }],
      },
      limit: 1,
      overrideAccess: true,
    })
    const doc = existing.docs[0]
    if (!doc) continue
    if (remappedPostIds.has(doc.id)) {
      payload.logger.info(
        `Skipping stub cleanup for ${stubSlug} (id ${doc.id}) — remapped to a Heroku slug`,
      )
      continue
    }

    if (DRY_RUN) {
      payload.logger.info(`[dry-run] would delete seed stub post ${stubSlug} (id ${doc.id})`)
      continue
    }

    await payload.delete({
      collection: 'posts',
      id: doc.id,
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
    payload.logger.info(`Deleted seed stub post ${stubSlug} (id ${doc.id})`)
  }
}

async function main() {
  const nodeEnv = process.env.NODE_ENV || 'development'
  if (nodeEnv === 'production' && !ALLOW_PRODUCTION) {
    console.error(
      'Refusing to run with NODE_ENV=production. Pass --allow-production to continue.',
    )
    process.exit(1)
  }
  if (!process.env.PAYLOAD_SECRET) {
    process.env.PAYLOAD_SECRET = 'dev-secret-key-for-seeding-only'
  }
  if (!process.env.DATABASE_URI) {
    console.error('DATABASE_URI is required.')
    process.exit(1)
  }

  const payload = await getPayload()
  const req = await createLocalReq({}, payload)
  const tenant = await findTenant(payload)
  const tenantId = tenant.id

  payload.logger.info(
    `Importing FFN blog from ${SOURCE_INDEX} → tenant ${TENANT_SLUG} (${DRY_RUN ? 'dry-run' : 'write'})…`,
  )

  const indexHtml = await fetchText(SOURCE_INDEX)
  const entries = scrapeIndex(indexHtml, SOURCE_INDEX)
  if (entries.length === 0) {
    throw new Error(`No blog posts found at ${SOURCE_INDEX}`)
  }
  payload.logger.info(`Found ${entries.length} posts on the index`)

  const importedSlugs = new Set<string>()
  /** Stub docs remapped in place (slug changed); skip deleting them during cleanup. */
  const remappedPostIds = new Set<number>()
  let created = 0
  let updated = 0

  for (const entry of entries) {
    const postUrl = new URL(entry.path, SOURCE_INDEX).toString()
    payload.logger.info(`Fetching ${postUrl}`)
    const postHtml = await fetchText(postUrl)
    const { title: pageTitle, bodyHtml } = extractPostBody(postHtml)
    const title = pageTitle || entry.title

    const { content, firstMediaId, plainText } = await bodyHtmlToLexical({
      payload,
      tenantId,
      slug: entry.slug,
      bodyHtml,
      req,
    })

    const publishedAt =
      entry.publishedAt || new Date('2023-12-15T12:00:00.000Z').toISOString()
    const excerpt = entry.excerpt || plainText.slice(0, 200)

    const data = {
      tenant: tenantId,
      title,
      slug: entry.slug,
      _status: 'published' as const,
      publishedAt,
      heroImage: firstMediaId,
      meta: {
        title,
        description: excerpt,
        image: firstMediaId,
      },
      content,
    }

    const existing = await findExistingPost({
      payload,
      tenantId,
      slug: entry.slug,
      title,
      req,
    })

    if (existing && existing.slug !== entry.slug) {
      remappedPostIds.add(existing.id)
    }

    if (DRY_RUN) {
      payload.logger.info(
        `[dry-run] would ${existing ? `update #${existing.id}` : 'create'} post ${entry.slug}${
          existing && existing.slug !== entry.slug ? ` (remap slug ${existing.slug} → ${entry.slug})` : ''
        } (${content.root.children.length} blocks)`,
      )
      if (WITH_REDIRECTS) {
        await upsertRedirect({
          payload,
          from: `/blog/${entry.slug}`,
          toUrl: `/posts/${entry.slug}`,
          postId: existing?.id,
        })
      }
      importedSlugs.add(entry.slug)
      continue
    }

    let postId: number
    try {
      if (existing) {
        const updatedDoc = (await payload.update({
          collection: 'posts',
          id: existing.id,
          data,
          overrideAccess: true,
          context: { disableRevalidate: true },
          req,
        })) as Post
        postId = updatedDoc.id
        updated += 1
        payload.logger.info(
          `Updated post ${entry.slug} (id ${postId}${existing.slug !== entry.slug ? `; was slug ${existing.slug}` : ''})`,
        )
      } else {
        const createdDoc = (await payload.create({
          collection: 'posts',
          data,
          overrideAccess: true,
          context: { disableRevalidate: true },
          req,
        })) as Post
        postId = createdDoc.id
        created += 1
        payload.logger.info(`Created post ${entry.slug} (id ${postId})`)
      }
    } catch (error) {
      throw new Error(`Failed to save post ${entry.slug}: ${formatValidationError(error)}`)
    }

    importedSlugs.add(entry.slug)

    if (WITH_REDIRECTS) {
      await upsertRedirect({
        payload,
        from: `/blog/${entry.slug}`,
        toUrl: `/posts/${entry.slug}`,
        postId,
      })
    }
  }

  if (WITH_REDIRECTS) {
    await upsertRedirect({
      payload,
      from: '/blog',
      toUrl: '/posts',
    })
  }

  if (CLEANUP_STUBS) {
    await cleanupSeedStubs({ payload, tenantId, importedSlugs, remappedPostIds })
  }

  payload.logger.info(
    `Done. ${DRY_RUN ? 'Dry-run — no writes.' : `Created ${created}, updated ${updated}.`} Posts: ${[...importedSlugs].join(', ')}`,
  )
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
