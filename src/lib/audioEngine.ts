import { AlarmToneId } from '../types';

const TONE_URLS: Record<AlarmToneId, string> = {
  pulse: '/alarms/pulse.wav',
  siren: '/alarms/siren.wav',
  klaxon: '/alarms/klaxon.wav',
  chime: '/alarms/chime.wav',
};

const SUCCESS_URL = '/alarms/success.wav';

class AlarmAudioEngine {
  private ctx: AudioContext | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private previewAudio: HTMLAudioElement | null = null;
  private synthLoopTimer: number | null = null;
  private escalationTimer: number | null = null;
  private currentVolume = 0.85;
  private targetVolume = 0.95;
  private isPlaying = false;
  private activeTone: AlarmToneId = 'klaxon';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): boolean {
    if (typeof window === 'undefined') return false;
    let ok = false;
    const ctx = this.ensureContext();
    if (ctx) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        ok = ctx.state === 'running';
      } catch {
        // Ignore unlock error
      }
    }

    // Prime an offline Audio element silently so iOS/Android WebView allows future looping
    try {
      const a = new Audio(TONE_URLS.pulse);
      a.volume = 0.001;
      const p = a.play();
      if (p) {
        p.then(() => {
          a.pause();
          a.currentTime = 0;
        }).catch(() => {});
      }
    } catch {
      // Ignore
    }

    return ok;
  }

  private updateMediaSession(label: string) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Alarm: ${label}`,
        artist: 'ChronoGrid',
        album: 'Complete wake-up check to stop',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.playbackState = 'playing';
    } catch {
      // Ignore unsupported media session implementations
    }
  }

  private clearMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = 'none';
    } catch {
      // Ignore
    }
  }

  private playSynthBurst(tone: AlarmToneId, volume: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.15, Math.min(1, volume)), now);
    gain.connect(ctx.destination);

    if (tone === 'siren') {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.45);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.9);
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.5, now + 0.04);
      env.gain.linearRampToValueAtTime(0.001, now + 0.92);
      osc.connect(env);
      env.connect(gain);
      osc.start(now);
      osc.stop(now + 0.94);
      return;
    }

    const freqs =
      tone === 'klaxon'
        ? [784, 1175, 622, 932]
        : tone === 'chime'
          ? [880, 1108.73, 1318.5, 1760]
          : [1046.5, 1046.5, 1046.5, 1320];

    freqs.forEach((freq, i) => {
      const start = now + i * 0.14;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = tone === 'chime' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.001, start);
      env.gain.exponentialRampToValueAtTime(0.45, start + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(env);
      env.connect(gain);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  private startSynthFallback(tone: AlarmToneId) {
    if (this.synthLoopTimer !== null) return;
    this.playSynthBurst(tone, this.currentVolume);
    this.synthLoopTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.playSynthBurst(this.activeTone, this.currentVolume);
    }, 900);
  }

  public startAlarm(
    tone: AlarmToneId,
    escalate = true,
    maxVolume = 0.95,
    label = 'Wake-Up Alarm'
  ): void {
    this.stop();
    this.isPlaying = true;
    this.activeTone = tone;
    this.targetVolume = Math.max(0.2, Math.min(1, maxVolume));
    this.currentVolume = escalate ? Math.max(0.35, this.targetVolume * 0.5) : this.targetVolume;

    this.updateMediaSession(label);

    // Primary: Offline bundled WAV via HTMLAudioElement (louder & more reliable on Android/iOS lock screens)
    try {
      const audio = new Audio(TONE_URLS[tone]);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.currentVolume;
      this.activeAudio = audio;

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Fallback to Web Audio synthesizer if HTMLAudioElement is blocked
          if (this.isPlaying) {
            this.startSynthFallback(tone);
          }
        });
      }
    } catch {
      this.startSynthFallback(tone);
    }

    if (escalate) {
      this.escalationTimer = window.setInterval(() => {
        if (!this.isPlaying) return;
        this.currentVolume = Math.min(this.targetVolume, this.currentVolume + 0.1);
        if (this.activeAudio) {
          this.activeAudio.volume = this.currentVolume;
        }
      }, 2800);
    }
  }

  public preview(tone: AlarmToneId, volume = 0.9): void {
    this.stopPreview();
    const clampedVol = Math.max(0.2, Math.min(1, volume));
    try {
      const audio = new Audio(TONE_URLS[tone]);
      audio.loop = false;
      audio.volume = clampedVol;
      this.previewAudio = audio;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          this.playSynthBurst(tone, clampedVol);
        });
      }
    } catch {
      this.playSynthBurst(tone, clampedVol);
    }
  }

  public stopPreview(): void {
    if (this.previewAudio) {
      try {
        this.previewAudio.pause();
        this.previewAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.previewAudio = null;
    }
  }

  public playSuccess(volume = 0.75): void {
    try {
      const audio = new Audio(SUCCESS_URL);
      audio.volume = Math.max(0.2, Math.min(1, volume));
      audio.play().catch(() => {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          const t = now + idx * 0.08;
          osc.frequency.setValueAtTime(freq, t);
          env.gain.setValueAtTime(0.001, t);
          env.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
          env.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          osc.connect(env);
          env.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.45);
        });
      });
    } catch {
      // Ignore
    }
  }

  public stop(): void {
    this.isPlaying = false;
    this.stopPreview();
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeAudio = null;
    }
    if (this.synthLoopTimer !== null) {
      clearInterval(this.synthLoopTimer);
      this.synthLoopTimer = null;
    }
    if (this.escalationTimer !== null) {
      clearInterval(this.escalationTimer);
      this.escalationTimer = null;
    }
    this.clearMediaSession();
  }
}

export const audioEngine = new AlarmAudioEngine();
