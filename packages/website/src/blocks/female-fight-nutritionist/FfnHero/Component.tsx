'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  FFN_ACCENT,
  FFN_DEFAULT_VIDEO,
  FFN_SHELL,
  getImageAlt,
  getImageUrl,
  type ImageLike,
} from '../shared'

const DESKTOP_CTAS = [
  {
    label: 'BOOK A FREE CONSULTATION TODAY',
    href: '#contact',
    backgroundColor: FFN_ACCENT,
  },
  {
    label: 'CONTACT US DIRECTLY',
    href: '#contact',
    backgroundColor: '#6B7280',
  },
] as const

export const FfnHeroBlock: React.FC<{
  backgroundVideo?: ImageLike | null
  backgroundImage?: ImageLike | null
  logo?: ImageLike | null
  titleLine1?: string | null
  titleLine2?: string | null
  titleLine3?: string | null
  tagline?: string | null
}> = ({
  backgroundVideo,
  backgroundImage,
  logo,
  titleLine1 = 'Female',
  titleLine2 = 'Fight',
  titleLine3 = 'Nutritionist',
  tagline = 'Creating output optimised by input',
}) => {
  const videoUrl = getImageUrl(backgroundVideo) || FFN_DEFAULT_VIDEO
  const bgUrl = getImageUrl(backgroundImage)
  const logoUrl = getImageUrl(logo)

  return (
    <header className="relative flex min-h-96 flex-col overflow-hidden bg-gray-900 text-white lg:h-screen lg:min-h-screen">
      <video
        autoPlay
        loop
        muted
        playsInline
        poster={bgUrl || undefined}
        className="absolute inset-0 z-0 h-full w-full object-cover"
      >
        <source src={videoUrl} type="video/mp4" />
      </video>

      {!bgUrl ? null : (
        <Image
          src={bgUrl}
          alt={getImageAlt(backgroundImage) || 'Female Fight Nutritionist'}
          className="pointer-events-none absolute inset-0 z-0 hidden object-cover"
          fill
          sizes="100vw"
          priority
          aria-hidden
        />
      )}

      <div className="absolute inset-0 z-[1] bg-gray-500/50" />

      <div className="relative z-10 flex min-h-96 w-full flex-1 flex-col pt-24 text-2xl lg:min-h-0 lg:pt-40">
        <div className={`${FFN_SHELL} flex flex-1 flex-col`}>
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt={getImageAlt(logo) || 'FFN'}
              width={120}
              height={90}
              className="mb-6 h-12 w-auto sm:h-14"
              priority
            />
          ) : null}

          <div>
            <div className="mb-0 flex flex-wrap items-baseline gap-x-4 lg:mb-4">
              {titleLine1 ? (
                <h1 className="text-4xl uppercase lg:text-6xl">{titleLine1}</h1>
              ) : null}
              {titleLine2 ? (
                <h2 className="text-4xl font-light uppercase lg:text-6xl">{titleLine2}</h2>
              ) : null}
            </div>
            {titleLine3 ? (
              <h3 className="text-4xl font-thin uppercase lg:mb-24 lg:text-6xl">{titleLine3}</h3>
            ) : null}
          </div>

          <div className="mx-auto my-12 hidden w-full max-w-sm flex-col gap-3 lg:flex">
            {DESKTOP_CTAS.map((cta) => (
              <Link
                key={cta.label}
                href={cta.href}
                className="w-full rounded-lg p-2 text-center text-lg font-light text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: cta.backgroundColor }}
              >
                {cta.label}
              </Link>
            ))}
          </div>

          {tagline ? (
            <h5 className="mt-auto mb-6 self-end whitespace-nowrap text-right text-sm uppercase sm:text-base lg:mb-8 lg:text-lg">
              {tagline}
            </h5>
          ) : null}
        </div>
      </div>
    </header>
  )
}
