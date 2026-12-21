/**
 * 宿主优先 WebUI 轻辅助模块：
 * - 统一把本地「樱夜来信」双尺寸手绘图标（及 Phosphor 品牌图标兜底）装配进 ctx.ui.button 与徽标容器（零 innerHTML）；
 * - 同步宿主 --accent 相对亮度，自动在浅色/霓虹主题下切换 --on-accent 对比色。
 */
import type { WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import { svgIcon, type IconId } from './icons.ts';

/** 宿主语义状态档位（严格走宿主 --ok / --accent / --warn / --danger / --ink-soft）。 */
export type SemanticState = 'ok' | 'busy' | 'warn' | 'danger' | 'idle';

/** 仅用于非报错内容域徽标与顶部微胶带的克制点缀色调。 */
export type DomainAccent = 'mint' | 'sky' | 'lavender' | 'slate' | 'warn' | 'danger';

export function createIconBadge(
  doc: Document,
  id: IconId,
  accent: DomainAccent,
  size: 'lg' | 'md' = 'md',
): HTMLSpanElement {
  const wrap = doc.createElement('span');
  wrap.className = size === 'lg' ? 'un-wcc-crest' : 'un-wcc-glyph';
  wrap.dataset.accent = accent;
  wrap.setAttribute('aria-hidden', 'true');
  wrap.append(svgIcon(doc, id, size === 'lg' ? 22 : 19));
  return wrap;
}

export interface DecoratedButton {
  el: HTMLButtonElement;
  setLabel(text: string): void;
}

export function decorateButton(
  btn: HTMLButtonElement,
  iconId: IconId,
  label: string,
): DecoratedButton {
  const doc = btn.ownerDocument;
  const textSpan = doc.createElement('span');
  textSpan.className = 'un-wcc-btn-label';
  textSpan.textContent = label;
  btn.replaceChildren(svgIcon(doc, iconId, 15, 'un-wcc-btn-ico'), textSpan);
  return {
    el: btn,
    setLabel(next: string): void {
      if (textSpan.textContent !== next) textSpan.textContent = next;
    },
  };
}

function parseRgbChannels(raw: string): [number, number, number] | null {
  const value = raw.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const s = hex[1]!;
    if (s.length === 3) {
      return [
        Number.parseInt(s[0]! + s[0]!, 16),
        Number.parseInt(s[1]! + s[1]!, 16),
        Number.parseInt(s[2]! + s[2]!, 16),
      ];
    }
    return [
      Number.parseInt(s.slice(0, 2), 16),
      Number.parseInt(s.slice(2, 4), 16),
      Number.parseInt(s.slice(4, 6), 16),
    ];
  }
  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(value);
  if (!rgb) return null;
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * 读取当前宿主激活主题的 --accent 相对亮度：
 * 常规/深暖强调色保持纯白字；高亮度强调色（如 Mint/Navigator 深色或亮色形象衍生主题）自动切回 var(--on-accent)。
 */
export function applyHostAccentContrast(doc: Document, target: HTMLElement): void {
  const win = doc.defaultView;
  if (!win) return;
  const accent = win.getComputedStyle(doc.documentElement).getPropertyValue('--accent');
  const rgb = parseRgbChannels(accent);
  target.style.setProperty(
    '--un-wcc-on-accent',
    rgb && relativeLuminance(rgb) > 0.44 ? 'var(--on-accent, #111820)' : '#ffffff',
  );
}

export function observeHostAccentContrast(
  ctx: WebUiPanelContext,
  target: HTMLElement,
  disconnectWhenDetached = false,
): void {
  const doc = target.ownerDocument;
  applyHostAccentContrast(doc, target);
  if (typeof MutationObserver === 'undefined') return;
  const observer = new MutationObserver(() => {
    if (ctx.signal.aborted || (disconnectWhenDetached && !target.isConnected)) {
      observer.disconnect();
      return;
    }
    applyHostAccentContrast(doc, target);
  });
  observer.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ['data-color-mode', 'data-theme-scheme', 'style'],
  });
  ctx.own({ dispose: () => observer.disconnect() });
}
