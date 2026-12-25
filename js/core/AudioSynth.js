import MusicSynth, { TRACK_LIST } from './MusicSynth.js';

// Each layer specifies a waveform, linear frequency automation and an independent gain envelope.
const SOUNDS = {
  sfx_swing: [80, [['noise', [800, 300], 0.17, 0.08, 0, 'bandpass']]],
  sfx_hit: [60, [['triangle', [180, 60], 0.23, 0.09]]],
  sfx_arrow: [60, [['sawtooth', [1200, 400], 0.065, 0.07]]],
  sfx_fireball: [120, [['noise', [350, 80], 0.34, 0.28, 0, 'lowpass']]],
  sfx_potion: [150, [['sine', [320, 580, 460], 0.15, 0.14]]],
  sfx_pickup: [60, [['sine', [880], 0.11, 0.06], ['sine', [1175], 0.12, 0.065, 0.045]]],
  sfx_drop_rare: [200, [[1046, 0], [1318, 0.08], [1568, 0.16]]
    .map(([pitch, start]) => ['triangle', [pitch], 0.11, 0.16, start])],
  sfx_levelup: [500, [[523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.36]]
    .map(([pitch, start]) => ['square', [pitch], 0.05, start === 0.36 ? 0.24 : 0.12, start])],
  sfx_enchant_ok: [200, [['sine', [987, 1480], 0.16, 0.35], ['triangle', [1480], 0.06, 0.25, 0.10]]],
  sfx_enchant_fail: [300, [['sawtooth', [620, 95], 0.095, 0.45],
    ['noise', [1800, 380], 0.24, 0.43, 0.02, 'bandpass']]],
  sfx_teleport: [300, [['sine', [440, 1320], 0.13, 0.45], ['noise', [500, 2400], 0.09, 0.4, 0, 'bandpass']]],
  sfx_death: [1000, [['sawtooth', [220, 110], 0.17, 0.75, 0, 'lowpass', 460]]],
};

export { TRACK_LIST };

export class AudioSynth {
  muted = false;
  sfxVolume = 0.85;
  lastPlayed = new Map();

  constructor(bus, { unlockTarget = globalThis.document, contextFactory } = {}) {
    // 單例防護：同頁絕不同時存在兩個 AudioSynth 實例
    if (unlockTarget && globalThis.__hvActiveAudio && globalThis.__hvActiveAudio !== this) {
      try { globalThis.__hvActiveAudio.dispose(); } catch { /* noop */ }
    }
    if (unlockTarget) globalThis.__hvActiveAudio = this;

    this.bus = bus;
    this.unlockTarget = unlockTarget;
    this.tabId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    this.contextFactory = contextFactory ?? (() => {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      return Context ? new Context() : null;
    });
    this.music = new MusicSynth({
      onTrackChange: (info) => bus?.emit('music:change', info),
    });

    // 跨分頁互斥鎖：新開啟的分頁播放音樂時，自動暫停舊分頁的音樂，避免雙分頁重疊播放
    if (unlockTarget && typeof globalThis.BroadcastChannel === 'function') {
      try {
        this.channel = new globalThis.BroadcastChannel('chuxia_audio_owner');
        this.channel.onmessage = (e) => {
          if (e.data?.type === 'claim' && e.data.id !== this.tabId) {
            this.music.setPaused(true);
            if (this.audioCtx?.state === 'running') void this.audioCtx.suspend?.().catch(() => {});
          }
        };
      } catch { /* 瀏覽器不支援則略過 */ }
    }

    this.onGesture = () => { void this.unlock(); };
    this.unsubscribers = [];
    if (bus?.on) {
      this.unsubscribers.push(
        bus.on('sound:play', ({ soundId }) => this.play(soundId)),
        bus.on('game:started', () => this.music.setScene('game')),
        bus.on('player:zone', ({ zoneId }) => this.music.setZone(zoneId)),
        bus.on('combat:hit', ({ targetId, source }) => {
          const isBoss = typeof targetId === 'string' && targetId.includes('boss');
          if (source === 'player' || source === 'monster') {
            this.music.noteCombat({ isBoss });
          }
        }),
        bus.on('player:died', () => this.music.setDead(true)),
        bus.on('victory:triggered', () => this.music.triggerVictory(24)),
      );
    }
    unlockTarget?.addEventListener('pointerdown', this.onGesture, true);
    unlockTarget?.addEventListener('click', this.onGesture, true);
    unlockTarget?.addEventListener('keydown', this.onGesture, true);
    this.onPageExit = () => this.dispose();
    this.onVisibility = () => {
      if (this.disposed) return;
      if (globalThis.document?.hidden) {
        this.music.setPaused(true);
        if (this.audioCtx?.state === 'running') void this.audioCtx.suspend?.().catch(() => {});
      } else if (!this.muted) {
        this.claimOwnership();
        if (this.audioCtx?.state === 'suspended') {
          void this.audioCtx.resume?.().then(() => {
            if (!this.disposed && !this.muted && !globalThis.document?.hidden) this.music.setPaused(false);
          }).catch(() => {});
        } else if (this.audioCtx?.state === 'running') {
          this.music.setPaused(false);
        }
      }
    };
    globalThis.window?.addEventListener('pagehide', this.onPageExit);
    globalThis.window?.addEventListener('beforeunload', this.onPageExit);
    globalThis.document?.addEventListener('visibilitychange', this.onVisibility);
  }

