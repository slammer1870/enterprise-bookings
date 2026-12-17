#!/usr/bin/env tsx
/**
 * Seed Female Fight Nutritionist as an atnd-me tenant (idempotent).
 *
 * Creates/updates: tenant `ffn`, contact form, navbar, footer, home + pricing pages,
 * and three stub blog posts. Downloads known live-site media when reachable.
 *
 * Usage (from apps/atnd-me):
 *   DATABASE_URI=... PAYLOAD_SECRET=... pnpm exec tsx scripts/seed-ffn-tenant.ts
 *
 * Options:
 *   --dry-run   Log actions without writing
 *
 * SECURITY: blocked when NODE_ENV=production.
 */

import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLocalReq, type File, type Payload, type PayloadRequest } from 'payload'

import { getPayload } from '../src/lib/payload'
import type { Media, Tenant } from '../src/payload-types'

const TENANT_SLUG = 'ffn'
const TENANT_NAME = 'Female Fight Nutritionist'
const DRY_RUN = process.argv.includes('--dry-run')
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_FFN_DIR = path.resolve(SCRIPT_DIR, '../public/ffn')

const FFN_ALLOWED_BLOCKS: NonNullable<Tenant['allowedBlocks']> = [
  'ffnHero',
  'ffnBelief',
  'ffnSystem',
  'ffnAbout',
  'ffnTestimonials',
  'ffnContact',
  'dhPricing',
  'archive',
]

const MEDIA = {
  // PNG for navbar + favicon rasterization — SVG uploads are flaky via Payload media ACL.
  logo: {
    filename: 'ffn-logo.png',
    alt: 'Female Fight Nutritionist',
    localPath: path.join(PUBLIC_FFN_DIR, 'logo.png'),
    mimetype: 'image/png',
  },
  lindsey: {
    url: 'https://femalefightnutritionist.com/static/img/lindsey-nobg.84f5a189dc27.png',
    filename: 'ffn-lindsey.png',
    alt: 'Lindsey Doyle',
  },
  aisling: {
    url: 'https://femalefightnutritionist.com/static/img/aisdalyTestimonial.33289168ac60.jpeg',
    filename: 'ffn-aisling-daly.jpg',
    alt: 'Aisling Daly',
  },
  rosa: {
    url: 'https://femalefightnutritionist.com/static/img/rosawalshTestimonial.595c609ea1af.jpeg',
    filename: 'ffn-rosa-walsh.jpg',
    alt: 'Rosa Walsh',
  },
  una: {
    url: 'https://femalefightnutritionist.com/static/img/unaquinTestimonial.8576fcd8156a.jpeg',
    filename: 'ffn-una-quinn.jpg',
    alt: 'Úna Quinn',
  },
  journal: {
    filename: 'ffn-journal.svg',
    alt: 'Journal',
    localPath: path.join(PUBLIC_FFN_DIR, 'journal.svg'),
    mimetype: 'image/svg+xml',
  },
  program: {
    filename: 'ffn-program.svg',
    alt: 'Program',
    localPath: path.join(PUBLIC_FFN_DIR, 'program.svg'),
    mimetype: 'image/svg+xml',
  },
  perform: {
    filename: 'ffn-perform.svg',
    alt: 'Perform',
    localPath: path.join(PUBLIC_FFN_DIR, 'perform.svg'),
    mimetype: 'image/svg+xml',
  },
} as const

const createRichTextWithParagraphs = (paragraphs: string[]) => ({
  root: {
    type: 'root' as const,
    children: paragraphs.map((text) => ({
      type: 'paragraph' as const,
      children: [
        {
          type: 'text' as const,
          detail: 0,
          format: 0,
          mode: 'normal' as const,
          style: '',
          text,
          version: 1,
        },
      ],
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      textFormat: 0,
      version: 1,
    })),
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
  },
})

type MediaAsset = {
  filename: string
  alt: string
  url?: string
  localPath?: string
  mimetype?: string
}

async function fetchFileByURL(url: string): Promise<File> {
  const res = await fetch(url, { credentials: 'include', method: 'GET' })
  if (!res.ok) {
    throw new Error(`Failed to fetch file from ${url}, status: ${res.status}`)
  }
  const data = await res.arrayBuffer()
  const name = url.split('/').pop() || `file-${Date.now()}`
  const ext = name.split('.').pop()?.toLowerCase()
  const mimetype =
    ext === 'png'
      ? 'image/png'
      : ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'svg'
            ? 'image/svg+xml'
            : `image/${ext || 'jpeg'}`
  return {
    name,
    data: Buffer.from(data),
    mimetype,
    size: data.byteLength,
  }
}

