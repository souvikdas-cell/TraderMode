/* Presentation player: sequencing, controls, routing, autoplay and the hero reveal. */
import * as M from "./sim.js";
import { Store, grotApply } from "./store.js";
import { Director, CANCEL } from "./director.js";
import { CHAPTERS, RISK } from "./content.js";
import { ladderVisual } from "./visuals.js";
import { Narrator, SFX } from "./audio.js";
import { mountHUD, setHUDState } from "./hud.js";
import { layout } from "./ui.js";

const $ = (sel, el = document) => el.querySelector(sel);
const stage = $("#stage"), storyEl = $("#story"), fx = $("#fx"), heroEl = $("#hero");
const store = new Store($("#phone"));
const story = { step: (i) => highlightStep(i) };
const director = new Director({ stage, fx, phoneVP: $("#vp"), phoneZoom: $("#zoom"), store, story });

/* ---------- narration ---------- */
const narrator = new Narrator();
director.narrator = narrator; director.sfx = SFX;
// Intro bed "Neural link" (picked 7 Dec). Built so its last note lands 1.8 s in, where the first word starts in the source mix.
const introBed = Object.assign(new Audio("assets/audio/sfx/intro-c.mp3"), { preload: "auto", volume: 0.9 });
const BED_FIRST_WORD = 1.8;
const bedStop = () => { try { introBed.pause(); } catch (_) {} };
// Narration language: English (v1) or Hindi (v1hi), same speaker. The Hindi script is narration/hi.json.
let LANG = new URLSearchParams(location.search).get("lang") || localStorage.getItem("tmg-lang") || "en";
const audioDir = () => (LANG === "hi" ? "v1hi" : "v1");
// Bump whenever narration audio is regenerated: audio and its timing file must always come from the same build.
const AUDIO_V = "2026-12-24d";
const SCRIPTS = {};
let gestured = false;
async function loadScript() {
  if (!SCRIPTS[LANG]) {
    const get = (f) => fetch(f).then((r) => r.json()).catch(() => ({ tracks: {} }));
    const files = LANG === "hi" ? ["narration/hi.json"] : ["narration/script.json", "narration/chapters.json"]; // later file wins
    const parts = await Promise.all(files.map(get));
    SCRIPTS[LANG] = { tracks: Object.assign({}, ...parts.map((p) => p.tracks || {})) };
  }
  return SCRIPTS[LANG];
}
/* A track is the generated MP3 with its timing file. Without one, timings are estimated from the script so the
   same cue clock runs silently with captions. */
/* The opening says "Welcome to FinX Trader Mode" (or "FinX Trader Mode में आपका स्वागत है") as one natural line.
   The intro still needs the moment "Trader Mode" is spoken, so a "tm" mark is placed inside that line by where the
   words sit in the text. It never shows a caption: the welcome line keeps the caption. */
function withTraderModeCue(key, cues) {
  if (key !== "opening" || cues.some((c) => c.id === "tm")) return cues;
  const w = cues.find((c) => c.id === "finx"); if (!w) return cues;
  const k = Math.max(0, (w.text || "").indexOf("Trader"));
  // The FinX mark holds at least about a second before the interface assembles, even when "Trader Mode" follows at once.
  const at = Math.min(w.end - 0.2, Math.max(w.start + 1.1, w.start + (w.end - w.start) * (k / Math.max(1, (w.text || "").length))));
  return [...cues, { id: "tm", text: w.text, start: +at.toFixed(3), end: w.end, mark: true }];
}
async function trackFor(key) {
  const sc = await loadScript();
  const segs = (sc.tracks[key] && sc.tracks[key].segments) || [];
  try {
    const r = await fetch(`assets/audio/${audioDir()}/${key}.json?v=${AUDIO_V}`);
    if (r.ok) {
      const j = await r.json();
      j.cues.forEach((c, i) => { c.id = c.id || (segs[i] && segs[i].id); });
      j.cues = withTraderModeCue(key, j.cues);
      return { key, src: `assets/audio/${audioDir()}/${key}.mp3?v=${AUDIO_V}`, duration: j.duration, cues: j.cues };
    }
  } catch (_) {}
  if (!segs.length) return null;
  let t = sc.tracks[key].lead || 0.3;
  const cues = segs.map((s) => { const d = Math.max(0.9, s.say.split(/\s+/).length / 2.6); const c = { id: s.id, text: s.caption || s.say, start: t, end: t + d }; t += d + (s.beat ?? s.pause ?? 0.45); return c; });
  return { key, src: null, duration: t, cues: withTraderModeCue(key, cues) };
}
const capEl = () => document.getElementById("caption");
narrator.on((e) => {
  if (e.type === "caption") { const c = capEl(); if (!c) return; c.textContent = e.text; c.classList.toggle("on", !!e.text); }
  if (e.type === "cue" || e.type === "end") updateChrome();
});

/* ---------- beats ---------- */
const BEATS = [{ kind: "hero", id: "intro" }];
// No Try-it steps: with Play on, each demo flows straight into the next chapter. bi keeps the beat index the narration keys use.
CHAPTERS.forEach((ch, ci) => ch.beats.forEach((b, bi) => { if (b.kind !== "try") BEATS.push({ ...b, ch, ci, bi }); }));
BEATS.push({ kind: "end", id: "end", audio: "end" }, { kind: "contact", id: "contact" });
const END_I = BEATS.length - 2; // wrap-up; the queries slide follows it

const P = { boot: true, i: 0, playing: true, runId: 0, demoDone: false, interacted: false, mem: {}, holdTimer: null };
const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
let reduced = reduceMQ.matches || localStorage.getItem("tmg-reduced") === "1";
director.reduced = reduced;
document.documentElement.classList.toggle("reduced", reduced);

