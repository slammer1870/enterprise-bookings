'use client'

import { useEffect } from 'react'

const PLACEHOLDER = 'Search by name or email'

/**
 * Payload builds the list search placeholder from top-level searchable fields.
 * Class Passes search `user.name` and `user.email`, which that label skips, so
 * the box otherwise says "Search by ID".
 */
export function ClassPassSearchPlaceholder() {
  useEffect(() => {
    const apply = () => {
      const input = document.getElementById('search-filter-input')
      if (!(input instanceof HTMLInputElement)) return
      if (input.placeholder !== PLACEHOLDER) input.placeholder = PLACEHOLDER
      if (input.getAttribute('aria-label') !== PLACEHOLDER) {
        input.setAttribute('aria-label', PLACEHOLDER)
      }
    }

    apply()
    const observer = new MutationObserver(apply)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['placeholder', 'aria-label'],
    })
    return () => observer.disconnect()
  }, [])

  return null
}
