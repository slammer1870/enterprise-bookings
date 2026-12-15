import type { Block } from 'payload'

export const FfnTestimonials: Block = {
  slug: 'ffnTestimonials',
  interfaceName: 'FfnTestimonialsBlock',
  labels: {
    singular: 'Testimonials (FFN)',
    plural: 'Testimonials (FFN)',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: false,
      label: 'Section Title',
      defaultValue: 'Client Testimonials',
    },
    {
      name: 'testimonials',
      type: 'array',
      label: 'Testimonials',
      minRows: 1,
      maxRows: 12,
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          required: false,
          label: 'Profile Image',
        },
        {
          name: 'name',
          type: 'text',
          required: false,
          label: 'Name',
        },
        {
          name: 'role',
          type: 'text',
          required: false,
          label: 'Role / Title',
        },
        {
          name: 'quote',
          type: 'textarea',
          required: false,
          label: 'Quote',
        },
      ],
    },
  ],
}
