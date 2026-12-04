/**
 * 浏览器侧轻量 i18n 助手（零运行时 cortico/* 或 node:* 依赖）。
 *
 * 内置 zh / en 基线与服务端 src/locales/{zh,en}.json 同源，
 * 并可叠加服务端已过 5 道护栏清洗的 localeOverlay 扁平字典。
 */
import zh from '../locales/zh.json' with { type: 'json' };
import en from '../locales/en.json' with { type: 'json' };

export type PanelLocaleKey = keyof typeof zh & string;
export type PanelDict = Record<PanelLocaleKey, string>;

const PLACEHOLDER_RE = /\{([A-Za-z0-9_.-]+)\}/g;

export interface ClientI18n {
  t(key: PanelLocaleKey, vars?: Readonly<Record<string, string | number>>): string;
  applyOverlay(overlay?: Readonly<Record<string, string>>): boolean;
}

export function createClientI18n(language: string): ClientI18n {
  const base: PanelDict = language === 'zh' || language === 'zh-Hant' ? { ...zh } : { ...en };
  let active: PanelDict = base;
  let lastOverlaySig = '';

  const t = (key: PanelLocaleKey, vars?: Readonly<Record<string, string | number>>): string => {
    const template = active[key] ?? base[key] ?? key;
    if (!vars) return template;
    return template.replace(PLACEHOLDER_RE, (raw, name: string) => {
      if (!Object.prototype.hasOwnProperty.call(vars, name)) return raw;
      const val = vars[name];
      return val === undefined || val === null ? raw : String(val);
    });
  };

  const applyOverlay = (overlay?: Readonly<Record<string, string>>): boolean => {
    if (!overlay || typeof overlay !== 'object') {
      if (!lastOverlaySig) return false;
      lastOverlaySig = '';
      active = base;
      return true;
    }
    const sig = JSON.stringify(overlay);
    if (sig === lastOverlaySig) return false;
    lastOverlaySig = sig;
    const merged: Record<string, string> = { ...base };
    for (const [k, v] of Object.entries(overlay)) {
      if (Object.prototype.hasOwnProperty.call(base, k) && typeof v === 'string' && v.trim()) {
        merged[k] = v;
      }
    }
    active = merged as PanelDict;
    return true;
  };

  return { t, applyOverlay };
}
