'use client'

import React from 'react'
import type { Form } from '@payloadcms/plugin-form-builder/types'

import { FormBlock } from '../../form'
import { FFN_SHELL } from '../shared'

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
    <section id="contact" className="w-full bg-white py-16 text-gray-900 lg:py-24">
      <div className={`${FFN_SHELL} items-center justify-between lg:flex lg:flex-row lg:gap-12`}>
        <div className="mb-8 w-full max-w-screen-sm lg:mb-0">
          <h1 className="mb-4 text-3xl font-medium">{title}</h1>
          <p className="mb-2 text-base text-gray-700 sm:text-lg">{description}</p>
        </div>
        <div className="w-full max-w-screen-sm [&_label]:mb-2 [&_label]:block [&_label]:text-sm [&_label]:font-bold [&_label]:text-gray-700 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-gray-300 [&_input]:bg-white [&_input]:px-4 [&_input]:py-2 [&_input]:text-gray-700 [&_textarea]:w-full [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-gray-300 [&_textarea]:bg-white [&_textarea]:px-4 [&_textarea]:py-2 [&_textarea]:text-gray-700 [&_button]:ml-auto [&_button]:rounded [&_button]:bg-gray-600 [&_button]:px-4 [&_button]:py-2 [&_button]:font-medium [&_button]:text-white">
          <FormBlock enableIntro={false} form={form} />
        </div>
      </div>
    </section>
  )
}
