import type { PageReport } from './scanner.js'

const statusElement = document.querySelector<HTMLElement>('#status')!
const reportElement = document.querySelector<HTMLElement>('#report')!
const domainList = document.querySelector<HTMLUListElement>('#domain-list')!
let latestReport: PageReport | undefined

function render(report: PageReport) {
  latestReport = report
  reportElement.hidden = false
  statusElement.textContent = ''
  document.querySelector('#site-domain')!.textContent = report.domain
  document.querySelector('#scan-time')!.textContent = `Scanned ${new Date(report.scannedAt).toLocaleString()} · Host-level summary only`
  document.querySelector('#resource-count')!.textContent = String(report.totalResources)
  document.querySelector('#external-count')!.textContent = String(report.domains.filter((item) => item.kind !== 'first-party').length)
  document.querySelector('#tracker-count')!.textContent = String(report.domains.filter((item) => item.kind === 'known-tracker').length)
  domainList.replaceChildren()

  for (const item of report.domains) {
    const row = document.createElement('li')
    const name = document.createElement('strong')
    const info = document.createElement('span')
    name.textContent = item.domain
    info.textContent = `${item.kind.replaceAll('-', ' ')} · ${item.category} · ${item.count} resource${item.count === 1 ? '' : 's'}`
    row.append(name, info)
    domainList.append(row)
  }
}

chrome.storage.session.get(['currentScan'], (session) => {
  const report = session.currentScan as PageReport | undefined
  if (report) {
    render(report)
    chrome.storage.session.remove(['currentScan'])
    return
  }
  chrome.storage.local.get(['savedScan'], (saved) => {
    const savedReport = saved.savedScan as PageReport | undefined
    if (savedReport) render(savedReport)
    else statusElement.textContent = 'No report is available. Open the extension popup and start a scan.'
  })
})

document.querySelector<HTMLButtonElement>('#download-report')!.addEventListener('click', () => {
  if (!latestReport) return
  const report = {
    product: 'SuwenBox Privacy Shield',
    note: 'A local observation of resource hostnames. It does not prove what information was collected or retained.',
    ...latestReport,
  }
  const blobUrl = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = `suwenbox-report-${report.domain}-${report.scannedAt.slice(0, 10)}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
})

document.querySelector<HTMLButtonElement>('#clear-report')!.addEventListener('click', () => {
  if (!window.confirm('Delete the saved SuwenBox report from this device?')) return
  chrome.storage.local.remove(['savedScan'], () => {
    chrome.storage.session.remove(['currentScan'], () => {
      latestReport = undefined
      reportElement.hidden = true
      statusElement.textContent = 'Saved SuwenBox reports were deleted.'
    })
  })
})
