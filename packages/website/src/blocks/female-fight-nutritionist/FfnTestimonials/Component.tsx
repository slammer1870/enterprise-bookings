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

type Testimonial = {
  image?: ImageLike | null
  name?: string | null
  role?: string | null
  quote?: string | null
}

export const FfnTestimonialsBlock: React.FC<{
  title?: string | null
  testimonials?: Testimonial[] | null
}> = ({ title = 'Client Testimonials', testimonials }) => {
  return (
    <section className="w-full bg-black px-6 py-16 text-white sm:px-10 lg:px-16 lg:py-24">
      <div className="mx-auto max-w-6xl">
        {title ? (
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h2>
        ) : null}

        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          {(testimonials || []).map((t, index) => {
            const imageUrl = getImageUrl(t.image)
            return (
              <article
                key={index}
                className="flex flex-col items-center rounded-lg border border-white/10 bg-white/5 p-6 text-center"
              >
                {imageUrl ? (
                  <div className="relative mb-4 h-24 w-24 overflow-hidden rounded-full">
                    <Image
                      src={imageUrl}
                      alt={t.name || 'Client'}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                {t.quote ? (
                  <p className="mb-4 flex-1 text-sm leading-relaxed text-white/80">&ldquo;{t.quote}&rdquo;</p>
                ) : null}
                {t.name ? <h3 className="text-lg font-semibold">{t.name}</h3> : null}
                {t.role ? <p className="text-sm text-[#9B59B6]">{t.role}</p> : null}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
