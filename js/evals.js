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
  narrator.rate = 40; // the caption clock runs as fast as the demo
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
  for (let i = 0; i < BEATS.length; i++) {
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
    // Captions belong to the scene on screen, and the intro sound is not still playing.
    const key = narrator.track && narrator.track.key;
    (b.captions ? key === b.captions : !key) ? pass(label, "captions match scene") : fail(label, "captions match scene", `scene ${b.captions || "none"}, captions ${key || "none"}`);
    (introBed.paused) ? pass(label, "intro sound stopped outside the intro") : fail(label, "intro sound stopped outside the intro", "still playing");
  }

  /* ---------- captions on every way of moving: Play, Next and Previous buttons, arrow keys ---------- */
  const captionsAt = async (label, expectBeat) => {
    await sleep(450);
    const b = BEATS[P.i], key = narrator.track && narrator.track.key;
    P.i === expectBeat ? pass(label, "lands on the expected scene") : fail(label, "lands on the expected scene", `at ${P.i}, expected ${expectBeat}`);
    if (!b.captions) return;
    key === b.captions ? pass(label, "captions loaded for this scene") : fail(label, "captions loaded for this scene", `captions ${key || "none"}, scene ${b.captions}`);
    const t1 = narrator.time; await sleep(250);
    (narrator.time > t1 || narrator.gated || (narrator.track && narrator.time >= narrator.track.duration)) ? pass(label, "captions are running") : fail(label, "captions are running", `time ${narrator.time.toFixed(2)}`);
  };
  narrator.rate = 1; director.speed = 1.35;
  const enterIntro = BEATS.findIndex((x) => x.ch && x.ch.id === "tools" && x.kind === "intro");
  go(enterIntro); await sleep(300);
  setPlaying(false);
  document.querySelector("#btn-next").click(); await captionsAt("Next button while paused", enterIntro + 1);
  document.querySelector("#btn-prev").click(); await captionsAt("Previous button while paused", enterIntro);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await captionsAt("Right arrow key while paused", enterIntro + 1);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })); await captionsAt("Left arrow key while paused", enterIntro);
  setPlaying(false); await sleep(200);
  const tPaused = narrator.time; await sleep(300);
  narrator.time === tPaused ? pass("Pause", "captions stop on pause") : fail("Pause", "captions stop on pause", `moved ${(narrator.time - tPaused).toFixed(2)} s`);
  document.querySelector("#btn-play").click(); await sleep(400);
  narrator.time > tPaused ? pass("Play button", "captions resume on Play") : fail("Play button", "captions resume on Play", `time ${narrator.time.toFixed(2)}`);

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
    narrator.playing && P.playing && says() === "Pause" ? pass(`Paused, then ${route}`, "scene plays, button says Pause") : fail(`Paused, then ${route}`, "scene plays, button says Pause", `captions ${narrator.playing}, button ${says()}`);
    const at = P.i; btn.click(); await sleep(200);
    !narrator.playing && says() === "Play" && P.i === at ? pass(`Paused, then ${route}`, "one tap pauses it") : fail(`Paused, then ${route}`, "one tap pauses it", `captions ${narrator.playing}, button ${says()}, scene ${at} to ${P.i}`);
  }
  document.querySelector("#btn-next").click(); btn.click(); await sleep(600); // paused before the scene has loaded
  !narrator.playing && says() === "Play" ? pass("Pause while loading", "stays paused") : fail("Pause while loading", "stays paused", `captions ${narrator.playing}, button ${says()}`);
  btn.click(); await sleep(600);
  narrator.playing && says() === "Pause" ? pass("Pause while loading", "Play starts the scene") : fail("Pause while loading", "Play starts the scene", `captions ${narrator.playing}, button ${says()}`);
  /* Pause and Play inside a chapter opener must carry on with that opener, not skip it. */
  G.go(enterIntro); await sleep(500); btn.click(); await sleep(200); btn.click(); await sleep(1500);
  P.i === enterIntro && narrator.playing ? pass("Pause then Play in an opener", "stays on the scene") : fail("Pause then Play in an opener", "stays on the scene", `scene ${enterIntro} to ${P.i}`);
  P.playing = false; director.cancel(); narrator.stop(); director.speed = 40; narrator.rate = 40;

  const demoBeat = BEATS.findIndex((x) => x.ch && x.ch.id === "dual" && x.kind === "demo");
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
  !document.querySelector(".h-gate").hidden ? pass("Restart", "language choice shows") : fail("Restart", "language choice shows", "gate hidden");
  phoneOp === "0" ? pass("Restart", "phone hidden behind the start screen") : fail("Restart", "phone hidden behind the start screen", `opacity ${phoneOp}`);
  document.querySelector("#boot").hidden ? pass("Restart", "boot screen gone") : fail("Restart", "boot screen gone", "still showing");
  const go1 = rect(document.querySelector(".h-gate .g-go")), sr = rect(document.querySelector("#stage"));
  const off = go1.left + go1.width / 2 - (sr.left + sr.width / 2);
  Math.abs(off) < 12 ? pass("Restart", "start button centred") : fail("Restart", "start button centred", `off by ${Math.round(off)}px`);
  P.playing = false;

  console.warn = ow; console.error = oe;
  director.speed = 1.35;
  const failed = results.filter((r) => !r.ok);
  window.__evalReport = { total: results.length, failed: failed.length, failures: failed, results };
  panel.innerHTML = `<b style="font-size:15px">${failed.length ? `${failed.length} of ${results.length} checks failed` : `All ${results.length} checks passed`}</b>` +
    (failed.length ? `<ol style="margin:8px 0 0;padding-left:18px">${failed.map((f) => `<li><b>${f.scene}</b>: ${f.check}<br><span style="color:#F9EB21">${String(f.detail).replace(/</g, "&lt;")}</span></li>`).join("")}</ol>` : "") +
    `<div style="margin-top:8px;color:#aaa">window.__evalReport has the full list.</div>`;
  return window.__evalReport;
}

