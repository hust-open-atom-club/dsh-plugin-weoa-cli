# dsh-plugin-weoa-cli

把微信公众号后台的**只读访问**做成 DeepSeek Harness 插件。插件注册一个 **weoa** 工具和一个 **weoa-cli** 技能：查看登录状态、账号信息、已发表文章列表，以及从本地缓存导出 JSON/CSV/Markdown。

它**不登录、不登出、不同步、不发布**；需要扫码登录或同步缓存时，由用户在终端手动执行 weoa-cli。

## 安装

当前版本尚未发布到 npm。先在 DSH 的 **插件** 页面选择 **添加插件**，指向本仓库目录；安装后新开会话，工具名为 **weoa**，技能名为 **weoa-cli**。

发布到 npm 后也可以用：

    dsh plugin --profile desktop add @hust-open-atom-club/dsh-plugin-weoa-cli

## 注册内容

| 项 | 值 |
|---|---|
| 插件行 id | weoa-cli |
| 工具名 | weoa |
| 技能名 | weoa-cli |
| 资源目录 | assets/weoa-cli/ |

## 工具参数

**weoa** 只有一个 **op**：

| op | 对应命令 | 说明 |
|---|---|---|
| status | weoa-cli auth status | 检查保存的会话是否仍有效 |
| whoami | weoa-cli whoami | 账号名称、微信号、粉丝数、分类、管理员等 |
| list | weoa-cli publish list | 默认读本地 SQLite；remote: true 直接读后台 |
| export | weoa-cli publish export <format> | 本地缓存导出 json / csv / markdown |

可选参数：

| 参数 | 适用 | 说明 |
|---|---|---|
| limit | list / export | list 默认 20；export 省略或 0 表示全部 |
| all | list | 列出全部本地文章；不能与 limit 同时使用 |
| remote | list | 从后台读取；不能与 search 同时使用 |
| search | list / export | 按标题、摘要、URL 搜索本地缓存，最多 200 字符 |
| format | export | 必填：json / csv / markdown |

示例：

    weoa({ op: "status" })
    weoa({ op: "whoami" })
    weoa({ op: "list", limit: 10 })
    weoa({ op: "list", remote: true, limit: 10 })
    weoa({ op: "list", search: "内核", all: true })
    weoa({ op: "export", format: "json" })

## 前置条件

1. 安装 weoa-cli（v0.1 没有预编译包）：

       git clone https://github.com/hust-open-atom-club/wechat-office-account-cli
       cd wechat-office-account-cli
       go build -o weoa-cli .

   把二进制放进 PATH，或在插件配置里设置 command / extraPath。

2. 由用户在终端手动扫码登录：

       weoa-cli auth login
       # SSH/无浏览器环境：
       weoa-cli auth login --qr

   会话在 ~/.config/weoa-cli/session.json，本地文章索引在 ~/.config/weoa-cli/cache.db。

## 只读边界

工具只会构造这些参数：

- auth status
- whoami
- publish list（可带 --remote / --all / --limit / --search）
- publish export json|csv|markdown（可带 --limit / --search）

它不会执行 auth login、auth logout、publish sync，也没有发布入口。

注意：publish list（本地模式）和 publish export 会打开本地 SQLite，CLI 首次使用时可能创建/迁移 cache.db。这是本地缓存行为，不会修改公众号内容；需要完全避免本地写入时，用 list + remote: true。

## 配置

Loader 行（weoa-cli）的 config：

| 字段 | 默认值 | 说明 |
|---|---|---|
| command | weoa-cli | CLI 名称或绝对路径 |
| timeoutMs | 120000 | 单次命令超时，上限 300000 |
| maxOutputBytes | 262144 | 单次输出上限，超出截断 |
| maxRenderChars | 24000 | 工具文本渲染上限 |
| extraPath | [] | 追加到 PATH 的目录，用于找 weoa-cli |

## 本地缓存为空

list 默认读本地 SQLite。输出 Total: 0 articles 时：

- 让用户在终端执行 weoa-cli publish sync，然后重试；或
- 用 list + remote: true 直接读后台。

export 只读本地缓存，必须先同步。

## 隐私

whoami 和文章列表可能包含账号、粉丝数、未公开文章标题/链接等非公开信息。只读取用户要求的内容，不要把整段输出转发到外部服务。

## 开发

    index.js                 注册 weoa 工具和 weoa-cli 技能
    lib/args.js              参数校验、只读命令构造
    lib/run.js               spawn + 超时 + 输出截断
    lib/render.js            工具输出渲染与排障提示
    assets/weoa-cli/SKILL.md 技能正文
    locale/{en,zh}.json      插件页标题、描述、detail 路径
    docs/DETAIL.md           英文 detail 页
    docs/DETAIL.zh.md        中文 detail 页
    test/                    node:test 单测

    npm test

## 发布（npm trusted publishing / OIDC）

发布工作流在 .github/workflows/publish.yml：由 GitHub Release 触发，使用 OIDC（id-token: write）和 npm publish --provenance，不需要 NPM_TOKEN。

npm 只允许给**已经存在**的包配置 trusted publisher，所以第一个版本必须手动发布一次：

    npm login
    npm publish --access public

然后在 npm >= 11.5.1 下配置 trusted publisher：

    npm trust github @hust-open-atom-club/dsh-plugin-weoa-cli --repo hust-open-atom-club/dsh-plugin-weoa-cli --file publish.yml --allow-publish

之后发版时打 tag 并创建 Release，工作流会在版本未发布时执行 npm publish --provenance --access public。

## License

MIT。见 LICENSE。