/* ---------- stage scaling ---------- */
function fit() {
  const { clientWidth: w, clientHeight: h } = document.documentElement; // innerWidth grows with wide content on phones
  const narrow = w < 960 || h < 540 || w / h < 1.15, land = narrow && w > h && h < 540;
  stage.classList.toggle("narrow", narrow);
  stage.classList.toggle("land", land);
  document.body.classList.toggle("narrow", narrow);
  let phs = 0.88, phh = 844;
  if (narrow) {
    stage.style.transform = "";
    // Space left for the App once the header, text strip, captions and controls have theirs.
    const free = stage.clientHeight - $(".controls").offsetHeight - (land ? 16 : 44 + 48 + 54 + 10);
    const maxW = (land ? w * 0.45 : w - 20) / 390;
    phh = Math.round(Math.max(740, Math.min(844, free / maxW))); // a shorter App screen, as on smaller phones, reads larger
    phs = Math.min(maxW, free / phh);
  } else { const s = Math.min(w / 1600, h / 900); stage.style.transform = `translate(${(w - 1600 * s) / 2}px, ${(h - 900 * s) / 2}px) scale(${s})`; }
  document.documentElement.style.setProperty("--phs", phs.toFixed(3));
  document.documentElement.style.setProperty("--phh", phh + "px");
  if (layout.h !== phh) { layout.h = phh; if (store.s) store.render(); }
}
window.addEventListener("resize", () => { fit(); });
new ResizeObserver(() => fit()).observe(document.documentElement);
fit();

/* ---------- story panel ---------- */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function chapterHead(ch, ci) {
  const n = String(ci + 1).padStart(2, "0"), of = String(CHAPTERS.length).padStart(2, "0");
  return `<div class="kick"><span class="idx">${n}</span><span class="of">/ ${of}</span>${ch.flagship ? `<span class="flag">Flagship</span>` : ""}<i class="rule"></i></div><h1 class="${ch.title.length > 24 ? "long" : ""}">${esc(ch.title)}</h1>`;
}
function benefit(ch) { return `<div class="benefit"><p>${esc(ch.b || ch.benefit)}</p></div>`; }
function renderStory(b) {
  let html = "";
  if (b.kind === "end") {
    html = `<div class="kick"><span>Wrap-up</span></div><h1>What to tell a customer</h1>
      <ol class="say-list">${CHAPTERS.map((c) => `<li><b>${esc(c.short)}</b><span>${esc(c.say)}</span></li>`).join("")}</ol>
      <p class="risk">${esc(RISK)}</p>`;
  } else if (b.kind === "contact") {
    html = `<div class="kick"><span>Queries</span></div><h1>Any questions?</h1>
      <p class="ask">For any queries, please connect with the Product team.</p><a class="mail" href="mailto:finxproduct@choicetechlab.com">finxproduct@choicetechlab.com</a>
      <div class="end-cta"><a class="btn pri" href="print.html" target="_blank" rel="noopener">Get the PDF</a><button class="btn" data-go="intro">Watch again</button></div>`;
  } else if (b.kind === "hero") {
    html = "";
  } else {
    const ch = b.ch;
    html = chapterHead(ch, b.ci);
    // Short by design: the headline and one line set the scene, the animation and its callouts do the explaining.
    if (b.kind === "intro") {
      const mute = `<p class="big mute">${esc(ch.f || ch.friction)}</p>`;
      html += `<div class="beat intro">${ch.hub ? `${mute}<p class="big hub">${esc(ch.hub)}</p>` : `<p class="big">${esc(ch.m || ch.moment)}</p>${mute}`}</div><div class="where">${esc(ch.where)}</div>`;
    } else if (b.kind === "demo") {
      html += `<div class="beat demo">${ch.visual ? `<div class="visual" id="visual"></div>` : ""}</div>${benefit(ch)}`;
    } else if (b.kind === "try") {
      html += `<div class="beat try"><div class="lab">Try it</div><p class="prompt">${esc(b.prompt)}</p><p class="status" id="try-status">Your turn on the phone.</p></div>${benefit(ch)}`;
    }
  }
  // Exactly one outgoing layer at a time. Anything older is removed now; the outgoing one is removed on a timer,
  // never on an animation promise (those stall in background tabs and when navigation is fast).
  const all = [...storyEl.querySelectorAll(".story-in")];
  all.slice(0, -1).forEach((n) => n.remove());
  const old = all[all.length - 1];
  const fresh = document.createElement("div");
  fresh.className = "story-in";
  fresh.innerHTML = html;
  storyEl.appendChild(fresh);
  if (old) {
    const sameChapter = old.dataset.ch && old.dataset.ch === String(b.ci);
    old.classList.add("leaving");
    old.setAttribute("aria-hidden", "true");
    if (reduced) old.remove();
    else {
      old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" });
      setTimeout(() => old.remove(), 220);
      const parts = sameChapter ? fresh.querySelectorAll(".beat, .benefit, .where, .visual") : [fresh];
      parts.forEach((p, k) => p.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: sameChapter ? 380 : 560, delay: 160 + k * 50, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }));
    }
  }
  fresh.dataset.ch = b.ci ?? "";
  fresh.querySelectorAll("[data-go]").forEach((x) => x.addEventListener("click", () => goId(x.dataset.go)));
  updateVisual();
}
function highlightStep(i) {
  storyEl.querySelectorAll(".story-in:last-child .steps li").forEach((li) => li.classList.toggle("on", +li.dataset.step === i));
}
/* Grot ladder panel. While Grot runs it follows the live run. Before it starts, it plays the same rules on a loop,
   so the panel is never a static grid. */
