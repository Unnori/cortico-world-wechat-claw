/**
 * 「连接与工具」中的 TTS 语音合成工具卡与配置抽屉。
 */
import type { WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import { TTS_SPEED_MAX, TTS_SPEED_MIN, type TtsPanelState, type TtsProtocol, type TtsSettings } from '../tts-types.ts';
import type { TtsCatalog } from '../media/tts-catalog.ts';
import type { LocalTtsService } from '../media/tts-local.ts';
import type { ClientI18n } from './i18n.ts';
import { svgIcon } from './icons.ts';
import {
  createIconBadge,
  decorateButton,
  observeHostAccentContrast,
  type DomainAccent,
  type SemanticState,
} from './ui-kit.ts';

function catalogField(
  ctx: WebUiPanelContext,
  i18n: ClientI18n,
  field: { label: string; button: string; placeholder: string; input: HTMLInputElement; load: () => Promise<TtsCatalog> },
) {
  const { ui, signal } = ctx;
  const { label, input } = field;
  const box = ui.h('div', 'un-wcc-tts-lookup');
  const button = decorateButton(
    ui.button(field.button, { size: 'sm' }),
    'nori-list-search',
    field.button,
  ).el;
  const select = ui.select();
  select.hidden = true;
  select.setAttribute('aria-label', field.placeholder);
  const status = ui.msgline();
  status.setAttribute('role', 'status');
  box.append(ui.field(label, input), button, select, status);

  let revision = 0;
  const clear = (): void => {
    revision++;
    select.hidden = true;
    select.replaceChildren();
    status.classList.remove('bad');
    status.textContent = '';
  };
  select.addEventListener('change', () => {
    if (!select.value) return;
    input.value = select.value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, { signal });
  input.addEventListener('input', () => {
    const matches = Array.from(select.options).some(option => option.value === input.value);
    select.value = matches ? input.value : '';
  }, { signal });
  button.addEventListener('click', () => {
    clear();
    const request = revision;
    button.disabled = true;
    status.textContent = i18n.t('panel.tts.listLoading');
    void field.load().then(result => {
      if (request !== revision || signal.aborted) return;
      const placeholder = ui.h('option', '', field.placeholder);
      placeholder.value = '';
      select.append(placeholder);
      for (const choice of result.choices) {
        const sourceTag = choice.source === 'preset'
          ? i18n.t('panel.tts.preset')
          : choice.source === 'custom'
            ? i18n.t('panel.tts.custom')
            : '';
        const text = sourceTag ? `${choice.label} (${sourceTag})` : choice.label;
        const option = ui.h('option', '', text);
        option.value = choice.value;
        select.append(option);
      }
      select.hidden = result.choices.length === 0;
      select.value = input.value;
      if (select.selectedIndex < 0) select.value = '';
      status.textContent = result.note ?? (select.hidden ? i18n.t('panel.tts.listEmpty') : '');
    }, error => {
      if (request !== revision || signal.aborted) return;
      status.classList.add('bad');
      status.textContent = error instanceof Error ? error.message : String(error);
    }).finally(() => {
      if (!signal.aborted) button.disabled = false;
    });
  }, { signal });
  return { box, clear };
}

function ttsForm(
  ctx: WebUiPanelContext,
  i18n: ClientI18n,
  state: TtsPanelState,
  onChange: (state: TtsPanelState) => void,
): HTMLElement {
  const { ui, signal } = ctx;
  const doc = ctx.root.ownerDocument;
  const body = ui.h('div', 'un-wcc-tts-drawer');
  observeHostAccentContrast(ctx, body, true);

  const settings = ui.h('form', 'un-wcc-tts-form');

  // 区块 1：启用开关 + 服务连接与局域网发现
  const serviceCard = ui.h('section', 'un-wcc-drawer-card');
  const serviceHead = ui.h('div', 'un-wcc-drawer-head');
  const enabled = ui.checkbox(i18n.t('panel.tts.enabled'), { checked: state.ttsEnabled });
  const enabledPill = ui.h('span', 'un-wcc-pill', state.ttsEnabled ? i18n.t('panel.tts.on') : i18n.t('panel.tts.off'));
  enabledPill.dataset.state = state.ttsEnabled ? 'ok' : 'idle';
  serviceHead.append(enabled.el, enabledPill);

  enabled.input.addEventListener('change', () => {
    enabledPill.textContent = enabled.checked ? i18n.t('panel.tts.on') : i18n.t('panel.tts.off');
    enabledPill.dataset.state = enabled.checked ? 'ok' : 'idle';
  }, { signal });

  const protocol = ui.select();
  for (const [value, label] of [['openai', i18n.t('panel.tts.openai')], ['gpt-sovits', 'GPT-SoVITS']]) {
    const option = ui.h('option', '', label);
    option.value = value;
    protocol.append(option);
  }
  protocol.value = state.ttsProtocol;
  const selectedProtocol = () => protocol.value as TtsProtocol;

  const url = ui.input({ value: state.ttsBaseUrl });
  url.type = 'url';
  const model = ui.input({ value: state.ttsModel });
  const voice = ui.input({ value: state.ttsVoice });
  const speed = ui.input({ type: 'number', value: String(state.ttsSpeed) });
  speed.min = String(TTS_SPEED_MIN);
  speed.max = String(TTS_SPEED_MAX);
  speed.step = 'any';
  speed.required = true;

  const modelField = catalogField(ctx, i18n, {
    label: i18n.t('panel.tts.model'),
    button: i18n.t('panel.tts.fetchModels'),
    placeholder: i18n.t('panel.tts.chooseModel'),
    input: model,
    load: () => ctx.invoke<TtsCatalog>('tts-list-models', [url.value, selectedProtocol()]),
  });
  const voiceField = catalogField(ctx, i18n, {
    label: i18n.t('panel.tts.voice'),
    button: i18n.t('panel.tts.fetchVoices'),
    placeholder: i18n.t('panel.tts.chooseVoice'),
    input: voice,
    load: () => ctx.invoke<TtsCatalog>('tts-list-voices', [url.value, model.value, selectedProtocol()]),
  });

  let voiceModel = model.value.trim();
  model.addEventListener('input', () => {
    const next = model.value.trim();
    if (next === voiceModel) return;
    voiceModel = next;
    voice.value = '';
    voiceField.clear();
  }, { signal });

  const serviceFields = ui.h('div', 'un-wcc-tts-service');
  const discover = decorateButton(
    ui.button(i18n.t('panel.tts.discover'), { size: 'sm' }),
    'nori-broadcast',
    i18n.t('panel.tts.discover'),
  ).el;
  const services = ui.select();
  services.hidden = true;
  services.setAttribute('aria-label', i18n.t('panel.tts.selectService'));
  const discoveryStatus = ui.msgline();
  discoveryStatus.setAttribute('role', 'status');
  const discoveryActions = ui.h('div', 'un-wcc-tts-discovery-actions');
  discoveryActions.append(discover, services);
  serviceFields.append(
    ui.field(i18n.t('panel.tts.protocol'), protocol),
    ui.field(i18n.t('panel.tts.serviceUrl'), url),
    discoveryActions,
    discoveryStatus,
  );
  serviceCard.append(serviceHead, ui.h('hr', 'un-wcc-divider'), serviceFields);

  // 区块 2：模型、音色、语速与保存
  const paramsCard = ui.h('section', 'un-wcc-drawer-card');
  const fields = ui.h('div', 'un-wcc-tts-fields');
  fields.append(modelField.box, voiceField.box, ui.field(i18n.t('panel.tts.speed'), speed));
  const save = decorateButton(
    ui.button(i18n.t('panel.tts.save'), { variant: 'primary' }),
    'nori-heart-save',
    i18n.t('panel.tts.save'),
  ).el;
  save.type = 'submit';
  const settingsStatus = ui.msgline();
  settingsStatus.setAttribute('role', 'status');
  const foot = ui.h('div', 'un-wcc-tts-foot');
  foot.append(save, settingsStatus);
  paramsCard.append(fields, foot);

  settings.append(serviceCard, paramsCard);

  // 区块 3：API Key 鉴权凭据
  const credentials = ui.h('form', 'un-wcc-drawer-card');
  const keyHead = ui.h('div', 'un-wcc-drawer-head');
  const keyTitle = ui.h('span', 'un-wcc-drawer-title');
  keyTitle.append(svgIcon(doc, 'nori-heart-key', 15, 'un-wcc-mini-ico'), ui.h('span', '', 'API Key'));
  const keyPill = ui.h('span', 'un-wcc-pill', state.keyConfigured ? i18n.t('panel.tts.keySaved') : i18n.t('panel.tts.keyMissing'));
  keyPill.dataset.state = state.keyConfigured ? 'ok' : 'idle';
  keyPill.setAttribute('role', 'status');
  keyHead.append(keyTitle, keyPill);

  const key = ui.input({ type: 'password' });
  key.autocomplete = 'new-password';
  key.setAttribute('aria-label', 'API Key');
  const saveKey = decorateButton(
    ui.button(i18n.t('panel.tts.saveKey')),
    'nori-heart-key',
    i18n.t('panel.tts.saveKey'),
  ).el;
  saveKey.type = 'submit';
  saveKey.disabled = true;
  const keyRow = ui.h('div', 'un-wcc-tts-key-bar');
  keyRow.append(key, saveKey);
  credentials.append(keyHead, keyRow, ui.h('p', 'un-wcc-desc', i18n.t('panel.tts.keyHint')));
  body.append(settings, credentials);

  const setKeyPill = (text: string, pillState: SemanticState): void => {
    keyPill.textContent = text;
    keyPill.dataset.state = pillState;
    keyPill.style.display = text ? '' : 'none';
  };

  let keyRevision = 0;
  let serviceRevision = 0;
  const updateKeyState = async () => {
    const revision = ++keyRevision;
    setKeyPill('', 'idle');
    try {
      const { keyConfigured } = await ctx.invoke<Pick<TtsPanelState, 'keyConfigured'>>('tts-key-state', [selectedProtocol(), url.value]);
      if (!signal.aborted && revision === keyRevision) {
        setKeyPill(
          keyConfigured ? i18n.t('panel.tts.keySaved') : i18n.t('panel.tts.keyMissing'),
          keyConfigured ? 'ok' : 'idle',
        );
      }
    } catch {
      // The URL may still be incomplete while it is being edited.
    }
  };
  const updateServiceFields = () => {
    const local = selectedProtocol() === 'gpt-sovits';
    url.placeholder = local ? 'http://127.0.0.1:9880' : 'https://example.com/v1';
    voice.placeholder = local ? i18n.t('panel.tts.currentVoice') : '';
  };
  const serviceChanged = () => {
    modelField.clear();
    voiceField.clear();
    keyRevision++;
    key.value = '';
    saveKey.disabled = true;
    setKeyPill('', 'idle');
    settingsStatus.textContent = '';
    updateServiceFields();
  };
  const clearDiscovery = () => {
    serviceRevision++;
    services.hidden = true;
    services.replaceChildren();
    discoveryStatus.textContent = '';
  };
  const applyService = (service: LocalTtsService) => {
    const sameService = selectedProtocol() === 'gpt-sovits' && url.value.trim() === service.baseUrl;
    protocol.value = 'gpt-sovits';
    url.value = service.baseUrl;
    model.value = voiceModel = service.model;
    if (!sameService) voice.value = '';
    serviceChanged();
    void updateKeyState();
    discoveryStatus.textContent = i18n.t('panel.tts.serviceSelected');
  };
  updateServiceFields();

  protocol.addEventListener('change', () => {
    model.value = voiceModel = voice.value = '';
    clearDiscovery();
    serviceChanged();
    void updateKeyState();
  }, { signal });
  url.addEventListener('input', () => {
    clearDiscovery();
    serviceChanged();
  }, { signal });
  url.addEventListener('change', () => { void updateKeyState(); }, { signal });

  let discovered: LocalTtsService[] = [];
  services.addEventListener('change', () => {
    const choice = discovered.find(service => service.baseUrl === services.value);
    if (choice && !save.disabled) applyService(choice);
  }, { signal });

  discover.addEventListener('click', () => {
    if (save.disabled) return;
    clearDiscovery();
    const revision = serviceRevision;
    discover.disabled = true;
    discoveryStatus.textContent = i18n.t('panel.tts.discovering');
    void ctx.invoke<LocalTtsService[]>('tts-discover', [url.value]).then(results => {
      if (signal.aborted || revision !== serviceRevision) return;
      discovered = results;
      if (!results.length) { discoveryStatus.textContent = i18n.t('panel.tts.discoverEmpty'); return; }
      if (results.length === 1) { applyService(results[0]!); return; }
      const placeholder = ui.h('option', '', i18n.t('panel.tts.selectService'));
      placeholder.value = '';
      services.append(placeholder);
      for (const service of results) {
        const option = ui.h('option', '', service.baseUrl);
        option.value = service.baseUrl;
        services.append(option);
      }
      services.hidden = false;
      discoveryStatus.textContent = '';
    }, () => {
      if (!signal.aborted && revision === serviceRevision) discoveryStatus.textContent = i18n.t('panel.tts.discoverFailed');
    }).finally(() => {
      if (!signal.aborted) discover.disabled = false;
    });
  }, { signal });

  settings.addEventListener('submit', event => {
    event.preventDefault();
    if (save.disabled) return;
    if (discover.disabled) clearDiscovery();
    const patch: TtsSettings = {
      ttsEnabled: enabled.checked,
      ttsProtocol: selectedProtocol(),
      ttsBaseUrl: url.value,
      ttsModel: model.value,
      ttsVoice: voice.value,
      ttsSpeed: speed.valueAsNumber,
    };
    const pending = ui.disable(save, enabled.input, protocol, url, model, voice, speed, services);
    settingsStatus.textContent = '';
    void ctx.invoke<TtsPanelState>('tts-save-settings', [patch]).then(next => {
      if (signal.aborted) return;
      onChange(next);
      discoveryStatus.textContent = '';
      settingsStatus.classList.remove('bad');
      settingsStatus.textContent = i18n.t('panel.tts.saved');
    }, error => {
      if (signal.aborted) return;
      settingsStatus.classList.add('bad');
      settingsStatus.textContent = error instanceof Error ? error.message : String(error);
    }).finally(() => {
      pending.dispose();
    });
  }, { signal });

  key.addEventListener('input', () => { saveKey.disabled = !key.value.trim(); }, { signal });
  credentials.addEventListener('submit', event => {
    event.preventDefault();
    const value = key.value.trim();
    if (!value || saveKey.disabled) return;
    const pending = ui.disable(saveKey, key);
    const revision = ++keyRevision;
    void ctx.invoke('tts-save-key', [value, selectedProtocol(), url.value]).then(() => {
      if (signal.aborted || revision !== keyRevision) return;
      key.value = '';
      setKeyPill(i18n.t('panel.tts.keySaved'), 'ok');
    }, () => {
      if (signal.aborted || revision !== keyRevision) return;
      setKeyPill(i18n.t('panel.tts.keyFailed'), 'danger');
    }).finally(() => {
      pending.dispose();
      if (!signal.aborted) saveKey.disabled = !key.value.trim();
    });
  }, { signal });

  return body;
}

export async function mountTts(
  ctx: WebUiPanelContext,
  parent: HTMLElement,
  i18n: ClientI18n,
): Promise<{ repaint(): void }> {
  const { ui, signal } = ctx;
  const doc = parent.ownerDocument;

  const card = ui.h('section', 'un-wcc-card un-wcc-tool-card');
  card.dataset.accent = 'slate';

  const top = ui.h('div', 'un-wcc-card-top');
  const titleGroup = ui.h('div', 'un-wcc-title-group');
  const glyph = createIconBadge(doc, 'nori-waveform', 'slate');
  const head = ui.h('div', 'un-wcc-head');
  const titleEl = ui.h('h4', 'un-wcc-title', i18n.t('panel.tts.title'));
  const descEl = ui.h('p', 'un-wcc-desc', i18n.t('panel.tts.desc'));
  head.append(titleEl, descEl);
  titleGroup.append(glyph, head);

  const statusPill = ui.h('span', 'un-wcc-pill', i18n.t('panel.tts.loading'));
  statusPill.dataset.state = 'idle';
  statusPill.setAttribute('role', 'status');
  top.append(titleGroup, statusPill);

  const infoBox = ui.h('div', 'un-wcc-info-box');
  const detailLine = ui.h('div', 'un-wcc-detail-strong');
  const keyRow = ui.h('div', 'un-wcc-tts-key-row');
  const keyPill = ui.h('span', 'un-wcc-pill');
  keyPill.dataset.state = 'idle';
  keyPill.style.display = 'none';
  keyRow.append(keyPill);
  infoBox.append(detailLine, keyRow);

  const foot = ui.h('div', 'un-wcc-card-foot');
  const configureBtn = decorateButton(
    ui.button(i18n.t('panel.tts.configure'), { variant: 'primary', size: 'sm' }),
    'nori-sliders',
    i18n.t('panel.tts.configure'),
  );
  foot.append(configureBtn.el);

  card.append(top, infoBox, foot);
  parent.append(card);

  let current: TtsPanelState | null = null;

  const paint = (state: TtsPanelState): void => {
    current = state;
    titleEl.textContent = i18n.t('panel.tts.title');
    descEl.textContent = i18n.t('panel.tts.desc');
    configureBtn.setLabel(i18n.t('panel.tts.configure'));

    const pillState: SemanticState = state.ttsEnabled ? 'ok' : 'idle';
    const cardAccent: DomainAccent = state.ttsEnabled ? 'lavender' : 'slate';
    statusPill.dataset.state = pillState;
    glyph.dataset.accent = cardAccent;
    card.dataset.accent = cardAccent;
    statusPill.textContent = state.ttsEnabled ? i18n.t('panel.tts.on') : i18n.t('panel.tts.off');

    const protoLabel = state.ttsProtocol === 'gpt-sovits' ? 'GPT-SoVITS' : i18n.t('panel.tts.openai');
    detailLine.textContent = state.ttsModel
      ? `${protoLabel} · ${i18n.t('panel.tts.modelSummary', { model: state.ttsModel })}`
      : protoLabel;

    keyPill.style.display = '';
    keyPill.textContent = state.keyConfigured ? i18n.t('panel.tts.keySaved') : i18n.t('panel.tts.keyMissing');
    keyPill.dataset.state = state.keyConfigured ? 'ok' : 'idle';
  };

  let loadSeq = 0;
  const load = async (): Promise<TtsPanelState | null> => {
    const seq = ++loadSeq;
    try {
      const next = await ctx.invoke<TtsPanelState>('tts-state');
      if (signal.aborted || seq !== loadSeq) return null;
      paint(next);
      return next;
    } catch {
      if (signal.aborted || seq !== loadSeq) return null;
      statusPill.dataset.state = 'danger';
      glyph.dataset.accent = 'danger';
      card.dataset.accent = 'danger';
      statusPill.textContent = i18n.t('panel.tts.loadFailed');
      detailLine.textContent = '';
      keyPill.style.display = 'none';
      return null;
    }
  };

  configureBtn.el.addEventListener('click', () => {
    configureBtn.el.disabled = true;
    void load().then(state => {
      if (state && !signal.aborted) {
        ui.drawer(i18n.t('panel.tts.drawerTitle'), ttsForm(ctx, i18n, state, paint));
      }
    }).finally(() => {
      if (!signal.aborted) configureBtn.el.disabled = false;
    });
  }, { signal });

  await load();
  return { repaint: () => { if (current) paint(current); } };
}
