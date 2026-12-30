import { analyzeResources, createPrivacyRecommendations, readPageResources, type PageReport } from './scanner.js'
import { selectedCleanupTypes, validateCleanupOrigin, type CleanupCategory } from './cleanup.js'
import {
  protectionCategories,
  protectionDomainForSite,
  validateAllowlistDomain,
  type ProtectionCategory,
} from './blocker.js'
import { pruneReports, retainReports } from './history.js'
import { createLiveSession } from './liveScan.js'
import { compareVersions, parseVersionMetadata } from './update.js'
import { requestBrowserPermission, showDialog, type DialogOptions } from './dialog.js'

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
let currentTabId: number | undefined
let currentProtectionDomain: string | undefined
const updateOrigin = 'https://suwenbox.netlify.app/*'
const installedVersion = chrome.runtime.getManifest().version
const grantedPermissions = new Set<string>()
const grantedOrigins = new Set<string>()
let permissionSnapshotReady = false

function addPermissions(value: { permissions?: string[]; origins?: string[] }) {
  for (const permission of value.permissions ?? []) grantedPermissions.add(permission)
  for (const origin of value.origins ?? []) grantedOrigins.add(origin)
}

function removePermissions(value: { permissions?: string[]; origins?: string[] }) {
  for (const permission of value.permissions ?? []) grantedPermissions.delete(permission)
  for (const origin of value.origins ?? []) grantedOrigins.delete(origin)
}

chrome.permissions.getAll((current) => {
  addPermissions(current)
  permissionSnapshotReady = true
})
chrome.permissions.onAdded.addListener(addPermissions)
chrome.permissions.onRemoved.addListener(removePermissions)

function permissionAlreadyGranted(permissions: string[], origins: string[]): boolean {
  return permissions.every((permission) => grantedPermissions.has(permission))
    && origins.every((origin) => grantedOrigins.has(origin))
}

function showPermissionFeedback(message: string) {
  const feedback = document.querySelector<HTMLElement>('#permission-feedback')
  if (!feedback) return
  feedback.textContent = message
  feedback.hidden = false
  feedback.classList.remove('permission-feedback--visible')
  requestAnimationFrame(() => feedback.classList.add('permission-feedback--visible'))
  window.setTimeout(() => {
    feedback.classList.remove('permission-feedback--visible')
    window.setTimeout(() => { feedback.hidden = true }, 180)
  }, 2400)
}

function requestOptionalAccess(
  permissions: string[],
  origins: string[],
  details: DialogOptions,
): Promise<boolean> {
  if (!permissionSnapshotReady) return Promise.resolve(false)
  const alreadyGranted = permissionAlreadyGranted(permissions, origins)
  const dialogOptions = alreadyGranted
    ? {
      ...details,
      kind: 'confirmation' as const,
      title: details.title.replace(/^(Allow|Enable|Check for)/, 'Continue with'),
      facts: details.facts.map((fact) => fact.label === 'Requested access'
        ? { ...fact, value: 'Already granted; no permission request will be repeated.' }
        : fact),
      allowLabel: 'Continue',
    }
    : details
  return showDialog(dialogOptions, () => {
    if (alreadyGranted) return true
    return requestBrowserPermission(permissions, origins).then((granted) => {
    if (granted) addPermissions({ permissions, origins })
    return granted
    })
  }).then((granted) => {
    if (granted) showPermissionFeedback('Access approved. SuwenBox will perform only the operation described above.')
    return granted
  })
}

