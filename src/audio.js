// Pure Web Audio API 16-bit Chiptune SFX & Music Engine (Multi-World + Boss Theme)
class RetroAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.starMode = false;
    this.bossMode = false;
    this.worldIndex = 0;
    this.isPlayingBgm = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopBgm();
    } else if (this.isPlayingBgm) {
      this.startBgm();
    }
    return this.enabled;
  }

  tone(freq, duration, type = "square", gainVal = 0.08, delay = 0, slideTo = null) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration = 0.08, gainVal = 0.06, delay = 0) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1400;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  jump() {
    this.tone(240, 0.14, "square", 0.075, 0, 560);
  }

  doubleJump() {
    this.tone(420, 0.1, "square", 0.07, 0, 780);
    this.tone(620, 0.12, "triangle", 0.07, 0.04, 980);
  }

  coin() {
    this.tone(987.77, 0.07, "square", 0.07, 0);
    this.tone(1318.51, 0.18, "square", 0.07, 0.065);
  }

  bump() {
    this.tone(180, 0.08, "triangle", 0.11, 0, 95);
    this.tone(260, 0.07, "square", 0.05, 0.02, 340);
  }

  crumble() {
    this.noise(0.09, 0.045, 0);
    this.tone(160, 0.09, "triangle", 0.06, 0, 75);
  }

  powerup() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((n, i) => this.tone(n, 0.09, "square", 0.065, i * 0.055));
  }

  stomp() {
    this.tone(360, 0.09, "square", 0.085, 0, 140);
    this.tone(540, 0.11, "triangle", 0.08, 0.05, 760);
  }

  bossHit() {
    this.tone(220, 0.12, "sawtooth", 0.1, 0, 90);
    this.tone(660, 0.14, "square", 0.08, 0.06, 920);
    this.noise(0.14, 0.08, 0);
  }

  bossDefeat() {
    const notes = [330, 392, 493.88, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.15, "square", 0.08, i * 0.08);
      this.tone(n * 0.5, 0.15, "triangle", 0.07, i * 0.08);
    });
    this.noise(0.32, 0.07, 0.05);
  }

  spring() {
    this.tone(220, 0.24, "square", 0.08, 0, 940);
    this.tone(330, 0.22, "triangle", 0.07, 0.03, 1200);
  }

  checkpoint() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.14, "square", 0.065, i * 0.08));
  }

  achievement() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => {
      this.tone(n, 0.16, "triangle", 0.08, i * 0.075);
      this.tone(n * 0.5, 0.14, "square", 0.04, i * 0.075);
    });
  }

  hurt() {
    this.tone(260, 0.12, "sawtooth", 0.085, 0, 110);
    this.noise(0.12, 0.06, 0.02);
  }

  flagpole() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, i) => this.tone(n, 0.12, "square", 0.07, i * 0.07));
  }

  victory() {
    this.stopBgm();
    const melody = [
      [523.25, 0.00, 0.11],
      [659.25, 0.12, 0.11],
      [783.99, 0.24, 0.11],
      [1046.5, 0.36, 0.22],
      [880.00, 0.60, 0.11],
      [987.77, 0.72, 0.11],
      [1046.5, 0.84, 0.42],
    ];
    melody.forEach(([f, d, len]) => {
      this.tone(f, len, "square", 0.075, d);
      this.tone(f * 0.5, len, "triangle", 0.065, d);
    });
  }

  gameover() {
    this.stopBgm();
    const notes = [
      [440, 0.0, 0.18],
      [392, 0.2, 0.18],
      [349.23, 0.4, 0.18],
      [293.66, 0.62, 0.42],
    ];
    notes.forEach(([f, d, len]) => this.tone(f, len, "sawtooth", 0.065, d));
  }

  startBgm() {
    this.isPlayingBgm = true;
    if (!this.enabled) return;
    if (this.bgmTimer) clearTimeout(this.bgmTimer);

    // Per-world chiptune lead & bass lines (plus intense Boss theme!)
    const tracks = [
      // World 1-1: Bright emerald adventure
      {
        lead: [
          523.25, 0, 659.25, 783.99, 0, 659.25, 880.0, 783.99,
          698.46, 0, 659.25, 587.33, 523.25, 0, 587.33, 0,
          659.25, 0, 783.99, 1046.5, 0, 880.0, 783.99, 659.25,
          587.33, 659.25, 698.46, 587.33, 523.25, 0, 0, 0,
        ],
        bass: [
          130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
          174.61, 0, 196.0, 0, 130.81, 0, 146.83, 0,
          164.81, 0, 196.0, 0, 220.0, 0, 196.0, 0,
          146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0,
        ],
      },
      // World 1-2: Sleek midnight synth-arcade groove (A minor)
      {
        lead: [
          440, 0, 523.25, 659.25, 0, 587.33, 523.25, 493.88,
          440, 0, 392, 440, 523.25, 0, 493.88, 0,
          659.25, 0, 783.99, 880, 0, 783.99, 659.25, 587.33,
          523.25, 587.33, 659.25, 493.88, 440, 0, 0, 0,
        ],
        bass: [
          110, 0, 164.81, 0, 110, 0, 164.81, 0,
          130.81, 0, 196, 0, 146.83, 0, 164.81, 0,
          110, 0, 164.81, 0, 174.61, 0, 196, 0,
          146.83, 0, 164.81, 0, 110, 0, 164.81, 0,
        ],
      },
      // World 1-3: Bouncy sunset athletic climb (G major)
      {
        lead: [
          392, 493.88, 587.33, 0, 783.99, 659.25, 587.33, 0,
          659.25, 587.33, 493.88, 440, 392, 0, 493.88, 0,
          587.33, 659.25, 783.99, 0, 987.77, 880, 783.99, 659.25,
          587.33, 493.88, 440, 493.88, 392, 0, 0, 0,
        ],
        bass: [
          196, 0, 146.83, 0, 196, 0, 146.83, 0,
          164.81, 0, 130.81, 0, 146.83, 0, 196, 0,
          196, 0, 146.83, 0, 164.81, 0, 130.81, 0,
          146.83, 0, 146.83, 0, 196, 0, 146.83, 0,
        ],
      },
      // World 1-4 / Boss: Dramatic Bowser-castle executive showdown (D minor)
      {
        lead: [
          293.66, 349.23, 440, 0, 415.3, 440, 466.16, 440,
          349.23, 0, 329.63, 293.66, 261.63, 293.66, 0, 0,
          440, 466.16, 523.25, 587.33, 0, 523.25, 466.16, 440,
          392, 349.23, 329.63, 349.23, 293.66, 0, 220, 0,
        ],
        bass: [
          146.83, 146.83, 0, 146.83, 138.59, 0, 130.81, 0,
          116.54, 116.54, 0, 116.54, 110, 0, 130.81, 0,
          146.83, 146.83, 0, 146.83, 174.61, 0, 164.81, 0,
          130.81, 0, 110, 0, 146.83, 0, 110, 0,
        ],
      },
    ];

    const tickMs = () => {
      if (this.starMode) return 102;
      if (this.bossMode) return 118;
      return this.worldIndex === 2 ? 136 : 150;
    };

    const scheduleNext = () => {
      if (!this.isPlayingBgm || !this.enabled) return;
      const track = this.bossMode ? tracks[3] : tracks[this.worldIndex % tracks.length];
      const idx = this.bgmStep % track.lead.length;
      const l = track.lead[idx];
      const b = track.bass[idx];
      const mult = this.starMode ? 1.122 : 1.0;

      if (l > 0) this.tone(l * mult, 0.11, this.bossMode ? "sawtooth" : "square", this.bossMode ? 0.024 : 0.028);
      if (b > 0) this.tone(b * mult, 0.13, "triangle", 0.044);
      if (idx % 4 === 2 || (this.bossMode && idx % 2 === 1)) this.noise(0.03, 0.015);

      this.bgmStep++;
      this.bgmTimer = setTimeout(scheduleNext, tickMs());
    };

    scheduleNext();
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.RetroAudio = RetroAudio;
