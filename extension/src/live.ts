import { analyzeResources, categoryExplanations, type PageReport, type ResourceCategory } from './scanner.js'
import {
  activeElapsedMs,
  compareScans,
  isAuthorizedLiveOrigin,
  remainingMs,
  sanitizeLiveEvents,
  transitionLiveSession,
  type LiveEvent,
  type LiveSession,
  type LiveStatus,
} from './liveScan.js'
import { drainPageObserver, pausePageObserver, resumePageObserver, startPageObserver, stopPageObserver } from './liveObserver.js'
import { protectionRuleIdEnd, protectionRuleIdStart } from './blocker.js'

const targetDomain = document.querySelector<HTMLElement>('#target-domain')!
const stateMessage = document.querySelector<HTMLElement>('#state-message')!
const eventsCount = document.querySelector<HTMLElement>('#event-count')!
const elapsedElement = document.querySelector<HTMLElement>('#elapsed')!
const remainingElement = document.querySelector<HTMLElement>('#remaining')!
const eventIds = new Set<string>()
let session: LiveSession | undefined
let events: LiveEvent[] = []
let baselineReport: PageReport | undefined
let timer: number | undefined
let expiryTimer: number | undefined
let busy = false
let displayPaused = false
let lastRenderedCount = -1

function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function elapsed() {
  if (!session) return 0
  return activeElapsedMs(session)
}

function updateControls() {
  const running = session?.status === 'running'
  const paused = session?.status === 'paused'
  document.querySelector<HTMLButtonElement>('#pause')!.disabled = !running
  document.querySelector<HTMLButtonElement>('#resume')!.disabled = !paused
  document.querySelector<HTMLButtonElement>('#stop')!.disabled = !running && !paused
  document.querySelector<HTMLButtonElement>('#cancel')!.disabled = !running && !paused
  document.querySelector<HTMLElement>('#activity-indicator')!.parentElement!.classList.toggle('is-running', running)
}

function updateClock() {
  if (!session) return
  elapsedElement.textContent = formatDuration(elapsed())
  remainingElement.textContent = formatDuration(remainingMs(session))
}

function findingFor(event: LiveEvent) {
  return analyzeResources(session!.origin, [{ host: event.host, type: event.type }], event.timestamp).domains[0]
}

function categorizedEvents() {
  return events.map((event) => ({ event, finding: findingFor(event) })).filter((item) => item.finding)
}

function renderSummary() {
  const classified = categorizedEvents()
  const external = new Set(classified.filter(({ finding }) => finding!.kind !== 'first-party').map(({ event }) => event.host))
  const trackerCount = classified.filter(({ finding }) => finding!.kind === 'known-tracker').length
  document.querySelector<HTMLElement>('#total-resources')!.textContent = String(events.length)
  document.querySelector<HTMLElement>('#external-domains')!.textContent = String(external.size)
  document.querySelector<HTMLElement>('#tracker-matches')!.textContent = String(trackerCount)
  eventsCount.textContent = String(events.filter((event) => event.phase === 'live').length)
}

function renderTimeline() {
  const liveEvents = events.filter((event) => event.phase === 'live')
  const timeline = document.querySelector<HTMLElement>('#timeline')!
  timeline.replaceChildren()
  const idle = document.querySelector<HTMLElement>('#idle-message')!
  idle.hidden = liveEvents.length > 0
  if (!liveEvents.length) {
    idle.textContent = 'No new resource activity observed during this interval.'
    return
  }
  const buckets = new Map<number, number>()
  for (const event of liveEvents) {
    const minute = Math.floor(Math.max(0, Date.parse(event.timestamp) - Date.parse(session!.startedAt)) / 60_000)
    buckets.set(minute, (buckets.get(minute) ?? 0) + 1)
  }
  const max = Math.max(...buckets.values())
  for (const [minute, count] of [...buckets].sort((a, b) => a[0] - b[0])) {
    const bar = document.createElement('span')
    bar.className = 'timeline-bar'
    bar.style.height = `${Math.max(6, count / max * 90)}%`
    bar.title = `${count} observed live event${count === 1 ? '' : 's'} in observation minute ${minute + 1}`
    timeline.append(bar)
  }
  timeline.setAttribute('aria-label', `Actual live resource events by observation minute: ${[...buckets.values()].join(', ')}`)
}

