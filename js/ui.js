/* Trader Mode phone UI. Renders the inspected App screens from simulation state.
   Controls carry data-act / data-arg; the same dispatch serves the guided demo and the viewer's own taps. */
import * as M from "./sim.js";
import { chartSVG, payoffSVG, miniPayoff } from "./chart.js";

const I = {
  back: `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  x: `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  plus: `<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  kebab: `<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>`,
  candle: `<svg viewBox="0 0 24 24"><path d="M8 3v18M16 3v18" stroke="currentColor" stroke-width="1.6"/><rect x="5.5" y="7" width="5" height="9" rx="1" fill="#fff" stroke="currentColor" stroke-width="1.6"/><rect x="13.5" y="9" width="5" height="7" rx="1" fill="#fff" stroke="currentColor" stroke-width="1.6"/></svg>`,
  fx: `<svg viewBox="0 0 24 24"><text x="3" y="17" font-size="15" font-style="italic" font-family="serif" fill="currentColor">f</text><text x="12" y="20" font-size="9" fill="currentColor">x</text></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg>`,
  undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 7L5 11l4 4"/><path d="M5 11h9a5 5 0 015 5v1"/></svg>`,
  redo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M15 7l4 4-4 4"/><path d="M19 11h-9a5 5 0 00-5 5v1"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8l1.6 2.3 2.8-.6.8 2.7 2.6 1.2-.9 2.7 1.6 2.3-2.3 1.6.3 2.8-2.8.4-1.2 2.6-2.5-1.3-2.5 1.3-1.2-2.6-2.8-.4.3-2.8-2.3-1.6 1.6-2.3-.9-2.7 2.6-1.2.8-2.7 2.8.6z"/></svg>`,
  full: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M19 8a8 8 0 00-14 2M5 16a8 8 0 0014-2"/><path d="M19 3v5h-5M5 21v-5h5"/></svg>`,
  split: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 12h16"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 16.5l9 5 9-5"/></svg>`,
  chevD: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>`,
  chevU: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>`,
  chevR: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>`,
  chevL: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>`,
  line: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 4v16h16"/><path d="M7 15l4-4 3 3 5-6"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,
  table: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="4" width="17" height="16" rx="1.5"/><path d="M3.5 9.3h17M3.5 14.6h17M9.2 4v16M14.8 4v16"/></svg>`,
  basket: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 10h18l-2 9H5z"/><path d="M8 10l3-6M16 10l-3-6M9 14v2M12 14v2M15 14v2"/></svg>`,
  bars: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20h16M7 17V9M11 17V5M15 17v-6M19 17v-3"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="#F5A524"/></svg>`,
  briefcase: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18M9 7v13M15 7v13"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5" stroke-linecap="round"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>`,
  exit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M10 12h7M14 9l3 3-3 3"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 17V11a6 6 0 0112 0v6l1.5 2h-15z"/><path d="M10 21h4"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.6"/><path d="M4 4l16 16"/></svg>`,
  wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="15" rx="2.5"/><path d="M3 9h18M16 14h2"/></svg>`,
  swap: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 4v15M5 7l3-3 3 3M16 20V5M13 17l3 3 3-3"/></svg>`,
  pen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 19l1-4L16 5l3 3L9 18z"/></svg>`,
  sort: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M7 12h10M10 17h4"/></svg>`,
  tv: `<svg viewBox="0 0 36 28"><path d="M2 4h13v6H11v14H6V10H2z" fill="#131722"/><circle cx="20" cy="7" r="3" fill="#131722"/><path d="M25 4h6l-7 20h-6z" fill="#131722"/></svg>`,
  hex: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 4h10l5 8-5 8H7l-5-8z"/><circle cx="12" cy="12" r="2.5"/></svg>`,
};

const cls = (...a) => a.filter(Boolean).join(" ");
const act = (a, arg = "", hit = "") => `data-act="${a}" data-arg="${arg}"${hit ? ` data-hit="${hit}"` : ""}`;
const pctSign = (v) => (v >= 0 ? "+" : "") + v.toFixed(2) + "%";
const money = (v) => (v < 0 ? "-₹" : "₹") + M.inr(Math.abs(v));

/* ============================================================ screens */

export function renderPhone(s) {
  const screen = s.screen === "fno" ? dashboard(s) : s.screen === "deposit" ? deposit(s) : traderMode(s);
  return `<div class="ph-status"><span>${statusTime(s)}</span><span class="ph-sig"><i></i><i></i><b></b></span></div>${screen}`;
}

function statusTime(s) {
  const m = Math.floor(s.t) + 15; return `${9 + Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

function dashboard(s) {
  const S = M.spotAt(s.t);
  return `<div class="dash">
    <div class="d-head"><img src="assets/brand/finx-mark.svg" alt="" class="d-logo"><div class="d-search">Search 'Nifty Future' <i>${I.search}</i></div><i class="d-bell">${I.bell}</i><div class="d-av">C</div></div>
    <div class="d-seg"><span ${act("hint", "otherTab")}>Stocks</span><span class="on" ${act("hint", "foTab", "fo-tab")}>F&amp;O</span><span ${act("hint", "otherTab")}>Mutual Funds</span><span ${act("hint", "otherTab")}>Bonds</span></div>
    <div class="d-tick">NIFTY <b>${M.inr(S)}</b> <em>${(S - 25692.4).toFixed(2)}</em> <span>|</span> SENSEX <b>83,948.51</b> <em>151.57</em></div>
    <div class="d-body"><div class="d-body-in" style="transform:translateY(${-(s.dscroll || 0)}px)">
      <div class="d-pnl"><div>Positions (P&amp;L)</div><b>₹0.00</b><i>${I.eyeOff}</i></div>
      <div class="d-funds">Funds <b>₹${M.inr(s.funds)}</b> ${I.chevR}<i>${I.wallet}</i></div>
      <div class="d-tfc" ${act("enterTM", "", "enter-card")}>
        <div class="t1">Trade from the <em>Chart</em></div>
        <div class="t2">Buy or sell options, right on the chart.</div>
        <div class="d-tfc-phone"><span class="tp">TP</span><span class="by">BUY</span><span class="sl">SL</span><svg viewBox="0 0 40 30"><path d="M3 26l9-8 6 4 8-10 6 3 5-9" fill="none" stroke="#0F0E16" stroke-width="2"/></svg></div>
        <div class="t3" data-hit="enter-tm">Enter Trader Mode <span>→</span></div>
      </div>
      ${risingFastCard(s)}
      <div class="d-pyv"><div class="h">Pick your view, get a Strategy</div><div class="sub">Build Strategy in 1 click</div>
        <div class="row"><span class="bear">Bearish</span><span class="neu">Neutral</span><span class="bull">Bullish</span></div></div>
    </div></div>
    <div class="d-nav"><span class="on" ${act("hint", "foTab")}>F&amp;O</span><span ${act("hint", "otherTab")}>Watchlist</span><span ${act("hint", "otherTab")}>Orders</span><span ${act("hint", "otherTab")}>Portfolio</span><span ${act("hint", "otherTab")}>More</span></div>
  </div>`;
}

/* Rising Fast card on the F&O tab, rebuilt from the 7 Dec 2026 App screens ("Mid Day Movers" at 11:32). */
export function moversTitle(t) {
  const m = 9 * 60 + 15 + Math.floor(t);
  return m < 11 * 60 ? "Morning Movers" : m < 14 * 60 + 30 ? "Mid Day Movers" : "Closing Hour Movers";
}
function risingFastCard(s) {
  const rows = M.risingFast(s.t);
  const S = M.spotAt(s.t), S5 = M.spotAt(s.t - 5);
  const d5 = S - S5, p5 = (d5 / S5) * 100;
  const left = 15 - (s.rfTick || 0) % 15;
  const spark = (pts) => {
    const lo = Math.min(...pts), hi = Math.max(...pts), w = 70, h = 22;
    const xy = pts.map((p, i) => [(i / (pts.length - 1)) * w, h - ((p - lo) / (hi - lo || 1)) * h]);
    return `<svg viewBox="-2 -3 ${w + 6} ${h + 6}" width="74" height="26"><path d="${xy.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join("")}" fill="none" stroke="#45B644" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${xy[xy.length - 1][0]}" cy="${xy[xy.length - 1][1]}" r="2.2" fill="#45B644"/></svg>`;
  };
  const e = M.EXPIRIES[0];
  const expTxt = e.upper.replace(/ /g, "").replace(/20(\d\d)$/, "$1");
  return `<div class="rf" data-hit="rf-card">
    <div class="rf-h"><b>${moversTitle(s.t)}</b><span class="live"><i></i>Live</span><span class="ring" data-hit="rf-ring" style="--p:${(left / 15).toFixed(3)}"><em>${left}</em></span></div>
    <div class="rf-sub"><span class="pill on" ${act("hint", "rfNifty", "rf-nifty")}>Nifty</span><span class="pill" ${act("hint", "rfSensex", "rf-sensex")}>Sensex</span><div class="rf-idx" data-hit="rf-idx"><small>Last 5 Min</small><b class="${d5 >= 0 ? "up" : "dn"}">${Math.abs(d5).toFixed(1)} (${Math.abs(p5).toFixed(2)}%)</b></div></div>
    <div class="rf-cols"><span>OPTION</span><span>5 min</span><span>LTP</span></div>
    ${rows.map((r, i) => `<div class="rf-row" ${act("rfOpen", `${r.strike}|${r.kind}`, "rf-" + i)}><div class="o"><b>${r.kind} ${M.inr(r.strike)}</b><small>${expTxt}</small></div><div class="m">${spark(r.path)}<small>${r.move.toFixed(2)}%</small></div><div class="l"><b>${Math.round(r.ltp)}</b><small class="${r.chg >= 0 ? "up" : "dn"}">${Math.abs(r.chg).toFixed(2)} (${Math.abs(r.chgPct).toFixed(2)}%)</small></div></div>`).join("")}
  </div>`;
}

