import test from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

/**
 * Load the plugin against a minimal fake DSH context.
 *
 * @param {unknown} config - Loader row config.
 * @returns {{tool: any, skill: any, warnings: string[]}} registered definitions.
 */
function load(config) {
  /** @type {any} */
  let tool
  /** @type {any} */
  let skill
  const warnings = []
  const ctx = {
    logger: { warn: (message) => warnings.push(message) },
    skills: { register: (definition) => { skill = definition } },
    tools: { register: (definition) => { tool = definition } },
    effect: (fn) => fn(),
  }
  apply(ctx, config)
  return { tool, skill, warnings }
}

test('registers the weoa tool and weoa-cli skill', () => {
  const { tool, skill, warnings } = load(undefined)
  assert.equal(warnings.length, 0)
  assert.equal(tool.name, 'weoa')
  assert.equal(tool.parameters.required[0], 'op')
  assert.equal(skill.name, 'weoa-cli')
  assert.ok(skill.description.includes('Read-only'))
  assert.equal(skill.resourceBase.kind, 'directory')
})

test('executes a read-only command against the configured binary', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'weoa-plugin-'))
  const bin = join(dir, 'fake-weoa')
  try {
    writeFileSync(bin, '#!/bin/sh\nprintf "%s" "$*"\n')
    chmodSync(bin, 0o755)
    const { tool } = load({ command: bin })
    const result = await tool.execute({ op: 'list', limit: 5 }, {})
    assert.equal(result.exitCode, 0)
    assert.equal(result.stdout, 'publish list --limit 5')
    assert.match(result.command, /fake-weoa publish list --limit 5/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('rejects mutating or malformed operations before spawning', async () => {
  const { tool } = load({ command: '/nonexistent/weoa-cli' })
  await assert.rejects(tool.execute({ op: 'sync' }, {}), /op 必须是/)
  await assert.rejects(tool.execute({ op: 'export' }, {}), /export 需要 format/)
  await assert.rejects(tool.execute({ op: 'list', remote: true, search: 'x' }, {}), /remote 模式不支持 search/)
})
