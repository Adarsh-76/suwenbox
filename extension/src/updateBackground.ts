import { fetchUpdateMetadata } from './update.js'
import {
  protectionCategories,
  protectionRuleIdEnd,
  protectionRuleIdStart,
  protectionRulesForPreferences,
  shouldProtectionRun,
  rulesForDisabledProtection,
  validateAllowlistDomain,
  protectionRulesMatch,
  type BlockingRule,
  type ProtectionCategory,
} from './blocker.js'

const updateAlarm = 'suwenbox-extension-update-check'
const updateUrl = 'https://suwenbox.netlify.app/extension-version.json'
const updateOrigin = 'https://suwenbox.netlify.app/*'
const dayInMinutes = 24 * 60
let checkInProgress = false
const checkWaiters: Array<(result: UpdateCheckReply) => void> = []

interface UpdateCheckReply {
  status: 'available' | 'current' | 'invalid' | 'offline' | 'permission-required' | 'disabled'
  metadata?: unknown
  checkedAt?: number
}

type ProtectionStatus = 'active' | 'disabled' | 'permission-required' | 'error'

function setProtectionBadge(enabled: boolean) {
  const text = enabled ? 'ON' : 'OFF'
  const color = enabled ? '#16834a' : '#59635d'
  const title = `SuwenBox Privacy Shield · Protection ${enabled ? 'ON' : 'OFF'}`
  chrome.action.setBadgeText({ text })
  chrome.action.setBadgeBackgroundColor({ color })
  chrome.action.setTitle({ title })
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) {
      if (tab.id === undefined) continue
      chrome.action.setBadgeText({ text, tabId: tab.id })
      chrome.action.setBadgeBackgroundColor({ color, tabId: tab.id })
      chrome.action.setTitle({ title, tabId: tab.id })
    }
  })
}

function saveProtectionStatus(status: ProtectionStatus, callback: () => void) {
  chrome.storage.local.set({ protectionRuntimeStatus: status }, callback)
}

let protectionReconciling = false
let protectionReconcilePending = false
let protectionPermissionRevoked = false
const protectionReconcileWaiters: Array<(status: ProtectionStatus) => void> = []

function reconcileProtection(reply?: (status: ProtectionStatus) => void) {
  if (reply) protectionReconcileWaiters.push(reply)
  if (protectionReconciling) {
    protectionReconcilePending = true
    return
  }
  protectionReconciling = true
  const run = () => reconcileProtectionState((status) => {
    if (protectionReconcilePending) {
      protectionReconcilePending = false
      run()
      return
    }
    protectionReconciling = false
    for (const waiter of protectionReconcileWaiters.splice(0)) waiter(status)
  })
  run()
}

