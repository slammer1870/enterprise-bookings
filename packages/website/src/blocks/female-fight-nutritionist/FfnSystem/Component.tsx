'use client'

import React from 'react'
import Image from 'next/image'
import { getImageUrl, type ImageLike } from '../shared'

type Step = {
  icon?: ImageLike | null
  title: string
  body?: string | null
}

const DEFAULT_ICONS = ['/ffn/journal.svg', '/ffn/program.svg', '/ffn/perform.svg'] as const

export const FfnSystemBlock: React.FC<{
  title?: string | null
  intro?: string | null
  steps?: Step[] | null
}> = ({
  title = 'Building better Female Combat Athletes',
  intro = 'Our system gives you the knowledge and power to make weight easily, safely and then go on to win in three simple steps:',
  steps,
}) => {
  const items = steps || []

  return (
    <section
      id="features"
      className="w-full bg-white px-4 py-6 text-gray-900 xl:py-16"
    >
      <div className="container mx-auto">
        {title ? (
          <h3 className="mb-4 text-3xl font-normal lg:text-4xl">{title}</h3>
        ) : null}
        {intro ? (
          <h5 className="mb-10 text-xl font-light lg:text-2xl xl:mb-24">{intro}</h5>
        ) : null}

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-3 xl:gap-0">
          {items.map((step, index) => {
            const iconUrl = getImageUrl(step.icon) || DEFAULT_ICONS[index] || null
            return (
              <div
                key={`${step.title}-${index}`}
                className="grid grid-cols-2 grid-rows-[auto_1fr] gap-3 xl:grid-flow-row xl:grid-cols-1"
              >
                <div className="col-span-1 flex items-end xl:order-first xl:mb-4 xl:h-8 xl:justify-center xl:border-b xl:border-gray-300">
                  <h5 className="text-xl font-light md:text-2xl lg:mb-4 lg:text-3xl">
                    {step.title}
                  </h5>
                </div>
                <div className="col-span-1 row-span-2 xl:order-last xl:row-span-1 xl:flex xl:justify-center">
                  {iconUrl ? (
                    iconUrl.endsWith('.svg') ? (
                      // eslint-disable-next-line @next/next/no-img-element -- local/public SVG illustrations
                      <img
                        src={iconUrl}
                        alt={step.title}
                        className="h-36 w-36 object-contain md:h-52 md:w-52 lg:h-80 lg:w-80 xl:h-48 xl:w-48"
                      />
                    ) : (
                      <Image
                        src={iconUrl}
                        alt={step.title}
                        width={320}
                        height={220}
                        className="h-36 w-36 object-contain md:h-52 md:w-52 lg:h-80 lg:w-80 xl:h-48 xl:w-48"
                      />
                    )
                  ) : (
                    <div className="flex h-36 w-36 items-center justify-center rounded-full border border-gray-300 text-2xl font-light text-gray-500 md:h-52 md:w-52 xl:h-48 xl:w-48">
                      {index + 1}
                    </div>
                  )}
                </div>
                {step.body ? (
                  <div className="col-span-1 xl:row-span-1">
                    <p className="text-sm font-thin md:text-base lg:text-xl xl:px-4 xl:pt-6">
                      {step.body}
                    </p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
