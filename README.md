# 实时计分板（ScreenScoreBoard）

面向学校活动、课堂竞赛与社团评选的实时计分板：**显示端 + 管理端 + 队员端** 三套界面，多项目、WebSocket 实时同步、完整账号与角色体系，支持 17 种存储后端和 Electron 桌面端。

后端为 Node 原生 http + WebSocket；前端为 React 19 + Vite + TypeScript（源码在 `web/`，构建产物在 `public/v2/`）。显示端 11 套风格，管理端 8 套主题（默认 macOS 浅色）。管理端窗口管理器独立为 [`@peijundev/libwebdialogshell-react`](https://www.npmjs.com/package/@peijundev/libwebdialogshell-react)。

> **版本 1.7.0 — 管理端窗口管理器独立成库（2026-12-06）**
>
> - 管理端窗口管理器改用 [`@peijundev/libwebdialogshell-react`](https://www.npmjs.com/package/@peijundev/libwebdialogshell-react) `0.1.0`，删除项目内自研窗口 store、DialogShell 窗口逻辑与 Dock 组件
> - 保留 `adminWindow*` 全部设置键、默认值、校验范围、schema 文案与旧窗口位置存储键（`<storageKey>-rect`），升级后窗口位置不丢
> - 窗口外观跟随 8 套管理端主题，映射到库的 `macos` / `breeze` / `adwaita` / `material` 预设
> - 新增四角 1/4 分屏吸附、标题栏与 Dock 右键菜单、Genie / Magic Lamp / scale 最小化动画、Dock 主题样式
> - macOS / Breeze / Adwaita 预设下仍显示全屏按钮，`adminWindowFullscreen` 语义不变
> - 延续 1.6.8：队员端、抢答模式、团队 PK、轮播多屏、整库账号导出
>
> 历史变更见 [CHANGELOG.md](CHANGELOG.md)。

## 为什么做这个项目？

学校活动要做一个大屏投票计分板，折腾两天做完后索性开源：功能已经不少，正好还能用 CI，万一有人真的用得上呢。

## 快速开始

要求 **Node.js 24+**（`.nvmrc` 固定为 24，`package.json` 声明 `engines.node: ">=24"`）。

```bash
npm install
ADMIN_PASSWORD='至少 8 位的密码' npm start
```

`npm start` 会通过 `prestart` 自动构建前端，然后启动服务：

- 显示端（大屏，公开只读）：<http://localhost:3000/display>
- 管理端（控制台，需要登录）：<http://localhost:3000/admin>
- `/display-v2`、`/admin-v2` 为等价别名

首次启动也可以用 `ADMIN_PASSWORD_FILE` 从文件读取初始密码；没有设置时，只允许在本机打开管理端完成初始化。远程部署请阅读 [docs/authentication.md](docs/authentication.md)。

其他常用命令：

```bash
npm run build:web     # 只构建前端到 public/v2/
npm run start:build   # 构建后启动
npm run dev:web       # Vite 开发服务器（5173），配合已启动的后端使用
```

局域网内其他设备用本机 IP 访问同一地址即可；端口用 `PORT=8080 npm start` 修改。

## 角色与账号

| 角色 | 等级 | 能做什么 |
|---|---|---|
| `viewer` | 10 | 只读：查看管理端与预览，不能记分 |
| `member` | 15 | 队员：只显示「操作 / 更多」，操作页是管理员配置的大按钮；账号必须绑定一个项目与该项目中的一名人员 |
| `operator` | 20 | 现场记分、撤销、手动突显；不能增删人员/团队、不能改设置或主题 |
| `admin` | 30 | 全部功能：项目、人员、团队、设置、主题、存储、账号与安全 |

- 会话使用 HttpOnly Cookie + CSRF 双提交；自动化客户端可使用 API 令牌（`Authorization: Bearer ssb_...`）。
- 管理员可在「账号与安全 → 访问控制」关闭登录系统（开放模式），仅建议在可信局域网 / VPN 使用。
- 管理员可在「显示端预览 → 队员」一键暂停本项目所有队员按钮，或批量停用 / 启用全部 `member` 账号（全局操作，停用会立即吊销会话与令牌）。
- 应用内明确**不做 WS/HTTP 限流**；现有的请求体上限、连接数上限与发送背压属于容量保护，不是频率限制。

## 多项目与零项目欢迎页

每个项目拥有独立的人员、团队、分数和全部外观设置。管理端顶栏的「项目」菜单可新建 / 重命名 / 删除项目；切换后预览与显示端链接自动带上 `?project=<id>`。

- 管理端：`/admin?project=<id>`
- 显示端：`/display?project=<id>`

访问地址不带 `project` 时自动使用最早创建的项目。**没有任何项目时**，管理端显示 VSCode 风格欢迎页：新建项目、导入项目、整库导入、打开显示端、最近项目，以及管理端主题和账号入口；不会强制创建一个空项目。显示端在无项目时显示「尚未创建项目」等待画面。

## 功能

### 记分与人员 / 团队

- 人员、团队的新增 / 删除 / 改名；点击姓名即可改名。
- 批量添加人员（换行 / 逗号 / 顿号 / 分号 / 制表符分隔，自动去重）与批量添加团队。
- 人员 / 团队搜索、↑↓ 手动调序（首次调序自动切到「自定义顺序」）。
- 头像与卡面上传；未上传头像时自动生成彩色首字头像。人员与团队均可设置最多 60 字简介。
- 每个团队可设一名队长，仅本团队成员可被选中；人员换队或删除时自动清空。
- 人员记分：输入任意分值后点「+分 / −分」，或使用快捷分。默认快捷预设为 `+1 / +3 / +5 / −1`，可在「功能开关 → 记分效率」自定义。
- **分值支持两位小数**（例如 `0.5`、`-1.25`），单次操作范围 ±10000，个人总分范围 ±100000。
- 团队整体记分：快捷分或任意分值。团队卡片模式下给每位成员各加减一次，队长卡片模式下只给队长加减。
- 撤销上一步记分、一键重置本局分数（均可关闭）。
- 纯突显（不加分）：人员行 / 团队行的「突显」按钮，或 REST / MCP 调用；不改变分数、不写撤销栈。
- 所有面向用户的能力都有独立开关，集中放在「功能开关」中。

### 团队卡片模式

「显示设置 → 动效 → 团队卡片模式」统一控制团队相关的突显与加分：

- **团队卡片**（默认）：突显团队时只显示团队名称 + 头像，不展开成员；团队加分作用于全队每位成员。
- **队长卡片**：显示队长姓名 + 头像与团队名称；没有队长时回退团队卡片；团队加分只作用于队长。

该设置同时作用于手动 / API 突显、抢答赢家突显与团队整体加分；团队 PK 视图只展示两队总分，不改变记分归属。

### 队员用户组与人员功能菜单

管理员在顶栏（手机端在「更多」）打开「人员菜单」，为每个绑定人员的队员账号单独配置界面：

- 每个队员可单独启用/停用菜单，设置按钮列数（1–4）与间距（0–48 px）。
- 每个按钮可配置文字、动作（加分/加票或突显）、固定目标人员/团队、分值或突显时长、高度、字号、圆角、底色、文字色与背景图。
- 按钮可勾选「参与抢答」与「仅抢答时启用」：
  - 参与抢答的按钮在抢答开放期间按下算抢答，第一个按下的获胜；
  - 「仅抢答时启用」的按钮只在抢答开放期间可用，其余时间禁用并变暗。
- 列数为 1 且只有一个按钮时，可选择「铺满屏幕 → 自适应」，按可用区域伸缩，适配平板横竖屏。
- 右侧「队员端预览」复用真实队员界面组件，可在「操作 / 更多」之间切换；加分预览不会写入分数。
- 没有进行中的抢答时，队员操作页显示「上一轮：赢家 / 无人抢答」，受抢答历史开关控制。
- 服务端只接受按钮 ID，动作、目标与数值完全取自该账号的菜单配置，并校验账号绑定的项目与请求项目一致。

### 抢答模式

在「人员功能菜单」对话框顶部配置项目级规则，开始 / 结束按钮位于管理端「显示端预览」：

- 启用抢答；计时器模式：
  - `prepare`：先准备倒计时，结束后开放抢答；
  - `window`：倒计时期间即可抢答。
- 可调倒计时时长、赢家突显目标（本人 / 所属团队）、抢到后加分、可抢按钮范围（全部启用按钮 / 仅参与抢答按钮）、抢到后是否执行按钮原动作、输家提示、抢到即关闭计时器。
- 服务端串行处理抢答，只有第一个有效按下者获胜，其余返回「已被抢答」；赢家在大屏以锁定突显停留，直到管理员结束本轮。
- 「倒计时结束后显示『开始抢答』」可单独关闭；准备倒计时结束后计时器保留并显示提示，直到有人抢到。
- 团队突显目标遵循「团队卡片模式」：团队卡片显示团队，队长卡片显示队长。
- 抢答音效：总开关、开始音、抢到音、音量（0–1）。
- 轮次历史：保留最近 1–20 轮，记录赢家或「无人抢答」；服务重启后清空（与抢答运行态一致）。
- 预览面板提供「下一轮」按钮，无需先结束后再开始；快捷键 `空格` 开始/结束、`N` 下一轮，可关闭，输入框聚焦时自动忽略。

### 显示端

- **11 套显示风格**：古风雅集（默认）、大屏讲演、PPT 演示、希沃白板、KDE 桌面、水墨、真·古风、现代极简、赛博霓虹、海报展板、自由配置。
- 每个风格都可覆盖标题对齐、标题装饰与「风格自由配置」；标题可拖动到任意位置。
- 个人卡片：头像、姓名、大号分数（正绿负红）、分数比例条；团队卡片：团队头像、团队名、总分、成员列表。
- 排序、名次与并列模式（竞赛式 1,1,3 / 密集式 1,1,2 / 顺序 1,2,3）、比例条、名次显示均可配置。
- 头像位置（左 / 右 / 上 / 下）与大小（自适应或 24–160 px）；团队内成员小卡可自动换行、横排或竖排，并可单独拖动缩放。
- 自由布局：在预览中直接拖动卡片、拖右下角改宽高，显示对齐辅助线并吸附，可一键重置。
- 逻辑分辨率：HD / 4K / 8K / 自定义（320–15360 × 240–8640），以 1920×1080 为排版基准，按「放大强度」（0–100%，默认 50%）铺开后再缩放到实际窗口；选择「自适应」则跟随窗口。
- 时钟（四角位置、12/24 小时、秒、日期）与倒计时（角落 / 居中 / 全屏，开始 / 暂停 / 继续 / 重置，刷新后恢复）。
- 大字排行榜：人员 / 团队 / 自动，条数与缩放可调；`?view=leaderboard` 可强制显示。
- 欢迎幕布：文字、字体、字号、底色与背景图可配，适合活动开场或轮播间隙。
- **团队 PK**：两队左右对战大卡，可配置队伍、成员明细、头像、分差 / 领先方、领先高亮、整体缩放、分数动画与时长、中间 VS 文字；支持 `?view=pk`。
- **轮播多屏**：勾选并排序计分板 / 排行榜 / 欢迎幕布 / 团队 PK，间隔 3–300 秒；对应功能未开启的视图自动跳过，至少两个有效视图才轮播；带 `?view=` 时强制单视图。
- 记分特效：弹跳 / 发光 / 飘浮数字 / 抖动 / 彩带 / 居中放大突显 / 关闭；时长与颜色可调，可仅加分时触发。
- 居中突显：范围（仅团队 / 人物 + 团队 / 仅人物）、宽高、压暗、飞入飞回、聚光灯与并列模式；尺寸可选「自定义」或「原卡片按比例放大」。
- 记分音效：内置 Web Audio 合成音，也可上传 wav / ogg / mp3 / m4a（5 MB 内），音量可调；浏览器要求先点一下页面解锁音频。
- **强制播放特效**（默认开启）：忽略系统「减少动态效果」，保证 Windows 白板 / 一体机在关闭系统动画时仍播放突显、彩带与滚动数字；需要跟随系统无障碍设置时可在「显示设置 → 动效」关闭。显示端同时禁用双指 pinch 缩放，避免触摸屏破坏固定逻辑分辨率。
- 断线自动重连；常驻显示端每 30 秒检查前端构建版本，升级或重新构建后自动刷新。

### 管理端外观

- **8 套管理端主题**：KDE Breeze、GNOME Adwaita、macOS、Android Material 3 各深 / 浅两套；默认 macOS 浅色，管理员与队员都可自行切换。
- 苹果风格开关、涟漪动画（时长 120–1200 ms、强度 5%–45%）、触控目标尺寸均可调。

顶栏按用途分组，避免按钮平铺：

- **项目**：新建 / 重命名 / 删除当前项目。
- **外观设置**：管理端主题与开关外观；「显示外观」放显示设置、主题编辑器、主题工作室；「资源与音效」放资源库与记分音效快捷设置。
- **课堂**：人员菜单（队员按钮与抢答规则）、功能开关。
- **系统**：存储后端、数据与维护、切换模式 / 返回欢迎页。
- **账号**：当前角色、账号与安全、退出登录。
- 另有「撤销记分」「打开显示端」以及连接状态、端口与版本。

「功能开关」只放开关与快捷分预设，按「记分 / 显示 / 数据」分页：记分页放人员编辑、记分操作与快捷分预设；显示页放时钟、倒计时、排行榜、并列名次、跑马灯、欢迎幕布、轮播与团队 PK 的启用开关；数据页放导出导入、CSV、备份清理的启用开关。具体参数统一在「显示设置」中调整。

「显示设置」按「布局 / 内容 / 卡片 / 文字 / 动效」分标签：布局放标题、显示风格、排序与团队 PK；内容放时钟、倒计时、排行榜、跑马灯、背景音乐、欢迎幕布、轮播与团队 PK 的详细参数；卡片放背景、卡片样式、布局头像、尺寸标签、队长与简介；文字放字体与标题；动效放记分特效、团队卡片模式、突显播放 / 外观 / 时长与主题脚本。所有滑条旁都有数字输入框，可直接输入精确值。

- **窗口管理器**：桌面端对话框可拖动、八方向缩放、多开，并支持标题栏最小化 / 最大化 / **全屏**（Esc 退出）；最小化的窗口收进 Dock，Dock 可还原、切换前台、一键「显示桌面」。Dock 可按住拖动手柄拖到**左 / 右 / 底部**，松手吸附最近边缘并写回项目设置；最大化窗口会为 Dock 所在边预留空间。拖动标题栏接近屏幕边缘会显示分屏预览，松手吸附为左半屏 / 右半屏 / 上半屏 / 下半屏，拖到四角吸附为 1/4 屏；从贴边状态再次拖动会还原到吸附前尺寸。标题栏与 Dock 项支持右键菜单（最小化 / 最大化 / 关闭），最小化动画随主题预设切换。窗口位置各自记忆，「显示设置 → 管理端」可关闭窗口管理器回退原样式，或分别关闭 Dock / 吸附 / 全屏按钮、选择 Dock 位置、调节吸附距离（12–160 px）与动画时长（0–600 ms）。手机端保持全屏对话框布局。窗口管理器由本项目拆出的 [`@peijundev/libwebdialogshell-react`](https://www.npmjs.com/package/@peijundev/libwebdialogshell-react) 提供，未引入 WinBox 或其他第三方窗口库。
- 主题编辑器与主题工作室支持实时预览、导入 / 导出 `.theme.json`、矢量编辑、控件与沙箱绘制脚本；规范见 [docs/theme-spec.md](docs/theme-spec.md) 与 [docs/theme-v2.md](docs/theme-v2.md)。

### 手机管理端

管理端在 ≤860px 自动切换为底部标签布局（预览 / 人员 / 团队 / 外观 / 更多），保留全部功能：对话框全屏、适配安全区、触控目标 40–64 px 可调、预览平移模式、矢量约束开关不依赖键鼠。详见 [docs/mobile-admin.md](docs/mobile-admin.md)。

### 数据工具

「系统 → 数据与维护」集中数据操作（三个入口分别受 `featureExportImport` / `featureCsvExport` / `featureDataMaintenance` 控制）：

- **导出项目**：包含项目数据与头像 / 音效的 JSON。
- **导入项目**：生成新项目；严格校验设置、布局、团队引用与资产魔数，失败不改变现有数据。
- **导出分数 CSV**：UTF-8 BOM + CRLF，Excel 直接打开不乱码。
- **立即备份**：默认写入 `data/backups/state-时间.json`。
- **扫描 / 清理孤儿文件**：只删除超过宽限期且未被任何项目引用的头像 / 音效。

> 功能开关只控制管理端入口，REST / MCP 接口仍保留给 API 与 SDK 调用方。

### 整库导出 / 导入

「存储后端」支持整库导出与导入：可选择项目、主题库、主题草稿范围，导出为 JSON / SQLite / TXT / 当前后端原生文件；导入自动识别格式并替换所选范围，同时清理相关运行态。整库导入也出现在零项目欢迎页。

默认导出不含鉴权数据、上传资源与运行态。勾选「包含账号与密码哈希」后可把账号导出到 **JSON**（`includeAuth=1`）：文件包含用户名、角色、队员绑定与 scrypt 密码哈希，但不含会话与 API 令牌。**该文件等同于凭据，持有者可以离线尝试破解密码**，界面会显示红色警告，请只保存到受控位置。导入含账号的文件时必须再次勾选「同时导入账号」，会替换全部账号、吊销所有会话与令牌并要求重新登录；服务端要求至少一个启用中的管理员。

## REST API、MCP 与 SDK

- **REST API v1**：`/api/v1` 覆盖项目、人员、团队、分数、手动突显、设置、运行态、主题库与主题子资源、主题草稿、导入导出、上传、备份和低层 `op`。所有写操作都走同一 `applyOp` 入口并通过 WebSocket 同步。机器可读契约：`GET /api/v1/openapi.json`（OpenAPI 3.1）。
- **MCP**：`POST /mcp`（HTTP）与 `bin/screenscoreboard-mcp.js`（stdio）两种形态，共用同一套工具定义。
- **官方 SDK**：`@peijundev/screenscoreboard-sdk` 同时封装 REST 与 MCP，零运行时依赖，自带 TypeScript 类型。

```bash
# REST 冒烟
curl http://localhost:3000/api/v1/health

# stdio MCP（需先启动服务并创建管理员 API 令牌）
SCOREBOARD_URL=http://127.0.0.1:3000 SCOREBOARD_TOKEN=ssb_xxx node bin/screenscoreboard-mcp.js
```

```ts
import { ScreenScoreBoardClient } from '@peijundev/screenscoreboard-sdk';

const client = new ScreenScoreBoardClient({
  baseUrl: 'https://score.example.com',
  token: process.env.SCOREBOARD_TOKEN,
});

const projects = await client.projects.list();
const person = await client.people.add(projects[0].id, { name: '张三' });
await client.people.addScore(projects[0].id, person.id, 0.5);
await client.spotlight.person(projects[0].id, person.id); // 纯突显，不加分
```

文档：[API v1](docs/api-v1.md) · [MCP](docs/mcp.md) · [SDK](packages/sdk/README.md) · [安全说明](docs/security-notes.md)。

## 存储后端

支持 17 种后端，可在管理端「存储后端」中选择、填写参数、测试连接、迁移数据、整库导出 / 导入并保存；也可以用环境变量 `STORAGE` 配置。默认 `sqlite`。

| STORAGE | 说明 | 相关环境变量 |
|---|---|---|
| `json` | 状态写入 `data/state.json`，原子写入 | `STATE_FILE`、`STATE_FILE_PRETTY` |
| `txt` | 状态以缩进 JSON 写入 `data/state.txt`，便于人工查看 | `STATE_TXT_FILE` |
| `sqlite`（默认） | 表 `scoreboard_state`（WAL、revision CAS）；优先使用内置 `node:sqlite` | `SQLITE_FILE`、`SQLITE_BUSY_TIMEOUT_MS` |
| `postgres` | 表 `scoreboard_state`，启动自动建表；支持 advisory lock | `DATABASE_URL` 或 `PG*`；`PG_CONNECT_TIMEOUT_MS` |
| `mysql` | 表 `scoreboard_state`，启动自动建表；支持 `GET_LOCK` | `MYSQL_URL` 或 `MYSQL_*` |
| `mongodb` | 集合 `scoreboard_state`，单文档快照（上限 16 MB） | `MONGODB_URL` / `MONGO_URL`、`MONGODB_DB` |
| `sqlserver` | 表 `dbo.scoreboard_state`，纯 JS `mssql` 驱动 | `MSSQL_URL` 或 `MSSQL_*` |
| `oracle` | 表 `scoreboard_state`，Thin 模式（无需 Instant Client） | `ORACLE_URL` 或 `ORACLE_*` |
| `redis` | Hash 快照 + Lua CAS；支持分布式锁 | `REDIS_URL` 或 `REDIS_*` |
| `libsql` | SQLite 兼容表；支持 Turso Cloud、自托管与本地 `file:` | `LIBSQL_URL`、`LIBSQL_AUTH_TOKEN` |
| `couchdb` | 单文档 `_id=state`，`_rev` + revision CAS | `COUCHDB_*` |
| `d1` | Cloudflare D1 边缘 SQL（REST API） | `CLOUDFLARE_ACCOUNT_ID`、`D1_DATABASE_ID`、`CLOUDFLARE_API_TOKEN` |
| `dynamodb` | 单表单项，条件写 CAS（需预先建表，分区键 `id`） | `AWS_REGION`、`DYNAMODB_TABLE`、`AWS_*` |
| `firestore` | 单文档，事务内 CAS | `GOOGLE_CLOUD_PROJECT`、`FIRESTORE_*`、`GOOGLE_APPLICATION_CREDENTIALS` |
| `s3` | S3 / MinIO 单对象快照，ETag 条件写；适合低频写入与备份 | `S3_*`、`AWS_*` |
| `etcd` | etcd v3 KV，key version 做 CAS | `ETCD_*` |
| `lmdb` | 嵌入式 KV，单机本地目录，写事务内 CAS | `LMDB_DIR`、`LMDB_MAP_SIZE_MB` |

```bash
STORAGE=txt npm start
STORAGE=sqlite SQLITE_FILE=./data/scoreboard.db npm start
STORAGE=postgres DATABASE_URL=postgres://user:pass@localhost:5432/scoreboard npm start
STORAGE=redis REDIS_URL=redis://localhost:6379/0 npm start
```

### 管理端可视化配置（推荐）

1. 选择后端并填写连接参数；
2. 「测试连接」确认可达与目标是否已有数据；
3. 选择「迁移现有数据」或「新后端从空库开始」；
4. 保存后**重启服务**生效。

存储配置独立保存在 `DATA_DIR/storage.json`（权限 `0600`），优先级高于存储相关环境变量；数据库密码不会回传前端，也不会进入项目状态、广播、导出或备份。配置文件损坏时服务拒绝启动（fail-closed），修复或移走该文件即可回退到环境变量 / 默认 SQLite（已有旧 `state.json` 时会自动识别为 JSON）。

- **Redis 作为权威存储**必须开启 AOF（`appendonly yes`）并设置 `maxmemory-policy noeviction`。
- **MongoDB** 单文档上限 16 MB；项目与主题库接近上限时迁移会明确失败。
- **CouchDB** 约 7.5 MB、**D1** 约 1.9 MB、**DynamoDB** 380 KB、**Firestore** 0.9 MB、**etcd** 1.4 MB 预检上限；**S3 / MinIO** 每次保存全量重写对象，建议只用于低频写入或备份；**LMDB** 仅限单机本地目录。
- MariaDB、TiDB、PlanetScale / Vitess 可通过 MySQL 后端；CockroachDB、YugabyteDB 通过 PostgreSQL 后端；Amazon DocumentDB 通过 MongoDB 后端；Upstash 等通过 Redis 后端。不支持会话锁的服务请在「存储后端 → 跨主机锁」选择「禁用」，仅使用 revision CAS。

SQLite / PostgreSQL / MySQL / libSQL / D1 / Redis 还提供可选的分块存储、块级分片与 SHA-256 块校验（默认关闭），用于接近单条大小上限时。详细字段与排错见 [docs/storage-backends.md](docs/storage-backends.md)。

## 后端运行配置

| 变量 | 默认 | 说明 |
|---|---|---|
| `HOST` | `0.0.0.0` | 监听地址；Electron 本地模式默认 `127.0.0.1`，勾选「启用登录（局域网共享）」后为 `0.0.0.0` |
| `PORT` | `3000` | 监听端口 |
| `DATA_DIR` | `./data` | 数据目录（Electron 本地模式使用系统用户数据目录） |
| `LOG_LEVEL` | `info` | `debug` / `info` / `warn` / `error` |
| `LOG_FORMAT` | `text` | `text` 或 `json` |
| `SLOW_OP_MS` | `100` | 慢 op 告警阈值 |
| `BROADCAST_COALESCE_MS` | `50` | WebSocket 广播合并窗口，`0` 关闭 |
| `BROADCAST_LARGE_COALESCE_MS` | `250` | 大状态使用的合并窗口 |
| `BROADCAST_LARGE_BYTES` | `153600` | 判定「大状态」的广播体积阈值 |
| `WS_MAX_CONNECTIONS` | `200` | 最大 WebSocket 连接数 |
| `WS_MAX_BUFFERED_BYTES` | `1048576` | 单连接发送积压上限（背压） |
| `WS_PERMESSAGE_DEFLATE` | `1` | 是否启用 WebSocket 压缩 |
| `WS_DEFLATE_THRESHOLD` | `1024` | 小于该字节数的消息不压缩 |
| `SHUTDOWN_FLUSH_TIMEOUT_MS` | `10000` | 退出时落盘超时 |
| `MAX_IMPORT_BYTES` | `67108864` | 项目导入请求体上限 |
| `ALLOWED_ORIGINS` | 空 | 额外允许的 Origin（逗号分隔；同源始终允许） |
| `ALLOW_MULTI_INSTANCE` | `0` | `1` 时跳过单实例锁（仅调试用） |
| `ADMIN_USERNAME` | `admin` | 首次用环境变量创建管理员时的用户名 |
| `ADMIN_PASSWORD` | 空 | 仅在没有任何用户时创建首个管理员 |
| `ADMIN_PASSWORD_FILE` | 空 | 从文件读取初始密码（优先于 `ADMIN_PASSWORD`） |
| `SESSION_TTL_HOURS` | `24` | 普通会话有效期 |
| `SESSION_REMEMBER_DAYS` | `30` | 「记住我」有效期 |
| `COOKIE_SECURE` | `auto` | `auto` / `true` / `false` |
| `TRUST_PROXY` | `0` | 置于 HTTPS 反向代理后设为 `1` |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` / `TLS_PASSPHRASE` | 空 | Node 内置 HTTPS |
| `BACKUP_ENABLED` | `1` | `0` 关闭自动备份（手动备份仍可用） |
| `BACKUP_INTERVAL_MINUTES` | `30` | 自动备份间隔，0 关闭 |
| `BACKUP_KEEP` | `20` | 保留最近多少份备份 |
| `BACKUP_DIR` | `data/backups` | 备份目录 |
| `ORPHAN_CLEANUP_ENABLED` | `0` | `1` 开启每天自动清理孤儿文件 |
| `ORPHAN_CLEANUP_GRACE_HOURS` | `24` | 文件至少存在多少小时才可被自动清理 |

- 健康检查：`GET /api/health` 返回版本、运行时长、存储类型与 WS 连接数。
- 单实例锁：默认拒绝两个进程同时使用同一 `DATA_DIR`；陈旧锁会自动清理。
- WebSocket 校验 Origin（同源放行，跨站拒绝）。
- 基础安全响应头：`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`。

## 部署

### 一键脚本（白板 / 单机）

零依赖脚本，会自动准备 Node.js 24+（缺失时下载到项目内 `.tools/node`，不需要管理员 / root）、安装依赖、构建前端并启动：

```powershell
# Windows（PowerShell 5.1+）
powershell -ExecutionPolicy Bypass -File .\deploy\quickstart.ps1
# 可选：-Port 8080 -AdminPassword "强密码" -NoBrowser
```

```bash
# Linux / macOS
./deploy/quickstart.sh
# 可选：--port 8080 --admin-password '强密码' --no-browser
```

默认监听 `0.0.0.0:3000`，数据写入 `./data`，启动后打印管理端、显示端与局域网地址。脚本重复运行是安全的。

### Docker

```bash
ADMIN_PASSWORD='至少 8 位的强密码' docker compose up -d --build
# 数据、备份与 auth.json 持久化在 ./data，服务暴露 3000 端口
```

```bash
docker build -t screen-scoreboard .
docker run -d -p 3000:3000 -v ./data:/data \
  -e ADMIN_PASSWORD='至少 8 位的强密码' \
  screen-scoreboard
```

镜像基于 Alpine（约 200 MB），Node 版本由 `NODE_VERSION` 构建参数控制（默认 `24`）。Docker Rootless、Podman、Dev Container 与 K8s 的完整说明见 [docs/containers.md](docs/containers.md)；K8s 从零部署见 [deploy/k8s/README.md](deploy/k8s/README.md)。

### systemd

```bash
sudo useradd -r -s /usr/sbin/nologin scoreboard
sudo mkdir -p /opt/screenscoreboard /var/lib/screenscoreboard
sudo cp -r server public bin package*.json /opt/screenscoreboard/
cd /opt/screenscoreboard && sudo npm ci && sudo npm run build:web && sudo npm prune --omit=dev
sudo cp deploy/screenscoreboard.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now screenscoreboard
```

环境变量写入 `/etc/screenscoreboard/env`（`EnvironmentFile`），权限 0600，至少包含 `ADMIN_PASSWORD`。

## Electron 桌面端

Electron 应用同时承载管理端与显示端窗口，**每次启动先显示模式选择页**：

- **本地模式**：内嵌启动同一个 HTTP/WS 服务，自动选择空闲端口，默认只绑定 `127.0.0.1` 并关闭鉴权；勾选「启用登录（局域网共享）」后监听 `0.0.0.0` 并启用账号鉴权，局域网设备可通过 `http://本机IP:端口/admin` 登录。勾选变化会立即保存；若本地服务已在运行，需要退出应用重启后生效。
- **远程管理模式**：填写服务器根地址、账号、密码；Electron 先登录远程 `/api/v1/auth/login`，把会话 Cookie 写入默认会话，再加载远程 `/admin`。
- **远程屏幕模式**：只填写完整显示端网址，以无标签页、无地址栏浏览器打开，不需要登录。

密码只用于本次登录，不保存；地址、账号与显示端网址会保存到配置文件。旧配置 `mode: "remote"` 自动迁移为远程管理模式。

```bash
npm run electron        # preelectron 会先构建前端
```

运行中可以：

- 管理端顶栏「切换模式」（手机端在「更多」）回到欢迎页重新选择；本地服务端保留复用。
- `Ctrl/Cmd+Shift+M` 或菜单「服务器 → 退出到欢迎页」。
- 「文件 → 打开显示端窗口 / 新建管理端窗口」，显示端支持 F11 全屏。
- 显示端缩放：`Ctrl/Cmd + 滚轮`、`+`、`-`、`0`，范围 50%–300%，每档 10%，只作用于当前窗口。

**数据目录**（与部署端 `./data` 默认不共享）：

- Linux：`~/.config/ScreenScoreBoard/data`
- Windows：`%APPDATA%\ScreenScoreBoard\data`
- macOS：`~/Library/Application Support/ScreenScoreBoard/data`

想在 Electron 里使用部署端的同一份数据，请用「远程管理模式」，或把 `SCOREBOARD_DATA_DIR` 指向部署数据目录（同一目录同时只能有一个服务实例）。

**特效**：Electron 窗口已关闭 Chromium 后台节流（`backgroundThrottling: false` 等），窗口不在前台也会按真实时间播放特效，并允许无需点击页面播放音效。

### 打包三端

```bash
npm run dist:linux     # AppImage + .deb
npm run dist:win       # NSIS 安装包 + portable（Linux 上交叉打包需要 wine）
npm run dist:mac       # dmg + zip（必须在 macOS 上执行）
```

产物输出到 `dist/`。未配置代码签名，安装包未签名；使用默认 Electron 图标，可自行放入 `build/icon.png` 替换。

## IDE 组件预览（React Buddy）

WebStorm / IntelliJ 安装 **React Buddy** 插件后可直接预览组件：

- `web/src/dev/` 已接入 `palette.tsx`、`previews.tsx`、`useInitial.ts` 与 `DevRoot.tsx`。
- 管理端与显示端入口在开发模式下动态加载 DevRoot；生产构建不会引入 React Buddy。
- Dev Server 配置为脚本 `dev:web`、网址 `http://localhost:5173/admin.html`（已写入 `.idea/rcb-settings.xml`）。
- 在 IDE 中对组件使用「Add to React Palette / Add preview」即可加入面板或预览列表。

## 验证

```bash
npm run typecheck        # 前端 TypeScript
npm run typecheck:server # 后端 TypeScript
npm run lint
npm run build:web
npm run verify           # 端到端：HTTP / 上传 / WS 同步 / 多项目 / SQLite / 主题 / 旧数据迁移（400+ 断言）
npm run test:all         # 聚合 API / MCP / 主题 / 手机端 / 队员端 / 抢答 / 鉴权 / 存储 / 显示端
npm run sdk:test         # SDK 构建、单元测试与真实服务端集成测试
npm run sdk:pack         # 检查 SDK npm 包内容
```

显示端相关改动还应在管理端预览与独立 `/display`（或 `/display-v2`）各验证一次，并覆盖突显的单卡 / 并列模式与各突显主题分支。

## 数据

- 默认存储在 `data/scoreboard.db`（SQLite），也可切换到 JSON / PostgreSQL / MySQL 等。
- 旧版单积分榜数据（`data/state.json` 中直接是 people / teams / settings）启动时自动迁移为「默认项目」；该文件存在且未写 `storage.json` 时仍使用 JSON 后端。
- 上传的头像保存在 `data/avatars/`（上限 2 MB，png / jpeg / webp / gif），音效保存在 `data/sounds/`。
- `DATA_DIR=/path/to/dir npm start` 可更换数据目录。
- 账号、会话与令牌独立保存在 `DATA_DIR/auth.json`、`sessions.json`（0600），不进入状态快照、项目导出或备份。

## 目录结构

```
server/index.js   入口：http 路由、上传、导出/导入/CSV/备份/清理 API，挂载 REST v1 / MCP / WS
server/api/       REST v1：路由、响应/错误、资源处理、OpenAPI 生成
server/mcp/       MCP：JSON-RPC、工具派生、HTTP 与 stdio 传输
server/state.js   权威状态：多项目、applyOp 校验、防抖串行写盘、导入清洗
server/runtime.js 运行时态：撤销栈、倒计时、抢答、突显事件、广播快照（仅内存）
server/storage.js 存储后端：json / sqlite / postgres / mysql / mongodb / redis 等 17 种
server/wss.js     WebSocket：op 分发、全量广播、心跳
server/auth/      账号、会话、令牌、角色策略
server/settings.js 设置默认值与校验
web/              React + TypeScript 前端源码（admin / display / dev）
public/           静态资源与 React 构建产物（public/v2/）
packages/sdk/     独立 npm SDK（REST API v1 + MCP）
docs/             文档（API / MCP / 手机端 / 鉴权 / 存储 / 主题规范）
scripts/          契约生成与测试
deploy/           快速部署脚本、systemd、K8s、Quadlet
electron/         主进程、启动器与三模式
```

## 文档

[CHANGELOG](CHANGELOG.md) · [API v1](docs/api-v1.md) · [MCP](docs/mcp.md) · [手机管理端](docs/mobile-admin.md) · [鉴权与安全](docs/authentication.md) · [安全说明](docs/security-notes.md) · [存储后端](docs/storage-backends.md) · [容器部署](docs/containers.md) · [主题规范](docs/theme-spec.md) · [后端优化](docs/backend-optimization.md)

## 许可

[MIT](LICENSE)

---

PeijunDev 用 ♥️ 开发
