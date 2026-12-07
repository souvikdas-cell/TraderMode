/* Director: one cancellable, pausable timeline per scene.
   Pointer travels to the exact centre of a control, presses it, the App responds, then the caption lands. */

export const CANCEL = Symbol("cancel");
const EASE = "cubic-bezier(.23,1,.32,1)";

export class Director {
  constructor({ stage, fx, phoneVP, phoneZoom, store, story }) {
    Object.assign(this, { stage, fx, phoneVP, phoneZoom, store, story });
    this.pointer = document.createElement("div");
    this.pointer.className = "pointer";
    this.pointer.innerHTML = `<i></i>`;
    fx.appendChild(this.pointer);
    this.callout = null;
    this.token = null;
    this.paused = false;
    this.anims = new Set();
    this.zoomState = { z: 1, x: 0, y: 0 };
    this.speed = 1.35;
    this.reduced = false;
    this.ptr = { x: 0, y: 0, shown: false };
  }

  /* ---------- geometry ---------- */
  scale() { const r = this.stage.getBoundingClientRect(); return r.width / this.stage.offsetWidth || 1; }
  toStage(rect) {
    const s = this.scale(), st = this.stage.getBoundingClientRect();
    return { x: (rect.left - st.left) / s, y: (rect.top - st.top) / s, w: rect.width / s, h: rect.height / s };
  }
  el(hit, quiet) {
    // A hit is a data-hit id, or a CSS selector starting with "." resolved inside the phone.
    const e = typeof hit === "string" ? (hit.startsWith(".") ? this.store.el.querySelector(hit) : this.store.query(hit)) : hit;
    if (!e && !quiet) console.warn("[director] missing target", hit);
    return e;
  }

  /* ---------- lifecycle ---------- */
  run(fn) {
    this.cancel();
    const tok = (this.token = { dead: false });
    const ctx = this.ctx(tok);
    return Promise.resolve()
      .then(() => fn(ctx))
      .then(() => ({ done: true }))
      .catch((e) => { if (e === CANCEL) return { done: false }; console.error(e); return { done: false, error: e }; })
      .finally(() => { if (this.token === tok) this.hidePointer(); });
  }
  cancel() {
    if (this.token) this.token.dead = true;
    this.anims.forEach((a) => { try { a.cancel(); } catch (_) {} });
    this.anims.clear();
    this.clearCallout(true);
    this.hidePointer(true);
    this.resetZoom(true);
    this.paused = false;
  }
  pause() { this.paused = true; this.anims.forEach((a) => a.pause()); }
  resume() { this.paused = false; this.anims.forEach((a) => a.play()); }

  track(anim) {
    this.anims.add(anim);
    if (this.paused) anim.pause();
    // If the page stops rendering (hidden tab), animations stall; a timer fallback keeps the timeline moving.
    const timing = anim.effect && anim.effect.getComputedTiming ? anim.effect.getComputedTiming() : {};
    const limit = (timing.endTime || 1000) + 400;
    const fallback = new Promise((res) => {
      const t0 = performance.now(); let pausedFor = 0, last = t0;
      const tickF = () => { const n = performance.now(); if (this.paused) pausedFor += n - last; last = n; if (n - t0 - pausedFor >= limit) { try { anim.finish(); } catch (_) {} return res(); } if (anim.playState === "finished" || anim.playState === "idle") return res(); setTimeout(tickF, 60); };
      setTimeout(tickF, 60);
    });
    const done = Promise.race([anim.finished.catch(() => {}), fallback]).finally(() => this.anims.delete(anim));
    return done;
  }

