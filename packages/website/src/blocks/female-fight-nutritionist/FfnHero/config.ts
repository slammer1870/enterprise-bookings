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
      name: 'backgroundVideo',
      type: 'upload',
      relationTo: 'media',
      required: false,
      label: 'Background Video',
      filterOptions: {
        mimeType: { contains: 'video' },
      },
      admin: {
        description:
          'MP4/WebM looping background. Upload under Media first (max 12MB). Falls back to the default FFN clip if empty.',
      },
    },
    {
      name: 'backgroundImage',
      type: 'upload',
      relationTo: 'media',
      required: false,
      label: 'Background Image (poster / fallback)',
      filterOptions: {
        mimeType: { contains: 'image' },
      },
      admin: {
        description:
          'Optional still used as the video poster while the clip loads (and as a fallback).',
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