function renderCategoryChart() {
  const chart = document.querySelector<HTMLElement>('#category-chart')!
  chart.replaceChildren()
  const counts = new Map<ResourceCategory, number>()
  for (const { finding } of categorizedEvents()) {
    if (finding!.kind !== 'first-party') counts.set(finding!.category, (counts.get(finding!.category) ?? 0) + 1)
  }
  const maximum = Math.max(1, ...counts.values())
  for (const [category, count] of counts) {
    const row = document.createElement('div')
    row.className = 'chart-row'
    const label = document.createElement('span')
    label.textContent = category
    const track = document.createElement('span')
    track.className = 'chart-track'
    const bar = document.createElement('span')
    bar.style.width = `${count / maximum * 100}%`
    track.append(bar)
    const total = document.createElement('strong')
    total.textContent = String(count)
    row.title = categoryExplanations[category]
    row.append(label, track, total)
    chart.append(row)
  }
  if (!counts.size) chart.textContent = 'No third-party resource categories observed yet.'
}

function renderNetwork() {
  const svg = document.querySelector<SVGSVGElement>('#network')!
  svg.replaceChildren()
  const namespace = 'http://www.w3.org/2000/svg'
  const make = (name: string, attributes: Record<string, string>) => {
    const element = document.createElementNS(namespace, name)
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
    return element
  }
  const domain = session!.origin ? new URL(session!.origin).hostname : 'selected page'
  const domains = [...new Set(events.filter((event) => event.phase === 'live').map((event) => event.host))]
  const center = { x: 400, y: 205 }
  const positions = new Map<string, { x: number; y: number }>([[domain, center]])
  domains.forEach((host, index) => {
    const angle = (index / Math.max(1, domains.length)) * Math.PI * 2 - Math.PI / 2
    positions.set(host, { x: center.x + Math.cos(angle) * 155, y: center.y + Math.sin(angle) * 145 })
  })
  for (const host of domains) {
    const point = positions.get(host)!
    svg.append(make('line', { x1: String(center.x), y1: String(center.y), x2: String(point.x), y2: String(point.y), stroke: '#54735f', 'stroke-width': '1.5' }))
  }
  for (const [host, point] of positions) {
    const group = make('g', { role: 'img', 'aria-label': host })
    group.append(make('circle', { cx: String(point.x), cy: String(point.y), r: host === domain ? '29' : '19', fill: host === domain ? '#69d99f' : '#8ba8ee' }))
    const label = make('text', { x: String(point.x), y: String(point.y + 38), 'text-anchor': 'middle', fill: '#eaf5ee', 'font-size': '11' })
    label.textContent = host.length > 31 ? `${host.slice(0, 28)}…` : host
    group.append(label)
    svg.append(group)
  }
}

function renderRecentDomains() {
  const target = document.querySelector<HTMLElement>('#recent-domains')!
  target.replaceChildren()
  for (const host of [...new Set(events.filter((event) => event.phase === 'live').map((event) => event.host))].slice(-12).reverse()) {
    const pill = document.createElement('span')
    pill.textContent = host
    target.append(pill)
  }
}

function renderLog() {
  const rows = document.querySelector<HTMLTableSectionElement>('#activity-rows')!
  rows.replaceChildren()
  const search = document.querySelector<HTMLInputElement>('#log-search')!.value.trim().toLowerCase()
  const category = document.querySelector<HTMLSelectElement>('#log-category')!.value
  const sort = document.querySelector<HTMLSelectElement>('#log-sort')!.value
  const classified = categorizedEvents().filter(({ event, finding }) => {
    if (search && !event.host.includes(search)) return false
    if (category === 'first-party' && finding!.kind !== 'first-party') return false
    if (category === 'third-party' && finding!.kind !== 'other-third-party') return false
    if (category !== 'all' && category !== 'first-party' && category !== 'third-party' && finding!.category !== category) return false
    return true
  }).sort((a, b) => (Date.parse(a.event.timestamp) - Date.parse(b.event.timestamp)) * (sort === 'newest' ? -1 : 1))

  for (const { event, finding } of classified) {
    const row = document.createElement('tr')
    const values = [
      new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      event.host,
      event.type,
      finding!.kind.replaceAll('-', ' '),
      finding!.category,
      `${event.phase === 'baseline' ? 'Resource Timing API baseline' : 'PerformanceObserver live'} · ${categoryExplanations[finding!.category]}`,
      finding!.kind === 'known-tracker' ? 'Review whether this resource is needed; a match is not proof of collection.' : finding!.kind === 'other-third-party' ? 'Review whether this third-party resource is necessary.' : 'No action suggested by this observation alone.',
    ]
    for (const value of values) {
      const cell = document.createElement('td')
      cell.textContent = value
      row.append(cell)
    }
    rows.append(row)
  }
}

