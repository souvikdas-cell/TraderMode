/* Presentation player: sequencing, controls, routing, autoplay and the hero reveal. */
import * as M from "./sim.js";
import { Store } from "./store.js";
import { Director, CANCEL } from "./director.js";
import { CHAPTERS, RISK } from "./content.js";
import { ladderVisual } from "./visuals.js";

const $ = (sel, el = document) => el.querySelector(sel);
const stage = $("#stage"), storyEl = $("#story"), fx = $("#fx"), heroEl = $("#hero");
const store = new Store($("#phone"));
const story = { step: (i) => highlightStep(i) };
const director = new Director({ stage, fx, phoneVP: $("#vp"), phoneZoom: $("#zoom"), store, story });

/* ---------- beats ---------- */
const BEATS = [{ kind: "hero", id: "intro" }];
CHAPTERS.forEach((ch, ci) => ch.beats.forEach((b, bi) => BEATS.push({ ...b, ch, ci, bi })));
BEATS.push({ kind: "end", id: "end" });

const P = { i: 0, playing: true, runId: 0, demoDone: false, interacted: false, mem: {}, holdTimer: null };
const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
let reduced = reduceMQ.matches || localStorage.getItem("tmg-reduced") === "1";
director.reduced = reduced;
document.documentElement.classList.toggle("reduced", reduced);

/* ---------- stage scaling ---------- */
function fit() {
  const w = window.innerWidth, h = window.innerHeight;
  const narrow = w < 960 || h < 540 || w / h < 1.15;
  stage.classList.toggle("narrow", narrow);
  document.body.classList.toggle("narrow", narrow);
  if (narrow) { stage.style.transform = ""; const ph = Math.min(1, (w - 28) / 406); document.documentElement.style.setProperty("--phs", ph.toFixed(3)); }
  else { const s = Math.min(w / 1600, h / 900); stage.style.transform = `translate(${(w - 1600 * s) / 2}px, ${(h - 900 * s) / 2}px) scale(${s})`; document.documentElement.style.setProperty("--phs", "0.88"); }
}
window.addEventListener("resize", () => { fit(); });
new ResizeObserver(() => fit()).observe(document.documentElement);
fit();

/* ---------- story panel ---------- */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function chapterHead(ch, ci) {
  return `<div class="kick">${ch.flagship ? `<span class="flag">Flagship</span>` : ""}<span>Chapter ${ci + 1} of ${CHAPTERS.length}</span></div><h1>${esc(ch.title)}</h1>`;
}
function benefit(ch) { return `<div class="benefit"><span>Benefit</span><p>${esc(ch.benefit)}</p></div>`; }
function renderStory(b) {
  let html = "";
  if (b.kind === "end") {
    html = `<div class="kick"><span>Wrap-up</span></div><h1>What to tell a customer</h1>
      <ol class="say-list">${CHAPTERS.map((c) => `<li><b>${esc(c.short)}</b><span>${esc(c.say)}</span></li>`).join("")}</ol>
      <p class="risk">${esc(RISK)}</p><div class="end-cta"><a class="btn pri" href="print.html" target="_blank" rel="noopener">Open the printable guide</a><button class="btn" data-go="intro">Watch again</button></div>`;
  } else if (b.kind === "hero") {
    html = "";
  } else {
    const ch = b.ch;
    html = chapterHead(ch, b.ci);
    if (b.kind === "intro") {
      html += `<div class="beat intro"><div class="lab">The moment</div><p class="big">${esc(ch.moment)}</p><div class="lab">The friction</div><p class="big mute">${esc(ch.friction)}</p></div>`;
    } else if (b.kind === "demo") {
      html += `<div class="beat demo"><div class="lab">The feature${b.label ? `: ${esc(b.label.toLowerCase())}` : ""}</div><p class="feat">${esc(ch.feature)}</p>
        ${ch.visual ? `<div class="visual" id="visual"></div>` : `<ol class="steps">${ch.steps.map((s, i) => `<li data-step="${i}">${esc(s)}</li>`).join("")}</ol>`}</div>${benefit(ch)}`;
    } else if (b.kind === "try") {
      html += `<div class="beat try"><div class="lab">Try it</div><p class="prompt">${esc(b.prompt)}</p><p class="status" id="try-status">Use the phone. Autoplay waits for you.</p>
        <ol class="steps small">${ch.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>${benefit(ch)}`;
    }
    if (!(ch.visual && b.kind === "demo")) html += `<div class="where"><span>Where</span>${esc(ch.where)}</div>`;
  }
  const old = storyEl.querySelector(".story-in");
  const fresh = document.createElement("div");
  fresh.className = "story-in";
  fresh.innerHTML = html;
  storyEl.appendChild(fresh);
  if (old) {
    const sameChapter = old.dataset.ch && old.dataset.ch === String(b.ci);
    if (reduced) old.remove();
    else {
      old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" }).finished.then(() => old.remove());
      // Chapter heading persists visually when staying in the same chapter.
      const parts = sameChapter ? fresh.querySelectorAll(".beat, .benefit, .where, .visual") : [fresh];
      parts.forEach((p, k) => p.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: sameChapter ? 420 : 700, delay: 120 + k * 60, easing: "cubic-bezier(.23,1,.32,1)", fill: "both" }));
    }
  }
  fresh.dataset.ch = b.ci ?? "";
  fresh.querySelectorAll("[data-go]").forEach((x) => x.addEventListener("click", () => goId(x.dataset.go)));
  updateVisual();
}
function highlightStep(i) {
  storyEl.querySelectorAll(".story-in:last-child .steps li").forEach((li) => li.classList.toggle("on", +li.dataset.step === i));
}
function updateVisual() {
  const v = document.getElementById("visual"); if (!v) return;
  const g = M.activeTab(store.s);
  v.innerHTML = g && g.type === "grot" ? ladderVisual(g) : "";
}

