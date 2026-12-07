/* Simulation core: deterministic market data, scenario clock and the Trader Mode state machine.
   Every number on screen is derived from this file. Nothing here talks to a network. */

export const LOT = 65;            // NIFTY lot size seen in the App on 7 Dec 2026
export const STRIKE_STEP = 50;
const RATE = 0.065;
const SELL_MARGIN_FACTOR = 0.112; // Sell button showed about 1.88L for one NIFTY lot
const EQ_MARGIN_FACTOR = 1 / 3;   // App showed 3.94 on Buy for an 11.81 share, 27.42 for 82.24

/* ---------- seeded random ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- scenario clock ---------- */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");

export function scenarioDay(now = new Date()) {
  // Today in IST; weekends roll to Monday so the scenario is always a trading day.
  const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
  const d = new Date(ist.getFullYear(), ist.getMonth(), ist.getDate());
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

export function expiryList(day) {
  // NIFTY weekly expiries fall on Tuesday. Only expiries strictly after the scenario day are listed,
  // so the guide never presents an expired or expiring-today contract as current.
  const out = [];
  const d = new Date(day);
  d.setDate(d.getDate() + 1);
  while (out.length < 8) {
    if (d.getDay() === 2) {
      const next = new Date(d); next.setDate(d.getDate() + 7);
      out.push({
        date: new Date(d),
        label: `${pad(d.getDate())} ${MON[d.getMonth()]}`,
        iso: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        upper: `${pad(d.getDate())} ${MON[d.getMonth()].toUpperCase()} ${d.getFullYear()}`,
        monthly: next.getMonth() !== d.getMonth(),
      });
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export const DAY = scenarioDay();
export const EXPIRIES = expiryList(DAY);
export const DAY_LABEL = `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][DAY.getDay()]}, ${pad(DAY.getDate())} ${MON[DAY.getMonth()]}`;

/* ---------- market path ---------- */
// 1-minute NIFTY bars from 09:15. The scenario opens at 10:15 (bar 60).
export const OPEN_BAR = 60;
const SPOT_BARS = (() => {
  const r = mulberry32(7121);
  const bars = [];
  let px = 25712;
  // Shape: soft morning dip, recovery into 10:15, then a steady climb (used by the monitor chapters).
  const drift = (i) => (i < 22 ? -0.9 : i < 60 ? 1.55 : i < 110 ? 0.9 : -0.2);
  for (let i = 0; i < 240; i++) {
    const o = px;
    const c = o + drift(i) + (r() - 0.5) * 9;
    const h = Math.max(o, c) + r() * 4;
    const l = Math.min(o, c) - r() * 4;
    bars.push({ o, h, l, c });
    px = c;
  }
  // Pin the 10:15 close to a round illustrative level.
  const shift = 25748.6 - bars[OPEN_BAR - 1].c;
  return bars.map((b) => ({ o: b.o + shift, h: b.h + shift, l: b.l + shift, c: b.c + shift }));
})();

export function spotAt(t) {
  // t = minutes since 09:15 (float). Between bar closes, interpolate with a small deterministic wiggle.
  const i = Math.max(0, Math.min(SPOT_BARS.length - 1, Math.floor(t)));
  const f = t - Math.floor(t);
  const b = SPOT_BARS[i];
  const wig = Math.sin((t * 6.1) % (Math.PI * 2)) * 0.6;
  return b.o + (b.c - b.o) * f + wig * (f > 0 ? 1 : 0);
}
export function spotBars(t, count = 60) {
  const end = Math.floor(t);
  const from = Math.max(0, end - count + 1);
  const out = [];
  for (let i = from; i <= end; i++) {
    const b = { ...SPOT_BARS[i] };
    if (i === end) { b.c = spotAt(t); b.h = Math.max(b.h, b.c); b.l = Math.min(b.l, b.c); }
    out.push(b);
  }
  return out;
}

/* ---------- option pricing ---------- */
function ncdf(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const s = x < 0 ? -1 : 1; const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + p * z);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);
  return 0.5 * (1 + s * y);
}
const npdf = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

export function ivFor(K, S) { return 0.155 + 0.000000025 * (K - S) * (K - S) / 10 + (K < S ? 0.006 : 0); }

function yearsTo(expiry, t) {
  const exp = new Date(expiry.date); exp.setHours(15, 30, 0, 0);
  const now = new Date(DAY); now.setHours(9, 15, 0, 0); now.setMinutes(now.getMinutes() + t);
  return Math.max((exp - now) / (365 * 24 * 3600 * 1000), 1 / (365 * 24));
}

export function bs(S, K, T, iv, call) {
  const d1 = (Math.log(S / K) + (RATE + 0.5 * iv * iv) * T) / (iv * Math.sqrt(T));
  const d2 = d1 - iv * Math.sqrt(T);
  const price = call ? S * ncdf(d1) - K * Math.exp(-RATE * T) * ncdf(d2) : K * Math.exp(-RATE * T) * ncdf(-d2) - S * ncdf(-d1);
  const delta = call ? ncdf(d1) : ncdf(d1) - 1;
  const gamma = npdf(d1) / (S * iv * Math.sqrt(T));
  const theta = (-(S * npdf(d1) * iv) / (2 * Math.sqrt(T)) - (call ? 1 : -1) * RATE * K * Math.exp(-RATE * T) * ncdf(call ? d2 : -d2)) / 365;
  const vega = (S * npdf(d1) * Math.sqrt(T)) / 100;
  return { price: Math.max(price, 0.05), delta, gamma, theta, vega };
}

export const tick = (x) => Math.round(x * 20) / 20;

export function optQuote(strike, kind, expIdx, t, S = spotAt(t)) {
  const exp = EXPIRIES[expIdx];
  const T = yearsTo(exp, t);
  const g = bs(S, strike, T, ivFor(strike, S), kind === "CE");
  return { ltp: tick(g.price), ...g, iv: ivFor(strike, S) * 100 };
}
export function futQuote(expIdx, t) {
  const T = yearsTo(EXPIRIES[Math.max(expIdx, 3)], t);
  return tick(spotAt(t) * Math.exp(RATE * T));
}
export const atm = (S) => Math.round(S / STRIKE_STEP) * STRIKE_STEP;

/* Close and OHLC series for an instrument. Option candles follow the spot bars. */
export function instBars(inst, t, count = 60) {
  const sb = spotBars(t, count);
  if (inst.kind === "SPOT") return sb;
  if (inst.kind === "EQ") {
    const k = inst.base / 25748.6;
    return sb.map((b) => ({ o: b.o * k, h: b.h * k, l: b.l * k, c: b.c * k }));
  }
  const end = Math.floor(t);
  return sb.map((b, j) => {
    const tt = end - (sb.length - 1 - j);
    const q = (S) => (inst.kind === "FUT" ? S * 1.0035 : optQuote(inst.strike, inst.kind, inst.exp, tt, S).price);
    const o = q(b.o), c = q(b.c), x = q(b.h), y = q(b.l);
    return { o, c, h: Math.max(o, c, x, y), l: Math.min(o, c, x, y) };
  });
}

export function ltpOf(inst, t) {
  if (inst.kind === "SPOT") return Math.round(spotAt(t) * 100) / 100;
  if (inst.kind === "EQ") return tick(inst.base * spotAt(t) / 25748.6);
  if (inst.kind === "FUT") return tick(spotAt(t) * 1.0035);
  return optQuote(inst.strike, inst.kind, inst.exp, t).ltp;
}
export function prevCloseOf(inst) {
  // A fixed reference so the change figure is stable.
  if (inst.kind === "SPOT") return 25692.4;
  if (inst.kind === "EQ") return tick(inst.base * 0.9985);
  if (inst.kind === "FUT") return tick(25692.4 * 1.0035);
  return optQuote(inst.strike, inst.kind, inst.exp, OPEN_BAR - 1440 + 375 - OPEN_BAR, 25692.4).ltp;
}

/* ---------- formatting ---------- */
export function inr(n, d = 2) {
  const neg = n < 0; n = Math.abs(n);
  const [a, b] = n.toFixed(d).split(".");
  const last3 = a.slice(-3), rest = a.slice(0, -3);
  const grp = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  return (neg ? "-" : "") + grp + (d ? "." + b : "");
}
export function short(n) {
  if (n >= 1e5) return (n / 1e5).toFixed(2) + "L";
  if (n >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return n.toFixed(2);
}
export const f2 = (n) => n.toFixed(2);

/* ---------- instruments ---------- */
export function nameOf(inst, long = false) {
  if (inst.kind === "SPOT") return long ? "NIFTY 50 · 1 · NSE" : "NIFTY";
  if (inst.kind === "EQ") return long ? `${inst.long} · 1 · NSE` : inst.sym;
  const e = EXPIRIES[inst.exp];
  if (inst.kind === "FUT") return long ? `NIFTY ${e.upper} FUT · 1 · NFO` : "NIFTY FUT";
  return long ? `NIFTY ${e.upper} ${inst.strike} ${inst.kind} · 1 · NFO` : `NIFTY ${inst.strike} ${inst.kind}`;
}

/* ---------- strategies ---------- */
export const READY = {
  Up: ["Buy Call", "Sell Put", "Bull Call Spread", "Bull Put Spread", "Call Ratio Back Spread", "Long Calendar with Calls", "Bull Condor", "Bull Butterfly", "Range Forward", "Long Synthetic Future"],
  Down: ["Buy Put", "Sell Call", "Bear Call Spread", "Bear Put Spread", "Put Ratio Back Spread", "Long Calendar with Puts", "Bear Condor", "Bear Butterfly", "Risk Reversal", "Short Synthetic Future"],
  Neutral: ["Short Straddle", "Short Strangle", "Iron Condor", "Iron Butterfly", "Short Iron Condor", "Batman"],
  Other: ["Long Straddle", "Long Strangle", "Strip", "Strap"],
};

export function legsFor(name, S) {
  const a = atm(S);
  const L = (side, off, kind, lots = 1) => ({ side, strike: a + off * STRIKE_STEP, kind, lots, exp: 1 });
  switch (name) {
    case "Buy Call": return [L("B", 0, "CE")];
    case "Sell Put": return [L("S", 0, "PE")];
    case "Bull Call Spread": return [L("B", 0, "CE"), L("S", 4, "CE")];
    case "Bull Put Spread": return [L("S", 0, "PE"), L("B", -4, "PE")];
    case "Call Ratio Back Spread": return [L("S", 0, "CE"), L("B", 3, "CE", 2)];
    case "Bear Call Spread": return [L("S", 0, "CE"), L("B", 4, "CE")];
    case "Bear Put Spread": return [L("B", 0, "PE"), L("S", -4, "PE")];
    case "Short Straddle": return [L("S", 0, "CE"), L("S", 0, "PE")];
    case "Iron Condor": return [L("S", 3, "CE"), L("B", 6, "CE"), L("S", -3, "PE"), L("B", -6, "PE")];
    case "Long Straddle": return [L("B", 0, "CE"), L("B", 0, "PE")];
    default: return [L("B", 0, "CE"), L("S", 4, "CE")];
  }
}

export function stratStats(legs, t, lots = 1) {
  const S = spotAt(t);
  const priced = legs.map((l) => ({ ...l, ...optQuote(l.strike, l.kind, l.exp, t, S) }));
  // Net premium as the App shows it: paid premium positive.
  const net = priced.reduce((s, l) => s + (l.side === "B" ? 1 : -1) * l.ltp * l.lots, 0);
  // Expiry payoff over a strike grid.
  const pay = (X) => priced.reduce((s, l) => {
    const intr = l.kind === "CE" ? Math.max(X - l.strike, 0) : Math.max(l.strike - X, 0);
    return s + (l.side === "B" ? 1 : -1) * (intr - l.ltp) * l.lots;
  }, 0) * LOT * lots;
  let maxP = -Infinity, minP = Infinity; const pts = [];
  for (let X = S - 1500; X <= S + 1500; X += 5) { const p = pay(X); pts.push([X, p]); maxP = Math.max(maxP, p); minP = Math.min(minP, p); }
  const edgeUp = pay(S + 6000) > pay(S + 3000) + 1, edgeDn = pay(S - 6000) > pay(S - 3000) + 1;
  const lossUp = pay(S + 6000) < pay(S + 3000) - 1, lossDn = pay(S - 6000) < pay(S - 3000) - 1;
  const be = [];
  for (let i = 1; i < pts.length; i++) if ((pts[i - 1][1] < 0) !== (pts[i][1] < 0)) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    be.push(x0 + (0 - y0) * (x1 - x0) / (y1 - y0));
  }
  // Hedged sold legs get a margin benefit. Factor tuned so a NIFTY bull call spread needs about 32K, as in the App.
  const hedged = priced.some((l) => l.side === "B");
  const funds = priced.reduce((s, l) => s + (l.side === "B" ? l.ltp * LOT * l.lots : S * LOT * l.lots * SELL_MARGIN_FACTOR * (hedged ? 0.13 : 1)), 0) * lots;
  // Probability of profit from a lognormal at the first expiry.
  const T = yearsTo(EXPIRIES[1], t), iv = 0.155;
  const prob = (X) => ncdf(Math.log(X / S) / (iv * Math.sqrt(T)));
  let pop = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i][1] > 0) pop += prob(pts[i][0]) - prob(pts[i - 1][0]);
  if (pay(S + 1500) > 0) pop += 1 - prob(S + 1500);
  if (pay(S - 1500) > 0) pop += prob(S - 1500);
  const greeks = priced.reduce((g, l) => {
    const sg = (l.side === "B" ? 1 : -1) * l.lots;
    g.delta += sg * l.delta; g.theta += sg * l.theta; g.gamma += sg * l.gamma; g.vega += sg * l.vega; return g;
  }, { delta: 0, theta: 0, gamma: 0, vega: 0 });
  return {
    priced, net, pay, pts,
    maxProfit: edgeUp || edgeDn ? Infinity : maxP,
    maxLoss: lossUp || lossDn ? -Infinity : minP,
    breakeven: be, funds, pop: Math.round(pop * 100), greeks, S,
  };
}