function renderAll() {
  renderSummary()
  renderTimeline()
  renderCategoryChart()
  renderNetwork()
  renderRecentDomains()
  if (!displayPaused) renderLog()
}

function setVerification(status: LiveStatus, message: string) {
  if (!session) return
  const completed = 1
  const unsupported = /unsupported/i.test(message) ? 1 : 0
  const failed = status === 'failed' || status === 'navigation' ? 1 : 0
  document.querySelector<HTMLElement>('#verification')!.replaceChildren()
  const fields: Array<[string, string]> = [
    ['Session identifier', session.id],
    ['Target origin', session.origin],
    ['Start time', new Date(session.startedAt).toLocaleString()],
    ['End time', status === 'running' || status === 'paused' ? 'Monitoring active' : new Date().toLocaleString()],
    ['Actual active duration', formatDuration(elapsed())],
    ['Observation modules attempted', String(completed)],
    ['Unsupported checks', String(unsupported)],
    ['Failed checks', String(failed)],
    ['Detection dataset', 'EasyPrivacy snapshot aaee923aca50be1c02b351b7d8e79e0388746bc6'],
    ['Session status', status],
  ]
  for (const [term, value] of fields) {
    const dt = document.createElement('dt')
    const dd = document.createElement('dd')
    dt.textContent = term
    dd.textContent = value
    document.querySelector<HTMLElement>('#verification')!.append(dt, dd)
  }
  stateMessage.textContent = message
  document.title = `${status === 'running' ? 'Live' : status} scan · SuwenBox`
}

function cleanupObserver(done: () => void) {
  if (!session) return done()
  chrome.scripting.executeScript({ target: { tabId: session.tabId }, func: stopPageObserver }, () => done())
}

function stop(status: Extract<LiveStatus, 'completed' | 'cancelled' | 'failed' | 'navigation'>, message: string) {
  if (!session || (session.status !== 'running' && session.status !== 'paused')) return
  window.clearInterval(timer)
  window.clearTimeout(expiryTimer)
  session = {
    ...session,
    status,
    elapsedBeforeResume: elapsed(),
    resumedAt: undefined,
  }
  updateControls()
  updateClock()
  setVerification(status, message)
  void chrome.storage.session.remove(['liveSession'])
  cleanupObserver(() => undefined)
}

function readSelectedTab(callback: (url?: string, denied?: string) => void) {
  if (!session) return callback(undefined, 'The monitoring session is missing.')
  chrome.tabs.get(session.tabId, (tab) => {
    if (chrome.runtime.lastError) return callback(undefined, chrome.runtime.lastError.message ?? 'The monitored tab is no longer available.')
    callback(tab.url)
  })
}

function acceptBatch(raw: unknown, phase: 'baseline' | 'live') {
  if (phase === 'live' && session?.status !== 'running') return
  const added = sanitizeLiveEvents(raw, phase, eventIds)
  if (!added.length) return
  events.push(...added)
  events.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
  if (events.length !== lastRenderedCount) {
    lastRenderedCount = events.length
    renderAll()
  }
}