/* ---------- notes ---------- */
const notesEl = $("#notes");
function renderNotes(b) {
  if (!b.ch) { notesEl.innerHTML = `<h3>Branch note</h3><p>${b.kind === "hero" ? "Let the intro play. It ends on the promise: chart, contract, order, target and stop loss on one screen." : "Close by asking the customer to open Trader Mode on their own phone and set a target and stop loss."}</p><p class="risk">${esc(RISK)}</p>`; return; }
  notesEl.innerHTML = `<h3>Branch note: ${esc(b.ch.title)}</h3><p>${esc(b.ch.note)}</p><div class="sayit"><span>Say it like this</span><p>“${esc(b.ch.say)}”</p></div><p class="risk">${esc(RISK)}</p>`;
}
function toggleNotes(force) { const on = force ?? !document.body.classList.contains("notes-on"); document.body.classList.toggle("notes-on", on); $("#btn-notes").setAttribute("aria-pressed", on); }

/* ---------- navigation ---------- */
function setHash(b) {
  const h = b.kind === "hero" ? "#intro" : b.kind === "end" ? "#end" : `#${b.ch.id}${b.bi ? "/" + b.bi : ""}`;
  if (location.hash !== h) history.replaceState(null, "", h);
}
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h || h === "intro") return 0;
  if (h === "end") return BEATS.length - 1;
  const [id, bi] = h.split("/");
  const k = BEATS.findIndex((b) => b.ch && b.ch.id === id && b.bi === (+bi || 0));
  return k < 0 ? 0 : k;
}
function goId(id) { if (id === "intro") return go(0); const k = BEATS.findIndex((b) => b.ch && b.ch.id === id && b.bi === 0); go(k < 0 ? 0 : k); }

