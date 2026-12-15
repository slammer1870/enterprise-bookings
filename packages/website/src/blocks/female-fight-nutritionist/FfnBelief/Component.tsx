'use client'

import React from 'react'
import { CMSButton, type CMSButtonProps } from '../../../components/CMSButton'
import { FFN_ACCENT } from '../shared'

export const FfnBeliefBlock: React.FC<{
  headline?: string | null
  subheadline?: string | null
  links?: Array<{ link: CMSButtonProps }> | null
}> = ({
  headline = 'We believe Women perform best through tailored nutritional coaching',
  subheadline = 'Schedule a free 15 minute call to see how we can help you',
  links,
}) => {
  const ctaLinks = (links || []).filter((item) => item?.link)

  return (
    <section className="w-full bg-white px-4 py-6 text-gray-900 md:px-20 lg:hidden">
      <div className="container mx-auto">
        {headline ? <h5 className="mb-5 text-2xl font-normal">{headline}</h5> : null}
        {subheadline ? (
          <h6 className="mb-5 text-lg font-thin text-gray-800">{subheadline}</h6>
        ) : null}

        <div className="mx-auto flex w-full max-w-screen-sm flex-col gap-3">
          {ctaLinks.map(({ link }, index) => {
            if (!link) return null
            const isPrimary = index === 0
            return (
              <CMSButton
                key={index}
                {...link}
                appearance={link.appearance || (isPrimary ? 'default' : 'secondary')}
                size="lg"
                className="w-full rounded-lg font-light"
                backgroundColor={
                  link.backgroundColor ?? (isPrimary ? FFN_ACCENT : '#6B7280')
                }
                foregroundColor={link.foregroundColor ?? '#FFFFFF'}
              />
            )
          })}
        </div>
      </div>
    </section>
  )
}
