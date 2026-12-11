import { EntityType } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.06,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playPlantRustle(entity?: EntityType) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const isTree = entity === EntityType.SawitTenera || entity === EntityType.SawitUnggul;
    const now = ctx.currentTime + 0.02;
    const dur = isTree ? 0.14 : 0.1;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(isTree ? 1.8 : 2.5, now);
    filter.frequency.setValueAtTime(isTree ? 950 : 1450, now);
    filter.frequency.exponentialRampToValueAtTime(isTree ? 1750 : 2500, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isTree ? 0.075 : 0.055, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Subtle organic stem/bunch snip pop
    this.playTone(isTree ? 280 : 390, isTree ? 140 : 220, 0.055, 'triangle', 0.045, 0.025);
  }

  playHarvest(entity?: EntityType) {
    // 1. Drone dipping downward servo swoop
    this.playTone(300, 185, 0.08, 'sine', 0.036, 0);
    // 2. Plant leafy rustle & snip
    this.playPlantRustle(entity);
    // 3. Cozy harvest chime (richer for oil palm, bright for grass/cover crop)
    if (entity === EntityType.SawitUnggul) {
      this.playTone(460, 740, 0.11, 'triangle', 0.055, 0.045);
      this.playTone(690, 960, 0.1, 'sine', 0.035, 0.085);
    } else if (entity === EntityType.SawitTenera) {
      this.playTone(430, 680, 0.1, 'triangle', 0.052, 0.045);
    } else if (entity === EntityType.Biogas) {
      this.playTone(580, 920, 0.1, 'triangle', 0.05, 0.04);
    } else {
      this.playTone(540, 790, 0.085, 'triangle', 0.048, 0.04);
    }
  }

  playPlant() {
    this.playTone(310, 410, 0.07, 'sine', 0.045);
  }

  playTill() {
    this.playTone(170, 95, 0.09, 'triangle', 0.055);
  }

  playWater() {
    this.playTone(620, 880, 0.08, 'sine', 0.035);
  }

  playUpgrade() {
    this.playTone(440, 660, 0.12, 'triangle', 0.07);
    setTimeout(() => this.playTone(660, 880, 0.16, 'triangle', 0.065), 90);
  }

  playError() {
    this.playTone(210, 140, 0.15, 'sawtooth', 0.04);
  }
}

export const soundEngine = new SoundEngine();