export function pnlAt(legs, X, t, lots, tAt) {
  // Mark-to-model P&L at spot X and time tAt (minutes from 09:15, may be beyond today for target date).
  return legs.reduce((s, l) => {
    const entry = optQuote(l.strike, l.kind, l.exp, t).ltp;
    const then = optQuote(l.strike, l.kind, l.exp, tAt, X).price;
    return s + (l.side === "B" ? 1 : -1) * (then - entry) * l.lots;
  }, 0) * LOT * lots;
}

/* ---------- state ---------- */
let uid = 1;
export const newId = () => "t" + uid++;

export function scalperTab(over = {}) {
  const S = spotAt(OPEN_BAR);
  return { id: newId(), type: "scalper", inst: { kind: "CE", strike: atm(S), exp: 0 }, split: true, drawer: true,
    product: "Delivery", otype: "Mkt", lmt: null, qty: LOT, ...over };
}

export function baseState() {
  uid = 1;
  return {
    screen: "fno",
    t: OPEN_BAR,
    funds: 50000,
    oneClick: false,
    dark: false,
    tgsl: { auto: true, mode: "pct", tg: 2, sl: 4, preview: "BUY" },
    draft: null,
    tabs: [],
    active: null,
    sheet: null,
    positions: [],
    orders: [],
    toast: null,
    hint: null,
    deposit: null,
  };
}

