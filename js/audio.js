/* Audio engine: one narrator clock, browser-side voice processing, synthesised sound design.
   The narrator's playback position is the only clock for captions and cued visuals.
   With sound off, or if a file fails, the same clock runs silently from the cue manifest timings. */

let ctx = null;
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
  return ctx;
}

/* ---------- impulse response for a short, bright room ---------- */
function impulse(c, seconds = 1.6, decay = 3.2) {
  const len = Math.floor(c.sampleRate * seconds), buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 40 ? i / 40 : 1);
  }
  return buf;
}

/* ---------- sound design (synthesised, no files) ---------- */
export const SFX = {
  on: localStorage.getItem("tmg-sfx") !== "0",
  bus: null,
  ensure() {
    const c = ac(); if (!c) return null;
    if (c.state === "suspended") c.resume();
    if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = 0.55; this.bus.connect(c.destination); }
    return c;
  },
  set(on) { this.on = on; localStorage.setItem("tmg-sfx", on ? "1" : "0"); },
  // Brief, quiet electronic ignition before the first word.
  ignition() {
    const c = this.ensure(); if (!c || !this.on) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(110, t + 1.2);
    f.type = "lowpass"; f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(2400, t + 1.1); f.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    o.connect(f).connect(g).connect(this.bus); o.start(t); o.stop(t + 2);
    this.noise(t, 1.4, 900, 0.05);
  },
  // Soft interface accent: a short high blip.
  tick(pitch = 1320, vol = 0.07) {
    const c = this.ensure(); if (!c || !this.on) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * 1.5, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.14);
  },
  // Distinctive assembly sound: a rising sweep that lands on a low thump and a bright click.
  assemble() {
    const c = this.ensure(); if (!c || !this.on) return;
    const t = c.currentTime;
    this.noise(t, 0.5, 3000, 0.06, true);
    const sub = c.createOscillator(), sg = c.createGain();
    sub.type = "sine"; sub.frequency.setValueAtTime(120, t + 0.42); sub.frequency.exponentialRampToValueAtTime(48, t + 0.9);
    sg.gain.setValueAtTime(0.0001, t + 0.42); sg.gain.exponentialRampToValueAtTime(0.32, t + 0.45); sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    sub.connect(sg).connect(this.bus); sub.start(t + 0.42); sub.stop(t + 1.2);
    const cl = c.createOscillator(), cg = c.createGain();
    cl.type = "square"; cl.frequency.value = 2400;
    cg.gain.setValueAtTime(0.0001, t + 0.43); cg.gain.exponentialRampToValueAtTime(0.05, t + 0.435); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    cl.connect(cg).connect(this.bus); cl.start(t + 0.43); cl.stop(t + 0.52);
  },
  noise(t, dur, freq, vol, rising) {
    const c = ac(), len = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(rising ? freq / 6 : freq, t); f.frequency.exponentialRampToValueAtTime(rising ? freq : freq / 3, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.bus); s.start(t); s.stop(t + dur);
  },
};