function reconcileProtectionState(reply: (status: ProtectionStatus) => void) {
  chrome.storage.local.get(['protectionEnabled', 'protectionPermissionRevoked', 'protectionCategories', 'protectionAllowlist'], (saved) => {
    const enabled = saved.protectionEnabled === true
    protectionPermissionRevoked = saved.protectionPermissionRevoked === true
    const categories = Array.isArray(saved.protectionCategories)
      ? saved.protectionCategories.filter((value): value is ProtectionCategory => protectionCategories.includes(value as ProtectionCategory))
      : []
    const exceptions = Array.isArray(saved.protectionAllowlist)
      ? saved.protectionAllowlist
        .filter((value): value is string => typeof value === 'string')
        .map(validateAllowlistDomain)
        .filter((value): value is string => Boolean(value))
      : []

    chrome.permissions.contains({ permissions: ['declarativeNetRequest'] }, (granted) => {
      const canRun = shouldProtectionRun(enabled, !chrome.runtime.lastError && granted, protectionPermissionRevoked)
      if (!canRun) {
        setProtectionBadge(false)
        if (enabled) {
          protectionPermissionRevoked = true
          chrome.storage.local.set({
            protectionEnabled: false,
            protectionPermissionRevoked: true,
            protectionRuntimeStatus: 'permission-required',
          }, () => {
            reply('permission-required')
          })
          return
        }
        if (protectionPermissionRevoked) {
          saveProtectionStatus('permission-required', () => reply('permission-required'))
          return
        }
        saveProtectionStatus('disabled', () => reply('disabled'))
        return
      }

      if (!enabled) {
        setProtectionBadge(false)
        chrome.declarativeNetRequest.getDynamicRules((existing) => {
          if (chrome.runtime.lastError) {
            saveProtectionStatus('error', () => reply('error'))
            return
          }
          const removeRuleIds = rulesForDisabledProtection(existing.map(({ id }) => id))
          if (!removeRuleIds.length) {
            saveProtectionStatus('disabled', () => reply('disabled'))
            return
          }
          chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules: [] }, () => {
            const status = chrome.runtime.lastError ? 'error' : 'disabled'
            saveProtectionStatus(status, () => reply(status))
          })
        })
        return
      }

      const desired = protectionRulesForPreferences(enabled, categories, exceptions)
      if (!desired.length) {
        setProtectionBadge(false)
        chrome.storage.local.set({ protectionEnabled: false, protectionRuntimeStatus: 'disabled' }, () => reply('disabled'))
        return
      }

      chrome.declarativeNetRequest.getDynamicRules((existing) => {
        if (chrome.runtime.lastError) {
          saveProtectionStatus('error', () => reply('error'))
          return
        }
        const owned = existing.filter(({ id }) => id >= protectionRuleIdStart && id < protectionRuleIdEnd)
        if (protectionRulesMatch(owned as BlockingRule[], desired)) {
          setProtectionBadge(true)
          saveProtectionStatus('active', () => reply('active'))
          return
        }

        const removeRuleIds = rulesForDisabledProtection(existing.map(({ id }) => id))
        chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules: desired }, () => {
          if (chrome.runtime.lastError) {
            setProtectionBadge(false)
            saveProtectionStatus('error', () => reply('error'))
            return
          }
          setProtectionBadge(true)
          saveProtectionStatus('active', () => reply('active'))
        })
      })
    })
  })
}

function checkUpdate(force: boolean, reply: (result: UpdateCheckReply) => void) {
  checkWaiters.push(reply)
  if (checkInProgress) return
  checkInProgress = true
  const finish = (result: UpdateCheckReply) => {
    checkInProgress = false
    const callbacks = checkWaiters.splice(0)
    for (const callback of callbacks) callback(result)
  }
  chrome.storage.local.get(['autoUpdateChecks', 'extensionUpdateCheckedAt'], (saved) => {
    if (saved.autoUpdateChecks !== true && !force) return finish({ status: 'disabled' })
    chrome.permissions.contains({ origins: [updateOrigin] }, (hasPermission) => {
      if (!hasPermission) {
        chrome.storage.local.set({
          extensionUpdateStatus: 'permission-required',
          extensionUpdateError: 'Grant optional SuwenBox update-site access to check public release metadata.',
        }, () => finish({ status: 'permission-required' }))
        return
      }
      if (!force && typeof saved.extensionUpdateCheckedAt === 'number'
        && Date.now() - saved.extensionUpdateCheckedAt < dayInMinutes * 60_000) {
        chrome.storage.local.get(['extensionUpdateStatus', 'extensionUpdateMetadata'], (cached) => {
          finish({
            status: cached.extensionUpdateStatus === 'available' || cached.extensionUpdateStatus === 'current'
              ? cached.extensionUpdateStatus
              : cached.extensionUpdateStatus === 'invalid' || cached.extensionUpdateStatus === 'permission-required'
                ? cached.extensionUpdateStatus
                : 'offline',
            metadata: cached.extensionUpdateMetadata,
            checkedAt: saved.extensionUpdateCheckedAt as number,
          })
        })
        return
      }

      void fetchUpdateMetadata(chrome.runtime.getManifest().version, () => fetch(updateUrl, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(10_000),
        headers: { Accept: 'application/json' },
      })).then((result) => {
        const checkedAt = Date.now()
        const record: Record<string, unknown> = {
          extensionUpdateStatus: result.status,
          extensionUpdateCheckedAt: checkedAt,
          extensionUpdateError: result.status === 'invalid'
            ? 'The server returned invalid update metadata.'
            : result.status === 'offline' ? 'Could not contact the update metadata service. The previous release remains installed.' : '',
        }
        if (result.metadata) record.extensionUpdateMetadata = result.metadata
        chrome.storage.local.set(record, () => finish({
          status: result.status,
          metadata: result.metadata,
          checkedAt,
        }))
      })
    })
  })
}

