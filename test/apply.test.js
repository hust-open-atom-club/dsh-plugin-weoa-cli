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
 * @returns {{tools: any[], tool: any, admin: any, skill: any, warnings: string[]}} registered definitions.
 */
function load(config) {
  const tools = []
  /** @type {any} */
  let skill
  const warnings = []
  const ctx = {
    logger: { warn: (message) => warnings.push(message) },
    skills: { register: (definition) => { skill = definition } },
    tools: { register: (definition) => { tools.push(definition) } },
    effect: (fn) => fn(),
  }
  apply(ctx, config)
  return {
    tools,
    tool: tools.find((entry) => entry.name === 'weoa'),
    admin: tools.find((entry) => entry.name === 'weoa_admin'),
    skill,
    warnings,
  }
}

/**
 * Create a fake CLI that prints its arguments.
 *
 * @param {(bin: string) => Promise<void>} run - test body.
 * @returns {Promise<void>} test result.
 */
async function withFakeBin(run) {
  const dir = mkdtempSync(join(tmpdir(), 'weoa-plugin-'))
  const bin = join(dir, 'fake-weoa')
  try {
    writeFileSync(bin, '#!/bin/sh\nprintf "%s" "$*"\n')
    chmodSync(bin, 0o755)
    await run(bin)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('registers the weoa tool and weoa-cli skill by default', () => {
  const { tools, tool, admin, skill, warnings } = load(undefined)
  assert.equal(warnings.length, 0)
  assert.equal(tools.length, 1)
  assert.equal(tool.name, 'weoa')
  assert.equal(tool.parameters.required[0], 'op')
  assert.equal(admin, undefined)
  assert.equal(skill.name, 'weoa-cli')
  assert.ok(skill.description.includes('Read-only'))
  assert.equal(skill.resourceBase.kind, 'directory')
})

test('registers weoa_admin only when allowMutations is true', () => {
  const disabled = load({ allowMutations: false })
  assert.equal(disabled.tools.length, 1)
  assert.equal(disabled.admin, undefined)

  const enabled = load({ allowMutations: true })
  assert.equal(enabled.tools.length, 2)
  assert.equal(enabled.admin.name, 'weoa_admin')
  assert.deepEqual(enabled.admin.parameters.required, ['op', 'confirm'])
  assert.ok(enabled.admin.description.includes('allowMutations'))
})

test('executes read-only commands against the configured binary', async () => {
  await withFakeBin(async (bin) => {
    const { tool } = load({ command: bin })
    const result = await tool.execute({ op: 'list', limit: 5 }, {})
    assert.equal(result.exitCode, 0)
    assert.equal(result.stdout, 'publish list --limit 5')
    assert.match(result.command, /fake-weoa publish list --limit 5/)
  })
})

test('executes admin login and sync only with confirm', async () => {
  await withFakeBin(async (bin) => {
    const { admin } = load({ command: bin, allowMutations: true })

    const sync = await admin.execute({ op: 'sync', confirm: true }, {})
    assert.equal(sync.exitCode, 0)
    assert.equal(sync.stdout, 'publish sync')

    const login = await admin.execute({ op: 'login', confirm: true, qr: true }, {})
    assert.equal(login.exitCode, 0)
    assert.equal(login.stdout, 'auth login --qr')

    await assert.rejects(admin.execute({ op: 'sync' }, {}), /confirm: true/)
  })
})

test('keeps login and sync out of the read-only tool', async () => {
  const { tool } = load({ command: '/nonexistent/weoa-cli' })
  await assert.rejects(tool.execute({ op: 'sync' }, {}), /op 必须是/)
  await assert.rejects(tool.execute({ op: 'login' }, {}), /op 必须是/)
  await assert.rejects(tool.execute({ op: 'export' }, {}), /export 需要 format/)
  await assert.rejects(tool.execute({ op: 'list', remote: true, search: 'x' }, {}), /remote 模式不支持 search/)
})
