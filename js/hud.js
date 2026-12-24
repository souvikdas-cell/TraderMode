// Persistent sci-fi HUD frame for the Trader Mode guide stage.
// Mount once with mountHUD(stage). Update the micro-typography with setHUDState(...).
// All geometry is in logical stage units (1600 x 900). Styles and keyframes live in css/hud.css.

let root = null;
let els = null;
let visBound = false;
const state = { chapter: null, total: null, label: null, scene: null, scenes: null, voice: null };

const isNum = (n) => typeof n === "number" && Number.isFinite(n);
const pad = (n) => String(Math.max(0, Math.round(n))).padStart(2, "0");

/* ---------- SVG builders ---------- */

// Pale, broken rail. pathLength 1000 so the irregular dash pattern reads the same on any length.
const rail = (d, dash) => `<path class="hud-rail" d="${d}" pathLength="1000" stroke-dasharray="${dash}"/>`;

// Travelling light: tail, mid and head share one timeline so their leading edges stay aligned.
const tracer = (d, delay) =>
  ["t", "m", "h"].map((k) => `<path class="hud-tr hud-tr-${k} hud-mv" d="${d}" pathLength="1000" style="animation-delay:${delay}s"/>`).join("");

// Chamfered corner bracket with interrupted extras and an occasional scanning sweep.
const bracket = (main, extras, sweepDelay) =>
  `<path class="hud-bk" d="${main}"/>` +
  extras.map((e) => `<path class="hud-bk hud-bk-x" d="${e}"/>`).join("") +
  `<path class="hud-sweep hud-mv" d="${main}" pathLength="100" style="animation-delay:${sweepDelay}s"/>`;

// Segmented ring that rotates around its own centre.
const ring = (cx, cy, r, cls, dash, dur, dir, offset = 0) =>
  `<circle class="hud-ring hud-spin ${cls}" cx="${cx}" cy="${cy}" r="${r}" pathLength="360" stroke-dasharray="${dash}" stroke-dashoffset="${offset}" ` +
  `style="transform-origin:${cx}px ${cy}px;animation-duration:${dur}s;animation-direction:${dir}"/>`;

// Edge scan indicator: vertical track, ticks, and one travelling scan segment.
// Track y 290 to 470 at x 1578; tick i lights when the scan centre reaches it. Scanner (16 long) travels 164 units in 60% of a 10 s loop.
function scanner() {
  const x = 1578, y0 = 290, y1 = 470, len = 16, travel = 164, loop = 10, base = 1.2;
  let out = `<g class="hud-scanset">`;
  out += `<path class="hud-rail hud-rail-solid" d="M ${x} ${y0} L ${x} ${y1}"/>`;
  out += `<path class="hud-bk hud-bk-x" d="M ${x - 4} ${y0} L ${x + 4} ${y0} M ${x - 4} ${y1} L ${x + 4} ${y1}"/>`;
  for (let i = 0; i <= 10; i++) {
    const y = y0 + len / 2 + 16 * i; // tick centres 298 ... 458
    const xa = i % 5 === 0 ? x - 16 : x - 12;
    const delay = (base + (loop * 0.6 * (16 * i)) / travel).toFixed(3);
    out += `<path class="hud-tick" d="M ${xa} ${y} L ${x - 6} ${y}" style="animation-delay:${delay}s"/>`;
  }
  out += `<path class="hud-scan hud-mv" d="M ${x} ${y0} L ${x} ${y0 + len}" style="animation-delay:${base}s"/>`;
  out += `</g>`;
  return out;
}

function wideSVG() {
  // Rails on selected edges only: left band, strip under the header, strip above the controls.
  const L = "M 48 196 L 36 196 L 28 204 L 28 392 L 36 400 L 36 548 L 28 556 L 28 744 L 36 752 L 48 752";
  const T = "M 96 72 L 312 72 L 318 78 L 548 78 L 554 72 L 712 72";
  // B sits in y 826 to 831: below the caption bar (bottom edge y 822) and above the controls (y 836).
  const B = "M 736 826 L 620 826 L 615 831 L 372 831";

  return `<svg class="hud-wide" viewBox="0 0 1600 900" width="1600" height="900" preserveAspectRatio="none" focusable="false">
  <g class="hud-rails">
    ${rail(L, "210 16 140 10 300 22 60 14 228")}
    ${rail(T, "150 12 260 20 90 10 458")}
    ${rail(B, "120 14 380 18 468")}
  </g>
  <g class="hud-tracers">
    ${tracer(L, 0.6)}
    ${tracer(T, 3.6)}
    ${tracer(B, 6.6)}
  </g>
  <g class="hud-brackets">
    ${bracket("M 14 40 L 14 22 L 22 14 L 40 14", ["M 46 14 L 52 14", "M 14 46 L 14 50"], 1.5)}
    ${bracket("M 1560 14 L 1578 14 L 1586 22 L 1586 40", ["M 1554 14 L 1548 14", "M 1586 46 L 1586 50"], 5)}
    ${bracket("M 1586 796 L 1586 814 L 1578 822 L 1560 822", ["M 1554 822 L 1550 822", "M 1586 790 L 1586 784"], 8.5)}
    ${bracket("M 40 822 L 22 822 L 14 814 L 14 796", ["M 46 822 L 50 822", "M 14 790 L 14 784"], 12)}
  </g>
  <g class="hud-arcs">
    ${ring(1612, 172, 54, "hud-ring-ticks", "0.5 4.5", 40, "normal")}
    ${ring(1612, 172, 44, "", "60 12 26 18 90 40 30 84", 26, "reverse", 20)}
    ${ring(1612, 172, 34, "hud-ring-soft", "100 30 46 184", 32, "normal", 80)}
    ${ring(1612, 172, 34, "hud-ring-hot", "18 342", 32, "normal", 60)}
    ${ring(-8, 128, 36, "hud-ring-ticks", "0.5 5.5", 22, "normal")}
    ${ring(-8, 128, 26, "", "80 20 40 220", 36, "reverse", 140)}
  </g>
  ${scanner()}
</svg>`;
}