function poll() {
  if (!session || session.status !== 'running' || busy) return
  updateClock()
  if (remainingMs(session) <= 0) {
    stop('completed', 'The selected observation duration completed. Monitoring stopped.')
    return
  }
  busy = true
  readSelectedTab((url, error) => {
    if (error) {
      busy = false
      stop('failed', error)
      return
    }
    if (!isAuthorizedLiveOrigin(session!.origin, url ?? '')) {
      busy = false
      stop('navigation', 'Monitoring stopped because the selected tab changed origin or became restricted. Start a new session to authorize another origin.')
      return
    }
    chrome.scripting.executeScript({ target: { tabId: session!.tabId }, func: drainPageObserver }, (results) => {
      const errorMessage = chrome.runtime.lastError?.message
      busy = false
      if (errorMessage) {
        stop('failed', `The browser stopped allowing observation: ${errorMessage}`)
        return
      }
      if (remainingMs(session!) <= 0) {
        stop('completed', 'The selected observation duration completed. Monitoring stopped.')
        return
      }
      acceptBatch(results?.[0]?.result, 'live')
    })
  })
}

function beginMonitoring(rawSession: unknown) {
  if (!rawSession || typeof rawSession !== 'object') {
    stateMessage.textContent = 'No user-authorized live session is available. Return to the extension popup to start monitoring.'
    return
  }
  const value = rawSession as Partial<LiveSession>
  if (typeof value.id !== 'string' || typeof value.tabId !== 'number' || !Number.isSafeInteger(value.tabId) || typeof value.origin !== 'string'
    || typeof value.startedAt !== 'string' || typeof value.durationMs !== 'number' || !Number.isFinite(value.durationMs)
    || ![30_000, 60_000, 120_000, 300_000].includes(value.durationMs)
    || value.status !== 'running' || !Number.isFinite(value.resumedAt)) {
    stateMessage.textContent = 'The live session is invalid or expired. Start a new scan from the extension popup.'
    return
  }
  try {
    const origin = new URL(value.origin)
    if (origin.origin !== value.origin || (origin.protocol !== 'http:' && origin.protocol !== 'https:')) {
      stateMessage.textContent = 'The live session target is not a valid web origin.'
      return
    }
  } catch {
    stateMessage.textContent = 'The live session target is not a valid web origin.'
    return
  }
  session = value as LiveSession
  void chrome.storage.session.remove(['liveSession'])
  targetDomain.textContent = new URL(session.origin).hostname
  updateControls()
  readSelectedTab((url, tabError) => {
    if (tabError || !isAuthorizedLiveOrigin(session!.origin, url ?? '')) {
      stop('navigation', 'Live monitoring was not started because the selected tab is no longer at the authorized origin.')
      return
    }
    chrome.scripting.executeScript({ target: { tabId: session!.tabId }, func: startPageObserver }, (results) => {
    const error = chrome.runtime.lastError
    if (error) {
      stop('failed', `Permission required or tab restricted: ${error.message ?? 'the browser denied access'}. Reopen the extension popup on an HTTP(S) site to authorize a new scan.`)
      return
    }
    if (session?.status !== 'running') {
      chrome.scripting.executeScript({ target: { tabId: value.tabId! }, func: stopPageObserver }, () => undefined)
      return
    }
    readSelectedTab((currentUrl, tabError) => {
      if (tabError) {
        stop('failed', `The selected tab could not be revalidated: ${tabError}`)
        return
      }
      if (!isAuthorizedLiveOrigin(session!.origin, currentUrl ?? '')) {
        stop('navigation', 'Monitoring stopped because the selected tab changed origin during initialization. Start a new session to authorize another origin.')
        return
      }
      if (session?.status !== 'running') {
        chrome.scripting.executeScript({ target: { tabId: value.tabId! }, func: stopPageObserver }, () => undefined)
        return
      }
      const initialized = results?.[0]?.result
      if (!initialized?.supported) {
        stop('failed', 'PerformanceObserver is unsupported in this page context. Baseline entries cannot be monitored continuously.')
        return
      }
      session = {
        ...session!,
        startedAt: new Date(initialized.startedAt).toISOString(),
        resumedAt: initialized.startedAt,
        elapsedBeforeResume: 0,
      }
      acceptBatch(initialized.baseline, 'baseline')
      const resources = events.map((event) => ({ host: event.host, type: event.type }))
      baselineReport = analyzeResources(session!.origin, resources, session!.startedAt)
      stateMessage.textContent = `Monitoring ${new URL(session!.origin).hostname}. Baseline entries are listed separately from newly observed live events.`
      updateClock()
      void chrome.permissions.contains({ permissions: ['declarativeNetRequest'] }, (granted) => {
        if (!granted) {
          document.querySelector<HTMLElement>('#protection')!.textContent = 'Not enabled'
          return
        }
        chrome.declarativeNetRequest.getDynamicRules((rules) => {
          const count = chrome.runtime.lastError ? 0 : rules.filter((rule) => rule.id >= protectionRuleIdStart && rule.id < protectionRuleIdEnd).length
          document.querySelector<HTMLElement>('#protection')!.textContent = count ? `${count} rules active` : 'No SuwenBox rules active'
        })
      })
      timer = window.setInterval(poll, 250)
      expiryTimer = window.setTimeout(() => stop('completed', 'The selected observation duration completed. Monitoring stopped.'), remainingMs(session!))
      setVerification('running', stateMessage.textContent)
    })
  })
  })
}