let ladderPreview = null;
function stopLadderPreview() { if (ladderPreview) { clearTimeout(ladderPreview.t); ladderPreview = null; } }
function updateVisual() {
  const v = document.getElementById("visual");
  const g = v && M.activeTab(store.s);
  if (!v || !g || g.type !== "grot") { stopLadderPreview(); if (v) v.innerHTML = ""; return; }
  const live = g.running || (g.hist && g.hist.length);
  if (live) { stopLadderPreview(); v.innerHTML = ladderVisual(g); return; }
  const sig = `${g.side}|${g.start}|${g.step}|${g.sq}|${g.qty}`;
  if (ladderPreview && ladderPreview.sig === sig) return;
  stopLadderPreview();
  const path = M.grotPath(g.start, g.step), pts = [];
  for (let i = 1; i < path.length; i++) for (let k = 0; k < 4; k++) pts.push(M.tick(path[i - 1] + (path[i] - path[i - 1]) * (k / 4)));
  pts.push(path[path.length - 1]);
  const fresh = () => ({ ...g, fills: [], hist: [], running: true, pathIdx: 0, price: g.start + 1.2 });
  const lp = (ladderPreview = { sig, pg: fresh(), i: 0, t: 0 });
  if (reduced) { pts.forEach((p) => grotApply(lp.pg, p)); v.innerHTML = ladderVisual(lp.pg); return; }
  const step = () => {
    if (ladderPreview !== lp) return;
    const vv = document.getElementById("visual"); if (!vv) return stopLadderPreview();
    if (lp.i >= pts.length) { lp.t = setTimeout(() => { if (ladderPreview !== lp) return; lp.pg = fresh(); lp.i = 0; step(); }, 2200); return; }
    grotApply(lp.pg, pts[lp.i++]);
    vv.innerHTML = ladderVisual(lp.pg);
    lp.t = setTimeout(step, 240);
  };
  v.innerHTML = ladderVisual(lp.pg);
  lp.t = setTimeout(step, 500);
}

/* ---------- navigation ---------- */
function setHash(b) {
  const h = b.kind === "hero" ? "#intro" : !b.ch ? `#${b.id}` : `#${b.ch.id}${b.bi ? "/" + b.bi : ""}`;
  if (location.hash !== h) history.replaceState(null, "", h);
}
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h || h === "intro") return 0;
  if (h === "end") return END_I;
  if (h === "contact") return END_I + 1;
  const [id, bi] = h.split("/");
  const k = BEATS.findIndex((b) => b.ch && b.ch.id === id && b.bi === (+bi || 0));
  return k < 0 ? 0 : k;
}
function goId(id) { if (id === "intro") return go(0); const k = BEATS.findIndex((b) => (b.ch ? b.ch.id === id && b.bi === 0 : b.id === id)); go(k < 0 ? 0 : k); }

async function go(i, opts = {}) {
  i = Math.max(0, Math.min(BEATS.length - 1, i));
  const from = P.i;
  const runId = ++P.runId;
  // Every scene starts with its voice and animation, so the button must say Pause, whichever way the viewer got here.
  // The queries slide has nothing to play. opts.still: the evals drive scenes without autoplay.
  if (!opts.still) P.playing = BEATS[i].kind !== "contact";
  P.started = false; P.due = 0;
  clearTimeout(P.holdTimer);
  director.cancel();
  if (!(from === 0 && i === 1)) narrator.stop(); // the opening's tail may finish under the revolve
  P.directorActive = false;
  store.clearTimers();
  bootOff();
  const revolve = from === 0 && i === 1 && !reduced && !opts.instant;
  P.i = i; // set before the phone turn, so a second arrow press during it counts from the new chapter
  if (revolve) {
    // Morph out of the intro: the phone turns away, the hero copy dissolves.
    heroEl.querySelectorAll(".h-promise, .h-cta, .h-skip").forEach((n) => n.animate([{ opacity: getComputedStyle(n).opacity }, { opacity: 0, transform: "translateX(-24px)" }], { duration: 420, fill: "forwards", easing: "cubic-bezier(.4,0,1,1)" }));
    await revolveHalf(true);
    if (runId !== P.runId) return;
  }
  heroCancel(revolve);
  P.demoDone = false; P.interacted = false; P.mem = {};
  const b = BEATS[i];
  setHash(b);
  document.body.dataset.kind = b.kind;
  document.body.classList.toggle("flagship", !!(b.ch && b.ch.flagship));
  store.instant = true;
  store.reset((s) => { if (b.setup) b.setup(s); else if (b.kind === "end" || b.kind === "contact") M.withTraderMode(s); else if (b.kind === "hero") heroState(s); });
  store.instant = false;
  renderStory(b);
  updateChrome();
  if (revolve) { await revolveHalf(false); if (runId !== P.runId) return; }
  narrator.stop();
  const pausedEarly = () => !opts.still && !P.playing && b.kind !== "contact"; // Pause tapped while the scene was still loading
  if (pausedEarly()) return;
  if (b.kind === "hero") { P.started = true; runHero(runId); return; }
  // Narrated beats: the narrator starts with the scene and its clock drives the script's cues.
  let narrated = false;
  if (b.audio) {
    const tr = await trackFor(b.audio);
    if (runId !== P.runId || pausedEarly()) return;
    if (tr) { narrator.load(tr); narrator.setCinematic(false); narrator.play(0); narrated = true; }
  }
  P.started = true;
  const narrationDone = () => narrated ? narrator.until(narrator.track ? narrator.track.duration : 0, { get dead() { return runId !== P.runId; } }).catch(() => {}) : Promise.resolve();
  if (b.kind === "demo" && b.run) {
    P.directorActive = true;
    const res = await director.run(b.run);
    P.directorActive = false;
    narrator.gateAt(null); // scene finished: let any remaining line play out
    if (runId !== P.runId) return;
    P.demoDone = res.done;
    if (res.done) highlightStep(-1);
    if (res.done) { await narrationDone(); if (runId !== P.runId) return; hold(reduced ? 1000 : 1200, runId); }
  } else if (b.kind === "intro") {
    if (narrated) { await narrationDone(); if (runId === P.runId) hold(900, runId); }
    else hold(Math.max(5200, (b.ch.moment.length + b.ch.friction.length) * 42), runId);
  } else if (b.kind === "try") {
    if (narrated) { await narrationDone(); if (runId === P.runId) hold(7000, runId, true); }
    else hold(9000, runId, true);
  } else if (b.kind === "end") {
    await narrationDone(); if (runId === P.runId) hold(9000, runId); // time to read the list, then the queries slide
  }
}
function hold(ms, runId, isTry) {
  clearTimeout(P.holdTimer);
  P.due = ms; // the scene is over: only now may Play move on
  if (!P.playing) return;
  P.holdTimer = setTimeout(() => {
    if (runId !== P.runId || !P.playing) return;
    if (isTry && P.interacted) return; // viewer is trying it; wait for them
    autoNext();
  }, ms);
}
// Autoplay flows from each demo straight into the next chapter.
function autoNext() { let j = P.i + 1; while (BEATS[j] && BEATS[j].kind === "try") j++; go(j); }
// Arrows move a whole chapter, from anywhere inside it. Autoplay still walks every scene.
const STARTS = BEATS.flatMap((b, i) => (b.bi ? [] : [i]));
const next = () => { const i = STARTS.find((x) => x > P.i); if (i != null) go(i); };
const prev = () => { if (P.i) go(STARTS[STARTS.findLastIndex((x) => x <= P.i) - 1]); };
function replayChapter() { const b = BEATS[P.i]; if (!b.ch) return go(P.i); go(BEATS.findIndex((x) => x.ch === b.ch)); }
function setPlaying(on) {
  P.playing = on;
  updateChrome();
  const b = BEATS[P.i];
  if (on) {
    if (b.kind === "contact") return go(0); // the guide is over: Play starts it again
    if (!P.started) return go(P.i);
    // Resume where it stopped: voice and animation continue together.
    if (P.directorActive || (b.kind === "hero" && heroRunning)) { director.resume(); narrator.resume(); if (b.kind === "hero" && narrator.sound && SFX.on && introBed.currentTime > 0 && !introBed.ended) introBed.play().catch(() => {}); }
    else if (b.kind === "demo" && !P.demoDone) go(P.i);
    else if (b.kind === "hero") go(P.i);
    else { narrator.resume(); if (P.due) hold(P.due, P.runId); } // mid-scene, go() moves on once the voice ends
  } else {
    clearTimeout(P.holdTimer);
    director.pause();
    narrator.pause();
    bedStop();
  }
}