  ctx(tok) {
    const D = this;
    const alive = () => { if (tok.dead) throw CANCEL; };
    const wait = (ms) => new Promise((res, rej) => {
      let left = ms / D.speed, last = performance.now();
      const loop = () => {
        if (tok.dead) return rej(CANCEL);
        const now = performance.now();
        if (!D.paused) left -= now - last;
        last = now;
        if (left <= 0) return res();
        setTimeout(loop, Math.min(40, Math.max(4, left)));
      };
      setTimeout(loop, 4);
    });
    const c = {
      store: D.store,
      get s() { return D.store.s; },
      wait: async (ms) => { alive(); await wait(ms); alive(); },
      async move(hit, { dur = 650, dx = 0, dy = 0 } = {}) {
        alive();
        const e = D.el(hit); if (!e) return;
        const r = D.toStage(e.getBoundingClientRect());
        const to = { x: r.x + r.w / 2 + dx, y: r.y + r.h / 2 + dy };
        await D.movePointer(to, dur, tok);
        alive();
      },
      async tap(hit, opts = {}) {
        alive();
        const e = D.el(hit); if (!e) return;
        if (!opts.keep) await D.clearCallout(false);
        await c.move(hit, opts);
        await D.press(tok);
        const a = e.closest("[data-act]") || e.querySelector("[data-act]");
        if (a && a.dataset.act !== "hint") D.store.dispatch(a.dataset.act, a.dataset.arg, "demo");
        await wait(opts.after ?? 450); alive();
      },
      act(a, arg) { alive(); D.store.dispatch(a, arg, "demo"); },
      async say(hit, text, opts = {}) { alive(); await D.say(hit, text, opts, tok); alive(); },
      async unsay() { alive(); await D.clearCallout(false); alive(); },
      async zoom(hit, z = 1.7, align) { alive(); await D.zoom(hit, z, tok, align); alive(); },
      step(i) { D.story && D.story.step(i); },
      async drag(type, toPrice, { steps = 14, dur = 1100 } = {}) {
        alive();
        const s = D.store.s; const p = s.positions[s.positions.length - 1]; if (!p) return;
        const from = type === "target" ? p.tgt : p.sl;
        await c.move(`${type}-tag`, { dur: 600 });
        await D.press(tok, true);
        D.store.s.dragging = type;
        for (let i = 1; i <= steps; i++) {
          const price = from + (toPrice - from) * (i / steps);
          D.store.dispatch("setBracket", { type, price }, "demo");
          const e = D.el(`${type}-tag`);
          if (e) { const r = D.toStage(e.getBoundingClientRect()); D.setPointer({ x: D.ptr.x, y: r.y + r.h / 2 }); }
          await wait(dur / steps); alive();
        }
        D.store.s.dragging = null; D.store.render();
        D.release();
      },
      async slide(hit, action, arg, to, { steps = 10, dur = 900 } = {}) {
        alive();
        const e = D.el(hit); if (!e) return;
        const min = +e.min, max = +e.max, from = +e.value;
        const r0 = D.toStage(e.getBoundingClientRect());
        const xAt = (v) => r0.x + 8 + (v - min) / (max - min) * (r0.w - 16);
        await D.movePointer({ x: xAt(from), y: r0.y + r0.h / 2 }, 600, tok);
        await D.press(tok, true);
        for (let i = 1; i <= steps; i++) {
          const v = Math.round((from + (to - from) * (i / steps)) * 100) / 100;
          D.store.dispatch(action, { arg, value: v }, "demo");
          D.setPointer({ x: xAt(v), y: r0.y + r0.h / 2 });
          await wait(dur / steps); alive();
        }
        D.release();
      },
      async clock(rate, every) { D.store.startClock(rate, every); },
    };
    return c;
  }

