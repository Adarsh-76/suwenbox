import { fetchUpdateMetadata } from './update.js'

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
})

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get(['autoUpdateChecks'], (saved) => scheduleUpdateChecks(saved.autoUpdateChecks === true, true))
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.autoUpdateChecks) {
    scheduleUpdateChecks(changes.autoUpdateChecks.newValue === true)
  }
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === updateAlarm) checkUpdate(false, () => undefined)
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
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