async function readLocalFile(asset: MediaAsset): Promise<File> {
  if (!asset.localPath) {
    throw new Error(`localPath missing for ${asset.filename}`)
  }
  const data = await readFile(asset.localPath)
  return {
    name: asset.filename,
    data,
    mimetype: asset.mimetype || 'application/octet-stream',
    size: data.byteLength,
  }
}

async function getOrCreateMedia(
  payload: Payload,
  asset: MediaAsset,
  tenantId: number,
): Promise<Media | null> {
  const existing = await payload.find({
    collection: 'media',
    where: {
      and: [{ filename: { equals: asset.filename } }, { tenant: { equals: tenantId } }],
    },
    limit: 1,
    overrideAccess: true,
  })
  if (existing.docs[0]) return existing.docs[0] as Media

  if (DRY_RUN) {
    payload.logger.info(`[dry-run] would create media ${asset.filename}`)
    return null
  }

  try {
    const file = asset.localPath
      ? await readLocalFile(asset)
      : await fetchFileByURL(asset.url as string)
    return (await payload.create({
      collection: 'media',
      data: { alt: asset.alt, tenant: tenantId, isPublic: true },
      file: { ...file, name: asset.filename },
      overrideAccess: true,
    })) as Media
  } catch (error) {
    payload.logger.warn(
      `Could not create media ${asset.filename} from ${asset.localPath || asset.url}: ${error}`,
    )
    return null
  }
}

async function upsertByWhere<T extends { id: number | string }>(args: {
  payload: Payload
  collection: 'tenants' | 'forms' | 'navbar' | 'footer' | 'pages' | 'posts'
  where: Record<string, unknown>
  data: Record<string, unknown>
  req?: PayloadRequest
  label: string
}): Promise<T | null> {
  const { payload, collection, where, data, req, label } = args
  const existing = await payload.find({
    collection,
    where: where as never,
    limit: 1,
    overrideAccess: true,
    ...(req ? { req } : {}),
  })

  if (DRY_RUN) {
    payload.logger.info(
      `[dry-run] would ${existing.docs[0] ? 'update' : 'create'} ${label}`,
    )
    return (existing.docs[0] as unknown as T) || null
  }

  if (existing.docs[0]) {
    payload.logger.info(`Updating ${label}…`)
    return (await payload.update({
      collection,
      id: existing.docs[0].id,
      data: data as never,
      overrideAccess: true,
      context: { disableRevalidate: true },
      ...(req ? { req } : {}),
    })) as unknown as T
  }

  payload.logger.info(`Creating ${label}…`)
  return (await payload.create({
    collection,
    data: data as never,
    overrideAccess: true,
    context: { disableRevalidate: true },
    ...(req ? { req } : {}),
  })) as unknown as T
}

