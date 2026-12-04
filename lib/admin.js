/** Opt-in write operations, only exposed when config.allowMutations is true. */
export const ADMIN_OPS = Object.freeze(['login', 'sync'])

/**
 * Validate and normalize model-supplied admin arguments.
 *
 * @param {unknown} raw - tool arguments.
 * @returns {{op: string, confirm: true, qr?: boolean}} normalized input.
 */
export function parseAdminInput(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('weoa_admin 参数必须是 JSON 对象。')
  }
  const input = /** @type {Record<string, unknown>} */ (raw)
  const op = input.op
  if (typeof op !== 'string' || !ADMIN_OPS.includes(op)) {
    throw new Error(`op 必须是 ${ADMIN_OPS.join(' / ')} 之一。`)
  }
  const allowed = new Set(['op', 'confirm', ...(op === 'login' ? ['qr'] : [])])
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new Error(`op=${op} 不接受参数 "${key}"。`)
    }
  }
  if (input.confirm !== true) {
    throw new Error('weoa_admin 需要 confirm: true，并且只在用户明确要求登录或同步时调用。')
  }

  const normalized = { op, confirm: true }
  if (op === 'login' && input.qr !== undefined) {
    if (typeof input.qr !== 'boolean') throw new Error('qr 必须是布尔值。')
    if (input.qr) normalized.qr = true
  }
  return normalized
}

/**
 * Build the exact weoa-cli argument vector for an admin operation.
 *
 * @param {ReturnType<typeof parseAdminInput>} input - normalized input.
 * @returns {string[]} arguments after the executable name.
 */
export function buildAdminInvocation(input) {
  if (input.op === 'login') {
    return ['auth', 'login', ...(input.qr ? ['--qr'] : [])]
  }
  if (input.op === 'sync') {
    return ['publish', 'sync']
  }
  throw new Error(`unsupported admin op: ${String(input.op)}`)
}
