export interface UrlParameter {
  name: string
  value: string
}

export function inspectUrlParameters(input: string): { url?: string; parameters: UrlParameter[]; error?: string } {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return { parameters: [], error: 'Enter a complete URL, including https:// or http://.' }
  }
  if (!['http:', 'https:'].includes(url.protocol)) return { parameters: [], error: 'Only HTTP and HTTPS URLs are supported.' }
  if (url.username || url.password) return { parameters: [], error: 'Remove embedded username or password details first.' }
  return { url: `${url.origin}${url.pathname}`, parameters: [...url.searchParams].map(([name, value]) => ({ name, value })) }
}

const passwordCharsets: Record<string, string> = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}:,.?',
}

function secureIndex(max: number): number {
  if (!Number.isSafeInteger(max) || max < 1 || max > 256) throw new RangeError('Random selection range must be between 1 and 256.')
  const limit = Math.floor(256 / max) * max
  const byte = new Uint8Array(1)
  do {
    crypto.getRandomValues(byte)
  } while (byte[0] >= limit)
  return byte[0] % max
}

function secureShuffle<T>(items: T[]): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = secureIndex(index + 1)
    ;[items[index], items[swapIndex]] = [items[swapIndex], items[index]]
  }
  return items
}

export function generateSecurePassword(length: number, enabled: Array<keyof typeof passwordCharsets>): string {
  const categories = [...new Set(enabled)]
  if (!Number.isInteger(length) || length < 12 || length > 128) throw new RangeError('Choose a password length between 12 and 128.')
  if (!categories.length) throw new TypeError('Choose at least one character group.')
  const alphabet = categories.map((category) => passwordCharsets[category]).join('')
  const result = categories.map((category) => passwordCharsets[category][secureIndex(passwordCharsets[category].length)])
  while (result.length < length) result.push(alphabet[secureIndex(alphabet.length)])
  return secureShuffle(result).join('')
}

const passphraseWords = [
  'amber', 'anchor', 'apricot', 'atlas', 'bamboo', 'beacon', 'birch', 'blossom',
  'brisk', 'canyon', 'cedar', 'cinder', 'cobalt', 'comet', 'coral', 'cricket',
  'delta', 'drift', 'dune', 'ember', 'falcon', 'fern', 'field', 'fjord',
  'flint', 'forest', 'frost', 'galaxy', 'garden', 'glacier', 'harbor', 'hazel',
  'indigo', 'island', 'ivory', 'juniper', 'kestrel', 'lagoon', 'lantern', 'laurel',
  'lemon', 'lotus', 'maple', 'marble', 'meadow', 'mercury', 'meteor', 'moss',
  'nectar', 'nova', 'oasis', 'ocean', 'olive', 'onyx', 'orchid', 'otter',
  'pebble', 'pepper', 'pioneer', 'planet', 'plum', 'prairie', 'quartz', 'rabbit',
  'raven', 'reef', 'river', 'robin', 'saffron', 'sailor', 'shadow', 'silver',
  'spruce', 'starling', 'summit', 'thistle', 'timber', 'tulip', 'valley', 'velvet',
  'violet', 'willow', 'winter', 'wren', 'yarrow', 'zephyr',
]

export function generateSecurePassphrase(wordCount: number): string {
  if (!Number.isInteger(wordCount) || wordCount < 4 || wordCount > 12) throw new RangeError('Choose between 4 and 12 words.')
  return Array.from({ length: wordCount }, () => passphraseWords[secureIndex(passphraseWords.length)]).join('-')
}

export function redactPersonalText(input: string): { redacted: string; replacements: number } {
  const patterns = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    /\b(?:\+?\d[\d ().-]{7,}\d)\b/g,
  ]
  let redacted = input
  let replacements = 0
  for (const pattern of patterns) {
    redacted = redacted.replace(pattern, () => {
      replacements += 1
      return '[REDACTED]'
    })
  }
  return { redacted, replacements }
}

export function createDataRemovalRequest(service: string, requestedData: string): string {
  const cleanService = service.trim()
  const cleanData = requestedData.trim()
  if (!cleanService || cleanService.length > 120) throw new TypeError('Enter a service name (up to 120 characters).')
  if (!cleanData || cleanData.length > 500) throw new TypeError('Describe the data request (up to 500 characters).')
  return [
    `Subject: Privacy request for my ${cleanService} account`,
    '',
    `Please provide information about and, where applicable, delete the following personal data associated with my account: ${cleanData}.`,
    '',
    'Please let me know if you need additional information to verify this request, what data cannot be deleted, and the expected response timeframe.',
    '',
    'I will submit this request using the service’s official privacy contact or account settings. This draft was generated locally and has not been sent.',
  ].join('\n')
}
