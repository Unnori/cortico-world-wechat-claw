import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { estimateTokens } from 'cortico/core/util.ts';
import type { EventEnvelope, Logger, WorldHost } from 'cortico/core/types.ts';

import { WECHAT_CLAW_DEFAULTS, wechatClawConfigGroups, wechatClawText } from '../src/config.ts';
import { createWechatI18n, en, zh } from '../src/locales/index.ts';
import { validateLocaleParity } from '../src/locales/i18n-kit.ts';
import { WechatClawWorld } from '../src/world.ts';
import { startFakeServer, type FakeServer } from './helpers/fake-server.ts';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

const silentLog: Logger = {
  trace: () => {},
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
  emit: () => {},
  child: () => silentLog,
};

function makeFakeHost(): WorldHost {
  const events: EventEnvelope[] = [];
  return {
    log: silentLog,
    pushEvent: async (e: Parameters<WorldHost['pushEvent']>[0]) => {
      const env = { ...e, cursor: events.length + 1, origin: e.origin ?? 'external', contextDelivery: 'deliver' } as EventEnvelope;
      events.push(env);
      return env;
    },
    pushDeferred: () => {},
    pushCandidate: async () => { throw new Error('unused'); },
    blob: () => undefined,
    modelFacts: {
      model: () => 'test-model',
      accepts: () => true,
    },
    store: {
      range: () => [],
      latest: () => undefined,
      count: () => 0,
    } as unknown as WorldHost['store'],
  } as unknown as WorldHost;
}

describe('i18n 门禁与包外持久翻译护栏', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
  });

  it('zh.json 与 en.json 键集和 {var} 占位符 100% 对齐', () => {
    expect(validateLocaleParity(zh, en)).toEqual({
      ok: true,
      missingInEn: [],
      extraInEn: [],
      placeholderMismatches: [],
    });
  });

  it('非中文语种按 Cortico 约定回退到英文，zh-Hant 回退到中文', () => {
    expect(wechatClawText('ja').panelTitle).toBe('Connection and tools');
    expect(wechatClawText('fr').statusConnected).toBe('connected');
    expect(wechatClawText('zh-Hant').panelTitle).toBe('连接与工具');

    const enGroups = wechatClawConfigGroups('en');
    expect(enGroups[0]?.schema.title).toBe('Messages and replies');
    expect(enGroups[0]?.schema.properties['worlds.wechat-claw.segmentEnabled']?.title).toBe('Split replies by sentence');
    expect(enGroups[0]?.schema.properties['worlds.wechat-claw.segmentEnabled']?.['x-hot']).toBe(true);
  });

  it('包外持久目录用户翻译支持热加载、空槽回退、错占位符单键回退与坏 JSON 降级', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wcc-i18n-'));
    dirs.push(dir);
    const warnings: string[] = [];
    const i18n = createWechatI18n({ overrideDir: () => dir, onWarn: (m) => warnings.push(m) });

    // 正常覆写 + 空串回退 + 占位符错误单键回退 + 未知键忽略
    writeFileSync(join(dir, 'ja.json'), JSON.stringify({
      _meta: { note: 'ignored' },
      'ui.panelTitle': '接続とツール',
      'panel.binding.sheet': 'WeChat バインド',
      'panel.binding.account': 'アカウント：{badVar}', // 错占位符，应单键回退到 en
      'panel.binding.desc': '', // 空槽位，应回退到 en
      'legacy.removedKey': 'ignored',
    }), 'utf8');

    const ja = i18n.resolve('ja');
    expect(ja['ui.panelTitle']).toBe('接続とツール');
    expect(ja['panel.binding.sheet']).toBe('WeChat バインド');
    expect(ja['panel.binding.account']).toBe(en['panel.binding.account']);
    expect(ja['panel.binding.desc']).toBe(en['panel.binding.desc']);
    expect(warnings.some((w) => w.includes('placeholder mismatch'))).toBe(true);

    const overlay = i18n.clientOverlay('ja', 'panel.');
    expect(overlay).toEqual({ 'panel.binding.sheet': 'WeChat バインド' });

    // 损坏 JSON 自动降级到内置英文
    writeFileSync(join(dir, 'ko.json'), '{ invalid json', 'utf8');
    expect(i18n.resolve('ko')['ui.panelTitle']).toBe(en['ui.panelTitle']);
    expect(warnings.some((w) => w.includes('invalid locale file'))).toBe(true);
  });
});

