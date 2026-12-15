import type { Block } from 'payload'

export const FfnSystem: Block = {
  slug: 'ffnSystem',
  interfaceName: 'FfnSystemBlock',
  labels: {
    singular: 'System Steps (FFN)',
    plural: 'System Steps (FFN)',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: false,
      label: 'Section Title',
      defaultValue: 'Building better Female Combat Athletes',
    },
    {
      name: 'intro',
      type: 'textarea',
      required: false,
      label: 'Intro',
      defaultValue:
        'Our system gives you the knowledge and power to make weight easily, safely and then go on to win in three simple steps:',
    },
    {
      name: 'steps',
      type: 'array',
      label: 'Steps',
      minRows: 1,
      maxRows: 6,
      fields: [
        {
          name: 'icon',
          type: 'upload',
          relationTo: 'media',
          required: false,
          label: 'Icon',
        },
        {
          name: 'title',
          type: 'text',
          required: true,
          label: 'Step Title',
        },
        {
          name: 'body',
          type: 'textarea',
          required: false,
          label: 'Step Body',
        },
      ],
    },
  ],
}
