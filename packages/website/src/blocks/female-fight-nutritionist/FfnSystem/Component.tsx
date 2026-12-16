'use client'

import React from 'react'
import Image from 'next/image'
import { FFN_SHELL, getImageUrl, type ImageLike } from '../shared'
import { JournalIcon, ProgramIcon, PerformIcon } from '../FfnSystemIcons'

type Step = {
  icon?: ImageLike | null
  title: string
  body?: string | null
}

const DEFAULT_ICON_COMPONENTS = [JournalIcon, ProgramIcon, PerformIcon] as const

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
      className="w-full bg-white py-6 text-gray-900 xl:py-16"
    >
      <div className={FFN_SHELL}>
        {title ? (
          <h3 className="mb-4 text-3xl font-normal lg:text-4xl">{title}</h3>
        ) : null}
        {intro ? (
          <h5 className="mb-10 text-xl font-light lg:text-2xl xl:mb-24">{intro}</h5>
        ) : null}

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-3 xl:items-start xl:gap-0">
          {items.map((step, index) => {
            const mediaUrl = getImageUrl(step.icon)
            // Prefer inlined canonical icons — /ffn/*.svg 404s after host cutover redirects.
            const DefaultIcon = DEFAULT_ICON_COMPONENTS[index]
            const useMedia =
              Boolean(mediaUrl) &&
              !mediaUrl!.includes('/api/media/') &&
              !mediaUrl!.startsWith('/ffn/')
            // Odd steps (Program) flip: text left / image right on mobile.
            const flipMobile = index % 2 === 1

            const media = useMedia && mediaUrl ? (
              mediaUrl.endsWith('.svg') ? (
                <img
                  src={mediaUrl}
                  alt={step.title}
                  className="h-36 w-36 object-contain md:h-52 md:w-52 lg:h-80 lg:w-80 xl:h-48 xl:w-48"
                />
              ) : (
                <Image
                  src={mediaUrl}
                  alt={step.title}
                  width={320}
                  height={220}
                  className="h-36 w-36 object-contain md:h-52 md:w-52 lg:h-80 lg:w-80 xl:h-48 xl:w-48"
                />
              )
            ) : DefaultIcon ? (
              <DefaultIcon />
            ) : (
              <div className="flex h-36 w-36 items-center justify-center rounded-full border border-gray-300 text-2xl font-light text-gray-500 md:h-52 md:w-52 xl:h-48 xl:w-48">
                {index + 1}
              </div>
            )

            return (
              <div
                key={`${step.title}-${index}`}
                className={
                  flipMobile
                    ? 'col-span-1 grid grid-flow-col grid-cols-2 gap-3 xl:grid-flow-row xl:grid-cols-1'
                    : 'col-span-1 grid grid-cols-2 gap-3 xl:grid-flow-row xl:grid-cols-1'
                }
              >
                <div
                  className={
                    flipMobile
                      ? 'order-3 col-span-1 row-span-2 xl:order-2 xl:row-span-1 xl:flex xl:justify-center'
                      : 'col-span-1 row-span-2 xl:order-2 xl:row-span-1 xl:flex xl:justify-center'
                  }
                >
                  {media}
                </div>
                <div
                  className={
                    flipMobile
                      ? 'order-1 col-span-1 flex items-end xl:order-1 xl:mb-4 xl:items-end xl:justify-center xl:border-b xl:border-gray-300 xl:pb-2'
                      : 'col-span-1 flex items-end xl:order-1 xl:mb-4 xl:items-end xl:justify-center xl:border-b xl:border-gray-300 xl:pb-2'
                  }
                >
                  <h5 className="text-xl font-light md:text-2xl xl:mb-0 xl:text-3xl">
                    {step.title}
                  </h5>
                </div>
                {step.body ? (
                  <div
                    className={
                      flipMobile
                        ? 'order-2 col-span-1 xl:order-3'
                        : 'col-span-1 xl:order-3'
                    }
                  >
                    <p className="text-sm font-thin md:text-base lg:text-xl xl:px-4 xl:pt-6 xl:text-center">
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