describe('本次扫描修复项与存储声明回归验证', () => {
  const dirs: string[] = [];
  let server: FakeServer | null = null;

  afterEach(async () => {
    if (server) {
      await server.close();
      server = null;
    }
    while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
  });

  it('videoFrames 缺省或非数字时 ffmpeg-state 返回 0 而非 NaN', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wcc-frames-'));
    dirs.push(dir);
    const cfg = { ...WECHAT_CLAW_DEFAULTS, videoFrames: undefined as unknown as number };
    const world = new WechatClawWorld({ cfg, botDir: dir, dataDir: dir, timezone: 'Asia/Shanghai' });
    const state = await world.webUi('zh').invoke!('binding', 'ffmpeg-state', []) as Record<string, unknown>;
    expect(state.framesWanted).toBe(0);
  });

  it('扫码进行中点击重新生成（start(true)）会真正拉取新二维码', async () => {
    const srv = await startFakeServer({ qrStatuses: ['wait', 'wait', 'wait'] });
    server = srv;
    const dir = mkdtempSync(join(tmpdir(), 'wcc-qr-'));
    dirs.push(dir);
    const world = new WechatClawWorld({
      cfg: { ...WECHAT_CLAW_DEFAULTS },
      botDir: dir,
      dataDir: dir,
      timezone: 'Asia/Shanghai',
      endpoints: { apiBaseUrl: srv.baseUrl, cdnBaseUrl: `${srv.baseUrl}/cdn` },
    });
    await world.start(makeFakeHost());
    try {
      const invoke = world.webUi('zh').invoke!;
      await invoke('binding', 'start', []);
      await vi.waitFor(() => {
        expect(srv.requests.filter((r) => r.path.endsWith('/get_bot_qrcode'))).toHaveLength(1);
      }, { timeout: 3000 });

      // 传 true 强制刷新二维码
      await invoke('binding', 'start', [true]);
      await vi.waitFor(() => {
        expect(srv.requests.filter((r) => r.path.endsWith('/get_bot_qrcode'))).toHaveLength(2);
      }, { timeout: 3000 });

      await invoke('binding', 'cancel', []);
    } finally {
      await world.stop();
    }
  });

  it('webUi().storage 完整申报全部落盘项，清理缓存和凭据均绝不删除用户 locales/', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wcc-storage-'));
    dirs.push(dir);
    const world = new WechatClawWorld({ cfg: { ...WECHAT_CLAW_DEFAULTS }, botDir: dir, dataDir: dir, timezone: 'Asia/Shanghai' });
    await world.start(makeFakeHost());
    try {
      const localesDir = join(dir, 'wechat-claw', 'locales');
      mkdirSync(localesDir, { recursive: true });
      const jaFile = join(localesDir, 'ja.json');
      writeFileSync(jaFile, JSON.stringify({ 'panel.binding.sheet': 'WeChat 接続' }), 'utf8');

      const derivedPath = join(dir, 'workspace', 'wechat-inbox', '.derived', 'fitted');
      mkdirSync(derivedPath, { recursive: true });
      writeFileSync(join(derivedPath, 'sample.jpg'), Buffer.alloc(2048));

      const quoteFile = join(dir, 'wechat-claw', 'quote-index.json');
      writeFileSync(quoteFile, '[]', 'utf8');

      const decl = world.webUi('ja');
      const parts = decl.storage ?? [];
      expect(parts.map((p) => p.key)).toEqual(['derived-cache', 'quote-index', 'ffmpeg-bin', 'credentials']);
      expect(parts.find((p) => p.key === 'credentials')?.danger).toBe(true);

      // 透传给面板的 localeOverlay 生效
      const state = await decl.invoke!('binding', 'state', []) as { localeOverlay?: Record<string, string> };
      expect(state.localeOverlay).toEqual({ 'panel.binding.sheet': 'WeChat 接続' });

      // 清理派生缓存与引用索引
      const derived = parts.find((p) => p.key === 'derived-cache')!;
      expect(derived.stat()).toContain('1');
      const clearedDerived = await derived.clear();
      expect(clearedDerived).toContain('1');
      expect(await derived.clear()).toContain('already empty');

      const quotes = parts.find((p) => p.key === 'quote-index')!;
      await quotes.clear();
      expect(existsSync(quoteFile)).toBe(false);

      // 清理凭据也绝不碰用户翻译目录
      const creds = parts.find((p) => p.key === 'credentials')!;
      await creds.clear();
      expect(existsSync(jaFile)).toBe(true);
    } finally {
      await world.stop();
    }
  });
});

describe('Prompt 预算与 WebUI 内容哈希产物校验', () => {
  it('ENV_PROMPT.md 在标准档预算内且与 describe.json 零漂移、无禁词', () => {
    const prompt = readFileSync(join(ROOT, 'src', 'ENV_PROMPT.md'), 'utf8');
    const desc = JSON.parse(readFileSync(join(ROOT, 'describe.json'), 'utf8')) as {
      prompts: Array<{ content: string }>;
    };
    expect(estimateTokens(prompt)).toBeLessThanOrEqual(350);
    expect(desc.prompts[0]?.content.replace(/\r\n?/g, '\n').trim()).toBe(prompt.replace(/\r\n?/g, '\n').trim());
    expect(prompt).not.toMatch(/主人|告诉大肥鱼|让大肥鱼|pet_say|wecom_send/);
  });

  it('package.json 声明的 WebUI JS/CSS 为 12 位 SHA-256 哈希命名且零运行时 cortico/* import', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      files?: string[];
      cortico: { webUiClient: string; webUiStyle: string };
    };
    for (const rel of [pkg.cortico.webUiClient, pkg.cortico.webUiStyle]) {
      const m = /^dist\/webui-([a-f0-9]{12})\.(?:js|css)$/.exec(rel);
      expect(m, `Expected hashed filename, got ${rel}`).not.toBeNull();
      const full = join(ROOT, rel);
      expect(existsSync(full)).toBe(true);
      const raw = readFileSync(full, 'utf8').replace(/\r\n?/g, '\n');
      const hash = createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 12);
      expect(hash).toBe(m![1]);
      if (rel.endsWith('.js')) {
        expect(raw).not.toMatch(/\bfrom\s*['"]cortico(?:\/|['"])/);
        expect(raw).not.toMatch(/\bdocument\.body\b/);
      }
    }
    expect(existsSync(join(ROOT, 'assets', 'icons', 'phosphor', 'LICENSE.txt'))).toBe(true);
    expect(pkg.files ?? []).toContain('assets/icons/phosphor');
  });
});
