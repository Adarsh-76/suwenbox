import { analyzeResources, createPrivacyRecommendations, readPageResources, type PageReport } from './scanner.js'
import { selectedCleanupTypes, validateCleanupOrigin, type CleanupCategory } from './cleanup.js'
import {
  buildBlockingRules,
  protectionCategories,
  protectionRuleIdEnd,
  protectionRuleIdStart,
  rulesForDisabledProtection,
  validateAllowlistDomain,
  type ProtectionCategory,
} from './blocker.js'
import { pruneReports, retainReports } from './history.js'
import { createLiveSession } from './liveScan.js'
import { compareVersions, parseVersionMetadata } from './update.js'

const domainElement = document.querySelector<HTMLElement>('#site-domain')!
const scanButton = document.querySelector<HTMLButtonElement>('#scan-button')!
const statusElement = document.querySelector<HTMLElement>('#status')!
const resultsElement = document.querySelector<HTMLElement>('#results')!
const domainList = document.querySelector<HTMLUListElement>('#domain-list')!
const reportInput = document.querySelector<HTMLInputElement>('#save-report')!
const retentionSelect = document.querySelector<HTMLSelectElement>('#retention-days')!
let latestReport: PageReport | undefined
let selectedOrigin: string | undefined
let allowlist: string[] = []
let activeProtectionCategories: ProtectionCategory[] = []
const updateOrigin = 'https://suwenbox.netlify.app/*'
const installedVersion = chrome.runtime.getManifest().version

function renderUpdateState(saved: Record<string, unknown>, force = false) {
  const status = document.querySelector<HTMLElement>('#update-status')!
  const details = document.querySelector<HTMLElement>('#update-details')!
  const badge = document.querySelector<HTMLElement>('#update-badge')!
  const metadata = parseVersionMetadata(saved.extensionUpdateMetadata ?? saved.metadata)
  const checkStatus = saved.extensionUpdateStatus ?? saved.status
  const updateAvailable = checkStatus === 'available' && metadata !== null
    && compareVersions(metadata.version, installedVersion) > 0
  const remindAt = typeof saved.extensionUpdateRemindAt === 'number' ? saved.extensionUpdateRemindAt : 0
  const postponed = !force && remindAt > Date.now()

  badge.hidden = !updateAvailable || postponed
  details.hidden = !updateAvailable || postponed
  if (updateAvailable && metadata) {
    document.querySelector<HTMLElement>('#installed-version')!.textContent = installedVersion
    document.querySelector<HTMLElement>('#latest-version')!.textContent = metadata.version
    const notes = document.querySelector<HTMLUListElement>('#update-notes')!
    notes.replaceChildren()
    for (const note of metadata.changelog) {
      const item = document.createElement('li')
      item.textContent = note
      notes.append(item)
    }
    const download = document.querySelector<HTMLAnchorElement>('#download-update')!
    download.href = metadata.downloadUrl
  }

  switch (checkStatus) {
    case 'current': status.textContent = `You have the latest version (${installedVersion}).`; break
    case 'available': status.textContent = updateAvailable ? 'A newer version is ready to download.' : `Installed version: ${installedVersion}.`; break
    case 'offline': status.textContent = 'Could not check while offline. Your installed version is unchanged.'; break
    case 'invalid': status.textContent = 'Update metadata could not be verified. No update was downloaded.'; break
    case 'permission-required': status.textContent = 'Grant SuwenBox site access to check public release metadata.'; break
    default: status.textContent = `Installed version: ${installedVersion}.`
  }
}

chrome.storage.local.get([
  'autoUpdateChecks',
  'extensionUpdateStatus',
  'extensionUpdateMetadata',
  'extensionUpdateCheckedAt',
  'extensionUpdateRemindAt',
], (saved) => {
  const preference = document.querySelector<HTMLInputElement>('#auto-update-checks')!
  preference.checked = saved.autoUpdateChecks === true
  renderUpdateState(saved)
  if (preference.checked && typeof saved.extensionUpdateCheckedAt !== 'number') {
    chrome.runtime.sendMessage({ type: 'CHECK_EXTENSION_UPDATE' }, (reply) => {
      if (chrome.runtime.lastError || !reply || typeof reply !== 'object') return
      renderUpdateState(reply as Record<string, unknown>)
    })
  }
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return
  const keys = ['autoUpdateChecks', 'extensionUpdateStatus', 'extensionUpdateMetadata', 'extensionUpdateCheckedAt', 'extensionUpdateRemindAt']
  if (!keys.some((key) => changes[key])) return
  chrome.storage.local.get(keys, renderUpdateState)
})

