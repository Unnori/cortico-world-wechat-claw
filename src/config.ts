import type { ConfigGroup, TriggerMode } from 'cortico/core/types.ts';
import type { Language } from 'cortico/core/language.ts';
import { DEFAULT_I18N, formatMessage, normalizeLang, type WechatLocaleDict, type WechatLocaleKey } from './locales/index.ts';
import { TTS_SPEED_MAX, TTS_SPEED_MIN, type TtsPanelState, type TtsProtocol, type TtsSettings } from './tts-types.ts';

export { TTS_SPEED_MAX, TTS_SPEED_MIN, type TtsPanelState, type TtsProtocol, type TtsSettings };

export const DEFAULT_INBOUND_TRIGGER = 'debounce';
export const INBOUND_TRIGGER_OPTIONS = 'wechat-claw-inbound-trigger';

const INBOUND_TRIGGER_KEYS = {
  debounce: 'config.trigger.debounce',
  flush: 'config.trigger.flush',
  preempt: 'config.trigger.preempt',
  interrupt: 'config.trigger.interrupt',
  piggyback: 'config.trigger.piggyback',
} satisfies Record<TriggerMode, WechatLocaleKey>;

type LocaleResolver = {
  resolve(language: Language): WechatLocaleDict;
};

export function inboundTriggerOptions(language: string, i18n: LocaleResolver = DEFAULT_I18N) {
  const dict = i18n.resolve(normalizeLang(language));
  return (Object.entries(INBOUND_TRIGGER_KEYS) as Array<[TriggerMode, WechatLocaleKey]>).map(([value, key]) => ({
    value,
    label: dict[key],
  }));
}

export function resolveInboundTrigger(value: unknown): TriggerMode {
  return typeof value === 'string' && Object.hasOwn(INBOUND_TRIGGER_KEYS, value)
    ? value as TriggerMode
    : DEFAULT_INBOUND_TRIGGER;
}

/**
 * `config.json` 的 `worlds.wechat-claw` 段。
 *
 * 这里不放任何凭据：`bot_token`、同步游标、`context_token` 都在部署数据目录的
 * `wechat-claw/` 下，由 `store.ts` 管理。
 */
export interface WechatClawConfigSection extends TtsSettings {
  enabled: boolean;
  /** inherit = 跟随 Coopanion 的代理；direct = 直连；proxy = 用 proxyUrl。 */
  networkMode: 'inherit' | 'direct' | 'proxy';
  proxyUrl: string;
  /** direct/proxy 下强制 IPv4；系统 IPv6 路由坏掉时打开。 */
  forceIpv4: boolean;
  /** 微信私聊消息在 Core 中的投递方式，提交事件时读取。 */
  inboundTrigger: TriggerMode;
  imageCaptionWindowSec: number;
  nativeProgressEnabled: boolean;
  /** 收图时是否下载并交给模型看。 */
  receiveImages: boolean;
  /** 收文件时是否下载。 */
  receiveFiles: boolean;
  /** 收视频时是否下载。 */
  receiveVideos: boolean;
  /** 收语音时是否下载并将 SILK 转成 WAV。 */
  receiveVoices: boolean;
  /** 单条入站媒体上限，MB。超过只留占位，不下载。 */
  maxInboundMediaMb: number;
  /**
   * 收来的文件落在哪。留空 = 桌宠工作区下的 `wechat-inbox`。
   *
   * 相对路径按工作区解析；写绝对路径也能用，但桌宠就读不到了——所以默认值刻意选在工作区里。
   * 改完要重启（启动时解析一次）。
   */
  inboxDir: string;
  /**
   * 额外允许发到微信的目录，一行一个（也可用分号或逗号分隔）。
   *
   * 留空时**只有工作区和收件目录**里的文件能发出去。填了才会多放行这些目录；
   * 相对路径按部署目录解析。这是放开安全边界，不是日常必填项。
   */
  sendExtraDirs: string;
  /**
   * ffmpeg 从哪来。视频抽帧需要它，但不把它打进包里：
   * `auto` 先找 PATH 再用面板装的那份；`path` 只用 PATH；`off` 不抽帧。
   * 下载不由这个值触发，只能由面板按钮显式开始。
   */
  ffmpegSource: 'auto' | 'path' | 'off';
  /** 每条视频抽几帧（1..9），抽完拼成一张图。0 表示不抽。 */
  videoFrames: number;
  /** 单图体积上限，MB。超了先压缩，压不下去就不附。 */
  imageMaxMb: number;
  /** 单图最长边上限，像素。 */
  imageMaxEdge: number;
  /** 一次事件投递最多附几张图。 */
  imageMaxCount: number;
  /** 下载 ffmpeg 用的代理；留空表示直连（不继承只给模型用的那条代理）。 */
  ffmpegProxyUrl: string;
  /**
   * 按语义分段发送。打开后一次回复会拆成多条微信消息，像人一句一句说。
   *
   * 有换行就只按换行拆；没有换行才按句号；再没有才按 `！？…～`。
   * 中文句号删掉（社交软件里带句号显得生硬），情绪标点保留。
   */
  segmentEnabled: boolean;
  /** 按字数计算等待时长的倍率；0 表示不等待。 */
  segmentPace: number;
  /** 语义段数达到此值就取消语义分段，0 或旧值高于上限时使用 8。 */
  segmentMaxParts: number;
  /** 一次发送累计等待上限，秒；到点就把剩下的一起发完。 */
  segmentMaxTotalSec: number;
  nativeVoiceEnabled: boolean;
}