function deposit(s) {
  return `<div class="dep">
    <div class="tm-head"><i ${act("depBack", "", "dep-back")}>${I.back}</i><h1>Deposit</h1></div>
    <div class="dep-amt"><label>Transfer Amount</label><div>₹ <b>${M.inr(s.deposit || 0)}</b></div></div>
    <div class="dep-row"><span>Payment Mode</span><div class="seg2"><b class="on">UPI</b><b>NET BANKING</b></div></div>
    <div class="dep-upi"><div class="add">+</div><span>Add UPI ID</span></div>
    <div class="dep-field">UPI ID <em>Verify</em></div>
    <div class="dep-bank"><span>Select Bank Account</span><p>Your linked bank account</p></div>
    <div class="dep-note"><b>Note:</b> Kindly select the same bank on UPI App.</div>
    <div class="dep-cta">Deposit</div>
    <div class="sim-stamp">Simulation. Payment screens are not live in this guide.</div>
  </div>`;
}

/* ---------- Trader Mode shell ---------- */
const TOOL = {
  scalper: { label: "Scalper", sub: "Chart plus a one-tap action rail", icon: I.line, type: "SCALPER" },
  builder: { label: "Strategy builder", sub: "Build and price a multi-leg strategy", icon: I.layers, type: "STRATEGY BUILDER" },
  finder: { label: "Strategy finder", sub: "Rank strategies for a market view", icon: I.search, type: "STRATEGY FINDER" },
  chain: { label: "Option chain", sub: "Full chain for an underlying", icon: I.table, type: "OPTION CHAIN" },
  basket: { label: "Basket order", sub: "Review and place the current basket", icon: I.basket, type: "BASKET ORDER" },
  grot: { label: "Grot", sub: "Scale into a position with a ladder", icon: I.bars, type: "GROT" },
};

export function tabTitle(s, t) {
  if (t.type === "scalper") return M.nameOf(t.inst);
  if (t.type === "builder") return t.mode === "editor" ? (t.name ? t.name : `Nifty - ${t.legs.length} legs`) : `${(t.legs || []).length} legs`;
  if (t.type === "finder") return "Finder";
  if (t.type === "chain") return "NIFTY chain";
  if (t.type === "basket") return `Basket (${t.legs.length})`;
  if (t.type === "grot") return `NIFTY ${M.EXPIRIES[t.exp].upper.slice(0, 6)}...`;
  return "";
}

function traderMode(s) {
  const tab = M.activeTab(s);
  let body = "";
  if (tab) body = ({ scalper, builder, finder, chain, basket, grot })[tab.type](s, tab);
  return `<div class="tm${s.dark ? " dark" : ""}">
    <div class="tm-head"><i ${act("exitTM", "", "tm-back")}>${I.back}</i><h1>Trader Mode</h1><i class="x" ${act("exitTM")}>${I.x}</i></div>
    <div class="tm-tabs" data-hit="tabs"><div class="tm-tabs-in">${s.tabs.map((t) => `<span class="${cls("tb", t.id === s.active && "on")}" ${act("switchTab", t.id, "tab-" + t.type)}>${tabTitle(s, t)}<i ${act("closeTab", t.id)}>${I.x}</i></span>`).join("")}</div>
      <i class="kb" ${act("openTabs", "", "kebab")}>${I.kebab}</i><i class="add" ${act("newTab", "", "plus")}>${I.plus}</i></div>
    <div class="tm-body">${body}</div>
  </div>`;
}

/* ---------- Scalper ---------- */
export const layout = { h: 844 }; // App screen height; main.js shortens it on small phones
let chartGeom = {};
export const chartGeometry = () => chartGeom;

