<p align="center">
  <img src="https://readme.sqnori.com/hero/wechat-claw.webp" width="170" alt="cortico-world-wechat-claw" />
</p>

<h1 align="center">微信 ClawBot · cortico-world-wechat-claw</h1>

<p align="center">
  在微信里和 Coo 一对一私聊：文字、图片、文件与语音双向收发，支持 TTS 语音合成、原生音视频理解与抽帧拼图回退。
</p>

<p align="center">
  简体中文 ｜ <a href="./README_en.md">English</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Cortico&amp;value=World%20API%20v6&amp;tone=lavender&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Cortico&amp;value=World%20API%20v6&amp;tone=lavender&amp;mode=light" alt="Cortico World API v6" />
  </picture>
  <a href="https://www.npmjs.com/package/cortico-world-wechat-claw">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/npm/cortico-world-wechat-claw?mode=dark" />
      <img src="https://readme.sqnori.com/svg/npm/cortico-world-wechat-claw?mode=light" alt="npm version" />
    </picture>
  </a>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Code&amp;value=MIT&amp;tone=sky&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Code&amp;value=MIT&amp;tone=sky&amp;mode=light" alt="Code: MIT" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Node&amp;value=%3E%3D22&amp;tone=mint&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Node&amp;value=%3E%3D22&amp;tone=mint&amp;mode=light" alt="Node >= 22" />
  </picture>
</p>

> **Cortico 分层与标签**：`kind = "world"` · `api = 6` · Tags：`im` · `unofficial-api`

---

<!-- UNNORI-GALLERY:START -->
<p align="center">
  <img src="https://img.sqnori.com/readme/screenshots/wechat-claw/01-cover.webp" width="840" alt="微信 ClawBot 宣传首图" />
</p>
<!-- UNNORI-GALLERY:END -->

## ✨ 核心能力

通过微信 ClawBot（iLink）把桌宠放进你的手机微信里，出门在外也能随时随地和 Coo 一对一聊日常、传图片、发文档、听语音。

- **文字、图片、文件双向收发**：入站媒体经 AES-128-ECB 解密后直接落盘在桌宠工作区的 `wechat-inbox/` 中，保留原文名并自动防覆写；Coo 读得到、改得了，也能原样发回微信。
- **自然语义分段与公式排版**：开启分段发送后，按换行、句号与语气标点择一拆分，结合字数聊天节奏逐条发送；发送前自动把美元符号包裹的 LaTeX 公式转为可读 Unicode，并把 Markdown 列表续行合并齐整。
- **语音双向流通与内置 TTS**：入站支持 SILK v3 转 24 kHz 单声道 WAV、微信 `#!OPUS_RAW_V1` 无损封装 Ogg Opus；出站可通过 `wechat_send_voice` 发送本地音频或转发宿主音频附件，开启 TTS（支持 OpenAI 兼容、硅基流动模型/音色查询、本机与局域网 GPT-SoVITS 自动发现）即可调用 `wechat_speak` 开口说话，失败自动补发原文兜底。
- **按模型能力直传原生音视频，视频不支持时自动抽帧拼图**：逐条查询 `modelFacts.accepts(mime)`，Provider 支持时直接原样附送；不接受原生视频时，自动用 FFmpeg 抽 1–9 帧并按横竖屏拼成一张网格图，节省 token 又保留时间顺序。
- **引用还原与零消耗通道诊断**：本地索引 + Core 归档 + CDN 媒体三重还原被引用消息与局部文字引用；私聊直接发送 `/状态`、`/status` 或 `/echo 内容` 即可不经过模型测量收发延迟与桌宠当前运行阶段。
- **宿主页签轻融合面板与多语言**：WebUI「连接与工具」集微信扫码绑定、FFmpeg 按需下载、TTS 配置抽屉于一页；完整支持简体中文、英文及包外持久用户翻译槽位（`<dataDir>/wechat-claw/locales/<lang>.json`），全部落盘数据均在「数据」页签透明可查、按项清理。

