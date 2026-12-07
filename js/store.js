/* Store: owns simulation state, applies actions, renders the phone and animates sheets. */
import * as M from "./sim.js";
import { renderPhone, renderSheet, HINTS, instKey, finderResults, basketRequired, chartGeometry, tabTitle } from "./ui.js";

const clone = (o) => JSON.parse(JSON.stringify(o));
let oid = 1;

function place(s, tab, side, qtyOverride) {
  const inst = clone(tab.inst);
  const qty = qtyOverride || tab.qty;
  const ltp = M.ltpOf(inst, s.t);
  const n = M.scalperNumbers(s, { ...tab, qty });
  const name = inst.kind === "EQ" ? inst.long : M.nameOf(inst);
  const product = tab.product;
  const pxType = tab.otype === "Lmt" ? "Limit" : "Market";
  const fillPx = tab.otype === "Lmt" ? tab.lmt : ltp;
  const marketable = tab.otype === "Mkt" || (side === "B" ? tab.lmt >= ltp : tab.lmt <= ltp);
  const entry = { id: "o" + oid++, inst, name, side, qty, price: fillPx, type: pxType, product: productCode(inst, product), kind: "entry", status: marketable ? "Executed" : "Pending" };
  s.orders.push(entry);
  if (!marketable) { s.hint = "Simulation: limit order is pending until price reaches it."; return; }
  const seg = inst.kind === "EQ" ? "Equity" : "F&O";
  const p = { id: "p" + oid++, key: instKey(inst), inst, name, seg, side, qty, avg: fillPx, product, tgt: null, sl: null, blocked: side === "B" ? n.buyAmt : n.sellAmt };
  if (s.tgsl.auto) {
    const pct = s.tgsl.mode === "pct", dir = side === "B" ? 1 : -1;
    p.tgt = M.tick(pct ? fillPx * (1 + dir * s.tgsl.tg / 100) : fillPx + dir * s.tgsl.tg);
    p.sl = M.tick(pct ? fillPx * (1 - dir * s.tgsl.sl / 100) : fillPx - dir * s.tgsl.sl);
    const ex = side === "B" ? "S" : "B";
    s.orders.push({ id: "o" + oid++, inst, name, side: ex, qty, price: p.tgt, type: "Limit", product: entry.product, kind: "tgt", pos: p.id, status: "Pending" });
    s.orders.push({ id: "o" + oid++, inst, name, side: ex, qty, price: p.sl, type: "SL", product: entry.product, kind: "sl", pos: p.id, status: "Pending" });
  }
  s.positions = s.positions.filter((x) => x.key !== p.key).concat(p);
  s.funds = Math.max(0, s.funds - (side === "B" ? n.buyAmt : n.sellAmt));
}
const productCode = (inst, product) => (product === "Intraday" ? "MIS" : inst.kind === "EQ" ? "CNC" : "NRML");

function closePos(s, p) {
  const l = M.ltpOf(p.inst, s.t);
  s.orders.forEach((o) => { if (o.pos === p.id && o.status === "Pending") o.status = "Cancelled"; });
  s.orders.push({ id: "o" + oid++, inst: p.inst, name: p.name, side: p.side === "B" ? "S" : "B", qty: p.qty, price: l, type: "Market", product: productCode(p.inst, p.product), kind: "exit", status: "Executed" });
  const pl = (l - p.avg) * p.qty * (p.side === "B" ? 1 : -1);
  s.funds += (p.blocked || 0) + pl;
  s.positions = s.positions.filter((x) => x.id !== p.id);
}

function newScalper(s, inst) {
  const t = M.scalperTab({ inst, qty: inst.kind === "EQ" ? 1 : M.LOT });
  s.tabs.push(t); s.active = t.id; s.sheet = null; return t;
}
function newBasket(s, legs) {
  const ex = s.tabs.find((t) => t.type === "basket");
  if (ex) { ex.legs = legs; s.active = ex.id; return ex; }
  const t = { id: M.newId(), type: "basket", legs, product: "Delivery" }; s.tabs.push(t); s.active = t.id; return t;
}
function newGrot(s, strike, kind, exp) {
  const ltp = M.optQuote(strike, kind, exp, s.t).ltp;
  const g = { id: M.newId(), type: "grot", side: "Buy", strike, kind, exp, product: "Delivery", qty: M.LOT, start: M.tick(Math.floor(ltp)), step: 5, sq: 5, config: true, running: false, fills: [], ref: ltp, price: ltp, pathIdx: 0 };
  s.tabs.push(g); s.active = g.id; s.sheet = null; return g;
}