function scalper(s, tab) {
  const n = M.scalperNumbers(s, tab);
  const inst = tab.inst;
  const pos = s.positions.find((p) => p.key === instKey(inst));
  const drawerH = tab.drawer ? 236 : 0;
  const bodyH = layout.h - 32 - 56 - 44 - 40 - drawerH - (tab.drawer ? 0 : 6);
  const dual = tab.split && inst.kind !== "SPOT" && inst.kind !== "EQ";
  const h1 = dual ? Math.round(bodyH * 0.52) : bodyH;
  const h2 = dual ? bodyH - h1 - 10 : 0;
  const lines = [];
  if (pos) {
    const pl = (n.ltp - pos.avg) * pos.qty * (pos.side === "B" ? 1 : -1);
    lines.push({ type: "pos", price: pos.avg, label: `${pos.side === "B" ? "+" : "-"}${pos.qty} · ${money(pl)}`, btns: [{ icon: "⇅", act: "hint", arg: "reverse", hit: "pos-rev" }, { icon: "✕", act: "exitPos", arg: pos.id, hit: "pos-x" }] });
    if (pos.tgt != null) {
      const g = (pos.tgt - pos.avg) * pos.qty * (pos.side === "B" ? 1 : -1);
      lines.push({ type: "target", price: pos.tgt, drag: true, label: `TARGET · BRACKET · ${pos.qty} · (${g >= 0 ? "+" : "-"}₹${M.inr(Math.abs(g))})`, btns: [{ icon: "✎", act: "openModify", arg: "tgt", hit: "tgt-edit" }, { icon: "✕", act: "cancelBracket", arg: "tgt", hit: "tgt-x" }] });
    }
    if (pos.sl != null) {
      const l = (pos.sl - pos.avg) * pos.qty * (pos.side === "B" ? 1 : -1);
      lines.push({ type: "sl", price: pos.sl, drag: true, label: `SL · BRACKET · ${pos.qty} · (${l >= 0 ? "+" : "-"}₹${M.inr(Math.abs(l))})`, btns: [{ icon: "✎", act: "openModify", arg: "sl", hit: "sl-edit" }, { icon: "✕", act: "cancelBracket", arg: "sl", hit: "sl-x" }] });
    }
  } else if (s.tgsl.auto && n.tradable) {
    const pct = s.tgsl.mode === "pct";
    const side = s.tgsl.preview;
    const tgP = side === "BUY" ? n.tgPx : M.tick(pct ? n.ltp * (1 - s.tgsl.tg / 100) : n.ltp - s.tgsl.tg);
    const slP = side === "BUY" ? n.slPx : M.tick(pct ? n.ltp * (1 + s.tgsl.sl / 100) : n.ltp + s.tgsl.sl);
    lines.push({ type: "tgPreview", price: tgP, label: `Target ₹${tgP.toFixed(2)} (${pctSign((tgP / n.ltp - 1) * 100)})` });
    lines.push({ type: "slPreview", price: slP, label: `Stop Loss ₹${slP.toFixed(2)} (${pctSign((slP / n.ltp - 1) * 100)})` });
  }
  if (tab.otype === "Lmt" && tab.lmt) lines.push({ type: "limit", price: tab.lmt, label: "LIMIT", btns: [{ icon: "✕", act: "otype", arg: "Mkt" }] });
  const bars = M.instBars(inst, s.t, 48);
  const prev = M.prevCloseOf(inst);
  const c1 = chartSVG({ bars, w: 390, h: h1, lines, ltp: n.ltp, up: n.ltp >= prev, startMin: Math.floor(s.t) - bars.length + 1, drag: s.dragging });
  chartGeom = { top: c1, h1 };
  const chg = n.ltp - prev;
  const head = (name, l, c) => `<div class="ch-head"><div class="ch-name">${name}<span class="live"></span></div><div class="ch-ohlc ${c >= 0 ? "up" : "dn"}">${l.toFixed(2)} ${c >= 0 ? "+" : ""}${c.toFixed(2)} (${pctSign((c / (l - c)) * 100)})</div></div>`;
  const kinds = inst.kind === "EQ" ? ["CE", "PE", "FUT", "SPOT"] : ["CE", "PE", "FUT", "SPOT"];
  const chip = `<div class="ctr-chip" data-hit="kind-chip">${kinds.map((k) => `<span class="${cls(inst.kind === k || (inst.kind === "EQ" && k === "SPOT") ? "on" : "", inst.kind === "EQ" && k !== "SPOT" && "dis")}" ${inst.kind === "EQ" ? "" : act("setKind", k, "kind-" + k)}>${k === "SPOT" ? "Spot" : k}${(k === "CE" || k === "PE") && inst.kind !== "EQ" ? `<small>${inst.strike}</small>` : ""}</span>`).join("")}</div>`;
  let charts = `<div class="ch" style="height:${h1}px" data-hit="chart-top">${head(M.nameOf(inst, true), n.ltp, chg)}<div class="ch-svg" data-chart="top">${c1.svg}</div>
    <i class="tvlogo">${I.tv}</i>${chip}<i class="ch-hex" ${act("hint", "scale")}>${I.hex}</i><i class="side-tab" ${act("hint", "draw")}>›</i></div>`;
  if (dual) {
    const sp = { kind: "SPOT" };
    const sb = M.instBars(sp, s.t, 48), sl = M.ltpOf(sp, s.t);
    const c2 = chartSVG({ bars: sb, w: 390, h: h2, ltp: sl, up: sl >= 25692.4, startMin: Math.floor(s.t) - sb.length + 1 });
    charts += `<div class="ch-split"><i></i></div><div class="ch" style="height:${h2}px" data-hit="chart-spot">${head("NIFTY 50 · 1 · NSE", sl, sl - 25692.4)}<div class="ch-svg">${c2.svg}</div><i class="tvlogo">${I.tv}</i><i class="ch-hex" ${act("hint", "scale")}>${I.hex}</i><i class="side-tab" ${act("hint", "draw")}>›</i></div>`;
  }
  const toolbar = `<div class="tbar"><b ${act("hint", "interval", "tb-interval")}>1m</b><i ${act("hint", "type")}>${I.candle}</i><i ${act("hint", "ind")}>${I.fx}</i><i ${act("hint", "tmpl")}>${I.grid}</i><b ${act("toggleDark", "", "tb-dark")}>${s.dark ? "☀ Light" : "☾ Dark"}</b><i ${act("hint", "undo")}>${I.undo}</i><i class="dim">${I.redo}</i><i ${act("hint", "settings")}>${I.gear}</i><i ${act("hint", "full")}>${I.full}</i></div>`;
  const posCount = s.positions.length;
  const contractPL = pos ? (n.ltp - pos.avg) * pos.qty * (pos.side === "B" ? 1 : -1) : 0;
  const kindLabel = inst.kind === "CE" || inst.kind === "PE" ? `${inst.strike} ${inst.kind}` : inst.kind === "FUT" ? "FUT" : "Spot";
  const exp = M.EXPIRIES[inst.exp];
  const isEq = inst.kind === "EQ";
  const drawer = tab.drawer ? `<div class="drawer" data-hit="drawer">
      <i class="dr-toggle" ${act("toggleDrawer", "", "drawer-toggle")}>${I.chevD}</i>
      <div class="dr-r1"><div class="cpl"><span>Contract P&amp;L</span><b class="${contractPL > 0 ? "up" : contractPL < 0 ? "dn" : ""}">${contractPL >= 0 ? "+" : "-"}₹${M.inr(Math.abs(contractPL))}</b></div>
        <i class="btn ic" ${act("refresh", "", "refresh")}>${I.refresh}</i><i class="${cls("btn ic", tab.split && "on")}" ${act("toggleSplit", "", "split")}>${I.split}</i>
        <span class="${cls("btn oc", s.oneClick && "on")}" ${act("oneClick", "", "oneclick")}>1-Click ${s.oneClick ? "On" : "Off"}</span>
        <span class="btn pos" ${act("openPositions", "", "positions")}>${I.layers} Positions${posCount ? ` (${posCount})` : ""}</span></div>
      <div class="dr-r2"><span class="${cls("btn sq", (inst.kind === "SPOT" || isEq) && "dim")}" ${act("strikeStep", -1, "strike-prev")}>${I.chevL}</span>
        <span class="${cls("btn ctr", (inst.kind === "SPOT" || isEq) && "dim")}" data-hit="contract"><b>${isEq ? "Spot" : kindLabel}</b>${inst.kind === "CE" || inst.kind === "PE" ? `<small>${exp.label}</small>` : ""}</span>
        <span class="${cls("btn sq", (inst.kind === "SPOT" || isEq) && "dim")}" ${act("strikeStep", 1, "strike-next")}>${I.chevR}</span>
        <span class="${cls("btn exp", (inst.kind === "SPOT" || isEq) && "dim")}" ${act("openExpiry", "", "expiry")}>${isEq ? "Expiry" : exp.label}</span>
        <span class="seg"><b class="${tab.product === "Delivery" ? "on" : ""}" ${act("product", "Delivery", "delivery")}>Delivery</b><b class="${tab.product === "Intraday" ? "on" : ""}" ${act("product", "Intraday", "intraday")}>Intraday</b></span></div>
      <div class="dr-r3"><span class="${cls("seg mk", !n.tradable && "dim")}"><b class="${tab.otype === "Mkt" ? "on" : ""}" ${act("otype", "Mkt", "mkt")}>Mkt</b><b class="${tab.otype === "Lmt" ? "on" : ""}" ${act("otype", "Lmt", "lmt")}>Lmt</b></span>
        <span class="${cls("stp lp", tab.otype !== "Lmt" && "dim")}"><b ${act("lmtStep", -1)}>−</b><em>${tab.otype === "Lmt" ? tab.lmt.toFixed(2) : "—"}</em><b ${act("lmtStep", 1, "lmt-plus")}>+</b></span>
        <span class="btn tgsl" ${act("openTgsl", "", "tgsl-chip")}>${s.tgsl.auto ? `<em class="g">TG ${fmtTg(s.tgsl, "tg")}</em><em class="o">SL ${fmtTg(s.tgsl, "sl")}</em>` : `<em class="off">TG / SL Off</em>`}</span>
        <span class="avail"><small>Avail</small><b>₹${M.inr(s.funds)}</b></span></div>
      <div class="dr-r4"><span class="${cls("buy", !n.tradable && "dis")}" ${n.tradable ? act("buy", "", "buy") : `data-hit="buy"`}>Buy${n.tradable ? `<small>₹${M.short(n.buyAmt)}</small>` : ""}</span>
        <span class="stp q"><b ${act("qtyStep", -1, "qty-minus")}>−</b><em>${tab.qty}${!isEq && inst.kind !== "SPOT" ? `<small>(${tab.qty / M.LOT} lot${tab.qty / M.LOT > 1 ? "s" : ""})</small>` : ""}</em><b ${act("qtyStep", 1, "qty-plus")}>+</b></span>
        <span class="${cls("sell", !n.tradable && "dis")}" ${n.tradable ? act("sell", "", "sell") : `data-hit="sell"`}>Sell${n.tradable ? `<small>₹${M.short(n.sellAmt)}</small>` : ""}</span></div>
    </div>` : `<span class="trade-pill" ${act("toggleDrawer", "", "trade-pill")}>${I.chevU} Trade</span>`;
  return `${toolbar}<div class="charts">${charts}</div>${drawer}`;
}
const fmtTg = (t, k) => (t.mode === "pct" ? `${+t[k].toFixed(2)}%` : `${+t[k].toFixed(2)} pts`);
export const instKey = (inst) => `${inst.kind}|${inst.strike || ""}|${inst.exp ?? ""}|${inst.sym || ""}`;

