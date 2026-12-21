<p align="center">
  <img src="https://readme.sqnori.com/hero/wechat-claw.webp" width="170" alt="cortico-world-wechat-claw" />
</p>

<h1 align="center">WeChat ClawBot · cortico-world-wechat-claw</h1>

<p align="center">
  One-to-one WeChat chat with Coo: bidirectional text, images, files, and voice, TTS speech synthesis, native audio/video input, and tiled frame-strip fallback.
</p>

<p align="center">
  <a href="./README.md">简体中文</a> ｜ English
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

> **Cortico Layer & Tags**: `kind = "world"` · `api = 6` · Tags: `im` · `unofficial-api`

---

<!-- UNNORI-GALLERY:START -->
<p align="center">
  <img src="https://img.sqnori.com/readme/screenshots/wechat-claw/01-cover-en.webp" width="840" alt="WeChat ClawBot Cover" />
</p>
<!-- UNNORI-GALLERY:END -->

## ✨ Highlights

Bring your desktop pet into WeChat via the WeChat ClawBot (iLink) 1:1 private chat channel—chat naturally, share photos and documents, and exchange voice messages while away from your desk.

- **Bidirectional Text, Images & Files**: Inbound media is AES-128-ECB decrypted directly into `<workspace>/wechat-inbox/` with original filenames preserved and collision-safe non-destructive writes, so Coo can inspect, edit, and send files back.
- **Natural Semantic Splitting & LaTeX Rendering**: Splits replies cleanly by newline, periods, or expressive punctuation with length-aware typing pauses; converts `$...$` / `$$...$$` LaTeX formulas into readable Unicode and flattens indented Markdown list continuations before sending.
- **Voice Exchange & Built-in TTS**: Decodes inbound SILK v3 to 24 kHz mono WAV and wraps raw WeChat `#!OPUS_RAW_V1` packets losslessly into Ogg Opus; sends local audio or Core audio blobs via `wechat_send_voice`, and synthesizes speech with `wechat_speak` (OpenAI-compatible APIs, SiliconFlow model/voice lookup, plus local/LAN GPT-SoVITS discovery), falling back to text on audio errors.
- **Native Multimodal Media & Video Frame Strips**: Queries `modelFacts.accepts(mime)` live against the active Provider; attaches native audio/video/documents when accepted, or tiles 1–9 FFmpeg frames into a single grid/row image strip when video input is unsupported.
- **Quote Recovery & Zero-Token Diagnostics**: Restores quoted messages and partial text quotes from local index, Core event archives, or embedded CDN media; send `/status` or `/echo <text>` in WeChat to measure latency and inspect Coo's run phase without spending model tokens.
- **Host-Blended WebUI & Extensible i18n**: One clean "Connection and tools" panel integrates QR binding, on-demand FFmpeg management, and the TTS drawer; supports Chinese, English, and upgrade-safe external locale overrides (`<dataDir>/wechat-claw/locales/<lang>.json`), with all disk usage declared in `webUi().storage`.

> <img src="https://img.sqnori.com/stickers/Nori_idea.webp" width="58" align="left" alt="Nori with a lightbulb" />
> <strong>Design Note</strong>: Built from scratch to match the wire protocol of Tencent's <code>@tencent-weixin/openclaw-weixin</code> 2.4.10. Putting the inbox inside the workspace while locking outbound uploads to the workspace closes the "receive → edit → send back" loop without exposing credentials or system files.<br clear="left" />

---

## 🚀 30-Second Quick Start

1. **Install the extension**: In Coopanion / Cortico WebUI, open **World extensions → Extension market** and install `cortico-world-wechat-claw`, or install via CLI:
   ```powershell
   cd %APPDATA%\Coopanion\extensions
   corepack pnpm add "cortico-world-wechat-claw"
   ```
2. **Enable the World**: The extension starts with `enabled: false`; enable "WeChat ClawBot" on the **World extensions** page.
3. **Scan to bind**: Open the **Connection and tools** panel, click **Show QR code**, and scan with WeChat on your phone. If WeChat prompts for a numeric verification code, enter and submit it in the panel.
4. **Start chatting**: Send a first message from WeChat to establish a reply token (`context_token`), and Coo can reply right away. Credentials persist across restarts until the session expires.

