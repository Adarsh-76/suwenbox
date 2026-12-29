export type CheckStatus = 'detected' | 'unavailable' | 'unsupported' | 'restricted'

export interface PrivacyCheck {
  id: string
  label: string
  category: 'device' | 'preferences' | 'storage' | 'permissions'
  value: string
  status: CheckStatus
  explanation: string
  recommendation: string
}

export interface PrivacyScan {
  completedAt: string
  checks: PrivacyCheck[]
}

type ExtendedNavigator = Navigator & {
  deviceMemory?: number
  doNotTrack?: string | null
  globalPrivacyControl?: boolean
  userAgentData?: { platform?: string }
}

function check(
  id: string,
  label: string,
  category: PrivacyCheck['category'],
  value: string,
  status: CheckStatus,
  explanation: string,
  recommendation: string,
): PrivacyCheck {
  return { id, label, category, value, status, explanation, recommendation }
}

export function detectBrowser(userAgent: string): string {
  const patterns: Array<[RegExp, string]> = [
    [/(?:Edg|EdgA|EdgiOS)\/([\d.]+)/, 'Microsoft Edge'],
    [/(?:OPR|Opera)\/([\d.]+)/, 'Opera'],
    [/(?:Firefox|FxiOS)\/([\d.]+)/, 'Firefox'],
    [/(?:Chrome|CriOS)\/([\d.]+)/, 'Chrome'],
    [/Version\/([\d.]+).*Safari/, 'Safari'],
  ]
  for (const [pattern, name] of patterns) {
    const match = userAgent.match(pattern)
    if (match) return `${name} ${match[1]}`
  }
  return 'Browser details not identifiable from this browser'
}

export function stripTrackingParams(input: string): { url?: string; removed: string[]; error?: string } {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return { removed: [], error: 'Enter a complete URL, including https:// or http://.' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { removed: [], error: 'Only http:// and https:// links are supported.' }
  }
  if (url.username || url.password) {
    return { removed: [], error: 'Remove embedded username or password details before cleaning this URL.' }
  }

  const removed: string[] = []
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|dclid|msclkid|twclid|igshid|mc_cid|mc_eid|yclid)$/i.test(key)) {
      removed.push(key)
      url.searchParams.delete(key)
    }
  }
  return { url: url.toString(), removed }
}

export interface PasswordEstimate {
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong'
  score: number
  notes: string[]
}

export function analyzePassword(password: string): PasswordEstimate {
  const notes: string[] = []
  if (!password) return { label: 'Very weak', score: 0, notes: ['Enter a password to analyze it locally.'] }

  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (password.length >= 16) score += 1
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z\d]/.test(password),
  ].filter(Boolean).length
  score += Math.min(2, Math.max(0, classes - 1))

  if (/(.)\1{2,}/.test(password) || /^(1234|password|qwerty|letmein)/i.test(password)) {
    score = Math.max(0, score - 2)
    notes.push('Repeated characters or a commonly guessed pattern reduce strength.')
  }
  if (password.length < 12) notes.push('Longer, unique passwords are generally harder to guess.')
  if (classes < 3) notes.push('A mix of character types can make guessing harder.')
  if (!notes.length) notes.push('Use it for only one account and store it in a trusted password manager.')

  const label = score <= 1 ? 'Very weak' : score <= 2 ? 'Weak' : score <= 3 ? 'Fair' : score <= 4 ? 'Strong' : 'Very strong'
  return { label, score, notes }
}

function storageAvailable(kind: 'localStorage' | 'sessionStorage'): boolean {
  const key = `suwenbox-check-${Math.random().toString(36).slice(2)}`
  let storage: Storage | undefined
  try {
    storage = window[kind]
    storage.setItem(key, '1')
    storage.removeItem(key)
    return true
  } catch {
    try {
      storage?.removeItem(key)
    } catch {
      // Storage is already unavailable.
    }
    return false
  }
}

function operatingSystem(nav: ExtendedNavigator): string {
  const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent
  if (/Windows/i.test(platform)) return 'Windows'
  if (/Android/i.test(platform)) return 'Android'
  if (/(iPhone|iPad|iPod)/i.test(platform)) return 'iOS'
  if (/Mac/i.test(platform)) return 'macOS'
  if (/CrOS|Chrome OS/i.test(platform)) return 'ChromeOS'
  if (/Linux/i.test(platform)) return 'Linux'
  return 'Operating system not identifiable from available browser data'
}