/* ---------- Strategy builder ---------- */
function builder(s, t) {
  if (t.mode !== "editor") {
    const list = M.READY[t.view] || [];
    return `<div class="sb"><h3 class="sb-h">Ready-Made Strategies</h3>
      <div class="ul-tabs">${["Up", "Down", "Neutral", "Other", "Saved"].map((v) => `<span class="${v === t.view ? "on" : ""}" ${act("sbView", v, "sb-" + v)}>${v}</span>`).join("")}</div>
      <div class="sb-sel"><span>NIFTY 50 ${I.chevD}</span><span>${M.EXPIRIES[1].iso} ${I.chevD}</span></div>
      ${t.view === "Saved" ? `<div class="empty">No saved strategies yet.</div>` : `<div class="sb-grid">${list.map((nm) => `<span class="sb-tile" ${act("sbPick", nm, "tile-" + nm.replace(/\W/g, ""))}>${miniPayoff(nm)}<b>${nm}</b></span>`).join("")}</div>`}
    </div>`;
  }
  const st = M.stratStats(t.legs, s.t, t.lots);
  const tabs = ["Editor", "Summary", "Payoff", "P&L", "Greeks"];
  const S = st.S;
  const head = `<div class="sb-spot">NIFTY 50 <b class="up">${M.inr(S)}</b> <span>${(S - 25692.4).toFixed(2)} ${((S / 25692.4 - 1) * 100).toFixed(2)}%</span></div>
    <div class="ul-tabs sb-tabs">${tabs.map((v) => `<span class="${v === t.view2 ? "on" : ""}" ${act("sbTab", v, "sbt-" + v.replace(/\W/g, ""))}>${v}</span>`).join("")}</div>`;
  const stats = `<div class="sb-mm"><div class="mp"><span>Max Profit</span><b>${st.maxProfit === Infinity ? "Unlimited" : money(st.maxProfit)}</b></div><div class="ml"><span>Max Loss</span><b>${st.maxLoss === -Infinity ? "Unlimited" : money(st.maxLoss)}</b></div></div>
    <div class="sb-kv"><div><span>Risk/Reward</span><b>${st.maxProfit === Infinity || st.maxLoss === -Infinity ? "NA" : (Math.abs(st.maxLoss) / st.maxProfit).toFixed(2)}</b></div><div><span>Breakeven</span><b>${st.breakeven.map((b) => b.toFixed(2)).join(" / ") || "NA"}</b></div>
    <div><span>Funds Needed</span><b>₹ ${M.inr(st.funds)}</b></div><div><span>Probablity of Profit</span><b>${st.pop}%</b></div></div>`;
  const tgt = t.target ?? S;
  const sliders = `<div class="sb-sl"><div class="row"><span>NIFTY Target</span><div class="stp"><b ${act("sbTarget", -25)}>−</b><em>${tgt.toFixed(1)}</em><b ${act("sbTarget", 25, "sb-target-plus")}>+</b></div></div>
      <input type="range" min="${Math.round(S - 600)}" max="${Math.round(S + 600)}" step="5" value="${tgt}" data-input="sbTargetSet" data-hit="sb-target-slider" aria-label="NIFTY target"></div>`;
  let body = "";
  if (t.view2 === "Editor") {
    body = `<div class="sb-ed"><div class="sb-tools"><span>Select Strategy ${I.chevD}</span><span>Add +</span><span class="r">Refresh ↻</span></div>
      ${st.priced.map((l) => `<div class="leg"><b class="${l.side === "B" ? "b" : "s"}">${l.side}</b><span>${l.lots} x NIFTY ${M.EXPIRIES[l.exp].upper} ${l.strike} ${l.kind}</span><em>${l.ltp.toFixed(2)}</em><i>${I.trash}</i></div>`).join("")}
      <div class="sb-lots"><span>Lots <b class="stp sm"><i ${act("sbLots", -1)}>−</i>${t.lots}<i ${act("sbLots", 1, "sb-lots-plus")}>+</i></b></span><span class="clr">Clear All</span><span class="np">Net Premium : <b>${st.net.toFixed(2)}</b></span></div>
      <div class="sb-save"><span class="p">Save</span><span class="o">Save As</span></div>${stats}</div>`;
  } else if (t.view2 === "Summary") {
    body = `${stats}${sliders}`;
  } else if (t.view2 === "Payoff") {
    const now = st.pts.filter((_, i) => i % 3 === 0).map(([X]) => [X, M.pnlAt(t.legs, X, s.t, t.lots, s.t)]);
    const pnlT = M.pnlAt(t.legs, tgt, s.t, t.lots, s.t);
    const pnlE = st.pay(tgt);
    body = `<div class="po-h"><div><span>NIFTY ${Math.round(tgt).toLocaleString("en-IN")}</span><small>${(((tgt / S) - 1) * 100).toFixed(1)}% from spot</small></div>
      <div class="two"><div><small>Today</small><b class="${pnlT >= 0 ? "up" : "dn"}">${pnlT >= 0 ? "+" : ""}${M.inr(pnlT, 0)}</b></div><div><small>Expiry</small><b class="${pnlE >= 0 ? "up" : "dn"}">${pnlE >= 0 ? "+" : ""}${M.inr(pnlE, 0)}</b></div></div></div>
      <div class="po-c" data-hit="payoff">${payoffSVG({ pts: st.pts.filter((_, i) => i % 2 === 0), S: tgt, w: 360, h: 230, nowCurve: now, be: st.breakeven })}</div>${sliders}`;
  } else if (t.view2 === "P&L") {
    const tot = M.pnlAt(t.legs, tgt, s.t, t.lots, s.t);
    body = `<div class="pl"><h4>Totals</h4><div class="kv3"><div><span>Total P&amp;L</span><b>${tot.toFixed(2)}</b></div><div><span>Entry Price</span><b>${st.net.toFixed(2)}</b></div></div>
      ${st.priced.map((l) => { const p = M.pnlAt([l], tgt, s.t, t.lots, s.t); const then = M.optQuote(l.strike, l.kind, l.exp, s.t, tgt).price; return `<div class="pl-leg"><div class="leg-n"><b class="${l.side === "B" ? "b" : "s"}">${l.side}</b> ${l.lots} x NIFTY ${M.EXPIRIES[l.exp].upper} ${l.strike} ${l.kind}</div><div class="kv3"><div><span>Total P&amp;L</span><b>${p.toFixed(2)}</b></div><div><span>Target Price</span><b>${then.toFixed(2)}</b></div><div><span>Entry Price</span><b>${l.ltp.toFixed(2)}</b></div></div></div>`; }).join("")}</div>${sliders}`;
  } else {
    body = `<div class="pl">${st.priced.map((l) => `<div class="pl-leg"><div class="leg-n"><b class="${l.side === "B" ? "b" : "s"}">${l.side}</b> ${l.lots} x NIFTY ${M.EXPIRIES[l.exp].upper} ${l.strike} ${l.kind}</div><div class="kv4"><div><span>Delta</span><b>${l.delta.toFixed(2)}</b></div><div><span>Theta</span><b>${(l.theta).toFixed(2)}</b></div><div><span>Gamma</span><b>${l.gamma.toFixed(4)}</b></div><div><span>Vega</span><b>${l.vega.toFixed(2)}</b></div></div></div>`).join("")}</div>`;
  }
  return `<div class="sb ed">${head}<div class="sb-scroll">${body}</div><div class="sb-cta"><span ${act("sbProceed", "", "proceed")}>Proceed</span></div></div>`;
}

