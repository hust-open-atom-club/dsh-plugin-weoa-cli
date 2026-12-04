---
name: weoa-cli
description: Read-only access to a WeChat Official Account through weoa-cli: check login status, show the account profile, and list or export published articles. Use when the user asks about the 公众号 account, fans/profile, published articles, article search/export, or whether the saved weoa-cli session is valid. Never logs in, logs out, syncs, or publishes.
---

# 公众号只读访问（weoa-cli）

本技能只做读取：登录状态、账号信息、已发表文章列表/导出。**不登录、不登出、不同步、不发布**，也不修改公众号内容。

## 前置条件

1. 本机已安装 `weoa-cli`（v0.1 没有预编译包，按仓库 README 构建：`go build -o weoa-cli .`），并且 `weoa-cli` 在 `PATH` 中，或在插件配置里用 `command` / `extraPath` 指定。
2. 已经由用户在终端手动完成扫码登录：

   ```bash
   weoa-cli auth login
   # SSH/无浏览器环境可用：
   weoa-cli auth login --qr
   ```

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

工具**不会**执行这些命令：

- `weoa-cli auth login` / `auth logout`：会写会话；
- `weoa-cli publish sync`：会写本地 `cache.db`；
- 任何发布/修改公众号内容的操作（当前 CLI 也还没有发布命令）。

需要登录或同步时，明确告诉用户去终端手动执行，不要尝试用工具绕过。`export` 只把内容写到标准输出，不写文件。

注意：`publish list`（本地模式）和 `publish export` 会打开本地 SQLite，CLI 在首次使用时可能创建或迁移 `cache.db`；这是本地缓存行为，不会修改公众号内容。需要完全避免本地写入时，用 `list` + `remote: true`。

## 本地缓存为空

`list` 默认读本地 SQLite。如果输出 `Total: 0 articles`：

- 让用户在终端执行 `weoa-cli publish sync`，然后重试；或
- 用 `list` + `remote: true` 直接读后台（不走本地缓存）。

`export` 只读本地缓存，必须先同步。

## 排障

- `Not logged in` / `Session expired`：让用户在终端重新 `weoa-cli auth login`；本插件只读，不能代登录。
- `找不到 weoa-cli`：安装/构建 CLI，或在插件配置里设置 `command` / `extraPath`。
- `--search is only supported for local database queries`：`search` 只能配本地 list，不能配 `remote: true`。
- 输出很大：缩小 `limit`、加 `search`，或提高插件的 `maxOutputBytes`。

## 隐私

`whoami` 和文章列表可能包含账号、粉丝数、未公开文章标题/链接等非公开信息。只按用户要求读取必要字段，不要把整段输出转发到外部服务。
