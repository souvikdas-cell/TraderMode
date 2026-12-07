/* Large explanatory visuals that sit beside the phone. */
import * as M from "./sim.js";

/* Grot ladder: planned rungs, the price path, each buy and the matching sell at square-off. */
export function ladderVisual(g) {
  const W = 600, H = 300, L = 92, R = 128, T = 14, B = 34;
  const rungs = M.grotRungs(g, 6);
  const hist = g.hist || [];
  const total = 49; // matches Store.runGrot interpolation
  const prices = rungs.flatMap((r) => [r.entry, r.exit]).concat(hist);
  const hi = Math.max(...prices) + g.step * 0.5, lo = Math.min(...prices) - g.step * 0.4;
  const y = (p) => T + (hi - p) / (hi - lo) * (H - T - B);
  const x = (i) => L + (i / (total - 1)) * (W - L - R);
  const buy = "#2777F3", sell = "#45B644", ink = "#0F0E16", grey = "#6F6E73";
  let s = `<svg viewBox="0 0 ${W} ${H}" class="ladder-svg" role="img" aria-label="Grot ladder illustration">`;
  rungs.forEach((r) => {
    const filled = g.fills.find((f) => f.i === r.i);
    s += `<line x1="${L}" x2="${W - R}" y1="${y(r.entry)}" y2="${y(r.entry)}" stroke="${buy}" stroke-opacity="${filled ? 0.55 : 0.22}" stroke-dasharray="4 4"/>`;
    s += `<text x="${L - 10}" y="${y(r.entry) + 4}" text-anchor="end" class="lv-l" fill="${filled ? buy : grey}">Buy ${r.entry.toFixed(2)}</text>`;
  });
  // Square-off targets for rungs that have filled
  g.fills.forEach((f) => {
    const yy = y(f.exit);
    s += `<line x1="${x(f.ti)}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${sell}" stroke-opacity=".35" stroke-dasharray="2 3"/>`;
    s += `<text x="${W - R + 10}" y="${yy + 4}" class="lv-l" fill="${f.status === "booked" ? sell : grey}">${f.status === "booked" ? "Sold" : "Sell at"} ${f.exit.toFixed(2)}</text>`;
  });
  if (hist.length > 1) {
    s += `<path d="${hist.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join("")}" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
    const last = hist[hist.length - 1];
    s += `<circle class="lv-pulse" cx="${x(hist.length - 1)}" cy="${y(last)}" r="5" fill="none" stroke="${ink}"/>`;
    s += `<circle cx="${x(hist.length - 1)}" cy="${y(last)}" r="5" fill="${ink}"/>`;
  }
  g.fills.forEach((f, k) => {
    const bx = x(f.ti), by = y(f.entry);
    if (f.status === "booked") {
      const sx = x(f.to), sy = y(f.exit);
      s += `<path d="M${bx},${by} L${sx},${sy}" stroke="${sell}" stroke-width="1.4" stroke-opacity=".5"/>`;
      s += `<g class="${f.to === hist.length - 1 ? "lv-new" : ""}"><circle cx="${sx}" cy="${sy}" r="10" fill="${sell}"/><text x="${sx}" y="${sy + 4}" text-anchor="middle" class="lv-m">S</text></g>`;
    }
    s += `<g class="${f.ti === hist.length - 1 ? "lv-new" : ""}"><circle cx="${bx}" cy="${by}" r="10" fill="${buy}"/><text x="${bx}" y="${by + 4}" text-anchor="middle" class="lv-m">B</text></g>`;
  });
  const bought = g.fills.length, sold = g.fills.filter((f) => f.status === "booked").length;
  const booked = g.fills.filter((f) => f.status === "booked").reduce((a, f) => a + (f.exitPx - f.entry) * g.qty, 0);
  s += `<text x="${L}" y="${H - 10}" class="lv-f">${g.running || hist.length ? `Bought ${bought} lot${bought === 1 ? "" : "s"} · Sold ${sold} · Booked ₹${M.inr(booked)}` : `Planned: buy ${g.qty} every ${g.step} points from ${g.start.toFixed(2)}, sell each ${g.sq} points higher`}</text>`;
  s += `</svg>`;
  return `<div class="lv-h"><span>How the ladder works</span><em>Illustration of the rules</em></div>${s}`;
}