export async function runPrivacyScan(): Promise<PrivacyScan> {
  const nav = navigator as ExtendedNavigator
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const browser = detectBrowser(nav.userAgent)
  const operatingSystemName = operatingSystem(nav)
  const localStorageAvailable = storageAvailable('localStorage')
  const sessionStorageAvailable = storageAvailable('sessionStorage')
  const checks: PrivacyCheck[] = [
    check('browser', 'Browser', 'device', browser, browser.startsWith('Browser details') ? 'unsupported' : 'detected',
      'Read from the browser user-agent string. Some browsers reduce or disguise version details.',
      'Review your browser privacy and update settings.'),
    check('os', 'Operating system', 'device', operatingSystemName,
      operatingSystemName.startsWith('Operating system not') ? 'unsupported' : 'detected',
      'Inferred from the platform string exposed by this browser; it may be generalized.',
      'Keep your operating system up to date.'),
    check('resolution', 'Screen resolution', 'device',
      typeof screen === 'undefined' ? 'Unavailable' : `${screen.width} × ${screen.height}`,
      typeof screen === 'undefined' ? 'unavailable' : 'detected',
      'The page can read the current display dimensions. This is not a hardware identifier.',
      'Use browser zoom or operating-system display settings if you prefer to reduce exposed detail.'),
    check('language', 'Browser language', 'preferences', nav.language || 'Unavailable',
      nav.language ? 'detected' : 'unavailable',
      'The preferred language is exposed to pages to help choose localized content.',
      'Review language preferences in your browser settings.'),
    check('timezone', 'Time zone', 'preferences', timezone || 'Unavailable',
      timezone ? 'detected' : 'unavailable',
      'The browser can infer a time-zone identifier from its internationalization settings.',
      'Consider whether sites need your precise locale and time zone.'),
    check('memory', 'Device memory', 'device',
      nav.deviceMemory === undefined ? 'Not exposed by this browser' : `About ${nav.deviceMemory} GB`,
      nav.deviceMemory === undefined ? 'unsupported' : 'detected',
      'A coarse memory estimate is exposed only in some browsers. The value is intentionally approximate.',
      'No action needed; this hint is not available in every browser.'),
    check('cores', 'Logical CPU cores', 'device',
      nav.hardwareConcurrency ? `${nav.hardwareConcurrency} reported` : 'Not exposed by this browser',
      nav.hardwareConcurrency ? 'detected' : 'unsupported',
      'A reported worker concurrency hint, not a processor serial number or exact hardware measurement.',
      'This can be reduced or generalized by some privacy-focused browsers.'),
    check('cookies', 'Cookie preference', 'storage',
      typeof nav.cookieEnabled === 'boolean'
        ? (nav.cookieEnabled ? 'Browser reports cookies enabled' : 'Browser reports cookies disabled')
        : 'Preference not exposed',
      typeof nav.cookieEnabled === 'boolean' ? 'detected' : 'unsupported',
      'Reports the browser cookie preference only. This scan does not create, read, or inspect third-party cookies.',
      'Block third-party cookies in browser settings if that matches your needs.'),
    check('local-storage', 'Local storage', 'storage',
      localStorageAvailable ? 'Available (temporary test removed)' : 'Unavailable or blocked',
      localStorageAvailable ? 'detected' : 'restricted',
      'A one-time test entry is written and immediately removed; no scan data is saved.',
      'Review site data controls or use private browsing when appropriate.'),
    check('session-storage', 'Session storage', 'storage',
      sessionStorageAvailable ? 'Available (temporary test removed)' : 'Unavailable or blocked',
      sessionStorageAvailable ? 'detected' : 'restricted',
      'A one-time test entry is written and immediately removed; no scan data is saved.',
      'Review site data controls or use private browsing when appropriate.'),
    check('dnt', 'Do Not Track', 'preferences',
      nav.doNotTrack === '1' ? 'Enabled' : nav.doNotTrack === '0' ? 'Disabled' : 'Not set or not exposed',
      nav.doNotTrack === '1' || nav.doNotTrack === '0' ? 'detected' : 'unsupported',
      'A browser preference signal. Sites are not required to honor it.',
      'Do Not Track is not a substitute for tracker blocking.'),
    check('gpc', 'Global Privacy Control', 'preferences',
      typeof nav.globalPrivacyControl === 'boolean'
        ? (nav.globalPrivacyControl ? 'Enabled' : 'Disabled')
        : 'Not exposed by this browser',
      typeof nav.globalPrivacyControl === 'boolean' ? 'detected' : 'unsupported',
      'A privacy preference signal supported by some browsers and jurisdictions.',
      'Enable GPC in a browser that supports it if you want to send this preference signal.'),
    check('touch', 'Touchscreen', 'device',
      ('ontouchstart' in window || nav.maxTouchPoints > 0) ? 'Touch input detected' : 'No touch input reported',
      'detected',
      'Reports whether this browser exposes common touch-input capabilities.',
      'This is a coarse capability and may not precisely describe your device.'),
  ]

  for (const name of ['geolocation', 'camera', 'microphone', 'notifications'] as const) {
    const api = nav.permissions
    if (!api?.query) {
      checks.push(check(`permission-${name}`, `${name[0].toUpperCase()}${name.slice(1)} permission`, 'permissions',
        'Status API not supported', 'unsupported',
        'Permission status is unavailable here. SuwenBox never requests this permission.',
        'Manage site permissions in your browser settings.'))
      continue
    }
    try {
      const permission = await api.query({ name } as PermissionDescriptor)
      checks.push(check(`permission-${name}`, `${name[0].toUpperCase()}${name.slice(1)} permission`, 'permissions',
        permission.state === 'prompt' ? 'Prompt (not requested)' : permission.state,
        'detected',
        'Read-only permission status query. This check does not ask for access.',
        'Grant only when a site feature genuinely needs it.'))
    } catch {
      checks.push(check(`permission-${name}`, `${name[0].toUpperCase()}${name.slice(1)} permission`, 'permissions',
        'Status unavailable in this browser', 'unsupported',
        'This permission status cannot be queried here. SuwenBox never requests this permission.',
        'Manage site permissions in your browser settings.'))
    }
  }

  return { completedAt: new Date().toISOString(), checks }
}
