/**
 * Pure Web Audio API generative ambient retro-sci-fi soundscape.
 * Channels Vangelis / Brian Eno / Moebius cosmic stillness:
 *  - Warm detuned analog poly-pad through a slow breathing low-pass filter
 *  - Soft filtered high-altitude breeze shimmer
 *  - Occasional distant crystalline pentatonic chime harmonics
 */
export class AstralSoundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.isPlaying = false;
    this.chimeTimer = null;
    this.moodIndex = 0;
    this.padOscs = [];
    this.padFilter = null;
  }

  // Curated open harmonic chords per atmospheric mood
  static CHORDS = [
    [130.81, 196.0, 246.94, 293.66, 392.0],  // Twilight: Cmaj9 open astral
    [146.83, 220.0, 277.18, 329.63, 440.0],  // Courtyard: Dmaj9 sunlit modal
    [110.0, 164.81, 196.0, 246.94, 329.63],  // Memory: Am9 ancient mystique
    [164.81, 246.94, 311.13, 369.99, 493.88],// Solstice: Emaj9 luminous dawn
  ];

  toggle() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  start() {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // Warm analog low-pass filter with slow LFO breathing
      this.padFilter = this.ctx.createBiquadFilter();
      this.padFilter.type = 'lowpass';
      this.padFilter.frequency.value = 540;
      this.padFilter.Q.value = 1.4;
      this.padFilter.connect(this.master);

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.07;
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain);
      lfoGain.connect(this.padFilter.frequency);
      lfo.start();

      // 4 detuned warm sawtooth/triangle voices
      const chord = AstralSoundscape.CHORDS[this.moodIndex];
      for (let i = 0; i < 4; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.value = chord[i];
        osc.detune.value = (i - 1.5) * 6.5;
        g.gain.value = i === 0 ? 0.16 : 0.075;
        osc.connect(g);
        g.connect(this.padFilter);
        osc.start();
        this.padOscs.push(osc);
      }

      // Soft airy wind noise layer
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 460;
      windFilter.Q.value = 2.8;

      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.025;
      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.master);
      noise.start();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.32, now, 0.8);
    this.isPlaying = true;
    this._scheduleChime();
  }

  stop() {
    if (!this.isPlaying || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.0001, now, 0.35);
    this.isPlaying = false;
    if (this.chimeTimer) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
  }

  setMood(index) {
    this.moodIndex = index % AstralSoundscape.CHORDS.length;
    if (!this.ctx || !this.padOscs.length) return;
    const now = this.ctx.currentTime;
    const chord = AstralSoundscape.CHORDS[this.moodIndex];
    this.padOscs.forEach((osc, i) => {
      osc.frequency.setTargetAtTime(chord[i], now, 1.2);
    });
  }

  _scheduleChime() {
    if (!this.isPlaying) return;
    const delay = 2600 + Math.random() * 4400;
    this.chimeTimer = setTimeout(() => {
      this._triggerChime();
      this._scheduleChime();
    }, delay);
  }

  _triggerChime() {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const chord = AstralSoundscape.CHORDS[this.moodIndex];
    const baseFreq = chord[Math.floor(Math.random() * chord.length)] * (Math.random() > 0.45 ? 2 : 4);

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.055, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + 3.5);
  }
}