> <img src="https://img.sqnori.com/stickers/Nori_idea.webp" width="58" align="left" alt="Nori 亮起小灯泡" />
> <strong>设计小思路</strong>：本扩展独立实现，协议形状对齐腾讯官方 <code>@tencent-weixin/openclaw-weixin</code> 2.4.10 与后端协议文档；把收件箱放进工作区、把外发权限锁死在工作区内，让「收到 → 处理 → 发回」自然闭环，同时让凭据和系统文件彻底留在边界之外。<br clear="left" />

---

## 🚀 30 秒本地启用

1. **安装扩展**：在 Coopanion / Cortico WebUI 打开 **「World 扩展 → 扩展市场」** 搜索 `cortico-world-wechat-claw` 安装；或通过命令行本地安装：
   ```powershell
   cd %APPDATA%\Coopanion\extensions
   corepack pnpm add "cortico-world-wechat-claw"
   ```
2. **启用 World**：安装后默认 `enabled: false`，在 **「World 扩展」** 页激活「微信 ClawBot」。
3. **扫码绑定**：进入本扩展的 **「连接与工具」** 面板，点击 **「生成二维码」** 并用手机微信扫码；如手机端要求输入数字验证码，在面板输入框填写提交即可。
4. **开始对话**：绑定成功后先在手机微信里给 ClawBot 发一条消息建立回复凭据（`context_token`），Coo 即可开始回复；重启后自动保持登录态，无需重复扫码。

---

## 📖 核心机制与使用指南

### 1. 收件目录与工作区闭环

收到的图片、文件、视频与语音默认落盘在 `<桌宠工作区>/wechat-inbox/`：

```text
<工作区>/wechat-inbox/
├── images/     wx-image-20261108-144219.png
├── files/      报告-20261108-144219.pdf       ← 保留原文名在前，撞名自动加 -2 / -3
├── videos/     wx-video-20261108-144219.mp4
├── voices/     wx-voice-20261108-144219.wav
└── .derived/   压缩图片、视频拼图与引用恢复临时文件（可在「数据」页签一键清空）
```

- 写入使用独占标志 `wx`，绝不覆盖已有文件；外来文件名经 `safeFileName` 过滤路径穿越、非法字符与 Windows 保留名。
- 若工作区已存在 `.gitignore`，启动时自动幂等追加 `wechat-inbox/`，避免大体积媒体撑爆工作区 Git 历史。

### 2. 语义分段、聊天节奏与回复额度

| 文本特征 | 拆分依据 | 分隔符处理 |
| :--- | :--- | :--- |
| 含换行 `\n` | 仅按换行拆（同时剥离段尾句号） | 删除换行与段尾句号 |
| 无换行，含句号 `。．.` | 仅按句号拆（保护小数、域名与路径） | 删除句号 |
| 均无，含 `！？!?…～~` 或省略号 | 仅按情绪标点拆（连续符号整串保留） | **保留**在段尾 |
| 均无 | 整条发送 | — |

- 语义段数达到 `segmentMaxParts`（默认且最大为 `8`）或剩余回复额度不足时，自动取消语义分段恢复完整原文，仍按微信单条 `4000` 字上限分条。
- 每个 `context_token` 本地按 `10` 条管理共享回复额度（文字、媒体、说明与试验进度卡共用），重启后保留计数；额度不足时在发送前提前拒绝，避免只发出一半。
- 「聊天节奏」（`segmentPace`，默认 `1`）：`0–20` 字与超 `300` 字立即发送，`21–80` 字停顿 `0.6s × 倍率`，`81–300` 字停顿 `1.4s × 倍率`，达到 `segmentMaxTotalSec` 后剩余消息连续发完。

### 3. 语音、TTS 与音视频理解

