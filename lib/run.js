import { spawn } from 'node:child_process'

const PATH_SEPARATOR = process.platform === 'win32' ? ';' : ':'

/**
 * Build the child environment, optionally prepending extra executable directories.
 *
 * @param {string[]} extraPath - directories to prepend to PATH.
 * @returns {NodeJS.ProcessEnv} environment for the CLI.
 */
export function buildChildEnv(extraPath = []) {
  const env = { ...process.env }
  if (extraPath.length > 0) {
    env.PATH = [...extraPath, env.PATH ?? ''].filter(Boolean).join(PATH_SEPARATOR)
  }
  return env
}

/**
 * Run weoa-cli with an argument vector and bounded output.
 *
 * @param {object} options - execution options.
 * @param {string} options.executable - CLI name or absolute path.
 * @param {string[]} options.args - argument vector, never shell-joined.
 * @param {number} options.timeoutMs - wall-clock timeout.
 * @param {number} options.maxOutputBytes - per-stream output cap.
 * @param {NodeJS.ProcessEnv} [options.env] - child environment.
 * @param {AbortSignal} [options.signal] - cancellation signal.
 * @returns {Promise<{exitCode: number, stdout: string, stderr: string, truncated: boolean, timedOut: boolean, durationMs: number}>}
 */
export function runCli({ executable, args, timeoutMs, maxOutputBytes, env = process.env, signal }) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    let child
    try {
      child = spawn(executable, args, { env, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      reject(startError(executable, error))
      return
    }

    /** @type {Buffer[]} */
    const stdoutChunks = []
    /** @type {Buffer[]} */
    const stderrChunks = []
    let stdoutBytes = 0
    let stderrBytes = 0
    let truncated = false
    let timedOut = false
    let aborted = false
    let settled = false
    /** @type {NodeJS.Timeout | undefined} */
    let timer
    /** @type {(() => void) | undefined} */
    let onAbort

    /** @param {Buffer} chunk @param {'out'|'err'} stream */
    const collect = (chunk, stream) => {
      const used = stream === 'out' ? stdoutBytes : stderrBytes
      const remaining = maxOutputBytes - used
      if (remaining <= 0) {
        truncated = true
        return
      }
      const slice = chunk.subarray(0, remaining)
      if (slice.length < chunk.length) truncated = true
      if (stream === 'out') {
        stdoutChunks.push(slice)
        stdoutBytes += slice.length
      } else {
        stderrChunks.push(slice)
        stderrBytes += slice.length
      }
    }

    const cleanup = () => {
      if (timer !== undefined) clearTimeout(timer)
      if (signal !== undefined && onAbort !== undefined) {
        signal.removeEventListener('abort', onAbort)
      }
    }

    const kill = () => {
      try {
        child.kill('SIGTERM')
      } catch {
        // The child may already be gone.
      }
      const hardKill = setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // The child may already be gone.
        }
      }, 2_000)
      hardKill.unref?.()
    }

    timer = setTimeout(() => {
      timedOut = true
      kill()
    }, timeoutMs)
    timer.unref?.()

    onAbort = () => {
      aborted = true
      kill()
    }
    if (signal !== undefined) {
      if (signal.aborted) onAbort()
      else signal.addEventListener('abort', onAbort, { once: true })
    }

    child.stdout?.on('data', (chunk) => collect(chunk, 'out'))
    child.stderr?.on('data', (chunk) => collect(chunk, 'err'))

    child.on('error', (error) => {
      if (settled) return
      settled = true
      cleanup()
      reject(startError(executable, error))
    })

    child.on('close', (code, signalName) => {
      if (settled) return
      settled = true
      cleanup()
      if (aborted) {
        reject(new Error('weoa 命令已取消。'))
        return
      }
      resolve({
        exitCode: code ?? -1,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        truncated,
        timedOut,
        durationMs: Date.now() - started,
      })
    })
  })
}

/**
 * Turn a spawn failure into an actionable message.
 *
 * @param {string} executable - CLI name or path.
 * @param {unknown} error - spawn error.
 * @returns {Error} user-facing error.
 */
function startError(executable, error) {
  const code = error !== null && typeof error === 'object' ? /** @type {{code?: unknown}} */ (error).code : undefined
  if (code === 'ENOENT') {
    return new Error(
      `找不到 weoa-cli 可执行文件 "${executable}"。请先安装或构建 weoa-cli，或在插件配置里设置 command / extraPath。`,
    )
  }
  const detail = error instanceof Error ? error.message : String(error)
  return new Error(`无法启动 ${executable}: ${detail}`)
}