---

## 📖 How It Works

### 1. Workspace Inbox Loop

Received images, files, videos, and voice notes are stored in `<workspace>/wechat-inbox/`:

```text
<workspace>/wechat-inbox/
├── images/     wx-image-20261108-144219.png
├── files/      report-20261108-144219.pdf     ← original name kept, -2 / -3 on clash
├── videos/     wx-video-20261108-144219.mp4
├── voices/     wx-voice-20261108-144219.wav
└── .derived/   compressed images, video strips & restored quote files (clearable in Data tab)
```

- Writes use exclusive `wx` flags and `safeFileName` sanitization (blocking traversal, control characters, and Windows reserved names).
- If `.gitignore` exists in the workspace, `wechat-inbox/` is appended idempotently on startup so large media files do not bloat Git history.

### 2. Semantic Splitting, Pacing & Reply Quota

| Input pattern | Split rule | Delimiter handling |
| :--- | :--- | :--- |
| Contains `\n` | Split by newline only (trims trailing periods) | Removed |
| No `\n`, has periods `。．.` | Split by period (protects decimals, domains, paths) | Removed |
| Neither, has `！？!?…～~` or ellipsis | Split by expressive punctuation (keeps clusters intact) | **Kept** |
| None of the above | Sent as a single message | — |

- When segments reach `segmentMaxParts` (default and max `8`) or exceed the remaining reply quota, semantic splitting is skipped and the full text is chunked only at WeChat's `4000`-character limit.
- Each `context_token` tracks a local `10`-message reply quota shared across text, media, captions, and experimental progress cards, persisted across restarts.
- `segmentPace` (default `1`): `0–20` and `>300` characters send immediately; `21–80` pause `0.6s × pace`; `81–300` pause `1.4s × pace`, capped by `segmentMaxTotalSec`.

### 3. Voice, TTS & Multimodal Media Gate

- **Inbound voice**: Detects actual codecs from file headers (including WeChat raw `#!OPUS_RAW_V1` mislabeled as MP3), converts SILK v3 to 24 kHz WAV via `silk-wasm`, wraps raw Opus losslessly into Ogg Opus, and keeps WeChat's server-side transcript.
- **Outbound voice & TTS**:
  - `wechat_send_voice` accepts WAV, MP3, or SILK v3 from the workspace/inbox, or a host audio blob (`log:` / `mem:`), sending an MP3 attachment by default (with an optional experimental native SILK voice bubble toggle in Debug).
  - Open **TTS settings** in the panel to configure OpenAI-compatible endpoints (including SiliconFlow model/voice lookup) or click **Find local and LAN services** to discover local/LAN GPT-SoVITS servers. API keys are stored in deployment `.env`, never in `config.json`.
- **Image gate & video frame strips**:
  - Images default to `16 MB / 4096 px / 10 per delivery`; oversized images are resized and compressed via FFmpeg (`q=3 → 6 → 9`) when available, or explicitly explained in text if omitted.
  - When the active Provider does not accept native video, FFmpeg extracts 1–9 frames into a single tiled image strip (grid for landscape, horizontal row for portrait). FFmpeg **never downloads silently**—downloads only start when you click **Download** in the panel and are verified with `ffmpeg -version`.

### 4. Network Routes, Quotes & Diagnostics

- **Independent network routes**: `networkMode` supports `inherit`, `direct` (bypasses model-only proxies), and `proxy` (custom `proxyUrl`), with optional `forceIpv4`. FFmpeg downloads use their own `ffmpegProxyUrl` (direct when blank).
- **Typing indicator & `/status`**: WeChat-triggered turns refresh the "typing" indicator during model/tool work; sending `/status` or `/echo <text>` replies with transport latency and current run phase without invoking the model.

> <img src="https://img.sqnori.com/stickers/Nori_peek.webp" width="58" align="left" alt="Nori peeking" />
> <strong>Quick Tip</strong>: If a QR code stalls or expires during binding, click <strong>New QR code</strong> directly to fetch a fresh one immediately; submitting a verification code also wakes the poll loop right away.<br clear="left" />

---

## 🛡️ Privacy & Security Boundaries