- **入站语音**：按真实文件头识别编码（修复部分 `#!OPUS_RAW_V1` 被标为 MP3 的情况），SILK v3 经 `silk-wasm` 转 24 kHz WAV，微信裸 Opus 无损封装 Ogg Opus；同时保留微信服务端转写文本。
- **出站音频与 TTS**：
  - `wechat_send_voice` 支持工作区/收件目录中的 WAV、MP3、SILK v3 或宿主音频句柄（`log:` / `mem:`），默认发 MP3 文件卡片，可在「调试」组热开启试验性原生语音条。
  - 在「连接与工具」打开 **「TTS 设置」** 抽屉即可配置 OpenAI 兼容接口（支持硅基流动查询可用模型与预置/自定义音色）或点击 **「发现本机与局域网服务」** 接入大肥鱼 GPT-SoVITS；密钥写入部署 `.env`，绝不进 `config.json`。
- **图片闸门与视频抽帧**：
  - 图片默认安全线 `16 MB / 4096px / 单次 10 张`；超限时若 FFmpeg 可用则自动缩放并按 JPEG 质量 `3 → 6 → 9` 降质，仍超限或无 FFmpeg 时如实说明原因，绝不静默丢图。
  - Provider 不接受原生视频时，按 `videoFrames`（1–9 帧）抽帧拼成单张网格图（横屏网格、竖屏横排）。FFmpeg **绝不自动静默联网**，仅在面板点击「下载」后从 `ffmpeg-static` 下载至 `<dataDir>/wechat-claw/bin/` 并跑 `-version` 实测校验。

### 4. 网络出口、引用还原与通道诊断

- **独立网络出口**：`networkMode` 支持 `inherit`（跟随宿主代理）、`direct`（绕过模型代理直连微信）、`proxy`（指定代理），可配合 `forceIpv4` 规避 IPv6 异常；FFmpeg 下载另设独立 `ffmpegProxyUrl`（留空直连）。
- **状态同步与诊断指令**：微信触发的轮次会在等待模型和执行工具时自动刷新「对方正在输入」；私聊发送 `/状态`、`/status` 或 `/echo 内容` 不调用模型即可查看收信延迟、排队耗时与桌宠当前阶段。

> <img src="https://img.sqnori.com/stickers/Nori_peek.webp" width="58" align="left" alt="Nori 扶墙探头" />
> <strong>小技巧</strong>：在「连接与工具」扫码时如果二维码失效或刷不出来，直接点「重新生成」即可即时换新码；提交手机端数字验证码也会立刻唤醒轮询，不必干等。<br clear="left" />

---

## 🛡️ 隐私边界与安全防护

> <img src="https://img.sqnori.com/stickers/Nori_plead.webp" width="58" align="left" alt="Nori 拜托提醒" />
> <strong>平台与安全提示</strong>：微信 ClawBot 属于非公开第三方协议通道（<code>unofficial-api</code>），条款、额度与可用性可能随平台调整变化；仅支持一对一私聊且无法主动发起会话，回复依赖对方最近一次消息带回的 <code>context_token</code>（约 24 小时有效）。<br clear="left" />

| 边界项 | 实际保护措施 |
| :--- | :--- |
| **外发文件目录边界** | `wechat_send_image` / `wechat_send_file` 仅放行工作区、收件目录与 `sendExtraDirs`；检查前先做 `realpathSync.native`，拦截 `..` 与符号链接逃逸，并对部署配置、环境变量密钥及扩展数据目录执行无条件硬黑名单拦截，后续读取复用同一规范化路径。`wechat_send_voice` 仅限工作区与收件目录。 |
| **凭据与密钥隔离** | `bot_token`、同步游标与 `context_token` 存于 `<dataDir>/wechat-claw/`（位于工作区外且被外发黑名单锁死，模型无法通过发送工具读取或上传），不进 `config.json`、日志或事件 `meta.raw`；TTS API Key 经 `ctx.storeSecret` 存于部署 `.env`。 |
| **单人收发锁死** | 入站严格比对 `auth.userId`，丢弃非绑定用户及群消息；出站收件人钉死在绑定记录的 `userId`，不随外部消息漂移。 |
| **联网与写入克制** | 默认 `enabled: false`、`receiveVideos: false`、`ttsEnabled: false`；FFmpeg 仅在操作者点击下载按钮时联网；局域网 GPT-SoVITS 扫描仅在点击「发现本机与局域网服务」时触发私有网段 `9880`/`9883` 探测。 |
| **落盘透明可控** | `webUi().storage` 如实声明 `derived-cache`、`inbox-media`、`quote-index`、`ffmpeg-bin`、`credentials` 五项存储，可实时查看占用并按项清理；清理缓存、原件或解绑均不会删除用户自定义翻译目录 `<dataDir>/wechat-claw/locales/`。 |