/* Opens Trader Mode the way the App does on a first visit: a NIFTY ATM call in Scalper. */
export function withTraderMode(s, over = {}) {
  s.screen = "tm";
  if (!s.tabs.length) { const tab = scalperTab(over); s.tabs.push(tab); s.active = tab.id; }
  return s;
}

export const activeTab = (s) => s.tabs.find((x) => x.id === s.active);

/* ---------- derived numbers for the Scalper drawer ---------- */
export function scalperNumbers(s, tab) {
  const inst = tab.inst;
  const ltp = ltpOf(inst, s.t);
  const px = tab.otype === "Lmt" && tab.lmt ? tab.lmt : ltp;
  let buyAmt, sellAmt;
  if (inst.kind === "EQ") { buyAmt = sellAmt = px * tab.qty * EQ_MARGIN_FACTOR; }
  else { buyAmt = px * tab.qty; sellAmt = spotAt(s.t) * tab.qty * SELL_MARGIN_FACTOR; }
  const tg = s.tgsl, pct = tg.mode === "pct";
  const tgPx = tick(pct ? ltp * (1 + tg.tg / 100) : ltp + tg.tg);
  const slPx = tick(pct ? ltp * (1 - tg.sl / 100) : ltp - tg.sl);
  return { ltp, buyAmt, sellAmt, tgPx, slPx, tradable: inst.kind !== "SPOT" };
}