/* viewer interaction pauses autoplay and hands control to them */
$("#phone").addEventListener("pointerdown", (e) => {
  if (!e.isTrusted) return;
  const b = BEATS[P.i];
  P.interacted = true;
  if (b.kind === "demo" && !P.demoDone) { director.cancel(); store.clearTimers(); narrator.stop(); P.directorActive = false; P.demoDone = true; P.started = false; toast("You are in control. Press Play to replay this step."); }
  if (b.kind === "try") narrator.stop(); // Try it: guided voice and animation stop together
  if (P.playing && b.kind !== "try") { setPlaying(false); }
  if (b.kind === "try") { clearTimeout(P.holdTimer); const st = $("#try-status"); if (st && !st.classList.contains("ok")) st.textContent = "Go ahead. Next is there when you are ready."; }
}, true);

store.on((ev) => {
  updateVisual();
  updateRegion();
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
prog.innerHTML = `<button class="seg intro" data-i="0" aria-label="Intro"></button>` + CHAPTERS.map((c, ci) => `<button class="${"seg" + (c.flagship ? " flag" : "")}" data-ch="${ci}" aria-label="Chapter ${ci + 1}: ${c.title}" title="${ci + 1}. ${c.title}"></button>`).join("") + `<button class="seg end" data-i="${END_I}" aria-label="Wrap-up"></button><button class="seg end" data-i="${END_I + 1}" aria-label="Queries"></button>`;
prog.addEventListener("click", (e) => { const x = e.target.closest("button"); if (!x) return; if (x.dataset.i) go(+x.dataset.i); else goId(CHAPTERS[+x.dataset.ch].id); });

const menu = $("#menu");
menu.querySelector(".list").innerHTML = `<button data-go="intro"><b>0</b><span>Intro</span></button>` + CHAPTERS.map((c, ci) => `<button data-go="${c.id}" class="${c.flagship ? "flag" : ""}"><b>${ci + 1}</b><span>${c.title}</span>${c.flagship ? "<em>Flagship</em>" : ""}</button>`).join("") + `<button data-go="end"><b>✓</b><span>What to tell a customer</span></button><button data-go="contact"><b>?</b><span>Queries</span></button>`;
menu.addEventListener("click", (e) => { const x = e.target.closest("[data-go]"); if (!x) return; toggleMenu(false); goId(x.dataset.go); });
function toggleMenu(force) { const on = force ?? !document.body.classList.contains("menu-on"); document.body.classList.toggle("menu-on", on); $("#btn-menu").setAttribute("aria-expanded", on); if (on) menu.querySelector("button").focus(); }

function updateChrome() {
  const b = BEATS[P.i];
  $("#btn-play").innerHTML = P.playing ? `<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg><span>Pause</span>` : `<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg><span>Play</span>`;
  $("#btn-play").setAttribute("aria-label", P.playing ? "Pause autoplay" : "Play");
  $("#btn-prev").disabled = P.i === 0; $("#btn-next").disabled = P.i === BEATS.length - 1;
  const ti = document.getElementById("top-idx"); if (ti) ti.textContent = b.ch ? `${String(b.ci + 1).padStart(2, "0")} / ${String(CHAPTERS.length).padStart(2, "0")}` : "";
  $("#crumb").textContent = b.ch ? `${b.ci + 1}. ${b.ch.title}` : b.kind === "hero" ? "Intro" : b.kind === "end" ? "Wrap-up" : "Queries";
  prog.querySelectorAll(".seg").forEach((sg) => {
    const ci = sg.dataset.ch != null ? +sg.dataset.ch : null;
    const cur = (ci != null && b.ci === ci) || (sg.dataset.i != null && +sg.dataset.i === P.i);
    const done = ci != null ? b.ci != null && ci < b.ci || P.i >= END_I : sg.classList.contains("intro") && P.i > 0;
    sg.classList.toggle("cur", cur); sg.classList.toggle("done", !!done);
    if (cur && ci != null) { const beats = b.ch.beats.filter((x) => x.kind !== "try").length; sg.style.setProperty("--p", ((b.bi + 1) / beats).toFixed(3)); }
  });
  $("#btn-motion").setAttribute("aria-pressed", reduced);
}

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }

$("#btn-play").onclick = () => setPlaying(!P.playing);
$("#btn-next").onclick = () => next();
$("#btn-prev").onclick = () => prev();
$("#btn-replay").onclick = () => replayChapter();
$("#btn-restart").onclick = () => { P.playing = true; P.boot = true; gestured = false; go(0); }; // Restart: boot screen, then language and sound again
$("#btn-menu").onclick = () => toggleMenu();
$("#btn-full").onclick = () => fullscreen();
$("#btn-link").onclick = async () => {
  const b = BEATS[P.i]; const url = location.origin + location.pathname + (`#${b.ch ? b.ch.id : b.id}`);
  try { await navigator.clipboard.writeText(url); toast("Chapter link copied."); } catch (_) { toast(url); }
};
$("#btn-motion").onclick = () => { reduced = !reduced; localStorage.setItem("tmg-reduced", reduced ? "1" : "0"); director.reduced = reduced; document.documentElement.classList.toggle("reduced", reduced); toast(reduced ? "Reduced motion on." : "Full motion on."); go(P.i); };
$("#menu-close").onclick = () => toggleMenu(false);
function fullscreen() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }

