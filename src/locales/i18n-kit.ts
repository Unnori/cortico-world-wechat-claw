/**
 * Unnori 多语言运行时与安全用户覆写工具包（i18n-kit）
 *
 * 1. 简体中文（`zh`）为单一主源表，官方维护英语（`en`）；
 * 2. 代码层按 Cortico `LANGUAGES`（11 语种）预留其余 9 种可选挂点，缺失键由官方 `pick()` 自动回退；
 * 3. 用户侧 AI 翻译写入包外持久目录 `<dataDir>/wechat-claw/locales/<lang>.json`，扩展升级永不覆盖；
 * 4. 5 道运行时护栏：文件名白名单、体积与坏 JSON 容错、键白名单与防原型污染、非空字符串过滤、`{placeholder}` 占位符一致性逐键校验。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  baseLanguage,
  isLanguage,
  LANGUAGES,
  pick,
  type Language,
  type LanguageTable,
  type OptionalLanguage,
} from 'cortico/core/language.ts';

export type LocaleDict = Readonly<Record<string, string>>;
export type PartialLocaleDict<T extends LocaleDict> = Partial<T>;
export type OptionalLocaleMap<T extends LocaleDict> = Partial<Record<OptionalLanguage, Partial<T>>>;

export interface CreateI18nOptions<T extends LocaleDict> {
  extensionId: string;
  zh: T;
  en: T;
  extra?: OptionalLocaleMap<T>;
  overrideDir?: () => string | null | undefined;
  maxFileBytes?: number;
  onWarn?: (message: string) => void;
}

export interface LocaleTemplate {
  _meta: {
    schemaVersion: 1;
    extension: string;
    language: Language;
    sourceLanguage: 'zh';
    fallbackLanguage: 'zh' | 'en';
    supportedLanguages: readonly Language[];
    rules: string;
  };
  [key: string]: unknown;
}

const DEFAULT_MAX_FILE_BYTES = 256 * 1024;
const PLACEHOLDER_RE = /\{([A-Za-z0-9_.-]+)\}/g;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype', '_meta']);

export function extractPlaceholders(template: string): Set<string> | null {
  const vars = new Set<string>();
  let depth = 0;
  for (let i = 0; i < template.length; i++) {
    const ch = template[i];
    if (ch === '{') {
      if (depth > 0) return null;
      depth++;
    } else if (ch === '}') {
      if (depth === 0) return null;
      depth--;
    }
  }
  if (depth !== 0) return null;
  PLACEHOLDER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PLACEHOLDER_RE.exec(template)) !== null) {
    vars.add(match[1]);
  }
  return vars;
}

function samePlaceholderSet(a: Set<string> | null, b: Set<string> | null): boolean {
  if (!a || !b || a.size !== b.size) return false;
  for (const key of a) {
    if (!b.has(key)) return false;
  }
  return true;
}

export function formatMessage(
  template: string,
  vars?: Readonly<Record<string, string | number>>,
): string {
  if (!vars) return template;
  return template.replace(PLACEHOLDER_RE, (raw, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(vars, name)) return raw;
    const val = vars[name];
    return val === undefined || val === null ? raw : String(val);
  });
}

export function validateLocaleParity<T extends LocaleDict>(
  zh: T,
  en: T,
): { ok: boolean; missingInEn: string[]; extraInEn: string[]; placeholderMismatches: string[] } {
  const zhKeys = new Set(Object.keys(zh));
  const enKeys = new Set(Object.keys(en));
  const missingInEn = [...zhKeys].filter((k) => !enKeys.has(k));
  const extraInEn = [...enKeys].filter((k) => !zhKeys.has(k));
  const placeholderMismatches: string[] = [];

  for (const key of zhKeys) {
    if (!enKeys.has(key)) continue;
    const zhVars = extractPlaceholders(zh[key]);
    const enVars = extractPlaceholders(en[key]);
    if (!samePlaceholderSet(zhVars, enVars)) {
      placeholderMismatches.push(key);
    }
  }

  return {
    ok: missingInEn.length === 0 && extraInEn.length === 0 && placeholderMismatches.length === 0,
    missingInEn,
    extraInEn,
    placeholderMismatches,
  };
}

export function buildLocaleTemplate<T extends LocaleDict>(
  extensionId: string,
  zh: T,
  targetLanguage: Language,
): LocaleTemplate {
  const out: LocaleTemplate = {
    _meta: {
      schemaVersion: 1,
      extension: extensionId,
      language: targetLanguage,
      sourceLanguage: 'zh',
      fallbackLanguage: baseLanguage(targetLanguage),
      supportedLanguages: LANGUAGES,
      rules:
        '仅翻译字符串值；严禁改动或删除键名；严禁增删或改写 {var} 占位符；留空字符串 "" 将自动回退官方默认语言（zh-Hant 回退 zh，其余回退 en）。',
    },
  };
  for (const key of Object.keys(zh)) {
    out[key] = '';
  }
  return out;
}

export function createI18n<T extends LocaleDict>(options: CreateI18nOptions<T>) {
  const { extensionId, zh, en, extra, overrideDir, onWarn } = options;
  const maxBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const allowedKeys = new Set(Object.keys(zh));
  const expectedPlaceholders = new Map<string, Set<string> | null>();
  for (const key of allowedKeys) {
    expectedPlaceholders.set(key, extractPlaceholders(zh[key]));
  }

  const table = {
    zh,
    en,
    ...(extra ?? {}),
  } as unknown as LanguageTable<T>;

  const fileCache = new Map<string, { sig: string; dict: PartialLocaleDict<T> }>();
  const warnedSigs = new Set<string>();

  const warnOnce = (sig: string, msg: string): void => {
    if (!onWarn || warnedSigs.has(sig)) return;
    warnedSigs.add(sig);
    onWarn(msg);
  };

  function loadOverlay(language: Language): PartialLocaleDict<T> | null {
    if (!isLanguage(language) || !overrideDir) return null;
    const dir = overrideDir();
    if (!dir) return null;

    const filePath = join(dir, `${language}.json`);
    if (!existsSync(filePath)) {
      fileCache.delete(filePath);
      return null;
    }

    let sig = '';
    try {
      const st = statSync(filePath);
      if (!st.isFile() || st.size <= 0) return null;
      if (st.size > maxBytes) {
        warnOnce(`${filePath}:size:${st.size}`, `[i18n] Skip ${filePath}: exceeds ${maxBytes} bytes`);
        return null;
      }
      sig = `${st.mtimeMs}:${st.size}`;
      const cached = fileCache.get(filePath);
      if (cached && cached.sig === sig) return cached.dict;

      const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        warnOnce(`${filePath}:shape:${sig}`, `[i18n] Ignore ${filePath}: top-level JSON must be a plain object`);
        return null;
      }

      const sanitized: Record<string, string> = Object.create(null) as Record<string, string>;
      let rejectedPlaceholders = 0;
      for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key) || !allowedKeys.has(key)) continue;
        if (typeof val !== 'string' || val.trim().length === 0) continue;
        const expected = expectedPlaceholders.get(key) ?? null;
        const actual = extractPlaceholders(val);
        if (!samePlaceholderSet(expected, actual)) {
          rejectedPlaceholders++;
          continue;
        }
        sanitized[key] = val;
      }

      if (rejectedPlaceholders > 0) {
        warnOnce(
          `${filePath}:ph:${sig}`,
          `[i18n] ${filePath}: ${rejectedPlaceholders} key(s) fell back due to placeholder mismatch`,
        );
      }

      const dict = { ...sanitized } as PartialLocaleDict<T>;
      fileCache.set(filePath, { sig, dict });
      return dict;
    } catch (err) {
      warnOnce(
        `${filePath}:err:${sig}`,
        `[i18n] Ignore invalid locale file ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  function resolve(language: Language): T {
    const safeLang: Language = isLanguage(language) ? language : 'zh';
    const builtin = pick(safeLang, table);
    const overlay = loadOverlay(safeLang);
    if (!overlay || Object.keys(overlay).length === 0) return builtin;
    return { ...builtin, ...overlay };
  }

  function clientOverlay(language: Language, keyPrefix?: string): Record<string, string> | undefined {
    const safeLang: Language = isLanguage(language) ? language : 'zh';
    const overlay = loadOverlay(safeLang);
    if (!overlay) return undefined;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(overlay)) {
      if (v === undefined) continue;
      if (keyPrefix && !k.startsWith(keyPrefix)) continue;
      out[k] = v;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }

  function t<K extends keyof T & string>(
    language: Language,
    key: K,
    vars?: Readonly<Record<string, string | number>>,
  ): string {
    return formatMessage(resolve(language)[key], vars);
  }

  function template(targetLanguage: Language): LocaleTemplate {
    return buildLocaleTemplate(extensionId, zh, targetLanguage);
  }

  return { resolve, t, format: formatMessage, loadOverlay, clientOverlay, template };
}
