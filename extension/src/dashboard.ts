import {
  categoryExplanations,
  createNetworkGraph,
  createPrivacyRecommendations,
  type PageReport,
  type ResourceCategory,
} from './scanner.js'
import { isPageReport, pruneReports } from './history.js'
import { showDialog } from './dialog.js'

const statusElement = document.querySelector<HTMLElement>('#status')!
const reportElement = document.querySelector<HTMLElement>('#report')!
const rowsElement = document.querySelector<HTMLTableSectionElement>('#domain-rows')!
const historyElement = document.querySelector<HTMLElement>('#history-list')!
const svgNamespace = 'http://www.w3.org/2000/svg'
let latestReport: PageReport | undefined
let history: PageReport[] = []
let zoom = 1
let panX = 0
let panY = 0
let dragging: { x: number; y: number } | undefined

const colors = {
  'first-party': '#69d99f',
  'known-tracker': '#f08780',
  'other-third-party': '#8ba8ee',
}

function download(name: string, content: string, type: string) {
  const blobUrl = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
}

function resourcesByKind(kind: PageReport['domains'][number]['kind']): number {
  return latestReport?.domains.filter((item) => item.kind === kind).reduce((sum, item) => sum + item.count, 0) ?? 0
}

function renderCategories() {
  if (!latestReport) return
  const counts = new Map<ResourceCategory, number>()
  for (const finding of latestReport.domains) {
    counts.set(finding.category, (counts.get(finding.category) ?? 0) + finding.count)
  }
  const chart = document.querySelector<HTMLElement>('#category-chart')!
  chart.replaceChildren()
  for (const [category, count] of [...counts].sort((a, b) => b[1] - a[1])) {
    const row = document.createElement('div')
    row.className = 'category-row'
    const label = document.createElement('span')
    const track = document.createElement('span')
    const bar = document.createElement('span')
    const value = document.createElement('strong')
    label.textContent = category
    track.className = 'category-track'
    bar.className = 'category-bar'
    bar.style.width = `${latestReport.totalResources ? (count / latestReport.totalResources) * 100 : 0}%`
    track.append(bar)
    value.textContent = String(count)
    row.title = categoryExplanations[category]
    row.append(label, track, value)
    chart.append(row)
  }
}

function renderRecommendations() {
  if (!latestReport) return
  const list = document.querySelector<HTMLUListElement>('#recommendations')!
  list.replaceChildren()
  for (const text of createPrivacyRecommendations(latestReport)) {
    const item = document.createElement('li')
    item.textContent = text
    list.append(item)
  }
}

function showSelected(domain: string) {
  const finding = latestReport?.domains.find((item) => item.domain === domain)
  const details = document.querySelector<HTMLElement>('#selected-domain')!
  if (!finding) {
    details.textContent = `${latestReport?.domain ?? domain}: ${resourcesByKind('first-party')} first-party resources observed.`
    return
  }
  const types = Object.entries(finding.typeCounts).map(([type, count]) => `${type}: ${count}`).join(', ')
  details.textContent = `${finding.domain} · ${finding.kind.replaceAll('-', ' ')} · ${finding.category} · ${finding.count} resources (${types || 'resource type unavailable'}). ${categoryExplanations[finding.category]}${finding.potentialPixelCount ? ` Potentially pixel-sized images: ${finding.potentialPixelCount}; dimensions alone cannot confirm tracking.` : ''}`
}