document.addEventListener("keydown", (e) => {
  const tgt = e.target instanceof Element ? e.target : document.body;
  if (tgt.closest("input, textarea")) return;
  const k = e.key;
  if (k === "ArrowRight" || k === "PageDown") { e.preventDefault(); next(); }
  else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); prev(); }
  else if (k === " " && !tgt.closest("button")) { e.preventDefault(); setPlaying(!P.playing); }
  else if (k === "r" || k === "R") replayChapter();
  else if (k === "Home") { P.playing = true; go(0); }
  else if (k === "End") go(BEATS.length - 1);
  else if (k === "f" || k === "F") fullscreen();
  else if (k === "m" || k === "M" || k === "c" || k === "C") toggleMenu();
  else if (k === "Escape") toggleMenu(false);
  else if (/^[1-9]$/.test(k) && !e.ctrlKey) { const n = +k; if (CHAPTERS[n - 1]) goId(CHAPTERS[n - 1].id); }
});
// A clicked button keeps focus, and Space would press it again instead of pausing. Keyboard clicks (detail 0) keep focus.
document.addEventListener("click", (e) => { if (e.detail && e.target instanceof Element) e.target.closest(".controls button, .menu button")?.blur(); });
window.addEventListener("hashchange", () => { if (location.hash === "#story") return; /* the skip link */ const k = parseHash(); if (k !== P.i) go(k); });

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
function heroCancel(keepPhone) {
  if (heroTok) heroTok.dead = true; heroRunning = false;
  heroEl.querySelector(".h-gate").hidden = true; // a cancelled start screen never lingers under the next one
  document.body.classList.remove("hero-on", "hero-exploded");
  heroEl.querySelectorAll("*").forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
  heroEl.querySelector(".xstage").innerHTML = "";
  window.removeEventListener("pointermove", heroParallax);
  if (!keepPhone) [".phone-area", ".phone-frame"].forEach((q) => $(q).getAnimations().forEach((a) => a.cancel()));
}

/* Exploded Terminal: the real Scalper screen, split into its three regions as shallow planes.
   A presentation device only. The App itself is flat. */
