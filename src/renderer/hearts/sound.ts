/**
 * Original procedural WebAudio sound synthesizer for Cuori / Hearts.
 * Strictly zero external audio files or assets.
 */
export class HeartsSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') {
      return null;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!this.ctx) {
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    peakGain = 0.08,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        now + durationSec,
      );

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    } catch {
      // Audio playback can fail in headless/restricted environments
    }
  }

  playCardSlide(): void {
    this.playTone(420, 220, 0.055, 'triangle', 0.05);
  }

  playPassSwap(): void {
    this.playTone(360, 520, 0.07, 'sine', 0.06, 0);
    this.playTone(480, 660, 0.08, 'sine', 0.06, 0.05);
  }

  playHeartsBroken(): void {
    this.playTone(587, 440, 0.12, 'triangle', 0.08, 0);
    this.playTone(440, 330, 0.16, 'triangle', 0.08, 0.09);
  }

  playQueenOfSpades(): void {
    this.playTone(311, 196, 0.18, 'sawtooth', 0.07, 0);
    this.playTone(233, 146, 0.24, 'sawtooth', 0.07, 0.14);
  }

  playTrickCollect(wonBySouth: boolean): void {
    if (wonBySouth) {
      this.playTone(392, 494, 0.08, 'sine', 0.05);
    } else {
      this.playTone(330, 262, 0.07, 'sine', 0.04);
    }
  }

  playMoonShot(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.14, 'triangle', 0.08, idx * 0.08);
    });
  }

  playGameOver(southWon: boolean): void {
    if (southWon) {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => {
        this.playTone(n, n, 0.16, 'sine', 0.08, idx * 0.09);
      });
    } else {
      const notes = [392, 349, 311, 262];
      notes.forEach((n, idx) => {
        this.playTone(n, n * 0.96, 0.16, 'triangle', 0.07, idx * 0.09);
      });
    }
  }

  destroy(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
