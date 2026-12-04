import test from 'node:test'
import assert from 'node:assert/strict'
import { buildAdminInvocation, parseAdminInput } from '../lib/admin.js'

test('login builds browser and QR commands', () => {
  assert.deepEqual(
    buildAdminInvocation(parseAdminInput({ op: 'login', confirm: true })),
    ['auth', 'login'],
  )
  assert.deepEqual(
    buildAdminInvocation(parseAdminInput({ op: 'login', confirm: true, qr: true })),
    ['auth', 'login', '--qr'],
  )
})

test('sync builds the publish sync command', () => {
  assert.deepEqual(
    buildAdminInvocation(parseAdminInput({ op: 'sync', confirm: true })),
    ['publish', 'sync'],
  )
})

test('requires an explicit confirmation', () => {
  assert.throws(() => parseAdminInput({ op: 'login' }), /confirm: true/)
  assert.throws(() => parseAdminInput({ op: 'sync', confirm: false }), /confirm: true/)
})

test('rejects unknown ops, params, and qr on sync', () => {
  assert.throws(() => parseAdminInput({ op: 'publish', confirm: true }), /op 必须是/)
  assert.throws(() => parseAdminInput({ op: 'sync', confirm: true, qr: true }), /不接受参数 "qr"/)
  assert.throws(() => parseAdminInput({ op: 'login', confirm: true, extra: 1 }), /不接受参数 "extra"/)
  assert.throws(() => parseAdminInput({ op: 'login', confirm: true, qr: 'yes' }), /qr 必须是布尔值/)
})

test('admin commands are limited to login and sync', () => {
  for (const raw of [
    { op: 'login', confirm: true },
    { op: 'login', confirm: true, qr: true },
    { op: 'sync', confirm: true },
  ]) {
    const args = buildAdminInvocation(parseAdminInput(raw))
    assert.notDeepEqual(args, ['publish'])
    assert.notDeepEqual(args, ['auth', 'logout'])
    assert.notDeepEqual(args, ['publish', 'export', 'json'])
  }
})
