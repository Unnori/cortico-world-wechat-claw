/** 服务端与浏览器面板共享的 TTS 纯类型与数值边界（零 Node / 框架运行时依赖）。 */
export type TtsProtocol = 'openai' | 'gpt-sovits';

export interface TtsSettings {
  ttsEnabled: boolean;
  ttsProtocol: TtsProtocol;
  ttsBaseUrl: string;
  ttsModel: string;
  ttsVoice: string;
  ttsSpeed: number;
}

export interface TtsPanelState extends TtsSettings {
  keyConfigured: boolean;
}

export const TTS_SPEED_MIN = 0.25;
export const TTS_SPEED_MAX = 4;
