import type { Post, ArchiveBlock as ArchiveBlockProps } from '@/payload-types'

import { getPayload } from '@/lib/payload'
import React from 'react'
import Link from 'next/link'

import RichText from '@/components/RichText'
import { CollectionArchive } from '@/components/CollectionArchive'

function plainTextFromRichText(data: ArchiveBlockProps['introContent']): string | null {
  if (!data || typeof data !== 'object' || !('root' in data)) return null
  const root = data.root
  if (!root || !Array.isArray(root.children)) return null

  const parts: string[] = []
  for (const node of root.children) {
    if (!node || typeof node !== 'object') continue
    const children = 'children' in node && Array.isArray(node.children) ? node.children : []
    for (const child of children) {
      if (child && typeof child === 'object' && 'text' in child && typeof child.text === 'string') {
        parts.push(child.text)
      }
    }
  }
  const text = parts.join(' ').trim()
  return text || null
}

export const ArchiveBlock: React.FC<
  ArchiveBlockProps & {
    id?: string
  }
> = async (props) => {
  const { id, categories, introContent, limit: limitFromProps, populateBy, selectedDocs } = props

  const limit = limitFromProps || 3

  let posts: Post[] = []

  if (populateBy === 'collection') {
    const payload = await getPayload()

    const flattenedCategories = categories?.map((category) => {
      if (typeof category === 'object') return category.id
      else return category
    })

    const fetchedPosts = await payload.find({
      collection: 'posts',
      depth: 1,
      limit,
      ...(flattenedCategories && flattenedCategories.length > 0
        ? {
            where: {
              categories: {
                in: flattenedCategories,
              },
            },
          }
        : {}),
    })

    posts = fetchedPosts.docs
  } else {
    if (selectedDocs?.length) {
      const filteredSelectedPosts = selectedDocs.map((post) => {
        if (typeof post.value === 'object') return post.value
      }) as Post[]

      posts = filteredSelectedPosts
    }
  }

  const introHeading = plainTextFromRichText(introContent)
  const useSimpleBlogLayout =
    Boolean(introHeading) && posts.every((post) => !post?.meta?.image)

  if (useSimpleBlogLayout) {
    return (
      <section className="container relative mx-auto mb-12 text-gray-900" id={`block-${id}`}>
        <h5 className="mb-8 text-3xl font-medium md:text-4xl">{introHeading}</h5>
        <div className="mb-8 grid gap-8 border-b border-t border-border py-8 md:grid-cols-3 md:py-12">
          {posts.map((post) => {
            if (!post?.slug) return null
            const href = `/posts/${post.slug}`
            const description = post.meta?.description || null
            const published = post.publishedAt
              ? new Date(post.publishedAt).toLocaleDateString('en-GB', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })
              : null

            return (
              <Link key={post.id} href={href} className="relative col-span-1 h-full cursor-pointer">
                <h6 className="mb-1 text-2xl font-semibold">{post.title}</h6>
                {description ? <p className="mb-12 text-base">{description}</p> : <p className="mb-12" />}
                {published ? (
                  <span className="absolute bottom-0 left-0 text-sm text-muted-foreground">
                    {published}
                  </span>
                ) : null}
              </Link>
            )
          })}
        </div>
        <div className="flex justify-end">
          <Link
            href="/posts"
            className="text-base font-medium text-foreground underline-offset-4 hover:underline"
          >
            View all blog posts →
          </Link>
        </div>
      </section>
    )
  }

  return (
    <div className="my-16" id={`block-${id}`}>
      {introContent && (
        <div className="container mx-auto mb-16 w-full">
          {introHeading ? (
            <h5 className="mb-8 text-3xl font-medium md:text-4xl">{introHeading}</h5>
          ) : (
            <RichText className="ms-0 max-w-[48rem]" data={introContent} enableGutter={false} />
          )}
        </div>
      )}
      <CollectionArchive posts={posts} />
    </div>
  )
}
