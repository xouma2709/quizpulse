'use client';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

class SoundManager {
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = localStorage.getItem('quizpulse_muted') === '1';
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('quizpulse_muted', this.muted ? '1' : '0');
    }
    return this.muted;
  }

  vibrate(pattern: number | number[]): void {
    if (this.muted || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported devices
    }
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.12, delay = 0): void {
    if (this.muted) return;
    const ctx = getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  tap(): void {
    this.playTone(520, 0.05, 'triangle', 0.07);
    this.vibrate(10);
  }

  tick(): void {
    this.playTone(880, 0.04, 'sine', 0.05);
  }

  correct(streak = 1): void {
    const pitchBoost = Math.min(1.4, 1 + (streak - 1) * 0.07);
    this.playTone(523.25 * pitchBoost, 0.12, 'triangle', 0.14, 0);
    this.playTone(659.25 * pitchBoost, 0.14, 'triangle', 0.14, 0.08);
    this.playTone(783.99 * pitchBoost, 0.22, 'sine', 0.16, 0.16);
    this.vibrate([18, 30, 28]);
  }

  wrong(): void {
    this.playTone(230, 0.18, 'sawtooth', 0.09, 0);
    this.playTone(175, 0.28, 'sawtooth', 0.09, 0.12);
    this.vibrate([45, 35, 45]);
  }

  victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.playTone(n, 0.24, 'triangle', 0.14, idx * 0.09));
    this.vibrate([25, 40, 25, 40, 60]);
  }
}

export const sound = new SoundManager();
