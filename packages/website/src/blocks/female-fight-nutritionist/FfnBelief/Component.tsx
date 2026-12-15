'use client'

import React from 'react'
import { CMSButton, type CMSButtonProps } from '../../../components/CMSButton'

export const FfnBeliefBlock: React.FC<{
  headline?: string | null
  subheadline?: string | null
  links?: Array<{ link: CMSButtonProps }> | null
}> = ({
  headline = 'We believe Women perform best through tailored nutritional coaching',
  subheadline = 'Schedule a free 15 minute call to see how we can help you',
  links,
}) => {
  return (
    <section className="w-full bg-black px-6 py-16 text-center text-white sm:px-10 lg:px-16 lg:py-24">
      <div className="mx-auto max-w-3xl">
        {headline ? (
          <h2 className="mb-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {headline}
          </h2>
        ) : null}
        {subheadline ? (
          <p className="mb-10 text-base text-white/70 sm:text-lg">{subheadline}</p>
        ) : null}

        <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
          {(links || []).map(({ link }, index) => {
            if (!link) return null
            const isPrimary = index === 0
            return (
              <CMSButton
                key={index}
                {...link}
                appearance={link.appearance || (isPrimary ? 'default' : 'secondary')}
                size="lg"
                className="w-full font-semibold uppercase tracking-wide"
                backgroundColor={
                  link.backgroundColor ?? (isPrimary ? '#E57373' : '#2A2A2A')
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
