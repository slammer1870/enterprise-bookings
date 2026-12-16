declare module 'jsdom' {
  export class JSDOM {
    constructor(
      html?: string,
      options?: {
        url?: string
        contentType?: string
        pretendToBeVisual?: boolean
        includeNodeLocations?: boolean
        storageQuota?: number
        runScripts?: 'dangerously' | 'outside-only' | undefined
        resources?: 'usable' | undefined
      },
    )
    window: {
      document: Document
    }
  }
}
