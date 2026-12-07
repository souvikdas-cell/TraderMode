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
  const { go, BEATS, director, store, P } = G;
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
  const name = (b) => (b.ch ? `${b.ch.id}/${b.bi}` : b.kind);
  const storyLayers = () => document.querySelectorAll("#story .story-in").length;
  const live = () => document.querySelector("#story .story-in:not(.leaving)");

  /* ---------- static checks ---------- */
  const docText = document.body.innerText;
  if (/Simulated prices/.test(docText)) fail("global", "no 'Simulated prices' tag", "found"); else pass("global", "no 'Simulated prices' tag");
  // Guide copy only: the App itself shows a dash placeholder in empty price fields.
  const EM = String.fromCharCode(0x2014);
  const content = await import("./content.js");
  const copy = [...document.querySelectorAll("#story, .hero, .controls, .menu, .notes, .top")].map((e) => e.innerText).join(" ") +
    JSON.stringify(content.CHAPTERS.map((c) => [c.title, c.moment, c.friction, c.feature, c.benefit, c.note, c.say, c.steps, c.m, c.f, c.b]));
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
      if (b.kind !== "end") { const vis = st.querySelector(".visual"); const n = words(st.innerText) - (vis ? words(vis.innerText) : 0); n <= WORD_BUDGET ? pass(scene, `words <= ${WORD_BUDGET}`) : fail(scene, `words <= ${WORD_BUDGET}`, `${n} words`); }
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
  }

  console.warn = ow; console.error = oe;
  director.speed = 1.35;
  const failed = results.filter((r) => !r.ok);
  window.__evalReport = { total: results.length, failed: failed.length, failures: failed, results };
  panel.innerHTML = `<b style="font-size:15px">${failed.length ? `${failed.length} of ${results.length} checks failed` : `All ${results.length} checks passed`}</b>` +
    (failed.length ? `<ol style="margin:8px 0 0;padding-left:18px">${failed.map((f) => `<li><b>${f.scene}</b>: ${f.check}<br><span style="color:#F9EB21">${String(f.detail).replace(/</g, "&lt;")}</span></li>`).join("")}</ol>` : "") +
    `<div style="margin-top:8px;color:#aaa">window.__evalReport has the full list.</div>`;
  return window.__evalReport;
}