---

## 🧩 Cortico 契约、Tags 与 Philosophy 对齐

- **契约声明**：`cortico.kind = "world"`、`cortico.api = 6`，提供机器核验的自描述文件 `describe.json`（7 个工具、2 条事件、1 份环境提示词）与 12 位内容哈希 WebUI 产物；所有操作者界面通过 `cortico/core/language.ts` 的 `pick()` 渲染，不跨界读写其他 World 或 Bot 的 Memory。
- **Cortico Tags 依据**：
  - `im`：接入即时通讯通道，收发私聊消息与媒体。
  - `unofficial-api`：接入微信 ClawBot（iLink）通道，属于平台未向任意第三方开放的接口，按官方 `TAGS.md` 如实声明。
- **Philosophy 三原则真实落点**：
  - **面向未来设计**：通过 `modelFacts.accepts(mime)` 实时查询当前 Provider 的多模态能力，模型一旦支持原生音视频自动直传；视频抽帧拼图仅作为不支持原生视频时的显式回退（`fallback`）。
  - **最小先验干预**：只在安全红线（目录边界 `checkSendable`、回复额度硬上限、上游图片硬限制）执行机械拦截，且每次拒绝都在回执里如实列明原因与允许目录；其余对话节奏、何时回复、外发前是否确认完全留给模型自主判断。
  - **诚实的认知论**：入站事件正文、附件状态与 `wechat_status` 只报告可验证事实（文件尺寸、落盘路径、转码/压缩/省略原因、收信耗时）；没有 FFmpeg 或附件超限时明确写入 `[未附：…]`，绝不假装看过视频或替 Coo 编造主观情绪。

---

## ⚙️ 常用配置项

配置段为 `worlds.wechat-claw`，WebUI 按用途分为 5 组（TTS 服务与密钥在「连接与工具」抽屉中单独配置）：

| 分组 | 配置键 | 默认值 | 热生效 | 说明 |
| :--- | :--- | :--- | :---: | :--- |
| 消息投递与回复 | `inboundTrigger` | `debounce` | ✅ | 投递方式：`debounce` / `flush` / `preempt` / `interrupt` / `piggyback` |
| 消息投递与回复 | `imageCaptionWindowSec` | `0` | ✅ | 纯图片等待补充说明秒数（`0–5`，`0` 为关闭） |
| 消息投递与回复 | `segmentEnabled` | `true` | ✅ | 按换行、句号、语气标点语义分段发送 |
| 消息投递与回复 | `segmentPace` / `segmentMaxParts` / `segmentMaxTotalSec` | `1` / `8` / `30` | ✅ | 聊天节奏倍率（`0–10`）、分段取消阈值（最大 `8`）与累计停顿上限（秒） |
| 附件收发 | `receiveImages` / `receiveFiles` / `receiveVoices` / `receiveVideos` | `true` / `true` / `true` / `false` | ✅ | 各类入站媒体下载开关 |
| 附件收发 | `maxInboundMediaMb` | `20` | ✅ | 单条入站与出站媒体体积上限（MB） |
| 附件收发 | `inboxDir` / `sendExtraDirs` | 空 / 空 | ❌ / ✅ | 收件目录（默认 `<工作区>/wechat-inbox`）；额外允许外发的目录列表 |
| 图片与视频 | `imageMaxMb` / `imageMaxEdge` / `imageMaxCount` | `16` / `4096` / `10` | ✅ | 图片投递闸门（体积 MB、最长边像素、单次张数） |
| 图片与视频 | `videoFrames` / `ffmpegSource` / `ffmpegProxyUrl` | `4` / `auto` / 空 | ✅ / ❌ / ✅ | 视频抽帧数（`0–9`）、FFmpeg 来源（`auto`/`path`/`off`）与下载专用代理 |
| 微信网络 | `networkMode` / `proxyUrl` / `forceIpv4` | `inherit` / 空 / `false` | ❌ | 微信网络出口（`inherit`/`direct`/`proxy`）、代理地址与强制 IPv4 |
| 调试 | `nativeProgressEnabled` / `nativeVoiceEnabled` | `false` / `false` | ✅ | 试验性微信任务进度卡与原生语音条开关 |