function svgElement<T extends keyof SVGElementTagNameMap>(name: T, attributes: Record<string, string>): SVGElementTagNameMap[T] {
  const element = document.createElementNS(svgNamespace, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
  return element
}

function renderMap() {
  if (!latestReport) return
  const viewport = document.querySelector<SVGGElement>('#network-viewport')!
  const report = latestReport
  const search = document.querySelector<HTMLInputElement>('#domain-search')!.value
  const category = document.querySelector<HTMLSelectElement>('#category-filter')!.value as ResourceCategory | 'all'
  const graph = createNetworkGraph(report, search, category)
  viewport.replaceChildren()
  viewport.setAttribute('transform', `translate(${panX} ${panY}) scale(${zoom})`)

  const externalNodes = graph.nodes.slice(1)
  const radius = Math.min(182, Math.max(92, 28 + externalNodes.length * 5))
  const center = { x: 400, y: 220 }
  const positions = new Map<string, { x: number; y: number }>([[report.domain, center]])

  externalNodes.forEach((node, index) => {
    const angle = externalNodes.length ? (index / externalNodes.length) * Math.PI * 2 - Math.PI / 2 : 0
    positions.set(node.id, { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius })
  })

  for (const link of graph.links) {
    const target = positions.get(link.target)
    if (!target) continue
    viewport.append(svgElement('line', {
      x1: String(center.x), y1: String(center.y), x2: String(target.x), y2: String(target.y),
      stroke: '#567362', 'stroke-opacity': '0.6', 'stroke-width': String(Math.min(5, 1 + Math.log2(link.count))),
    }))
  }

  for (const node of graph.nodes) {
    const position = positions.get(node.id)
    if (!position) continue
    const isSite = node.id === report.domain
    const radiusSize = isSite ? 31 : Math.min(23, 11 + Math.log2(Math.max(node.count, 1)) * 2)
    const group = svgElement('g', {
      class: 'network-node',
      role: 'button',
      tabindex: '0',
      'aria-label': `${node.domain}, ${node.kind.replaceAll('-', ' ')}, ${node.count} resources`,
    })
    group.append(svgElement('circle', {
      cx: String(position.x), cy: String(position.y), r: String(radiusSize),
      fill: colors[node.kind], stroke: '#eaf5ee', 'stroke-width': '1.5',
    }))
    const label = svgElement('text', {
      x: String(position.x), y: String(position.y + radiusSize + 15),
      'text-anchor': 'middle', fill: '#eaf5ee', 'font-size': '10',
    })
    label.textContent = node.domain.length > 24 ? `${node.domain.slice(0, 21)}…` : node.domain
    const title = svgElement('title', {})
    title.textContent = `${node.domain}: ${node.count} observed resource${node.count === 1 ? '' : 's'}`
    group.append(label, title)
    const activate = () => showSelected(node.id)
    group.addEventListener('click', activate)
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        activate()
      }
    })
    viewport.append(group)
  }

  if (!externalNodes.length) {
    const message = svgElement('text', {
      x: '400', y: '365', 'text-anchor': 'middle', fill: '#a0b0a5', 'font-size': '13',
    })
    message.textContent = search || category !== 'all' ? 'No matching observed domains.' : 'No external resource domains were observed.'
    viewport.append(message)
  }
}

function renderRows() {
  if (!latestReport) return
  rowsElement.replaceChildren()
  const search = document.querySelector<HTMLInputElement>('#domain-search')!.value.toLowerCase()
  const category = document.querySelector<HTMLSelectElement>('#category-filter')!.value
  for (const finding of latestReport.domains) {
    if (search && !finding.domain.includes(search)) continue
    if (category !== 'all' && category !== finding.category) continue
    const row = document.createElement('tr')
    const nameCell = document.createElement('td')
    const nameButton = document.createElement('button')
    nameButton.className = 'domain-select'
    nameButton.type = 'button'
    nameButton.textContent = finding.domain
    nameButton.addEventListener('click', () => showSelected(finding.domain))
    nameCell.append(nameButton)
    const kind = document.createElement('td')
    kind.textContent = finding.kind.replaceAll('-', ' ')
    const categoryCell = document.createElement('td')
    categoryCell.textContent = finding.category
    const count = document.createElement('td')
    count.textContent = String(finding.count)
    const types = document.createElement('td')
    types.textContent = Object.entries(finding.typeCounts).map(([type, value]) => `${type} (${value})`).join(', ')
    row.append(nameCell, kind, categoryCell, count, types)
    rowsElement.append(row)
  }
}