/* ---------- Strategy finder ---------- */
const FINDER = { Up: ["Bull Call Spread", "Call Ratio Back Spread", "Bull Put Spread", "Buy Call", "Long Synthetic Future"], Down: ["Bear Put Spread", "Put Ratio Back Spread", "Bear Call Spread", "Buy Put", "Short Synthetic Future"], Neutral: ["Iron Condor", "Short Strangle", "Short Straddle", "Iron Butterfly", "Batman"], Other: ["Long Straddle", "Long Strangle", "Strip", "Strap"] };
export function finderResults(s, view, sort) {
  const S = M.spotAt(s.t);
  const rows = (FINDER[view] || []).map((nm) => {
    const legs = M.legsFor(nm, S);
    const st = M.stratStats(legs, s.t, 1);
    const be = st.breakeven;
    let think;
    if (view === "Up") think = `NIFTY will be above ${(be[0] || S).toFixed(2)}`;
    else if (view === "Down") think = `NIFTY will be below ${(be[be.length - 1] || S).toFixed(2)}`;
    else think = be.length > 1 ? `NIFTY will range between ${be[0].toFixed(1)} and ${be[be.length - 1].toFixed(1)}` : `NIFTY will move sharply`;
    return { nm, legs, st, think };
  });
  const key = { mp: (r) => (r.st.maxProfit === Infinity ? 1e12 : r.st.maxProfit), ml: (r) => -(r.st.maxLoss === -Infinity ? -1e12 : r.st.maxLoss), funds: (r) => r.st.funds, rr: (r) => (r.st.maxLoss === -Infinity ? 0 : (r.st.maxProfit === Infinity ? 1e9 : r.st.maxProfit) / Math.abs(r.st.maxLoss)), pop: (r) => r.st.pop }[sort.key] || ((r) => r.st.pop);
  rows.sort((a, b) => (sort.dir === "desc" ? key(b) - key(a) : key(a) - key(b)));
  return rows;
}
function finder(s, t) {
  const rows = finderResults(s, t.view, t.sort);
  const S = M.spotAt(s.t);
  return `<div class="fd"><div class="fd-v" data-hit="finder-views">${["Up", "Down", "Neutral", "Other"].map((v) => `<span class="${v === t.view ? "on" : ""}" ${act("fView", v, "fv-" + v)}>${v}</span>`).join("")}</div>
    <div class="fd-sel"><div><small>Instrument</small><b>NIFTY ${I.chevD}</b></div><div><small>Expiry</small><b>${M.EXPIRIES[1].iso} ${I.chevD}</b></div><div><small>Strike</small><b>${M.atm(S)} ${I.chevD}</b></div></div>
    <div class="fd-c"><span>${rows.length} strategies found</span><b ${act("fSortOpen", "", "fd-sort")}>${I.sort} Sort</b></div>
    <div class="fd-list">${rows.map((r, i) => `<div class="fd-card" data-hit="fd-card-${i}"><div class="h"><span>${r.nm}</span><b>${r.st.pop}%<small> Profit Probability</small></b></div>
      <div class="m"><small>Choose this if you think</small><em>${r.think}</em>
      <div class="mm"><div class="mp"><span>Max Profit</span><b>${r.st.maxProfit === Infinity ? "Unlimited" : "₹ " + M.inr(r.st.maxProfit)}</b></div><div class="ml"><span>Max Loss</span><b>${r.st.maxLoss === -Infinity ? "Unlimited" : "₹ " + M.inr(r.st.maxLoss)}</b></div></div></div>
      <div class="f"><span>Funds Needed : <b>₹ ${M.inr(r.st.funds)}</b></span><i ${act("fOpen", i, "fd-open-" + i)}>${I.chevR}</i></div></div>`).join("")}</div></div>`;
}

/* ---------- Option chain ---------- */
function chain(s, t) {
  const S = M.spotAt(s.t), a = M.atm(S);
  const strikes = []; for (let k = a - 250; k <= a + 250; k += 50) strikes.push(k);
  const legMark = (k, kind) => { const l = t.legs.find((x) => x.strike === k && x.kind === kind); return l ? `<b class="mk ${l.side === "B" ? "b" : "s"}">${l.side}</b>` : ""; };
  const prevS = 25692.4;
  const rows = strikes.map((k) => {
    const ce = M.optQuote(k, "CE", t.exp, s.t, S), pe = M.optQuote(k, "PE", t.exp, s.t, S);
    const ceP = M.optQuote(k, "CE", t.exp, -1065, prevS).price, peP = M.optQuote(k, "PE", t.exp, -1065, prevS).price;
    const oi = (k2, kind) => { const v = 1.9e7 * Math.exp(-Math.abs(k2 - a) / (kind === "CE" ? 260 : 300)) * (0.6 + ((k2 / 50) % 7) / 9); return v >= 1e7 ? (v / 1e7).toFixed(2) + "Cr" : (v / 1e5).toFixed(2) + "L"; };
    const itmC = k < S, itmP = k > S;
    const spotRow = k <= S && k + 50 > S;
    const sel = t.legs.find((x) => x.strike === k);
    return `<div class="${cls("cr", sel && "sel")}" data-hit="row-${k}">
      <span class="${cls("c oi", itmC && "itm")}">${oi(k, "CE")}</span>
      <span class="${cls("c lt", itmC && "itm")}" ${act("chainTap", `${k}|CE`, `ce-${k}`)}>₹${ce.ltp.toFixed(2)}<small class="${ce.ltp >= ceP ? "up" : "dn"}">${pctSign((ce.ltp / ceP - 1) * 100)}</small></span>
      <span class="k">${legMark(k, "CE")}<b>${k}</b><small>${ce.iv.toFixed(1)}</small>${legMark(k, "PE")}</span>
      <span class="${cls("p lt", itmP && "itm")}" ${act("chainTap", `${k}|PE`, `pe-${k}`)}>₹${pe.ltp.toFixed(2)}<small class="${pe.ltp >= peP ? "up" : "dn"}">${pctSign((pe.ltp / peP - 1) * 100)}</small></span>
      <span class="${cls("p oi", itmP && "itm")}">${oi(k, "PE")}</span>
      ${spotRow ? `<em class="spot">₹${M.inr(S)} ${(S - prevS) >= 0 ? "+" : ""}${(S - prevS).toFixed(2)}</em>` : ""}</div>`;
  }).join("");
  return `<div class="oc"><div class="oc-top"><span class="pill">NIFTY ${I.chevR}</span><span class="pill">${M.EXPIRIES[t.exp].iso} ${I.chevR}</span><i ${act("chainSettings", "", "oc-gear")}>${I.gear}</i><span class="tg">Strategy<i class="${cls("sw", t.strategy && "on")}" ${act("chainStrategy", "", "oc-strategy")}></i></span></div>
    <div class="oc-hd"><span>CALLS</span><span>PUTS</span></div><div class="oc-cols"><span>OI</span><span>LTP</span><span>Strike · IV</span><span>LTP</span><span>OI</span></div>
    <div class="oc-rows">${rows}</div>
    ${t.strategy ? (t.legs.length ? `<div class="oc-foot"><span class="o" ${act("chainClear", "", "oc-clear")}>Clear</span><span class="p" ${act("chainOpenBasket", "", "oc-basket")}>Open Basket (${t.legs.length})</span></div>` : `<div class="oc-hint">Tap a strike to add it to the basket</div>`) : ""}</div>`;
}

/* ---------- Basket ---------- */
export function basketRequired(s, t) {
  const st = M.stratStats(t.legs.map((l) => ({ ...l, lots: l.lots })), s.t, 1);
  return st.funds;
}
function basket(s, t) {
  const req = basketRequired(s, t);
  const short = req > s.funds;
  return `<div class="bk"><h3>Place Order</h3><div class="bk-sel"><span>${t.product} ${I.chevD}</span><span>Market ${I.chevD}</span></div>
    ${t.legs.map((l, i) => { const q = M.optQuote(l.strike, l.kind, l.exp, s.t); return `<div class="bk-leg" data-hit="bk-leg-${i}"><div class="h"><b class="${l.side === "B" ? "b" : "s"}">${l.side === "B" ? "Buy" : "Sell"}</b><span>NIFTY ${M.EXPIRIES[l.exp].upper} ${l.strike} ${l.kind}</span><em>LTP - ${q.ltp.toFixed(2)}</em></div>
      <div class="r"><span class="rd on">Market</span><span class="rd">Limit</span><span class="pr">Price <i>${(q.ltp * 0.97).toFixed(2)}</i></span><span class="qq">QTY <b class="stp sm"><i ${act("bkQty", `${i}|-1`, `bk-minus-${i}`)}>−</i>${l.lots * M.LOT}<i ${act("bkQty", `${i}|1`, `bk-plus-${i}`)}>+</i></b></span></div></div>`; }).join("")}
    <div class="bk-add">+ Add legs</div>
    <div class="bk-foot">${short ? `<div class="warn" data-hit="bk-warn">⚠ Insufficient funds to place order.</div>` : ""}
      <div class="row"><span>Available <b class="up">₹ ${M.inr(s.funds)}</b></span><span>Required <b>₹ ${M.inr(req)}</b></span><span class="${cls("pa", short && "dim")}" ${act("placeAll", "", "place-all")}>Place All</span></div></div></div>`;
}