document.querySelector<HTMLInputElement>('#auto-update-checks')!.addEventListener('change', (event) => {
  const preference = event.currentTarget as HTMLInputElement
  if (!preference.checked) {
    chrome.storage.local.set({ autoUpdateChecks: false })
    return
  }
  chrome.permissions.request({ origins: [updateOrigin] }, (granted) => {
    if (chrome.runtime.lastError || !granted) {
      preference.checked = false
      document.querySelector<HTMLElement>('#update-status')!.textContent = 'Update checks remain off because SuwenBox site access was not granted.'
      return
    }
    chrome.storage.local.set({ autoUpdateChecks: true, extensionUpdateRemindAt: 0 })
    chrome.runtime.sendMessage({ type: 'CHECK_EXTENSION_UPDATE' }, (reply) => {
      if (chrome.runtime.lastError || !reply || typeof reply !== 'object') return
      renderUpdateState(reply as Record<string, unknown>)
    })
  })
})

document.querySelector<HTMLButtonElement>('#check-updates')!.addEventListener('click', () => {
  const status = document.querySelector<HTMLElement>('#update-status')!
  const button = document.querySelector<HTMLButtonElement>('#check-updates')!
  button.disabled = true
  status.textContent = 'Checking the public release metadata…'
  chrome.permissions.request({ origins: [updateOrigin] }, (granted) => {
    if (chrome.runtime.lastError || !granted) {
      status.textContent = 'Could not check updates without access to the SuwenBox release metadata.'
      button.disabled = false
      return
    }
    chrome.runtime.sendMessage({ type: 'CHECK_EXTENSION_UPDATE' }, (reply) => {
      button.disabled = false
      if (chrome.runtime.lastError || !reply || typeof reply !== 'object') {
        status.textContent = 'Could not contact the update checker. Your installed version is unchanged.'
        return
      }
      renderUpdateState(reply as Record<string, unknown>, true)
    })
  })
})

document.querySelector<HTMLButtonElement>('#remind-later')!.addEventListener('click', () => {
  chrome.storage.local.set({ extensionUpdateRemindAt: Date.now() + 24 * 60 * 60 * 1000 })
  document.querySelector<HTMLElement>('#update-details')!.hidden = true
  document.querySelector<HTMLElement>('#update-status')!.textContent = 'Update reminder postponed for 24 hours.'
})

document.querySelector<HTMLButtonElement>('#start-live')!.addEventListener('click', () => {
  const status = document.querySelector<HTMLElement>('#live-status')!
  const duration = Number(document.querySelector<HTMLSelectElement>('#live-duration')!.value)
  const button = document.querySelector<HTMLButtonElement>('#start-live')!
  button.disabled = true
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0]
    if (!tab?.id || !tab.url) {
      status.textContent = 'No authorized website tab is available. Open a regular HTTP(S) page and start monitoring again.'
      button.disabled = false
      return
    }
    let session
    try {
      session = createLiveSession(tab.id, tab.url, duration)
    } catch {
      status.textContent = 'Live monitoring requires a regular HTTP(S) page and a supported observation duration.'
      button.disabled = false
      return
    }
    chrome.storage.session.set({ liveSession: session }, () => {
      if (chrome.runtime.lastError) {
        status.textContent = chrome.runtime.lastError.message ?? 'Could not initialize a temporary live session.'
        button.disabled = false
        return
      }
      chrome.tabs.create({ url: chrome.runtime.getURL('live.html') }, () => {
        if (chrome.runtime.lastError) {
          void chrome.storage.session.remove(['liveSession'])
          status.textContent = chrome.runtime.lastError.message ?? 'Could not open the live monitoring dashboard.'
          button.disabled = false
        } else {
          status.textContent = 'Live monitoring dashboard opened for the selected tab.'
        }
      })
    })
  })
})

