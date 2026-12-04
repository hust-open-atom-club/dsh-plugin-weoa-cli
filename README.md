# dsh-plugin-weoa-cli

把微信公众号后台的访问做成 DeepSeek Harness 插件。默认只读：**weoa** 工具负责登录状态、账号信息、已发表文章列表和本地导出；只有显式开启 **allowMutations** 后，才会额外注册 **weoa_admin**，用于扫码登录和 publish sync。

默认不登录、不同步、不发布；开启写入模式后，**weoa** 仍然只读，登录/同步只走 **weoa_admin**。

## 安装

当前版本尚未发布到 npm。先在 DSH 的 **插件** 页面选择 **添加插件**，指向本仓库目录；安装后新开会话，工具名为 **weoa**，技能名为 **weoa-cli**。

发布到 npm 后也可以用：

    dsh plugin --profile desktop add @hust-open-atom-club/dsh-plugin-weoa-cli

## 注册内容

| 项 | 默认 | allowMutations: true |
|---|---|---|
| 插件行 id | weoa-cli | weoa-cli |
| 工具 | weoa | weoa + weoa_admin |
| 技能 | weoa-cli | weoa-cli |
| 资源目录 | assets/weoa-cli/ | assets/weoa-cli/ |

## 只读工具 weoa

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

## 写入工具 weoa_admin（可选）

只有 Loader 行配置 **allowMutations: true** 时才会注册；默认不注册，模型看不到这个工具。

| op | 对应命令 | 说明 |
|---|---|---|
| login | weoa-cli auth login [--qr] | 扫码登录并保存会话；默认打开浏览器，qr: true 用终端二维码 |
| sync | weoa-cli publish sync | 同步已发表文章到本地 cache.db；首次全量可能几分钟 |

调用时必须显式传 **confirm: true**：

    weoa_admin({ op: "login", confirm: true })
    weoa_admin({ op: "login", confirm: true, qr: true })
    weoa_admin({ op: "sync", confirm: true })

行为说明：

- login 会阻塞到扫码成功或超时；weoa-cli 内部登录超时约 120 秒，插件侧 loginTimeoutMs 默认 240 秒。如果 DSH 侧的工具调用超时更短，先在终端执行 weoa-cli auth login。
- login 默认打开 DSH 所在机器的浏览器；**qr: true** 走 headless 并在工具输出里打印终端二维码。首次运行可能自动安装 Playwright Chromium。
- login 写 ~/.config/weoa-cli/session.json；插件不读取、不返回该文件。
- sync 只写本地 cache.db，不修改公众号内容；首次全量同步可能很久，插件侧 syncTimeoutMs 默认 600 秒。超过 DSH 工具超时或需要断点重试时，改用终端 weoa-cli publish sync。
- confirm 只是提醒模型“用户明确要求了”；真正的开关是 allowMutations。

开启方式（Loader 行 weoa-cli 的 config）：

    allowMutations: true

## 前置条件

1. 安装 weoa-cli（v0.1 没有预编译包）：

       git clone https://github.com/hust-open-atom-club/wechat-office-account-cli
       cd wechat-office-account-cli
       go build -o weoa-cli .

   把二进制放进 PATH，或在插件配置里设置 command / extraPath。

2. 完成扫码登录，二选一：

   - 用户在终端手动执行：

         weoa-cli auth login
         # SSH/无浏览器环境：
         weoa-cli auth login --qr

   - 或开启 allowMutations 后调用：

         weoa_admin({ op: "login", confirm: true })

   会话在 ~/.config/weoa-cli/session.json，本地文章索引在 ~/.config/weoa-cli/cache.db。

## 边界

**weoa** 工具只会构造这些参数：

- auth status
- whoami
- publish list（可带 --remote / --all / --limit / --search）
- publish export json|csv|markdown（可带 --limit / --search）

它不会执行 auth login、auth logout、publish sync，也没有发布入口。

**weoa_admin** 只会构造：

- auth login [--qr]
- publish sync

它不能发布文章，也不会读取 session.json。登录和同步必须由用户明确要求；默认关闭。

注意：publish list（本地模式）、publish export 和 publish sync 会打开本地 SQLite，CLI 首次使用时可能创建/迁移 cache.db。这是本地缓存行为，不会修改公众号内容；需要完全避免本地写入时，用 list + remote: true。

## 配置

Loader 行（weoa-cli）的 config：

| 字段 | 默认值 | 说明 |
|---|---|---|
| command | weoa-cli | CLI 名称或绝对路径 |
| timeoutMs | 120000 | 只读命令超时，上限 300000 |
| maxOutputBytes | 262144 | 单次输出上限，超出截断 |
| maxRenderChars | 24000 | 工具文本渲染上限 |
| extraPath | [] | 追加到 PATH 的目录，用于找 weoa-cli |
| allowMutations | false | 是否注册 weoa_admin（登录/同步） |
| syncTimeoutMs | 600000 | publish sync 超时，上限 1800000 |
| loginTimeoutMs | 240000 | auth login 超时，上限 600000 |

## 本地缓存为空

list 默认读本地 SQLite。输出 Total: 0 articles 时：

- 让用户在终端执行 weoa-cli publish sync，然后重试；或
- 如果 weoa_admin 已启用且用户明确要求，调用 weoa_admin({ op: "sync", confirm: true })；或
- 用 list + remote: true 直接读后台。

export 只读本地缓存，必须先同步。

## 隐私

whoami 和文章列表可能包含账号、粉丝数、未公开文章标题/链接等非公开信息。只读取用户要求的内容，不要把整段输出转发到外部服务。登录会话（Cookie + Token）始终留在 CLI 管理的 session.json 中，插件不读取、不回显。

## 开发

    index.js                 注册 weoa、可选的 weoa_admin 和 weoa-cli 技能
    lib/args.js              只读参数校验与命令构造
    lib/admin.js             登录/同步参数校验与命令构造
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
