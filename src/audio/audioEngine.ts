import { audioUrl, cues, musicFile, type Cue, type SoundSettings } from './audioConfig';

// One engine per guest experience. AudioContext is created only in a real user gesture.
export class AudioEngine {
  private context?: AudioContext;
  private musicGain?: GainNode;
  private fxGain?: GainNode;
  private readonly music = new Audio();
  private readonly abort = new AbortController();
  private readonly raw = new Map<Cue, Promise<ArrayBuffer | undefined>>();
  private readonly decoded = new Map<Cue, Promise<AudioBuffer | undefined>>();
  private readonly active = new Set<AudioBufferSourceNode>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly seen = new Set<string>();
  private lastScroll = -Infinity;
  private revision = 0;
  private playRevision = 0;
  private disposed = false;
  private started = false;
  private duckUntil = 0;
  private duckTimer?: ReturnType<typeof setTimeout>;
  constructor(private settings: SoundSettings, private reportBlocked: (blocked: boolean) => void) {
    this.music.preload = 'none';
    this.music.loop = true;
    this.music.src = audioUrl(musicFile);
    this.music.addEventListener('error', this.musicError);
    document.addEventListener('visibilitychange', this.visibility);
    window.addEventListener('pagehide', this.hide);
    window.addEventListener('pageshow', this.visibility);
  }
  preload() {
    if (this.disposed) return;
    for (const cue of Object.keys(cues) as Cue[]) this.fetchCue(cue);
  }
  private fetchCue(cue: Cue) {
    let pending = this.raw.get(cue);
    if (!pending) {
      pending = fetch(audioUrl('sfx/' + cues[cue].file + '.mp3'), { signal: this.abort.signal })
        .then(response => { if (!response.ok) throw Error('Audio unavailable'); return response.arrayBuffer(); })
        .catch(() => { this.raw.delete(cue); return undefined; });
      this.raw.set(cue, pending);
    }
    return pending;
  }
  private buffer(cue: Cue, ctx: AudioContext) {
    let pending = this.decoded.get(cue);
    if (!pending) {
      pending = this.fetchCue(cue).then(bytes => bytes && !this.disposed ? ctx.decodeAudioData(bytes.slice(0)) : undefined)
        .catch(() => undefined).then(buffer => { if (!buffer) this.decoded.delete(cue); return buffer; });
      this.decoded.set(cue, pending);
    }
    return pending;
  }
  private musicWanted() { return this.started && this.settings.enabled && this.settings.music && this.settings.musicVolume > 0 && !document.hidden && !this.disposed; }
  private fxWanted() { return this.started && this.settings.enabled && this.settings.effects && this.settings.effectsVolume > 0 && !document.hidden && !this.disposed; }
  private musicError = () => { if (this.musicWanted()) this.reportBlocked(true); };
  // Call directly from a click/touch handler, never after awaiting a promise.
  unlock() {
    if (this.disposed) return;
    this.started = true;
    if (!this.settings.enabled || document.hidden) return;
    try {
      if (!this.context) {
        const Legacy = (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        const AudioCtor = window.AudioContext || Legacy;
        if (AudioCtor) {
          const ctx = new AudioCtor();
          this.context = ctx;
          this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0;
          this.fxGain = ctx.createGain(); this.fxGain.gain.value = this.settings.effectsVolume;
          ctx.createMediaElementSource(this.music).connect(this.musicGain);
          this.musicGain.connect(ctx.destination); this.fxGain.connect(ctx.destination);
        }
      }
      if (this.context && this.context.state !== 'running') {
        void this.context.resume().catch(() => { if (!this.disposed && this.settings.enabled) this.reportBlocked(true); });
      }
    } catch { /* Music can still fall back to the HTML audio element. */ }
    this.syncMusic(true);
    const ctx = this.context;
    if (ctx && this.settings.effects) for (const cue of Object.keys(cues) as Cue[]) void this.buffer(cue, ctx);
  }
  private gain(node: GainNode | undefined, value: number, time = 0.06) {
    if (!node || !this.context || this.context.state === 'closed') return;
    const param = node.gain; const now = this.context.currentTime;
    param.cancelScheduledValues(now); param.setTargetAtTime(value, now, time);
  }
  private targetMusic(fade = false) {
    const target = this.musicWanted() ? this.settings.musicVolume * (performance.now() < this.duckUntil ? 0.48 : 1) : 0;
    if (this.musicGain) this.gain(this.musicGain, target, fade ? 0.55 : 0.10);
    else { try { this.music.volume = target; } catch { /* Browser volume support varies. */ } }
  }
  private syncMusic(fade = false) {
    this.targetMusic(fade);
    if (!this.musicWanted()) { this.playRevision++; this.music.pause(); return; }
    if (!this.music.paused) return;
    const revision = ++this.playRevision;
    try {
      void this.music.play().then(() => {
        if (this.disposed) return;
        if (!this.musicWanted()) { this.music.pause(); return; }
        if (revision === this.playRevision) this.reportBlocked(false);
      }).catch(() => { if (!this.disposed && revision === this.playRevision && this.musicWanted()) this.reportBlocked(true); });
    } catch { if (this.musicWanted()) this.reportBlocked(true); }
  }
  setSettings(next: SoundSettings) {
    this.settings = next;
    if (!this.fxWanted()) this.stopEffects();
    this.gain(this.fxGain, this.fxWanted() ? next.effectsVolume : 0);
    this.syncMusic();
    if (!next.enabled || !next.music) this.reportBlocked(false);
  }
  private stopEffects() {
    this.revision++;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    for (const source of this.active) { try { source.stop(); } catch { /* Already stopped. */ } }
    this.active.clear();
    clearTimeout(this.duckTimer); this.duckUntil = 0;
    this.targetMusic();
  }
  private hide = () => { this.stopEffects(); this.playRevision++; this.music.pause(); };
  private visibility = () => {
    if (document.hidden) this.hide();
    else if (this.started) { if (this.context?.state !== 'running') void this.context?.resume().catch(() => {}); this.syncMusic(true); }
  };
  private duck(ms: number) {
    this.duckUntil = performance.now() + ms; this.targetMusic();
    clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => { this.duckUntil = 0; this.targetMusic(); }, ms);
  }
  play(cue: Cue, options: { once?: string; scroll?: boolean; delay?: number; duck?: number } = {}) {
    if (options.once) { if (this.seen.has(options.once)) return; this.seen.add(options.once); }
    if (!this.fxWanted() || !this.context || !this.fxGain) return;
    const revision = this.revision;
    const run = () => {
      if (!this.fxWanted() || revision !== this.revision) return;
      if (options.scroll) {
        const now = performance.now(); if (now - this.lastScroll < 650) return; this.lastScroll = now;
      }
      const ctx = this.context!; const deadline = performance.now() + 1000;
      void this.buffer(cue, ctx).then(buffer => {
        if (!buffer || this.disposed || revision !== this.revision || !this.fxWanted() || ctx.state !== 'running' || performance.now() > deadline) return;
        if (this.active.size >= 3) return;
        const source = ctx.createBufferSource(); const gain = ctx.createGain();
        source.buffer = buffer; gain.gain.value = cues[cue].gain;
        source.connect(gain); gain.connect(this.fxGain!); this.active.add(source);
        source.onended = () => { this.active.delete(source); source.disconnect(); gain.disconnect(); };
        if (options.duck) this.duck(options.duck);
        try { source.start(); } catch { this.active.delete(source); source.disconnect(); gain.disconnect(); }
      });
    };
    if (options.delay) { const timer = setTimeout(() => { this.timers.delete(timer); run(); }, options.delay); this.timers.add(timer); }
    else run();
  }
  dispose() {
    this.disposed = true; this.abort.abort(); this.stopEffects(); this.music.pause();
    this.music.removeEventListener('error', this.musicError); this.music.removeAttribute('src'); this.music.load();
    document.removeEventListener('visibilitychange', this.visibility); window.removeEventListener('pagehide', this.hide); window.removeEventListener('pageshow', this.visibility);
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
    this.raw.clear(); this.decoded.clear(); this.seen.clear();
  }
}