/* ---------- narrator ---------- */
export class Narrator {
  constructor() {
    this.el = new Audio(); this.el.preload = "auto"; this.el.crossOrigin = "anonymous";
    this.sound = localStorage.getItem("tmg-sound") === "1";
    this.captionsOn = localStorage.getItem("tmg-captions") !== "0";
    this.track = null; this.listeners = new Set();
    this.virtual = { running: false, t0: 0, offset: 0 }; // silent clock when there is no audible track
    this.failed = false; this.cinematic = false; this.lastCue = null;
    this.el.addEventListener("error", () => { this.failed = true; if (this.track) this.goVirtual(this.el.currentTime || 0); });
    this.el.addEventListener("ended", () => this.emit({ type: "end" }));
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(e) { this.listeners.forEach((fn) => fn(e)); }

  /* Browser-side processing. Feature narration stays dry and centred; the opening gets the cinematic chain. */
  graph() {
    const c = ac(); if (!c || this.g) return this.g;
    const src = c.createMediaElementSource(this.el);
    const dry = c.createGain(), master = c.createGain(), duck = c.createGain();
    // quiet synthetic layer: a short comb (metallic) on a parallel path
    const comb = c.createDelay(0.05); comb.delayTime.value = 0.0042;
    const fb = c.createGain(); fb.gain.value = 0.55;
    const combOut = c.createGain(); combOut.gain.value = 0;
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
    src.connect(hp).connect(comb); comb.connect(fb).connect(comb); comb.connect(combOut);
    // short spatial reverb send
    const verb = c.createConvolver(); verb.buffer = impulse(c, 1.4, 3.6);
    const verbSend = c.createGain(); verbSend.gain.value = 0;
    src.connect(verbSend).connect(verb);
    // stereo widening: Haas delay on the right side of the wet paths only (the main voice stays centred)
    const split = c.createChannelSplitter(2), merge = c.createChannelMerger(2), haas = c.createDelay(0.05); haas.delayTime.value = 0.014;
    const wet = c.createGain(); wet.gain.value = 1;
    verb.connect(wet); combOut.connect(wet);
    wet.connect(split); split.connect(merge, 0, 0); split.connect(haas, 1).connect(merge, 0, 1);
    // electronic tail: feedback delay, opened only on the brand line
    const tail = c.createDelay(1); tail.delayTime.value = 0.21;
    const tailFb = c.createGain(); tailFb.gain.value = 0.42;
    const tailSend = c.createGain(); tailSend.gain.value = 0;
    const tailLp = c.createBiquadFilter(); tailLp.type = "lowpass"; tailLp.frequency.value = 2600;
    src.connect(tailSend).connect(tail); tail.connect(tailLp).connect(tailFb).connect(tail); tailLp.connect(merge, 0, 0); tailLp.connect(haas);
    src.connect(dry); dry.connect(master); merge.connect(master); master.connect(duck).connect(c.destination);
    this.g = { c, dry, combOut, verbSend, tailSend, master };
    return this.g;
  }
  setCinematic(on) {
    this.cinematic = on;
    const g = this.graph(); if (!g) return;
    const t = g.c.currentTime;
    g.combOut.gain.setTargetAtTime(on ? 0.07 : 0, t, 0.08);
    g.verbSend.gain.setTargetAtTime(on ? 0.22 : 0.03, t, 0.08);
  }
  tailBurst() {
    const g = this.graph(); if (!g) return;
    const t = g.c.currentTime;
    g.tailSend.gain.cancelScheduledValues(t);
    g.tailSend.gain.setValueAtTime(0.0001, t); g.tailSend.gain.linearRampToValueAtTime(0.32, t + 0.05); g.tailSend.gain.setTargetAtTime(0, t + 0.6, 0.12);
  }

  /* ---------- playback ---------- */
  load(track) {
    this.stop();
    this.track = track; this.failed = false; this.lastCue = null; this.gate = null; this.gated = false;
    if (!track) return;
    if (track.src) { this.el.src = track.src; this.el.load(); }
  }
  async play(from = 0) {
    if (!this.track) return;
    // Each play gets a ticket. A start that was overtaken (fast next/back) must not touch the newer track.
    const ticket = (this.ticket = (this.ticket || 0) + 1), track = this.track;
    const stale = () => ticket !== this.ticket || track !== this.track;
    const audible = this.sound && this.track.src && !this.failed;
    // forceMute (evals): the real file plays, so real end-of-file timing is tested, but silently, which needs no tap.
    this.el.muted = !audible || !!this.forceMute;
    if (audible) {
      try {
        await this.start(from, stale);
        if (stale()) return;
        this.virtual.running = false;
      } catch (e) { if (stale() || e.name === "AbortError") return; /* Pause tapped as it started: resume() picks it up */ this.failed = true; this.goVirtual(from); }
    } else this.goVirtual(from);
    this.loop();
  }
  /* Gate: playback holds just before time t until the scene catches up (null opens it). Keeps voice and visuals locked. */
  gateAt(t) {
    this.gate = t;
    // Opening the gate always resumes. A held voice must never be left paused because it drifted past the next mark.
    if (this.gated) { this.gated = false; this.resume(); }
  }
  /* Holds playback exactly at time t. If the timer fired late (busy page, background tab), rewind the overshoot,
     so the next line still starts on its own callout instead of the voice deadlocking past its stop. */
  // Only rewind where the file can really seek there; some servers cannot, and a failed seek jumps to 0.
  canSeekTo(t) { const s = this.el.seekable; for (let i = 0; i < (s ? s.length : 0); i++) if (s.start(i) <= t && s.end(i) >= t && s.end(i) > 0.5) return true; return false; }
  holdAt(t) {
    this.gated = true;
    this.pause();
    if (this.time > t + 0.02) {
      if (this.virtual.paused) this.virtual.offset = t;
      else if (this.canSeekTo(t)) { try { this.el.currentTime = t; } catch (_) {} }
    }
  }
  /* Starts the audible element. Separate so evals can stand in for the browser's play() timing. */
  async start(from, stale) {
    if (!this.forceMute) {
      const c = ac(); if (c && c.state === "suspended") await c.resume();
      if (stale()) return;
      this.graph();
    }
    this.el.currentTime = from;
    this.el.defaultPlaybackRate = this.el.playbackRate = this.rate || 1;
    await this.el.play();
  }
  goVirtual(from) { try { this.el.pause(); } catch (_) {} this.virtual = { running: true, t0: performance.now(), offset: from }; }
  pause() {
    if (this.virtual.running) { this.virtual.offset = this.time; this.virtual.running = false; this.virtual.paused = true; }
    else this.el.pause();
  }
  resume() {
    if (!this.track) return;
    if (this.gated) return; // held for the scene; gateAt opens it
    // Voice turned on while paused or held: carry on with the real recording, not the silent clock.
    if (this.virtual.paused && this.sound && this.track.src && !this.failed) { this.virtual.paused = false; this.play(this.virtual.offset); return; }
    if (this.virtual.paused) { this.virtual = { running: true, t0: performance.now(), offset: this.virtual.offset }; this.loop(); return; }
    if (this.el.src && !this.failed && this.sound) this.el.play().catch(() => this.goVirtual(this.el.currentTime)); else this.goVirtual(this.time);
    this.loop();
  }
  stop() { this.ticket = (this.ticket || 0) + 1; try { this.el.pause(); } catch (_) {} this.virtual = { running: false, t0: 0, offset: 0 }; this.track = null; cancelAnimationFrame(this.raf); clearTimeout(this.tm); this.emit({ type: "caption", text: "" }); }
  get time() {
    if (this.virtual.running) return this.virtual.offset + ((performance.now() - this.virtual.t0) / 1000) * (this.rate || 1);
    if (this.virtual.paused || this.virtual.ended) return this.virtual.offset;
    return this.el.currentTime || 0;
  }
  get playing() { return this.virtual.running || (!this.el.paused && !this.el.ended); }
  setSound(on) {
    this.sound = on; localStorage.setItem("tmg-sound", on ? "1" : "0");
    if (!this.track) return;
    const t = this.time, was = this.playing;
    if (was) { this.pause(); this.virtual.paused = false; this.play(t); }
  }
  setCaptions(on) { this.captionsOn = on; localStorage.setItem("tmg-captions", on ? "1" : "0"); this.emit({ type: "caption", text: on && this.lastCue ? this.lastCue.text : "" }); }

  /* Emits cue and caption events from the playback position. */
  loop() {
    cancelAnimationFrame(this.raf); clearTimeout(this.tm);
    const step = () => {
      if (!this.track) return;
      const t = this.time;
      const cue = this.track.cues.find((c) => t >= c.start && t < c.end + (c.hold || 0.25)) || null;
      if (cue !== this.lastCue) {
        this.lastCue = cue;
        this.emit({ type: "caption", text: cue && this.captionsOn ? cue.text : "" });
        if (cue) this.emit({ type: "cue", id: cue.id, cue });
      }
      if (this.gate != null && !this.gated && this.playing && t >= this.gate) { this.holdAt(this.gate); }
      if (this.track.duration && t >= this.track.duration && this.virtual.running) { this.virtual = { running: false, ended: true, t0: 0, offset: this.track.duration }; this.emit({ type: "end" }); return; }
      this.tm = setTimeout(step, 40); // one timer: keeps running in background tabs, never doubles up
    };
    step();
  }
  /* True once the track has played to its end. The audio file can stop a fraction of a millisecond short of the
     rounded duration in the timing file, so "reached the end" never relies on the exact number. */
  get finished() {
    if (!this.track) return true;
    if (this.virtual.ended) return true;
    const real = !this.virtual.running && !this.virtual.paused;
    return (real && this.el.ended) || (this.track.duration && this.time >= this.track.duration - 0.05);
  }
  /* Resolves when playback reaches time t (seconds), or the track has finished. */
  until(t, tok) {
    return new Promise((res, rej) => {
      const chk = () => { if (tok && tok.dead) return rej(tok.reason); if (!this.track || this.time >= t - 0.01 || this.finished) return res(); setTimeout(chk, 30); };
      chk();
    });
  }
  cueById(id) { return this.track ? this.track.cues.find((c) => c.id === id) : null; }
  /* Resolves when playback reaches a cue start. Scripts await this instead of fixed timers. */
  at(id, tok) {
    const cue = this.track && this.track.cues.find((c) => c.id === id);
    if (!cue) return Promise.resolve();
    return new Promise((res, rej) => {
      const chk = () => { if (tok && tok.dead) return rej(tok.reason); if (!this.track) return res(); if (this.time >= cue.start) return res(); setTimeout(chk, 30); };
      chk();
    });
  }
}
