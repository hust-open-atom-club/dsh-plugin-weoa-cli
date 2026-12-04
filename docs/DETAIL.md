# WeChat Official Account (read-only by default)

Registers the `weoa` tool and the `weoa-cli` skill for read-only access to a WeChat Official Account through `weoa-cli`.

## Operations

| op | CLI command | Notes |
|---|---|---|
| `status` | `weoa-cli auth status` | checks whether the saved session still works |
| `whoami` | `weoa-cli whoami` | account name, WeChat ID, fans, categories, admin |
| `list` | `weoa-cli publish list` | local SQLite by default; `remote: true` reads the backend |
| `export` | `weoa-cli publish export <format>` | JSON / CSV / Markdown from the local cache |

## Read-only boundary

The `weoa` tool constructs only the four command families above. It cannot run `auth login`, `auth logout`, or `publish sync`, and the current CLI has no publish command.

## Optional write mode

When the plugin config sets `allowMutations: true`, a separate `weoa_admin` tool is registered:

- `login` runs `weoa-cli auth login` (browser by default, `qr: true` for the terminal QR), writes `session.json`, and blocks until the scan succeeds or the login timeout expires. The first run may install Playwright Chromium.
- `sync` runs `weoa-cli publish sync`, writes the local `cache.db`, and may take minutes on the first full sync.

Both require `confirm: true` and must only be used when the user explicitly asks. The plugin never reads or returns `session.json`.

The local `publish list` and `publish export` commands open SQLite and may create or migrate `cache.db` on first use. That is local cache behavior, not a change to the official account. Use `list` with `remote: true` when no local write should happen.

## Session and cache

- Session: `~/.config/weoa-cli/session.json`
- Local article index: `~/.config/weoa-cli/cache.db`

The plugin never reads or stores these files itself; the CLI owns them.

## Requirements

- `weoa-cli` on `PATH`, or `command` / `extraPath` configured.
- A manual `weoa-cli auth login` (QR scan), or `weoa_admin({ op: "login", confirm: true })` when write mode is enabled, before `status`, `whoami`, or `list --remote`.
- A manual `weoa-cli publish sync`, or `weoa_admin({ op: "sync", confirm: true })` when write mode is enabled, before local `list` / `export` returns data.

## Limits

- `export` only reads the local cache; it cannot sync on its own.
- `search` is local-only and cannot be combined with `remote: true`.
- Account profiles and article lists may contain non-public information; only request what the user needs.