function compareToPrevious() {
  if (!latestReport) return
  const previous = history.find((item) =>
    item.registrableDomain === latestReport?.registrableDomain && item.scannedAt !== latestReport?.scannedAt)
  const result = document.querySelector<HTMLElement>('#comparison-result')!
  if (!previous) {
    result.textContent = 'No previous scan for this website is saved. Enable local history in the popup and scan again to compare.'
    return
  }
  const change = latestReport.totalResources - previous.totalResources
  const firstParty = resourcesByKind('first-party')
  const thirdParty = resourcesByKind('other-third-party') + resourcesByKind('known-tracker')
  const previousFirstParty = previous.domains.filter((item) => item.kind === 'first-party').reduce((sum, item) => sum + item.count, 0)
  const previousThirdParty = previous.domains.filter((item) => item.kind !== 'first-party').reduce((sum, item) => sum + item.count, 0)
  result.textContent = `Compared with ${new Date(previous.scannedAt).toLocaleString()}: ${change > 0 ? '+' : ''}${change} total resources; first-party ${firstParty - previousFirstParty > 0 ? '+' : ''}${firstParty - previousFirstParty}; third-party ${thirdParty - previousThirdParty > 0 ? '+' : ''}${thirdParty - previousThirdParty}. Resource changes can reflect page content and timing, not just tracking.`
}

function renderHistory() {
  historyElement.replaceChildren()
  if (!history.length) {
    historyElement.textContent = 'Local scan history is empty or disabled.'
    return
  }
  for (const report of history) {
    const row = document.createElement('div')
    row.className = 'history-row'
    const summary = document.createElement('span')
    summary.textContent = `${report.domain} · ${new Date(report.scannedAt).toLocaleString()} · ${report.totalResources} resources`
    const open = document.createElement('button')
    open.type = 'button'
    open.className = 'secondary'
    open.textContent = 'Open'
    open.addEventListener('click', () => render(report))
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'secondary'
    remove.textContent = 'Delete'
    remove.setAttribute('aria-label', `Delete report for ${report.domain} from ${report.scannedAt}`)
    remove.addEventListener('click', () => {
      history = history.filter((item) => item.scannedAt !== report.scannedAt || item.domain !== report.domain)
      chrome.storage.local.set({ scanHistory: history }, renderHistory)
    })
    row.append(summary, open, remove)
    historyElement.append(row)
  }
}

function render(report: PageReport) {
  latestReport = report
  reportElement.hidden = false
  statusElement.textContent = ''
  document.querySelector('#site-domain')!.textContent = report.domain
  document.querySelector('#scan-time')!.textContent = `Scanned ${new Date(report.scannedAt).toLocaleString()} · Registrable site ${report.registrableDomain}`
  document.querySelector('#resource-count')!.textContent = String(report.totalResources)
  document.querySelector('#first-party-count')!.textContent = String(resourcesByKind('first-party'))
  document.querySelector('#external-count')!.textContent = String(resourcesByKind('known-tracker') + resourcesByKind('other-third-party'))
  document.querySelector('#tracker-count')!.textContent = String(resourcesByKind('known-tracker'))
  renderCategories()
  renderRecommendations()
  renderMap()
  renderRows()
  compareToPrevious()
}

chrome.storage.local.get(['scanHistory', 'historyRetentionDays', 'protectionEnabled'], (stored) => {
  const days = [7, 30, 90].includes(Number(stored.historyRetentionDays)) ? Number(stored.historyRetentionDays) : 30
  const previousHistory = Array.isArray(stored.scanHistory) ? stored.scanHistory : []
  history = pruneReports(previousHistory, days)
  if (JSON.stringify(history) !== JSON.stringify(previousHistory)) {
    chrome.storage.local.set({ scanHistory: history })
  }
  document.querySelector<HTMLElement>('#protection-settings')!.textContent = stored.protectionEnabled === true
    ? 'Protection is configured as enabled. Review actual rule status and change settings in the extension popup.'
    : 'Tracker blocking is off. Enable and configure categories in the extension popup.'
  renderHistory()

  chrome.storage.session.get(['currentScan'], (session) => {
    if (isPageReport(session.currentScan)) {
      render(session.currentScan)
      chrome.storage.session.remove(['currentScan'])
      return
    }
    const saved = history[0]
    if (saved) render(saved)
    else statusElement.textContent = 'No report is available. Open the extension popup and start a scan.'
  })
})

document.querySelector<HTMLInputElement>('#domain-search')!.addEventListener('input', () => {
  renderMap()
  renderRows()
})

document.querySelector<HTMLSelectElement>('#category-filter')!.addEventListener('change', () => {
  renderMap()
  renderRows()
})

