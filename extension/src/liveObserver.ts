interface ObservedResource {
  host: string
  type: string
  time: number
}

interface ObserverState {
  observer?: PerformanceObserver
  pending: ObservedResource[]
  seen: Set<string>
  baseline: ObservedResource[]
}

export function startPageObserver(): { baseline: ObservedResource[]; supported: boolean; startedAt: number } {
  const store = globalThis as typeof globalThis & Record<string, unknown>
  const liveObserverKey = '__suwenboxLiveObserverV1'
  const previous = store[liveObserverKey] as ObserverState | undefined
  previous?.observer?.disconnect()
  const state: ObserverState = { pending: [], seen: new Set(), baseline: [] }
  store[liveObserverKey] = state
  const addUnique = (entry: PerformanceEntry, target: ObservedResource[]) => {
    const resource = entry as PerformanceResourceTiming
    if (typeof resource.name !== 'string') return
    try {
      const url = new URL(resource.name, location.href)
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return
      const host = url.hostname.toLowerCase().replace(/\.$/, '')
      if (!host) return
      const observation = { host, type: resource.initiatorType || 'other', time: performance.timeOrigin + resource.startTime }
      const key = `${observation.host}|${observation.type}|${observation.time}`
      if (state.seen.has(key)) return
      state.seen.add(key)
      target.push(observation)
    } catch {
      return
    }
  }
  for (const entry of performance.getEntriesByType('resource')) addUnique(entry, state.baseline)
  try {
    state.observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) addUnique(entry, state.pending)
    })
    state.observer.observe({ type: 'resource', buffered: false })
  } catch {
    state.observer = undefined
  }
  return { baseline: state.baseline, supported: Boolean(state.observer), startedAt: Date.now() }
}

export function drainPageObserver(): ObservedResource[] {
  const store = globalThis as typeof globalThis & Record<string, unknown>
  const liveObserverKey = '__suwenboxLiveObserverV1'
  const state = store[liveObserverKey] as ObserverState | undefined
  if (!state) return []
  if (state.observer) {
    for (const entry of state.observer.takeRecords()) {
      const resource = entry as PerformanceResourceTiming
      try {
        const url = new URL(resource.name, location.href)
        if (url.protocol !== 'http:' && url.protocol !== 'https:') continue
        const observation = {
          host: url.hostname.toLowerCase().replace(/\.$/, ''),
          type: resource.initiatorType || 'other',
          time: performance.timeOrigin + resource.startTime,
        }
        const key = `${observation.host}|${observation.type}|${observation.time}`
        if (observation.host && !state.seen.has(key)) {
          state.seen.add(key)
          state.pending.push(observation)
        }
      } catch {
        continue
      }
    }
  }
  const batch = state.pending.splice(0)
  return batch
}

export function pausePageObserver(): { pausedAt: number; pending: ObservedResource[] } {
  const store = globalThis as typeof globalThis & Record<string, unknown>
  const state = store.__suwenboxLiveObserverV1 as ObserverState | undefined
  if (state?.observer) {
    for (const entry of state.observer.takeRecords()) {
      const resource = entry as PerformanceResourceTiming
      try {
        const url = new URL(resource.name, location.href)
        if (url.protocol !== 'http:' && url.protocol !== 'https:') continue
        const observation = {
          host: url.hostname.toLowerCase().replace(/\.$/, ''),
          type: resource.initiatorType || 'other',
          time: performance.timeOrigin + resource.startTime,
        }
        const key = `${observation.host}|${observation.type}|${observation.time}`
        if (observation.host && !state.seen.has(key)) {
          state.seen.add(key)
          state.pending.push(observation)
        }
      } catch {
        continue
      }
    }
  }
  state?.observer?.disconnect()
  const pending = state?.pending.splice(0) ?? []
  if (state) {
    state.observer = undefined
  }
  return { pausedAt: Date.now(), pending }
}

export function resumePageObserver(): number | undefined {
  const store = globalThis as typeof globalThis & Record<string, unknown>
  const state = store.__suwenboxLiveObserverV1 as ObserverState | undefined
  if (!state || typeof PerformanceObserver === 'undefined') return
  state.pending = []
  try {
    state.observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const resource = entry as PerformanceResourceTiming
        try {
          const url = new URL(resource.name, location.href)
          if (url.protocol !== 'http:' && url.protocol !== 'https:') continue
          const observation = {
            host: url.hostname.toLowerCase().replace(/\.$/, ''),
            type: resource.initiatorType || 'other',
            time: performance.timeOrigin + resource.startTime,
          }
          const key = `${observation.host}|${observation.type}|${observation.time}`
          if (observation.host && !state.seen.has(key)) {
            state.seen.add(key)
            state.pending.push(observation)
          }
        } catch {
          continue
        }
      }
    })
    state.observer.observe({ type: 'resource', buffered: false })
    return Date.now()
  } catch {
    state.observer = undefined
    return
  }
}

export function stopPageObserver(): void {
  const store = globalThis as typeof globalThis & Record<string, unknown>
  const liveObserverKey = '__suwenboxLiveObserverV1'
  const state = store[liveObserverKey] as ObserverState | undefined
  state?.observer?.disconnect()
  delete store[liveObserverKey]
}
