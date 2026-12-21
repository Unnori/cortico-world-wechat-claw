/**
 * 「连接与工具」面板。
 *
 * 遵循 Unnori 宿主优先与轻融合规范：
 * - 壳层、按钮原语与状态语义色（--ok / --warn / --danger / --accent）全面追随宿主主题；
 * - 功能矢量图标采用「樱夜来信」双尺寸手绘子集（wechat-logo 走 Phosphor 品牌图标兜底），纯 createElementNS + currentColor；
 * - 全部监听带 { signal: ctx.signal }，异步操作防连点并携带请求序号守卫，避免过期轮询覆盖新状态；
 * - 支持服务端透传的外部持久用户翻译 localeOverlay。
 */
import type { WebUiPanelContext, WebUiClientBundle } from 'cortico/web/shared/client-panel.ts';

import { createClientI18n } from './i18n.ts';
import { svgIcon, type IconId } from './icons.ts';
import {
  createIconBadge,
  decorateButton,
  observeHostAccentContrast,
  type DomainAccent,
  type SemanticState,
} from './ui-kit.ts';
import { mountFfmpeg } from './ffmpeg.ts';
import { mountTts } from './tts.ts';
import './style.css';

interface BindingState {
  bound: boolean;
  connected: boolean;
  status: string;
  networkMode?: string;
  networkProblem?: string;
  accountId: string;
  userId: string;
  lastMessageAt: string;
  lastMessageLocal: string;
  lastError: string;
  contextTokens?: number;
  qrDataUrl: string;
  qrUrl: string;
  loginError: string;
  verifyRequired: boolean;
  localeOverlay?: Record<string, string>;
}