export function affordableQty(s, tab) {
  const n = scalperNumbers(s, { ...tab, qty: 1 });
  const per = n.buyAmt;
  const unit = tab.inst.kind === "EQ" ? 1 : LOT;
  return Math.floor(s.funds / (per * unit)) * unit;
}

/* ---------- Grot ladder ---------- */
export function grotRungs(g, count = 6) {
  const rungs = [];
  for (let i = 0; i < count; i++) {
    const entry = tick(g.side === "Buy" ? g.start - i * g.step : g.start + i * g.step);
    const exit = tick(g.side === "Buy" ? entry + g.sq : entry - g.sq);
    rungs.push({ i, entry, exit });
  }
  return rungs;
}
/* Scripted option price path for the Grot illustration: falls three steps, then recovers. */
export function grotPath(start, step) {
  const pts = [start + 1.2, start, start - step * 0.6, start - step, start - step * 1.5, start - step * 2, start - step * 2.3,
    start - step * 1.6, start - step * 1, start - step * 0.4, start + step * 0.2, start + step * 1, start + step * 1.4];
  return pts.map((p) => tick(p));
}

/* ---------- Rising Fast ---------- */
// Five NIFTY options with the biggest rise over the last 5 minutes, as the F&O tab card lists them.
export function risingFast(t, n = 5) {
  const S = spotAt(t), a = atm(S);
  const out = [];
  for (let k = a - 300; k <= a + 300; k += STRIKE_STEP) {
    for (const kind of ["CE", "PE"]) {
      const now = optQuote(k, kind, 0, t).ltp;
      const then = optQuote(k, kind, 0, t - 5).ltp;
      if (now < 40) continue;
      const move = (now / then - 1) * 100;
      if (move <= 0) continue;
      const path = [];
      for (let j = 0; j <= 10; j++) path.push(optQuote(k, kind, 0, t - 5 + j * 0.5).price);
      const prev = prevCloseOf({ kind, strike: k, exp: 0 });
      out.push({ strike: k, kind, ltp: now, move, path, chg: now - prev, chgPct: (now / prev - 1) * 100 });
    }
  }
  return out.sort((x, y) => y.move - x.move).slice(0, n);
}
