/**
 * Render a weoa-cli result as tool output text.
 *
 * @param {{maxRenderChars: number, allowMutations?: boolean}} config - effective plugin config.
 * @param {{command: string, exitCode: number, stdout: string, stderr: string, truncated: boolean, timedOut: boolean, durationMs: number}} result - CLI result.
 * @returns {Array<{type: string, text: string}>} content blocks.
 */
export function renderResult(config, result) {
  const sections = []
  if (result.timedOut) {
    sections.push('[weoa-cli 超时，' + result.durationMs + 'ms 后终止]')
  }

  const body = [result.stdout, result.stderr]
    .map((part) => part.trimEnd())
    .filter((part) => part.length > 0)
    .join('\n')
  if (body.length > 0) {
    sections.push(body)
  } else if (!result.timedOut) {
    sections.push('`' + result.command + '` 没有输出。')
  }

  if (result.truncated) {
    sections.push('[输出已截断；提高插件的 maxOutputBytes，或缩小 limit/search 范围]')
  }
  if (result.exitCode !== 0 && !result.timedOut) {
    sections.push('[exit code: ' + result.exitCode + ']')
  }

  const combined = result.stdout + '\n' + result.stderr
  if (/not logged in|session expired|未登录|登录已失效/iu.test(combined)) {
    if (config.allowMutations === true) {
      sections.push('提示：请先在终端运行 `weoa-cli auth login`；或在用户明确要求后用 `weoa_admin({ op: "login", confirm: true })`。')
    } else {
      sections.push('提示：请先在终端运行 `weoa-cli auth login` 完成扫码登录；本插件当前只读，不会代你登录。')
    }
  }
  if (/Total: 0 articles/iu.test(result.stdout)) {
    if (config.allowMutations === true) {
      sections.push('提示：本地缓存为空。先在终端运行 `weoa-cli publish sync`，或在用户明确要求后用 `weoa_admin({ op: "sync", confirm: true })`，或用 `remote: true` 直接读取公众号后台。')
    } else {
      sections.push('提示：本地缓存为空。先在终端运行 `weoa-cli publish sync`，或用 `remote: true` 直接读取公众号后台。')
    }
  }

  let text = sections.join('\n\n')
  if (text.length > config.maxRenderChars) {
    text = text.slice(0, config.maxRenderChars) + '\n\n[输出已按 maxRenderChars 截断]'
  }
  return [{ type: 'text', text }]
}

