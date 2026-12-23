import type { CollectionConfig, Config, Plugin } from 'payload'

const PLACEHOLDER_COMPONENT =
  '@/components/admin/ClassPassSearchPlaceholder#ClassPassSearchPlaceholder'

/** Show "Search by name or email" on the Class Passes list search box. */
export function classPassSearchPlaceholderPlugin(): Plugin {
  return (incomingConfig: Config): Config => {
    const collections = (incomingConfig.collections || []).map((coll): CollectionConfig => {
      if (!('slug' in coll) || coll.slug !== 'class-passes') return coll
      const admin = coll.admin ?? {}
      const components = admin.components ?? {}
      const beforeList = Array.isArray(components.beforeList) ? components.beforeList : []
      if (beforeList.includes(PLACEHOLDER_COMPONENT)) return coll
      return {
        ...coll,
        admin: {
          ...admin,
          components: {
            ...components,
            beforeList: [...beforeList, PLACEHOLDER_COMPONENT],
          },
        },
      }
    })
    return { ...incomingConfig, collections }
  }
}