function scheduleUpdateChecks(enabled: boolean, checkNow = false) {
  if (!enabled) {
    chrome.alarms.clear(updateAlarm)
    return
  }
  chrome.permissions.contains({ origins: [updateOrigin] }, (granted) => {
    if (!granted) {
      chrome.alarms.clear(updateAlarm)
      chrome.storage.local.set({
        extensionUpdateStatus: 'permission-required',
        extensionUpdateError: 'Grant SuwenBox update-site access to enable automatic release checks.',
      })
      return
    }
    chrome.alarms.create(updateAlarm, { delayInMinutes: dayInMinutes, periodInMinutes: dayInMinutes })
    if (checkNow) checkUpdate(false, () => undefined)
  })
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.clear(updateAlarm)
  chrome.storage.local.get(['autoUpdateChecks'], (saved) => scheduleUpdateChecks(saved.autoUpdateChecks === true, true))
  reconcileProtection()
})

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get(['autoUpdateChecks'], (saved) => scheduleUpdateChecks(saved.autoUpdateChecks === true, true))
  reconcileProtection()
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.autoUpdateChecks) {
    scheduleUpdateChecks(changes.autoUpdateChecks.newValue === true)
  }
  if (areaName === 'local' && ['protectionEnabled', 'protectionCategories', 'protectionAllowlist'].some((key) => key in changes)) {
    if (changes.protectionEnabled?.newValue === true) protectionPermissionRevoked = false
    reconcileProtection()
  }
})

chrome.permissions.onRemoved.addListener((removed) => {
  if (!removed.permissions?.includes('declarativeNetRequest')) return
  protectionPermissionRevoked = true
  chrome.storage.local.get(['protectionEnabled'], (saved) => {
    if (saved.protectionEnabled === true) setProtectionBadge(false)
    chrome.storage.local.set({
      protectionEnabled: false,
      protectionPermissionRevoked: true,
      protectionRuntimeStatus: 'permission-required',
    })
  })
})

chrome.permissions.onAdded.addListener(() => {
  if (!protectionPermissionRevoked) reconcileProtection()
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== 'loading') return
  chrome.storage.local.get(['protectionEnabled', 'protectionRuntimeStatus'], (saved) => {
    const active = saved.protectionEnabled === true && saved.protectionRuntimeStatus === 'active'
    chrome.action.setBadgeText({ text: active ? 'ON' : 'OFF', tabId })
    chrome.action.setBadgeBackgroundColor({ color: active ? '#16834a' : '#59635d', tabId })
    chrome.action.setTitle({ title: `SuwenBox Privacy Shield · Protection ${active ? 'ON' : 'OFF'}`, tabId })
  })
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === updateAlarm) checkUpdate(false, () => undefined)
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && typeof message === 'object' && (message as { type?: unknown }).type === 'REFRESH_PROTECTION') {
    const source = sender as { id?: unknown; url?: unknown }
    if (source.id !== chrome.runtime.id || typeof source.url !== 'string' || !source.url.startsWith(chrome.runtime.getURL(''))) return
    reconcileProtection((status) => sendResponse({ status }))
    return true
  }
  if (!message || typeof message !== 'object' || (message as { type?: unknown }).type !== 'CHECK_EXTENSION_UPDATE') return
  const source = sender as { id?: unknown; url?: unknown }
  if (source.id !== chrome.runtime.id || typeof source.url !== 'string' || !source.url.startsWith(chrome.runtime.getURL(''))) return
  checkUpdate(true, (result) => {
    chrome.storage.local.get(['autoUpdateChecks'], (saved) => {
      if (saved.autoUpdateChecks === true) scheduleUpdateChecks(true)
      sendResponse(result)
    })
  })
  return true
})
