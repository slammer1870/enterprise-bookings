import type { Block, CollectionSlug } from 'payload'

export const FfnContact: Block = {
  slug: 'ffnContact',
  interfaceName: 'FfnContactBlock',
  labels: {
    singular: 'Contact (FFN)',
    plural: 'Contact (FFN)',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: 'Section Title',
      defaultValue: 'Contact Us',
    },
    {
      name: 'description',
      type: 'text',
      required: true,
      label: 'Description',
      defaultValue: 'Let us help you with anything we can by filling in this form.',
    },
    {
      name: 'form',
      type: 'relationship',
      relationTo: 'forms' as CollectionSlug,
      required: true,
      hasMany: false,
      label: 'Contact Form',
    },
  ],
}
