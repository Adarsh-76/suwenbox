interface ExtensionTab {
  id?: number
  url?: string
}

interface ScriptResult<T> {
  result?: T
}

interface ExtensionStorageArea {
  get(keys: string | string[], callback: (items: Record<string, unknown>) => void): void
  set(items: Record<string, unknown>, callback?: () => void): void
  remove(keys: string | string[], callback?: () => void): void
}

declare const chrome: {
  tabs: {
    query(query: { active: boolean; currentWindow: boolean }, callback: (tabs: ExtensionTab[]) => void): void
    create(properties: { url: string }): void
  }
  scripting: {
    executeScript<T>(injection: {
      target: { tabId: number }
      func: () => T
    }, callback: (results: ScriptResult<T>[]) => void): void
  }
  storage: {
    local: ExtensionStorageArea
    session: ExtensionStorageArea
  }
  runtime: {
    lastError?: { message?: string }
    getURL(path: string): string
  }
}
