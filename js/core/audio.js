/* ============================================================
   audio.js — WebAudio synthesizer. All SFX and music are
   generated in code (no audio files). Everything is wrapped so
   the game runs silently but perfectly if audio is unavailable.

   Browsers only allow sound after the first click/keypress, so
   unlock() is called from the first user gesture (see main.js).
   ============================================================ */

class AudioSys {
  constructor(settings) {
    this.settings = settings;   // live reference to save.settings
    this.ctx = null;
    this.ok = false;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuf = null;
    this.lastPlayed = {};       // sfx throttling
    this.voices = 0;            // concurrent voice cap
    this.maxVoices = 26;

    // music state
    this.musicMode = null;      // 'menu' | 'calm' | 'tense' | 'collapse' | null
    this.pendingMode = "menu";
    this._musicTimer = null;
    this._nextStep = 0;
    this._step = 0;
    this._chordIdx = 0;
  }

  /** Create the AudioContext (must be triggered by a user gesture). */
  unlock() {
    if (this.ok || this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.master);

      // pre-render 1s of white noise for percussive sounds
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.ok = true;
      this.applyVolumes();
      if (this.pendingMode) this.setMusicMode(this.pendingMode);
    } catch (e) {
      this.ok = false; // silent mode — game continues fine
    }
  }

  applyVolumes() {
    if (!this.ok) return;
    const s = this.settings;
    this.master.gain.value = s.master;
    this.sfxGain.gain.value = s.sfx;
    this.musicGain.gain.value = s.music * 0.55;
  }

  resume() {
    if (this.ok && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  /* ---------------- SFX primitives ---------------- */

  _tone(o) {
    if (!this.ok || this.voices >= this.maxVoices) return;
    try {
      const t0 = this.ctx.currentTime + (o.delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(o.freq, t0);
      if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + o.dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.vol, t0 + (o.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g);
      g.connect(o.dest || this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + o.dur + 0.05);
      this.voices++;
      osc.onended = () => { this.voices--; };
    } catch (e) { /* never let audio kill the game */ }
  }

  _noise(o) {
    if (!this.ok || this.voices >= this.maxVoices) return;
    try {
      const t0 = this.ctx.currentTime + (o.delay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = o.highpass ? "highpass" : "lowpass";
      f.frequency.value = o.filter || 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.vol, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      src.connect(f); f.connect(g); g.connect(o.dest || this.sfxGain);
      src.start(t0);
      src.stop(t0 + o.dur + 0.05);
      this.voices++;
      src.onended = () => { this.voices--; };
    } catch (e) { /* ignore */ }
  }

  /* ---------------- named SFX ----------------
     sfx(name) is the only call gameplay code uses.
     Add a new sound: add a case below.            */
  sfx(name, opt) {
    if (!this.ok) return;
    const now = performance.now() / 1000;
    const throttle = { shoot: 0.07, hit: 0.05, enemyDie: 0.05, pickup: 0.04, zap: 0.09, beam: 0.15 }[name] || 0.03;
    if (now - (this.lastPlayed[name] || 0) < throttle) return;
    this.lastPlayed[name] = now;
    const pitch = (opt && opt.pitch) || 1;

    switch (name) {
      case "click": this._tone({ freq: 720, freqEnd: 520, type: "square", dur: 0.05, vol: 0.08 }); break;
      case "back": this._tone({ freq: 480, freqEnd: 340, type: "square", dur: 0.06, vol: 0.07 }); break;
      case "pickup": this._tone({ freq: 620 * pitch, freqEnd: 980 * pitch, type: "sine", dur: 0.07, vol: 0.07 }); break;
      case "shoot": this._tone({ freq: 520, freqEnd: 300, type: "triangle", dur: 0.05, vol: 0.028 }); break;
      case "shootHeavy": this._tone({ freq: 230, freqEnd: 110, type: "sawtooth", dur: 0.1, vol: 0.05 }); break;
      case "zap":
        this._tone({ freq: 950, freqEnd: 180, type: "square", dur: 0.08, vol: 0.05 });
        this._noise({ dur: 0.06, vol: 0.03, filter: 3200, highpass: true });
        break;
      case "beam": this._tone({ freq: 1350, freqEnd: 850, type: "sine", dur: 0.14, vol: 0.045 }); break;
      case "hit": this._noise({ dur: 0.04, vol: 0.035, filter: 2400 }); break;
      case "enemyDie":
        this._tone({ freq: 270, freqEnd: 70, type: "sawtooth", dur: 0.12, vol: 0.06 });
        break;
      case "eliteDie":
        this._tone({ freq: 200, freqEnd: 40, type: "sawtooth", dur: 0.4, vol: 0.18 });
        this._noise({ dur: 0.3, vol: 0.14, filter: 800 });
        break;
      case "hurt":
        this._tone({ freq: 140, freqEnd: 55, type: "sawtooth", dur: 0.22, vol: 0.22 });
        this._noise({ dur: 0.12, vol: 0.12, filter: 900 });
        break;
      case "explosion":
        this._noise({ dur: 0.32, vol: 0.2, filter: 900 });
        this._tone({ freq: 95, freqEnd: 38, type: "sine", dur: 0.3, vol: 0.2 });
        break;
      case "mine": this._tone({ freq: 340, freqEnd: 480, type: "triangle", dur: 0.08, vol: 0.05 }); break;
      case "levelup": {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => this._tone({ freq: f, type: "triangle", dur: 0.22, vol: 0.12, delay: i * 0.07 }));
        break;
      }
      case "evolve": {
        const notes = [392, 523.25, 659.25, 783.99, 1174.66];
        notes.forEach((f, i) => this._tone({ freq: f, type: "sawtooth", dur: 0.4, vol: 0.09, delay: i * 0.09 }));
        this._noise({ dur: 0.8, vol: 0.05, filter: 5200, highpass: true, delay: 0.2 });
        break;
      }
      case "chest": {
        [660, 880, 1320].forEach((f, i) => this._tone({ freq: f, type: "sine", dur: 0.2, vol: 0.1, delay: i * 0.09 }));
        break;
      }
      case "heal": this._tone({ freq: 620, freqEnd: 930, type: "sine", dur: 0.16, vol: 0.09 }); break;
      case "magnet": this._tone({ freq: 440, freqEnd: 1400, type: "sine", dur: 0.3, vol: 0.09 }); break;
      case "warn":
        this._tone({ freq: 196, type: "square", dur: 0.16, vol: 0.14 });
        this._tone({ freq: 155.56, type: "square", dur: 0.16, vol: 0.14, delay: 0.2 });
        break;
      case "bossWarn":
        [0, 0.28, 0.56].forEach((d) => {
          this._tone({ freq: 175, freqEnd: 130, type: "sawtooth", dur: 0.24, vol: 0.2, delay: d });
        });
        this._noise({ dur: 0.7, vol: 0.08, filter: 400 });
        break;
      case "victory": {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
        notes.forEach((f, i) => this._tone({ freq: f, type: "triangle", dur: 0.5, vol: 0.12, delay: i * 0.12 }));
        break;
      }
      case "death":
        this._tone({ freq: 220, freqEnd: 40, type: "sawtooth", dur: 1.1, vol: 0.25 });
        this._noise({ dur: 0.9, vol: 0.12, filter: 500 });
        break;
    }
  }

  /* ---------------- generative music ----------------
     A simple looping progression (Am → F → C → G) played as a
     filtered pad + bass pulse, with an arpeggio and percussion
     joining as the run intensifies. One "step" = an 8th note. */

  setMusicMode(mode) {
    this.pendingMode = mode;
    if (!this.ok) return;
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
    if (!mode) return;
    this._nextStep = this.ctx.currentTime + 0.1;
    this._step = 0;
    this._chordIdx = 0;
    this._musicTimer = setInterval(() => this._musicTick(), 140);
  }

  _musicParams() {
    switch (this.musicMode) {
      case "menu": return { bpm: 68, cutoff: 700, arp: false, perc: false, padVol: 0.16 };
      case "calm": return { bpm: 86, cutoff: 950, arp: false, perc: false, padVol: 0.14 };
      case "tense": return { bpm: 102, cutoff: 1500, arp: true, perc: false, padVol: 0.13 };
      case "collapse": return { bpm: 118, cutoff: 2400, arp: true, perc: true, padVol: 0.12 };
      default: return { bpm: 90, cutoff: 900, arp: false, perc: false, padVol: 0.12 };
    }
  }

  _musicTick() {
    if (!this.ok || !this.musicMode) return;
    try {
      const p = this._musicParams();
      const stepDur = 60 / p.bpm / 2; // 8th note
      // chords as frequency arrays: Am, F, C, G
      const chords = [
        [110.0, 130.81, 164.81, 220.0],
        [87.31, 130.81, 174.61, 220.0],
        [98.0, 130.81, 164.81, 196.0],
        [98.0, 123.47, 146.83, 196.0],
      ];
      while (this._nextStep < this.ctx.currentTime + 0.35) {
        const t = this._nextStep;
        const stepInBar = this._step % 8;
        if (stepInBar === 0) {
          this._chordIdx = (Math.floor(this._step / 8)) % chords.length;
          // pad: two detuned saws through a lowpass, one bar long
          const chord = chords[this._chordIdx];
          const barDur = stepDur * 8;
          for (let i = 0; i < 3; i++) {
            const f = this.ctx.createBiquadFilter();
            f.type = "lowpass"; f.frequency.value = p.cutoff;
            f.connect(this.musicGain);
            this._tone({
              freq: chord[i] * 2 * (1 + rand(-0.002, 0.002)),
              type: "sawtooth", dur: barDur * 0.95, vol: p.padVol / 3,
              attack: 0.3, dest: f,
            });
          }
        }
        const chord = chords[this._chordIdx];
        // bass pulse on beats
        if (stepInBar % 2 === 0) {
          this._tone({ freq: chord[0], type: "sine", dur: stepDur * 0.9, vol: 0.14, dest: this.musicGain });
        }
        // arpeggio on every 8th
        if (p.arp) {
          const note = chord[(this._step % 4) === 3 ? 1 : (this._step % 4)] * 4;
          this._tone({ freq: note, type: "triangle", dur: stepDur * 0.8, vol: 0.05, dest: this.musicGain });
        }
        // percussion tick
        if (p.perc && stepInBar % 2 === 0) {
          this._noise({ dur: 0.05, vol: stepInBar === 0 ? 0.07 : 0.04, filter: 5000, highpass: true, delay: t - this.ctx.currentTime, dest: this.musicGain });
        }
        this._nextStep += stepDur;
        this._step++;
      }
    } catch (e) { /* music must never crash the game */ }
  }
}
