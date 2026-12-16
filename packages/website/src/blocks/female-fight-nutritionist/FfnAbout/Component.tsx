'use client'

import React from 'react'
import Image from 'next/image'
import {
  FFN_ACCENT_SOFT,
  FFN_SHELL_FLUSH_MOBILE,
  getImageAlt,
  getImageUrl,
  type ImageLike,
} from '../shared'

function formatQuote(quote: string): string {
  return quote.replace(/^["“]|["”]$/g, '').replace(/\s*-\s*Lindsey\s*$/i, '').trim()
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
    <section className="w-full bg-white py-6 text-gray-900 xl:py-12">
      {/* Flush on mobile; lg:px-8 matches other FFN shells so edges align on large screens. */}
      <div className={`${FFN_SHELL_FLUSH_MOBILE} lg:mb-16 xl:mb-20`}>
        <div className="lg:flex lg:flex-row-reverse lg:items-stretch lg:bg-gray-400">
          <div className="px-4 py-4 md:px-8 lg:mx-0 lg:flex lg:w-7/12 lg:flex-col lg:justify-center lg:p-20 lg:text-white">
            {title ? (
              <h3 className="mb-4 text-3xl font-normal lg:text-4xl">{title}</h3>
            ) : null}
            {body ? (
              <h5 className="mb-4 text-xl font-light lg:text-2xl">{body}</h5>
            ) : null}
            {quote ? (
              <h5 className="mb-4 hidden text-xl font-light lg:block lg:text-2xl">
                &ldquo;{formatQuote(quote)}&rdquo; - Lindsey
              </h5>
            ) : null}
          </div>

          <div className="relative flex w-full items-center justify-center overflow-hidden lg:w-5/12 lg:shrink-0 lg:self-stretch">
            {imageUrl ? (
              <>
                <div
                  className="absolute inset-0 z-10 flex h-full w-full flex-col items-center justify-center p-4"
                  style={{ backgroundColor: FFN_ACCENT_SOFT }}
                >
                  <div className="w-full text-white md:px-8 lg:px-10">
                    {name ? <h3 className="mb-4 text-4xl sm:text-5xl">{name}</h3> : null}
                    <hr className="mb-4 border-white/80" />
                    {credentials ? (
                      <p className="mb-4 text-lg sm:text-2xl">{credentials}</p>
                    ) : null}
                  </div>
                </div>
                <Image
                  src={imageUrl}
                  alt={getImageAlt(image) || name || 'Nutritionist'}
                  width={640}
                  height={800}
                  className="relative z-0 h-auto w-full object-cover lg:h-full lg:min-h-full"
                />
              </>
            ) : (
              <div
                className="flex min-h-72 w-full flex-col items-center justify-center p-8 text-white"
                style={{ backgroundColor: FFN_ACCENT_SOFT }}
              >
                {name ? <h3 className="mb-4 text-4xl">{name}</h3> : null}
                {credentials ? <p className="text-lg">{credentials}</p> : null}
              </div>
            )}
          </div>

          {quote ? (
            <div className="px-4 py-4 md:px-8 lg:hidden">
              <h5 className="mb-4 text-xl font-light">
                &ldquo;{formatQuote(quote)}&rdquo; - Lindsey
              </h5>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
