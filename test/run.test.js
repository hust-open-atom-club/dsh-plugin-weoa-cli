import test from 'node:test'
import assert from 'node:assert/strict'
import { buildChildEnv, runCli } from '../lib/run.js'

test('collects stdout and exit code', async () => {
  const result = await runCli({
    executable: process.execPath,
    args: ['-e', 'process.stdout.write("hello")'],
    timeoutMs: 5000,
    maxOutputBytes: 1024,
  })
  assert.equal(result.stdout, 'hello')
  assert.equal(result.stderr, '')
  assert.equal(result.exitCode, 0)
  assert.equal(result.timedOut, false)
  assert.equal(result.truncated, false)
})

test('reports a non-zero exit code', async () => {
  const result = await runCli({
    executable: process.execPath,
    args: ['-e', 'process.exitCode = 3'],
    timeoutMs: 5000,
    maxOutputBytes: 1024,
  })
  assert.equal(result.exitCode, 3)
})

test('truncates output at maxOutputBytes', async () => {
  const result = await runCli({
    executable: process.execPath,
    args: ['-e', 'process.stdout.write("x".repeat(100))'],
    timeoutMs: 5000,
    maxOutputBytes: 10,
  })
  assert.equal(result.stdout.length, 10)
  assert.equal(result.truncated, true)
})

test('times out and terminates the child', async () => {
  const result = await runCli({
    executable: process.execPath,
    args: ['-e', 'setTimeout(() => {}, 5000)'],
    timeoutMs: 100,
    maxOutputBytes: 1024,
  })
  assert.equal(result.timedOut, true)
})

test('reports a missing executable', async () => {
  await assert.rejects(
    runCli({
      executable: 'weoa-cli-does-not-exist-for-test',
      args: ['auth', 'status'],
      timeoutMs: 5000,
      maxOutputBytes: 1024,
    }),
    /找不到 weoa-cli/,
  )
})

test('buildChildEnv prepends extraPath', () => {
  const env = buildChildEnv(['/tmp/weoa-bin'])
  assert.ok(env.PATH?.startsWith('/tmp/weoa-bin' + (process.platform === 'win32' ? ';' : ':')))
})
