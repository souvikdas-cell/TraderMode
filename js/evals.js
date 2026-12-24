/* Automated evals. Open index.html?evals (desktop window) to run.
   Each check encodes a bug class found in review. Results show in a panel and in window.__evalReport. */
import { ACTIONS } from "./store.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rect = (el) => el.getBoundingClientRect();
const inter = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
const inside = (a, b, tol = 2) => a.left >= b.left - tol && a.right <= b.right + tol && a.top >= b.top - tol && a.bottom <= b.bottom + tol;
const words = (t) => (t.trim().match(/\S+/g) || []).length;
const WORD_BUDGET = 45;

export async function run(G) {
  const { BEATS, director, store, P, narrator, setPlaying, introBed } = G;
  const go = (i) => G.go(i, { still: true });
  const results = [];
  const fail = (scene, check, detail) => results.push({ scene, check, ok: false, detail });
  const pass = (scene, check) => results.push({ scene, check, ok: true });
  const warns = [];
  const ow = console.warn, oe = console.error;
  console.warn = (...a) => { warns.push(a.join(" ")); ow(...a); };
  console.error = (...a) => { warns.push("ERR " + a.join(" ")); oe(...a); };
  window.addEventListener("error", (e) => warns.push("WINERR " + e.message));

  const panel = document.createElement("div");
  panel.id = "eval-panel";
  panel.style.cssText = "position:fixed;left:12px;top:12px;z-index:9999;background:#0F0E16;color:#fff;font:13px/1.4 Onest,sans-serif;padding:12px 14px;border-radius:10px;max-width:520px;max-height:90vh;overflow:auto;box-shadow:0 10px 30px rgba(0,0,0,.4)";
  panel.textContent = "Evals running...";
  document.body.appendChild(panel);

  P.playing = false;
  director.speed = 40;
  if (narrator) { narrator.sound = false; narrator.rate = 40; } // narration clock runs as fast as the demo
  const name = (b) => (b.ch ? `${b.ch.id}/${b.bi}` : b.kind);
  const storyLayers = () => document.querySelectorAll("#story .story-in").length;
  const live = () => document.querySelector("#story .story-in:not(.leaving)");

  /* ---------- static checks ---------- */
  const docText = document.body.innerText;
  if (/Simulated prices/.test(docText)) fail("global", "no 'Simulated prices' tag", "found"); else pass("global", "no 'Simulated prices' tag");
  // Guide copy only: the App itself shows a dash placeholder in empty price fields.
  const EM = String.fromCharCode(0x2014);
  const content = await import("./content.js");
  const copy = [...document.querySelectorAll("#story, .hero, .controls, .menu, .top")].map((e) => e.innerText).join(" ") +
    JSON.stringify(content.CHAPTERS.map((c) => [c.title, c.moment, c.friction, c.feature, c.benefit, c.say, c.steps, c.m, c.f, c.b]));
  copy.includes(EM) ? fail("global", "no em dashes in guide copy", "found") : pass("global", "no em dashes in guide copy");

  /* ---------- per scene: run to completion ---------- */
  // &scenes=0-18 checks part of the guide, so parts can run side by side; a range past the last scene adds the navigation checks.
  const [first, last] = (new URLSearchParams(location.search).get("scenes") || "0-999").split("-").map(Number);
  for (let i = first; i <= Math.min(last, BEATS.length - 1); i++) {
    const b = BEATS[i];
    const scene = name(b);
    const w0 = warns.length;
    panel.textContent = `Evals running: ${scene} (${i + 1}/${BEATS.length})`;
    if (b.kind === "hero") {
      go(0);
      await sleep(8200);
      const skip = rect(document.querySelector("#hero-skip"));
      const others = [...document.querySelectorAll(".h-label, .h-problem, .h-title, .h-sub, .h-cta, .phone-frame")].filter((e) => getComputedStyle(e).opacity !== "0" && rect(e).width);
      const hit = others.filter((e) => inter(skip, rect(e)));
      hit.length ? fail(scene, "Skip intro overlaps nothing", hit.map((e) => e.className).join(", ")) : pass(scene, "Skip intro overlaps nothing");
      continue;
    }
    const runP = go(i);
    await sleep(60);
    // stale sheet at scene start
    const sheetOpenAtStart = !!store.s.sheet;
    const sh = document.querySelector(".ph-sheet");
    const shR = rect(sh), vpR = rect(document.querySelector("#vp"));
    const sheetVisible = shR.top < vpR.bottom - 4 && getComputedStyle(sh).visibility !== "hidden";
    if (!sheetOpenAtStart && sheetVisible) fail(scene, "no stale sheet at scene start", `sheet top ${Math.round(shR.top)} < phone bottom ${Math.round(vpR.bottom)}`);
    else pass(scene, "no stale sheet at scene start");
    await sleep(300);
    storyLayers() === 1 ? pass(scene, "one story layer") : fail(scene, "one story layer", `${storyLayers()} layers`);
    const st = live();
    if (st) {
      st.scrollHeight <= st.clientHeight + 2 ? pass(scene, "story fits") : fail(scene, "story fits", `${st.scrollHeight} > ${st.clientHeight}`);
      if (b.ch) { const vis = st.querySelector(".visual"); const n = words(st.innerText) - (vis ? words(vis.innerText) : 0); n <= WORD_BUDGET ? pass(scene, `words <= ${WORD_BUDGET}`) : fail(scene, `words <= ${WORD_BUDGET}`, `${n} words`); }
    }
    if (document.body.classList.contains("narrow")) {
      const root = document.documentElement, sr = rect(document.querySelector("#stage")), pr = rect(document.querySelector("#vp"));
      root.scrollHeight <= innerHeight + 1 && root.scrollWidth <= innerWidth + 1 ? pass(scene, "one screen, no page scroll") : fail(scene, "one screen, no page scroll", `${root.scrollWidth} x ${root.scrollHeight}`);
      const cut = [...document.querySelectorAll(".controls button, .top-idx, .crumb")].filter((e) => rect(e).width && !e.closest(".progress") && !inside(rect(e), sr));
      cut.length ? fail(scene, "controls and header on screen", cut.map((e) => e.id || e.className).join(", ")) : pass(scene, "controls and header on screen");
      if (b.kind === "demo") inside(pr, sr) && !inter(pr, rect(document.querySelector("#caption"))) && pr.bottom <= rect(document.querySelector(".controls")).top + 1 ? pass(scene, "whole App screen visible") : fail(scene, "whole App screen visible", `App ends ${Math.round(pr.bottom)}, captions start ${Math.round(rect(document.querySelector("#caption")).top)}`);
    }
    // watch callouts while the demo runs
    let calloutIssues = new Set();
    let watching = true;
    const watch = (async () => {
      while (watching) {
        const c = document.querySelector(".fx .callout");
        const ring = document.querySelector(".fx .focus-ring");
        const stage = rect(document.querySelector("#stage"));
        const vp = rect(document.querySelector("#vp"));
        const story = live();
        if (c) {
          const cr = rect(c);
          if (!inside(cr, stage)) calloutIssues.add("callout off stage");
          if (inter(cr, vp)) calloutIssues.add("callout covers phone");
          const txt = story && [...story.querySelectorAll("h1, p, .benefit, .visual")].find((e) => inter(rect(e), cr));
          if (txt && !document.querySelector("#stage").classList.contains("narrow")) calloutIssues.add("callout covers story text");
          if (words(c.innerText) > 9) calloutIssues.add(`callout too long: "${c.innerText.trim()}"`);
        }
        if (ring && ring.style.display !== "none" && rect(ring).width && rect(ring).height && !inside(rect(ring), vp, 3)) { const a = rect(ring); calloutIssues.add(`ring outside phone (${Math.round(a.left)},${Math.round(a.top)} to ${Math.round(a.right)},${Math.round(a.bottom)})`); }
        await sleep(120);
      }
    })();
    if (b.kind === "demo") await runP;
    else await sleep(400);
    watching = false; await watch;
    calloutIssues.size ? fail(scene, "callouts placed well", [...calloutIssues].join("; ")) : pass(scene, "callouts placed well");
    // clipped text inside the phone (leaf elements only)
    const clipped = [...document.querySelectorAll(".phone .drawer *, .phone .tm-tabs .tb, .phone .ph-sheet *, .phone .rf *, .phone .fd-card *")]
      .filter((e) => e.children.length === 0 && e.textContent.trim() && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible");
    clipped.length ? fail(scene, "no clipped labels in phone", clipped.slice(0, 4).map((e) => `"${e.textContent.trim().slice(0, 20)}"`).join(", ")) : pass(scene, "no clipped labels in phone");
    // every control maps to a real action
    const dead = [...document.querySelectorAll(".phone [data-act]")].filter((e) => !ACTIONS[e.dataset.act]);
    dead.length ? fail(scene, "no dead controls", [...new Set(dead.map((e) => e.dataset.act))].join(", ")) : pass(scene, "no dead controls");
    const newWarns = warns.slice(w0);
    newWarns.length ? fail(scene, "no warnings or errors", newWarns.join(" | ")) : pass(scene, "no warnings or errors");
  }

  if (last < BEATS.length) return report();

  /* ---------- navigation stress: rapid next, then rapid back ---------- */
  for (const [label, order] of [["rapid forward", [...Array(12).keys()].map((k) => k + 1)], ["rapid back", [...Array(12).keys()].map((k) => 24 - k)], ["back and forth", [10, 9, 10, 9, 8, 9, 3, 2, 3]]]) {
    for (const k of order) { go(k); await sleep(35); }
    await sleep(500);
    const n = storyLayers();
    n === 1 ? pass(label, "one story layer after navigation") : fail(label, "one story layer after navigation", `${n} layers`);
    const b = BEATS[order[order.length - 1]];
    const h1 = live() && live().querySelector("h1");
    if (b.ch) (h1 && h1.textContent === b.ch.title) ? pass(label, "headline matches scene") : fail(label, "headline matches scene", h1 ? h1.textContent : "none");
    const sh = document.querySelector(".ph-sheet");
    const vis = rect(sh).top < rect(document.querySelector("#vp")).bottom - 4;
    (!!store.s.sheet === vis) ? pass(label, "sheet matches state") : fail(label, "sheet matches state", `state ${!!store.s.sheet}, visible ${vis}`);
    // Voice belongs to the scene on screen, and nothing from earlier scenes is still sounding.
    const key = narrator.track && narrator.track.key;
    (b.audio ? key === b.audio : !key) ? pass(label, "voice matches scene") : fail(label, "voice matches scene", `scene ${b.audio || "none"}, voice ${key || "none"}`);
    (introBed.paused) ? pass(label, "intro sound stopped outside the intro") : fail(label, "intro sound stopped outside the intro", "still playing");
  }

  /* ---------- voice on every way of moving: Play, Next and Previous buttons, arrow keys ---------- */
  const voiceAt = async (label, expectBeat) => {
    await sleep(450);
    const b = BEATS[P.i], key = narrator.track && narrator.track.key;
    P.i === expectBeat ? pass(label, "lands on the expected scene") : fail(label, "lands on the expected scene", `at ${P.i}, expected ${expectBeat}`);
    if (!b.audio) return;
    key === b.audio ? pass(label, "voice loaded for this scene") : fail(label, "voice loaded for this scene", `voice ${key || "none"}, scene ${b.audio}`);
    const t1 = narrator.time; await sleep(250);
    (narrator.time > t1 || narrator.gated || (narrator.track && narrator.time >= narrator.track.duration)) ? pass(label, "voice is running") : fail(label, "voice is running", `time ${narrator.time.toFixed(2)}`);
  };
  narrator.rate = 1; director.speed = 1.75;
  const enterIntro = BEATS.findIndex((x) => x.ch && x.ch.id === "tools" && x.kind === "intro");
  const startOf = (id) => BEATS.findIndex((x) => x.ch && x.ch.id === id && !x.bi), nextIntro = startOf("dual");
  go(enterIntro); await sleep(300);
  setPlaying(false);
  document.querySelector("#btn-next").click(); await voiceAt("Next button while paused", nextIntro);
  document.querySelector("#btn-prev").click(); await voiceAt("Previous button while paused", enterIntro);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await voiceAt("Right arrow key while paused", nextIntro);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })); await voiceAt("Left arrow key while paused", enterIntro);
  /* Arrows move a whole chapter, never back to the start of the one being watched. */
  const arrow = (k) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  for (const [id, step, back, fwd] of [["order", 1, startOf("contract"), startOf("auto-tgsl")], ["auto-tgsl", 2, startOf("order"), startOf("margin")], ["grot", 2, startOf("basket"), BEATS.length - 2], ["enter", 1, 0, startOf("rising-fast")]]) {
    go(startOf(id) + step); await sleep(200); arrow("ArrowLeft"); await sleep(60);
    P.i === back ? pass(`Left arrow inside ${id}`, "goes to the previous chapter") : fail(`Left arrow inside ${id}`, "goes to the previous chapter", `at ${P.i}, expected ${back}`);
    go(startOf(id) + step); await sleep(200); arrow("ArrowRight"); await sleep(60);
    P.i === fwd ? pass(`Right arrow inside ${id}`, "goes to the next chapter") : fail(`Right arrow inside ${id}`, "goes to the next chapter", `at ${P.i}, expected ${fwd}`);
  }
  /* At either end there is nowhere to go, so an arrow must not restart the scene. */
  for (const [label, at, k] of [["Left arrow on the intro", 0, "ArrowLeft"], ["Right arrow on the last slide", BEATS.length - 1, "ArrowRight"]]) {
    go(at); await sleep(200); const run = P.runId; arrow(k); await sleep(60);
    P.runId === run ? pass(label, "leaves the scene alone") : fail(label, "leaves the scene alone", "restarted");
  }
  go(0); await sleep(200); arrow("ArrowRight"); await sleep(100); arrow("ArrowRight"); await sleep(900);
  P.i === startOf("rising-fast") ? pass("Two quick right arrows on the intro", "reach chapter 2") : fail("Two quick right arrows on the intro", "reach chapter 2", `at ${P.i}`);
  /* The Grot ladder runs on its own clock: the viewer must see a piece bought and booked before the scene moves on. */
  go(startOf("grot") + 2);
  let booked = 0; const g0 = P.i;
  for (let k = 0; k < 300 && P.i === g0; k++) { await sleep(100); if (P.i === g0) booked = (store.s.tabs.find((t) => t.type === "grot")?.fills || []).filter((f) => f.status === "booked").length; }
  booked ? pass("Grot ladder", "books a piece before the scene ends") : fail("Grot ladder", "books a piece before the scene ends", "none booked");
  go(enterIntro); await sleep(300);
  setPlaying(false); await sleep(200);
  const tPaused = narrator.time; await sleep(300);
  narrator.time === tPaused ? pass("Pause", "voice stops on pause") : fail("Pause", "voice stops on pause", `moved ${(narrator.time - tPaused).toFixed(2)} s`);
  document.querySelector("#btn-play").click(); await sleep(400);
  narrator.time > tPaused ? pass("Play button", "voice resumes on Play") : fail("Play button", "voice resumes on Play", `time ${narrator.time.toFixed(2)}`);

  /* ---------- changing chapter from paused: the scene plays, so the button must say Pause, and one tap must pause it ---------- */
  const btn = document.querySelector("#btn-play"), says = () => btn.getAttribute("aria-label").split(" ")[0];
  const routes = {
    next: () => document.querySelector("#btn-next").click(), back: () => document.querySelector("#btn-prev").click(),
    menu: () => document.querySelector('.menu .list [data-go="order"]').click(),
    "arrow key": () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })),
    replay: () => document.querySelector("#btn-replay").click(),
  };
  director.speed = 1; narrator.rate = 1;
  for (const [route, move] of Object.entries(routes)) {
    go(enterIntro + 1); await sleep(300); setPlaying(false); await sleep(100);
    move(); await sleep(600);
    narrator.playing && P.playing && says() === "Pause" ? pass(`Paused, then ${route}`, "sound on, button says Pause") : fail(`Paused, then ${route}`, "sound on, button says Pause", `voice ${narrator.playing}, button ${says()}`);
    const at = P.i; btn.click(); await sleep(200);
    !narrator.playing && says() === "Play" && P.i === at ? pass(`Paused, then ${route}`, "one tap pauses it") : fail(`Paused, then ${route}`, "one tap pauses it", `voice ${narrator.playing}, button ${says()}, scene ${at} to ${P.i}`);
  }
  document.querySelector("#btn-next").click(); btn.click(); await sleep(600); // paused before the scene has loaded
  !narrator.playing && says() === "Play" ? pass("Pause while loading", "stays silent") : fail("Pause while loading", "stays silent", `voice ${narrator.playing}, button ${says()}`);
  btn.click(); await sleep(600);
  narrator.playing && says() === "Pause" ? pass("Pause while loading", "Play starts the scene") : fail("Pause while loading", "Play starts the scene", `voice ${narrator.playing}, button ${says()}`);
  /* Pause and Play inside a chapter opener must carry on with that opener, not skip it. */
  G.go(enterIntro); await sleep(500); btn.click(); await sleep(200); btn.click(); await sleep(1500);
  P.i === enterIntro && narrator.playing ? pass("Pause then Play in an opener", "stays on the scene") : fail("Pause then Play in an opener", "stays on the scene", `scene ${enterIntro} to ${P.i}`);
  P.playing = false; director.cancel(); narrator.stop(); director.speed = 40; narrator.rate = 40;

  /* ---------- fast next then back with audible playback: a start that was overtaken must not touch the newer scene ---------- */
  const realStart = narrator.start;
  narrator.sound = true;
  narrator.start = function (from, stale) { const src = this.track && this.track.src; return new Promise((res, rej) => setTimeout(() => (this.track && this.track.src === src ? res() : rej(new DOMException("aborted", "AbortError"))), 160)); };
  const demoBeat = BEATS.findIndex((x) => x.ch && x.ch.id === "dual" && x.kind === "demo");
  for (const k of [demoBeat, demoBeat + 1, demoBeat, demoBeat + 1, demoBeat]) { go(k); await sleep(40); }
  await sleep(700);
  const kb = BEATS[P.i];
  (narrator.track && narrator.track.key === kb.audio) ? pass("next then back, audible", "voice matches scene") : fail("next then back, audible", "voice matches scene", narrator.track ? narrator.track.key : "none");
  !narrator.failed ? pass("next then back, audible", "voice not knocked into captions only") : fail("next then back, audible", "voice not knocked into captions only", "failed flag set by an overtaken start");
  narrator.start = realStart; narrator.sound = false; narrator.rate = 40;
  director.cancel(); narrator.stop();

  /* ---------- the voice counts as finished even when the audio stops a hair short of its rounded length ---------- */
  narrator.load({ key: "eval-end", src: null, duration: 1.0004, cues: [] });
  narrator.virtual = { running: false, paused: true, offset: 0.9998 };
  const endOk = await Promise.race([narrator.until(1.0004).then(() => true), sleep(400).then(() => false)]);
  endOk ? pass("Voice end", "finishes when audio stops short of the rounded length") : fail("Voice end", "finishes when audio stops short of the rounded length", "waited forever");
  narrator.stop();

  /* ---------- Play flows on its own: demo into the next chapter, last chapter into the wrap-up ---------- */
  director.speed = 40; narrator.rate = 40;
  for (const [label, from] of [["Play flow: demo to next chapter", BEATS.findIndex((x) => x.ch && x.ch.id === "switch" && x.kind === "demo")],
    ["Play flow: intro to demo", BEATS.findIndex((x) => x.ch && x.ch.id === "order" && x.kind === "intro")],
    ["Play flow: last chapter to wrap-up", BEATS.length - 3], ["Play flow: wrap-up to queries", BEATS.length - 2]]) {
    P.playing = true; go(from);
    let moved = false;
    for (let k = 0; k < 120 && !moved; k++) { await sleep(100); moved = P.i > from; }
    moved ? pass(label, "moves on without a tap") : fail(label, "moves on without a tap", `stuck at ${BEATS[P.i].ch ? BEATS[P.i].ch.id + "/" + BEATS[P.i].bi : BEATS[P.i].kind}`);
    P.playing = false;
  }
  director.cancel(); narrator.stop(); director.speed = 40;

  /* ---------- Restart from mid-guide: boot screen, then a clean start screen (no phone, no leftovers) ---------- */
  go(demoBeat); await sleep(400);
  P.playing = true;
  document.querySelector("#btn-restart").click();
  await sleep(250);
  !document.querySelector("#boot").hidden ? pass("Restart", "boot screen shows") : fail("Restart", "boot screen shows", "hidden");
  for (let k = 0; k < 80 && document.querySelector(".h-gate").hidden; k++) await sleep(100);
  await sleep(700);
  const phoneOp = getComputedStyle(document.querySelector(".phone-area")).opacity;
  !document.querySelector(".h-gate").hidden ? pass("Restart", "language and sound choice shows") : fail("Restart", "language and sound choice shows", "gate hidden");
  phoneOp === "0" ? pass("Restart", "phone hidden behind the start screen") : fail("Restart", "phone hidden behind the start screen", `opacity ${phoneOp}`);
  document.querySelector("#boot").hidden ? pass("Restart", "boot screen gone") : fail("Restart", "boot screen gone", "still showing");
  const gr = rect(document.querySelector(".h-gate [data-sound=on]")), sr = rect(document.querySelector("#stage"));
  const mid = (rect(document.querySelector(".h-gate [data-sound=on]")).left + rect(document.querySelector(".h-gate [data-sound=off]")).right) / 2;
  Math.abs(mid - (sr.left + sr.width / 2)) < 12 ? pass("Restart", "choice centred") : fail("Restart", "choice centred", `off by ${Math.round(mid - (sr.left + sr.width / 2))}px`);
  P.playing = false;
  return report();

  function report() {
  console.warn = ow; console.error = oe;
  director.speed = 1.75;
  const failed = results.filter((r) => !r.ok);
  window.__evalReport = { total: results.length, failed: failed.length, failures: failed, results };
  panel.innerHTML = `<b style="font-size:15px">${failed.length ? `${failed.length} of ${results.length} checks failed` : `All ${results.length} checks passed`}</b>` +
    (failed.length ? `<ol style="margin:8px 0 0;padding-left:18px">${failed.map((f) => `<li><b>${f.scene}</b>: ${f.check}<br><span style="color:#F9EB21">${String(f.detail).replace(/</g, "&lt;")}</span></li>`).join("")}</ol>` : "") +
    `<div style="margin-top:8px;color:#aaa">window.__evalReport has the full list.</div>`;
  return window.__evalReport;
  }
}

