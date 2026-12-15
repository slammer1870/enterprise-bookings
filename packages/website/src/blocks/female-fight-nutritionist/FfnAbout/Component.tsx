'use client'

import React from 'react'
import Image from 'next/image'

type ImageLike =
  | {
      url?: string
      alt?: string
    }
  | number
  | string

function getImageUrl(image: ImageLike | undefined | null): string | null {
  if (!image) return null
  if (typeof image === 'string') return image
  if (typeof image === 'object' && image?.url) return image.url
  return null
}

function getImageAlt(image: ImageLike | undefined | null): string {
  if (!image) return ''
  if (typeof image === 'object') return image.alt || ''
  return ''
}

export const FfnAboutBlock: React.FC<{
  title?: string | null
  body?: string | null
  image?: ImageLike | null
  name?: string | null
  credentials?: string | null
  quote?: string | null
}> = ({
  title = 'Expert Programming by Experienced Nutritionists',
  body,
  image,
  name = 'Lindsey Doyle',
  credentials,
  quote,
}) => {
  const imageUrl = getImageUrl(image)

  return (
    <section className="w-full bg-black px-6 py-16 text-white sm:px-10 lg:px-16 lg:py-24">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-2">
        <div>
          {title ? (
            <h2 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
          ) : null}
          {body ? <p className="mb-6 text-base leading-relaxed text-white/75 sm:text-lg">{body}</p> : null}
          {quote ? (
            <blockquote className="border-l-2 border-[#9B59B6] pl-4 text-base italic text-white/80 sm:text-lg">
              {quote}
            </blockquote>
          ) : null}
        </div>

        <div className="flex flex-col items-center text-center">
          {imageUrl ? (
            <div className="relative mb-6 h-72 w-72 overflow-hidden rounded-full sm:h-80 sm:w-80">
              <Image
                src={imageUrl}
                alt={getImageAlt(image) || name || 'Nutritionist'}
                fill
                sizes="(max-width: 640px) 288px, 320px"
                className="object-cover object-top"
              />
            </div>
          ) : null}
          {name ? <h3 className="mb-2 text-2xl font-semibold">{name}</h3> : null}
          {credentials ? (
            <p className="max-w-md text-sm leading-relaxed text-white/65">{credentials}</p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