> <img src="https://img.sqnori.com/stickers/Nori_plead.webp" width="58" align="left" alt="Nori gentle reminder" />
> <strong>Platform Notice</strong>: WeChat ClawBot is an unofficial API channel (<code>unofficial-api</code>) whose terms, quotas, and availability may change at any time. It supports 1:1 private chat only and cannot initiate conversations—replies require a valid <code>context_token</code> from a recent inbound message (~24h lifetime).<br clear="left" />

| Boundary | Enforcement |
| :--- | :--- |
| **Outbound file sandbox** | `wechat_send_image` and `wechat_send_file` only allow paths inside the workspace, inbox, and `sendExtraDirs`, checked via `realpathSync.native` against `..` and symlink escapes with an unconditional hard denylist on deployment configs, `.env` secrets, and extension data; `wechat_send_voice` is restricted to workspace and inbox. |
| **Credential isolation** | `bot_token`, sync cursor, and `context_token` live in `<dataDir>/wechat-claw/` outside the workspace (and hard-blocked from outbound upload) and never enter `config.json`, logs, or event `meta.raw`. TTS keys use `ctx.storeSecret` (`.env`). |
| **Strict 1:1 owner lock** | Inbound messages are filtered strictly to `auth.userId` (non-owners and group messages are dropped); outbound replies always target the bound `userId`. |
| **Opt-in networking** | Defaults to `enabled: false`, `receiveVideos: false`, and `ttsEnabled: false`. FFmpeg downloads and LAN GPT-SoVITS discovery (`9880`/`9883` on private IPv4 subnets) run only on explicit button clicks. |
| **Transparent disk storage** | Declares `derived-cache`, `inbox-media`, `quote-index`, `ffmpeg-bin`, and `credentials` in `webUi().storage` for live inspection and selective cleanup; clearing cache, inbox originals, or unbinding never deletes `<dataDir>/wechat-claw/locales/`. |

---

## 🧩 Cortico Contract, Tags & Philosophy

- **Contract**: `cortico.kind = "world"`, `cortico.api = 6`, verified `describe.json` (7 tools, 2 events, 1 envPrompt), 12-hex content-hashed WebUI assets, and official `pick()` localization—strictly respecting four-layer boundaries with zero sibling-World or Bot Memory coupling.
- **Cortico Tags**:
  - `im`: Instant messaging bridge for 1:1 chat and media.
  - `unofficial-api`: Connects to WeChat ClawBot (iLink), which is not a general third-party public SDK; declared transparently per `TAGS.md`.
- **Cortico Philosophy in Practice**:
  - **Future-facing design**: Checks `modelFacts.accepts(mime)` dynamically per message so native audio/video/document support activates automatically as Providers evolve; frame strips remain an explicit fallback.
  - **Minimal prior intervention**: Mechanical blocks apply only to hard safety/platform limits (path sandbox, reply quota, image size gate), always returning exact reasons and allowed paths; conversational choices stay with the model.
  - **Honest epistemology**: Events, receipts, and `wechat_status` report only verifiable facts (paths, dimensions, transcode/compression notes, latency); missing media or unavailable FFmpeg is explicitly stated rather than guessed.

---

## ⚙️ Configuration

Config section `worlds.wechat-claw`, organized into 5 groups in WebUI (TTS settings and keys live in the **TTS settings** drawer under **Connection and tools**):