export function grotApply(g, p) {
  g.price = p;
  g.hist = g.hist || [];
  g.hist.push(p);
  const ti = g.hist.length - 1;
  M.grotRungs(g, 6).forEach((r) => {
    const hit = g.side === "Buy" ? p <= r.entry + 1e-9 : p >= r.entry - 1e-9;
    if (hit && !g.fills.find((f) => f.i === r.i)) g.fills.push({ i: r.i, entry: r.entry, exit: r.exit, status: "open", ti });
  });
  g.fills.forEach((f) => {
    if (f.status !== "open" || f.ti === ti) return;
    const done = g.side === "Buy" ? p >= f.exit - 1e-9 : p <= f.exit + 1e-9;
    if (done) { f.status = "booked"; f.exitPx = f.exit; f.to = ti; }
  });
}

export const ACTIONS = {
  enterTM: (s) => M.withTraderMode(s),
  exitTM: (s) => { s.screen = "fno"; s.sheet = null; },
  newTab: (s) => { s.sheet = { type: "newTab" }; },
  openTabs: (s) => { s.sheet = { type: "openTabs" }; },
  closeSheet: (s) => { s.sheet = null; s.draft = null; },
  switchTab: (s, id) => { s.active = id; s.sheet = null; },
  closeTab: (s, id) => {
    s.tabs = s.tabs.filter((t) => t.id !== id);
    if (s.active === id) s.active = s.tabs.length ? s.tabs[s.tabs.length - 1].id : null;
    if (!s.tabs.length) s.sheet = { type: "newTab" };
  },
  pickTool: (s, k) => {
    if (k === "scalper") s.sheet = { type: "addChart" };
    else if (k === "chain") s.sheet = { type: "pickUnd" };
    else if (k === "grot") s.sheet = { type: "newGrot" };
    else if (k === "builder") { const t = { id: M.newId(), type: "builder", mode: "grid", view: "Up", view2: "Editor", legs: [], lots: 1 }; s.tabs.push(t); s.active = t.id; s.sheet = null; }
    else if (k === "finder") { const t = { id: M.newId(), type: "finder", view: "Up", sort: { key: "pop", dir: "desc" } }; s.tabs.push(t); s.active = t.id; s.sheet = null; }
    else if (k === "basket") { newBasket(s, (s.tabs.find((t) => t.type === "basket") || { legs: [] }).legs); s.sheet = null; }
  },
  addChart: (s) => newScalper(s, { kind: "SPOT", strike: M.atm(M.spotAt(s.t)), exp: 0 }),
  addEquity: (s) => newScalper(s, { kind: "EQ", sym: "IDEA", long: "VODAFONE IDEA", base: 11.81 }),
  setKind: (s, k) => { const t = M.activeTab(s); t.inst.kind = k; if (k !== "SPOT" && t.qty % M.LOT) t.qty = M.LOT; if (t.otype === "Lmt") t.lmt = M.ltpOf(t.inst, s.t); },
  strikeStep: (s, d) => { const t = M.activeTab(s); if (t.inst.kind === "CE" || t.inst.kind === "PE") { t.inst.strike += Number(d) * M.STRIKE_STEP; if (t.otype === "Lmt") t.lmt = M.ltpOf(t.inst, s.t); } },
  openExpiry: (s) => { const t = M.activeTab(s); if (t.inst.kind !== "SPOT" && t.inst.kind !== "EQ") s.sheet = { type: "expiry" }; },
  setExpiry: (s, i) => { M.activeTab(s).inst.exp = Number(i); s.sheet = null; },
  toggleSplit: (s) => { const t = M.activeTab(s); t.split = !t.split; },
  toggleDrawer: (s) => { const t = M.activeTab(s); t.drawer = !t.drawer; },
  product: (s, p) => { M.activeTab(s).product = p; },
  otype: (s, o) => { const t = M.activeTab(s); if (t.inst.kind === "SPOT") return; t.otype = o; t.lmt = o === "Lmt" ? M.ltpOf(t.inst, s.t) : null; },
  lmtStep: (s, d) => { const t = M.activeTab(s); if (t.otype === "Lmt") t.lmt = M.tick(t.lmt + Number(d) * 0.05); },
  qtyStep: (s, d) => { const t = M.activeTab(s); const u = t.inst.kind === "EQ" ? 1 : M.LOT; t.qty = Math.max(u, t.qty + Number(d) * u); },
  qtySet: (s, v) => { const t = M.activeTab(s); t.qty = Number(v); },
  oneClick: (s) => { s.oneClick = !s.oneClick; },
  toggleDark: (s) => { s.dark = !s.dark; },
  rfOpen: (s, a) => { const [k, kind] = a.split("|"); s.screen = "tm"; newScalper(s, { kind, strike: +k, exp: 0 }); },
  dScroll: (s, v) => { s.dscroll = Number(v); },
  refresh: (s) => { s.hint = "Refresh reloads the chart, prices and margin."; },
  openTgsl: (s) => { s.draft = clone(s.tgsl); s.sheet = { type: "tgsl" }; },
  tgAuto: (s) => { s.draft.auto = !s.draft.auto; },
  tgMode: (s, m) => { s.draft.mode = m; },
  tgStep: (s, a) => { const [k, d] = a.split("|"); const step = s.draft.mode === "pct" ? 0.5 : 0.05; const max = s.draft.mode === "pct" ? (k === "tg" ? 50 : 30) : 500; s.draft[k] = Math.min(max, Math.max(step, Math.round((s.draft[k] + Number(d) * step) * 100) / 100)); },
  tgSet: (s, { arg, value }) => { s.draft[arg] = Number(value); },
  tgPreview: (s, side) => { s.draft.preview = side; s.tgsl.preview = side; },
  tgSave: (s) => { s.tgsl = { ...s.draft }; s.draft = null; s.sheet = null; },
  buy: (s) => order(s, "B"),
  sell: (s) => order(s, "S"),
  confirmOrder: (s) => { const side = s.sheet.side; s.sheet = null; place(s, M.activeTab(s), side); },
  marginBuy: (s) => { const can = s.sheet.can; s.sheet = null; place(s, M.activeTab(s), "B", can); },
  addFunds: (s) => { const t = M.activeTab(s); const need = M.scalperNumbers(s, t).buyAmt; s.deposit = Math.ceil(need - s.funds); s.sheet = null; s.screen = "deposit"; },
  depBack: (s) => { s.screen = "tm"; },
  openPositions: (s) => { s.sheet = { type: "positions", tab: "Positions", otab: "Pending" }; },
  posTab: (s, t) => { s.sheet.tab = t; },
  ordTab: (s, t) => { s.sheet.otab = t; },
  exitPos: (s, id) => { const p = s.positions.find((x) => x.id === id); if (p) closePos(s, p); },
  exitAll: (s) => { [...s.positions].forEach((p) => closePos(s, p)); },
  cancelBracket: (s, k) => { const p = s.positions[s.positions.length - 1]; if (!p) return; p[k === "tgt" ? "tgt" : "sl"] = null; s.orders.forEach((o) => { if (o.pos === p.id && o.kind === k && o.status === "Pending") o.status = "Cancelled"; }); },
  setBracket: (s, { type, price }) => {
    const t = M.activeTab(s); const p = s.positions.find((x) => x.key === instKey(t.inst)); if (!p) return;
    const k = type === "target" ? "tgt" : "sl"; p[k] = M.tick(price);
    s.orders.forEach((o) => { if (o.pos === p.id && o.kind === k && o.status === "Pending") o.price = p[k]; });
  },
  openModify: (s, k) => { const t = M.activeTab(s); const p = s.positions.find((x) => x.key === instKey(t.inst)) || s.positions[s.positions.length - 1]; if (!p) return; s.sheet = { type: "modify", pos: p.id, kind: k, from: p[k], price: p[k] }; },
  modStep: (s, d) => { const p = s.positions.find((x) => x.id === s.sheet.pos); const step = p.inst.kind === "EQ" ? 0.01 : 0.5; s.sheet.price = Math.round((s.sheet.price + Number(d) * step) * 100) / 100; },
  modConfirm: (s) => { const sh = s.sheet; const p = s.positions.find((x) => x.id === sh.pos); p[sh.kind] = sh.price; s.orders.forEach((o) => { if (o.pos === p.id && o.kind === sh.kind && o.status === "Pending") o.price = sh.price; }); s.sheet = null; },
  cancelOrder: (s, id) => { const o = s.orders.find((x) => x.id === id); if (o) { o.status = "Cancelled"; const p = s.positions.find((x) => x.id === o.pos); if (p) p[o.kind] = null; } },
  cancelAll: (s) => { s.orders.forEach((o) => { if (o.status === "Pending") { o.status = "Cancelled"; const p = s.positions.find((x) => x.id === o.pos); if (p) p[o.kind] = null; } }); },
  hint: (s, k) => { s.hint = HINTS[k] || k; },
  sbView: (s, v) => { M.activeTab(s).view = v; },
  sbPick: (s, nm) => { const t = M.activeTab(s); t.legs = M.legsFor(nm, M.spotAt(s.t)); t.mode = "editor"; t.name = null; t.view2 = "Editor"; t.target = null; },
  sbTab: (s, v) => { M.activeTab(s).view2 = v; },
  sbLots: (s, d) => { const t = M.activeTab(s); t.lots = Math.max(1, t.lots + Number(d)); },
  sbTarget: (s, d) => { const t = M.activeTab(s); t.target = Math.round(((t.target ?? M.spotAt(s.t)) + Number(d)) * 10) / 10; },
  sbTargetSet: (s, { value }) => { M.activeTab(s).target = Number(value); },
  sbProceed: (s) => { const t = M.activeTab(s); newBasket(s, t.legs.map((l) => ({ ...l, lots: l.lots * t.lots }))); },
  fView: (s, v) => { M.activeTab(s).view = v; },
  fSortOpen: (s) => { s.sheet = { type: "fSort" }; },
  fSortDir: (s, d) => { M.activeTab(s).sort.dir = d; },
  fSortKey: (s, k) => { M.activeTab(s).sort.key = k; },
  fOpen: (s, i) => { const f = M.activeTab(s); const r = finderResults(s, f.view, f.sort)[Number(i)]; const t = { id: M.newId(), type: "builder", mode: "editor", view: f.view, view2: "Editor", legs: r.legs, lots: 1, name: r.nm }; s.tabs.push(t); s.active = t.id; },
  openChain: (s) => { const t = { id: M.newId(), type: "chain", exp: 1, strategy: true, legs: [] }; s.tabs.push(t); s.active = t.id; s.sheet = null; },
  chainStrategy: (s) => { const t = M.activeTab(s); t.strategy = !t.strategy; },
  chainTap: (s, key) => { const t = M.activeTab(s); s.sheet = t.strategy ? { type: "chainLeg", key, lots: 1 } : { type: "openIn", key }; },
  legLots: (s, d) => { s.sheet.lots = Math.max(1, s.sheet.lots + Number(d)); },
  legAdd: (s, side) => { const t = M.activeTab(s); const [k, kind] = s.sheet.key.split("|"); t.legs = t.legs.filter((l) => !(l.strike === +k && l.kind === kind)).concat({ side, strike: +k, kind, lots: s.sheet.lots, exp: t.exp }); s.sheet = null; },
  chainClear: (s) => { M.activeTab(s).legs = []; },
  chainOpenBasket: (s) => { newBasket(s, clone(M.activeTab(s).legs)); },
  chainSettings: (s) => { s.sheet = { type: "chainSettings" }; },
  openIn: (s, tool) => { const t = M.activeTab(s); const [k, kind] = s.sheet.key.split("|"); if (tool === "scalper") newScalper(s, { kind, strike: +k, exp: t.exp }); else newGrot(s, +k, kind, t.exp); },
  bkQty: (s, a) => { const [i, d] = a.split("|"); const l = M.activeTab(s).legs[+i]; l.lots = Math.max(1, l.lots + Number(d)); },
  placeAll: (s) => {
    const t = M.activeTab(s); const req = basketRequired(s, t);
    if (req > s.funds) { s.hint = "Required is more than Available. Add funds or reduce lots before Place All."; return; }
    t.legs.forEach((l) => {
      const inst = { kind: l.kind, strike: l.strike, exp: l.exp }; const ltp = M.ltpOf(inst, s.t); const name = M.nameOf(inst);
      s.orders.push({ id: "o" + oid++, inst, name, side: l.side, qty: l.lots * M.LOT, price: ltp, type: "Market", product: "NRML", kind: "entry", status: "Executed" });
      s.positions.push({ id: "p" + oid++, key: instKey(inst), inst, name, seg: "F&O", side: l.side, qty: l.lots * M.LOT, avg: ltp, product: "Delivery", tgt: null, sl: null, blocked: req / t.legs.length });
    });
    s.funds -= req; s.hint = "Simulation: all legs placed together. They now show in Positions.";
  },
  grotIndex: (s) => { s.sheet = { type: "grotContract", exp: 0, strike: M.atm(M.spotAt(s.t)) }; },
  grotOpen: (s) => { const sh = s.sheet; newGrot(s, sh.strike, "CE", sh.exp); },
  grotSide: (s, v) => { const g = M.activeTab(s); if (!g.running) g.side = v; },
  grotField: (s, a) => {
    const g = M.activeTab(s); if (g.running) return; const [f, d] = a.split("|"); const n = Number(d);
    if (f === "qty") g.qty = Math.max(M.LOT, g.qty + n * M.LOT);
    if (f === "start") g.start = M.tick(g.start + n * 0.5);
    if (f === "step") g.step = Math.max(1, g.step + n);
    if (f === "sq") g.sq = Math.max(1, g.sq + n);
  },
  grotConfig: (s) => { const g = M.activeTab(s); g.config = !g.config; },
  grotStart: (s, _a, store) => { const g = M.activeTab(s); if (g.running) { g.running = false; store && store.stopGrot(); return; } g.running = true; g.config = false; g.fills = []; g.hist = []; g.pathIdx = 0; g.price = g.start + 1.2; store && store.runGrot(); },
};

