export type ImageLike =
  | {
      url?: string
      alt?: string
    }
  | number
  | string

export function getImageUrl(image: ImageLike | undefined | null): string | null {
  if (!image) return null
  if (typeof image === 'string') return image
  if (typeof image === 'object' && image?.url) return image.url
  return null
}

export function getImageAlt(image: ImageLike | undefined | null): string {
  if (!image) return ''
  if (typeof image === 'object') return image.alt || ''
  return ''
}

/** Canonical FFN accent (Tailwind red-300). */
export const FFN_ACCENT = '#FCA5A5'
export const FFN_ACCENT_SOFT = 'rgba(252, 165, 165, 0.7)'
export const FFN_DEFAULT_VIDEO =
  'https://femalefightnutritionist.com/static/bgvideo.549886d26b09.mp4'

/**
 * Shared content shell — same class as atnd-me Header/Footer (`container mx-auto`)
 * so left/right edges stay aligned across nav, page blocks, and footer.
 */
export const FFN_SHELL = 'container mx-auto'

/**
 * Same max-widths/padding as `container` on lg+, but no horizontal padding below lg
 * (full-bleed mobile panels). `lg:px-8` matches container's md+ padding-inline.
 */
export const FFN_SHELL_FLUSH_MOBILE =
  'mx-auto w-full sm:max-w-screen-sm md:max-w-screen-md lg:max-w-screen-lg lg:px-8 xl:max-w-screen-xl 2xl:max-w-[86rem]'