function renderReport(report: PageReport) {
  latestReport = report
  domainElement.textContent = report.domain
  document.querySelector('#resource-count')!.textContent = String(report.totalResources)
  document.querySelector('#external-count')!.textContent = String(report.domains.filter((item) => item.kind !== 'first-party').length)
  document.querySelector('#tracker-count')!.textContent = String(report.domains.filter((item) => item.kind === 'known-tracker').length)
  const recommendations = document.querySelector<HTMLUListElement>('#recommendations')!
  recommendations.replaceChildren()
  for (const text of createPrivacyRecommendations(report)) {
    const item = document.createElement('li')
    item.textContent = text
    recommendations.append(item)
  }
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
    const url = new URL(tab.url)
    domainElement.textContent = url.hostname || 'Restricted browser page'
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      selectedOrigin = url.origin
      document.querySelector<HTMLElement>('#cleanup-origin')!.textContent = selectedOrigin
      document.querySelector<HTMLFieldSetElement>('#cleanup-options')!.disabled = false
      document.querySelector<HTMLButtonElement>('#cleanup-button')!.disabled = false
    } else {
      document.querySelector<HTMLElement>('#cleanup-origin')!.textContent = 'Restricted browser page'
    }
  } catch {
    domainElement.textContent = 'Restricted browser page'
    statusElement.textContent = 'Browser and extension pages cannot be scanned.'
  }
})

document.querySelector<HTMLButtonElement>('#cleanup-button')!.addEventListener('click', () => {
  const status = document.querySelector<HTMLElement>('#cleanup-status')!
  const options = document.querySelectorAll<HTMLInputElement>('[data-cleanup]')
  const selection = Object.fromEntries([...options].map((input) => [input.dataset.cleanup!, input.checked])) as Record<CleanupCategory, boolean>
  const dataTypes = selectedCleanupTypes(selection)
  const categories = Object.keys(dataTypes)
  if (!selectedOrigin || categories.length === 0) {
    status.textContent = 'Choose at least one supported data category for the displayed website origin.'
    return
  }

  const permissionPattern = `${new URL(selectedOrigin).protocol}//${new URL(selectedOrigin).host}/*`
  const originToClean = selectedOrigin
  chrome.permissions.request({ permissions: ['browsingData'], origins: [permissionPattern] }, (granted) => {
    if (chrome.runtime.lastError) {
      status.textContent = chrome.runtime.lastError.message ?? 'The browser could not grant cleanup permission.'
      return
    }
    if (!granted) {
      status.textContent = 'Cleanup permission was not granted; no website data was changed.'
      return
    }

    const consequence = [
      `Website origin: ${originToClean}`,
      `Selected data: ${categories.join(', ')}`,
      'This may log you out or remove unsaved website data.',
      selection.cookies ? 'Cookie deletion may affect related subdomains or sessions.' : '',
      'Passwords, bookmarks, and browsing history are not included.',
      'Continue with cleanup?',
    ].filter(Boolean).join('\n')
    if (!window.confirm(consequence)) {
      status.textContent = 'Cleanup cancelled. No site data was removed. Optional permissions can be removed in browser extension settings.'
      return
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const current = tabs[0]?.url
      if (!current || validateCleanupOrigin(originToClean, current) !== originToClean) {
        status.textContent = 'Cleanup stopped because the selected website changed. No cleanup was performed.'
        return
      }

      const successful: string[] = []
      const failed: string[] = []
      let index = 0
      const runNext = () => {
        if (index >= categories.length) {
          status.textContent = [
            successful.length ? `Removed: ${successful.join(', ')}.` : '',
            failed.length ? `Failed: ${failed.join(', ')}.` : '',
            'Only the explicitly selected origin was targeted.',
          ].filter(Boolean).join(' ')
          return
        }
        chrome.tabs.query({ active: true, currentWindow: true }, (activeTabs) => {
          if (!activeTabs[0]?.url || validateCleanupOrigin(originToClean, activeTabs[0].url) !== originToClean) {
            failed.push(...categories.slice(index).map((category) => `${category} (site changed; not attempted)`))
            index = categories.length
            runNext()
            return
          }
          const category = categories[index++]
          status.textContent = `Cleaning ${category} for ${originToClean}…`
          chrome.browsingData.remove({ origins: [originToClean] }, { [category]: true }, () => {
            if (chrome.runtime.lastError) failed.push(`${category} (${chrome.runtime.lastError.message ?? 'browser error'})`)
            else successful.push(category)
            runNext()
          })
        })
      }
      runNext()
    })
  })
})

chrome.storage.local.get(['historyEnabled', 'historyRetentionDays'], (settings) => {
  reportInput.checked = settings.historyEnabled === true
  retentionSelect.disabled = !reportInput.checked
  const retentionDays = [7, 30, 90].includes(Number(settings.historyRetentionDays))
    ? String(settings.historyRetentionDays)
    : '30'
  retentionSelect.value = retentionDays
})

reportInput.addEventListener('change', () => {
  retentionSelect.disabled = !reportInput.checked
  chrome.storage.local.set({ historyEnabled: reportInput.checked })
})

