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

export const FfnHeroBlock: React.FC<{
  backgroundImage?: ImageLike | null
  logo?: ImageLike | null
  titleLine1?: string | null
  titleLine2?: string | null
  titleLine3?: string | null
  tagline?: string | null
}> = ({
  backgroundImage,
  logo,
  titleLine1 = 'Female',
  titleLine2 = 'Fight',
  titleLine3 = 'Nutritionist',
  tagline = 'Creating output optimised by input',
}) => {
  const bgUrl = getImageUrl(backgroundImage)
  const logoUrl = getImageUrl(logo)

  return (
    <section className="relative min-h-[85vh] w-full overflow-hidden bg-black text-white">
      {bgUrl && (
        <Image
          src={bgUrl}
          alt={getImageAlt(backgroundImage) || 'Female Fight Nutritionist'}
          className="object-cover"
          fill
          sizes="100vw"
          priority
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black" />

      <div className="relative z-10 flex min-h-[85vh] flex-col justify-between px-6 py-10 sm:px-10 lg:px-16">
        <div className="flex items-start justify-between gap-4">
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt={getImageAlt(logo) || 'FFN'}
              width={120}
              height={120}
              className="h-16 w-auto sm:h-20"
              priority
            />
          ) : (
            <div className="h-16" />
          )}
        </div>

        <div className="max-w-3xl">
          <h1 className="font-sans text-5xl font-bold uppercase leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
            <span className="block">{titleLine1}</span>
            <span className="block">{titleLine2}</span>
            <span className="block">{titleLine3}</span>
          </h1>
        </div>

        {tagline ? (
          <p className="self-end max-w-md text-right text-xs font-medium uppercase tracking-[0.2em] text-white/90 sm:text-sm">
            {tagline}
          </p>
        ) : (
          <div />
        )}
      </div>
    </section>
  )
}
