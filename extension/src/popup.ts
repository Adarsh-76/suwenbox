import { analyzeResources, readPageResources, type PageReport } from './scanner.js'

const domainElement = document.querySelector<HTMLElement>('#site-domain')!
const scanButton = document.querySelector<HTMLButtonElement>('#scan-button')!
const statusElement = document.querySelector<HTMLElement>('#status')!
const resultsElement = document.querySelector<HTMLElement>('#results')!
const domainList = document.querySelector<HTMLUListElement>('#domain-list')!
const reportInput = document.querySelector<HTMLInputElement>('#save-report')!
let latestReport: PageReport | undefined

function renderReport(report: PageReport) {
  latestReport = report
  domainElement.textContent = report.domain
  document.querySelector('#resource-count')!.textContent = String(report.totalResources)
  document.querySelector('#external-count')!.textContent = String(report.domains.filter((item) => item.kind !== 'first-party').length)
  document.querySelector('#tracker-count')!.textContent = String(report.domains.filter((item) => item.kind === 'known-tracker').length)
  domainList.replaceChildren()

  for (const item of report.domains) {
    const row = document.createElement('li')
    const domain = document.createElement('strong')
    const kind = document.createElement('span')
    domain.textContent = item.domain
    kind.textContent = `${item.kind.replaceAll('-', ' ')} · ${item.count}`
    row.append(domain, kind)
    domainList.append(row)
  }
  resultsElement.hidden = false
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0]
  if (!tab?.url) {
    statusElement.textContent = 'The active tab does not expose a website address.'
    return
  }
  try {
    domainElement.textContent = new URL(tab.url).hostname || 'Restricted browser page'
  } catch {
    domainElement.textContent = 'Restricted browser page'
    statusElement.textContent = 'Browser and extension pages cannot be scanned.'
  }
})

scanButton.addEventListener('click', () => {
  scanButton.disabled = true
  statusElement.textContent = 'Reading resource references from the active tab…'
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0]
    if (!tab?.id || !tab.url) {
      statusElement.textContent = 'No scannable active website tab was found.'
      scanButton.disabled = false
      return
    }
    let pageUrl: URL
    try {
      pageUrl = new URL(tab.url)
    } catch {
      statusElement.textContent = 'This browser page does not allow page scanning.'
      scanButton.disabled = false
      return
    }
    if (pageUrl.protocol !== 'http:' && pageUrl.protocol !== 'https:') {
      statusElement.textContent = 'Browser and extension pages cannot be scanned.'
      scanButton.disabled = false
      return
    }

    chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPageResources }, (results) => {
      const error = chrome.runtime.lastError
      if (error) {
        statusElement.textContent = error.message ?? 'The browser denied access to this tab.'
        scanButton.disabled = false
        return
      }
      const report = analyzeResources(pageUrl.href, results?.[0]?.result ?? [])
      renderReport(report)
      statusElement.textContent = `Completed locally at ${new Date(report.scannedAt).toLocaleTimeString()}.`
      if (reportInput.checked) chrome.storage.local.set({ savedScan: report })
      scanButton.disabled = false
    })
  })
})

document.querySelector<HTMLButtonElement>('#open-report')!.addEventListener('click', () => {
  if (!latestReport) return
  chrome.storage.session.set({ currentScan: latestReport }, () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') })
  })
})

document.querySelector<HTMLButtonElement>('#clear-data')!.addEventListener('click', () => {
  if (!window.confirm('Delete SuwenBox scan reports saved by this extension? Browser site data is not affected.')) return
  chrome.storage.local.remove(['savedScan'], () => {
    chrome.storage.session.remove(['currentScan'], () => {
      statusElement.textContent = 'Saved SuwenBox reports were deleted.'
    })
  })
})