  /* ---------- pointer ---------- */
  setPointer({ x, y }) { this.ptr.x = x; this.ptr.y = y; this.pointer.style.transform = `translate(${x}px, ${y}px)`; }
  async movePointer(to, dur, tok) {
    if (!this.ptr.shown) {
      // Enter from just below the target so the eye follows it in.
      this.setPointer({ x: to.x + 40, y: to.y + 70 });
      this.pointer.classList.add("on"); this.ptr.shown = true;
    }
    const from = { x: this.ptr.x, y: this.ptr.y };
    if (this.reduced || dur === 0) { this.setPointer(to); return; }
    const a = this.pointer.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: `translate(${to.x}px, ${to.y}px)` }], { duration: dur / this.speed, easing: EASE, fill: "forwards" });
    await this.track(a);
    if (tok.dead) throw CANCEL;
    a.cancel();
    this.setPointer(to);
  }
  async press(tok, hold = false) {
    this.pointer.classList.add("down");
    const ring = document.createElement("b"); ring.className = "ripple";
    this.pointer.appendChild(ring);
    const a = ring.animate([{ transform: "scale(.4)", opacity: 0.55 }, { transform: "scale(2.4)", opacity: 0 }], { duration: 520, easing: "ease-out" });
    a.finished.then(() => ring.remove()).catch(() => ring.remove());
    await new Promise((r) => setTimeout(r, 140));
    if (tok.dead) throw CANCEL;
    if (!hold) this.pointer.classList.remove("down");
  }
  release() { this.pointer.classList.remove("down"); }
  hidePointer(now) {
    this.pointer.classList.remove("on", "down"); this.ptr.shown = false;
  }

  /* ---------- callouts ---------- */
  async say(hit, text, { side = "left", tone = "", width = 230 } = {}, tok) {
    // Callouts sit in the gap between the story and the phone; the right edge has no room on a 16:9 stage.
    side = "left";
    await this.clearCallout(false);
    if (tok.dead) throw CANCEL;
    const e = hit ? this.el(hit) : null;
    const ph = this.toStage(this.phoneVP.getBoundingClientRect());
    const box = document.createElement("div");
    box.className = `callout ${tone}`;
    tok.n = (tok.n || 0) + 1;
    box.innerHTML = `<b class="n">${String(tok.n).padStart(2, "0")}</b><p>${text}</p>`;
    box.style.width = width + "px";
    this.fx.appendChild(box);
    const narrow = this.stage.classList.contains("narrow");
    if (narrow || !e) {
      box.classList.add("bar");
      box.style.left = ph.x + "px"; box.style.width = ph.w + "px";
      box.style.top = ph.y + ph.h + 8 + "px";
    } else {
      const h = box.offsetHeight;
      const r0 = this.toStage(e.getBoundingClientRect());
      const cy0 = Math.max(ph.y + 10, Math.min(r0.y + r0.h / 2, ph.y + ph.h - 10));
      const top = Math.max(70, Math.min(cy0 - h / 2, this.stage.offsetHeight - h - 80));
      const left = side === "left" ? ph.x - width - 44 : ph.x + ph.w + 44;
      const x1 = side === "left" ? left + width : left, y1 = top + h / 2;
      box.style.left = left + "px"; box.style.top = top + "px";
      const leader = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      leader.setAttribute("class", "leader");
      leader.innerHTML = `<path/><circle r="4"/>`;
      this.fx.appendChild(leader);
      const ring = document.createElement("div"); ring.className = "focus-ring";
      this.fx.appendChild(ring);
      box._leader = leader; box._ring = ring;
      // Ring and leader re-measure the control every frame tick: the phone re-renders, zooms and scrolls,
      // so a one-off measurement drifts. The ring is clipped to the phone screen.
      const place = () => {
        const el = this.el(hit, true);
        if (!el || !el.isConnected) return;
        const p = this.toStage(this.phoneVP.getBoundingClientRect());
        const r = this.toStage(el.getBoundingClientRect());
        if (r.w === 0 && r.h === 0) return;
        const L = Math.max(r.x - 4, p.x + 2), T = Math.max(r.y - 4, p.y + 2);
        const R = Math.min(r.x + r.w + 4, p.x + p.w - 2), B = Math.min(r.y + r.h + 4, p.y + p.h - 2);
        const empty = R - L < 4 || B - T < 4;
        ring.style.display = empty ? "none" : "";
        leader.style.display = empty ? "none" : "";
        if (empty) return;
        Object.assign(ring.style, { left: L + "px", top: T + "px", width: R - L + "px", height: B - T + "px" });
        const cy = Math.max(T + 2, Math.min((T + B) / 2, B - 2));
        const x2 = side === "left" ? L : R;
        leader.querySelector("path").setAttribute("d", `M${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${cy}, ${x2} ${cy}`);
        const c = leader.querySelector("circle"); c.setAttribute("cx", x2); c.setAttribute("cy", cy);
      };
      place();
      const follow = () => { if (this.callout !== box && !box.isConnected) return; place(); box._timer = setTimeout(follow, 50); };
      box._timer = setTimeout(follow, 50);
    }
    this.callout = box;
    const parts = [box, box._leader, box._ring].filter(Boolean);
    const anims = parts.map((p) => p.animate([{ opacity: 0, transform: p === box ? "translateY(6px)" : "none" }, { opacity: 1, transform: "none" }], { duration: this.reduced ? 1 : 320, easing: EASE, fill: "both" }));
    await Promise.all(anims.map((a) => this.track(a)));
  }
  async clearCallout(now) {
    const c = this.callout; if (!c) return;
    this.callout = null;
    clearTimeout(c._timer);
    const parts = [c, c._leader, c._ring].filter(Boolean);
    if (now || this.reduced) { parts.forEach((p) => p.remove()); return; }
    await Promise.all(parts.map((p) => Promise.race([p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).finished.catch(() => {}), new Promise((r) => setTimeout(r, 400))])));
    parts.forEach((p) => p.remove());
  }

  /* ---------- zoom inside the phone ---------- */
  async zoom(hit, z, tok, align) {
    const vp = this.phoneVP, inner = this.phoneZoom;
    const W = inner.offsetWidth, H = inner.offsetHeight;
    let to = { z: 1, x: 0, y: 0 };
    if (hit) {
      const e = this.el(hit); if (!e) return;
      // measure in unzoomed coordinates
      const cur = this.zoomState;
      const vr = vp.getBoundingClientRect(), er = e.getBoundingClientRect();
      const k = vr.width / W;
      const cx = ((er.left + er.width / 2 - vr.left) / k - cur.x) / cur.z;
      const cy = ((er.top + er.height / 2 - vr.top) / k - cur.y) / cur.z;
      let x = W / 2 - cx * z, y = H / 2 - cy * z;
      x = Math.min(0, Math.max(W - W * z, x)); y = Math.min(0, Math.max(H - H * z, y));
      if (align === "left") x = 0;
      to = { z, x, y };
    }
    const from = this.zoomState;
    this.zoomState = to;
    const tf = (s) => `translate(${s.x}px, ${s.y}px) scale(${s.z})`;
    if (this.reduced) { inner.style.transform = tf(to); return; }
    const a = inner.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: 760 / this.speed, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" });
    await this.track(a);
    if (tok && tok.dead) throw CANCEL;
    inner.style.transform = tf(to);
    a.cancel();
  }
  resetZoom(now) {
    this.zoomState = { z: 1, x: 0, y: 0 };
    this.phoneZoom.getAnimations().forEach((a) => a.cancel());
    this.phoneZoom.style.transform = "";
  }
}