> **自定义第三方界面翻译**：本扩展内置简体中文与英文，其余 Cortico 支持语种可在 `<dataDir>/wechat-claw/locales/<lang>.json`（如 `ja.json`）放入平铺 JSON 覆写，升级扩展永不丢失，格式错误或占位符不匹配时自动安全回退。

---

## 🧰 全部暴露工具、推送事件与本地验证

<details>
<summary>📋 展开查看 7 个暴露工具、2 条推送事件与本地验证命令</summary>

### 暴露工具（7 个）

| 工具名 | 权限标签 | 说明 |
| :--- | :--- | :--- |
| `wechat_send` | `speak` | 回复绑定的微信用户；超 4000 字自动分段，支持语义分段与 LaTeX 转换 |
| `wechat_send_image` | `speak` | 发送允许目录内的本地图片，可选附带先行说明文字 |
| `wechat_send_file` | `speak` | 发送允许目录内的本地文件（图片/视频自动走对应原生通道） |
| `wechat_send_voice` | `speak` | 发送工作区/收件目录音频或宿主 `log:`/`mem:` 音频句柄，默认 MP3 卡片，失败补发文字 |
| `wechat_speak` | `speak` | 启用 TTS 时将文字合成为语音发送到微信，失败自动补发原文 |
| `wechat_status` | `read`, `snapshot` | 查询连接状态、允许目录、实时 Provider MIME 能力、收信耗时与最近附件投递结果 |
| `wechat_events` | `read` | 按事件类型（支持 `*` 通配）与 ISO 8601 时间段查询已归档的微信消息 |

### 推送事件（2 条）

| 事件 `type` | 默认触发档位 | 说明 |
| :--- | :--- | :--- |
| `wechat-claw.message` | `debounce`（可热配置） | 微信私聊入站消息，正文带时间与本地媒体路径，支持附件与视频拼图 |
| `wechat-claw.link` | `flush` | 绑定状态变化（绑定成功、主动解绑或会话过期） |

### 本地开发与验证命令

```powershell
corepack pnpm install
corepack pnpm run verify        # 双 tsconfig 类型检查 + 全量单测 + 哈希 WebUI 构建

# 校验真实发布包清单与哈希一致性
npm pack --ignore-scripts --pack-destination "$env:TEMP"
node scripts/check-release-package.mjs "$env:TEMP\cortico-world-wechat-claw-*.tgz"
```

在匹配的 Cortico 仓库根目录可执行框架级校验：

```powershell
pnpm describe:extension <本扩展目录>
pnpm check:extension <本扩展目录>
```

</details>

<!-- 1. 明暗自适应四角星渐隐分割线 -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/divider?mode=dark" />
    <img src="https://readme.sqnori.com/svg/divider?mode=light" alt="divider" width="100%" />
  </picture>
</p>

<!-- 2. 云纪的 Cortico 扩展家族（Unnori Suite） -->
<details>
<summary>✨ 云纪的 Cortico 扩展家族（Unnori Suite）</summary>

<!-- UNNORI-SUITE:START -->
<p align="center">
  <a href="https://readme.sqnori.com/suite?from=cortico-world-wechat-claw">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/suite?current=cortico-world-wechat-claw&amp;mode=dark" />
      <img src="https://readme.sqnori.com/svg/suite?current=cortico-world-wechat-claw&amp;mode=light" alt="云纪的 Cortico 扩展家族（实时目录）" width="100%" />
    </picture>
  </a>