async function go(i, opts = {}) {
  i = Math.max(0, Math.min(BEATS.length - 1, i));
  const from = P.i;
  const runId = ++P.runId;
  clearTimeout(P.holdTimer);
  director.cancel();
  store.clearTimers();
  const revolve = from === 0 && i === 1 && !reduced && !opts.instant;
  if (revolve) {
    // Morph out of the intro: the phone turns away, the hero copy dissolves.
    heroEl.querySelectorAll(".h-promise, .h-cta, .h-skip").forEach((n) => n.animate([{ opacity: getComputedStyle(n).opacity }, { opacity: 0, transform: "translateX(-24px)" }], { duration: 420, fill: "forwards", easing: "cubic-bezier(.4,0,1,1)" }));
    await revolveHalf(true);
    if (runId !== P.runId) return;
  }
  heroCancel(revolve);
  P.i = i; P.demoDone = false; P.interacted = false; P.mem = {};
  const b = BEATS[i];
  setHash(b);
  document.body.dataset.kind = b.kind;
  document.body.classList.toggle("flagship", !!(b.ch && b.ch.flagship));
  store.instant = true;
  store.reset((s) => { if (b.setup) b.setup(s); else if (b.kind === "end") M.withTraderMode(s); else if (b.kind === "hero") heroState(s); });
  store.instant = false;
  renderStory(b);
  renderNotes(b);
  updateChrome();
  if (revolve) { await revolveHalf(false); if (runId !== P.runId) return; }
  if (b.kind === "hero") { runHero(runId); return; }
  if (b.kind === "demo" && b.run) {
    const res = await director.run(b.run);
    if (runId !== P.runId) return;
    P.demoDone = res.done;
    if (res.done) highlightStep(-1);
    if (res.done) hold(reduced ? 1200 : 1600, runId);
  } else if (b.kind === "intro") {
    hold(Math.max(5200, (b.ch.moment.length + b.ch.friction.length) * 42), runId);
  } else if (b.kind === "try") {
    hold(9000, runId, true);
  }
}
function hold(ms, runId, isTry) {
  clearTimeout(P.holdTimer);
  if (!P.playing) return;
  P.holdTimer = setTimeout(() => {
    if (runId !== P.runId || !P.playing) return;
    if (isTry && P.interacted) return; // viewer is trying it; wait for them
    next();
  }, ms);
}
const next = () => go(P.i + 1);
const prev = () => {
  // Previous jumps to the start of the beat if a demo is part-way, else to the previous beat.
  go(P.i - 1);
};
function replayChapter() { const b = BEATS[P.i]; if (!b.ch) return go(P.i); go(BEATS.findIndex((x) => x.ch === b.ch)); }
function setPlaying(on) {
  P.playing = on;
  updateChrome();
  const b = BEATS[P.i];
  if (on) {
    if (b.kind === "demo" && !P.demoDone) go(P.i);
    else if (b.kind === "hero") { if (!heroRunning) go(P.i); }
    else if (b.kind !== "end") hold(900, P.runId);
    director.resume();
  } else {
    clearTimeout(P.holdTimer);
    director.pause();
  }
}

/* viewer interaction pauses autoplay and hands control to them */
$("#phone").addEventListener("pointerdown", (e) => {
  if (!e.isTrusted) return;
  const b = BEATS[P.i];
  P.interacted = true;
  if (b.kind === "demo" && !P.demoDone) { director.cancel(); store.clearTimers(); P.demoDone = true; toast("You are in control. Press Play to replay this step."); }
  if (P.playing && b.kind !== "try") { setPlaying(false); }
  if (b.kind === "try") { clearTimeout(P.holdTimer); const st = $("#try-status"); if (st && !st.classList.contains("ok")) st.textContent = "Go ahead. Next is there when you are ready."; }
}, true);

store.on((ev) => {
  updateVisual();
  const b = BEATS[P.i];
  if (b.kind !== "try" || ev.source === "demo") return;
  const st = $("#try-status"); if (!st || st.classList.contains("ok")) return;
  let ok = false; try { ok = b.check(store.s, ev, P.mem); } catch (_) { ok = false; }
  if (ok) {
    st.textContent = "✓ " + b.success; st.classList.add("ok");
    if (!reduced) st.animate([{ transform: "scale(.96)", opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 360, easing: "cubic-bezier(.23,1,.32,1)" });
  }
});

/* ---------- chrome ---------- */
const prog = $("#progress");
prog.innerHTML = `<button class="seg intro" data-i="0" aria-label="Intro"></button>` + CHAPTERS.map((c, ci) => `<button class="${"seg" + (c.flagship ? " flag" : "")}" data-ch="${ci}" aria-label="Chapter ${ci + 1}: ${c.title}" title="${ci + 1}. ${c.title}"></button>`).join("") + `<button class="seg end" data-i="${BEATS.length - 1}" aria-label="Wrap-up"></button>`;
prog.addEventListener("click", (e) => { const x = e.target.closest("button"); if (!x) return; if (x.dataset.i) go(+x.dataset.i); else goId(CHAPTERS[+x.dataset.ch].id); });

const menu = $("#menu");
menu.querySelector(".list").innerHTML = `<button data-go="intro"><b>0</b><span>Intro</span></button>` + CHAPTERS.map((c, ci) => `<button data-go="${c.id}" class="${c.flagship ? "flag" : ""}"><b>${ci + 1}</b><span>${c.title}</span>${c.flagship ? "<em>Flagship</em>" : ""}</button>`).join("") + `<button data-go="end"><b>✓</b><span>What to tell a customer</span></button>`;
menu.addEventListener("click", (e) => { const x = e.target.closest("[data-go]"); if (!x) return; toggleMenu(false); x.dataset.go === "end" ? go(BEATS.length - 1) : goId(x.dataset.go); });
function toggleMenu(force) { const on = force ?? !document.body.classList.contains("menu-on"); document.body.classList.toggle("menu-on", on); $("#btn-menu").setAttribute("aria-expanded", on); if (on) menu.querySelector("button").focus(); }

function updateChrome() {
  const b = BEATS[P.i];
  $("#btn-play").innerHTML = P.playing ? `<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg><span>Pause</span>` : `<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg><span>Play</span>`;
  $("#btn-play").setAttribute("aria-label", P.playing ? "Pause autoplay" : "Play");
  $("#btn-prev").disabled = P.i === 0; $("#btn-next").disabled = P.i === BEATS.length - 1;
  $("#crumb").textContent = b.ch ? `${b.ci + 1}. ${b.ch.title}` : b.kind === "hero" ? "Intro" : "Wrap-up";
  prog.querySelectorAll(".seg").forEach((sg) => {
    const ci = sg.dataset.ch != null ? +sg.dataset.ch : null;
    const cur = (ci != null && b.ci === ci) || (sg.dataset.i != null && +sg.dataset.i === P.i);
    const done = ci != null ? b.ci != null && ci < b.ci || b.kind === "end" : sg.classList.contains("intro") && P.i > 0;
    sg.classList.toggle("cur", cur); sg.classList.toggle("done", !!done);
    if (cur && ci != null) { const beats = b.ch.beats.length; sg.style.setProperty("--p", ((b.bi + 1) / beats).toFixed(3)); }
  });
  $("#btn-motion").setAttribute("aria-pressed", reduced);
}

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }

