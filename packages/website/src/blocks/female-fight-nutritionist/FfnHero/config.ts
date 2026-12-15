import type { Block } from 'payload'

export const FfnHero: Block = {
  slug: 'ffnHero',
  interfaceName: 'FfnHeroBlock',
  labels: {
    singular: 'Hero (FFN)',
    plural: 'Heroes (FFN)',
  },
  fields: [
    {
      name: 'backgroundImage',
      type: 'upload',
      relationTo: 'media',
      required: false,
      label: 'Background Image (poster / fallback)',
      admin: {
        description:
          'Optional still used as the video poster. The hero video defaults to the live-site background clip.',
      },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      required: false,
      label: 'Logo (optional; navbar usually owns the logo)',
      admin: {
        description:
          'Prefer setting the tenant navbar logo. Only use here if the hero needs its own mark.',
      },
    },
    {
      name: 'titleLine1',
      type: 'text',
      required: false,
      label: 'Title line 1',
      defaultValue: 'Female',
    },
    {
      name: 'titleLine2',
      type: 'text',
      required: false,
      label: 'Title line 2',
      defaultValue: 'Fight',
    },
    {
      name: 'titleLine3',
      type: 'text',
      required: false,
      label: 'Title line 3',
      defaultValue: 'Nutritionist',
    },
    {
      name: 'tagline',
      type: 'text',
      required: false,
      label: 'Tagline',
      defaultValue: 'Creating output optimised by input',
    },
  ],
}
