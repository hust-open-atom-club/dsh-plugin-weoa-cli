import test from 'node:test'
import assert from 'node:assert/strict'
import { renderResult } from '../lib/render.js'

const config = { maxRenderChars: 2000 }

function result(overrides) {
  return {
    command: 'weoa-cli publish list',
    exitCode: 0,
    stdout: '',
    stderr: '',
    truncated: false,
    timedOut: false,
    durationMs: 12,
    ...overrides,
  }
}

test('renders stdout and stderr', () => {
  const text = renderResult(config, result({ stdout: 'out', stderr: 'err' }))[0].text
  assert.match(text, /out/)
  assert.match(text, /err/)
})

test('hints at login when the session is missing', () => {
  const text = renderResult(config, result({ stdout: 'Not logged in.' }))[0].text
  assert.match(text, /weoa-cli auth login/)
})

test('hints at sync when the local cache is empty', () => {
  const text = renderResult(config, result({ stdout: 'Total: 0 articles' }))[0].text
  assert.match(text, /publish sync/)
  assert.match(text, /remote: true/)
})

test('mentions the admin tool when write mode is enabled', () => {
  const writeConfig = { maxRenderChars: 2000, allowMutations: true }
  const login = renderResult(writeConfig, result({ stdout: 'Not logged in.' }))[0].text
  assert.match(login, /weoa_admin/)
  assert.match(login, /confirm: true/)

  const empty = renderResult(writeConfig, result({ stdout: 'Total: 0 articles' }))[0].text
  assert.match(empty, /weoa_admin/)
})

test('reports timeouts, exit codes, and truncation', () => {
  const text = renderResult(config, result({
    exitCode: 1,
    stderr: 'boom',
    truncated: true,
    timedOut: true,
    durationMs: 500,
  }))[0].text
  assert.match(text, /超时/)
  assert.match(text, /输出已截断/)
  assert.match(text, /boom/)
  assert.doesNotMatch(text, /exit code: 1/)
})
