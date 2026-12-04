---
name: weoa-cli
description: Read-only access to a WeChat Official Account through weoa-cli: check login status, show the account profile, and list or export published articles. When the plugin config sets allowMutations, a separate weoa_admin tool can log in (browser/QR) and run publish sync on explicit request. Never publishes or changes account content.
---

# 公众号只读访问（weoa-cli）

本技能默认只做读取：登录状态、账号信息、已发表文章列表/导出。只有插件配置 `allowMutations: true` 时，才会出现单独的 `weoa_admin` 工具用于登录和同步；`weoa` 本身始终只读。

## 前置条件

1. 本机已安装 `weoa-cli`（v0.1 没有预编译包，按仓库 README 构建：`go build -o weoa-cli .`），并且 `weoa-cli` 在 `PATH` 中，或在插件配置里用 `command` / `extraPath` 指定。
2. 已经完成扫码登录，二选一：

   - 用户在终端手动执行：

     ```bash
     weoa-cli auth login
     # SSH/无浏览器环境可用：
     weoa-cli auth login --qr
     ```

   - 或在插件配置 `allowMutations: true` 时调用 `weoa_admin({ op: "login", confirm: true })`。

   会话保存在 `~/.config/weoa-cli/session.json`，本地文章索引在 `~/.config/weoa-cli/cache.db`。

## 工具

只注册一个只读工具 `weoa`：

| op | 对应命令 | 说明 |
|---|---|---|
| `status` | `weoa-cli auth status` | 检查保存的会话是否仍有效（会请求后台验证） |
| `whoami` | `weoa-cli whoami` | 账号名称、微信号、粉丝数、分类、管理员等 |
| `list` | `weoa-cli publish list` | 默认读本地 SQLite；`remote: true` 直接读公众号后台 |
| `export` | `weoa-cli publish export <format>` | 从本地 SQLite 导出 `json` / `csv` / `markdown` 到工具输出 |

参数：

- `limit`：list 默认 20；export 省略或 0 表示全部。
- `all`：list 列出全部本地文章，不能与 `limit` 同时使用。
- `remote`：list 从后台读取，不能与 `search` 同时使用。
- `search`：list/export 按标题、摘要或 URL 搜索**本地缓存**，最多 200 字符。
- `format`：export 必填，`json` / `csv` / `markdown`。

## 写入模式（可选）

只有插件配置 `allowMutations: true` 时才会注册 `weoa_admin`；默认没有这个工具。

| op | 对应命令 | 说明 |
|---|---|---|
| `login` | `weoa-cli auth login [--qr]` | 扫码登录；默认开浏览器，`qr: true` 用终端二维码；写 `session.json`，阻塞到扫码成功或 `loginTimeoutMs` |
| `sync` | `weoa-cli publish sync` | 同步已发表文章到本地 `cache.db`；首次全量可能几分钟 |

`weoa_admin({ op: "login", confirm: true })` 和 `weoa_admin({ op: "sync", confirm: true })` 都必须显式传 `confirm: true`，并且只在用户明确要求登录/同步时调用。

- `login` 会打开 DSH 所在机器的浏览器，或打印终端二维码；首次运行可能安装 Playwright Chromium，扫码窗口约 120 秒。
- `sync` 只写本地缓存，不改公众号内容；首次全量同步可能很久，超时由 `syncTimeoutMs` 控制。
- 插件不读取、不返回 `session.json`；扫码和 Cookie 都留在 CLI 侧。

## 用法示例

```text
weoa({ op: "status" })
weoa({ op: "whoami" })
weoa({ op: "list", limit: 10 })
weoa({ op: "list", remote: true, limit: 10 })
weoa({ op: "list", search: "内核", all: true })
weoa({ op: "export", format: "json" })
weoa({ op: "export", format: "markdown", search: "内核" })
```

## 只读边界

`weoa` 工具**不会**执行这些命令：

- `weoa-cli auth login` / `auth logout`：会写会话；
- `weoa-cli publish sync`：会写本地 `cache.db`；
- 任何发布/修改公众号内容的操作（当前 CLI 也还没有发布命令）。

需要登录或同步时：默认让用户去终端手动执行；如果 `weoa_admin` 已启用，且用户明确要求，按上面的写入模式调用。`export` 只把内容写到标准输出，不写文件。

注意：`publish list`（本地模式）和 `publish export` 会打开本地 SQLite，CLI 在首次使用时可能创建或迁移 `cache.db`；这是本地缓存行为，不会修改公众号内容。需要完全避免本地写入时，用 `list` + `remote: true`。

## 本地缓存为空

`list` 默认读本地 SQLite。如果输出 `Total: 0 articles`：

- 让用户在终端执行 `weoa-cli publish sync`，然后重试；或
- 如果 `weoa_admin` 已启用且用户明确要求，调用 `weoa_admin({ op: "sync", confirm: true })`；或
- 用 `list` + `remote: true` 直接读后台（不走本地缓存）。

`export` 只读本地缓存，必须先同步。

## 排障

- `Not logged in` / `Session expired`：让用户在终端重新 `weoa-cli auth login`；如果 `weoa_admin` 已启用且用户明确要求，也可以用 `weoa_admin({ op: "login", confirm: true })`。
- 看不到 `weoa_admin`：把插件配置 `allowMutations` 设为 `true` 后重新加载插件。
- `找不到 weoa-cli`：安装/构建 CLI，或在插件配置里设置 `command` / `extraPath`。
- `--search is only supported for local database queries`：`search` 只能配本地 list，不能配 `remote: true`。
- 输出很大：缩小 `limit`、加 `search`，或提高插件的 `maxOutputBytes`。

## 隐私

`whoami` 和文章列表可能包含账号、粉丝数、未公开文章标题/链接等非公开信息。只按用户要求读取必要字段，不要把整段输出转发到外部服务。
