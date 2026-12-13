import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadSettings, saveSettings, type Cue, type SoundSettings } from './audioConfig';
import { AudioEngine } from './audioEngine';

type PlayOptions = Parameters<AudioEngine['play']>[1];
type AudioState = { settings: SoundSettings; blocked: boolean; started: boolean; unlock: () => void; update: (patch: Partial<SoundSettings>) => void; play: (cue: Cue, options?: PlayOptions) => void };
const AudioContext = createContext<AudioState | null>(null);
export function AudioProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(loadSettings);
  const latest = useRef(settings);
  const engine = useRef<AudioEngine | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [started, setStarted] = useState(false);
  const startedRef = useRef(false);
  useEffect(() => {
    const instance = new AudioEngine(latest.current, setBlocked);
    engine.current = instance;
    instance.preload();
    return () => { engine.current = null; instance.dispose(); };
  }, []);
  const unlock = useCallback(() => { startedRef.current = true; setStarted(true); engine.current?.unlock(); }, []);
  const play = useCallback((cue: Cue, options?: PlayOptions) => engine.current?.play(cue, options), []);
  const update = useCallback((patch: Partial<SoundSettings>) => {
    const old = latest.current; const next = { ...old, ...patch };
    latest.current = next; setSettings(next); saveSettings(next);
    engine.current?.setSettings(next);
    // Re-enabling sound in the settings panel is a user gesture too.
    if (startedRef.current && next.enabled && ((!old.enabled) || (!old.music && next.music) || (!old.effects && next.effects) || (old.musicVolume === 0 && next.musicVolume > 0) || (old.effectsVolume === 0 && next.effectsVolume > 0))) engine.current?.unlock();
  }, []);
  const value = useMemo(() => ({ settings, blocked, started, unlock, update, play }), [settings, blocked, started, unlock, update, play]);
  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}
export const useAudio = () => useContext(AudioContext);
// In admin preview there is deliberately no provider: all calls are harmless no-ops.
export function useRevealSound(visible: boolean, cue: Cue, id?: string, delay = 0) {
  const audio = useAudio(); const play = audio?.play;
  const fired = useRef(false);
  useEffect(() => {
    if (!visible || !play || fired.current) return;
    fired.current = true;
    play(cue, { once: id, scroll: true, delay });
  }, [visible, cue, id, delay, play]);
}