export const MAX_SEGMENT_THRESHOLD = 8;

export const WECHAT_CLAW_DEFAULTS: WechatClawConfigSection = {
  enabled: false,
  networkMode: 'inherit',
  proxyUrl: '',
  forceIpv4: false,
  inboundTrigger: DEFAULT_INBOUND_TRIGGER,
  imageCaptionWindowSec: 0,
  nativeProgressEnabled: false,
  receiveImages: true,
  receiveFiles: true,
  receiveVideos: false,
  receiveVoices: true,
  maxInboundMediaMb: 20,
  inboxDir: '',
  sendExtraDirs: '',
  ffmpegSource: 'auto',
  videoFrames: 4,
  imageMaxMb: 16,
  imageMaxEdge: 4096,
  imageMaxCount: 10,
  ffmpegProxyUrl: '',
  segmentEnabled: true,
  segmentPace: 1,
  segmentMaxParts: MAX_SEGMENT_THRESHOLD,
  segmentMaxTotalSec: 30,
  nativeVoiceEnabled: false,
  ttsEnabled: false,
  ttsProtocol: 'openai',
  ttsBaseUrl: '',
  ttsModel: '',
  ttsVoice: '',
  ttsSpeed: 1,
};

type ConfigFieldKey = Exclude<keyof WechatClawConfigSection, 'enabled' | keyof TtsSettings>;
type SchemaProperty = ConfigGroup['schema']['properties'][string];

interface FieldBlueprint {
  titleKey: WechatLocaleKey;
  descKey: WechatLocaleKey;
  descVars?: Readonly<Record<string, string | number>>;
  schema: Omit<SchemaProperty, 'title' | 'description'>;
}