$("#btn-play").onclick = () => setPlaying(!P.playing);
$("#btn-next").onclick = () => next();
$("#btn-prev").onclick = () => prev();
$("#btn-replay").onclick = () => replayChapter();
$("#btn-restart").onclick = () => { P.playing = true; go(0); };
$("#btn-menu").onclick = () => toggleMenu();
$("#btn-notes").onclick = () => toggleNotes();
$("#btn-full").onclick = () => fullscreen();
$("#btn-link").onclick = async () => {
  const b = BEATS[P.i]; const url = location.origin + location.pathname + (b.ch ? `#${b.ch.id}` : b.kind === "end" ? "#end" : "#intro");
  try { await navigator.clipboard.writeText(url); toast("Chapter link copied."); } catch (_) { toast(url); }
};
$("#btn-motion").onclick = () => { reduced = !reduced; localStorage.setItem("tmg-reduced", reduced ? "1" : "0"); director.reduced = reduced; document.documentElement.classList.toggle("reduced", reduced); toast(reduced ? "Reduced motion on." : "Full motion on."); go(P.i); };
$("#menu-close").onclick = () => toggleMenu(false);
$("#notes-close").onclick = () => toggleNotes(false);
function fullscreen() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }

document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea")) return;
  const k = e.key;
  if (k === "ArrowRight" || k === "PageDown") { e.preventDefault(); next(); }
  else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); prev(); }
  else if (k === " " && !e.target.closest("button")) { e.preventDefault(); setPlaying(!P.playing); }
  else if (k === "r" || k === "R") replayChapter();
  else if (k === "Home") { P.playing = true; go(0); }
  else if (k === "End") go(BEATS.length - 1);
  else if (k === "f" || k === "F") fullscreen();
  else if (k === "n" || k === "N") toggleNotes();
  else if (k === "m" || k === "M" || k === "c" || k === "C") toggleMenu();
  else if (k === "Escape") { toggleMenu(false); toggleNotes(false); }
  else if (/^[1-9]$/.test(k) && !e.ctrlKey) { const n = +k; if (CHAPTERS[n - 1]) goId(CHAPTERS[n - 1].id); }
});
window.addEventListener("hashchange", () => { const k = parseHash(); if (k !== P.i) go(k); });

/* ---------- phone revolve (intro → chapter 1) ---------- */
async function revolveHalf(out) {
  const pa = $(".phone-area"), fr = $(".phone-frame");
  const P0 = "perspective(1800px)";
  const kf = out
    ? [{ transform: `${P0} rotateY(0deg) scale(1)` }, { transform: `${P0} rotateY(90deg) scale(.9) translateZ(-60px)` }]
    : [{ transform: `${P0} rotateY(-90deg) scale(.9) translateZ(-60px)` }, { transform: `${P0} rotateY(0deg) scale(1)` }];
  const sh = out
    ? [{ boxShadow: "0 30px 60px -20px rgba(27,20,100,.35)" }, { boxShadow: "60px 40px 80px -30px rgba(27,20,100,.45)" }]
    : [{ boxShadow: "-60px 40px 80px -30px rgba(27,20,100,.45)" }, { boxShadow: "0 30px 60px -20px rgba(27,20,100,.35)" }];
  const opt = { duration: out ? 520 : 760, easing: out ? "cubic-bezier(.55,0,.8,.45)" : "cubic-bezier(.2,.75,.25,1)", fill: "forwards" };
  const a = pa.animate(kf, opt); fr.animate(sh, opt);
  await Promise.race([a.finished.catch(() => {}), new Promise((r) => setTimeout(r, opt.duration + 300))]);
  if (!out) { pa.getAnimations().forEach((x) => x.cancel()); fr.getAnimations().forEach((x) => x.cancel()); }
}