async function main() {
  const nodeEnv = process.env.NODE_ENV || 'development'
  if (nodeEnv === 'production') {
    console.error('seed-ffn-tenant is disabled in production.')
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

  payload.logger.info(`Seeding FFN tenant (${DRY_RUN ? 'dry-run' : 'write'})…`)

  const tenant = await upsertByWhere<Tenant>({
    payload,
    collection: 'tenants',
    where: { slug: { equals: TENANT_SLUG } },
    label: `tenant ${TENANT_SLUG}`,
    data: {
      name: TENANT_NAME,
      slug: TENANT_SLUG,
      timeZone: 'Europe/Dublin',
      description:
        'Nutritional coaching for female combat athletes — make weight safely and perform.',
      hostnames: ['femalefightnutritionist.com', 'www.femalefightnutritionist.com'],
      direction: 'redirect-to-non-www',
      allowedBlocks: FFN_ALLOWED_BLOCKS,
    },
  })

  if (!tenant && !DRY_RUN) {
    throw new Error('Failed to create FFN tenant')
  }

  const tenantId = tenant?.id
  if (!tenantId && !DRY_RUN) {
    throw new Error('FFN tenant id missing after upsert')
  }

  const logo = tenantId ? await getOrCreateMedia(payload, MEDIA.logo, tenantId) : null
  const lindsey = tenantId ? await getOrCreateMedia(payload, MEDIA.lindsey, tenantId) : null
  const aisling = tenantId ? await getOrCreateMedia(payload, MEDIA.aisling, tenantId) : null
  const rosa = tenantId ? await getOrCreateMedia(payload, MEDIA.rosa, tenantId) : null
  const una = tenantId ? await getOrCreateMedia(payload, MEDIA.una, tenantId) : null
  const journal = tenantId ? await getOrCreateMedia(payload, MEDIA.journal, tenantId) : null
  const program = tenantId ? await getOrCreateMedia(payload, MEDIA.program, tenantId) : null
  const perform = tenantId ? await getOrCreateMedia(payload, MEDIA.perform, tenantId) : null

  if (tenantId && logo && !DRY_RUN) {
    await payload.update({
      collection: 'tenants',
      id: tenantId,
      data: { logo: logo.id },
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
    payload.logger.info(`Set tenant logo → ${logo.filename || logo.id}`)
  } else if (tenantId && !logo) {
    payload.logger.warn('FFN logo media missing — navbar/favicon will stay wrong until logo.png uploads')
  }

  const form = tenantId
    ? await upsertByWhere<{ id: number | string }>({
        payload,
        collection: 'forms',
        where: {
          and: [{ tenant: { equals: tenantId } }, { title: { equals: 'FFN Contact' } }],
        },
        label: 'FFN Contact form',
        data: {
          tenant: tenantId,
          title: 'FFN Contact',
          fields: [
            { blockType: 'text', name: 'name', label: 'Name', required: true },
            { blockType: 'email', name: 'email', label: 'Email', required: true },
            { blockType: 'textarea', name: 'message', label: 'Message', required: true },
          ],
          submitButtonLabel: 'Submit',
          confirmationType: 'message',
          confirmationMessage: createRichTextWithParagraphs([
            'Thanks — we got your message and will be in touch soon.',
          ]),
        },
      })
    : null

  if (tenantId) {
    await upsertByWhere({
      payload,
      collection: 'navbar',
      where: { tenant: { equals: tenantId } },
      label: 'FFN navbar',
      req,
      data: {
        tenant: tenantId,
        logo: logo?.id,
        logoLink: '/',
        showSignIn: false,
        navItems: [
          {
            link: { type: 'custom', label: 'Pricing', url: '/pricing' },
            renderAsButton: false,
          },
        ],
        styling: {
          sticky: true,
          backgroundColor: 'transparent',
          textColor: '#ffffff',
        },
      },
    })

    await upsertByWhere({
      payload,
      collection: 'footer',
      where: { tenant: { equals: tenantId } },
      label: 'FFN footer',
      req,
      data: {
        tenant: tenantId,
        logo: logo?.id,
        logoLink: '/',
        copyrightText: `© ${new Date().getFullYear()} Female Fight Nutritionist`,
        navItems: [
          {
            link: {
              type: 'custom',
              label: 'Facebook',
              url: 'https://facebook.com/femalefightnutritionist',
              newTab: true,
            },
            icon: 'facebook',
          },
          {
            link: {
              type: 'custom',
              label: 'Instagram',
              url: 'https://instagram.com/femalefightnutritionist',
              newTab: true,
            },
            icon: 'instagram',
          },
        ],
        styling: {
          backgroundColor: '#f3f4f6',
          textColor: '#4b5563',
          showThemeSelector: false,
        },
      },
    })
  }

  const postsSpec = [
    {
      title: 'Using a Low Residue Diet for the last bit of Weight Loss on Fight Week?',
      slug: 'low-residue-diet-fight-week',
      excerpt: 'Is there any benefit to trying this as a martial artist?',
    },
    {
      title: 'The Weight Cut Trap',
      slug: 'the-weight-cut-trap',
      excerpt: 'How I fell into it and how I got out!',
    },
    {
      title: 'Nutrition Priorities Pyramid',
      slug: 'nutrition-priorities-pyramid',
      excerpt: 'Are you focusing on the correct things in your nutrition?',
    },
  ] as const

  if (tenantId) {
    for (const post of postsSpec) {
      await upsertByWhere({
        payload,
        collection: 'posts',
        where: {
          and: [{ tenant: { equals: tenantId } }, { slug: { equals: post.slug } }],
        },
        label: `post ${post.slug}`,
        req,
        data: {
          tenant: tenantId,
          title: post.title,
          slug: post.slug,
          _status: 'published',
          publishedAt: new Date('2023-12-15T12:00:00.000Z').toISOString(),
          meta: {
            title: post.title,
            description: post.excerpt,
          },
          content: createRichTextWithParagraphs([
            post.excerpt,
            'Full article content can be expanded in the admin after cutover.',
          ]),
        },
      })
    }
  }

  if (tenantId) {
    await upsertByWhere({
      payload,
      collection: 'pages',
      where: {
        and: [{ tenant: { equals: tenantId } }, { slug: { equals: 'home' } }],
      },
      label: 'FFN home page',
      req,
      data: {
        tenant: tenantId,
        title: 'Home',
        slug: 'home',
        _status: 'published',
        publishedAt: new Date().toISOString(),
        meta: {
          title: 'Female Fight Nutritionist',
          description:
            'Building better female combat athletes through tailored nutritional coaching.',
        },
        layout: [
          {
            blockType: 'ffnHero',
            titleLine1: 'Female',
            titleLine2: 'Fight',
            titleLine3: 'Nutritionist',
            tagline: 'Creating output optimised by input',
          },
          {
            blockType: 'ffnBelief',
            headline: 'We believe Women perform best through tailored nutritional coaching',
            subheadline: 'Schedule a free 15 minute call to see how we can help you',
            links: [
              {
                link: {
                  type: 'custom',
                  label: 'BOOK A FREE CONSULTATION TODAY',
                  url: '#contact',
                  appearance: 'default',
                  backgroundColor: '#FCA5A5',
                  foregroundColor: '#FFFFFF',
                },
              },
              {
                link: {
                  type: 'custom',
                  label: 'CONTACT US DIRECTLY',
                  url: '#contact',
                  appearance: 'secondary',
                  backgroundColor: '#6B7280',
                  foregroundColor: '#FFFFFF',
                },
              },
            ],
          },
          {
            blockType: 'ffnSystem',
            title: 'Building better Female Combat Athletes',
            intro:
              'Our system gives you the knowledge and power to make weight easily, safely and then go on to win in three simple steps:',
            steps: [
              {
                icon: journal?.id,
                title: 'Journal',
                body: 'We create a simple food journal to gauge your current nutritional preferences and habits.',
              },
              {
                icon: program?.id,
                title: 'Program',
                body: 'We construct a nutritional program that is uniquely tailored to your weight and performance goals and timeline.',
              },
              {
                icon: perform?.id,
                title: 'Perform!',
                body: 'We monitor your progress and make adaptations to your nutritional programming as needed for optimal body composition and performance.',
              },
            ],
          },
          {
            blockType: 'ffnAbout',
            title: 'Expert Programming by Experienced Nutritionists',
            body: 'Our lead Nutritionist Lindsey Doyle not only has the experience as a nutritionist with over 10 years experience coaching high performing combat athletes, she is also a lifelong martial artist with over 150 fights herself in kickboxing, boxing, MMA & BJJ”.',
            image: lindsey?.id,
            name: 'Lindsey Doyle',
            credentials:
              'MSc in Nutrition, Masters Thesis on Making Weight and The Menstrual Cycle, Nutritional Coach to many World Class Combat Athletes and hundreds of day to day Martial Arts Hobbyists',
            quote:
              'I specialise in getting female combat athletes on weight in a healthy, safe and efficient way. Having been through it all myself, I know how valuable great nutrition is.',
          },
          {
            blockType: 'ffnTestimonials',
            title: 'Client Testimonials',
            testimonials: [
              {
                image: aisling?.id,
                name: 'Aisling Daly',
                role: 'UCF Fighter',
                quote:
                  'Lindsey helped me to achieve the best shape of my UFC career, making weight effectively but more importantly making me feel like I could perform well at that weight. I could not recommend Lindsey highly enough to any female athlete who is looking to achieve optimum performance.',
              },
              {
                image: rosa?.id,
                name: 'Rosa Walsh',
                role: 'MMA Fighter and BJJ Competitor',
                quote:
                  'I worked with Lindsey across three of my MMA fights as they were all in close proximity and I wanted to maintain my weight for them all. The accuracy, the professionalism, the eagerness to help me and answer any questions were second to none.',
              },
              {
                image: una?.id,
                name: 'Úna Quinn',
                role: 'BJJ Brown Belt',
                quote:
                  'I’ve started working with Lindsey in 2015 to help manage my nutrition and weight for BJJ competition. After my last pregnancy, I managed to start competing at a lower weight class all whilst retaining the same strength and muscle mass. I like working with Lindsey as she is truly passionate about good nutrition.',
              },
            ],
          },
          {
            blockType: 'ffnContact',
            title: 'Contact Us',
            description: 'Let us help you with anything we can by filling in this form.',
            form: form?.id,
          },
          {
            blockType: 'archive',
            populateBy: 'collection',
            relationTo: 'posts',
            limit: 3,
            introContent: createRichTextWithParagraphs(['Latest Blog Posts']),
          },
        ],
      },
    })

    await upsertByWhere({
      payload,
      collection: 'pages',
      where: {
        and: [{ tenant: { equals: tenantId } }, { slug: { equals: 'pricing' } }],
      },
      label: 'FFN pricing page',
      req,
      data: {
        tenant: tenantId,
        title: 'Pricing',
        slug: 'pricing',
        _status: 'published',
        publishedAt: new Date().toISOString(),
        meta: {
          title: 'Pricing | Female Fight Nutritionist',
          description: 'Nutritional coaching packages for female combat athletes.',
        },
        layout: [
          {
            blockType: 'dhPricing',
            title: 'Pricing',
            description:
              'We offer a range of products designed to suit your nutritional coaching needs.',
            pricingOptions: [
              {
                title: 'MONTHLY COMMUNITY MEMBERSHIP',
                price: '€149 /mo',
                features: [
                  {
                    feature:
                      'Initial client assessment covering current weight, goal/fight weight, dieting and medical history.',
                  },
                  {
                    feature:
                      'A personalised weight management plan, updated weekly which includes calorie and macronutrient breakdown.',
                  },
                  {
                    feature: 'Weekly chats with your Female Fight Nutritionist via email.',
                  },
                  { feature: 'Personalised supplement recommendations.' },
                  {
                    feature:
                      'Hydration goals and recommendations based on your training schedule',
                  },
                ],
                note: 'If you have any questions feel free to reach out to membership@femalefightnutritionist.com',
              },
              {
                title: '3 MONTH ONE TO ONE INTENSIVE COURSE',
                price: '€749 /3 month cycle',
                popular: true,
                features: [
                  {
                    feature:
                      'Initial client assessment covering current weight, goal/fight weight, dieting and medical history.',
                  },
                  {
                    feature:
                      'A personalised weight management plan, updated weekly which includes calorie and macronutrient breakdown.',
                  },
                  {
                    feature: 'Weekly chats with your Female Fight Nutritionist via email.',
                  },
                  { feature: 'Personalised supplement recommendations.' },
                  {
                    feature:
                      'Hydration goals and recommendations based on your training schedule',
                  },
                  { feature: 'Pre Recorded Masterclasses on topics relevant to you.' },
                  {
                    feature: 'Private group message support via my app for the entire course.',
                  },
                  { feature: 'Further Zoom consultations throughout.' },
                ],
                note: 'If you have any questions feel free to reach out to membership@femalefightnutritionist.com',
              },
              {
                title: 'ONE TIME FFN CONSULTATION AND REPORT',
                price: '€299 (once off)',
                features: [
                  {
                    feature:
                      'Initial client assessment covering current weight, goal/fight weight, dieting and medical history.',
                  },
                  {
                    feature:
                      'A personalised weight management plan, updated weekly which includes calorie and macronutrient breakdown.',
                  },
                  { feature: 'Personalised supplement recommendations.' },
                  {
                    feature:
                      'Hydration goals and recommendations based on your training schedule',
                  },
                  {
                    feature:
                      'One further check in with Female Fight Nutritionist 2 weeks later via zoom or email',
                  },
                ],
                note: 'If you have any questions feel free to reach out to memberships@femalefightnutritionist.com',
              },
              {
                title: 'FEMALE FIGHTER BLUEPRINT, SELF PACED PRERECORDED COURSE',
                price: '€349',
                features: [
                  {
                    feature:
                      'A self paced prerecorded course designed to educate around the fundamentals of nutrition for Female Combat Sports Athletes',
                  },
                ],
                note: 'Watch on Podia / course platform',
              },
            ],
          },
        ],
      },
    })
  }

  payload.logger.info(
    DRY_RUN
      ? 'Dry run complete.'
      : `FFN tenant ready. Preview at https://${TENANT_SLUG}.atnd.me/ (after DNS/deploy).`,
  )
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