| Group | Key | Default | Hot | Description |
| :--- | :--- | :--- | :---: | :--- |
| Messages and replies | `inboundTrigger` | `debounce` | ✅ | Delivery mode: `debounce` / `flush` / `preempt` / `interrupt` / `piggyback` |
| Messages and replies | `imageCaptionWindowSec` | `0` | ✅ | Hold window (`0–5` sec) to bundle follow-up text captions with pure images (`0` = off) |
| Messages and replies | `segmentEnabled` | `true` | ✅ | Split replies naturally by newline, periods, or expressive punctuation |
| Messages and replies | `segmentPace` / `segmentMaxParts` / `segmentMaxTotalSec` | `1` / `8` / `30` | ✅ | Typing pace multiplier (`0–10`), segment cap (max `8`), and total wait limit (sec) |
| Attachments | `receiveImages` / `receiveFiles` / `receiveVoices` / `receiveVideos` | `true` / `true` / `true` / `false` | ✅ | Inbound download toggles per media type |
| Attachments | `maxInboundMediaMb` | `20` | ✅ | Per-file inbound and outbound media size limit (MB) |
| Attachments | `inboxDir` / `sendExtraDirs` | blank / blank | ❌ / ✅ | Inbox path (defaults to `<workspace>/wechat-inbox`); extra sendable directories |
| Images and video | `imageMaxMb` / `imageMaxEdge` / `imageMaxCount` | `16` / `4096` / `10` | ✅ | Image delivery gate (MB, longest edge px, max count per delivery) |
| Images and video | `videoFrames` / `ffmpegSource` / `ffmpegProxyUrl` | `4` / `auto` / blank | ✅ / ❌ / ✅ | Video strip frames (`0–9`), FFmpeg source (`auto`/`path`/`off`), download proxy |
| WeChat network | `networkMode` / `proxyUrl` / `forceIpv4` | `inherit` / blank / `false` | ❌ | Network route (`inherit`/`direct`/`proxy`), proxy URL, force IPv4 |
| Debug | `nativeProgressEnabled` / `nativeVoiceEnabled` | `false` / `false` | ✅ | Experimental task progress cards and native SILK voice bubbles |

> **Custom UI translations**: Built-in Simplified Chinese and English ship in the package. For any other Cortico language (e.g. `ja`, `ko`, `fr`), place a flat JSON file at `<dataDir>/wechat-claw/locales/<lang>.json`—it survives upgrades and safely falls back per key on invalid JSON or placeholder mismatches.

---

## 🧰 Tools, Events & Local Verification

<details>
<summary>📋 Expand all 7 tools, 2 events, and local verification commands</summary>

### Exposed Tools (7)

| Tool | Tags | Purpose |
| :--- | :--- | :--- |
| `wechat_send` | `speak` | Reply to the bound WeChat user; auto-splits over 4000 chars with semantic splitting & LaTeX conversion |
| `wechat_send_image` | `speak` | Send a local image from an allowed directory with an optional caption |
| `wechat_send_file` | `speak` | Send a local file from an allowed directory (images/videos use native media types) |
| `wechat_send_voice` | `speak` | Send audio from workspace/inbox or a host `log:`/`mem:` blob (MP3 card by default, text fallback on failure) |
| `wechat_speak` | `speak` | Synthesize text via TTS and send to WeChat, falling back to the original text on failure |
| `wechat_status` | `read`, `snapshot` | Inspect connection status, allowed send paths, live Provider MIME support, latency, and attachment results |
| `wechat_events` | `read` | Query archived WeChat messages by event kind (`*` glob) and ISO 8601 time range |

### Pushed Events (2)

| Event `type` | Default trigger | Purpose |
| :--- | :--- | :--- |
| `wechat-claw.message` | `debounce` (hot-configurable) | Inbound 1:1 WeChat message with local media paths, native blobs, or video frame strips |
| `wechat-claw.link` | `flush` | Binding state change (bound, unbound, or session expired) |

### Local Verification Commands

```powershell
corepack pnpm install
corepack pnpm run verify        # Node + WebUI typecheck, full unit tests, hashed WebUI build

# Verify actual npm tarball manifest and content hashes
npm pack --ignore-scripts --pack-destination "$env:TEMP"
node scripts/check-release-package.mjs "$env:TEMP\cortico-world-wechat-claw-*.tgz"
```

From a matching Cortico checkout root:

```powershell
pnpm describe:extension <extension-dir>
pnpm check:extension <extension-dir>
```

</details>

<!-- 1. Adaptive four-pointed star divider -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/divider?mode=dark" />
    <img src="https://readme.sqnori.com/svg/divider?mode=light" alt="divider" width="100%" />
  </picture>
</p>

<!-- 2. Unnori Suite -->
<details>
<summary>✨ Unnori's Cortico Extension Suite</summary>

<!-- UNNORI-SUITE-EN:START -->
<p align="center">
  <a href="https://readme.sqnori.com/suite?lang=en&amp;from=cortico-world-wechat-claw">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/suite?current=cortico-world-wechat-claw&amp;mode=dark&amp;lang=en" />
      <img src="https://readme.sqnori.com/svg/suite?current=cortico-world-wechat-claw&amp;mode=light&amp;lang=en" alt="Unnori's Cortico Extension Suite (Live Directory)" width="100%" />
    </picture>
  </a>