document.querySelector<HTMLButtonElement>('#zoom-in')!.addEventListener('click', () => {
  zoom = Math.min(2.5, zoom * 1.2)
  renderMap()
})
document.querySelector<HTMLButtonElement>('#zoom-out')!.addEventListener('click', () => {
  zoom = Math.max(0.5, zoom / 1.2)
  renderMap()
})
document.querySelector<HTMLButtonElement>('#reset-map')!.addEventListener('click', () => {
  zoom = 1
  panX = 0
  panY = 0
  renderMap()
})

const networkContainer = document.querySelector<HTMLElement>('#network-container')!
networkContainer.addEventListener('pointerdown', (event) => {
  if ((event.target as Element).closest('.network-node')) return
  dragging = { x: event.clientX - panX, y: event.clientY - panY }
  networkContainer.setPointerCapture(event.pointerId)
})
networkContainer.addEventListener('pointermove', (event) => {
  if (!dragging) return
  panX = event.clientX - dragging.x
  panY = event.clientY - dragging.y
  const viewport = document.querySelector<SVGGElement>('#network-viewport')!
  viewport.setAttribute('transform', `translate(${panX} ${panY}) scale(${zoom})`)
})
networkContainer.addEventListener('pointerup', () => { dragging = undefined })
networkContainer.addEventListener('pointercancel', () => { dragging = undefined })
networkContainer.addEventListener('wheel', (event) => {
  event.preventDefault()
  zoom = Math.max(0.5, Math.min(2.5, zoom * (event.deltaY < 0 ? 1.1 : 0.9)))
  renderMap()
}, { passive: false })

document.querySelector<HTMLButtonElement>('#fullscreen-map')!.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await networkContainer.requestFullscreen()
  } catch {
    statusElement.textContent = 'Fullscreen is unavailable in this browser window.'
  }
})

document.querySelector<HTMLButtonElement>('#download-report')!.addEventListener('click', () => {
  if (!latestReport) return
  download(`suwenbox-report-${latestReport.registrableDomain}-${latestReport.scannedAt.slice(0, 10)}.json`,
    JSON.stringify({
      product: 'SuwenBox Privacy Shield',
      note: 'Resource host observations do not prove what information was collected or retained.',
      dataset: { source: 'EasyPrivacy tracking-server domain rules', version: 'aaee923aca50be1c02b351b7d8e79e0388746bc6' },
      ...latestReport,
    }, null, 2), 'application/json')
})

document.querySelector<HTMLButtonElement>('#download-csv')!.addEventListener('click', () => {
  if (!latestReport) return
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`
  const rows = [
    ['domain', 'registrable_domain', 'classification', 'category', 'resource_count', 'potential_pixel_count', 'resource_types'],
    ...latestReport.domains.map((item) => [
      item.domain,
      item.registrableDomain,
      item.kind,
      item.category,
      String(item.count),
      String(item.potentialPixelCount),
      Object.entries(item.typeCounts).map(([type, count]) => `${type}:${count}`).join('; '),
    ]),
  ]
  download(`suwenbox-report-${latestReport.registrableDomain}-${latestReport.scannedAt.slice(0, 10)}.csv`,
    rows.map((row) => row.map(escape).join(',')).join('\r\n'), 'text/csv;charset=utf-8')
})

document.querySelector<HTMLButtonElement>('#print-report')!.addEventListener('click', () => window.print())
document.querySelector<HTMLButtonElement>('#compare-report')!.addEventListener('click', compareToPrevious)

document.querySelector<HTMLButtonElement>('#clear-report')!.addEventListener('click', () => {
  void showDialog({
    kind: 'warning',
    title: 'Delete saved scan reports?',
    description: 'This removes locally stored SuwenBox scan history and the current report.',
    facts: [
      { label: 'Affected data', value: 'SuwenBox scan history and this extension report.' },
      { label: 'Not affected', value: 'Browser website data, tracker-protection settings, passwords, bookmarks, or browsing history.' },
    ],
    privacy: 'This action cannot be undone. No browser website data will be cleared.',
    allowLabel: 'Delete reports',
    denyLabel: 'Cancel',
    destructive: true,
    icon: 'reports',
  }, () => true).then((confirmed) => {
    if (!confirmed) return
    chrome.storage.local.remove(['scanHistory'], () => {
      chrome.storage.session.remove(['currentScan'], () => {
        history = []
        latestReport = undefined
        reportElement.hidden = true
        statusElement.textContent = 'Saved SuwenBox reports were deleted.'
        renderHistory()
      })
    })
  })
})
