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

type Step = {
  icon?: ImageLike | null
  title: string
  body?: string | null
}

export const FfnSystemBlock: React.FC<{
  title?: string | null
  intro?: string | null
  steps?: Step[] | null
}> = ({
  title = 'Building better Female Combat Athletes',
  intro = 'Our system gives you the knowledge and power to make weight easily, safely and then go on to win in three simple steps:',
  steps,
}) => {
  return (
    <section className="w-full bg-black px-6 py-16 text-white sm:px-10 lg:px-16 lg:py-24">
      <div className="mx-auto max-w-5xl">
        {title ? (
          <h2 className="mb-4 text-center text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h2>
        ) : null}
        {intro ? (
          <p className="mx-auto mb-12 max-w-3xl text-center text-base text-white/70 sm:text-lg">
            {intro}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          {(steps || []).map((step, index) => {
            const iconUrl = getImageUrl(step.icon)
            return (
              <div key={index} className="flex flex-col items-center text-center">
                {iconUrl ? (
                  <div className="relative mb-5 h-20 w-20">
                    <Image
                      src={iconUrl}
                      alt={step.title}
                      fill
                      sizes="80px"
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-white/20 text-xl font-bold text-[#9B59B6]">
                    {index + 1}
                  </div>
                )}
                <h3 className="mb-3 text-xl font-semibold uppercase tracking-wide">{step.title}</h3>
                {step.body ? <p className="text-sm leading-relaxed text-white/70">{step.body}</p> : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
