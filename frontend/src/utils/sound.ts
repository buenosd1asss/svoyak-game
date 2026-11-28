import { SoundEffectType } from '@svoyak/shared';

const STORAGE_KEY = 'svoyak_sound_enabled';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean;

  constructor() {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    this.enabled = saved === null ? true : saved === 'true';
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(val: boolean): void {
    this.enabled = val;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, String(val));
    }
  }

  toggle(): boolean {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.play('buzzPress');
    }
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    startOffset = 0,
    volume = 0.22,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(effect: SoundEffectType): void {
    if (!this.enabled) return;

    switch (effect) {
      case 'buzzPress':
        this.playTone(520, 0.09, 'triangle', 0, 0.2, 680);
        break;

      case 'buzzWin':
        this.playTone(587.33, 0.12, 'sawtooth', 0, 0.22);
        this.playTone(880, 0.24, 'triangle', 0.1, 0.28);
        break;

      case 'correct':
        this.playTone(523.25, 0.14, 'triangle', 0, 0.22);
        this.playTone(659.25, 0.14, 'triangle', 0.11, 0.24);
        this.playTone(783.99, 0.16, 'triangle', 0.22, 0.25);
        this.playTone(1046.5, 0.35, 'sine', 0.33, 0.26);
        break;

      case 'wrong':
        this.playTone(260, 0.22, 'sawtooth', 0, 0.2, 185);
        this.playTone(185, 0.38, 'sawtooth', 0.2, 0.22, 110);
        break;

      case 'questionOpen':
        this.playTone(330, 0.12, 'sine', 0, 0.18);
        this.playTone(440, 0.12, 'sine', 0.09, 0.2);
        this.playTone(659.25, 0.24, 'triangle', 0.18, 0.22);
        break;

      case 'modifierReveal':
        this.playTone(440, 0.12, 'square', 0, 0.16);
        this.playTone(554.37, 0.12, 'square', 0.1, 0.16);
        this.playTone(659.25, 0.12, 'square', 0.2, 0.18);
        this.playTone(880, 0.35, 'sawtooth', 0.3, 0.2, 1174);
        break;

      case 'roundTransition':
        this.playTone(392, 0.16, 'triangle', 0, 0.22);
        this.playTone(523.25, 0.16, 'triangle', 0.15, 0.24);
        this.playTone(659.25, 0.16, 'triangle', 0.3, 0.24);
        this.playTone(783.99, 0.45, 'triangle', 0.45, 0.28);
        break;

      case 'gameFinish':
        this.playTone(523.25, 0.18, 'triangle', 0, 0.24);
        this.playTone(659.25, 0.18, 'triangle', 0.16, 0.24);
        this.playTone(783.99, 0.18, 'triangle', 0.32, 0.25);
        this.playTone(1046.5, 0.24, 'triangle', 0.48, 0.26);
        this.playTone(1318.5, 0.6, 'sine', 0.68, 0.28);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