async function mountBinding(ctx: WebUiPanelContext): Promise<void> {
  const i18n = createClientI18n(ctx.language);
  const { ui } = ctx;
  const doc = ctx.root.ownerDocument;

  const root = ui.h('div', 'un-wcc-root');
  ctx.root.append(root);
  observeHostAccentContrast(ctx, root);

  // 顶部 Masthead 与微信绑定主卡
  const heroCard = ui.h('section', 'un-wcc-card un-wcc-hero');
  heroCard.dataset.accent = 'slate';

  const heroHead = ui.h('div', 'un-wcc-hero-head');
  const brand = ui.h('div', 'un-wcc-brand');
  const crest = createIconBadge(doc, 'wechat-logo', 'slate', 'lg');
  const head = ui.h('div', 'un-wcc-head');
  const titleRow = ui.h('div', 'un-wcc-title-row');
  const titleEl = ui.h('h3', 'un-wcc-hero-title', i18n.t('panel.binding.sheet'));
  const statusPill = ui.h('span', 'un-wcc-pill', i18n.t('panel.binding.loading'));
  statusPill.dataset.state = 'idle';
  statusPill.setAttribute('role', 'status');
  const accountChip = ui.h('span', 'un-wcc-id-chip un-wcc-tabular');
  accountChip.style.display = 'none';
  titleRow.append(titleEl, statusPill, accountChip);

  const descEl = ui.h('p', 'un-wcc-desc', i18n.t('panel.binding.desc'));
  head.append(titleRow, descEl);
  brand.append(crest, head);

  const actions = ui.h('div', 'un-wcc-actions');
  const generateBtn = decorateButton(
    ui.button(i18n.t('panel.binding.generate'), { variant: 'primary', size: 'sm' }),
    'nori-qr',
    i18n.t('panel.binding.generate'),
  );
  const cancelBtn = decorateButton(
    ui.button(i18n.t('panel.binding.cancel'), { size: 'sm' }),
    'nori-ring-cross',
    i18n.t('panel.binding.cancel'),
  );
  const reconnectBtn = decorateButton(
    ui.button(i18n.t('panel.binding.reconnect'), { size: 'sm' }),
    'nori-petal-refresh',
    i18n.t('panel.binding.reconnect'),
  );
  const unbindBtn = decorateButton(
    ui.button(i18n.t('panel.binding.unbind'), { variant: 'danger', size: 'sm' }),
    'nori-unlink',
    i18n.t('panel.binding.unbind'),
  );
  cancelBtn.el.style.display = 'none';
  reconnectBtn.el.style.display = 'none';
  unbindBtn.el.style.display = 'none';
  actions.append(generateBtn.el, cancelBtn.el, reconnectBtn.el, unbindBtn.el);
  heroHead.append(brand, actions);

  const divider = ui.h('hr', 'un-wcc-divider');

  // 三列内嵌读数格：最近消息 / 网络出口 / 可用会话槽（等宽数字 + 樱夜来信 mini 光学稿）
  const statGrid = ui.h('div', 'un-wcc-stat-grid');
  const mkStat = (
    labelKey: 'panel.binding.lastMsg' | 'panel.binding.network' | 'panel.binding.replySlots',
    iconId: IconId,
  ) => {
    const tile = ui.h('div', 'un-wcc-stat-tile');
    const kWrap = ui.h('span', 'un-wcc-stat-label');
    const kText = ui.h('span', '', i18n.t(labelKey));
    kWrap.append(svgIcon(doc, iconId, 14, 'un-wcc-mini-ico'), kText);
    const v = ui.h('span', 'un-wcc-stat-value un-wcc-tabular', '—');
    tile.append(kWrap, v);
    statGrid.append(tile);
    return { tile, kText, v };
  };
  const lastStat = mkStat('panel.binding.lastMsg', 'nori-star-clock');
  const netStat = mkStat('panel.binding.network', 'nori-globe');
  const slotsStat = mkStat('panel.binding.replySlots', 'nori-stack');

  const errorBanner = ui.h('div', 'un-wcc-alert');
  errorBanner.setAttribute('role', 'status');
  errorBanner.style.display = 'none';
  const errorText = ui.h('span', 'un-wcc-alert-text');
  errorBanner.append(svgIcon(doc, 'nori-star-warning', 16, 'un-wcc-alert-ico'), errorText);

  // 二维码扫码舞台（未绑定且有图时展示）
  const qrStage = ui.h('div', 'un-wcc-qr-stage');
  qrStage.style.display = 'none';
  const qrFrame = ui.h('div', 'un-wcc-qr-frame');
  const qrImage = ui.h('img', 'un-wcc-qr-img');
  qrImage.alt = i18n.t('panel.binding.sheet');
  qrFrame.append(qrImage);

  const linkRow = ui.rowbar();
  linkRow.style.display = 'none';
  const linkLabel = ui.h('span', 'un-wcc-detail', i18n.t('panel.binding.openLink'));
  const linkCopy = ui.copyButton(() => currentState.qrUrl ?? '', {
    label: i18n.t('panel.binding.copy'),
    okText: i18n.t('panel.binding.copied'),
  });
  linkRow.append(linkLabel, linkCopy);
  qrStage.append(qrFrame, linkRow);

  // 验证码区（仅服务端要求时显示）
  const verifyBox = ui.h('div', 'un-wcc-verify-box');
  verifyBox.style.display = 'none';
  const verifyInput = ui.input({ type: 'text', placeholder: i18n.t('panel.binding.verifyPlaceholder') });
  const verifyField = ui.field(i18n.t('panel.binding.verifyLabel'), verifyInput);
  const verifyButton = ui.button(i18n.t('panel.binding.verifySubmit'), { variant: 'primary', size: 'sm' });
  verifyBox.append(verifyField, verifyButton);

  heroCard.append(heroHead, divider, statGrid, errorBanner, qrStage, verifyBox);

  // 下方双列独立工具卡网格
  const toolsGrid = ui.h('div', 'un-wcc-grid');
  root.append(heroCard, toolsGrid);

  let currentState: BindingState = {
    bound: false,
    connected: false,
    status: 'unbound',
    networkMode: 'inherit',
    networkProblem: '',
    accountId: '',
    userId: '',
    lastMessageAt: '',
    lastMessageLocal: '',
    lastError: '',
    contextTokens: 0,
    qrDataUrl: '',
    qrUrl: '',
    loginError: '',
    verifyRequired: false,
  };

  let ffmpegHandle: { repaint(): void } | null = null;
  let ttsHandle: { repaint(): void } | null = null;

  const refreshStaticCopy = (): void => {
    titleEl.textContent = i18n.t('panel.binding.sheet');
    descEl.textContent = i18n.t('panel.binding.desc');
    qrImage.alt = i18n.t('panel.binding.sheet');
    lastStat.kText.textContent = i18n.t('panel.binding.lastMsg');
    netStat.kText.textContent = i18n.t('panel.binding.network');
    slotsStat.kText.textContent = i18n.t('panel.binding.replySlots');
    linkLabel.textContent = i18n.t('panel.binding.openLink');
    linkCopy.textContent = i18n.t('panel.binding.copy');
    verifyInput.placeholder = i18n.t('panel.binding.verifyPlaceholder');
    verifyButton.textContent = i18n.t('panel.binding.verifySubmit');
    cancelBtn.setLabel(i18n.t('panel.binding.cancel'));
    reconnectBtn.setLabel(i18n.t('panel.binding.reconnect'));
    unbindBtn.setLabel(i18n.t('panel.binding.unbind'));
    ffmpegHandle?.repaint();
    ttsHandle?.repaint();
  };

  const networkLabel = (mode?: string): string => {
    if (mode === 'direct') return i18n.t('panel.binding.netDirect');
    if (mode === 'proxy') return i18n.t('panel.binding.netProxy');
    return i18n.t('panel.binding.netInherit');
  };

  const paint = (next: BindingState): void => {
    if (next.localeOverlay && i18n.applyOverlay(next.localeOverlay)) {
      refreshStaticCopy();
    }
    currentState = next;

    const problem = next.loginError || (!next.connected ? next.lastError : '');
    let pillState: SemanticState = 'idle';
    let cardAccent: DomainAccent = 'slate';
    let statusText = i18n.t('panel.binding.unbound');
    if (next.connected) {
      pillState = 'ok';
      cardAccent = 'mint';
      statusText = i18n.t('panel.binding.connected');
    } else if (problem) {
      pillState = 'danger';
      cardAccent = 'danger';
      statusText = i18n.t('panel.binding.error');
    } else if (next.verifyRequired) {
      pillState = 'warn';
      cardAccent = 'warn';
      statusText = i18n.t('panel.binding.binding');
    } else if (next.status === 'binding') {
      pillState = 'busy';
      cardAccent = 'lavender';
      statusText = i18n.t('panel.binding.binding');
    } else if (next.bound) {
      pillState = 'busy';
      cardAccent = 'sky';
      statusText = i18n.t('panel.binding.connecting');
    }

    if (statusPill.textContent !== statusText) statusPill.textContent = statusText;
    statusPill.dataset.state = pillState;
    crest.dataset.accent = cardAccent;
    heroCard.dataset.accent = cardAccent;

    const rawWho = next.userId || next.accountId;
    const who = shortId(rawWho);
    accountChip.textContent = next.bound && who ? i18n.t('panel.binding.account', { who }) : '';
    accountChip.style.display = next.bound && who ? '' : 'none';
    if (rawWho) accountChip.title = rawWho;
    else accountChip.removeAttribute('title');

    const stamp = next.lastMessageLocal || (next.lastMessageAt ? next.lastMessageAt.replace('T', ' ').slice(0, 19) : '');
    lastStat.v.textContent = next.bound ? (stamp || i18n.t('panel.binding.noMessage')) : '—';

    netStat.v.textContent = next.networkProblem ? `${networkLabel(next.networkMode)} !` : networkLabel(next.networkMode);
    netStat.tile.dataset.warn = next.networkProblem ? 'true' : 'false';
    if (next.networkProblem) netStat.tile.title = next.networkProblem;
    else netStat.tile.removeAttribute('title');

    const slotCount = typeof next.contextTokens === 'number' ? next.contextTokens : 0;
    slotsStat.v.textContent = next.bound ? i18n.t('panel.binding.slotsCount', { count: slotCount }) : '—';

    if (errorText.textContent !== problem) errorText.textContent = problem;
    errorBanner.style.display = problem ? '' : 'none';

    const showQr = Boolean(next.qrDataUrl) && !next.bound;
    const showLink = Boolean(next.qrUrl) && !next.bound;
    qrStage.style.display = showQr || showLink ? '' : 'none';
    qrFrame.style.display = showQr ? '' : 'none';
    if (showQr && qrImage.src !== next.qrDataUrl) qrImage.src = next.qrDataUrl;
    linkRow.style.display = showLink ? '' : 'none';

    verifyBox.style.display = next.verifyRequired ? '' : 'none';

    const binding = next.status === 'binding' || Boolean(next.qrDataUrl);
    generateBtn.setLabel(binding ? i18n.t('panel.binding.refresh') : i18n.t('panel.binding.generate'));
    generateBtn.el.style.display = next.bound ? 'none' : '';
    cancelBtn.el.style.display = binding && !next.bound ? '' : 'none';
    reconnectBtn.el.style.display = next.bound ? '' : 'none';
    unbindBtn.el.style.display = next.bound ? '' : 'none';
  };

  let polling = false;
  let stateSeq = 0;
  const readState = async (): Promise<void> => {
    if (polling || ctx.signal.aborted) return;
    polling = true;
    const seq = ++stateSeq;
    try {
      const next = await ctx.invoke<BindingState>('state');
      if (!ctx.signal.aborted && seq === stateSeq) paint(next);
    } catch (err) {
      if (ctx.signal.aborted || seq !== stateSeq) return;
      statusPill.textContent = i18n.t('panel.binding.error');
      statusPill.dataset.state = 'danger';
      crest.dataset.accent = 'danger';
      heroCard.dataset.accent = 'danger';
      errorText.textContent = err instanceof Error ? err.message : String(err);
      errorBanner.style.display = '';
    } finally {
      polling = false;
    }
  };

  generateBtn.el.addEventListener('click', () => {
    void (async () => {
      generateBtn.el.disabled = true;
      const seq = ++stateSeq;
      const forceRefresh = currentState.status === 'binding' || Boolean(currentState.qrDataUrl);
      try {
        const next = await ctx.invoke<BindingState>('start', forceRefresh ? [true] : []);
        if (!ctx.signal.aborted && seq === stateSeq) paint(next);
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) generateBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  cancelBtn.el.addEventListener('click', () => {
    void (async () => {
      cancelBtn.el.disabled = true;
      const seq = ++stateSeq;
      try {
        const next = await ctx.invoke<BindingState>('cancel');
        if (!ctx.signal.aborted && seq === stateSeq) paint(next);
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) cancelBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  reconnectBtn.el.addEventListener('click', () => {
    void (async () => {
      reconnectBtn.el.disabled = true;
      const seq = ++stateSeq;
      try {
        const next = await ctx.invoke<BindingState>('reconnect');
        if (!ctx.signal.aborted && seq === stateSeq) paint(next);
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) reconnectBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  unbindBtn.el.addEventListener('click', () => {
    void (async () => {
      const ok = await ui.confirm({
        title: i18n.t('panel.binding.unbind'),
        body: i18n.t('panel.binding.unbindConfirm'),
        danger: true,
      });
      if (!ok || ctx.signal.aborted) return;
      unbindBtn.el.disabled = true;
      const seq = ++stateSeq;
      try {
        const next = await ctx.invoke<BindingState>('unbind');
        if (ctx.signal.aborted) return;
        if (seq === stateSeq) paint(next);
        ui.toast(i18n.t('panel.binding.unbindDone'), 'ok');
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) unbindBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  const submitVerify = (): void => {
    const code = verifyInput.value.trim();
    if (!code) return;
    void (async () => {
      verifyButton.disabled = true;
      const seq = ++stateSeq;
      try {
        const next = await ctx.invoke<BindingState>('verify', [code]);
        if (ctx.signal.aborted) return;
        if (seq === stateSeq) paint(next);
        verifyInput.value = '';
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) verifyButton.disabled = false;
      }
    })();
  };
  verifyButton.addEventListener('click', submitVerify, { signal: ctx.signal });
  verifyInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') submitVerify();
  }, { signal: ctx.signal });

  // 扫码/重连期间每秒刷新一次；稳定在线或未绑定时每 3 秒轻量轮询，减少宿主负担。
  let tick = 0;
  ctx.interval(() => {
    tick += 1;
    const fast = currentState.status === 'binding' || currentState.status === 'connecting' || currentState.verifyRequired;
    if (fast || tick % 3 === 0) void readState();
  }, 1000);

  const [, ff, tts] = await Promise.all([
    readState(),
    mountFfmpeg(ctx, toolsGrid, i18n),
    mountTts(ctx, toolsGrid, i18n),
  ]);
  ffmpegHandle = ff;
  ttsHandle = tts;
}

function shortId(value: string): string {
  const id = String(value ?? '');
  if (!id) return '';
  const local = id.includes('@') ? id.slice(0, id.indexOf('@')) : id;
  return local.length > 12 ? `${local.slice(0, 10)}…` : local;
}

const bundle: WebUiClientBundle = {
  panels: {
    binding: { mount: mountBinding },
  },
};

export default bundle;
