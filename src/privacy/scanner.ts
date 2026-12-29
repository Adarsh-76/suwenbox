export type CheckStatus = 'detected' | 'unavailable' | 'unsupported' | 'restricted'

export interface PrivacyCheck {
  id: string
  label: string
  category: 'device' | 'preferences' | 'storage' | 'permissions'
  value: string
  status: CheckStatus
  explanation: string
  recommendation: string
  technicalDetails: string
  limitations: string
}

export interface PrivacyScan {
  scanId: string
  startedAt: string
  completedAt: string
  durationMs: number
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
  technicalDetails = id,
  limitations = 'Browser settings, privacy protections, and this page context may affect this result.',
): PrivacyCheck {
  return { id, label, category, value, status, explanation, recommendation, technicalDetails, limitations }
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
  const startedClock = performance.now()
  const startedAt = new Date().toISOString()
  const nav = navigator as ExtendedNavigator
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const browser = detectBrowser(nav.userAgent)
  const operatingSystemName = operatingSystem(nav)
  const localStorageAvailable = storageAvailable('localStorage')
  const sessionStorageAvailable = storageAvailable('sessionStorage')
  const screenAvailable = typeof screen !== 'undefined'
  const secureContext = window.isSecureContext
  const languages = nav.languages?.filter(Boolean) ?? []
  const offsetMinutes = new Date().getTimezoneOffset()
  const offsetHours = Math.floor(Math.abs(offsetMinutes) / 60).toString().padStart(2, '0')
  const offsetRemainder = (Math.abs(offsetMinutes) % 60).toString().padStart(2, '0')
  const utcOffset = `UTC${offsetMinutes <= 0 ? '+' : '-'}${offsetHours}:${offsetRemainder}`
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const darkMode = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  const checks: PrivacyCheck[] = [
    check('browser', 'Browser', 'device', browser, browser.startsWith('Browser details') ? 'unsupported' : 'detected',
      'Read from the browser user-agent string. Some browsers reduce or disguise version details.',
      'Review your browser privacy and update settings.', 'navigator.userAgent; parsed browser family and version.',
      'User-agent details can be reduced, spoofed, or changed by browser updates.'),
    check('user-agent', 'User agent', 'device', nav.userAgent || 'Not exposed', nav.userAgent ? 'detected' : 'unavailable',
      'Pages can read the user-agent string, which may reveal browser and platform compatibility hints.',
      'Some browsers offer settings or protections that reduce user-agent detail.', 'navigator.userAgent.',
      'The string may be generalized or spoofed and does not reliably identify a device.'),
    check('os', 'Operating system', 'device', operatingSystemName,
      operatingSystemName.startsWith('Operating system not') ? 'unsupported' : 'detected',
      'Inferred from the platform string exposed by this browser; it may be generalized.',
      'Keep your operating system up to date.', 'navigator.userAgentData.platform, navigator.platform, or user-agent fallback.',
      'Browsers may hide or generalize platform information.'),
    check('resolution', 'Screen resolution', 'device',
      screenAvailable ? `${screen.width} × ${screen.height}` : 'Unavailable',
      screenAvailable ? 'detected' : 'unavailable',
      'The page can read the current display dimensions. This is not a hardware identifier.',
      'Use browser zoom or operating-system display settings if you prefer to reduce exposed detail.',
      'screen.width × screen.height in CSS pixels.', 'Values can change with display settings, zoom, and window configuration.'),
    check('available-screen', 'Available screen area', 'device',
      screenAvailable ? `${screen.availWidth} × ${screen.availHeight}` : 'Unavailable',
      screenAvailable ? 'detected' : 'unavailable',
      'The browser exposes the screen area available to windows, which can differ from its full dimensions.',
      'No action is required; this is a coarse display hint.', 'screen.availWidth × screen.availHeight.',
      'Browser and operating-system UI layout can affect the reported area.'),
    check('pixel-ratio', 'Device pixel ratio', 'device',
      Number.isFinite(window.devicePixelRatio) ? String(window.devicePixelRatio) : 'Unavailable',
      Number.isFinite(window.devicePixelRatio) ? 'detected' : 'unavailable',
      'This ratio relates CSS pixels to device pixels and can contribute to a recognizable combination of signals.',
      'Browser zoom and display scaling may change the reported value.', 'window.devicePixelRatio.',
      'The value can vary with zoom, display scaling, and the display used.'),
    check('color-depth', 'Color depth', 'device',
      screenAvailable ? `${screen.colorDepth} bits` : 'Unavailable',
      screenAvailable ? 'detected' : 'unavailable',
      'The reported color depth is a browser display hint, not an assessment of screen quality.',
      'No action is required; browsers may standardize this value.', 'screen.colorDepth.',
      'Browser privacy protections may return a common or generalized value.'),
    check('language', 'Browser language', 'preferences', nav.language || 'Unavailable',
      nav.language ? 'detected' : 'unavailable',
      'The preferred language is exposed to pages to help choose localized content.',
      'Review language preferences in your browser settings.', 'navigator.language.',
      'This is a language preference and may not represent location or fluency.'),
    check('languages', 'Preferred languages', 'preferences', languages.length ? languages.join(', ') : 'Not exposed',
      languages.length ? 'detected' : 'unavailable',
      'Pages may read the ordered language preferences exposed by the browser.',
      'Remove language preferences you do not want sites to use.', 'navigator.languages.',
      'Some browsers reduce the list or return only a single language.'),
    check('timezone', 'Time zone', 'preferences', timezone || 'Unavailable',
      timezone ? 'detected' : 'unavailable',
      'The browser can infer a time-zone identifier from its internationalization settings.',
      'Consider whether sites need your precise locale and time zone.', 'Intl.DateTimeFormat().resolvedOptions().timeZone.',
      'The identifier may be generalized and does not prove physical location.'),
    check('utc-offset', 'Current UTC offset', 'preferences', utcOffset, 'detected',
      'The local time offset is exposed to pages and can be combined with other signals.',
      'Consider whether websites need local-time features.', 'Date.getTimezoneOffset() for the current date.',
      'The offset can change with daylight-saving rules and is not a location lookup.'),
    check('memory', 'Device memory', 'device',
      nav.deviceMemory === undefined ? 'Not exposed by this browser' : `About ${nav.deviceMemory} GB`,
      nav.deviceMemory === undefined ? 'unsupported' : 'detected',
      'A coarse memory estimate is exposed only in some browsers. The value is intentionally approximate.',
      'No action needed; this hint is not available in every browser.', 'navigator.deviceMemory.',
      'When available, this is a rounded estimate, not exact installed memory.'),
    check('cores', 'Logical CPU cores', 'device',
      nav.hardwareConcurrency ? `${nav.hardwareConcurrency} reported` : 'Not exposed by this browser',
      nav.hardwareConcurrency ? 'detected' : 'unsupported',
      'A reported worker concurrency hint, not a processor serial number or exact hardware measurement.',
      'This can be reduced or generalized by some privacy-focused browsers.', 'navigator.hardwareConcurrency.',
      'Browsers may return a reduced count that differs from installed hardware.'),
    check('cookies', 'Cookie preference', 'storage',
      typeof nav.cookieEnabled === 'boolean'
        ? (nav.cookieEnabled ? 'Browser reports cookies enabled' : 'Browser reports cookies disabled')
        : 'Preference not exposed',
      typeof nav.cookieEnabled === 'boolean' ? 'detected' : 'unsupported',
      'Reports the browser cookie preference only. This scan does not create, read, or inspect third-party cookies.',
      'Block third-party cookies in browser settings if that matches your needs.', 'navigator.cookieEnabled.',
      'This preference does not reveal which individual cookies exist or whether a site can set them.'),
    check('local-storage', 'Local storage', 'storage',
      localStorageAvailable ? 'Available (temporary test removed)' : 'Unavailable or blocked',
      localStorageAvailable ? 'detected' : 'restricted',
      'A one-time test entry is written and immediately removed; no scan data is saved.',
      'Review site data controls or use private browsing when appropriate.', 'Temporary localStorage write/read/remove test.',
      'Storage may be partitioned, quota-limited, or blocked in private or embedded contexts.'),
    check('session-storage', 'Session storage', 'storage',
      sessionStorageAvailable ? 'Available (temporary test removed)' : 'Unavailable or blocked',
      sessionStorageAvailable ? 'detected' : 'restricted',
      'A one-time test entry is written and immediately removed; no scan data is saved.',
      'Review site data controls or use private browsing when appropriate.', 'Temporary sessionStorage write/read/remove test.',
      'Storage may be partitioned, quota-limited, or blocked in private or embedded contexts.'),
    check('indexeddb', 'IndexedDB', 'storage',
      typeof indexedDB === 'undefined' ? 'Not exposed' : 'API available',
      typeof indexedDB === 'undefined' ? 'unsupported' : 'detected',
      'The browser exposes a structured local database API. This scan does not create a database or read stored data.',
      'Review site data controls if you want to remove data saved by a website.', 'typeof indexedDB.',
      'API availability does not indicate whether a particular origin has stored data or can write to it.'),
    check('cache-storage', 'Cache Storage', 'storage',
      typeof caches === 'undefined' ? 'Not exposed' : 'API available',
      typeof caches === 'undefined' ? 'unsupported' : 'detected',
      'The Cache Storage API can store website resources. This scan does not enumerate or modify caches.',
      'Review site data controls if you want to remove cached site data.', 'typeof caches.',
      'API availability does not indicate whether a cache exists or what it contains.'),
    check('dnt', 'Do Not Track', 'preferences',
      nav.doNotTrack === '1' ? 'Enabled' : nav.doNotTrack === '0' ? 'Disabled' : 'Not set or not exposed',
      nav.doNotTrack === '1' || nav.doNotTrack === '0' ? 'detected' : 'unsupported',
      'A browser preference signal. Sites are not required to honor it.',
      'Do Not Track is not a substitute for tracker blocking.', 'navigator.doNotTrack.',
      'Some browsers no longer expose this preference; sites may ignore it.'),
    check('gpc', 'Global Privacy Control', 'preferences',
      typeof nav.globalPrivacyControl === 'boolean'
        ? (nav.globalPrivacyControl ? 'Enabled' : 'Disabled')
        : 'Not exposed by this browser',
      typeof nav.globalPrivacyControl === 'boolean' ? 'detected' : 'unsupported',
      'A privacy preference signal supported by some browsers and jurisdictions.',
      'Enable GPC in a browser that supports it if you want to send this preference signal.', 'navigator.globalPrivacyControl.',
      'Support varies; the signal does not guarantee a site will honor it.'),
    check('touch', 'Touchscreen', 'device',
      ('ontouchstart' in window || nav.maxTouchPoints > 0) ? 'Touch input detected' : 'No touch input reported',
      'detected',
      'Reports whether this browser exposes common touch-input capabilities.',
      'This is a coarse capability and may not precisely describe your device.', 'ontouchstart and navigator.maxTouchPoints.',
      'Touch support can be emulated or exposed on hybrid devices.'),
    check('reduced-motion', 'Reduced motion preference', 'preferences',
      reducedMotion === undefined ? 'Not exposed' : reducedMotion ? 'Reduce motion preferred' : 'No preference reported',
      reducedMotion === undefined ? 'unsupported' : 'detected',
      'Sites can read the operating-system or browser preference to reduce animation.',
      'Enable reduced motion in operating-system accessibility settings if helpful.', 'matchMedia("(prefers-reduced-motion: reduce)").matches.',
      'This reflects a preference, not a guarantee that sites will respect it.'),
    check('color-scheme', 'Preferred color scheme', 'preferences',
      darkMode === undefined ? 'Not exposed' : darkMode ? 'Dark' : 'Light',
      darkMode === undefined ? 'unsupported' : 'detected',
      'Sites can adapt page colors to the browser or operating-system appearance preference.',
      'Review appearance preferences in your browser or operating system.', 'matchMedia("(prefers-color-scheme: dark)").matches.',
      'This may reflect a browser override rather than an operating-system setting.'),
    check('secure-context', 'Secure context', 'preferences', secureContext ? 'Secure context' : 'Not a secure context',
      'detected', 'Some browser APIs are available only in secure contexts.',
      'Prefer HTTPS when browsing and publishing websites.', 'window.isSecureContext.',
      'Local development addresses may be treated as secure even without HTTPS.'),
    check('https', 'HTTPS connection', 'preferences',
      location.protocol === 'https:' ? 'Connected over HTTPS' : `Current protocol: ${location.protocol}`,
      location.protocol === 'https:' ? 'detected' : 'unavailable',
      'HTTPS protects data in transit between the browser and this website.',
      'Use HTTPS for websites that handle sensitive information.', 'location.protocol.',
      'This describes only the current page connection and does not assess the website certificate or other connections.'),
    check('referrer', 'Referrer information', 'preferences',
      document.referrer ? (() => {
        try { return new URL(document.referrer).origin } catch { return 'Referrer present but origin unavailable' }
      })() : 'No referrer exposed',
      'detected',
      'A page may receive the referring site origin. SuwenBox displays only the origin, not the path or query.',
      'Review referrer policies on sites you operate; browser defaults may limit shared detail.',
      'document.referrer reduced to its origin before display.',
      'Browsers and Referrer-Policy can omit or reduce this value.'),
  ]

  for (const name of ['geolocation', 'camera', 'microphone', 'notifications'] as const) {
    const api = nav.permissions
    if (!api?.query) {
      checks.push(check(`permission-${name}`, `${name[0].toUpperCase()}${name.slice(1)} permission`, 'permissions',
        'Status API not supported', 'unsupported',
        'Permission status is unavailable here. SuwenBox never requests this permission.',
        'Manage site permissions in your browser settings.', `navigator.permissions.query({ name: "${name}" }).`,
        'The Permissions API does not expose every permission consistently across browsers.'))
      continue
    }
    try {
      const permission = await api.query({ name } as PermissionDescriptor)
      checks.push(check(`permission-${name}`, `${name[0].toUpperCase()}${name.slice(1)} permission`, 'permissions',
        permission.state === 'prompt' ? 'Prompt (not requested)' : permission.state,
        'detected',
        'Read-only permission status query. This check does not ask for access.',
        'Grant only when a site feature genuinely needs it.', `navigator.permissions.query({ name: "${name}" }).`,
        'A status query cannot reveal how another site uses a permission.'))
    } catch {
      checks.push(check(`permission-${name}`, `${name[0].toUpperCase()}${name.slice(1)} permission`, 'permissions',
        'Status query blocked or unsupported', 'restricted',
        'This permission status cannot be queried here. SuwenBox never requests this permission.',
        'Manage site permissions in your browser settings.', `navigator.permissions.query({ name: "${name}" }) rejected.`,
        'A rejected query may mean either the permission is unsupported or restricted by this browser.'))
    }
  }

  return {
    scanId: crypto.randomUUID(),
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs: performance.now() - startedClock,
    checks,
  }
}
