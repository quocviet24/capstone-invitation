export const musicFile = 'bgm/felicity.mp3';
export const cues = {
  click: { file: 'button-click', gain: 0.72 },
  envelope: { file: 'envelope-open', gain: 0.95 },
  paper: { file: 'paper-slide', gain: 0.50 },
  sparkle: { file: 'magic-sparkle', gain: 0.65 },
  whoosh: { file: 'soft-whoosh', gain: 0.38 },
  chime: { file: 'crystal-chime', gain: 0.42 },
  pop: { file: 'soft-pop', gain: 0.34 },
  success: { file: 'success', gain: 0.90 },
  meow: { file: 'meow', gain: 0.85 },
} as const;
export type Cue = keyof typeof cues;
export type SoundSettings = { enabled: boolean; music: boolean; effects: boolean; musicVolume: number; effectsVolume: number };
export const defaults: SoundSettings = { enabled: true, music: true, effects: true, musicVolume: 0.30, effectsVolume: 0.60 };
const key = 'capstone-audio-v1';
export function loadSettings(): SoundSettings {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}') as Partial<SoundSettings> | null;
    const flag = (v: unknown, fallback: boolean) => typeof v === 'boolean' ? v : fallback;
    const volume = (v: unknown, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
    return { enabled: flag(value?.enabled, true), music: flag(value?.music, true), effects: flag(value?.effects, true), musicVolume: volume(value?.musicVolume, defaults.musicVolume), effectsVolume: volume(value?.effectsVolume, defaults.effectsVolume) };
  } catch { return { ...defaults }; }
}
export function saveSettings(value: SoundSettings) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Optional storage. */ } }
export const audioUrl = (file: string) => import.meta.env.BASE_URL + 'audio/' + file;
