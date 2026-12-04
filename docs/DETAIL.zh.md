# 公众号访问（默认只读）

注册 `weoa` 工具和 `weoa-cli` 技能，通过 `weoa-cli` 以只读方式访问微信公众号后台。

## 操作

| op | 对应命令 | 说明 |
|---|---|---|
| `status` | `weoa-cli auth status` | 检查保存的会话是否仍有效 |
| `whoami` | `weoa-cli whoami` | 账号名称、微信号、粉丝数、分类、管理员 |
| `list` | `weoa-cli publish list` | 默认读本地 SQLite；`remote: true` 读后台 |
| `export` | `weoa-cli publish export <format>` | 从本地缓存导出 JSON / CSV / Markdown |

## 只读边界

`weoa` 工具只会构造上面四类命令。它不能执行 `auth login`、`auth logout`、`publish sync`，当前 CLI 也没有发布命令。

## 可选写入模式

插件配置 `allowMutations: true` 时，会额外注册 `weoa_admin`：

- `login` 执行 `weoa-cli auth login`（默认浏览器，`qr: true` 用终端二维码），写 `session.json`，阻塞到扫码成功或超时；首次运行可能安装 Playwright Chromium。
- `sync` 执行 `weoa-cli publish sync`，写本地 `cache.db`，首次全量可能几分钟。

两者都必须显式传 `confirm: true`，并且只在用户明确要求时使用。插件不读取、不返回 `session.json`。

本地 `publish list` / `publish export` 会打开 SQLite，首次使用时可能创建或迁移 `cache.db`。这是本地缓存行为，不会修改公众号内容；需要完全避免本地写入时，用 `list` + `remote: true`。

## 会话与缓存

- 会话：`~/.config/weoa-cli/session.json`
- 本地文章索引：`~/.config/weoa-cli/cache.db`

插件本身不读取、不保存这些文件，由 CLI 管理。

## 前置条件

- `weoa-cli` 在 `PATH` 中，或配置了 `command` / `extraPath`。
- 使用 `status`、`whoami`、`list --remote` 前，用户已手动 `weoa-cli auth login`（扫码），或开启写入模式后调用 `weoa_admin({ op: "login", confirm: true })`。
- 本地 `list` / `export` 返回数据前，用户已手动 `weoa-cli publish sync`，或开启写入模式后调用 `weoa_admin({ op: "sync", confirm: true })`。

## 限制

- `export` 只读本地缓存，不能自己同步。
- `search` 只查本地，不能与 `remote: true` 同时使用。
- 账号信息和文章列表可能包含非公开内容；只读取用户需要的内容。
