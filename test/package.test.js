import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const pkg = JSON.parse(read('package.json'))
const skill = read('assets/weoa-cli/SKILL.md')
const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skill)

function field(name) {
  assert.ok(frontmatter, 'SKILL.md needs YAML frontmatter')
  const match = new RegExp('^' + name + ':\\s*(.+?)\\s*$', 'm').exec(frontmatter[1])
  assert.ok(match, 'frontmatter needs ' + name)
  return match[1].replace(/^['"]|['"]$/g, '')
}

test('package metadata', () => {
  assert.equal(pkg.name, '@hust-open-atom-club/dsh-plugin-weoa-cli')
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.publishConfig.access, 'public')
})

test('skill frontmatter matches the plugin', () => {
  assert.equal(field('name'), 'weoa-cli')
  assert.ok(field('description').length > 80)
  assert.ok(skill.includes('只读'))
  assert.ok(skill.includes('auth login'))
  assert.ok(skill.includes('publish sync'))
  assert.ok(skill.includes('remote: true'))
  assert.ok(skill.includes('weoa_admin'))
  assert.ok(skill.includes('allowMutations'))
})

test('bundle registers the package and row id', () => {
  const patch = read('cordis.patch.yml')
  assert.ok(patch.includes('id: weoa-cli'))
  assert.ok(patch.includes(pkg.name))
  assert.ok(patch.includes('command: weoa-cli'))
  assert.ok(patch.includes('allowMutations: false'))
})

test('published files exist', () => {
  for (const file of [
    'index.js',
    'lib/args.js',
    'lib/run.js',
    'lib/render.js',
    'cordis.patch.yml',
    'icon.svg',
    'docs/DETAIL.md',
    'docs/DETAIL.zh.md',
    'locale/en.json',
    'locale/zh.json',
    'LICENSE',
  ]) {
    assert.ok(existsSync(join(root, file)), file + ' must exist')
  }
  const zh = JSON.parse(read('locale/zh.json'))
  const en = JSON.parse(read('locale/en.json'))
  assert.equal(zh.meta.detail, 'docs/DETAIL.zh.md')
  assert.equal(en.meta.detail, 'docs/DETAIL.md')
})
