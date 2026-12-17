import type { Block } from 'payload'

export const FfnAbout: Block = {
  slug: 'ffnAbout',
  interfaceName: 'FfnAboutBlock',
  labels: {
    singular: 'About (FFN)',
    plural: 'About (FFN)',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: false,
      label: 'Section Title',
      defaultValue: 'Expert Programming by Experienced Nutritionists',
    },
    {
      name: 'body',
      type: 'textarea',
      required: false,
      label: 'Body',
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: false,
      label: 'Portrait Image',
    },
    {
      name: 'name',
      type: 'text',
      required: false,
      label: 'Name',
      defaultValue: 'Lindsey Doyle',
    },
    {
      name: 'credentials',
      type: 'textarea',
      required: false,
      label: 'Credentials',
    },
    {
      name: 'quote',
      type: 'textarea',
      required: false,
      label: 'Quote',
    },
  ],
}