let xgroup = null;
function heroParallax(e) {
  if (!xgroup || !xgroup._base) return;
  const r = stage.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width - 0.5) * 2, ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
  xgroup.style.transform = `${xgroup._base} rotateY(${(-nx * 3).toFixed(2)}deg) rotateX(${(ny * 2).toFixed(2)}deg)`;
}
function decode(el, final, ms = 700) {
  const glyphs = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789/";
  const t0 = performance.now();
  const tickD = () => {
    const p = Math.min(1, (performance.now() - t0) / ms);
    const solid = Math.floor(final.length * p);
    el.textContent = final.split("").map((ch, i) => (i < solid || ch === " " || ch === "/" ? ch : glyphs[(Math.random() * glyphs.length) | 0])).join("");
    if (p < 1) setTimeout(tickD, 40); else el.textContent = final;
  };
  tickD();
}
function buildPlanes() {
  const xs = heroEl.querySelector(".xstage");
  xs.innerHTML = "";
  const sc = stage.getBoundingClientRect().width / stage.offsetWidth || 1;
  const hr = heroEl.getBoundingClientRect(), vp = $("#vp").getBoundingClientRect();
  const loc = (r) => ({ x: (r.left - hr.left) / sc, y: (r.top - hr.top) / sc, w: r.width / sc, h: r.height / sc });
  const V = loc(vp);
  const ph = $("#phone");
  const q = (s) => ph.querySelector(s);
  const top = q(".tm-head"), bar = q(".tbar"), charts = q(".charts"), drawer = q(".drawer");
  if (!top || !charts || !drawer) return null;
  const rTop = loc(top.getBoundingClientRect()), rBar = loc(bar.getBoundingClientRect());
  const regions = [
    { label: "01 Workspace", r: { x: V.x, y: V.y, w: V.w, h: rBar.y + rBar.h - V.y }, z: 150, dy: -52 },
    { label: "02 Chart", r: loc(charts.getBoundingClientRect()), z: 40, dy: 0 },
    { label: "03 Trade panel", r: loc(drawer.getBoundingClientRect()), z: -90, dy: 56 },
  ];
  const group = document.createElement("div");
  group.className = "xgroup";
  Object.assign(group.style, { left: V.x + "px", top: V.y + "px", width: V.w + "px", height: V.h + "px" });
  regions.forEach((g) => {
    const p = document.createElement("div");
    p.className = "xplane-w";
    const sc2 = document.createElement("div"); sc2.className = "xplane"; p.appendChild(sc2);
    Object.assign(p.style, { left: g.r.x - V.x + "px", top: g.r.y - V.y + "px", width: g.r.w + "px", height: g.r.h + "px" });
    const clone = ph.cloneNode(true); clone.removeAttribute("id");
    clone.querySelectorAll("[data-act]").forEach((n) => n.removeAttribute("data-act"));
    clone.style.left = -(g.r.x - V.x) + "px"; clone.style.top = -(g.r.y - V.y) + "px";
    sc2.appendChild(clone);
    const tag = document.createElement("span"); tag.className = "xtag"; tag.textContent = g.label; p.appendChild(tag);
    p._z = g.z; p._dy = g.dy;
    group.appendChild(p);
  });
  xs.appendChild(group);
  return group;
}
/* ---------- boot: a short technical load before the intro. Every status is a real load result. ---------- */
function mediaReady(src) {
  return new Promise((res) => {
    const a = typeof src === "string" ? Object.assign(new Audio(), { preload: "auto", src }) : src;
    if (a.readyState >= 3) return res("ok");
    const done = (v) => () => { a.removeEventListener("canplaythrough", ok); a.removeEventListener("error", bad); res(v); };
    const ok = done("ok"), bad = done("missing");
    a.addEventListener("canplaythrough", ok); a.addEventListener("error", bad);
    if (a.preload !== "auto") a.preload = "auto";
    if (typeof src === "string") { try { a.load(); } catch (_) {} } // never reset the shared intro element
    setTimeout(done("slow"), 5000);
  });
}
function bootOff() {
  const boot = $("#boot"); boot.hidden = true; boot.getAnimations().forEach((a) => a.cancel());
  stage.querySelector(".hud")?.classList.remove("hud-boot");
}
async function runBoot(dead) {
  const boot = $("#boot"), log = boot.querySelector(".b-log"), arc = boot.querySelector(".b-arc"),
    bar = boot.querySelector(".b-bar i"), pct = boot.querySelector(".b-pct"), hud = stage.querySelector(".hud");
  const MIN = reduced ? 300 : 2200;
  const hi = LANG === "hi";
  const steps = [
    { l: "Interface", run: () => document.fonts.ready.then(() => "ok") },
    { l: `Voice / ${hi ? "हिंदी" : "English"}`, lang: hi ? "hi" : "en",
      run: async () => { const t = await trackFor("opening"); if (!t || !t.src) return "captions"; return mediaReady(t.src); } },
    { l: "Intro sound", run: () => mediaReady(introBed) },
    { l: "Chapter 01", run: () => trackFor("enter-0").then((t) => (t ? "ok" : "captions")) },
  ];
  const LABEL = { ok: "Ready", captions: "Captions", slow: "Slow link", missing: "Captions" };
  log.innerHTML = steps.map((s, k) => `<li><span class="n">${String(k + 1).padStart(2, "0")}</span><span class="l"${s.lang === "hi" ? ' lang="hi"' : ""}>${esc(s.l)}</span><span class="s">Loading</span></li>`).join("");
  const rows = [...log.children];
  boot.hidden = false; boot.style.opacity = "";
  if (hud) hud.classList.add("hud-boot");
  let doneN = 0, shown = 0;
  const t0 = performance.now();
  steps.forEach((s, k) => s.run().catch(() => "missing").then((v) => {
    doneN++; rows[k].classList.add(v === "ok" ? "ok" : "warn"); rows[k].querySelector(".s").textContent = LABEL[v] || "Ready";
  }));
  rows.forEach((r, k) => r.animate([{ opacity: 0, transform: "translateX(-8px)" }, { opacity: 1, transform: "none" }], { duration: reduced ? 1 : 360, delay: reduced ? 0 : 200 + k * 140, fill: "both", easing: "cubic-bezier(.16,1,.3,1)" }));
  // Progress follows real completions, eased, and never finishes before the minimum boot time.
  await new Promise((res, rej) => {
    const tick = () => {
      if (dead()) return rej(CANCEL);
      const el = performance.now() - t0;
      const target = Math.min((doneN / steps.length) * 100, (el / MIN) * 100);
      shown += (target - shown) * 0.18 + (target > shown ? 0.4 : 0);
      shown = Math.min(shown, target);
      const v = Math.round(shown);
      bar.style.width = v + "%"; arc.style.strokeDasharray = `${v} 100`; pct.textContent = String(v).padStart(3, "0") + "%";
      if (doneN === steps.length && el >= MIN && v >= 100) return res();
      setTimeout(tick, 30);
    };
    tick();
  });
  // Hand over: the boot dissolves, the frame settles, the choice rises into the same spot.
  await new Promise((r) => setTimeout(r, reduced ? 0 : 260));
  if (dead()) throw CANCEL; // go() has already hidden this boot, and a newer one may be showing
  const out = boot.animate([{ opacity: 1, filter: "blur(0)", transform: "none" }, { opacity: 0, filter: "blur(6px)", transform: "scale(1.02)" }], { duration: reduced ? 1 : 520, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
  if (hud) hud.classList.remove("hud-boot");
  await Promise.race([out.finished.catch(() => {}), new Promise((r) => setTimeout(r, 800))]);
  if (dead()) throw CANCEL;
  boot.hidden = true; out.cancel();
}
async function runHero(runId) {
  const tok = (heroTok = { dead: false }); heroRunning = true;
  document.body.classList.add("hero-on");
  const label = heroEl.querySelector(".h-label"), problem = heroEl.querySelector(".h-problem"), brand = heroEl.querySelector(".h-brand"),
    title = heroEl.querySelector(".h-title"), sub = heroEl.querySelector(".h-sub"), cta = heroEl.querySelector(".h-cta"), gate = heroEl.querySelector(".h-gate");
  const phone = $(".phone-area");
  const flat = reduced, narrow = stage.classList.contains("narrow");
  const A = (el, kf, o) => el.animate(kf, { duration: reduced ? 1 : o.duration, delay: reduced ? 0 : o.delay || 0, easing: o.easing || "cubic-bezier(.16,1,.3,1)", fill: "both" });
  const dead = () => tok.dead || runId !== P.runId;
  const W = (ms) => new Promise((res, rej) => { let left = ms, last = performance.now(); const loop = () => { if (dead()) return rej(CANCEL); const n = performance.now(); if (P.playing) left -= n - last; last = n; if (left <= 0) return res(); setTimeout(loop, 30); }; setTimeout(loop, 30); });
  const at = (id) => { tok.reason = CANCEL; return narrator.at(id, tok); };
  const after = (id, extra = 0) => { const q = narrator.cueById(id); tok.reason = CANCEL; return q ? narrator.until(q.end + extra, tok) : Promise.resolve(); };
  try {
    [label, problem, brand, title, sub, cta].forEach((n) => (n.style.opacity = 0));
    cta.style.visibility = "hidden";
    phone.style.opacity = 0;
    // First load and Restart: the boot screen loads the real assets, then hands over to the choice.
    if (P.boot) { P.boot = false; await runBoot(dead); }
    // Sound needs one tap from the viewer. Offer it once; silent viewing gets the same timeline with captions.
    let trP = null;
    if (!gestured) {
      gate.hidden = false;
      A(gate, [{ opacity: 0, transform: "translateY(12px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 560 });
      const choice = await new Promise((res, rej) => {
        const done = (v) => () => res(v);
        gate.querySelector("[data-sound=on]").onclick = done(true);
        gate.querySelector("[data-sound=off]").onclick = done(false);
        const poll = () => { if (dead()) return rej(CANCEL); setTimeout(poll, 100); }; poll();
      });
      gestured = true;
      narrator.setSound(choice);
      if (choice && !SFX.on) SFX.set(true); // "Start with sound" means the whole soundtrack, intro sound included
      updateChrome();
      // No hard cut: the choice dissolves while the opening loads, then a short breath before the first sound.
      trP = trackFor("opening");
      const out = A(gate, [{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "translateY(-10px) scale(.985)", filter: "blur(4px)" }], { duration: 460, easing: "cubic-bezier(.4,0,.2,1)" });
      await Promise.race([out.finished.catch(() => {}), new Promise((r) => setTimeout(r, 700))]);
      gate.hidden = true; out.cancel();
      await W(160);
    }
    const tr = await (trP || trackFor("opening"));
    if (dead()) throw CANCEL;
    narrator.load(tr); narrator.setCinematic(false);
    if (narrator.sound && SFX.on) {
      const l1 = narrator.cueById("l1");
      introBed.currentTime = Math.max(0, BED_FIRST_WORD - (l1 ? l1.start : BED_FIRST_WORD));
      introBed.play().catch(() => {});
    }
    narrator.play(0);
    label.style.opacity = 1; decode(label, "CHOICE FINX / APP", reduced ? 1 : 700);
    const group = (xgroup = flat ? null : buildPlanes()); // reduced motion: no floating layers
    const planes = group ? [...group.children] : [];
    planes.forEach((p) => (p.style.opacity = 0));
    if (group && !flat) {
      document.body.classList.add("hero-exploded");
      // Phones: the three parts slide into place where the App stands, flat, so nothing floats over the text.
      group._base = narrow ? "none" : "translateX(-240px) translateY(0px) rotateX(14deg) rotateY(-28deg) rotateZ(2.5deg) scale(.78)";
      group.style.transform = group._base;
      planes.forEach((p) => (p.style.transform = narrow ? `translate3d(0, ${p._dy / 5}px, 0)` : `translate3d(0, ${p._dy}px, ${p._z}px)`));
      if (!narrow) window.addEventListener("pointermove", heroParallax);
    }
    // "Welcome to the next generation of trading": the first product layer, revealed by a narrow light sweep.
    await at("l1");
    problem.textContent = "The next generation of trading.";
    A(problem, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 620 });
    if (planes[1]) {
      planes[1].style.opacity = 1;
      const sc = planes[1].querySelector(".xplane");
      A(sc, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 1400, easing: "cubic-bezier(.65,0,.35,1)" });
      const beam = document.createElement("i"); beam.className = "xbeam"; planes[1].appendChild(beam);
      A(beam, [{ left: "-4%", opacity: 1 }, { opacity: 1, offset: 0.85 }, { left: "102%", opacity: 0 }], { duration: 1400, easing: "cubic-bezier(.65,0,.35,1)" });
      A(planes[1].querySelector(".xtag"), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 900 });
    }
    // The pause: the remaining layers come into view.
    await after("l1", 0.2);
    [planes[0], planes[2]].forEach((p, k) => { if (!p) return; p.style.opacity = 1; A(p, [{ opacity: 0, transform: `${p.style.transform} translateY(${k ? 30 : -30}px)` }, { opacity: 1, transform: p.style.transform || "none" }], { duration: 700, delay: k * 160 }); });
    // "Welcome to FinX": the brand resolves.
    await at("finx");
    A(problem, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-12px)" }], { duration: 280, easing: "ease-in" });
    brand.style.opacity = 1;
    A(brand.querySelector("img"), [{ opacity: 0, transform: "scale(.6) rotate(-12deg)" }, { opacity: 1, transform: "none" }], { duration: 640 });
    decode(brand.querySelector("span"), "FinX", reduced ? 1 : 520);
    // "Trader Mode": the interface assembles in silence. No accent or tail on the words (product decision, 7 Dec).
    await at("tm");
    window.removeEventListener("pointermove", heroParallax);
    A(brand, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-14px)" }], { duration: 300, easing: "ease-in" });
    if (group) {
      if (!flat) {
        const from = group.style.transform; group.style.transform = "none";
        A(group, [{ transform: from }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.65,0,.15,1)" });
        planes.forEach((p, k) => { const f = p.style.transform; p.style.transform = "none"; A(p, [{ transform: f }, { transform: "translate3d(0,0,0)" }], { duration: 820, delay: k * 60, easing: "cubic-bezier(.65,0,.15,1)" }); });
      }
      planes.forEach((p) => A(p.querySelector(".xtag"), [{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 500 }));
      title.style.opacity = 1;
      [...title.children].forEach((s, k) => A(s, [{ opacity: 0, transform: "translateY(40px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 120 + k * 110 }));
      await W(flat ? 400 : 960);
      phone.style.opacity = "";
      A(phone, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
      A(group, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 140 });
      document.body.classList.remove("hero-exploded");
      phone.classList.add("locked"); setTimeout(() => phone.classList.remove("locked"), 900);
    } else { phone.style.opacity = ""; title.style.opacity = 1; }
    // Hold the finished product, then move into chapter 1.
    A(sub, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 200 });
    cta.style.visibility = "";
    A(cta, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 420 });
    await after("tm", 1.8);
    await W(1600);
    if (runId === P.runId && P.playing) next();
  } catch (e) { if (e !== CANCEL) console.error(e); }
  // Only the current run may clean up. An older run cancelled by Restart must not reveal the phone over the new start screen.
  finally { if (heroTok === tok) { heroRunning = false; bedStop(); phone.style.opacity = ""; heroEl.querySelector(".h-cta").style.visibility = ""; } }
}
heroEl.querySelector(".h-cta").addEventListener("click", () => next());
$("#hero-skip").addEventListener("click", () => next());

/* ---------- start ---------- */
const start = parseHash();
// A refresh on a chapter link also gets the boot screen, then opens that chapter.
if (start > 0 && !new URLSearchParams(location.search).has("evals")) { P.boot = false; P.i = start; const id = P.runId; queueMicrotask(() => runBoot(() => P.runId !== id).then(() => go(start)).catch((e) => { if (e !== CANCEL) throw e; })); } // after the HUD mounts
else go(start);
// Browsers hold audio until the first tap. On a fresh page that skipped the start screen, the first tap or key
// turns the voice on where the scene already is, instead of leaving it on captions only.
const unlockVoice = () => {
  if (!narrator.sound || !narrator.failed || !narrator.track || !narrator.playing) return;
  narrator.failed = false; narrator.play(narrator.time);
};
window.addEventListener("pointerdown", unlockVoice, true);
window.addEventListener("keydown", unlockVoice, true);
window.__guide = { go, BEATS, store, director, P, narrator, setPlaying, next, prev, introBed, setLang, getLang: () => LANG };
if (new URLSearchParams(location.search).has("evals")) import("./evals.js").then((m) => (new URLSearchParams(location.search).get("evals") === "flow" ? m.flow : m.run)(window.__guide));

/* Region marker: names the product area in view, so the HUD label always means something. */
const SHEETS = { newTab: "New tab", openTabs: "Open tabs", addChart: "Add chart", expiry: "Select expiry", tgsl: "Default TG / SL", confirm: "Confirm order", margin: "Not enough margin", positions: "Positions", pickUnd: "Pick underlying", chainLeg: "Add leg", openIn: "Open in", chainSettings: "Chain settings", fSort: "Sort", newGrot: "New grot", grotContract: "Choose contract", modify: "Modify order" };
const TOOLS = { scalper: "Scalper", builder: "Strategy builder", finder: "Strategy finder", chain: "Option chain", basket: "Basket order", grot: "Grot" };
let lastRegion = "";
function updateRegion() {
  const s = store.s, el = document.getElementById("region"); if (!el) return;
  let t = s.screen === "fno" ? "F&O tab" : s.screen === "deposit" ? "Deposit" : "Trader Mode";
  const tab = M.activeTab(s);
  if (s.screen === "tm" && tab) t += " / " + TOOLS[tab.type];
  if (s.sheet && SHEETS[s.sheet.type]) t += " / " + SHEETS[s.sheet.type];
  if (t !== lastRegion) { el.textContent = t; lastRegion = t; }
}
updateRegion();
const origRender = store.render.bind(store);
store.render = (f) => { origRender(f); updateRegion(); updateVisual(); }; // timer-driven renders (Grot run) refresh the ladder too

/* ---------- sound controls ---------- */
function syncSoundChrome() {
  const v = $("#btn-voice"), cc = $("#btn-cc"), fxb = $("#btn-sfx");
  if (v) { v.textContent = narrator.sound ? (narrator.playing ? "Voice on" : "Voice on") : "Voice off"; v.setAttribute("aria-pressed", narrator.sound); }
  if (cc) cc.setAttribute("aria-pressed", narrator.captionsOn);
  if (fxb) fxb.setAttribute("aria-pressed", SFX.on);
  const lb = $("#btn-lang");
  if (lb) { lb.textContent = LANG === "hi" ? "हिंदी" : "EN"; lb.setAttribute("lang", LANG === "hi" ? "hi" : "en"); }
  document.querySelectorAll(".h-lang [data-lang]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.lang === LANG)));
  document.body.dataset.lang = LANG;
  document.querySelectorAll(".g-seg.h-lang").forEach((s) => (s.dataset.pick = LANG === "hi" ? "1" : "0"));
}
/* Switching language restarts the current scene so voice, captions and demo stay in step. */
function setLang(l, restart = true) {
  if (l === LANG) return;
  LANG = l; localStorage.setItem("tmg-lang", l);
  syncSoundChrome();
  if (restart && BEATS[P.i].kind !== "hero") go(P.i);
}
document.querySelectorAll(".h-lang [data-lang]").forEach((b) => (b.onclick = () => setLang(b.dataset.lang, false)));
$("#btn-lang").onclick = () => { setLang(LANG === "hi" ? "en" : "hi"); toast(LANG === "hi" ? "Narration in Hindi." : "Narration in English."); };
$("#btn-voice").onclick = () => { gestured = true; narrator.setSound(!narrator.sound); syncSoundChrome(); toast(narrator.sound ? "Voice on." : "Voice off. Captions continue."); };
$("#btn-cc").onclick = () => { narrator.setCaptions(!narrator.captionsOn); syncSoundChrome(); };
$("#btn-sfx").onclick = () => { SFX.set(!SFX.on); if (!SFX.on) bedStop(); syncSoundChrome(); if (SFX.on) SFX.tick(); };
narrator.on(() => syncSoundChrome());
syncSoundChrome();

/* ---------- ambient HUD: always on, shows only real state ---------- */
mountHUD(stage);
function syncHUD() {
  const b = BEATS[P.i];
  const voice = !narrator.sound ? "off" : !narrator.track ? "on" : narrator.playing ? "speaking" : "paused";
  if (b.ch) setHUDState({ chapter: b.ci + 1, total: CHAPTERS.length, scene: b.bi + 1, scenes: b.ch.beats.filter((x) => x.kind !== "try").length, voice });
  else setHUDState({ chapter: null, label: b.kind === "end" ? "Wrap-up" : b.kind === "contact" ? "Queries" : "Intro", scene: null, scenes: null, voice });
}
narrator.on(() => syncHUD());
const _updateChrome = updateChrome;
setInterval(syncHUD, 500);
syncHUD();