retentionSelect.addEventListener('change', () => {
  if ([7, 30, 90].includes(Number(retentionSelect.value))) {
    chrome.storage.local.set({ historyRetentionDays: Number(retentionSelect.value) })
  }
})

const protectionStatus = document.querySelector<HTMLElement>('#protection-status')!
const protectionInputs = document.querySelectorAll<HTMLInputElement>('[data-protection]')
const allowlistItems = document.querySelector<HTMLUListElement>('#allowlist-items')!

function selectedProtectionCategories(): ProtectionCategory[] {
  return [...protectionInputs]
    .filter((input) => input.checked)
    .map((input) => input.dataset.protection)
    .filter((category): category is ProtectionCategory => protectionCategories.includes(category as ProtectionCategory))
}

function renderAllowlist() {
  allowlistItems.replaceChildren()
  for (const domain of allowlist) {
    const row = document.createElement('li')
    const name = document.createElement('span')
    const remove = document.createElement('button')
    name.textContent = domain
    remove.className = 'secondary'
    remove.type = 'button'
    remove.textContent = 'Remove'
    remove.setAttribute('aria-label', `Remove ${domain} protection exception`)
    remove.addEventListener('click', () => {
      allowlist = allowlist.filter((item) => item !== domain)
      chrome.storage.local.set({ protectionAllowlist: allowlist })
      renderAllowlist()
      if (activeProtectionCategories.length) applyProtection(activeProtectionCategories, allowlist, true)
    })
    row.append(name, remove)
    allowlistItems.append(row)
  }
}

function applyProtection(categories: ProtectionCategory[], exceptions: string[], enabled: boolean) {
  chrome.permissions.contains({ permissions: ['declarativeNetRequest'] }, (permissionGranted) => {
    if (!permissionGranted) {
      if (enabled) {
        protectionStatus.textContent = 'Grant the optional blocking permission before enabling protection.'
        return
      }
      activeProtectionCategories = []
      chrome.storage.local.set({ protectionEnabled: false, protectionCategories: categories, protectionAllowlist: exceptions })
      protectionStatus.textContent = 'Protection is off. No SuwenBox blocking rules are enabled.'
      return
    }
    chrome.declarativeNetRequest.getDynamicRules((existing) => {
      if (chrome.runtime.lastError) {
        protectionStatus.textContent = chrome.runtime.lastError.message ?? 'Could not read protection rules.'
        return
      }
      const removeRuleIds = rulesForDisabledProtection(existing.map(({ id }) => id))
      const addRules = enabled ? buildBlockingRules(categories, exceptions) : []
      chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules }, () => {
        if (chrome.runtime.lastError) {
          protectionStatus.textContent = chrome.runtime.lastError.message ?? 'The browser could not update local protection rules.'
          return
        }
        activeProtectionCategories = enabled ? [...categories] : []
        chrome.storage.local.set({
          protectionEnabled: enabled,
          protectionCategories: categories,
          protectionAllowlist: exceptions,
        })
        protectionStatus.textContent = enabled
          ? `Protection enabled: ${addRules.length} local rules configured. This is a rule count, not a blocked-request count.`
          : 'Protection is off. No SuwenBox blocking rules are enabled.'
      })
    })
  })
}

chrome.storage.local.get(['scanHistory', 'historyRetentionDays'], (stored) => {
  if (!Array.isArray(stored.scanHistory)) return
  const retentionDays = [7, 30, 90].includes(Number(stored.historyRetentionDays))
    ? Number(stored.historyRetentionDays)
    : 30
  chrome.storage.local.set({ scanHistory: pruneReports(stored.scanHistory, retentionDays) })
})