function readoutHTML() {
  return `<div class="hud-read">
  <div class="hud-row hud-ch"><span class="hud-k">Chapter</span><b class="hud-v">Intro</b></div>
  <div class="hud-row hud-sc" hidden><span class="hud-k">Scene</span><b class="hud-v"></b></div>
  <div class="hud-row hud-vo" hidden><span class="hud-k">Narration</span><span class="hud-vline"><i class="hud-dot"></i><b class="hud-v"></b></span></div>
</div>`;
}

function narrowHTML() {
  const tl = "M 1 22 L 1 8 L 8 1 L 22 1";
  const tr = "M 0 5 L 80 5 L 85 1 L 120 1";
  return `<div class="hud-narrow">
  <svg class="hud-n hud-n-tl" viewBox="0 0 30 30" width="30" height="30" focusable="false">${bracket(tl, ["M 27 1 L 30 1"], 2)}</svg>
  <svg class="hud-n hud-n-br" viewBox="0 0 30 30" width="30" height="30" focusable="false"><path class="hud-bk" d="M 29 8 L 29 22 L 22 29 L 8 29"/><path class="hud-bk hud-bk-x" d="M 3 29 L 0 29"/></svg>
  <svg class="hud-n hud-n-tr" viewBox="0 0 120 6" width="120" height="6" focusable="false">${rail(tr, "300 20 680")}${tracer(tr, 1)}</svg>
</div>`;
}

/* ---------- state rendering ---------- */

const VOICE = { on: "Voice on", off: "Voice off", speaking: "Speaking", paused: "Paused" };

function setText(el, text) {
  if (!el || el.textContent === text) return;
  el.textContent = text;
  el.classList.remove("hud-chg");
  void el.offsetWidth; // restart the short settle animation
  el.classList.add("hud-chg");
}

function render() {
  if (!els) return;
  const { chapter, total, label, scene, scenes, voice } = state;

  let ch;
  if (isNum(chapter)) ch = isNum(total) ? `${pad(chapter)} / ${pad(total)}` : pad(chapter);
  else ch = String(label || "Intro");
  setText(els.ch, ch);
  root.dataset.mode = isNum(chapter) ? "chapter" : /wrap|end/i.test(String(label || "")) ? "wrap" : "intro";

  const hasScene = isNum(scene) && isNum(scenes) && scenes > 0;
  els.scRow.hidden = !hasScene;
  if (hasScene) setText(els.sc, `${pad(scene)} / ${pad(scenes)}`);

  const v = VOICE[voice];
  els.voRow.hidden = !v;
  root.dataset.voice = v ? voice : "none";
  if (v) setText(els.vo, v);
}

/* ---------- public API ---------- */

export function mountHUD(stageEl) {
  if (root && root.isConnected) return root;
  const host = stageEl || document.getElementById("stage");
  if (!host) return null;

  root = document.createElement("div");
  root.className = "hud";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = wideSVG() + readoutHTML() + narrowHTML();
  host.appendChild(root);

  els = {
    ch: root.querySelector(".hud-ch .hud-v"),
    scRow: root.querySelector(".hud-sc"),
    sc: root.querySelector(".hud-sc .hud-v"),
    voRow: root.querySelector(".hud-vo"),
    vo: root.querySelector(".hud-vo .hud-v"),
  };

  const syncVisibility = () => root && root.classList.toggle("is-paused", document.hidden);
  if (!visBound) {
    document.addEventListener("visibilitychange", syncVisibility);
    visBound = true;
  }
  syncVisibility();
  render();
  return root;
}

export function setHUDState(next = {}) {
  for (const k of Object.keys(state)) if (k in next) state[k] = next[k];
  render();
}
