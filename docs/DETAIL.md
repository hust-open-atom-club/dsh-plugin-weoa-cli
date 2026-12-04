# WeChat Official Account (read-only)

Registers the `weoa` tool and the `weoa-cli` skill for read-only access to a WeChat Official Account through `weoa-cli`.

## Operations

| op | CLI command | Notes |
|---|---|---|
| `status` | `weoa-cli auth status` | checks whether the saved session still works |
| `whoami` | `weoa-cli whoami` | account name, WeChat ID, fans, categories, admin |
| `list` | `weoa-cli publish list` | local SQLite by default; `remote: true` reads the backend |
| `export` | `weoa-cli publish export <format>` | JSON / CSV / Markdown from the local cache |

## Read-only boundary

The tool constructs only the four command families above. It cannot run `auth login`, `auth logout`, or `publish sync`, and the current CLI has no publish command. Login and cache sync must be done by the user in a terminal.

The local `publish list` and `publish export` commands open SQLite and may create or migrate `cache.db` on first use. That is local cache behavior, not a change to the official account. Use `list` with `remote: true` when no local write should happen.

## Session and cache

- Session: `~/.config/weoa-cli/session.json`
- Local article index: `~/.config/weoa-cli/cache.db`

The plugin never reads or stores these files itself; the CLI owns them.

## Requirements

- `weoa-cli` on `PATH`, or `command` / `extraPath` configured.
- A manual `weoa-cli auth login` (QR scan) before `status`, `whoami`, or `list --remote`.
- A manual `weoa-cli publish sync` before local `list` / `export` returns data.

## Limits

- `export` only reads the local cache; it cannot sync on its own.
- `search` is local-only and cannot be combined with `remote: true`.
- Account profiles and article lists may contain non-public information; only request what the user needs.
