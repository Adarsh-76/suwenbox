interface ExtensionTab {
  id?: number
  url?: string
  title?: string
}

interface ScriptResult<T> {
  result?: T
}

interface ExtensionStorageArea {
  get(keys: string | string[], callback: (items: Record<string, unknown>) => void): void
  set(items: Record<string, unknown>, callback?: () => void): void
  remove(keys: string | string[], callback?: () => void): void
}

interface ExtensionStorageChange {
  oldValue?: unknown
  newValue?: unknown
}

declare const chrome: {
  tabs: {
    query(query: { active?: boolean; currentWindow?: boolean }, callback: (tabs: ExtensionTab[]) => void): void
    get(tabId: number, callback: (tab: ExtensionTab) => void): void
    create(properties: { url: string }, callback?: (tab: ExtensionTab) => void): void
    onUpdated: { addListener(callback: (tabId: number, changeInfo: { url?: string; status?: string }, tab: ExtensionTab) => void): void }
    onRemoved: { addListener(callback: (tabId: number) => void): void }
  }
  scripting: {
    executeScript<T>(injection: {
      target: { tabId: number }
      func: (...args: never[]) => T
      args?: unknown[]
      world?: 'ISOLATED' | 'MAIN'
    }, callback: (results: ScriptResult<T>[]) => void): void
  }
  browsingData: {
    remove(options: { origins: string[] }, dataToRemove: Record<string, boolean>, callback: () => void): void
  }
  declarativeNetRequest: {
    getDynamicRules(callback: (rules: Array<{
      id: number
      priority: number
      action: { type: 'block' }
      condition: {
        requestDomains: string[]
        excludedInitiatorDomains?: string[]
        resourceTypes?: string[]
        urlFilter?: string
      }
    }>) => void): void
    updateDynamicRules(update: {
      removeRuleIds: number[]
      addRules: Array<{
        id: number
        priority: number
        action: { type: 'block' }
        condition: {
          requestDomains: string[]
          excludedInitiatorDomains?: string[]
          resourceTypes?: string[]
          urlFilter?: string
        }
      }>
    }, callback: () => void): void
  }
  permissions: {
    request(permissions: { permissions?: string[]; origins?: string[] }, callback: (granted: boolean) => void): void
    contains(permissions: { permissions?: string[]; origins?: string[] }, callback: (contains: boolean) => void): void
    remove(permissions: { permissions?: string[]; origins?: string[] }, callback: (removed: boolean) => void): void
    getAll(callback: (permissions: { permissions?: string[]; origins?: string[] }) => void): void
    onAdded: { addListener(callback: (permissions: { permissions?: string[]; origins?: string[] }) => void): void }
    onRemoved: { addListener(callback: (permissions: { permissions?: string[]; origins?: string[] }) => void): void }
  }
  action: {
    setBadgeText(details: { text: string; tabId?: number }): void
    setBadgeBackgroundColor(details: { color: string; tabId?: number }): void
    setTitle(details: { title: string; tabId?: number }): void
  }
  storage: {
    local: ExtensionStorageArea
    session: ExtensionStorageArea
    onChanged: {
      addListener(callback: (changes: Record<string, ExtensionStorageChange>, areaName: string) => void): void
    }
  }
  alarms: {
    create(name: string, alarmInfo: { delayInMinutes?: number; periodInMinutes?: number }): void
    clear(name: string, callback?: (wasCleared: boolean) => void): void
    onAlarm: {
      addListener(callback: (alarm: { name: string }) => void): void
    }
  }
  runtime: {
    id: string
    lastError?: { message?: string }
    getURL(path: string): string
    getManifest(): { version: string }
    sendMessage(message: unknown, callback?: (response: unknown) => void): void
    onInstalled: { addListener(callback: (details: { reason?: string }) => void): void }
    onStartup: { addListener(callback: () => void): void }
    onMessage: {
      addListener(callback: (message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => boolean | void): void
    }
  }
}
