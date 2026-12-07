/* SVG candle chart that mirrors the Trader Mode chart: candles, price axis, LTP tag,
   Target / Stop Loss preview lines, position line, bracket lines and limit line. */

const UP = "#089981", DN = "#F23645", GRID = "#EEF0F3", AX = "#131722";
const C = { tgt: "#1E9E45", sl: "#E8590C", pos: "#2962FF", lim: "#2A2E39" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function niceStep(range) {
  const raw = range / 6; const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
}

export function chartSVG({ bars, w, h, lines = [], ltp, up, startMin = 0, drag = null, timeAxis = true }) {
  const axisW = 66, tH = timeAxis ? 26 : 0, plotW = w - axisW, plotH = h - tH;
  let lo = Infinity, hi = -Infinity;
  bars.forEach((b) => { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); });
  lines.forEach((l) => { lo = Math.min(lo, l.price); hi = Math.max(hi, l.price); });
  const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const TOP = 44;
  const y = (p) => TOP + (hi - p) / (hi - lo) * (plotH - TOP - 10);
  const step = niceStep(hi - lo);
  const dec = step < 1 ? 2 : 2;
  const n = bars.length, cw = plotW / Math.max(n, 40), bw = Math.max(2, cw * 0.62);
  let s = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`;
  // grid + axis labels
  for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) {
    const yy = y(p);
    s += `<line x1="0" x2="${plotW}" y1="${yy}" y2="${yy}" class="gl"/>`;
    s += `<text x="${w - 6}" y="${yy + 4}" text-anchor="end" class="ax">${p.toFixed(dec)}</text>`;
  }
  // time grid every 15 bars
  if (timeAxis) {
    for (let i = 0; i < n; i++) {
      const m = startMin + i;
      if (m % 15 === 0) {
        const x = i * cw + cw / 2;
        s += `<line x1="${x}" x2="${x}" y1="0" y2="${plotH}" class="gl"/>`;
        const hh = 9 + Math.floor((15 + m) / 60), mm = (15 + m) % 60;
        s += `<text x="${x}" y="${h - 8}" text-anchor="middle" class="ax">${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}</text>`;
      }
    }
    s += `<line x1="0" x2="${w}" y1="${plotH}" y2="${plotH}" class="gl ax-line"/>`;
  }
  // candles
  bars.forEach((b, i) => {
    const x = i * cw + cw / 2, col = b.c >= b.o ? UP : DN;
    s += `<line x1="${x}" x2="${x}" y1="${y(b.h)}" y2="${y(b.l)}" stroke="${col}" stroke-width="1"/>`;
    const t = y(Math.max(b.o, b.c)), bh = Math.max(1, Math.abs(y(b.o) - y(b.c)));
    s += `<rect x="${x - bw / 2}" y="${t}" width="${bw}" height="${bh}" fill="${col}"/>`;
  });
  // LTP line + tag
  if (ltp != null) {
    const col = up ? UP : DN, yy = y(ltp);
    s += `<line x1="0" x2="${plotW}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-dasharray="1 3"/>`;
    s += `<rect x="${plotW + 2}" y="${yy - 10}" width="${axisW - 4}" height="20" rx="2" fill="${col}"/>`;
    s += `<text x="${w - 6}" y="${yy + 4}" text-anchor="end" class="ax tag">${ltp.toFixed(2)}</text>`;
  }
  // overlay lines
  lines.forEach((l) => {
    const yy = y(l.price);
    if (l.type === "tgPreview" || l.type === "slPreview") {
      const col = l.type === "tgPreview" ? C.tgt : C.sl;
      s += `<g class="ln ${l.type}" data-hit="${l.type}"><line x1="0" x2="${plotW}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-dasharray="5 4" opacity=".75"/>`;
      s += `<text x="${plotW - 4}" y="${yy - 6}" text-anchor="end" class="ln-txt" fill="${col}">${esc(l.label)}</text></g>`;
      return;
    }
    const col = l.type === "target" ? C.tgt : l.type === "sl" ? C.sl : l.type === "pos" ? C.pos : C.lim;
    const dash = l.type === "pos" ? `stroke-dasharray="6 3 1 3"` : l.type === "limit" ? `stroke-dasharray="5 4"` : "";
    const active = drag === l.type ? " dragging" : "";
    s += `<g class="ln ${l.type}${active}" data-hit="${l.type}-line">`;
    s += `<line x1="0" x2="${plotW}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="${l.type === "pos" || l.type === "limit" ? 1 : 1.6}" ${dash}/>`;
    // left tag
    const label = esc(l.label);
    const tw = Math.min(plotW - 60, 8 + label.length * 5.6);
    const bg = l.type === "target" ? "#E9F7EE" : l.type === "sl" ? "#FFF1E8" : l.type === "pos" ? "#E8EEFF" : "#F0F1F4";
    s += `<g class="ln-tag" ${l.drag ? `data-drag="${l.type}" data-hit="${l.type}-tag"` : ""}>`;
    s += `<rect x="2" y="${yy - 11}" width="${tw}" height="22" fill="${bg}" stroke="${col}"/>`;
    if (l.drag) s += `<g fill="${col}" opacity=".7"><rect x="6" y="${yy - 6}" width="1.4" height="1.4"/><rect x="6" y="${yy - 2}" width="1.4" height="1.4"/><rect x="6" y="${yy + 2}" width="1.4" height="1.4"/><rect x="6" y="${yy + 6}" width="1.4" height="1.4"/></g>`;
    s += `<text x="${l.drag ? 14 : 8}" y="${yy + 4}" class="ln-lbl" fill="${l.type === "limit" ? "#2A2E39" : col}">${label}</text></g>`;
    let bx = 2 + tw;
    (l.btns || []).forEach((b) => {
      s += `<g class="ln-btn" data-act="${b.act}" data-arg="${b.arg || ""}" data-hit="${b.hit || ""}"><rect x="${bx}" y="${yy - 11}" width="24" height="22" fill="${l.type === "limit" ? "#fff" : col}" stroke="${col}"/>`;
      s += `<text x="${bx + 12}" y="${yy + 4.5}" text-anchor="middle" class="ln-ico" fill="${l.type === "limit" ? col : "#fff"}">${b.icon}</text></g>`;
      bx += 24;
    });
    // right price tag
    s += `<rect x="${plotW + 2}" y="${yy - 10}" width="${axisW - 4}" height="20" rx="2" fill="${col}"/>`;
    s += `<text x="${w - 6}" y="${yy + 4}" text-anchor="end" class="ax tag">${l.price.toFixed(2)}</text>`;
  });
  s += `</svg>`;
  return { svg: s, yToPrice: (py) => hi - (py - TOP) / (plotH - TOP - 10) * (hi - lo), priceToY: y, plotW, plotH };
}

