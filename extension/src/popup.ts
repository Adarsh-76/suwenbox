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
let activeProtectionCategories: ProtectionCategory[] = []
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
  const permissionDetails = permissionOptions(
    'Allow optional tracker-blocking access?',
    'declarativeNetRequest permission',
    'This permission allows SuwenBox to install the local blocking rules for the categories you selected.',
    'Network request destination domains needed to apply selected rules. It does not grant page-content, credential, or browsing-history access.',
    `Prepare local blocking rules for: ${categories.join(', ')}.`,
    'Selected tracker categories across websites; configured exceptions are excluded.',
    'Blocking is optional, may affect site features, and can be disabled here. Browser request details are not collected by SuwenBox.',
    'blocking',
  )
  void requestOptionalAccess(['declarativeNetRequest'], [], permissionDetails).then(async (granted) => {
    if (!granted) {
      protectionStatus.textContent = permissionSnapshotReady
        ? 'Blocking permission was denied or cancelled. Protection remains unchanged.'
        : 'Permission state is still loading. Try again shortly.'
      return
    }
    const confirmed = await showDialog({
      kind: 'warning',
      title: 'Apply selected tracker protection?',
      description: 'This changes local request-blocking rules. No rules have been changed yet.',
      facts: [
        { label: 'Categories', value: categories.join(', ') },
        { label: 'Coverage', value: 'Locally bundled tracker domains only; it is not comprehensive.' },
        { label: 'Possible effects', value: 'Sign-in, embeds, media, or other website features may break.' },
        { label: 'Exceptions', value: allowlist.length ? allowlist.join(', ') : 'No website exceptions configured.' },
      ],
      privacy: 'This is not the browser’s native permission prompt. Denying cancels without changing rules; you can disable protection at any time.',
      allowLabel: 'Apply protection',
      denyLabel: 'Cancel',
    }, () => true)
    if (!confirmed) {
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
    applyProtection([], [], false)
    allowlist = []
    activeProtectionCategories = []
    for (const input of protectionInputs) input.checked = false
    chrome.storage.local.remove(['protectionAllowlist'], renderAllowlist)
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
