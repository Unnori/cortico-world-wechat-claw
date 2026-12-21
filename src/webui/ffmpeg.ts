/**
 * 「连接与工具」中的 FFmpeg 工具卡。
 *
 * 视频抽帧与超限图片压缩按需使用 FFmpeg：**只有点击「下载」才联网**，
 * 下载落盘在扩展数据目录，不修改系统 PATH。
 */
import type { WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import type { ClientI18n } from './i18n.ts';
import {
  createIconBadge,
  decorateButton,
  type DomainAccent,
  type SemanticState,
} from './ui-kit.ts';

interface FfmpegState {
  source: string;
  ready: boolean;
  origin: 'path' | 'downloaded' | 'none';
  detail: string;
  version: string;
  installedBytes: number;
  installed: boolean;
  installing: boolean;
  progress: { phase: string; detail: string; received: number; total: number; percent: number | null } | null;
  framesWanted: number;
}

function formatMb(bytes: number): string {
  return (bytes / 1024 / 1024).toFixed(1);
}

export async function mountFfmpeg(
  ctx: WebUiPanelContext,
  parent: HTMLElement,
  i18n: ClientI18n,
): Promise<{ repaint(): void }> {
  const { ui } = ctx;
  const doc = parent.ownerDocument;

  const card = ui.h('section', 'un-wcc-card un-wcc-tool-card');
  card.dataset.accent = 'slate';

  const top = ui.h('div', 'un-wcc-card-top');
  const titleGroup = ui.h('div', 'un-wcc-title-group');
  const glyph = createIconBadge(doc, 'nori-film', 'slate');
  const head = ui.h('div', 'un-wcc-head');
  const titleEl = ui.h('h4', 'un-wcc-title', i18n.t('panel.ffmpeg.title'));
  const descEl = ui.h('p', 'un-wcc-desc', i18n.t('panel.ffmpeg.desc'));
  head.append(titleEl, descEl);
  titleGroup.append(glyph, head);

  const statusPill = ui.h('span', 'un-wcc-pill', i18n.t('panel.ffmpeg.unavailable'));
  statusPill.dataset.state = 'idle';
  statusPill.setAttribute('role', 'status');
  top.append(titleGroup, statusPill);

  const infoBox = ui.h('div', 'un-wcc-info-box');
  const detailLine = ui.h('div', 'un-wcc-detail-strong');
  const versionLine = ui.h('div', 'un-wcc-detail-mono un-wcc-tabular');
  const sizeLine = ui.h('div', 'un-wcc-detail un-wcc-tabular');
  const hintLine = ui.h('div', 'un-wcc-detail');
  const progress = ui.h('progress', 'un-wcc-progress');
  progress.max = 100;
  progress.setAttribute('aria-label', i18n.t('panel.ffmpeg.download'));
  progress.style.display = 'none';
  const progressLine = ui.msgline();
  progressLine.classList.add('un-wcc-tabular');
  progressLine.style.display = 'none';
  infoBox.append(detailLine, versionLine, sizeLine, hintLine, progress, progressLine);

  const foot = ui.h('div', 'un-wcc-card-foot');
  const downloadBtn = decorateButton(
    ui.button(i18n.t('panel.ffmpeg.download'), { variant: 'primary', size: 'sm' }),
    'nori-pocket-download',
    i18n.t('panel.ffmpeg.download'),
  );
  const cancelBtn = decorateButton(
    ui.button(i18n.t('panel.ffmpeg.cancel'), { size: 'sm' }),
    'nori-ring-cross',
    i18n.t('panel.ffmpeg.cancel'),
  );
  const removeBtn = decorateButton(
    ui.button(i18n.t('panel.ffmpeg.remove'), { variant: 'danger', size: 'sm' }),
    'nori-paper-bin',
    i18n.t('panel.ffmpeg.remove'),
  );
  cancelBtn.el.style.display = 'none';
  removeBtn.el.style.display = 'none';
  foot.append(downloadBtn.el, cancelBtn.el, removeBtn.el);

  card.append(top, infoBox, foot);
  parent.append(card);

  let state: FfmpegState = {
    source: 'auto',
    ready: false,
    origin: 'none',
    detail: '',
    version: '',
    installedBytes: 0,
    installed: false,
    installing: false,
    progress: null,
    framesWanted: 4,
  };

  const paint = (next: FfmpegState): void => {
    state = next;

    titleEl.textContent = i18n.t('panel.ffmpeg.title');
    descEl.textContent = i18n.t('panel.ffmpeg.desc');
    cancelBtn.setLabel(i18n.t('panel.ffmpeg.cancel'));
    removeBtn.setLabel(i18n.t('panel.ffmpeg.remove'));

    let pillState: SemanticState = 'idle';
    let cardAccent: DomainAccent = 'slate';
    let pillText = i18n.t('panel.ffmpeg.unavailable');
    if (next.installing) {
      pillState = 'busy';
      cardAccent = 'sky';
      pillText = i18n.t('panel.ffmpeg.installing');
    } else if (next.ready) {
      pillState = 'ok';
      cardAccent = 'sky';
      pillText = i18n.t('panel.ffmpeg.ready');
    } else if (next.progress?.phase === 'failed') {
      pillState = 'danger';
      cardAccent = 'danger';
    }
    statusPill.textContent = pillText;
    statusPill.dataset.state = pillState;
    glyph.dataset.accent = cardAccent;
    card.dataset.accent = cardAccent;

    detailLine.textContent = next.ready
      ? (next.origin === 'path' ? i18n.t('panel.ffmpeg.fromPath') : i18n.t('panel.ffmpeg.fromDownloaded'))
      : next.detail || i18n.t('panel.ffmpeg.none');

    versionLine.textContent = next.version
      ? i18n.t('panel.ffmpeg.version', { v: next.version.replace(/\s+Copyright.*$/i, '') })
      : '';
    versionLine.style.display = next.version ? '' : 'none';

    sizeLine.textContent = next.installed
      ? i18n.t('panel.ffmpeg.installed', { mb: formatMb(next.installedBytes) })
      : '';
    sizeLine.style.display = next.installed ? '' : 'none';

    const hint = next.source === 'path'
      ? i18n.t('panel.ffmpeg.pathHint')
      : next.source === 'off'
        ? i18n.t('panel.ffmpeg.offHint')
        : next.framesWanted > 0
          ? ''
          : i18n.t('panel.ffmpeg.noFrames');
    hintLine.textContent = hint;
    hintLine.style.display = hint ? '' : 'none';

    progressLine.classList.toggle('bad', next.progress?.phase === 'failed');
    progress.style.display = next.installing ? '' : 'none';
    if (next.progress?.percent != null) progress.value = next.progress.percent;
    else progress.removeAttribute('value');

    if (next.installing && next.progress) {
      const p = next.progress;
      const mb = p.total > 0
        ? `${formatMb(p.received)} / ${formatMb(p.total)} MB`
        : `${formatMb(p.received)} MB`;
      progressLine.textContent = p.phase === 'verifying'
        ? p.detail
        : `${p.detail} ${mb}${p.percent !== null ? ` (${p.percent}%)` : ''}`;
      progressLine.style.display = '';
    } else if (next.progress && next.progress.phase === 'failed') {
      progressLine.textContent = next.progress.detail;
      progressLine.style.display = '';
    } else {
      progressLine.style.display = 'none';
    }

    downloadBtn.el.style.display = next.installing ? 'none' : '';
    downloadBtn.setLabel(next.installed ? i18n.t('panel.ffmpeg.downloadAgain') : i18n.t('panel.ffmpeg.download'));
    cancelBtn.el.style.display = next.installing ? '' : 'none';
    removeBtn.el.style.display = next.installed && !next.installing ? '' : 'none';
  };

  let loading = false;
  let stateSeq = 0;
  const readState = async (): Promise<void> => {
    if (loading || ctx.signal.aborted) return;
    loading = true;
    const seq = ++stateSeq;
    try {
      const next = await ctx.invoke<FfmpegState>('ffmpeg-state');
      if (!ctx.signal.aborted && seq === stateSeq) paint(next);
    } catch (err) {
      if (ctx.signal.aborted || seq !== stateSeq) return;
      statusPill.textContent = i18n.t('panel.ffmpeg.unavailable');
      statusPill.dataset.state = 'danger';
      glyph.dataset.accent = 'danger';
      card.dataset.accent = 'danger';
      progressLine.textContent = err instanceof Error ? err.message : String(err);
      progressLine.classList.add('bad');
      progressLine.style.display = '';
    } finally {
      loading = false;
    }
  };

  downloadBtn.el.addEventListener('click', () => {
    void (async () => {
      downloadBtn.el.disabled = true;
      try {
        await ctx.invoke('ffmpeg-install');
        if (!ctx.signal.aborted) await readState();
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) downloadBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  cancelBtn.el.addEventListener('click', () => {
    void (async () => {
      cancelBtn.el.disabled = true;
      try {
        await ctx.invoke('ffmpeg-cancel');
        if (!ctx.signal.aborted) await readState();
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) cancelBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  removeBtn.el.addEventListener('click', () => {
    void (async () => {
      const ok = await ui.confirm({
        title: i18n.t('panel.ffmpeg.remove'),
        body: i18n.t('panel.ffmpeg.confirmRemove'),
        danger: true,
      });
      if (!ok || ctx.signal.aborted) return;
      removeBtn.el.disabled = true;
      try {
        await ctx.invoke('ffmpeg-remove');
        if (!ctx.signal.aborted) await readState();
      } catch (err) {
        if (!ctx.signal.aborted) ui.toast(err instanceof Error ? err.message : String(err), 'bad');
      } finally {
        if (!ctx.signal.aborted) removeBtn.el.disabled = false;
      }
    })();
  }, { signal: ctx.signal });

  ctx.interval(() => {
    if (state.installing) void readState();
  }, 1000);

  await readState();
  return { repaint: () => paint(state) };
}
