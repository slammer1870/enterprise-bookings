'use client'

import React from 'react'
import Image from 'next/image'
import { getImageUrl, type ImageLike } from '../shared'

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
    <section className="w-full bg-white px-4 py-6 text-gray-600">
      <div className="container mx-auto">
        {title ? (
          <h1 className="mb-8 text-3xl text-gray-900 lg:hidden">{title}</h1>
        ) : null}

        <div className="flex flex-wrap items-start justify-between">
          {(testimonials || []).map((t, index) => {
            const imageUrl = getImageUrl(t.image)
            return (
              <article
                key={`${t.name || 'client'}-${index}`}
                className="mb-12 flex w-full items-center justify-around lg:w-1/3 lg:items-start lg:px-2"
              >
                {imageUrl ? (
                  <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full lg:h-36 lg:w-36">
                    <Image
                      src={imageUrl}
                      alt={t.name || 'Client'}
                      fill
                      sizes="(max-width: 1024px) 112px, 144px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="w-2/3 pl-4">
                  {t.quote ? <p className="mb-2 lg:text-xl">{t.quote}</p> : null}
                  {t.name ? (
                    <h3 className="mb-2 text-xl font-medium text-gray-900 lg:text-2xl">
                      {t.name}
                    </h3>
                  ) : null}
                  {t.role ? (
                    <h5 className="text-lg font-light text-gray-900 lg:text-xl">{t.role}</h5>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
