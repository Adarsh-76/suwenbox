export type CleanupCategory = 'cache' | 'cookies' | 'localStorage' | 'indexedDB' | 'cacheStorage' | 'serviceWorkers'

export type CleanupSelection = Record<CleanupCategory, boolean>

export function validateCleanupOrigin(selectedOrigin: string, currentTabUrl: string): string | undefined {
  try {
    const selected = new URL(selectedOrigin)
    const current = new URL(currentTabUrl)
    if (!['http:', 'https:'].includes(selected.protocol) || !['http:', 'https:'].includes(current.protocol)) return
    if (selected.username || selected.password || current.username || current.password) return
    if (selected.origin !== selectedOrigin || current.origin !== selectedOrigin) return
    return selected.origin
  } catch {
    return
  }
}

export function selectedCleanupTypes(selection: CleanupSelection): Partial<Record<CleanupCategory, true>> {
  const types: Partial<Record<CleanupCategory, true>> = {}
  for (const category of ['cache', 'cookies', 'localStorage', 'indexedDB', 'cacheStorage', 'serviceWorkers'] as const) {
    if (selection[category] === true) types[category] = true
  }
  return types
}
