import type { Block } from 'payload'
import { linkGroup } from '../../../fields/linkGroup'

export const FfnBelief: Block = {
  slug: 'ffnBelief',
  interfaceName: 'FfnBeliefBlock',
  labels: {
    singular: 'Belief + CTA (FFN)',
    plural: 'Belief + CTA (FFN)',
  },
  fields: [
    {
      name: 'headline',
      type: 'text',
      required: false,
      label: 'Headline',
      defaultValue: 'We believe Women perform best through tailored nutritional coaching',
    },
    {
      name: 'subheadline',
      type: 'text',
      required: false,
      label: 'Subheadline',
      defaultValue: 'Schedule a free 15 minute call to see how we can help you',
    },
    linkGroup({
      appearances: ['default', 'outline', 'secondary'],
      overrides: {
        label: 'Buttons',
        admin: {
          initCollapsed: false,
          description: 'Primary and secondary CTAs (e.g. Book consultation, Contact).',
        },
      },
    }),
  ],
}
