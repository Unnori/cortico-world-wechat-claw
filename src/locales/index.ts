import { isLanguage, type Language } from 'cortico/core/language.ts';
import zh from './zh.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { createI18n, formatMessage, type OptionalLocaleMap } from './i18n-kit.ts';

export type WechatLocaleDict = typeof zh;
export type WechatLocaleKey = keyof WechatLocaleDict & string;

/** 其余 9 语种代码层预留挂点（社区 PR 可直接补充，缺键由 Cortico pick() 自动回退）。 */
const EXTRA_LOCALES: OptionalLocaleMap<WechatLocaleDict> = {};

export const DEFAULT_I18N = createI18n<WechatLocaleDict>({
  extensionId: 'cortico-world-wechat-claw',
  zh,
  en,
  extra: EXTRA_LOCALES,
});

export function createWechatI18n(opts?: {
  overrideDir?: () => string | null | undefined;
  onWarn?: (message: string) => void;
}) {
  return createI18n<WechatLocaleDict>({
    extensionId: 'cortico-world-wechat-claw',
    zh,
    en,
    extra: EXTRA_LOCALES,
    overrideDir: opts?.overrideDir,
    onWarn: opts?.onWarn,
  });
}

export function normalizeLang(language: string | undefined): Language {
  return isLanguage(language) ? language : 'zh';
}

export { zh, en, formatMessage };