function verifyCurrentOrigin(callback: (allowed: boolean) => void) {
  readSelectedTab((url) => {
    callback(Boolean(session && url && isAuthorizedLiveOrigin(session.origin, url)))
  })
}

document.querySelector<HTMLButtonElement>('#pause')!.addEventListener('click', () => {
  if (!session || session.status !== 'running') return
  const sessionId = session.id
  verifyCurrentOrigin((allowed) => {
    if (!allowed) return stop('navigation', 'Monitoring stopped because the selected tab changed origin.')
    chrome.scripting.executeScript({ target: { tabId: session!.tabId }, func: pausePageObserver }, (results) => {
      if (session?.id !== sessionId || session.status !== 'running') return
      if (chrome.runtime.lastError) return stop('failed', 'The browser could not pause resource observation.')
      const paused = results?.[0]?.result
      acceptBatch(paused?.pending, 'live')
      session = transitionLiveSession(session!, 'pause', paused?.pausedAt ?? Date.now())
      window.clearTimeout(expiryTimer)
      updateControls()
      updateClock()
      setVerification('paused', 'Monitoring paused. Resource entries generated while paused will not be logged.')
    })
  })
})

document.querySelector<HTMLButtonElement>('#resume')!.addEventListener('click', () => {
  if (!session || session.status !== 'paused') return
  const sessionId = session.id
  verifyCurrentOrigin((allowed) => {
    if (!allowed) return stop('navigation', 'Monitoring stopped because the selected tab changed origin.')
    chrome.scripting.executeScript({ target: { tabId: session!.tabId }, func: resumePageObserver }, (results) => {
      if (session?.id !== sessionId || session.status !== 'paused') {
        if (session?.id === sessionId) chrome.scripting.executeScript({ target: { tabId: session!.tabId }, func: pausePageObserver }, () => undefined)
        return
      }
      const resumedAt = results?.[0]?.result
      if (chrome.runtime.lastError || typeof resumedAt !== 'number' || !Number.isFinite(resumedAt)) return stop('failed', 'The browser could not resume PerformanceObserver on the selected tab.')
      session = transitionLiveSession(session!, 'resume', resumedAt)
      expiryTimer = window.setTimeout(() => stop('completed', 'The selected observation duration completed. Monitoring stopped.'), remainingMs(session!))
      updateControls()
      updateClock()
      setVerification('running', 'Monitoring resumed. New PerformanceObserver entries are being observed.')
    })
  })
})

document.querySelector<HTMLButtonElement>('#stop')!.addEventListener('click', () => stop('completed', 'Monitoring stopped at your request. The observed session is ready for review.'))
document.querySelector<HTMLButtonElement>('#cancel')!.addEventListener('click', () => stop('cancelled', 'The live scan was cancelled.'))
document.querySelector<HTMLButtonElement>('#pause-display')!.addEventListener('click', (event) => {
  displayPaused = !displayPaused
  ;(event.currentTarget as HTMLButtonElement).textContent = displayPaused ? 'Resume display' : 'Pause display'
  if (!displayPaused) renderLog()
})

document.querySelector<HTMLButtonElement>('#clear-log')!.addEventListener('click', () => {
  events = []
  eventIds.clear()
  lastRenderedCount = -1
  baselineReport = undefined
  renderAll()
  if (session) {
    const dt = document.createElement('dt')
    const dd = document.createElement('dd')
    dt.textContent = 'Session log'
    dd.textContent = 'Cleared by user; monitoring can continue.'
    document.querySelector<HTMLElement>('#verification')!.append(dt, dd)
  }
})

