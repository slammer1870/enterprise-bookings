import type { Block } from 'payload'

export const DhPricing: Block = {
  interfaceName: 'DhPricingBlock',
  slug: 'dhPricing',
  labels: {
    singular: 'Pricing (Dark Horse)',
    plural: 'Pricing (Dark Horse)',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: 'Section Title',
      defaultValue: 'Pricing',
    },
    {
      name: 'description',
      type: 'text',
      required: true,
      label: 'Description',
      defaultValue: 'We have a range of options to suit your budget and schedule.',
    },
    {
      name: 'pricingOptions',
      type: 'array',
      label: 'Pricing Options',
      minRows: 1,
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          label: 'Title',
        },
        {
          name: 'price',
          type: 'text',
          required: true,
          label: 'Price',
        },
        {
          name: 'features',
          type: 'array',
          label: 'Features',
          fields: [
            {
              name: 'feature',
              type: 'text',
              required: true,
              label: 'Feature',
            },
          ],
        },
        {
          name: 'note',
          type: 'text',
          label: 'Note',
          defaultValue:
            'If you have any questions about membership please contact info@darkhorsestrength.ie',
        },
        {
          name: 'popular',
          type: 'checkbox',
          label: 'Popular',
          defaultValue: false,
          admin: {
            description: 'Highlight this option with a Popular tag and accent border.',
          },
        },
      ],
    },
  ],
}
