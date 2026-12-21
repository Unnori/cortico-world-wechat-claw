import { DEFAULT_I18N, formatMessage, type WechatLocaleDict } from '../locales/index.ts';
import { ttsSpeechUrl } from './tts.ts';

export interface TtsChoice {
  value: string;
  label: string;
  source?: 'preset' | 'custom';
}

export interface TtsCatalog {
  choices: TtsChoice[];
  note?: string;
}

const SILICONFLOW_HOSTS = new Set(['api.siliconflow.cn', 'api.siliconflow.com', 'api.ap.siliconflow.com']);
// /models?type=audio includes ASR. Only intersect with models documented for /audio/speech.
const SILICONFLOW_TTS_MODELS = new Set(['FunAudioLLM/CosyVoice2-0.5B', 'fnlp/MOSS-TTSD-v0.5']);
const SILICONFLOW_PRESETS = ['alex', 'benjamin', 'charles', 'david', 'anna', 'bella', 'claire', 'diana'];

function siliconFlowUrl(baseUrl: unknown, dict: WechatLocaleDict): URL {
  if (typeof baseUrl !== 'string' || !baseUrl.trim()) throw new Error(dict['server.tts.enterUrlFirst']);
  const url = ttsSpeechUrl(baseUrl.trim(), 'openai', dict);
  // Catalog requests may use the saved key from an unfinished form. Only send it to the known HTTPS API.
  if (url.protocol !== 'https:' || url.port || !SILICONFLOW_HOSTS.has(url.hostname) || url.pathname !== '/v1/audio/speech') {
    throw new Error(dict['server.tts.noCatalogSupport']);
  }
  return url;
}

async function catalogRows(url: URL, key: string, kind: 'models' | 'voices', dict: WechatLocaleDict): Promise<unknown[]> {
  const endpoint = new URL(kind === 'models' ? '/v1/models?type=audio' : '/v1/audio/voice/list', url);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error(dict['server.tts.listNetworkFailed']);
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    if (response.status === 401 || response.status === 403) {
      throw new Error(formatMessage(dict['server.tts.listAuthFailed'], { status: response.status }));
    }
    throw new Error(formatMessage(dict['server.tts.listHttpFailed'], { status: response.status }));
  }
  const payload = await response.json().catch(() => null) as { data?: unknown; results?: unknown; result?: unknown } | null;
  const rows = kind === 'models' ? payload?.data : payload?.results ?? payload?.result;
  if (!Array.isArray(rows)) throw new Error(dict['server.tts.listMalformed']);
  return rows;
}

export async function listTtsModels(
  baseUrl: unknown,
  key: string,
  dict: WechatLocaleDict = DEFAULT_I18N.resolve('zh'),
): Promise<TtsCatalog> {
  const url = siliconFlowUrl(baseUrl, dict);
  if (!key) throw new Error(dict['server.tts.requireSfKey']);
  const rows = await catalogRows(url, key, 'models', dict);
  const ids = new Set<string>();
  for (const row of rows) {
    const id = (row as { id?: unknown } | null)?.id;
    if (typeof id === 'string' && SILICONFLOW_TTS_MODELS.has(id)) ids.add(id);
  }
  return { choices: [...ids].map(id => ({ value: id, label: id })) };
}

export async function listTtsVoices(
  baseUrl: unknown,
  modelValue: unknown,
  key: string,
  dict: WechatLocaleDict = DEFAULT_I18N.resolve('zh'),
): Promise<TtsCatalog> {
  const url = siliconFlowUrl(baseUrl, dict);
  if (typeof modelValue !== 'string' || !modelValue.trim()) throw new Error(dict['server.tts.enterModelFirst']);
  const model = modelValue.trim();
  const choices: TtsChoice[] = SILICONFLOW_TTS_MODELS.has(model)
    ? SILICONFLOW_PRESETS.map(id => ({ value: model + ':' + id, label: id, source: 'preset' }))
    : [];
  if (!key) return { choices, note: dict['server.tts.saveKeyForCustomVoices'] };

  try {
    const rows = await catalogRows(url, key, 'voices', dict);
    const seen = new Set(choices.map(choice => choice.value));
    for (const raw of rows) {
      const row = raw as { model?: unknown; uri?: unknown; customName?: unknown } | null;
      if (row?.model !== model || typeof row.uri !== 'string' || !row.uri.trim() || seen.has(row.uri)) continue;
      seen.add(row.uri);
      choices.push({
        value: row.uri,
        label: typeof row.customName === 'string' && row.customName.trim() ? row.customName : row.uri,
        source: 'custom',
      });
    }
    return { choices };
  } catch (error) {
    if (!choices.length) throw error;
    return {
      choices,
      note: formatMessage(dict['server.tts.customVoicesFailed'], {
        detail: error instanceof Error ? error.message : '',
      }).trim(),
    };
  }
}
