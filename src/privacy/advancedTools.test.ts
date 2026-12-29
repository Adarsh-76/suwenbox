import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createDataRemovalRequest,
  generateSecurePassword,
  generateSecurePassphrase,
  inspectUrlParameters,
  redactPersonalText,
} from './advancedTools.ts'

test('URL parameter inspector rejects unsafe URLs and reveals values only to the local caller', () => {
  assert.equal(inspectUrlParameters('javascript:alert(1)').error, 'Only HTTP and HTTPS URLs are supported.')
  assert.equal(inspectUrlParameters('https://user:secret@example.com').error, 'Remove embedded username or password details first.')
  assert.deepEqual(inspectUrlParameters('https://example.com/p?utm_source=mail&keep=local').parameters, [
    { name: 'utm_source', value: 'mail' },
    { name: 'keep', value: 'local' },
  ])
})

test('secure credential generators enforce safe bounds and selected character groups', () => {
  assert.throws(() => generateSecurePassword(8, ['lowercase']), /between 12 and 128/)
  assert.throws(() => generateSecurePassword(16, []), /at least one/)
  const password = generateSecurePassword(32, ['lowercase', 'uppercase', 'digits', 'symbols'])
  assert.equal(password.length, 32)
  assert.match(password, /[a-z]/)
  assert.match(password, /[A-Z]/)
  assert.match(password, /\d/)
  assert.match(password, /[^a-zA-Z\d]/)
  assert.throws(() => generateSecurePassphrase(3), /between 4 and 12/)
  assert.equal(generateSecurePassphrase(8).split('-').length, 8)
})

test('local redaction and data removal request generator replace personal data and never send requests', () => {
  const result = redactPersonalText('Contact me at private@example.com from 192.168.1.1 or +1 (555) 123-4567.')
  assert.equal(result.replacements, 3)
  assert.ok(!result.redacted.includes('private@example.com'))
  assert.ok(!result.redacted.includes('192.168.1.1'))
  const draft = createDataRemovalRequest('Example service', 'old profile information')
  assert.match(draft, /has not been sent/)
  assert.match(draft, /old profile information/)
  assert.throws(() => createDataRemovalRequest('', 'data'), /service name/)
})