const CONFIG_FIELD_BLUEPRINTS: Record<ConfigFieldKey, FieldBlueprint> = {
  inboxDir: {
    titleKey: 'config.field.inboxDir.title',
    descKey: 'config.field.inboxDir.desc',
    schema: { type: 'string', 'x-path': { kind: 'directory' }, 'x-hot': false },
  },
  sendExtraDirs: {
    titleKey: 'config.field.sendExtraDirs.title',
    descKey: 'config.field.sendExtraDirs.desc',
    schema: { type: 'string', 'x-hot': true },
  },
  networkMode: {
    titleKey: 'config.field.networkMode.title',
    descKey: 'config.field.networkMode.desc',
    schema: { type: 'string', enum: ['inherit', 'direct', 'proxy'], 'x-hot': false },
  },
  proxyUrl: {
    titleKey: 'config.field.proxyUrl.title',
    descKey: 'config.field.proxyUrl.desc',
    schema: { type: 'string', 'x-hot': false },
  },
  forceIpv4: {
    titleKey: 'config.field.forceIpv4.title',
    descKey: 'config.field.forceIpv4.desc',
    schema: { type: 'boolean', 'x-hot': false },
  },
  inboundTrigger: {
    titleKey: 'config.field.inboundTrigger.title',
    descKey: 'config.field.inboundTrigger.desc',
    schema: {
      type: 'string',
      enum: Object.keys(INBOUND_TRIGGER_KEYS),
      'x-options': INBOUND_TRIGGER_OPTIONS,
      'x-hot': true,
    },
  },
  imageCaptionWindowSec: {
    titleKey: 'config.field.imageCaptionWindowSec.title',
    descKey: 'config.field.imageCaptionWindowSec.desc',
    schema: { type: 'number', minimum: 0, maximum: 5, 'x-hot': true },
  },
  nativeProgressEnabled: {
    titleKey: 'config.field.nativeProgressEnabled.title',
    descKey: 'config.field.nativeProgressEnabled.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
  receiveImages: {
    titleKey: 'config.field.receiveImages.title',
    descKey: 'config.field.receiveImages.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
  receiveFiles: {
    titleKey: 'config.field.receiveFiles.title',
    descKey: 'config.field.receiveFiles.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
  receiveVideos: {
    titleKey: 'config.field.receiveVideos.title',
    descKey: 'config.field.receiveVideos.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
  receiveVoices: {
    titleKey: 'config.field.receiveVoices.title',
    descKey: 'config.field.receiveVoices.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
  maxInboundMediaMb: {
    titleKey: 'config.field.maxInboundMediaMb.title',
    descKey: 'config.field.maxInboundMediaMb.desc',
    schema: { type: 'number', minimum: 1, 'x-hot': true },
  },
  ffmpegSource: {
    titleKey: 'config.field.ffmpegSource.title',
    descKey: 'config.field.ffmpegSource.desc',
    schema: { type: 'string', enum: ['auto', 'path', 'off'], 'x-hot': false },
  },
  videoFrames: {
    titleKey: 'config.field.videoFrames.title',
    descKey: 'config.field.videoFrames.desc',
    schema: { type: 'number', minimum: 0, maximum: 9, 'x-hot': true },
  },
  ffmpegProxyUrl: {
    titleKey: 'config.field.ffmpegProxyUrl.title',
    descKey: 'config.field.ffmpegProxyUrl.desc',
    schema: { type: 'string', 'x-hot': false },
  },
  imageMaxMb: {
    titleKey: 'config.field.imageMaxMb.title',
    descKey: 'config.field.imageMaxMb.desc',
    schema: { type: 'number', minimum: 1, 'x-hot': true },
  },
  imageMaxEdge: {
    titleKey: 'config.field.imageMaxEdge.title',
    descKey: 'config.field.imageMaxEdge.desc',
    schema: { type: 'number', minimum: 256, 'x-hot': true },
  },
  imageMaxCount: {
    titleKey: 'config.field.imageMaxCount.title',
    descKey: 'config.field.imageMaxCount.desc',
    schema: { type: 'number', minimum: 1, 'x-hot': true },
  },
  segmentEnabled: {
    titleKey: 'config.field.segmentEnabled.title',
    descKey: 'config.field.segmentEnabled.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
  segmentPace: {
    titleKey: 'config.field.segmentPace.title',
    descKey: 'config.field.segmentPace.desc',
    schema: { type: 'number', minimum: 0, maximum: 10, multipleOf: 0.1, 'x-hot': true },
  },
  segmentMaxParts: {
    titleKey: 'config.field.segmentMaxParts.title',
    descKey: 'config.field.segmentMaxParts.desc',
    descVars: { max: MAX_SEGMENT_THRESHOLD },
    schema: { type: 'number', minimum: 0, maximum: MAX_SEGMENT_THRESHOLD, 'x-hot': true },
  },
  segmentMaxTotalSec: {
    titleKey: 'config.field.segmentMaxTotalSec.title',
    descKey: 'config.field.segmentMaxTotalSec.desc',
    schema: { type: 'number', minimum: 0, 'x-hot': true },
  },
  nativeVoiceEnabled: {
    titleKey: 'config.field.nativeVoiceEnabled.title',
    descKey: 'config.field.nativeVoiceEnabled.desc',
    schema: { type: 'boolean', 'x-hot': true },
  },
};

const CONFIG_GROUPS = [
  {
    id: 'world:wechat-claw',
    titleKey: 'config.group.messages',
    fields: ['inboundTrigger', 'imageCaptionWindowSec', 'segmentEnabled', 'segmentPace', 'segmentMaxParts', 'segmentMaxTotalSec'],
  },
  {
    id: 'world:wechat-claw:attachments',
    titleKey: 'config.group.attachments',
    fields: ['receiveImages', 'receiveVideos', 'receiveVoices', 'receiveFiles', 'maxInboundMediaMb', 'inboxDir', 'sendExtraDirs'],
  },
  {
    id: 'world:wechat-claw:visual-media',
    titleKey: 'config.group.visualMedia',
    fields: ['imageMaxMb', 'imageMaxEdge', 'imageMaxCount', 'videoFrames', 'ffmpegSource', 'ffmpegProxyUrl'],
  },
  {
    id: 'world:wechat-claw:network',
    titleKey: 'config.group.network',
    fields: ['networkMode', 'proxyUrl', 'forceIpv4'],
  },
  {
    id: 'world:wechat-claw:debug',
    titleKey: 'config.group.debug',
    fields: ['nativeProgressEnabled', 'nativeVoiceEnabled'],
  },
] as const satisfies readonly { id: string; titleKey: WechatLocaleKey; fields: readonly ConfigFieldKey[] }[];

export function wechatClawConfigGroups(language: string, i18n: LocaleResolver = DEFAULT_I18N): ConfigGroup[] {
  const dict = i18n.resolve(normalizeLang(language));
  return CONFIG_GROUPS.map(group => ({
    id: group.id,
    owner: 'world:wechat-claw',
    schema: {
      type: 'object',
      title: dict[group.titleKey],
      properties: Object.fromEntries(group.fields.map((key) => {
        const bp = CONFIG_FIELD_BLUEPRINTS[key];
        const field: SchemaProperty = {
          ...bp.schema,
          title: dict[bp.titleKey],
          description: formatMessage(dict[bp.descKey], bp.descVars),
        };
        return ['worlds.wechat-claw.' + key, field];
      })),
    },
  }));
}

/** 给 WebUI 的文案；界面语言只影响这里，不影响发给模型的文本。 */
export function wechatClawText(language: string = 'zh', i18n: LocaleResolver = DEFAULT_I18N) {
  const dict = i18n.resolve(normalizeLang(language));
  return {
    label: dict['ui.label'],
    lamp: dict['ui.lamp'],
    panelTitle: dict['ui.panelTitle'],
    promptTitle: dict['ui.promptTitle'],
    promptDesc: dict['ui.promptDesc'],
    statusConnected: dict['ui.statusConnected'],
    statusUnbound: dict['ui.statusUnbound'],
    statusBinding: dict['ui.statusBinding'],
    statusConnecting: dict['ui.statusConnecting'],
    statusError: dict['ui.statusError'],
    hintReady: (who: string) => (who ? formatMessage(dict['ui.hintReadyNamed'], { who }) : dict['ui.hintReady']),
    hintUnbound: dict['ui.hintUnbound'],
    badgeAccount: dict['ui.badgeAccount'],
    badgeLast: dict['ui.badgeLast'],
    badgeState: dict['ui.badgeState'],
  };
}
