/** Supported read-only operations. */
export const OPS = Object.freeze(['status', 'whoami', 'list', 'export'])

/** Supported export formats. */
export const FORMATS = Object.freeze(['json', 'csv', 'markdown'])

/** Parameters accepted by each operation. */
const OP_PARAMETERS = Object.freeze({
  status: [],
  whoami: [],
  list: ['limit', 'all', 'remote', 'search'],
  export: ['limit', 'search', 'format'],
})

/**
 * Validate and normalize model-supplied arguments.
 *
 * @param {unknown} raw - tool arguments.
 * @returns {{op: string, limit?: number, all?: boolean, remote?: boolean, search?: string, format?: string}} normalized input.
 */
export function parseInput(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('weoa 参数必须是 JSON 对象。')
  }
  const input = /** @type {Record<string, unknown>} */ (raw)
  const op = input.op
  if (typeof op !== 'string' || !OPS.includes(op)) {
    throw new Error(`op 必须是 ${OPS.join(' / ')} 之一。`)
  }
  const allowed = new Set(['op', ...OP_PARAMETERS[op]])
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new Error(`op=${op} 不接受参数 "${key}"。`)
    }
  }

  const normalized = { op }

  if (op === 'list' || op === 'export') {
    if (input.limit !== undefined) {
      if (!Number.isInteger(input.limit) || input.limit < 0 || input.limit > 1000) {
        throw new Error('limit 必须是 0 到 1000 之间的整数（0 表示使用默认值/全部，取决于 op）。')
      }
      if (input.limit > 0) normalized.limit = input.limit
    }
    if (input.search !== undefined) {
      if (typeof input.search !== 'string') {
        throw new Error('search 必须是字符串。')
      }
      const search = input.search.trim()
      if (search.length > 200) {
        throw new Error('search 最多 200 个字符。')
      }
      if (/[\u0000-\u001f\u007f]/u.test(search)) {
        throw new Error('search 不能包含控制字符。')
      }
      if (search.startsWith('-')) {
        throw new Error('search 不能以 "-" 开头，避免被 CLI 当成参数。')
      }
      if (search.length > 0) normalized.search = search
    }
  }

  if (op === 'list') {
    if (input.all !== undefined) {
      if (typeof input.all !== 'boolean') throw new Error('all 必须是布尔值。')
      if (input.all) normalized.all = true
    }
    if (input.remote !== undefined) {
      if (typeof input.remote !== 'boolean') throw new Error('remote 必须是布尔值。')
      if (input.remote) normalized.remote = true
    }
    if (normalized.all && normalized.limit !== undefined) {
      throw new Error('list 不能同时使用 all 和 limit；all 会列出全部本地文章。')
    }
    if (normalized.remote && normalized.search !== undefined) {
      throw new Error('list 的 remote 模式不支持 search；--search 只查询本地缓存。')
    }
  }

  if (op === 'export') {
    if (typeof input.format !== 'string' || !FORMATS.includes(input.format)) {
      throw new Error(`export 需要 format: ${FORMATS.join(' / ')}。`)
    }
    normalized.format = input.format
  }

  return normalized
}

/**
 * Build the exact weoa-cli argument vector for a normalized input.
 * The vector never contains login, logout, sync, or publish commands.
 *
 * @param {ReturnType<typeof parseInput>} input - normalized input.
 * @returns {string[]} arguments after the executable name.
 */
export function buildInvocation(input) {
  switch (input.op) {
    case 'status':
      return ['auth', 'status']
    case 'whoami':
      return ['whoami']
    case 'list': {
      const args = ['publish', 'list']
      if (input.remote) args.push('--remote')
      if (input.all) args.push('--all')
      if (input.limit !== undefined) args.push('--limit', String(input.limit))
      if (input.search !== undefined) args.push('--search', input.search)
      return args
    }
    case 'export': {
      const args = ['publish', 'export', input.format]
      if (input.limit !== undefined) args.push('--limit', String(input.limit))
      if (input.search !== undefined) args.push('--search', input.search)
      return args
    }
    default:
      throw new Error(`unsupported op: ${String(input.op)}`)
  }
}

/**
 * Render a human-readable command line without shell interpretation.
 *
 * @param {string} executable - CLI path or name.
 * @param {string[]} args - argument vector.
 * @returns {string} display-only command line.
 */
export function commandLine(executable, args) {
  return [executable, ...args]
    .map((arg) => (/[\s"']/u.test(arg) ? JSON.stringify(arg) : arg))
    .join(' ')
}
