/* Sound effects, and the silent clock that paces captions and demos.
   The clock runs on the timings in assets/captions; there is no spoken voice. */

let ctx = null;
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
  return ctx;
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

/* ---------- caption clock ---------- */
export class Narrator {
  constructor() {
    this.captionsOn = localStorage.getItem("tmg-captions") !== "0";
    this.track = null; this.listeners = new Set(); this.lastCue = null;
    this.clock = { running: false, t0: 0, offset: 0 };
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(e) { this.listeners.forEach((fn) => fn(e)); }

  load(track) {
    this.stop();
    this.track = track; this.lastCue = null; this.gate = null; this.gated = false;
  }
  play(from = 0) {
    if (!this.track) return;
    this.clock = { running: true, t0: performance.now(), offset: from };
    this.loop();
  }
  /* Gate: the clock holds just before time t until the scene catches up (null opens it). Keeps captions and visuals locked. */
  gateAt(t) {
    this.gate = t;
    if (this.gated) { this.gated = false; this.resume(); }
  }
  pause() { this.clock = { running: false, t0: 0, offset: this.time }; }
  resume() { if (!this.gated) this.play(this.time); } // held for the scene: gateAt opens it
  stop() { this.clock = { running: false, t0: 0, offset: 0 }; this.track = null; clearTimeout(this.tm); this.emit({ type: "caption", text: "" }); }
  get time() { return this.clock.offset + (this.clock.running ? ((performance.now() - this.clock.t0) / 1000) * (this.rate || 1) : 0); }
  get playing() { return this.clock.running; }
  setCaptions(on) { this.captionsOn = on; localStorage.setItem("tmg-captions", on ? "1" : "0"); this.emit({ type: "caption", text: on && this.lastCue ? this.lastCue.text : "" }); }

  /* Emits cue and caption events from the clock. */
  loop() {
    clearTimeout(this.tm);
    const step = () => {
      if (!this.track) return;
      const t = this.time;
      const cue = this.track.cues.find((c) => t >= c.start && t < c.end + (c.hold || 0.25)) || null;
      if (cue !== this.lastCue) {
        this.lastCue = cue;
        this.emit({ type: "caption", text: cue && this.captionsOn ? cue.text : "" });
        if (cue) this.emit({ type: "cue", id: cue.id, cue });
      }
      // A late timer can overshoot the gate, so hold exactly at it.
      if (this.gate != null && !this.gated && this.playing && t >= this.gate) { this.gated = true; this.clock = { running: false, t0: 0, offset: this.gate }; }
      if (this.playing && t >= this.track.duration) { this.clock = { running: false, t0: 0, offset: this.track.duration }; this.emit({ type: "end" }); return; }
      this.tm = setTimeout(step, 40); // one timer: keeps running in background tabs, never doubles up
    };
    step();
  }
  /* Resolves when the clock reaches time t (seconds), or the track has finished. */
  until(t, tok) {
    return new Promise((res, rej) => {
      const chk = () => { if (tok && tok.dead) return rej(tok.reason); if (!this.track || this.time >= Math.min(t, this.track.duration) - 0.01) return res(); setTimeout(chk, 30); };
      chk();
    });
  }
  cueById(id) { return this.track ? this.track.cues.find((c) => c.id === id) : null; }
  /* Resolves when the clock reaches a cue start. Scripts await this instead of fixed timers. */
  at(id, tok) { const cue = this.cueById(id); return cue ? this.until(cue.start + 0.01, tok) : Promise.resolve(); }
}