/* ---------- Grot ---------- */
function grot(s, g) {
  const inst = { kind: g.kind, strike: g.strike, exp: g.exp };
  const ltp = g.running ? g.price : M.ltpOf(inst, s.t);
  const rungs = M.grotRungs(g, 6);
  const head = `<div class="gr-h"><i>${I.back}</i><span class="bolt">${I.bolt}</span><div><b>NIFTY ${M.EXPIRIES[g.exp].upper} ${g.strike} ${g.kind === "CE" ? "CE" : "PE"}</b><small><em class="${ltp >= g.ref ? "up" : "dn"}">${ltp.toFixed(2)}</em></small><small class="lbl">SCALING STRATEGY · GROT ALGO</small></div><i class="bc" ${act("openPositions", "", "grot-bc")}>${I.briefcase}</i></div>`;
  const pos = g.fills.filter((f) => f.status === "open").length * g.qty;
  const booked = g.fills.filter((f) => f.status === "booked").reduce((a, f) => a + (f.exitPx - f.entry) * g.qty * (g.side === "Buy" ? 1 : -1), 0);
  const mtm = g.fills.filter((f) => f.status === "open").reduce((a, f) => a + (ltp - f.entry) * g.qty * (g.side === "Buy" ? 1 : -1), 0);
  const stats = `<div class="gr-st"><span>Grot Pos <b>${pos}</b></span><span>Grot P&amp;L <b class="${booked + mtm > 0 ? "up" : booked + mtm < 0 ? "dn" : ""}">₹${M.inr(booked + mtm)}</b></span><i ${act("openPositions")}>${I.briefcase}</i><i ${act("hint", "grotInfo", "grot-info")}>${I.info}</i></div>`;
  // ladder
  const lo = Math.min(...rungs.map((r) => r.entry)) - g.step, hi = Math.max(...rungs.map((r) => r.exit)) + g.step;
  const levels = []; for (let p = Math.ceil(hi); p >= Math.floor(lo); p -= 1) levels.push(p);
  const ladder = `<div class="gr-lad" data-hit="ladder"><div class="lh"><span class="g">BUY</span><span>BIDS</span><span>PRICE</span><span>OFFERS</span><span class="r">SELL</span></div>
    ${levels.map((p) => {
      const isLtp = Math.round(ltp) === p;
      const fillB = g.fills.find((f) => Math.round(f.entry) === p);
      const fillS = g.fills.find((f) => f.status === "booked" && Math.round(f.exitPx) === p);
      const pendB = !g.fills.find((f) => Math.round(f.entry) === p) && g.running && rungs.some((r) => Math.round(r.entry) === p);
      const pendS = g.fills.some((f) => f.status === "open" && Math.round(f.exit) === p);
      const bids = p < ltp ? Math.round(300 + ((p * 37) % 900)) * 5 : "";
      const offers = p > ltp ? Math.round(200 + ((p * 53) % 700)) * 5 : "";
      return `<div class="${cls("lr", isLtp && "ltp")}" data-price="${p}"><span class="g">${fillB ? `<i class="fill ${fillB.status}">${fillB.status === "booked" ? "✓" : "●"} ${g.qty}</i>` : pendB ? `<i class="pend">${g.qty}</i>` : ""}</span><span class="bid">${bids}</span><span class="px">${p.toFixed(2)}</span><span class="off">${offers}</span><span class="r">${fillS ? `<i class="fill sold">✓ ${g.qty}</i>` : pendS ? `<i class="pend s">${g.qty}</i>` : ""}</span></div>`;
    }).join("")}</div>`;
  const cfg = g.config ? `<div class="gr-cfg" data-hit="grot-config"><div class="gr-cfg-h" ${act("grotConfig", "", "grot-collapse")}>☰ CONFIGURATION <i>${I.chevD}</i></div>
      <div class="seg2 big"><b class="${g.side === "Buy" ? "on b" : ""}" ${act("grotSide", "Buy", "grot-buy")}>Buy</b><b class="${g.side === "Sell" ? "on s" : ""}" ${act("grotSide", "Sell", "grot-sell")}>Sell</b></div>${stats}
      <div class="gr-inst"><small>INSTRUMENT</small><label>Underlying</label><div class="fld">NIFTY (OPTIONS)<em>CHANGE ›</em></div>
        <label>Expiry</label><div class="chips">${M.EXPIRIES.slice(0, 5).map((e, i) => `<span class="${i === g.exp ? "on" : ""}">${e.label}</span>`).join("")}</div>
        <div class="two"><div><label>Strike</label><div class="fld">${g.strike}<em>CHANGE ›</em></div></div><div><label>Type</label><div class="seg2"><b class="${g.kind === "CE" ? "on b" : ""}">CALL</b><b class="${g.kind === "PE" ? "on b" : ""}">PUT</b></div></div></div></div>
      <label>Product</label><div class="fld">${g.product} ${I.chevD}</div>
      <div class="two"><div><label>Per Trade Qty <small>${g.qty / M.LOT} Lots</small></label><div class="fld stp" data-hit="grot-qty"><b ${act("grotField", "qty|-1")}>−</b>${g.qty}<b ${act("grotField", "qty|1")}>+</b></div></div>
        <div><label>Start Price</label><div class="fld stp" data-hit="grot-start"><b ${act("grotField", "start|-1")}>−</b>${g.start.toFixed(2)}<b ${act("grotField", "start|1")}>+</b></div></div></div>
      <div class="two"><div><label>Step</label><div class="fld stp" data-hit="grot-step"><b ${act("grotField", "step|-1", "grot-step-minus")}>−</b>${g.step.toFixed(2)}<b ${act("grotField", "step|1", "grot-step-plus")}>+</b></div></div>
        <div><label>Square Off</label><div class="fld stp" data-hit="grot-sq"><b ${act("grotField", "sq|-1")}>−</b>${g.sq.toFixed(2)}<b ${act("grotField", "sq|1", "grot-sq-plus")}>+</b></div></div></div>
      <div class="minstep">Min step <b>₹1.00</b></div></div>`
    : `<div class="gr-mini"><div class="gr-cfg-h" ${act("grotConfig", "", "grot-expand")}>☰ TAP TO CONFIGURE STRATEGY <i>${I.chevU}</i></div><div class="seg2 big"><b class="${g.side === "Buy" ? "on b" : ""}">Buy</b><b class="${g.side === "Sell" ? "on s" : ""}">Sell</b></div>${stats}</div>`;
  return `<div class="gr">${head}${ladder}${cfg}<div class="gr-cta"><span class="${cls(g.side === "Buy" ? "b" : "s", g.running && "run")}" ${act("grotStart", "", "grot-start-btn")}>${g.running ? "Stop Scaling" : `Start ${g.side} Scaling`}</span></div></div>`;
}

/* ============================================================ sheets */