function order(s, side) {
  const t = M.activeTab(s);
  const n = M.scalperNumbers(s, t);
  if (!n.tradable) return;
  const need = side === "B" ? n.buyAmt : n.sellAmt;
  if (need > s.funds) {
    if (t.inst.kind === "EQ" && side === "B") { s.sheet = { type: "margin", can: M.affordableQty(s, t) }; return; }
    s.hint = "The App runs a margin check here. The 'Not enough funds' chapter shows it on a stock.";
    return;
  }
  if (s.oneClick) place(s, t, side); else s.sheet = { type: "confirm", side };
}

export class Store {
  constructor(phoneEl) {
    this.el = phoneEl;
    this.s = M.baseState();
    this.subs = new Set();
    this.timers = new Set();
    this.el.innerHTML = `<div class="ph-screen"></div><div class="ph-scrim"></div><div class="ph-sheet" role="dialog" aria-modal="false"></div><div class="ph-hint" role="status" aria-live="polite"></div>`;
    this.screen = this.el.querySelector(".ph-screen");
    this.scrim = this.el.querySelector(".ph-scrim");
    this.sheet = this.el.querySelector(".ph-sheet");
    this.hintEl = this.el.querySelector(".ph-hint");
    this.sheetType = null;
    this.instant = false;
    this.bind();
    // Rising Fast refreshes every 15 seconds in the App. The card counts down and re-ranks on the same cycle.
    this.rfTimer = setInterval(() => { if (this.s.screen !== "fno" || this.frozen) return; this.s.rfTick = (this.s.rfTick || 0) + 1; if (this.s.rfTick % 15 === 0) this.s.t += 0.25; this.render(); }, 1000);
    this.render();
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  reset(setup) {
    this.clearTimers();
    this.s = M.baseState();
    if (setup) setup(this.s, this);
    this.sheetType = undefined;
    this.render(true);
  }
  dispatch(a, arg, source = "user") {
    const f = ACTIONS[a]; if (!f) return;
    f(this.s, arg, this);
    this.render();
    this.subs.forEach((fn) => fn({ a, arg, source }));
  }
  bind() {
    this.el.addEventListener("click", (e) => {
      const t = e.target.closest("[data-act]");
      if (!t || !this.el.contains(t)) return;
      e.stopPropagation();
      this.dispatch(t.dataset.act, t.dataset.arg, "user");
    });
    this.scrim.addEventListener("click", () => { if (this.s.sheet) this.dispatch("closeSheet", "", "user"); });
    this.el.addEventListener("input", (e) => {
      const t = e.target.closest("[data-input]"); if (!t) return;
      this.dispatch(t.dataset.input, { arg: t.dataset.arg, value: t.value }, "user");
    });
    // Drag bracket lines
    this.el.addEventListener("pointerdown", (e) => {
      const g = e.target.closest("[data-drag]"); if (!g) return;
      e.preventDefault();
      const type = g.dataset.drag;
      this.s.dragging = type; this.render();
      const move = (ev) => this.dragTo(type, ev.clientY);
      const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); this.s.dragging = null; this.render(); this.subs.forEach((fn) => fn({ a: "dragEnd", arg: type, source: "user" })); };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
    });
  }
  dragTo(type, clientY) {
    const svg = this.el.querySelector('[data-chart="top"] svg'); if (!svg) return;
    const r = svg.getBoundingClientRect();
    const geo = chartGeometry().top; if (!geo) return;
    const py = (clientY - r.top) * (Number(svg.getAttribute("height")) / r.height);
    this.dispatch("setBracket", { type, price: geo.yToPrice(py) }, "drag");
  }
  priceY(price) {
    // Client Y for a price on the top chart, used by the guided drag.
    const svg = this.el.querySelector('[data-chart="top"] svg'); const geo = chartGeometry().top;
    if (!svg || !geo) return null;
    const r = svg.getBoundingClientRect();
    return r.top + geo.priceToY(price) * (r.height / Number(svg.getAttribute("height")));
  }
  render(force) {
    this.screen.innerHTML = renderPhone(this.s);
    const type = this.s.sheet ? this.s.sheet.type : null;
    if (type) this.sheet.innerHTML = `<i class="grab"></i>${renderSheet(this.s)}`;
    if (type !== this.sheetType || force) {
      const opening = !!type;
      const sh = this.sheet, scrim = this.scrim;
      // End state lives in inline styles; animations never hold a fill, so a reset can never leave a stale sheet.
      const settle = () => {
        sh.getAnimations().forEach((a) => a.cancel()); scrim.getAnimations().forEach((a) => a.cancel());
        sh.style.transform = opening ? "translateY(0)" : "translateY(105%)"; scrim.style.opacity = opening ? 1 : 0;
        if (!opening) sh.innerHTML = "";
      };
      this.el.classList.toggle("has-sheet", opening);
      const wasOpen = !!this.sheetType;
      if (this.instant || force) settle();
      else if (opening) {
        settle();
        if (!wasOpen) {
          sh.animate([{ transform: "translateY(105%)" }, { transform: "translateY(0)" }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
          scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
        } else {
          sh.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
        }
      } else {
        sh.innerHTML = this.lastSheetHTML || "";
        sh.getAnimations().forEach((a) => a.cancel());
        sh.style.transform = "translateY(105%)"; scrim.style.opacity = 0;
        const a = sh.animate([{ transform: "translateY(0)" }, { transform: "translateY(105%)" }], { duration: 220, easing: "cubic-bezier(.4,0,1,1)" });
        scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in" });
        a.finished.then(() => { if (!this.sheetType) sh.innerHTML = ""; }).catch(() => {});
      }
      this.sheetType = type;
    }
    if (type) this.lastSheetHTML = this.sheet.innerHTML;
    if (this.s.hint) {
      this.hintEl.innerHTML = `<b>Guide</b> ${this.s.hint}`;
      this.hintEl.classList.add("on");
      clearTimeout(this.hintTimer);
      this.hintTimer = setTimeout(() => { this.hintEl.classList.remove("on"); }, 3200);
      this.s.hint = null;
    }
  }
  query(hit) { return this.el.querySelector(`[data-hit="${hit}"]`); }
  /* live clock: prices move only in beats that ask for it */
  startClock(rate = 0.05, every = 600) {
    this.stopClock();
    this.clock = setInterval(() => { this.s.t = Math.min(this.s.t + rate, 200); if (!this.s.dragging) this.render(); }, every);
  }
  stopClock() { clearInterval(this.clock); this.clock = null; }
  runGrot(speed = 650) {
    this.stopGrot();
    const g = M.activeTab(this.s);
    const path = M.grotPath(g.start, g.step);
    // Interpolate between path points so each rung visibly fills.
    const pts = [];
    for (let i = 1; i < path.length; i++) for (let k = 0; k < 4; k++) pts.push(M.tick(path[i - 1] + (path[i] - path[i - 1]) * (k / 4)));
    pts.push(path[path.length - 1]);
    let i = 0;
    this.grotTimer = setInterval(() => {
      const gg = M.activeTab(this.s);
      if (!gg || gg.type !== "grot" || !gg.running) return this.stopGrot();
      grotApply(gg, pts[i]); this.render();
      i++; if (i >= pts.length) { this.stopGrot(); }
    }, speed / 2);
  }
  stopGrot() { clearInterval(this.grotTimer); this.grotTimer = null; }
  clearTimers() { this.stopClock(); this.stopGrot(); clearTimeout(this.hintTimer); this.hintEl.classList.remove("on"); }
  titleOf(t) { return tabTitle(this.s, t); }
}