</p>
<p align="center"><sub>云端实时热更新 — 点击上方卡片打开可点击的 GitHub / npm 传送门：<a href="https://readme.sqnori.com/suite?from=cortico-world-wechat-claw">readme.sqnori.com/suite</a></sub></p>
<!-- UNNORI-SUITE:END -->

</details>

<!-- 3. 专属动态小纸条卡片 -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/note/@wechat-claw?mode=dark" />
    <img src="https://readme.sqnori.com/note/@wechat-claw?mode=light" alt="Cat Note" />
  </picture>
</p>

<!-- 4. 自制 OC 举牌计数器 -->
<p align="center">
  <img src="https://counter.sqnori.com/@Unnori.cortico-world-wechat-claw?length=5&amp;height=112&amp;gap=2&amp;hd=1" alt="Visits" />
</p>

<!-- 5. 折叠微信赞赏区 -->
<!-- UNNORI-TIP:START -->
<details>
<summary>☕ 请小狐狸喝杯奶茶（微信赞赏 · 爱发电与鸣谢名单）</summary>

<p align="center">
  <em>“有钱的捧个钱场，没钱的捧个人场～啥都不捧也可以～祝身体倍儿棒！”</em><br/>
  <strong>优先推荐微信赞赏（0% 平台抽成，直接到账个人钱包）</strong>；微信扫码可<strong>自定义金额</strong>并选择<strong>匿名</strong>或<strong>留言</strong>。
</p>

<p align="center">
  <img src="https://img.sqnori.com/2026/11/d2f19471e015c047bdeaf020ac6a3ea8.jpg" width="210" alt="米诺Minus 的微信赞赏码" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="https://img.sqnori.com/stickers/Nori_love.webp" width="196" alt="云纪递爱心表情包（画师：米画师 @十一飒）" />
</p>

<p align="center">
  也可前往官方爱发电支持（约 6% 平台抽成，同样支持自定义与留言）：<a href="https://ifdian.net/a/nori-studio">ifdian.net/a/nori-studio</a><br/>
  想上鸣谢名单的朋友，请在打赏/发电留言中写下希望展示的昵称；未留言则默认匿名致谢（保护隐私）。
</p>

<p align="center">
  <a href="https://readme.sqnori.com/sponsor?from=cortico-world-wechat-claw">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/credits?mode=dark" />
      <img src="https://readme.sqnori.com/svg/credits?mode=light" alt="鸣谢名单（仅展示最新几位）" />
    </picture>
  </a>
</p>
<p align="center"><sub>独立赞助与完整鸣谢页（双语同步）：<a href="https://readme.sqnori.com/sponsor?from=cortico-world-wechat-claw">readme.sqnori.com/sponsor</a></sub></p>

<p align="center">
  <sub>
    右侧表情包画师：米画师 <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a> ｜ 约稿人：@云纪<br/>
    允许日常聊天用作表情包，<strong>严禁 AI 生图/训练投喂、冒作个人 OC 或任何商业用途</strong>，完整条款见 <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a> 与 <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>。
  </sub>
</p>

</details>
<!-- UNNORI-TIP:END -->

<!-- 6. 轻量撒花感谢语 + 三 OC 联名署名章 + 分层版权一行说明 -->
<p align="center">
  <img src="https://img.sqnori.com/stickers/Nori_sparkle.webp" width="56" align="middle" alt="Nori 抱爱心撒花" />
  &nbsp;如果这个小扩展正好帮到你，欢迎点颗 Star 或在赞赏栏留句话，三只小家伙都会超开心～
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/crest?mode=dark" />
    <img src="https://readme.sqnori.com/svg/crest?mode=light" alt="Made with love by 云纪 & 云洄 & Gemini" />
  </picture>
</p>

<p align="center">
  <sub>
    云纪表情包（<code>Nori_*.webp</code>）画师：米画师 <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a>（约稿人 @云纪，见 <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a>）；界面图标另行许可，AI 辅助生成的装饰配图含二创改造形象，详见 <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>。本包代码采用 MIT 协议，非腾讯、微信或 Coopanion / Cortico 官方扩展。
  </sub>
</p>