export function renderSheet(s) {
  const sh = s.sheet; if (!sh) return "";
  const tab = M.activeTab(s);
  switch (sh.type) {
    case "newTab": return `<div class="sh-t">New tab</div><div class="sh-k">PICK A TOOL</div>${Object.entries(TOOL).map(([k, v]) => `<div class="tool" ${act("pickTool", k, "tool-" + k)}><i>${v.icon}</i><div><b>${v.label}</b><span>${v.sub}</span></div>${k === "scalper" || k === "chain" || k === "grot" ? `<em>${I.chevR}</em>` : ""}</div>`).join("")}`;
    case "openTabs": return `<div class="sh-t">Open tabs</div><div class="sh-k">${s.tabs.length} OPEN</div>${s.tabs.map((t) => `<div class="${cls("tool ot", t.id === s.active && "on")}" ${act("switchTab", t.id, "ot-" + t.type)}><i>${TOOL[t.type].icon}</i><div><b>${tabTitle(s, t)}</b><span>${TOOL[t.type].type}</span></div><em ${act("closeTab", t.id)}>${I.x}</em></div>`).join("")}`;
    case "addChart": return `<div class="sh-t">Add chart</div><div class="sh-k">QUICK INDEX OR SEARCH ANY INSTRUMENT</div><div class="qi">${["NIFTY", "SENSEX", "BANKNIFTY", "FINNIFTY"].map((x) => `<span ${act(x === "NIFTY" ? "addChart" : "hint", x === "NIFTY" ? "NIFTY" : "otherIndex", "qi-" + x)}>${x}</span>`).join("")}</div><div class="srch" ${act("addEquity", "", "search-inst")}>${I.search} Search instruments</div>`;
    case "expiry": return `<div class="sh-t">Select expiry</div><div class="sh-k">NIFTY · WEEKLY &amp; MONTHLY</div><div class="chips row">${M.EXPIRIES.map((e, i) => `<span class="${i === tab.inst.exp ? "on" : ""}" ${act("setExpiry", i, "exp-" + i)}>${e.label}</span>`).join("")}</div>`;
    case "tgsl": {
      const d = s.draft, pct = d.mode === "pct";
      const tgMax = pct ? 50 : 500, slMax = pct ? 30 : 500, mn = pct ? 0.5 : 0.05;
      return `<div class="sh-t">Default TG / SL</div><div class="sh-s">${pct ? "Set target and stop-loss as a percentage of your entry price." : "Set target and stop-loss in points, stepped by the 0.05 tick."} Applies to this tab and to every new one.</div>
        <div class="card row" data-hit="tg-auto"><span>Auto TG / SL</span><i class="${cls("sw", d.auto && "on")}" ${act("tgAuto", "", "tg-auto-sw")}></i></div>
        <div class="seg2 tab"><b class="${pct ? "on" : ""}" ${act("tgMode", "pct", "tg-pct")}>PERCENT</b><b class="${!pct ? "on" : ""}" ${act("tgMode", "pts", "tg-pts")}>POINTS</b></div>
        ${["tg", "sl"].map((k) => `<div class="card" data-hit="tg-${k}"><div class="row"><span>${k === "tg" ? "Target" : "Stop Loss"}</span><span class="stp"><b ${act("tgStep", k + "|-1", `tg-${k}-minus`)}>−</b><em>${d[k].toFixed(2)}<small>${pct ? "%" : "pts"}</small></em><b ${act("tgStep", k + "|1", `tg-${k}-plus`)}>+</b></span></div>
          <input type="range" min="${mn}" max="${k === "tg" ? tgMax : slMax}" step="${pct ? 0.5 : 0.05}" value="${d[k]}" data-input="tgSet" data-arg="${k}" data-hit="tg-${k}-slider" aria-label="${k === "tg" ? "Target" : "Stop loss"}"><div class="mm"><span>${mn}</span><span>${k === "tg" ? tgMax : slMax}</span></div></div>`).join("")}
        <div class="card" data-hit="tg-preview"><div class="row"><span>Preview levels for</span><span class="seg2 sm"><b class="${d.preview === "BUY" ? "on g" : ""}" ${act("tgPreview", "BUY", "tg-prev-buy")}>BUY</b><b class="${d.preview === "SELL" ? "on r" : ""}" ${act("tgPreview", "SELL", "tg-prev-sell")}>SELL</b></span></div><p class="tip">Tip: press and hold Buy or Sell on the trade panel to preview that side's levels on the chart.</p></div>
        <div class="cta" ${act("tgSave", "", "tg-save")}>Save TG / SL default</div>`;
    }
    case "confirm": {
      const n = M.scalperNumbers(s, tab);
      return `<div class="sh-t">Confirm ${sh.side === "B" ? "Buy" : "Sell"}?</div><div class="sh-s">${M.nameOf(tab.inst, true).split(" · ")[0]} · ${tab.otype === "Mkt" ? "Market" : "Limit " + tab.lmt.toFixed(2)} · Qty ${tab.qty}${s.tgsl.auto ? ` · Bracket TG ${fmtTg(s.tgsl, "tg")} SL ${fmtTg(s.tgsl, "sl")}` : ""}</div>
        <div class="two-btn"><span class="o" ${act("closeSheet", "", "confirm-cancel")}>Cancel</span><span class="${sh.side === "B" ? "g" : "r"}" ${act("confirmOrder", "", "confirm-ok")}>${sh.side === "B" ? "Buy" : "Sell"}</span></div>`;
    }
    case "margin": return `<div class="mg-ic">!</div><div class="sh-t big">Not Enough Margin</div><div class="sh-s dark">Your available margin is enough to buy ${M.inr(sh.can, 0)} shares.</div><div class="sh-s">Continue with ${M.inr(sh.can, 0)} shares or add money to your account.</div>
        <div class="cta" ${act("marginBuy", "", "margin-buy")}>Buy ${M.inr(sh.can, 0)} Shares</div><div class="cta o" ${act("addFunds", "", "add-funds")}>Add Funds</div>`;
    case "positions": {
      const tabSel = sh.tab || "Positions";
      const total = s.positions.reduce((a, p) => a + (M.ltpOf(p.inst, s.t) - p.avg) * p.qty * (p.side === "B" ? 1 : -1), 0);
      const pend = s.orders.filter((o) => o.status === "Pending");
      const head = `<div class="ps-h"><span class="${tabSel === "Positions" ? "on" : ""}" ${act("posTab", "Positions", "ps-positions")}>Positions</span><span class="${tabSel === "Orders" ? "on" : ""}" ${act("posTab", "Orders", "ps-orders")}>Orders</span><em>P&amp;L <b class="${total > 0 ? "up" : total < 0 ? "dn" : ""}">₹ ${M.inr(total)}</b></em>${tabSel === "Positions" && s.positions.length ? `<b class="ex" ${act("exitAll", "", "exit-all")}>Exit All ⎋</b>` : tabSel === "Orders" && pend.length ? `<b class="ca" ${act("cancelAll", "", "cancel-all")}>Cancel All ⊗</b>` : ""}</div>`;
      if (tabSel === "Positions") {
        const grp = (g) => { const list = s.positions.filter((p) => p.seg === g); return `<div class="ps-g">${g} <i>${I.chevU}</i></div>${list.length ? list.map((p) => { const l = M.ltpOf(p.inst, s.t); const pl = (l - p.avg) * p.qty * (p.side === "B" ? 1 : -1); return `<div class="ps-r" data-hit="pos-row"><div><b>${p.name}</b> <em>${p.seg === "Equity" ? "NSE" : "NFO"}</em><small><i>${p.product === "Delivery" ? (p.seg === "Equity" ? "CNC" : "NRML") : "MIS"}</i> Avg ${p.avg.toFixed(2)} LTP ${l.toFixed(2)}</small></div><span>${p.qty}</span><span class="${pl > 0 ? "up" : pl < 0 ? "dn" : ""}">${pl.toFixed(2)}</span><i class="ex" ${act("exitPos", p.id, "exit-pos")}>${I.exit}</i></div>`; }).join("") : `<div class="ps-e">No ${g === "Equity" ? "Equity " : ""}Positions</div>`}`; };
        return `${head}<div class="ps-cols"><span>Instrument</span><span>QTY</span><span>P&amp;L</span><span>Exit</span></div>${grp("F&O")}${grp("Equity")}${grp("MCX")}`;
      }
      const ot = sh.otab || "Pending";
      const list = s.orders.filter((o) => o.status === ot);
      const counts = ["Pending", "Executed", "Rejected", "Cancelled"].map((k) => [k, s.orders.filter((o) => o.status === k).length]);
      return `${head}<div class="os-t">${counts.map(([k, c]) => `<span class="${k === ot ? "on" : ""}" ${act("ordTab", k, "ot-" + k)}>${k} <b>${c}</b></span>`).join("")}</div>
        <div class="os-cols"><span>Instrument</span><span>Qty</span><span>Price</span><span>Type</span><span>${ot === "Pending" ? "Cancel" : ""}</span></div>
        ${list.length ? list.map((o) => `<div class="os-r" data-hit="ord-${o.kind}"><b class="${o.side === "B" ? "b" : "s"}">${o.side === "B" ? "B" : "S"}</b><div><b>${o.name}</b><small><i>${o.product}</i> LTP - ${M.ltpOf(o.inst, s.t).toFixed(2)}</small></div><span>${o.qty}</span><span>${o.price.toFixed(2)}</span><span class="ty">${o.type}</span>${ot === "Pending" ? `<i class="cx" ${act("cancelOrder", o.id)}>✕</i>` : "<i></i>"}</div>`).join("") : `<div class="ps-e">No Orders</div>`}`;
    }
    case "modify": {
      const p = s.positions.find((x) => x.id === sh.pos);
      return `<div class="sh-t">Modify order</div><div class="sh-k">${p.inst.kind === "EQ" ? p.inst.long : p.name} · ${sh.kind === "tgt" ? "TARGET" : "SL"} · BRACKET</div>
        <div class="card mod"><div class="row"><span>Quantity</span><span class="stp"><b>−</b><em>${p.qty}</em><b>+</b></span></div>
        <div class="row"><span>New price<small>from ₹${sh.from.toFixed(2)}</small></span><span class="stp"><b ${act("modStep", -1, "mod-minus")}>−</b><em>${sh.price.toFixed(2)}</em><b ${act("modStep", 1, "mod-plus")}>+</b></span></div></div>
        <div class="two-btn"><span class="o" ${act("closeSheet", "", "mod-cancel")}>Cancel</span><span class="r" ${act("modConfirm", "", "mod-confirm")}>Confirm</span></div>`;
    }
    case "pickUnd": return `<div class="sh-t">Pick underlying</div><div class="srch">${I.search} Search underlying</div>${[["NIFTY 50", "NFO"], ["NIFTY BANK", "NFO"], ["SENSEX", "BFO"], ["NIFTY FIN SERVICE", "NFO"]].map(([n, e], i) => `<div class="und" ${act(i === 0 ? "openChain" : "hint", i === 0 ? "" : "otherIndex", "und-" + i)}><b>${n}</b> <span>(${n})</span><small>${e}</small><em>INDEX</em></div>`).join("")}`;
    case "chainLeg": {
      const [k, kind] = sh.key.split("|"); const q = M.optQuote(+k, kind, tab.exp, s.t);
      return `<div class="sh-t">NIFTY${M.EXPIRIES[tab.exp].iso.slice(2, 4)}${"D"}${M.EXPIRIES[tab.exp].iso.slice(8, 10)}${k}${kind}-NFO</div><div class="sh-s">₹${q.ltp.toFixed(2)} · IV ${q.iv.toFixed(1)}</div>
        <div class="row lots"><span>Lots</span><span class="stp"><b ${act("legLots", -1)}>−</b><em>${sh.lots}</em><b ${act("legLots", 1)}>+</b></span></div>
        <div class="two-btn"><span class="g" ${act("legAdd", "B", "leg-buy")}>Buy</span><span class="r" ${act("legAdd", "S", "leg-sell")}>Sell</span></div>`;
    }
    case "openIn": { const [k, kind] = sh.key.split("|"); const q = M.optQuote(+k, kind, tab.exp, s.t);
      return `<div class="sh-t">NIFTY ${k} ${kind}</div><div class="sh-k">₹${q.ltp.toFixed(2)} · OPEN IN</div>
        <div class="tool" ${act("openIn", "scalper", "openin-scalper")}><i>${I.line}</i><div><b>Scalper</b><span>Chart plus a one-tap action rail</span></div></div>
        <div class="tool" ${act("openIn", "grot", "openin-grot")}><i>${I.bars}</i><div><b>Grot</b><span>Scale into a position with a ladder</span></div></div>`; }
    case "chainSettings": return `<div class="sh-t">Chain settings</div><div class="sh-k2">Strikes per side</div><div class="sh-s">How many strikes to render above and below the ATM strike.</div><div class="seg4">${["10", "20", "25", "All"].map((x, i) => `<span class="${i === 0 ? "on" : ""}">${x}</span>`).join("")}</div>
        <div class="sh-k2">Columns</div><div class="cols2"><div><small>GENERAL</small>${["OI Chg %", "OI Chg", "OI", "LTP"].map((x) => `<p>${x}<i class="sw on"></i></p>`).join("")}</div><div><small>GREEKS</small>${["Delta", "Gamma", "Theta", "Vega"].map((x) => `<p>${x}<i class="sw"></i></p>`).join("")}</div></div>
        <div class="two-btn"><span class="o" ${act("closeSheet")}>Cancel</span><span class="p" ${act("closeSheet")}>Apply</span></div>`;
    case "fSort": { const t = tab; return `<div class="row ord"><span>Order :</span><span class="seg2 sm"><b class="${t.sort.dir === "desc" ? "on" : ""}" ${act("fSortDir", "desc")}>↓ High to Low</b><b class="${t.sort.dir === "asc" ? "on" : ""}" ${act("fSortDir", "asc")}>↑ Low to High</b></span></div>
        ${[["mp", "Max Profit"], ["ml", "Max Loss"], ["funds", "Funds Required"], ["rr", "Reward/Risk"], ["pop", "Probablity of Profit"]].map(([k, l]) => `<div class="${cls("radio", t.sort.key === k && "on")}" ${act("fSortKey", k, "fs-" + k)}><span>${l}</span><i></i></div>`).join("")}<div class="cta" ${act("closeSheet", "", "fs-apply")}>Apply</div>`; }
    case "newGrot": return `<div class="sh-t">New grot</div><div class="sh-k">QUICK INDEX OR SEARCH ANY INSTRUMENT</div><div class="qi">${["NIFTY", "SENSEX", "BANKNIFTY", "FINNIFTY"].map((x) => `<span ${act(x === "NIFTY" ? "grotIndex" : "hint", x === "NIFTY" ? "" : "otherIndex", "gq-" + x)}>${x}</span>`).join("")}</div><div class="srch">${I.search} Search instruments</div>`;
    case "grotContract": return `<div class="sh-t">Choose contract</div><div class="sh-k">NIFTY · EXPIRY, STRIKE &amp; TYPE</div><div class="fld">NIFTY <small>OPTIONS</small><em>CHANGE ›</em></div><div class="sh-k">EXPIRY</div>
        <div class="chips row">${M.EXPIRIES.slice(0, 5).map((e, i) => `<span class="${i === sh.exp ? "on" : ""}">${e.label}</span>`).join("")}</div>
        <div class="two"><div><div class="sh-k">STRIKE</div><div class="fld">${sh.strike} <em>›</em></div></div><div><div class="sh-k">TYPE</div><div class="seg2"><b class="on b">CALL</b><b>PUT</b></div></div></div>
        <div class="cta" ${act("grotOpen", "", "grot-open")}>Open grot</div>`;
    default: return "";
  }
}

/* Guide hints explain controls the simulation does not reproduce in full. */
export const HINTS = {
  interval: "Chart interval. In the App: 1 minute to 1 month.",
  type: "Chart type: candles, bars, line and more.",
  ind: "Indicators. Add studies such as moving averages.",
  tmpl: "Indicator templates. Save and reuse a set of indicators.",
  dark: "Switches the chart to dark theme.",
  undo: "Undo the last chart drawing or change.",
  settings: "Chart settings: candle colours, price lines, timezone.",
  full: "Full-screen chart.",
  scale: "Price scale menu: auto, percent, log and more.",
  draw: "Drawing tools: trend lines, Fibonacci, text, measure.",
  reverse: "Position action in the App. Not covered in this guide.",
  editBracket: "Opens the bracket order for editing in the App.",
  otherIndex: "This guide simulates NIFTY. In the App this opens the chosen index.",
  grotInfo: "Grot Pos and P&L cover this grot session only, not your overall holding.",
  foTab: "F&O is the tab this guide works in.",
  otherTab: "This guide covers the F&O tab and Trader Mode.",
  rfNifty: "Nifty lists the fastest-rising NIFTY options.",
  rfSensex: "Sensex shows the fastest-rising SENSEX options. This guide simulates NIFTY.",
};
