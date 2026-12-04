import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildInvocation, commandLine, parseInput } from './lib/args.js'
import { renderResult } from './lib/render.js'
import { buildChildEnv, runCli } from './lib/run.js'

/** Loader row id; a profile patch targets this id to change the plugin. */
export const name = 'weoa-cli'

/** Tools and skills must exist before this plugin registers them. */
export const inject = ['tools', 'skills']

const SKILL_NAME = 'weoa-cli'
const SKILL_DIR = new URL('./assets/weoa-cli/', import.meta.url)
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/

/** Deployment defaults; every field is overridable from the Loader row's config. */
const DEFAULTS = Object.freeze({
  command: 'weoa-cli',
  timeoutMs: 120_000,
  maxOutputBytes: 262_144,
  maxRenderChars: 24_000,
  extraPath: Object.freeze([]),
})

const MAX_TIMEOUT_MS = 300_000
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024
const MAX_RENDER_CHARS = 100_000

const TOOL_DESCRIPTION = [
  'Read-only WeChat Official Account access through weoa-cli.',
  'op=status checks the saved session; op=whoami shows the account profile;',
  'op=list lists published articles (local cache by default; remote: true reads the backend);',
  'op=export returns json/csv/markdown from the local cache.',
  'The tool never logs in, logs out, syncs, or publishes. Run those commands manually in a terminal.',
].join(' ')

const PARAMETERS = {
  type: 'object',
  properties: {
    op: {
      type: 'string',
      enum: ['status', 'whoami', 'list', 'export'],
      description: '操作：status 查登录状态，whoami 查账号信息，list 列已发表文章，export 导出本地文章。',
    },
    limit: {
      type: 'integer',
      minimum: 0,
      maximum: 1000,
      description: 'list 的条数（默认 20）；export 的条数（0 或省略表示全部）。',
    },
    all: {
      type: 'boolean',
      description: 'list 专用：列出全部本地文章；不能与 limit 同时使用。',
    },
    remote: {
      type: 'boolean',
      description: 'list 专用：直接从公众号后台读取，而不是本地 SQLite；不能与 search 同时使用。',
    },
    search: {
      type: 'string',
      description: 'list/export 专用：按标题、摘要或 URL 搜索本地缓存，最多 200 个字符。',
    },
    format: {
      type: 'string',
      enum: ['json', 'csv', 'markdown'],
      description: 'export 专用：导出格式。',
    },
  },
  required: ['op'],
  additionalProperties: false,
}

const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    command: { type: 'string' },
    exitCode: { type: 'integer' },
    stdout: { type: 'string' },
    stderr: { type: 'string' },
    truncated: { type: 'boolean' },
    timedOut: { type: 'boolean' },
    durationMs: { type: 'integer' },
  },
  required: ['command', 'exitCode', 'stdout', 'stderr', 'truncated', 'timedOut', 'durationMs'],
  additionalProperties: false,
}

/**
 * Read the bundled skill and split its YAML frontmatter from the body.
 *
 * @returns {{ description: string, content: string }} skill summary and body.
 */
function readSkill() {
  const markdown = readFileSync(new URL('SKILL.md', SKILL_DIR), 'utf8')
  const match = FRONTMATTER.exec(markdown)
  const line = match === null ? null : /^description:\s*(.+?)\s*$/m.exec(match[1])
  const description = line === null ? undefined : line[1].replace(/^['"]|['"]$/g, '')
  return {
    description: description ?? 'Read-only WeChat Official Account access through weoa-cli.',
    content: (match === null ? markdown : markdown.slice(match[0].length)).trimStart(),
  }
}

/**
 * Merge a Loader row's config over the defaults.
 *
 * @param {unknown} raw - row config.
 * @param {(message: string) => void} warn - diagnostic sink.
 * @returns {typeof DEFAULTS} effective config.
 */
function configWithDefaults(raw, warn) {
  const config = {
    ...DEFAULTS,
    extraPath: [...DEFAULTS.extraPath],
  }
  if (raw === undefined) return Object.freeze(config)
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TypeError('weoa-cli config must be a mapping')
  }
  for (const [key, value] of Object.entries(raw)) {
    if (!(key in DEFAULTS)) {
      warn('ignoring unknown config key "' + key + '"; known keys are ' + Object.keys(DEFAULTS).join(', '))
      continue
    }
    if (key === 'command') {
      if (typeof value !== 'string' || value.trim().length === 0) {
        throw new TypeError('weoa-cli config "command" must be a non-empty string')
      }
      config.command = value
    } else if (key === 'timeoutMs') {
      if (!Number.isInteger(value) || value < 1000 || value > MAX_TIMEOUT_MS) {
        throw new TypeError('weoa-cli config "timeoutMs" must be an integer between 1000 and ' + MAX_TIMEOUT_MS)
      }
      config.timeoutMs = value
    } else if (key === 'maxOutputBytes') {
      if (!Number.isInteger(value) || value < 4096 || value > MAX_OUTPUT_BYTES) {
        throw new TypeError('weoa-cli config "maxOutputBytes" must be an integer between 4096 and ' + MAX_OUTPUT_BYTES)
      }
      config.maxOutputBytes = value
    } else if (key === 'maxRenderChars') {
      if (!Number.isInteger(value) || value < 2000 || value > MAX_RENDER_CHARS) {
        throw new TypeError('weoa-cli config "maxRenderChars" must be an integer between 2000 and ' + MAX_RENDER_CHARS)
      }
      config.maxRenderChars = value
    } else if (key === 'extraPath') {
      if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string' || entry.length === 0)) {
        throw new TypeError('weoa-cli config "extraPath" must be an array of non-empty strings')
      }
      config.extraPath = [...value]
    }
  }
  return Object.freeze(config)
}

/**
 * Register the read-only tool and the skill.
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {unknown} rawConfig - Loader row config.
 * @returns {void}
 */
export function apply(ctx, rawConfig) {
  const warn = (message) => {
    ctx.logger?.warn?.('[weoa-cli] ' + message)
  }
  const config = configWithDefaults(rawConfig, warn)

  const register = () => {
    ctx.tools.register({
      name: 'weoa',
      description: TOOL_DESCRIPTION,
      parameters: PARAMETERS,
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => renderResult(config, value),
      },
      async execute(rawArgs, exec) {
        const input = parseInput(rawArgs)
        const args = buildInvocation(input)
        const result = await runCli({
          executable: config.command,
          args,
          timeoutMs: config.timeoutMs,
          maxOutputBytes: config.maxOutputBytes,
          env: buildChildEnv(config.extraPath),
          ...(exec.signal === undefined ? {} : { signal: exec.signal }),
        })
        return {
          command: commandLine(config.command, args),
          ...result,
        }
      },
    })

    try {
      const { description, content } = readSkill()
      ctx.skills.register({
        name: SKILL_NAME,
        description,
        source: 'bundled',
        content,
        resourceBase: { kind: 'directory', path: fileURLToPath(SKILL_DIR) },
      })
    } catch (error) {
      warn('the weoa-cli skill could not be loaded: ' + (error instanceof Error ? error.message : String(error)))
    }
  }

  if (typeof ctx.effect === 'function') {
    ctx.effect(register)
  } else {
    register()
  }
}
