import { assets } from './Assets';

/**
 * Voices: pre-decoded AudioBuffers from assets/audio/es/<key>.(ogg|mp3).
 * If a clip is missing or cannot be decoded, the same text (voices.json) is spoken with the Web Speech API.
 * Sound effects are synthesised with WebAudio (no files needed).
 */
class AudioManager {
  ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private voiceSrc: AudioBufferSourceNode | null = null;
  private voiceToken = 0;
  private voiceDone: (() => void) | null = null;
  private master!: GainNode;
  speaking = false;
  missing: string[] = [];
  /** called whenever a voice line starts/ends, so characters can animate their beak */
  onSpeak: (talking: boolean) => void = () => {};

  init(): void {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
  }

  async unlock(): Promise<void> {
    this.init();
    if (this.ctx!.state !== 'running') await this.ctx!.resume();
    // Prime speech synthesis voices list (Chrome loads it lazily)
    window.speechSynthesis?.getVoices();
  }

  private ext(): string {
    const a = document.createElement('audio');
    return a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
  }

  async loadVoices(onProgress: (k: number) => void): Promise<void> {
    this.init();
    const keys = Object.keys(assets.voiceText).filter((k) => !k.startsWith('_'));
    const ext = this.ext();
    let n = 0;
    const dir = assets.manifest.voiceDir;
    const queue = [...keys];
    const worker = async () => {
      while (queue.length) {
        const k = queue.shift()!;
        try {
          const res = await fetch(assets.url(`${dir}/${k}.${ext}`));
          if (!res.ok) throw new Error(String(res.status));
          const buf = await this.ctx!.decodeAudioData(await res.arrayBuffer());
          this.buffers.set(k, buf);
        } catch {
          this.missing.push(k);
        }
        onProgress(++n / keys.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  /** Stop the current voice line (if any). */
  stopVoice(): void {
    this.voiceToken++;
    if (this.voiceSrc) {
      this.voiceSrc.onended = null;
      try {
        this.voiceSrc.stop();
      } catch {
        /* already stopped */
      }
      this.voiceSrc = null;
    }
    // settle the interrupted say() so callers waiting on it can continue
    const done = this.voiceDone;
    this.voiceDone = null;
    done?.();
    window.speechSynthesis?.cancel();
    if (this.speaking) {
      this.speaking = false;
      this.onSpeak(false);
    }
  }

  /** Speak one or more voice keys in sequence. Resolves when finished or interrupted. */
  async say(...keys: string[]): Promise<void> {
    this.stopVoice();
    const token = this.voiceToken;
    this.speaking = true;
    this.onSpeak(true);
    for (const k of keys) {
      if (token !== this.voiceToken) return;
      await this.playOne(k, token);
    }
    if (token === this.voiceToken) {
      this.speaking = false;
      this.onSpeak(false);
    }
  }

  private playOne(key: string, token: number): Promise<void> {
    const buf = this.buffers.get(key);
    if (buf && this.ctx) {
      return new Promise((resolve) => {
        const src = this.ctx!.createBufferSource();
        src.buffer = buf;
        src.connect(this.master);
        this.voiceDone = resolve;
        src.onended = () => {
          this.voiceDone = null;
          resolve();
        };
        this.voiceSrc = src;
        src.start();
      });
    }
    return this.speakFallback(assets.voiceText[key] ?? key, token);
  }

  private speakFallback(text: string, token: number): Promise<void> {
    const synth = window.speechSynthesis;
    if (!synth || token !== this.voiceToken) return Promise.resolve();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'es-ES';
      const v = synth.getVoices().find((x) => x.lang.startsWith('es'));
      if (v) u.voice = v;
      u.rate = 0.95;
      u.pitch = 1.1;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      synth.speak(u);
      // safety: never hang the game if the engine does not fire onend
      setTimeout(resolve, 1500 + text.length * 90);
    });
  }

  /** Synthesised sound effects. */
  sfx(kind: 'pop' | 'open' | 'close' | 'match' | 'nomatch' | 'tada' | 'whoosh' | 'click' | 'sparkle'): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime;
    const tone = (freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.25, slideTo?: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0 + start);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + start + dur);
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.exponentialRampToValueAtTime(vol, t0 + start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      o.connect(g).connect(this.master);
      o.start(t0 + start);
      o.stop(t0 + start + dur + 0.05);
    };
    const noise = (start: number, dur: number, vol: number, freq: number) => {
      const len = Math.floor(ctx.sampleRate * dur);
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = ctx.createBufferSource();
      s.buffer = b;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol;
      s.connect(f).connect(g).connect(this.master);
      s.start(t0 + start);
    };
    switch (kind) {
      case 'click':
        tone(660, 0, 0.08, 'triangle', 0.2);
        break;
      case 'pop':
        tone(500, 0, 0.12, 'sine', 0.3, 900);
        break;
      case 'open':
        noise(0, 0.18, 0.5, 1800);
        tone(420, 0, 0.15, 'triangle', 0.12, 700);
        break;
      case 'close':
        noise(0, 0.15, 0.4, 900);
        tone(500, 0, 0.12, 'triangle', 0.1, 300);
        break;
      case 'match':
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.22));
        break;
      case 'nomatch':
        tone(330, 0, 0.18, 'sine', 0.18, 262);
        tone(262, 0.16, 0.22, 'sine', 0.16, 220);
        break;
      case 'tada':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.22));
        tone(1047, 0.5, 0.6, 'sine', 0.15);
        break;
      case 'whoosh':
        noise(0, 0.5, 0.6, 600);
        break;
      case 'sparkle':
        [1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.06, 0.18, 'sine', 0.08));
        break;
    }
  }
}

export const audio = new AudioManager();