</p>
<p align="center"><sub>Live cloud directory — click the card above to open clickable GitHub &amp; npm links at <a href="https://readme.sqnori.com/suite?lang=en&amp;from=cortico-world-wechat-claw">readme.sqnori.com/suite</a>.</sub></p>
<!-- UNNORI-SUITE-EN:END -->

</details>

<!-- 3. Random English studio note card -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/note/@wechat-claw?mode=dark&amp;lang=en" />
    <img src="https://readme.sqnori.com/note/@wechat-claw?mode=light&amp;lang=en" alt="Studio Note" />
  </picture>
</p>

<!-- 4. Custom OC visit counter -->
<p align="center">
  <img src="https://counter.sqnori.com/@Unnori.cortico-world-wechat-claw?length=5&amp;height=112&amp;gap=2&amp;hd=1" alt="Visits" />
</p>

<!-- 5. Collapsible tip jar -->
<!-- UNNORI-TIP-EN:START -->
<details>
<summary>☕ Buy the Little Fox a Milk Tea (Afdian, WeChat Tip &amp; Credits)</summary>

<p align="center">
  <em>"Support with a tip if you can, or just stop by and say hi—no pressure at all, wishing you good health!"</em><br/>
  <strong>Recommended for international users — Afdian:</strong> <a href="https://ifdian.net/a/nori-studio">ifdian.net/a/nori-studio</a> (supports custom amounts &amp; messages; ~6% platform fee, whereas WeChat Pay below has <strong>0% fee</strong>).
</p>

<p align="center">
  <img src="https://img.sqnori.com/2026/11/d2f19471e015c047bdeaf020ac6a3ea8.jpg" width="210" alt="WeChat Tip QR Code" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="https://img.sqnori.com/stickers/Nori_love.webp" width="196" alt="Nori Love Sticker (Artist: MihuaShi @十一飒)" />
</p>

<p align="center">
  <strong>WeChat Pay (0% platform fee, straight to personal wallet):</strong> supports custom amounts, <strong>anonymous tips</strong>, and optional messages.<br/>
  Want to be in the credits? Leave your preferred display name in the message — otherwise I'll keep you anonymous to respect your privacy.
</p>

<p align="center">
  <a href="https://readme.sqnori.com/sponsor?lang=en&amp;from=cortico-world-wechat-claw">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/credits?mode=dark&amp;lang=en" />
      <img src="https://readme.sqnori.com/svg/credits?mode=light&amp;lang=en" alt="Supporters &amp; Credits (Latest Only)" />
    </picture>
  </a>
</p>
<p align="center"><sub>Standalone sponsor &amp; full credits page: <a href="https://readme.sqnori.com/sponsor?lang=en&amp;from=cortico-world-wechat-claw">readme.sqnori.com/sponsor</a></sub></p>

<p align="center">
  <sub>
    Sticker artist: MihuaShi <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a> | Commissioner: @云纪 (Nori)<br/>
    Free for personal chat stickers; <strong>no AI training/generation, no claiming as your own OC, and no commercial use</strong>. See <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a> &amp; <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>.
  </sub>
</p>

</details>
<!-- UNNORI-TIP-EN:END -->

<!-- 6. Thank-you line + English Studio Crest -->
<p align="center">
  <img src="https://img.sqnori.com/stickers/Nori_sparkle.webp" width="56" align="middle" alt="Nori Sparkle" />
  &nbsp;If this extension helped you out, a Star or a quick note makes all three of us super happy!
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/crest?mode=dark&amp;lang=en" />
    <img src="https://readme.sqnori.com/svg/crest?mode=light&amp;lang=en" alt="Made with love by Nori, Yuni & Gemini" />
  </picture>
</p>

<p align="center">
  <sub>
    Commissioned Nori stickers (<code>Nori_*.webp</code>) by MihuaShi <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a> (commissioned by @云纪, see <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a>); bundled UI icons are licensed separately, and other decorative visuals are AI-generated (including fan-art adaptations)—see <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>. Code is MIT licensed; unofficial extension not affiliated with Tencent, WeChat, or Coopanion / Cortico.
  </sub>
</p>