export function payoffSVG({ pts, S, w, h, nowCurve, be = [] }) {
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]).concat(nowCurve ? nowCurve.map((p) => p[1]) : []);
  const x0 = xs[0], x1 = xs[xs.length - 1];
  let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const X = (v) => 36 + (v - x0) / (x1 - x0) * (w - 44), Y = (v) => 10 + (hi - v) / (hi - lo) * (h - 34);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`;
  const zero = Y(0);
  // profit and loss fills
  const path = pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
  s += `<clipPath id="pf-up"><rect x="0" y="0" width="${w}" height="${zero}"/></clipPath><clipPath id="pf-dn"><rect x="0" y="${zero}" width="${w}" height="${h - zero}"/></clipPath>`;
  const area = `${path}L${X(x1)},${zero}L${X(x0)},${zero}Z`;
  s += `<path d="${area}" fill="#45B644" fill-opacity=".22" clip-path="url(#pf-up)"/><path d="${area}" fill="#DE493B" fill-opacity=".18" clip-path="url(#pf-dn)"/>`;
  s += `<line x1="36" x2="${w - 8}" y1="${zero}" y2="${zero}" stroke="#9AA0AA" stroke-width=".8"/>`;
  s += `<path d="${path}" fill="none" stroke="#1E9E45" stroke-width="1.6"/>`;
  if (nowCurve) s += `<path d="${nowCurve.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("")}" fill="none" stroke="#5B5BD6" stroke-width="1.8"/>`;
  s += `<line x1="${X(S)}" x2="${X(S)}" y1="8" y2="${h - 24}" stroke="#DE493B" stroke-width="1.2"/>`;
  s += `<rect x="${X(S) - 26}" y="0" width="52" height="15" rx="3" fill="#E9EBEF"/><text x="${X(S)}" y="11" text-anchor="middle" class="ax">${Math.round(S).toLocaleString("en-IN")}</text>`;
  be.forEach((b) => { s += `<circle cx="${X(b)}" cy="${zero}" r="3" fill="#2A2E39"/>`; });
  const tickV = (v) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + "T" : v.toFixed(0));
  [hi - pad, 0, lo + pad].forEach((v) => { s += `<text x="32" y="${Y(v) + 4}" text-anchor="end" class="ax">${v > 0 ? "+" : ""}${tickV(v)}</text>`; });
  for (let v = Math.ceil(x0 / 500) * 500; v <= x1; v += 500) s += `<text x="${X(v)}" y="${h - 8}" text-anchor="middle" class="ax">${v.toLocaleString("en-IN")}</text>`;
  s += `</svg>`;
  return s;
}

export function miniPayoff(name) {
  // Hand-drawn thumbnails in the style of the App's ready-made strategy tiles.
  const shapes = {
    "Buy Call": "M6,30 L30,30 L52,8", "Sell Put": "M6,40 L24,18 L52,18", "Bull Call Spread": "M6,32 L20,32 L36,14 L52,14",
    "Bull Put Spread": "M6,36 L18,36 L34,16 L52,16", "Call Ratio Back Spread": "M6,26 L26,26 L32,32 L52,8",
    "Long Calendar with Calls": "M6,34 Q22,34 30,20 L34,14 L40,22 Q46,26 52,24", "Bull Condor": "M6,34 L20,34 L26,14 L36,14 L42,34 L52,34",
    "Bull Butterfly": "M6,34 L24,34 L30,6 L36,34 L52,34", "Range Forward": "M6,34 L22,26 L36,26 L52,16", "Long Synthetic Future": "M6,36 L52,12",
    "Buy Put": "M6,8 L28,30 L52,30", "Sell Call": "M6,18 L28,18 L52,40", "Bear Call Spread": "M6,14 L20,14 L36,32 L52,32",
    "Bear Put Spread": "M6,14 L22,14 L36,32 L52,32", "Put Ratio Back Spread": "M6,8 L22,32 L28,26 L52,26",
    "Long Calendar with Puts": "M6,24 Q12,26 18,22 L24,14 L28,20 Q36,34 52,34", "Bear Condor": "M6,34 L16,34 L22,14 L32,14 L38,34 L52,34",
    "Bear Butterfly": "M6,34 L20,34 L26,6 L32,34 L52,34", "Risk Reversal": "M6,14 L22,24 L36,24 L52,34", "Short Synthetic Future": "M6,12 L52,36",
    "Short Straddle": "M6,40 L29,10 L52,40", "Short Strangle": "M6,40 L22,12 L36,12 L52,40", "Iron Condor": "M6,34 L16,34 L22,14 L36,14 L42,34 L52,34",
    "Iron Butterfly": "M6,34 L18,34 L29,8 L40,34 L52,34", "Short Iron Condor": "M6,14 L16,14 L22,34 L36,34 L42,14 L52,14", "Batman": "M6,34 L16,12 L24,22 L34,22 L42,12 L52,34",
    "Long Straddle": "M6,8 L29,36 L52,8", "Long Strangle": "M6,8 L22,34 L36,34 L52,8", "Strip": "M6,4 L29,36 L52,18", "Strap": "M6,18 L29,36 L52,4",
  };
  const d = shapes[name] || "M6,30 L52,12";
  return `<svg viewBox="0 0 58 44" width="64" height="48" aria-hidden="true"><line x1="5" x2="5" y1="2" y2="42" stroke="#2A2E39" stroke-width="1.2"/><line x1="5" x2="54" y1="24" y2="24" stroke="#2A2E39" stroke-width=".8" stroke-dasharray="3 2"/>
  <clipPath id="c-${name.replace(/\W/g, "")}-u"><rect x="0" y="0" width="58" height="24"/></clipPath><clipPath id="c-${name.replace(/\W/g, "")}-d"><rect x="0" y="24" width="58" height="20"/></clipPath>
  <path d="${d}" fill="none" stroke="#1E9E45" stroke-width="2" clip-path="url(#c-${name.replace(/\W/g, "")}-u)"/><path d="${d}" fill="none" stroke="#E0705F" stroke-width="2" clip-path="url(#c-${name.replace(/\W/g, "")}-d)"/></svg>`;
}