chrome.storage.local.get(['protectionEnabled', 'protectionCategories', 'protectionAllowlist'], (settings) => {
  const configuredCategories = Array.isArray(settings.protectionCategories)
    ? settings.protectionCategories.filter((value): value is ProtectionCategory => protectionCategories.includes(value as ProtectionCategory))
    : []
  allowlist = Array.isArray(settings.protectionAllowlist)
    ? settings.protectionAllowlist.filter((value): value is string => typeof value === 'string').map(validateAllowlistDomain).filter((value): value is string => Boolean(value))
    : []
  activeProtectionCategories = []
  for (const input of protectionInputs) input.checked = configuredCategories.includes(input.dataset.protection as ProtectionCategory)
  renderAllowlist()
  chrome.permissions.contains({ permissions: ['declarativeNetRequest'] }, (permissionGranted) => {
    if (!permissionGranted) {
      protectionStatus.textContent = 'Protection is off by default. Blocking permission has not been requested.'
      return
    }
    chrome.declarativeNetRequest.getDynamicRules((rules) => {
      if (chrome.runtime.lastError) {
        protectionStatus.textContent = 'The browser could not read protection status.'
        return
      }
      const activeCount = rules.filter(({ id }) => id >= protectionRuleIdStart && id < protectionRuleIdEnd).length
      if (activeCount) {
        activeProtectionCategories = configuredCategories
        protectionStatus.textContent = `Protection active: ${activeCount} local rules configured. Blocked-request counts are not available.`
        return
      }
      if (settings.protectionEnabled === true) {
        protectionStatus.textContent = 'Protection was configured but no rules are active; use Enable / apply to restore them.'
        activeProtectionCategories = []
        return
      }
      protectionStatus.textContent = 'Protection is off by default.'
    })
  })
})

document.querySelector<HTMLButtonElement>('#add-allowlist')!.addEventListener('click', () => {
  const input = document.querySelector<HTMLInputElement>('#allowlist-domain')!
  const domain = validateAllowlistDomain(input.value)
  if (!domain) {
    protectionStatus.textContent = 'Enter a valid registrable domain such as example.com.'
    return
  }
  if (!allowlist.includes(domain)) allowlist = [...allowlist, domain]
  input.value = ''
  chrome.storage.local.set({ protectionAllowlist: allowlist }, () => {
    renderAllowlist()
    protectionStatus.textContent = `Exception saved for ${domain} and its subdomains.`
    if (activeProtectionCategories.length) applyProtection(activeProtectionCategories, allowlist, true)
  })
})

document.querySelector<HTMLButtonElement>('#enable-protection')!.addEventListener('click', () => {
  const categories = selectedProtectionCategories()
  if (!categories.length) {
    protectionStatus.textContent = 'Select at least one category. No blocking rules were enabled.'
    return
  }
  chrome.permissions.request({ permissions: ['declarativeNetRequest'] }, (granted) => {
    if (chrome.runtime.lastError) {
      protectionStatus.textContent = chrome.runtime.lastError.message ?? 'The browser could not grant blocking permission.'
      return
    }
    if (!granted) {
      protectionStatus.textContent = 'Blocking permission was not granted. Protection remains off.'
      return
    }
    if (!window.confirm('Blocking can break sign-in, embeds, analytics, or other site features. You can disable it here at any time. Enable only the selected local tracker rules?')) {
      protectionStatus.textContent = 'Protection setup cancelled. Blocking rules were not changed.'
      return
    }
    applyProtection(categories, allowlist, true)
  })
})

document.querySelector<HTMLButtonElement>('#disable-protection')!.addEventListener('click', () => {
  applyProtection(activeProtectionCategories, allowlist, false)
})

document.querySelector<HTMLButtonElement>('#reset-protection')!.addEventListener('click', () => {
  if (!window.confirm('Disable SuwenBox blocking rules and clear category selections and site exceptions?')) return
  applyProtection([], [], false)
  allowlist = []
  activeProtectionCategories = []
  for (const input of protectionInputs) input.checked = false
  chrome.storage.local.remove(['protectionAllowlist'], renderAllowlist)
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
      const report = analyzeResources(pageUrl.origin, results?.[0]?.result ?? [])
      renderReport(report)
      statusElement.textContent = `Completed locally at ${new Date(report.scannedAt).toLocaleTimeString()}.`
      chrome.storage.session.set({ currentScan: report })
      if (reportInput.checked) {
        chrome.storage.local.get(['scanHistory', 'historyRetentionDays'], (items) => {
          const retentionDays = [7, 30, 90].includes(Number(items.historyRetentionDays))
            ? Number(items.historyRetentionDays)
            : 30
          chrome.storage.local.set({ scanHistory: retainReports(items.scanHistory, report, retentionDays) })
        })
      }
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
  if (!window.confirm('Delete saved SuwenBox scan reports and history? Tracker-protection preferences and browser website data will remain.')) return
  chrome.storage.local.remove(['scanHistory', 'savedScan', 'historyEnabled', 'historyRetentionDays'], () => {
    chrome.storage.session.remove(['currentScan'], () => {
      reportInput.checked = false
      retentionSelect.disabled = true
      resultsElement.hidden = true
      latestReport = undefined
      statusElement.textContent = 'Saved SuwenBox reports were deleted.'
    })
  })
})