/* Real-audio flow (index.html?evals=flow). Plays the actual MP3s, muted (browsers allow that without a tap) and
   sped up, through every scene in English and Hindi with Play on. Real files expose what a simulated clock hides:
   end-of-file timing, decoding, gating. Flags any scene that stops moving and says why. */
export async function flow(G) {
  const { go, BEATS, director, P, narrator, setLang } = G;
  const RATE = 3;
  const results = [];
  const pass = (scene, check) => results.push({ scene, check, ok: true });
  const fail = (scene, check, detail) => results.push({ scene, check, ok: false, detail });
  const panel = document.createElement("div");
  panel.id = "eval-panel";
  panel.style.cssText = "position:fixed;left:12px;top:12px;z-index:9999;background:#0F0E16;color:#fff;font:13px/1.4 Onest,sans-serif;padding:12px 14px;border-radius:10px;max-width:560px;max-height:90vh;overflow:auto";
  document.body.appendChild(panel);
  const name = (b) => (b.ch ? `${b.ch.id}/${b.bi}` : b.kind);
  const why = () => {
    const n = narrator, b = BEATS[P.i];
    return `${name(b)}: voice ${n.time.toFixed(2)} of ${n.track ? n.track.duration.toFixed(2) : "none"}, playing ${n.playing}, held ${n.gated}` +
      `${n.gate != null ? ` at ${n.gate.toFixed(2)}` : ""}, file ended ${n.el.ended}, demo running ${!!P.directorActive}, demo done ${!!P.demoDone}`;
  };
  /* Every narration file must match its timing file: a stale or mismatched pair stalls or drifts. */
  for (const dir of ["v1", "v1hi"]) {
    const keys = [...new Set(BEATS.map((b) => b.audio).filter(Boolean)), "opening"];
    const bad = [];
    for (const key of keys) {
      panel.textContent = `Checking audio files (${dir}): ${key}`;
      try {
        const j = await (await fetch(`assets/audio/${dir}/${key}.json`, { cache: "no-store" })).json();
        const a = new Audio(); a.preload = "metadata"; a.src = `assets/audio/${dir}/${key}.mp3?nc=${Date.now()}`;
        const d = await new Promise((res) => { a.onloadedmetadata = () => res(a.duration); a.onerror = () => res(NaN); setTimeout(() => res(NaN), 6000); });
        if (!(Math.abs(d - j.duration) < 0.06)) bad.push(`${key} (file ${isNaN(d) ? "missing" : d.toFixed(2)} vs timing ${j.duration.toFixed(2)})`);
        const ids = (j.cues || []).map((c) => c.id);
        if (new Set(ids).size !== ids.length || ids.some((x) => !x)) bad.push(`${key} (cue ids missing or repeated)`);
      } catch (e) { bad.push(`${key} (no timing file)`); }
    }
    bad.length ? fail(`Audio files ${dir}`, "every file matches its timing file", bad.join("; ")) : pass(`Audio files ${dir}`, "every file matches its timing file");
  }

  const only = new URLSearchParams(location.search).get("lang"); // &lang=hi runs one language, so both can run side by side
  for (const lang of only ? [only] : ["en", "hi"]) {
    setLang(lang, false);
    Object.assign(narrator, { sound: true, forceMute: true, failed: false, rate: RATE });
    director.speed = 1.75 * RATE;
    P.playing = true;
    // &from=finder starts later: browsers slow the timers of a hidden tab after a few minutes, so long runs go in parts.
    const from = new URLSearchParams(location.search).get("from");
    go(from ? BEATS.findIndex((b) => b.ch && b.ch.id === from) : 1);
    let last = -1, since = performance.now(), stuck = null;
    const silent = new Set();
    const t0 = performance.now();
    while (P.i < BEATS.length - 1) {
      await sleep(200);
      panel.textContent = `Real-audio flow (${lang}): ${name(BEATS[P.i])} (${P.i}/${BEATS.length - 1})`;
      if (P.i !== last) { last = P.i; since = performance.now(); continue; }
      const b = BEATS[P.i];
      if (b.audio && narrator.track && narrator.track.key === b.audio && (narrator.failed || !narrator.track.src)) silent.add(name(b));
      const dur = narrator.track ? narrator.track.duration : 0;
      const budget = Math.max(12000, (dur / RATE) * 1000 + 15000);
      if (performance.now() - since > budget) { stuck = why(); break; }
      if (!P.playing) { stuck = `Play turned off at ${name(b)}`; break; }
      if (performance.now() - t0 > 12 * 60 * 1000) { stuck = "took over 12 minutes"; break; }
    }
    stuck ? fail(`Flow ${lang}`, "plays from chapter 1 to the queries slide without a tap", stuck) : pass(`Flow ${lang}`, "plays from chapter 1 to the queries slide without a tap");
    silent.size ? fail(`Flow ${lang}`, "every scene plays its real audio file", [...silent].join(", ")) : pass(`Flow ${lang}`, "every scene plays its real audio file");
    P.playing = false; director.cancel(); narrator.stop();
  }
  Object.assign(narrator, { forceMute: false, rate: 1 });
  director.speed = 1.75;
  const failed = results.filter((r) => !r.ok);
  window.__flowReport = { total: results.length, failed: failed.length, failures: failed, results };
  panel.innerHTML = `<b style="font-size:15px">${failed.length ? `${failed.length} of ${results.length} flow checks failed` : `All ${results.length} flow checks passed`}</b>` +
    (failed.length ? `<ol style="margin:8px 0 0;padding-left:18px">${failed.map((f) => `<li><b>${f.scene}</b>: ${f.check}<br><span style="color:#F9EB21">${String(f.detail).replace(/</g, "&lt;")}</span></li>`).join("")}</ol>` : "");
  return window.__flowReport;
}