function permissionOptions(
  title: string,
  permission: string,
  reason: string,
  access: string,
  operation: string,
  target: string,
  privacy: string,
  icon: NonNullable<DialogOptions['icon']> = 'shield',
): DialogOptions {
  return {
    kind: 'permission',
    title,
    description: reason,
    facts: [
      { label: 'Requested access', value: permission },
      { label: 'Information accessible', value: access },
      { label: 'Operation', value: operation },
      { label: 'Affected site', value: target },
    ],
    privacy,
    allowLabel: 'Allow access',
    denyLabel: 'Deny',
    icon,
  }
}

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
  const details = permissionOptions(
    'Enable automatic update checks?',
    'Optional access to suwenbox.netlify.app',
    'SuwenBox can check public release information about once every 24 hours while this preference is enabled.',
    'Only public extension version, release notes, and checksum metadata. The hosting provider may see standard connection details such as your IP address.',
    'Fetch the static extension-version.json file; no scripts are downloaded or executed.',
    'SuwenBox update service only. No active website tab is inspected.',
    'Scan reports, page addresses, and browsing information are never included. You can turn checks off at any time.',
    'update',
  )
  void requestOptionalAccess([], [updateOrigin], details).then((granted) => {
    if (!granted) {
      preference.checked = false
      document.querySelector<HTMLElement>('#update-status')!.textContent = permissionSnapshotReady
        ? 'Update checks remain off; SuwenBox site access was not granted.'
        : 'Permission state is still loading. Try again shortly.'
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
  const details = permissionOptions(
    'Check for an extension update?',
    'Optional access to suwenbox.netlify.app',
    'This one-time request checks the public SuwenBox release metadata so the installed and latest versions can be compared.',
    'Only public version, release notes, and checksum metadata. The hosting provider may see standard connection details such as your IP address.',
    'Fetch a static JSON document from the fixed SuwenBox update URL. No executable code is downloaded.',
    'SuwenBox update service only. No active website tab is inspected.',
    'No scan results or browsing information are sent. Denying access leaves the installed extension unchanged.',
    'update',
  )
  void requestOptionalAccess([], [updateOrigin], details).then((granted) => {
    if (!granted) {
      status.textContent = permissionSnapshotReady
        ? 'Update check cancelled; no request was made.'
        : 'Permission state is still loading. Try again shortly.'
      button.disabled = false
      return
    }
    status.textContent = 'Checking the public release metadata…'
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
  const details = permissionOptions(
    'Authorize Live Scan for this tab?',
    'Selected-tab observation through activeTab and scripting',
    'Live Scan observes the chosen page only after this explicit confirmation and for the duration you selected.',
    'Resource hostnames, resource types, and timestamps exposed by browser performance APIs. Not page text, credentials, cookies, request bodies, or complete URLs.',
    `Start a ${duration}-second local observation; the session stops when it expires, you stop it, the tab closes, the report closes, or its origin changes.`,
    'The currently selected HTTP(S) website tab only.',
    'No additional browser permission prompt is being imitated. Restricted tabs cannot be observed, and denying here starts no scan.',
    'live',
  )
  void showDialog({ ...details, kind: 'authorization', allowLabel: 'Start Live Scan', denyLabel: 'Not now' }, () => new Promise<boolean>((resolve) => {
    button.disabled = true
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0]
      if (!tab?.id || !tab.url) {
        status.textContent = 'No authorized website tab is available. Open a regular HTTP(S) page and start monitoring again.'
        button.disabled = false
        resolve(false)
        return
      }
      let session
      try {
        session = createLiveSession(tab.id, tab.url, duration)
      } catch {
        status.textContent = 'Live monitoring requires a regular HTTP(S) page and a supported observation duration.'
        button.disabled = false
        resolve(false)
        return
      }
      chrome.storage.session.set({ liveSession: session }, () => {
        if (chrome.runtime.lastError) {
          status.textContent = chrome.runtime.lastError.message ?? 'Could not initialize a temporary live session.'
          button.disabled = false
          resolve(false)
          return
        }
        chrome.tabs.create({ url: chrome.runtime.getURL('live.html') }, () => {
          if (chrome.runtime.lastError) {
            void chrome.storage.session.remove(['liveSession'])
            status.textContent = chrome.runtime.lastError.message ?? 'Could not open the live monitoring dashboard.'
            button.disabled = false
            resolve(false)
          } else {
            status.textContent = 'Live monitoring dashboard opened for the selected tab.'
            resolve(true)
          }
        })
      })
    })
  })).then((authorized) => {
    if (authorized) showPermissionFeedback('Live Scan authorized for the selected tab only.')
    if (!authorized) button.disabled = false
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
    currentTabId = tab.id
    domainElement.textContent = url.hostname || 'Restricted browser page'
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      selectedOrigin = url.origin
      currentProtectionDomain = protectionDomainForSite(tab.url)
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
  renderCurrentSiteException()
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

  const selectedUrl = new URL(selectedOrigin)
  const permissionPattern = `${selectedUrl.protocol}//${selectedUrl.hostname}/*`
  const originToClean = selectedOrigin
  const permissionDetails = permissionOptions(
    'Allow selected-site cleanup access?',
    'Optional browsingData and exact-site access',
    'These permissions let SuwenBox remove only the data categories you selected, but permission approval alone does not delete anything.',
    'The browser’s data-removal API for the displayed origin. Cookie values, passwords, bookmarks, and browsing history are not read or removed.',
    `Prepare origin-scoped removal for: ${categories.join(', ')}.`,
    originToClean,
    'Cookie data may be scoped to related subdomains by the browser. You will review a separate deletion confirmation before any cleanup begins.',
    selection.cookies ? 'cookies' : 'cleanup',
  )
  void (async () => {
    const granted = await requestOptionalAccess(['browsingData'], [permissionPattern], permissionDetails)
    if (!granted) {
      status.textContent = permissionSnapshotReady
        ? 'Cleanup permission was denied or cancelled; no website data was changed.'
        : 'Permission state is still loading. Try again shortly.'
      return
    }

    const confirmation: DialogOptions = {
      kind: 'warning',
      title: 'Confirm website data deletion',
      description: 'This action cannot be undone. Permission approval and deletion confirmation are separate; nothing has been removed yet.',
      facts: [
        { label: 'Selected website', value: originToClean },
        { label: 'Data categories', value: categories.join(', ') },
        { label: 'Deletion scope', value: 'Selected browser data for this origin only; no browser-wide fallback.' },
        { label: 'Potential consequences', value: `May log you out or remove unsaved site data.${selection.cookies ? ' Cookie removal may affect related subdomains or sessions.' : ''}` },
      ],
      privacy: 'Passwords, bookmarks, and browsing history are excluded. Data already held by external companies is unaffected.',
      allowLabel: 'Confirm deletion',
      denyLabel: 'Cancel',
      destructive: true,
      icon: selection.cookies ? 'cookies' : 'cleanup',
    }
    const confirmed = await showDialog(confirmation, () => true)
    if (!confirmed) {
      status.textContent = 'Cleanup cancelled. No site data was removed.'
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
  })()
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
const protectionCategoriesFieldset = document.querySelector<HTMLFieldSetElement>('#protection-categories')!
const allowlistItems = document.querySelector<HTMLUListElement>('#allowlist-items')!
const protectionToggle = document.querySelector<HTMLInputElement>('#global-protection-toggle')!
const selectAllProtection = document.querySelector<HTMLInputElement>('#select-all-protection')!
const pauseCurrentSite = document.querySelector<HTMLInputElement>('#pause-current-site')!
const protectionCard = document.querySelector<HTMLElement>('#protection-card')!
const protectionTitle = document.querySelector<HTMLElement>('#protection-state-title')!
const protectionDescription = document.querySelector<HTMLElement>('#protection-state-description')!
const protectionSiteLabel = document.querySelector<HTMLElement>('#protection-site-domain')!

function selectedProtectionCategories(): ProtectionCategory[] {
  return [...protectionInputs]
    .filter((input) => input.checked)
    .map((input) => input.dataset.protection)
    .filter((category): category is ProtectionCategory => protectionCategories.includes(category as ProtectionCategory))
}

function updateCategoryControls() {
  const selected = selectedProtectionCategories()
  selectAllProtection.checked = selected.length === protectionCategories.length
  selectAllProtection.indeterminate = selected.length > 0 && selected.length < protectionCategories.length
}

function setProtectionStatus(status: string) {
  protectionCard.dataset.state = status
  protectionToggle.disabled = false
  protectionCategoriesFieldset.disabled = false
  protectionToggle.checked = status === 'active'
  if (status === 'active') {
    protectionTitle.textContent = 'Protection ON'
    protectionDescription.textContent = 'Protecting all supported websites'
    const pausedCount = allowlist.length
    protectionStatus.textContent = [
      'Protection ON · Protecting all supported websites',
      pausedCount ? `${pausedCount} website exception${pausedCount === 1 ? '' : 's'} paused` : '',
      'Settings saved automatically',
    ].filter(Boolean).join(' · ')
  } else if (status === 'disabled') {
    protectionTitle.textContent = 'Protection OFF'
    protectionDescription.textContent = 'Tracker blocking is currently disabled'
    protectionStatus.textContent = 'Protection OFF · Tracker blocking is currently disabled'
  } else if (status === 'permission-required') {
    protectionTitle.textContent = 'Protection OFF'
    protectionDescription.textContent = 'The browser blocking capability is unavailable'
    protectionStatus.textContent = 'Protection OFF · The browser could not access its required blocking capability. Try enabling again or review extension permissions.'
  } else {
    protectionTitle.textContent = 'Protection status unavailable'
    protectionDescription.textContent = 'The browser could not verify installed blocking rules'
    protectionStatus.textContent = 'Protection status could not be verified. No blocked-request count is available.'
  }
  updateCurrentSiteException()
  updateTabProtectionBadge(status)
}

function updateTabProtectionBadge(status: string) {
  if (currentTabId === undefined) return
  const paused = status === 'active' && Boolean(currentProtectionDomain) && allowlist.includes(currentProtectionDomain!)
  const text = paused ? '||' : status === 'active' ? 'ON' : 'OFF'
  chrome.action.setBadgeText({ text, tabId: currentTabId })
  chrome.action.setBadgeBackgroundColor({
    color: paused ? '#b87918' : status === 'active' ? '#16834a' : '#59635d',
    tabId: currentTabId,
  })
  chrome.action.setTitle({
    title: paused
      ? `SuwenBox Privacy Shield · Protection paused for ${currentProtectionDomain}`
      : `SuwenBox Privacy Shield · Protection ${status === 'active' ? 'ON' : 'OFF'}`,
    tabId: currentTabId,
  })
}

function updateCurrentSiteException() {
  const available = Boolean(currentProtectionDomain)
  pauseCurrentSite.disabled = !available || protectionCard.dataset.state !== 'active'
  pauseCurrentSite.checked = available && allowlist.includes(currentProtectionDomain!)
  protectionSiteLabel.textContent = !available
    ? 'Open a supported website to manage its exception'
    : pauseCurrentSite.checked && protectionCard.dataset.state === 'active'
      ? `${currentProtectionDomain} · protection paused`
      : currentProtectionDomain!
  if (protectionCard.dataset.state) updateTabProtectionBadge(protectionCard.dataset.state)
}

function renderCurrentSiteException() {
  updateCurrentSiteException()
}

function refreshProtectionStatus() {
  chrome.runtime.sendMessage({ type: 'REFRESH_PROTECTION' }, (response) => {
    if (chrome.runtime.lastError || !response || typeof response !== 'object'
      || !['active', 'disabled', 'permission-required', 'error'].includes(String((response as { status?: unknown }).status))) {
      setProtectionStatus('error')
      return
    }
    setProtectionStatus(String((response as { status: string }).status))
  })
}

chrome.permissions.onRemoved.addListener((removed) => {
  if (removed.permissions?.includes('declarativeNetRequest')) refreshProtectionStatus()
})

function renderAllowlist() {
  allowlistItems.replaceChildren()
  for (const domain of allowlist) {
    const row = document.createElement('li')
    const name = document.createElement('span')
    const remove = document.createElement('button')
    name.textContent = `Protection paused for ${domain}`
    remove.className = 'secondary'
    remove.type = 'button'
    remove.textContent = 'Resume'
    remove.setAttribute('aria-label', `Resume protection for ${domain}`)
    remove.addEventListener('click', () => {
      allowlist = allowlist.filter((item) => item !== domain)
      saveProtectionPreferences(protectionToggle.checked)
    })
    row.append(name, remove)
    allowlistItems.append(row)
  }
}

function saveProtectionPreferences(enabled: boolean) {
  chrome.storage.local.set({
    protectionEnabled: enabled,
    protectionPermissionRevoked: false,
    protectionCategories: selectedProtectionCategories(),
    protectionAllowlist: allowlist,
  }, () => {
    if (chrome.runtime.lastError) {
      protectionToggle.disabled = false
      setProtectionStatus('error')
      protectionStatus.textContent = `Could not save protection settings: ${chrome.runtime.lastError.message ?? 'Unknown storage error.'}`
      return
    }
    renderAllowlist()
    refreshProtectionStatus()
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
  for (const input of protectionInputs) input.checked = configuredCategories.includes(input.dataset.protection as ProtectionCategory)
  updateCategoryControls()
  renderAllowlist()
  refreshProtectionStatus()
})

function applyProtectionCategories() {
  const categories = selectedProtectionCategories()
  updateCategoryControls()
  saveProtectionPreferences(protectionToggle.checked && categories.length > 0)
  if (protectionToggle.checked && categories.length === 0) {
    protectionStatus.textContent = 'Protection turned off because no categories are selected.'
  }
}

for (const input of protectionInputs) input.addEventListener('change', applyProtectionCategories)

selectAllProtection.addEventListener('change', () => {
  for (const input of protectionInputs) input.checked = selectAllProtection.checked
  applyProtectionCategories()
})

pauseCurrentSite.addEventListener('change', () => {
  if (!currentProtectionDomain) return
  allowlist = pauseCurrentSite.checked
    ? [...new Set([...allowlist, currentProtectionDomain])]
    : allowlist.filter((domain) => domain !== currentProtectionDomain)
  saveProtectionPreferences(protectionToggle.checked)
})

protectionToggle.addEventListener('change', () => {
  const enabled = protectionToggle.checked
  const categories = selectedProtectionCategories()
  if (!enabled) {
    protectionToggle.disabled = true
    saveProtectionPreferences(false)
    return
  }
  if (!categories.length) {
    protectionToggle.checked = false
    protectionStatus.textContent = 'Select at least one category before enabling global protection.'
    return
  }
  protectionToggle.checked = false
  protectionToggle.disabled = true
  const details = permissionOptions(
    'Enable global tracker protection?',
    'Global tracker protection setting',
    'Your click on Allow access is consent to install and activate the locally bundled blocking rules in the browser.',
    'The browser evaluates destination domains against selected rules. SuwenBox does not read requests, page content, or browsing history.',
    `Install and verify rules for: ${categories.join(', ')}.`,
    'All supported websites except domains you explicitly pause.',
    'No network activity is collected or sent. Blocking may affect site features. You can disable protection at any time.',
    'blocking',
  )
  const activation = showDialog({
    ...details,
    kind: 'authorization',
    allowLabel: 'Allow access',
    denyLabel: 'Deny',
    facts: [
      ...details.facts,
      { label: 'Selected categories', value: categories.join(', ') },
      { label: 'Possible effects', value: 'Some sign-in, embeds, or other site features may be affected.' },
      { label: 'Paused websites', value: allowlist.length ? allowlist.join(', ') : 'None configured.' },
    ],
  }, () => new Promise<boolean>((resolve) => {
    chrome.runtime.sendMessage({
      type: 'ENABLE_GLOBAL_PROTECTION',
      categories,
      exceptions: allowlist,
    }, (response) => {
      if (chrome.runtime.lastError) {
        const error = chrome.runtime.lastError.message ?? 'The browser could not activate tracker protection.'
        setProtectionStatus('error')
        protectionStatus.textContent = `Protection remains OFF. ${error}`
        resolve(false)
        return
      }
      if (!response || typeof response !== 'object') {
        setProtectionStatus('error')
        protectionStatus.textContent = 'Protection remains OFF. The extension did not receive an activation result.'
        resolve(false)
        return
      }
      const result = response as { ok?: unknown; error?: unknown }
      if (result.ok !== true) {
        setProtectionStatus('error')
        protectionStatus.textContent = `Protection remains OFF. ${typeof result.error === 'string' ? result.error : 'Rule installation failed.'}`
        resolve(false)
        return
      }
      setProtectionStatus('active')
      showPermissionFeedback('Global Tracker Protection is ON. Installed rules were verified.')
      resolve(true)
    })
  }))
  void activation.then((allowed) => {
    if (!allowed) {
      protectionToggle.checked = false
      if (!protectionStatus.textContent.includes('Protection remains OFF')) {
        setProtectionStatus('disabled')
        protectionStatus.textContent = 'Protection remains OFF. Activation was cancelled.'
      }
      protectionToggle.disabled = false
    }
  })
})

document.querySelector<HTMLButtonElement>('#reset-protection')!.addEventListener('click', () => {
  void showDialog({
    kind: 'confirmation',
    title: 'Reset protection settings?',
    description: 'This will disable SuwenBox rules and remove your locally saved category and exception selections.',
    facts: [
      { label: 'Affected settings', value: 'SuwenBox blocking rules, selected categories, and website exceptions.' },
      { label: 'Not affected', value: 'Browser website data, scan reports, passwords, bookmarks, and browser settings.' },
    ],
    privacy: 'No data is deleted from websites. You can configure protection again later.',
    allowLabel: 'Reset settings',
    denyLabel: 'Keep settings',
  }, () => true).then((confirmed) => {
    if (!confirmed) return
    allowlist = []
    for (const input of protectionInputs) input.checked = false
    selectAllProtection.checked = false
    protectionToggle.checked = false
    updateCategoryControls()
    chrome.storage.local.set({
      protectionEnabled: false,
      protectionPermissionRevoked: false,
      protectionCategories: [],
      protectionAllowlist: [],
    }, () => {
      renderAllowlist()
      refreshProtectionStatus()
    })
  })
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
  void showDialog({
    kind: 'warning',
    title: 'Delete saved SuwenBox reports?',
    description: 'This removes only locally stored SuwenBox scan reports and history.',
    facts: [
      { label: 'Affected data', value: 'Saved scan history and temporary current report.' },
      { label: 'Not affected', value: 'Tracker-protection preferences and browser website data.' },
    ],
    privacy: 'Passwords, bookmarks, and browsing history are never part of SuwenBox reports.',
    allowLabel: 'Delete reports',
    denyLabel: 'Cancel',
    destructive: true,
    icon: 'reports',
  }, () => true).then((confirmed) => {
    if (!confirmed) return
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
})