/* ---------- hero ---------- */
let heroRunning = false, heroTok = null;
function heroState(s) {
  M.withTraderMode(s, { inst: { kind: "CE", strike: M.atm(M.spotAt(M.OPEN_BAR)) + 50, exp: 0 } });
  s.tgsl = { auto: true, mode: "pct", tg: 10, sl: 5, preview: "BUY" };
}
function heroCancel(keepPhone) { if (heroTok) heroTok.dead = true; heroRunning = false; document.body.classList.remove("hero-on"); heroEl.querySelectorAll("*").forEach((n) => n.getAnimations().forEach((a) => a.cancel())); if (!keepPhone) $(".phone-area").getAnimations().forEach((a) => a.cancel()); }
async function runHero(runId) {
  const tok = (heroTok = { dead: false }); heroRunning = true;
  document.body.classList.add("hero-on");
  const W = (ms) => new Promise((res, rej) => { const t0 = performance.now(); let paused = 0, last = t0; const loop = (n) => { if (tok.dead) return rej(CANCEL); if (!P.playing) paused += n - last; last = n; if (n - t0 - paused >= ms) return res(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  const A = (el, kf, o) => el.animate(kf, { duration: reduced ? 1 : o.duration, delay: reduced ? 0 : o.delay || 0, easing: o.easing || "cubic-bezier(.23,1,.32,1)", fill: "both" });
  const lines = heroEl.querySelectorAll(".h-line"), screens = heroEl.querySelectorAll(".h-scr"), promise = heroEl.querySelector(".h-promise"), cta = heroEl.querySelector(".h-cta"), tally = heroEl.querySelector(".h-tally");
  const phone = $(".phone-area");
  try {
    [...lines, ...screens, promise, cta, tally].forEach((n) => (n.style.opacity = 0));
    phone.style.opacity = 0;
    await W(300);
    for (let k = 0; k < 3; k++) {
      A(lines[k], [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 520 });
      A(screens[k], [{ opacity: 0, transform: "translateY(24px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 620, delay: 80 });
      await W(1100);
    }
    tally.textContent = "Every switch costs the trader a moment.";
    A(tally, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 500 });
    await W(1500);
    // Screens converge into the phone position, then the real Trader Mode screen resolves.
    const pr = phone.getBoundingClientRect(), sc = stage.getBoundingClientRect().width / 1600 || 1;
    screens.forEach((el) => {
      const r = el.getBoundingClientRect();
      const dx = (pr.left + pr.width / 2 - (r.left + r.width / 2)) / sc, dy = (pr.top + pr.height / 2 - (r.top + r.height / 2)) / sc;
      A(el, [{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(1.6)`, opacity: 0 }], { duration: 900, easing: "cubic-bezier(.65,0,.35,1)" });
    });
    [...lines, tally].forEach((el) => A(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }));
    await W(520);
    A(phone, [{ opacity: 0, transform: "perspective(1800px) rotateY(-38deg) scale(.9)", filter: "blur(14px)" }, { opacity: 1, transform: "perspective(1800px) rotateY(0deg) scale(1)", filter: "blur(0)" }], { duration: 1200, easing: "cubic-bezier(.23,1,.32,1)" });
    await W(1000);
    A(promise, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 700 });
    await W(2600);
    A(cta, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 500 });
    await W(3600);
    if (runId === P.runId && P.playing) next();
  } catch (e) { if (e !== CANCEL) console.error(e); }
  finally { heroRunning = false; phone.style.opacity = ""; }
}
heroEl.querySelector(".h-cta").addEventListener("click", () => next());
$("#hero-skip").addEventListener("click", () => next());

/* ---------- start ---------- */
// Autoplay starts paused when the guide is opened on a chapter link, so the viewer is not rushed.
const start = parseHash();
if (start > 0) P.playing = false;
go(start);
window.__guide = { go, BEATS, store, director, P };