/* Full flow (index.html?evals=flow). Runs every scene in English and Hindi with Play on, at 3x, and flags any scene
   that stops moving with the reason. */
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
    return `${name(b)}: captions ${n.time.toFixed(2)} of ${n.track ? n.track.duration.toFixed(2) : "none"}, playing ${n.playing}, held ${n.gated}` +
      `${n.gate != null ? ` at ${n.gate.toFixed(2)}` : ""}, demo running ${!!P.directorActive}, demo done ${!!P.demoDone}`;
  };
  /* Every scene needs its caption file, with unique cue ids. */
  for (const dir of ["en", "hi"]) {
    const keys = [...new Set(BEATS.map((b) => b.captions).filter(Boolean)), "opening"];
    const bad = [];
    for (const key of keys) {
      panel.textContent = `Checking captions (${dir}): ${key}`;
      try {
        const j = await (await fetch(`assets/captions/${dir}/${key}.json`, { cache: "no-store" })).json();
        const ids = (j.cues || []).map((c) => c.id);
        if (new Set(ids).size !== ids.length || ids.some((x) => !x)) bad.push(`${key} (cue ids missing or repeated)`);
      } catch (e) { bad.push(`${key} (missing)`); }
    }
    bad.length ? fail(`Captions ${dir}`, "every scene has its caption file", bad.join("; ")) : pass(`Captions ${dir}`, "every scene has its caption file");
  }

  const only = new URLSearchParams(location.search).get("lang"); // &lang=hi runs one language, so both can run side by side
  for (const lang of only ? [only] : ["en", "hi"]) {
    setLang(lang, false);
    narrator.rate = RATE;
    director.speed = 1.35 * RATE;
    P.playing = true;
    go(1);
    let last = -1, since = performance.now(), stuck = null;
    const t0 = performance.now();
    while (P.i < BEATS.length - 1) {
      await sleep(200);
      panel.textContent = `Flow (${lang}): ${name(BEATS[P.i])} (${P.i}/${BEATS.length - 1})`;
      if (P.i !== last) { last = P.i; since = performance.now(); continue; }
      const b = BEATS[P.i];
      const dur = narrator.track ? narrator.track.duration : 0;
      const budget = Math.max(12000, (dur / RATE) * 1000 + 15000);
      if (performance.now() - since > budget) { stuck = why(); break; }
      if (!P.playing) { stuck = `Play turned off at ${name(b)}`; break; }
      if (performance.now() - t0 > 12 * 60 * 1000) { stuck = "took over 12 minutes"; break; }
    }
    stuck ? fail(`Flow ${lang}`, "plays from chapter 1 to the queries slide without a tap", stuck) : pass(`Flow ${lang}`, "plays from chapter 1 to the queries slide without a tap");
    P.playing = false; director.cancel(); narrator.stop();
  }
  narrator.rate = 1;
  director.speed = 1.35;
  const failed = results.filter((r) => !r.ok);
  window.__flowReport = { total: results.length, failed: failed.length, failures: failed, results };
  panel.innerHTML = `<b style="font-size:15px">${failed.length ? `${failed.length} of ${results.length} flow checks failed` : `All ${results.length} flow checks passed`}</b>` +
    (failed.length ? `<ol style="margin:8px 0 0;padding-left:18px">${failed.map((f) => `<li><b>${f.scene}</b>: ${f.check}<br><span style="color:#F9EB21">${String(f.detail).replace(/</g, "&lt;")}</span></li>`).join("")}</ol>` : "");
  return window.__flowReport;
}
