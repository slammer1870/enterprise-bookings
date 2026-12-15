'use client'

import React from 'react'
import type { Form } from '@payloadcms/plugin-form-builder/types'

import { FormBlock } from '../../form'

type CustomFormField = {
  name: string
  label: string
  type: string
  required?: boolean
  blockType?: string
  defaultValue?: string
}

export const FfnContactBlock: React.FC<{
  title: string
  description: string
  form: Form & {
    fields: CustomFormField[]
  }
}> = ({ title, description, form }) => {
  return (
    <section id="contact" className="w-full bg-black px-6 py-16 text-white sm:px-10 lg:px-16 lg:py-24">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 text-center">
          <h2 className="mb-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
          <p className="text-base text-white/70 sm:text-lg">{description}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-6 sm:p-8 [&_label]:text-white/80 [&_input]:border-white/20 [&_input]:bg-black/40 [&_input]:text-white [&_textarea]:border-white/20 [&_textarea]:bg-black/40 [&_textarea]:text-white">
          <FormBlock enableIntro={false} form={form} />
        </div>
      </div>
    </section>
  )
}