for (const id of ['#log-search', '#log-category', '#log-sort']) {
  document.querySelector(id)!.addEventListener(id === '#log-search' ? 'input' : 'change', renderLog)
}

document.querySelector<HTMLButtonElement>('#export-json')!.addEventListener('click', () => {
  download(`suwenbox-live-${session?.id ?? 'session'}.json`, JSON.stringify({
    sessionId: session?.id,
    targetOrigin: session?.origin,
    startedAt: session?.startedAt,
    actualDurationMs: elapsed(),
    status: session?.status,
    detectionDataset: 'EasyPrivacy snapshot aaee923aca50be1c02b351b7d8e79e0388746bc6',
    note: 'Baseline entries predate active monitoring. Missing resources are not evidence that a blocker stopped them.',
    events: events.map((event) => ({ ...event, classification: findingFor(event) })),
  }, null, 2), 'application/json')
})

document.querySelector<HTMLButtonElement>('#export-csv')!.addEventListener('click', () => {
  const rows = [
    ['timestamp', 'host', 'type', 'phase', 'classification', 'category', 'source', 'explanation'],
    ...events.map((event) => {
      const finding = findingFor(event)!
      return [
        event.timestamp, event.host, event.type, event.phase, finding.kind, finding.category,
        event.phase === 'baseline' ? 'Resource Timing API' : 'PerformanceObserver',
        categoryExplanations[finding.category],
      ]
    }),
  ]
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`
  download(`suwenbox-live-${session?.id ?? 'session'}.csv`, rows.map((row) => row.map(escape).join(',')).join('\r\n'), 'text/csv;charset=utf-8')
})

const compareButton = document.createElement('button')
compareButton.className = 'secondary'
compareButton.type = 'button'
compareButton.textContent = 'Compare baseline with observed session'
const comparisonResult = document.createElement('p')
comparisonResult.className = 'privacy-note'
comparisonResult.setAttribute('aria-live', 'polite')
const verification = document.querySelector<HTMLElement>('#verification')!
verification.before(compareButton, comparisonResult)
compareButton.addEventListener('click', () => {
  if (!session || !baselineReport) {
    comparisonResult.textContent = 'No baseline report is available yet.'
    return
  }
  const after = analyzeResources(session.origin, events.map((event) => ({ host: event.host, type: event.type })))
  const comparison = compareScans(baselineReport, after)
  comparisonResult.textContent = `Observed since baseline: ${comparison.newDomains.join(', ') || 'no new domains'}; no longer present in the observed set: ${comparison.missingDomains.join(', ') || 'none'}; tracker matches added: ${comparison.trackerDomainsAdded.join(', ') || 'none'}; tracker matches absent from later observations: ${comparison.trackerDomainsRemoved.join(', ') || 'none'}; resource count change ${comparison.resourceCountDelta > 0 ? '+' : ''}${comparison.resourceCountDelta}. This comparison does not show that blocking caused any change; pages may load different resources between visits.`
})

for (const button of document.querySelectorAll<HTMLButtonElement>('#pause, #resume, #stop, #cancel')) {
  button.addEventListener('focus', updateControls)
}

window.addEventListener('pagehide', () => {
  window.clearInterval(timer)
  window.clearTimeout(expiryTimer)
  if (session) chrome.scripting.executeScript({ target: { tabId: session.tabId }, func: stopPageObserver }, () => undefined)
  void chrome.storage.session.remove(['liveSession'])
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!session || tabId !== session.tabId || !changeInfo.url) return
  if (!isAuthorizedLiveOrigin(session.origin, changeInfo.url)) {
    stop('navigation', 'Monitoring stopped because the selected tab navigated to a restricted page.')
  }
})

chrome.tabs.onRemoved.addListener((tabId) => {
  if (session && tabId === session.tabId) stop('failed', 'Monitoring stopped because the selected tab was closed.')
})

chrome.storage.session.get(['liveSession'], (stored) => beginMonitoring(stored.liveSession))
