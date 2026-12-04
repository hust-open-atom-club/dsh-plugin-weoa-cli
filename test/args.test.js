import test from 'node:test'
import assert from 'node:assert/strict'
import { buildInvocation, commandLine, parseInput } from '../lib/args.js'

test('status and whoami map to fixed commands', () => {
  assert.deepEqual(buildInvocation(parseInput({ op: 'status' })), ['auth', 'status'])
  assert.deepEqual(buildInvocation(parseInput({ op: 'whoami' })), ['whoami'])
})

test('list builds read-only flags', () => {
  assert.deepEqual(buildInvocation(parseInput({ op: 'list' })), ['publish', 'list'])
  assert.deepEqual(
    buildInvocation(parseInput({ op: 'list', limit: 5, search: '内核' })),
    ['publish', 'list', '--limit', '5', '--search', '内核'],
  )
  assert.deepEqual(
    buildInvocation(parseInput({ op: 'list', remote: true, limit: 10 })),
    ['publish', 'list', '--remote', '--limit', '10'],
  )
  assert.deepEqual(
    buildInvocation(parseInput({ op: 'list', all: true })),
    ['publish', 'list', '--all'],
  )
})

test('export builds the requested format', () => {
  assert.deepEqual(buildInvocation(parseInput({ op: 'export', format: 'json' })), ['publish', 'export', 'json'])
  assert.deepEqual(
    buildInvocation(parseInput({ op: 'export', format: 'markdown', limit: 0, search: '内核' })),
    ['publish', 'export', 'markdown', '--search', '内核'],
  )
})

test('rejects unsafe or contradictory combinations', () => {
  assert.throws(() => parseInput({ op: 'sync' }), /op 必须是/)
  assert.throws(() => parseInput({ op: 'list', remote: true, search: 'x' }), /remote 模式不支持 search/)
  assert.throws(() => parseInput({ op: 'list', all: true, limit: 5 }), /不能同时使用 all 和 limit/)
  assert.throws(() => parseInput({ op: 'export' }), /export 需要 format/)
  assert.throws(() => parseInput({ op: 'status', limit: 5 }), /不接受参数 "limit"/)
  assert.throws(() => parseInput({ op: 'list', limit: 1001 }), /limit 必须是/)
  assert.throws(() => parseInput({ op: 'list', search: 'x'.repeat(201) }), /最多 200/)
  assert.throws(() => parseInput({ op: 'list', search: 'a\nb' }), /控制字符/)
  assert.throws(() => parseInput({ op: 'list', search: '--remote' }), /不能以 "-" 开头/)
  assert.throws(() => parseInput({ op: 'list', remote: 'yes' }), /布尔值/)
})

test('never exposes login, logout, sync, or publish commands', () => {
  const inputs = [
    { op: 'status' },
    { op: 'whoami' },
    { op: 'list' },
    { op: 'list', remote: true, limit: 1 },
    { op: 'list', all: true, search: 'x' },
    { op: 'export', format: 'json' },
  ]
  for (const raw of inputs) {
    const args = buildInvocation(parseInput(raw))
    assert.notDeepEqual(args.slice(0, 2), ['auth', 'login'])
    assert.notDeepEqual(args.slice(0, 2), ['auth', 'logout'])
    assert.notDeepEqual(args.slice(0, 2), ['publish', 'sync'])
    assert.notDeepEqual(args, ['publish'])
    assert.notDeepEqual(args, ['auth'])
  }
})

test('commandLine quotes only when needed', () => {
  assert.equal(commandLine('weoa-cli', ['publish', 'list', '--limit', '5']), 'weoa-cli publish list --limit 5')
  assert.equal(
    commandLine('weoa-cli', ['publish', 'list', '--search', 'two words']),
    'weoa-cli publish list --search "two words"',
  )
})