  claimOwnership() {
    try { this.channel?.postMessage({ type: 'claim', id: this.tabId }); } catch { /* noop */ }
  }

  async unlock() {
    if (this.disposed) return false;
    try {
      if (!this.audioCtx) {
        this.audioCtx = this.contextFactory();
        if (!this.audioCtx) return false;
        this.master = this.audioCtx.createDynamicsCompressor();
        this.output = this.audioCtx.createGain();
        this.output.gain.value = Number(!this.muted);
        this.sfxBus = this.audioCtx.createGain();
        this.sfxBus.gain.value = this.sfxVolume;
        this.sfxBus.connect(this.master);
        this.master.connect(this.output).connect(this.audioCtx.destination);
        this.music.attach(this.audioCtx, this.master);
      }
      if (this.muted) {
        this.music.setMuted(true);
        if (this.audioCtx.state === 'running') await this.audioCtx.suspend?.();
        return false;
      }
      this.claimOwnership();
      if (this.audioCtx.state !== 'running') await this.audioCtx.resume();
      if (this.disposed || this.audioCtx.state !== 'running') return false;
      this.music.setPaused(Boolean(globalThis.document?.hidden));
      this.music.syncTrack(false);
      this.detachGesture();
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.music.setMuted(this.muted);
    if (this.output && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.output.gain.cancelScheduledValues(now);
      this.output.gain.setValueAtTime(this.muted ? 0 : 1, now);
    }
    if (this.audioCtx && !this.disposed) {
      if (this.muted) {
        if (this.audioCtx.state === 'running') void this.audioCtx.suspend?.().catch(() => {});
      } else if (!globalThis.document?.hidden) {
        if (this.audioCtx.state === 'suspended') {
          void this.audioCtx.resume?.().then(() => this.music.syncTrack(false)).catch(() => {});
        }
      }
    } else if (!this.muted && !this.disposed) {
      void this.unlock();
    }
    return this.muted;
  }

  toggleMute() { return this.setMuted(!this.muted); }

  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.audioCtx.currentTime, 0.02);
    return this.sfxVolume;
  }

  setMusicEnabled(enabled) { return this.music.setEnabled(enabled); }
  setMusicVolume(vol) { return this.music.setVolume(vol); }
  setManualTrack(trackId) { return this.music.setManualTrack(trackId); }
  setScene(scene) { this.music.setScene(scene); }
  setDead(dead) { this.music.setDead(dead); }
  noteCombat(opts) { this.music.noteCombat(opts); }
  clearBossCombat() { this.music.clearBossCombat(); }
  getMusicInfo() { return { ...this.music.getInfo(), muted: this.muted, sfxVolume: this.sfxVolume, tracks: TRACK_LIST }; }

  play(id) {
    if (this.disposed || this.muted || this.sfxVolume <= 0.001 || this.audioCtx?.state !== 'running' || !Object.hasOwn(SOUNDS, id)) return false;
    const [throttleMs, layers] = SOUNDS[id];
    const now = this.audioCtx.currentTime;
    if (now - (this.lastPlayed.get(id) ?? -Infinity) < throttleMs / 1000) return false;
    this.lastPlayed.set(id, now);
    for (const layer of layers) this.playLayer(now, layer);
    return true;
  }

  playLayer(now, [waveform, pitches, volume, duration, delay = 0, filterType, cutoff]) {
    const ctx = this.audioCtx;
    const start = now + delay;
    const stop = start + duration;
    const envelope = ctx.createGain();
    let source;
    let filter;
    let frequency;
    if (waveform === 'noise') {
      source = ctx.createBufferSource();
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      source.buffer = this.noise;
    } else {
      source = ctx.createOscillator();
      source.type = waveform;
      frequency = source.frequency;
    }
    if (filterType) {
      filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = 0.8;
      if (cutoff) filter.frequency.value = cutoff;
      if (!frequency) frequency = filter.frequency;
      source.connect(filter).connect(envelope);
    } else {
      source.connect(envelope);
    }
    frequency.setValueAtTime(pitches[0], start);
    for (let i = 1; i < pitches.length; i++) {
      frequency.linearRampToValueAtTime(pitches[i], start + duration * i / (pitches.length - 1));
    }
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration * 0.2));
    envelope.gain.exponentialRampToValueAtTime(0.0001, stop);
    envelope.connect(this.sfxBus ?? this.master);
    source.onended = () => { source.disconnect(); filter?.disconnect(); envelope.disconnect(); };
    source.start(start);
    source.stop(stop);
  }

  detachGesture() {
    this.unlockTarget?.removeEventListener('pointerdown', this.onGesture, true);
    this.unlockTarget?.removeEventListener('click', this.onGesture, true);
    this.unlockTarget?.removeEventListener('keydown', this.onGesture, true);
  }

  dispose() {
    this.disposed = true;
    if (globalThis.__hvActiveAudio === this) globalThis.__hvActiveAudio = null;
    this.detachGesture();
    globalThis.window?.removeEventListener('pagehide', this.onPageExit);
    globalThis.window?.removeEventListener('beforeunload', this.onPageExit);
    globalThis.document?.removeEventListener('visibilitychange', this.onVisibility);
    try { this.channel?.close(); } catch { /* noop */ }
    this.music.dispose();
    for (const unsub of this.unsubscribers) {
      if (typeof unsub === 'function') unsub();
    }
    if (this.audioCtx?.state && this.audioCtx.state !== 'closed') void this.audioCtx.close().catch(() => {});
  }
}

export default AudioSynth;
