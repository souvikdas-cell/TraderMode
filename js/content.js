/* Feature content and scene scripts. Copy is plain English for branch teams.
   Every demo uses the same actions a viewer can take in "Try it". */
import * as M from "./sim.js";
import { ACTIONS } from "./store.js";
import { finderResults, basketRequired } from "./ui.js";

const S0 = () => M.spotAt(M.OPEN_BAR);
const ATM = () => M.atm(S0());
const tm = (s, over) => M.withTraderMode(s, over);
const tab = (s) => M.activeTab(s);
const nums = (s) => M.scalperNumbers(s, tab(s));
const rs = (n) => "₹" + M.inr(n);
const addTab = (s, t) => { t.id = M.newId(); s.tabs.push(t); s.active = t.id; return t; };

/* A bought call one strike above ATM, with Auto TG/SL at 10% / 5%. Used by the manage chapters. */
function withPosition(s) {
  tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } });
  s.tgsl = { auto: true, mode: "pct", tg: 10, sl: 5, preview: "BUY" };
  s.sheet = { type: "confirm", side: "B" };
  ACTIONS.confirmOrder(s);
  s.t = M.OPEN_BAR + 3;
}
function grotSetup(s) {
  tm(s);
  const strike = ATM() + 50;
  const ltp = M.optQuote(strike, "CE", 0, s.t).ltp;
  addTab(s, { type: "grot", side: "Buy", strike, kind: "CE", exp: 0, product: "Delivery", qty: M.LOT, start: M.tick(Math.floor(ltp)), step: 5, sq: 5, config: true, running: false, fills: [], ref: ltp, price: ltp, pathIdx: 0 });
}

export const RISK = "Derivatives trading carries risk of loss. All prices, contracts and P&L in this guide are illustrative simulations, not live market data or advice.";

export const CHAPTERS = [
  /* ------------------------------------------------------------ 1 */
  {
    id: "enter", short: "Enter", title: "Enter Trader Mode",
    moment: "A customer opens the F&O tab and wants to trade an option.",
    friction: "Charts, order screens and positions sit in different places. Each move between them costs time and attention.",
    feature: "The Trade from the Chart card on the F&O tab opens Trader Mode in one tap.",
    benefit: "One tap from the F&O home into the all-in-one trading hub: chart, order and positions in one command centre.",
    where: "F&O tab › Trade from the Chart › Enter Trader Mode",
    steps: ["Open the F&O tab.", "Find the Trade from the Chart card below Funds.", "Tap Enter Trader Mode."],
    note: "Start on the customer's own F&O tab. Point at the card under Funds. Say: this is where chart trading starts.",
    say: "Tap Enter Trader Mode on your F&O tab. Everything for the trade opens on one screen.",
    beats: [
      { kind: "intro", setup: (s) => { s.screen = "fno"; } },
      { kind: "demo", setup: (s) => { s.screen = "fno"; }, run: async (c) => {
        c.step(0);
        await c.tap("fo-nav", { after: 500 });
        await c.say("fo-tab", "Open the F&O tab.");
        await c.wait(2400); c.step(1);
        await c.say("enter-card", "Trade from the Chart, under Funds.");
        await c.wait(2200); c.step(2);
        await c.tap("enter-tm", { after: 900 });
        await c.say("tabs", "Chart on top. Trade panel below.", { side: "left" });
        await c.wait(2600);
      } },
      { kind: "try", setup: (s) => { s.screen = "fno"; }, prompt: "Tap Enter Trader Mode on the card.", check: (s) => s.screen === "tm", success: "You are in Trader Mode." },
    ],
  },
  /* ------------------------------------------------------------ Rising Fast */
  {
    id: "rising-fast", short: "Rising Fast", title: "Rising Fast: what is moving now",
    moment: "The trader wants to know which option is moving right now.",
    friction: "Scanning the option chain strike by strike for a move takes minutes. The move is often over by then.",
    feature: "Rising Fast on the F&O tab lists the NIFTY or SENSEX options that rose most in the last 5 minutes. It refreshes every 15 seconds. Tap a row to open that option in Trader Mode.",
    benefit: "From \"what is moving\" to that option's chart and trade panel in one tap, without searching the chain.",
    where: "F&O tab › the Movers card under Trade from the Chart",
    steps: ["Pick Nifty or Sensex.", "Read Last 5 Min: how much the index moved.", "Read each row: option, its 5-minute rise and its price.", "Tap a row to open it in Trader Mode."],
    note: "The card title follows the time of day: Morning Movers, Mid Day Movers, Closing Hour Movers. After 4 PM it switches to MCX. Customers without F&O activation are taken to activation on tap. A fast rise can reverse just as fast. Pair every trade from this card with a stop loss.",
    say: "Rising Fast shows which options are moving in the last 5 minutes. Tap one to trade it from the chart.",
    beats: [
      { kind: "intro", setup: (s) => { s.screen = "fno"; s.dscroll = 230; } },
      { kind: "demo", setup: (s) => { s.screen = "fno"; s.dscroll = 0; }, run: async (c) => {
        for (let k = 1; k <= 12; k++) { c.act("dScroll", Math.round(230 * (1 - Math.pow(1 - k / 12, 3)))); await c.wait(40); }
        await c.wait(300); c.step(0);
        await c.say("rf-nifty", "Pick the index.");
        await c.wait(2200);
        await c.say("rf-ring", "Refreshes every 15 seconds.", { side: "right" });
        await c.wait(2400); c.step(1);
        await c.say("rf-idx", "How far the index moved.", { side: "right" });
        await c.wait(2200); c.step(2);
        const r = M.risingFast(c.s.t)[0];
        await c.say("rf-0", `Up ${r.move.toFixed(2)}% in 5 minutes.`);
        await c.wait(2800); c.step(3);
        await c.tap("rf-0", { after: 1000 });
        await c.say("contract", "That option, ready to trade.");
        await c.wait(2800);
      } },
      { kind: "try", setup: (s) => { s.screen = "fno"; s.dscroll = 230; }, prompt: "Tap any row on the Movers card.", check: (s) => s.screen === "tm" && s.tabs.some((t) => t.type === "scalper"), success: "That option is open in Trader Mode." },
    ],
  },
  /* ------------------------------------------------------------ 2 */
  {
    id: "tools", short: "Six tools", title: "Six tools, one workspace",
    moment: "The trader wants to compare a chart, an option chain and a strategy at the same time.",
    friction: "Opening each tool means leaving the last one and setting it up again.",
    feature: "The blue + opens a tool picker. Each tool opens as a tab that keeps its state. The three dots list every open tab.",
    benefit: "Scalper, Strategy builder, Strategy finder, Option chain, Basket order and Grot stay open side by side as tabs.",
    where: "Trader Mode › blue + (new tab), three dots (open tabs)",
    steps: ["Tap the blue + .", "Pick a tool. It opens as a new tab.", "Tap the three dots to see every open tab and switch."],
    note: "Show the six tools once. Tell the customer each one is covered next. Do not explain them all here.",
    say: "Tap plus to open any trading tool as a tab. Your other tabs stay as you left them.",
    beats: [
      { kind: "intro", setup: (s) => tm(s) },
      { kind: "demo", setup: (s) => tm(s), run: async (c) => {
        c.step(0);
        await c.tap("plus", { after: 700 });
        await c.say("tool-scalper", "Six tools. Each one a tab.");
        await c.wait(2600); c.step(1);
        await c.tap("tool-builder", { after: 900 });
        await c.say("tab-builder", "New tab. The chart stays open.");
        await c.wait(2200); c.step(2);
        await c.tap("kebab", { after: 700 });
        await c.say("ot-scalper", "Every open tab, one tap away.");
        await c.wait(2200);
        await c.tap("ot-scalper", { after: 800 });
        await c.wait(800);
      } },
      { kind: "try", setup: (s) => tm(s), prompt: "Open a Strategy finder tab with the blue +.", check: (s) => s.tabs.some((t) => t.type === "finder"), success: "Finder opened as a tab next to your chart." },
    ],
  },
  /* ------------------------------------------------------------ 3 */
  {
    id: "dual", short: "Dual chart", title: "Read the market with two charts",
    moment: "The trader holds a NIFTY call and wants to know if NIFTY itself is rising.",
    friction: "An option chart alone hides what the index is doing. Switching screens breaks the read.",
    feature: "Dual chart shows the option on top and NIFTY spot below. The trade panel folds away for a full-height chart.",
    benefit: "The contract and the index move side by side, on the same time scale.",
    where: "Scalper › split button in the trade panel; chevron above the panel",
    steps: ["Tap the split button to turn the second chart on or off.", "Tap the chevron to fold the trade panel.", "Tap Trade to bring it back.", "Tap Dark for a dark workspace, Light to switch back."],
    note: "Ask the customer what they check before buying a call. Most say NIFTY. Show both charts together. Dark changes the whole Trader Mode workspace: tabs, toolbar, charts and trade panel.",
    say: "Keep the option and NIFTY on one screen. Fold the panel when you only want to read the chart.",
    beats: [
      { kind: "intro", setup: (s) => tm(s) },
      { kind: "demo", setup: (s) => tm(s), run: async (c) => {
        await c.say("chart-top", "The option.");
        await c.wait(2000);
        await c.say("chart-spot", "NIFTY itself. Same time axis.");
        await c.wait(2200); c.step(0);
        await c.tap("split", { after: 800 });
        await c.say("chart-top", "One big chart.");
        await c.wait(1800);
        await c.tap("split", { after: 700 });
        c.step(1);
        await c.tap("drawer-toggle", { after: 800 });
        await c.say("trade-pill", "Full-height charts.");
        await c.wait(2000); c.step(2);
        await c.tap("trade-pill", { after: 700 });
        await c.say("tb-interval", "Full chart toolkit.", { side: "left" });
        await c.wait(2400); c.step(3);
        await c.tap("tb-dark", { after: 900 });
        await c.say("tb-dark", "Whole workspace, dark.", { side: "left" });
        await c.wait(2600);
        await c.tap("tb-dark", { after: 600 });
      } },
      { kind: "try", setup: (s) => tm(s), prompt: "Turn the second chart off, then on again.", check: (s, ev, mem) => { if (ev && ev.a === "toggleSplit") mem.n = (mem.n || 0) + 1; return mem.n >= 2; }, success: "Two charts, one screen." },
    ],
  },
  /* ------------------------------------------------------------ 4 */
  {
    id: "switch", short: "CE PE FUT Spot", title: "Switch call, put, future or spot",
    moment: "NIFTY turns. The trader now wants the put at the same strike.",
    friction: "Finding the put means searching, picking the expiry and the strike again.",
    feature: "The CE, PE, FUT, Spot chip on the chart switches the instrument in one tap. Strike and expiry stay.",
    benefit: "One tap moves the chart and the trade panel to the call, put, future or index.",
    where: "Scalper › CE / PE / FUT / Spot chip on the chart",
    steps: ["Tap PE for the put at the same strike.", "Tap FUT for the NIFTY future.", "Tap Spot to view the index. Buy and Sell switch off on Spot."],
    note: "Explain CE = call, PE = put, FUT = future, Spot = the index itself. Spot is for reading, not trading.",
    say: "Changed your view? Tap PE or CE on the chart. Same strike, no search.",
    beats: [
      { kind: "intro", setup: (s) => tm(s) },
      { kind: "demo", setup: (s) => tm(s), run: async (c) => {
        await c.say("kind-chip", "Call, put, future, index.");
        await c.wait(2400); c.step(0);
        await c.tap("kind-PE", { after: 900 });
        await c.say("contract", `Now the ${tab(c.s).inst.strike} put.`);
        await c.wait(2000); c.step(1);
        await c.tap("kind-FUT", { after: 900 });
        await c.wait(900); c.step(2);
        await c.tap("kind-SPOT", { after: 900 });
        await c.say("buy", "Spot is view only.");
        await c.wait(2400);
        await c.tap("kind-CE", { after: 700 });
      } },
      { kind: "try", setup: (s) => tm(s), prompt: "Switch to the put, then to Spot.", check: (s, ev, mem) => { if (ev && ev.a === "setKind") mem[ev.arg] = true; return mem.PE && mem.SPOT; }, success: "Same strike, three instruments, no search." },
    ],
  },
  /* ------------------------------------------------------------ 5 */
  {
    id: "contract", short: "Strike & expiry", title: "Pick the strike and expiry",
    moment: "The ATM call costs more than the trader wants to pay. One strike higher fits better.",
    friction: "Typing strikes and picking expiries in a separate search slows the decision.",
    feature: "Arrows beside the contract move one strike at a time. The expiry button lists weekly and monthly expiries.",
    benefit: "Chart, tab name, cost on the Buy button and target and stop-loss levels all update with each step.",
    where: "Scalper trade panel › ‹ contract › and the expiry button",
    steps: ["Tap › to move one strike higher, ‹ to move lower.", "Watch the Buy amount update.", "Tap the expiry to pick another week or month."],
    note: "Show how the Buy amount falls as the strike moves out of the money. Do not recommend a strike. Explain ATM means at the money, nearest to the index price.",
    say: "Use the arrows to move strikes. The cost on Buy changes before you commit.",
    beats: [
      { kind: "intro", setup: (s) => tm(s) },
      { kind: "demo", setup: (s) => tm(s), run: async (c) => {
        const before = nums(c.s).buyAmt;
        await c.say("buy", `One lot: ${rs(before)}.`);
        await c.wait(2200); c.step(0);
        await c.tap("strike-next", { after: 900 });
        c.step(1);
        await c.say("buy", `${tab(c.s).inst.strike} CE: ${rs(nums(c.s).buyAmt)}.`);
        await c.wait(2600);
        await c.say("tab-scalper", "Chart and tab follow.", { side: "left" });
        await c.wait(2000); c.step(2);
        await c.tap("expiry", { after: 800 });
        await c.say("exp-1", "Weekly and monthly expiries.");
        await c.wait(2000);
        await c.tap("exp-1", { after: 800 });
        await c.say("contract", `${M.EXPIRIES[1].label} expiry.`);
        await c.wait(2000);
      } },
      { kind: "try", setup: (s) => tm(s), prompt: `Step to the ${ATM() + 100} strike.`, check: (s) => tab(s) && tab(s).inst.strike === ATM() + 100, success: "Two taps, two strikes, no search." },
    ],
  },
  /* ------------------------------------------------------------ 6 */
  {
    id: "order", short: "Order controls", title: "Set price, product and quantity",
    moment: "The trader has the contract. Now they decide how much, at what price and for how long.",
    friction: "Wrong product, a blind limit price or an odd quantity lead to rejected or unintended orders.",
    feature: "Mkt or Lmt, Delivery or Intraday, and quantity in lots sit in the panel. A limit price shows as a LIMIT line on the chart.",
    benefit: "The limit price is set against the candles, and quantity always stays a whole number of lots.",
    where: "Scalper trade panel › Mkt / Lmt, Delivery / Intraday, quantity",
    steps: ["Tap Lmt and set the price with − and +.", "Pick Delivery or Intraday.", "Use − and + to change lots. Buy shows the new cost."],
    note: "Explain Market buys at the current price, Limit waits for your price. Delivery carries the position to later days, Intraday closes the same day. One NIFTY lot is 65 units in the App today.",
    say: "Pick Market or Limit, Delivery or Intraday, and lots. The Buy button tells you the cost.",
    beats: [
      { kind: "intro", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }) },
      { kind: "demo", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }), run: async (c) => {
        c.step(0);
        await c.tap("lmt", { after: 700 });
        await c.say("limit-line", "Your limit, on the chart.");
        await c.wait(1800);
        await c.tap("lmt-plus", { after: 250 }); await c.tap("lmt-plus", { after: 250 }); await c.tap("lmt-plus", { after: 600 });
        await c.say("lmt-plus", `${tab(c.s).lmt.toFixed(2)}. One tick per tap.`);
        await c.wait(2000);
        await c.tap("mkt", { after: 600 }); c.step(1);
        await c.tap("intraday", { after: 600 });
        await c.say("intraday", "Intraday or Delivery.");
        await c.wait(2200); c.step(2);
        await c.tap("qty-plus", { after: 800 });
        await c.say("buy", `2 lots: ${rs(nums(c.s).buyAmt)}.`);
        await c.wait(2400);
        await c.say("oneclick", "Off: confirm every order.");
        await c.wait(3000);
      } },
      { kind: "try", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }), prompt: "Switch to Lmt and raise the limit price.", check: (s, ev, mem) => { const t = tab(s); if (t.otype === "Lmt" && mem.first == null) mem.first = t.lmt; return t.otype === "Lmt" && mem.first != null && t.lmt > mem.first; }, success: "Your LIMIT line moved with the price." },
    ],
  },
  /* ------------------------------------------------------------ 7 flagship */
  {
    id: "auto-tgsl", short: "Auto TG / SL", title: "Auto Target and Stop Loss", flagship: true,
    moment: "The trader is about to buy. They know where they want out, on profit and on loss.",
    friction: "Most traders place the buy, then forget or delay the exit orders. The loss runs while they decide.",
    feature: "Set a target and a stop loss once, in percent or points. Every new order then carries both. The chart shows both levels before you buy.",
    benefit: "One Buy tap places three orders: the entry, a target sell and a stop-loss sell. Protection is never a separate step.",
    where: "Scalper trade panel › TG % SL % button › Default TG / SL",
    steps: ["Tap the TG SL button in the trade panel.", "Keep Auto TG / SL on. Choose Percent or Points.", "Set Target and Stop Loss, then Save.", "Tap Buy and confirm. The target and stop-loss orders are placed with it."],
    note: "Lead with this feature. Ask: where do you exit if it goes wrong? Then show that Trader Mode places that exit for them. Define target (price to book profit) and stop loss (price to cap loss). Stress that a stop loss limits loss but does not guarantee the exit price in fast markets.",
    say: "Set your target and stop loss once. Every order you place from the chart carries them automatically.",
    beats: [
      { kind: "intro", audio: "auto-tgsl-0", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }) },
      /* Narrated: every step waits on the voice's cue (narration/script.json, track auto-tgsl-1). */
      { kind: "demo", label: "Set it once", audio: "auto-tgsl-1", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }), run: async (c) => {
        await c.cue("look");
        await c.zoom("chart-top", 1.25, "left");
        await c.cue("lines");
        await c.sweep("chart-top");
        await c.say("tgPreview", "Target, before you buy.");
        await c.cueEnd("lines", -0.6);
        await c.say("slPreview", "Stop loss, before you buy.");
        await c.cue("chip");
        await c.zoom(null);
        await c.tap("tgsl-chip", { after: 500 });
        await c.cue("auto");
        await c.say("tg-auto", "On for every new order.");
        await c.cue("tg");
        await c.slide("tg-tg-slider", "tgSet", "tg", 10);
        await c.say("tg-tg", "Target +10%.");
        await c.cue("sl");
        await c.slide("tg-sl-slider", "tgSet", "sl", 5);
        await c.say("tg-sl", "Stop loss -5%.");
        await c.cue("pts");
        await c.say("tg-pts", "Or set it in points.");
        await c.cue("save");
        await c.tap("tg-save", { after: 400 });
        c.sfx("tick", 1180, 0.06);
        await c.say("tgsl-chip", "Saved for every tab.");
        await c.cueEnd("save", 0.6);
      } },
      { kind: "demo", label: "One tap, three orders", audio: "auto-tgsl-2", setup: (s) => { tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }); s.tgsl = { auto: true, mode: "pct", tg: 10, sl: 5, preview: "BUY" }; }, run: async (c) => {
        await c.cue("buy");
        await c.tap("buy", { after: 500 });
        await c.cue("confirm");
        await c.say("confirm-ok", "Bracket included.");
        await c.cue("ok");
        await c.tap("confirm-ok", { after: 500 });
        c.sfx("tick", 990, 0.06);
        await c.zoom("chart-top", 1.25, "left");
        await c.cue("tgt");
        // The order becomes its exits: light travels from Buy to each new line.
        await c.trace("buy", "target-tag");
        const p = c.s.positions[0];
        await c.say("target-tag", `Target order ${p.tgt.toFixed(2)}.`);
        await c.cue("slo");
        await c.trace("buy", "sl-tag");
        await c.say("sl-tag", `Stop-loss order ${p.sl.toFixed(2)}.`);
        await c.cue("orders");
        await c.zoom(null);
        await c.tap("positions", { after: 400 });
        await c.tap("ps-orders", { after: 500 });
        await c.cue("three");
        await c.sweep(".ph-sheet");
        await c.say("ord-tgt", "One tap. Three orders.");
        await c.cueEnd("three", 0.8);
      } },
      { kind: "try", audio: "auto-tgsl-3", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }), prompt: "Set your own target and stop loss, save, then Buy and confirm.", check: (s) => s.positions.length > 0 && s.positions[0].tgt != null && s.positions[0].sl != null, success: "Your buy went out with its target and stop loss attached." },
    ],
  },
  /* ------------------------------------------------------------ 8 */
  {
    id: "margin", short: "Not enough funds", title: "When funds fall short",
    moment: "The trader asks for more quantity than their funds can carry.",
    friction: "A rejected order loses the moment. Working out the affordable quantity by hand loses it again.",
    feature: "Before sending the order, Trader Mode shows Not Enough Margin with the quantity your funds can buy. Add Funds opens Deposit with the shortfall filled in.",
    benefit: "Continue with the quantity you can afford in one tap, or top up the exact shortfall.",
    where: "Scalper › Buy with quantity above available funds",
    steps: ["Tap Buy with a quantity above your funds.", "Read the quantity your margin allows.", "Tap Buy N Shares to continue, or Add Funds."],
    note: "This check appears before the order goes to the exchange. Shown on a stock here because that is the case verified in the App. Deposit opens with the shortfall as the amount.",
    say: "If funds fall short, Trader Mode tells you what you can buy now, or takes you to add the gap.",
    beats: [
      { kind: "intro", setup: (s) => { tm(s); ACTIONS.addEquity(s); tab(s).qty = 15000; } },
      { kind: "demo", setup: (s) => { tm(s); ACTIONS.addEquity(s); tab(s).qty = 15000; }, run: async (c) => {
        await c.say("buy", `Needs ${rs(nums(c.s).buyAmt)}. Has ${rs(c.s.funds)}.`);
        await c.wait(2600); c.step(0);
        await c.tap("buy", { after: 900 }); c.step(1);
        await c.say("margin-buy", `Buy what you can afford.`);
        await c.wait(2800); c.step(2);
        await c.tap("add-funds", { after: 1100 });
        await c.say(null, `Or add exactly ${rs(c.s.deposit)}.`);
        await c.wait(3000);
        await c.tap("dep-back", { after: 700 });
      } },
      { kind: "try", setup: (s) => { tm(s); ACTIONS.addEquity(s); tab(s).qty = 15000; }, prompt: "Tap Buy, then continue with the quantity you can afford.", check: (s) => s.positions.some((p) => p.seg === "Equity"), success: "Order continued at the affordable quantity." },
    ],
  },
  /* ------------------------------------------------------------ 9 */
  {
    id: "manage", short: "Manage on chart", title: "Manage the trade on the chart",
    moment: "The order is filled. The trader watches the price and may move the exit.",
    friction: "Watching P&L on one screen and editing exit orders on another splits attention.",
    feature: "The chart shows the position line with live P&L and the TARGET and SL bracket lines with what each would book. Drag a line, or tap its pencil, to move that order.",
    benefit: "See profit, the planned exit and the worst case on the same chart, and adjust them without leaving it.",
    where: "Scalper chart after an order fills",
    steps: ["Read live P&L on the blue position line.", "Read expected profit and loss on the TARGET and SL lines.", "Drag a line by its handle to move that exit order.", "Or tap the pencil: Modify order lets you set quantity and new price, then Confirm."],
    note: "Use the words expected profit and expected loss. They are what the target and stop-loss orders would book if filled at those prices.",
    say: "Your position, your target and your stop loss live on the chart. Drag a line to move it.",
    beats: [
      { kind: "intro", setup: withPosition },
      { kind: "demo", setup: withPosition, run: async (c) => {
        await c.clock(0.05, 500);
        await c.zoom("chart-top", 1.25, "left"); c.step(0);
        await c.say("pos-line", "Live P&L.");
        await c.wait(2600); c.step(1);
        await c.say("target-tag", "Profit at target.");
        await c.wait(2400);
        await c.say("sl-tag", "Loss at stop loss.");
        await c.wait(2400); c.step(2);
        // Drag the target: the callout names the gesture, the voice explains it, then the line moves.
        const p = c.s.positions[0];
        await c.say("target-tag", "Hold the handle. Drag up.");
        await c.wait(1600);
        await c.unsay();
        await c.drag("target", p.tgt + (p.tgt - p.avg) * 0.5, { dur: 1500 });
        await c.say("target-tag", `Target ${c.s.positions[0].tgt.toFixed(2)}. Profit updated.`);
        await c.wait(2400);
        // Drag the stop loss up towards entry: the possible loss shrinks.
        await c.say("sl-tag", "Drag the stop loss up.");
        await c.wait(1600);
        await c.unsay();
        const q = c.s.positions[0];
        await c.drag("sl", q.sl + (q.avg - q.sl) * 0.5, { dur: 1500 });
        await c.say("sl-tag", "Smaller possible loss.");
        await c.wait(2400);
        await c.zoom(null); c.step(3);
        await c.tap("sl-edit", { after: 800 });
        await c.say("mod-plus", "Or edit the price.");
        await c.wait(2000);
        await c.tap("mod-plus", { after: 300 }); await c.tap("mod-plus", { after: 700 });
        await c.say("mod-plus", `${c.s.sheet.from.toFixed(2)} to ${c.s.sheet.price.toFixed(2)}.`);
        await c.wait(2000);
        await c.tap("mod-confirm", { after: 900 });
        await c.say("drawer", "Contract P&L, live.", { side: "left" });
        await c.wait(2200);
      } },
      { kind: "try", setup: withPosition, prompt: "Drag the green TARGET line higher by its handle.", check: (s, ev, mem) => { const p = s.positions[0]; if (!p) return false; if (mem.t0 == null) mem.t0 = p.tgt; return ev && ev.a === "dragEnd" && p.tgt > mem.t0; }, success: "Target moved. The expected profit followed." },
    ],
  },
  /* ------------------------------------------------------------ 10 */
  {
    id: "positions", short: "Positions", title: "Positions and orders without leaving",
    moment: "The trader wants to check everything open, then exit.",
    friction: "Going to Portfolio to exit means losing the chart at the moment it matters.",
    feature: "Positions opens a sheet over the chart: positions grouped by F&O, Equity and MCX with Exit per row and Exit All. Orders shows Pending, Executed, Rejected and Cancelled.",
    benefit: "Monitor, review orders and exit inside Trader Mode, with the chart still behind the sheet.",
    where: "Scalper trade panel › Positions",
    steps: ["Tap Positions.", "Review grouped positions and P&L.", "Tap Orders to see pending and executed orders.", "Tap Exit on a row, or Exit All."],
    note: "Point out the P&L at the top of the sheet and Exit All. Remind the customer that exit sends a market order.",
    say: "Tap Positions to see and exit everything, right on top of your chart.",
    beats: [
      { kind: "intro", setup: withPosition },
      { kind: "demo", setup: withPosition, run: async (c) => {
        c.step(0);
        await c.tap("positions", { after: 900 }); c.step(1);
        await c.say("pos-row", "Every position, live P&L.");
        await c.wait(2600); c.step(2);
        await c.tap("ps-orders", { after: 800 });
        await c.say("ot-Pending", "Every order, by status.");
        await c.wait(2000);
        await c.tap("ot-Executed", { after: 800 });
        await c.wait(1600);
        await c.tap("ps-positions", { after: 700 }); c.step(3);
        await c.say("exit-pos", "Exit one, or all.");
        await c.wait(2400);
        await c.tap("exit-pos", { after: 1000 });
        await c.say("ps-positions", "Closed. Chart still here.");
        await c.wait(2000);
      } },
      { kind: "try", setup: withPosition, prompt: "Open Positions and exit the position.", check: (s) => s.positions.length === 0, success: "Exited from inside Trader Mode." },
    ],
  },
  /* ------------------------------------------------------------ 11 */
  {
    id: "builder", short: "Strategy builder", title: "Strategy builder",
    moment: "The trader still expects NIFTY to rise, but wants the worst case capped.",
    friction: "Building a spread leg by leg, then working out maximum loss and breakeven by hand, is slow and error-prone.",
    feature: "Ready-made strategies sorted by view. Pick one and the editor shows the legs, maximum profit, maximum loss, breakeven, funds needed and probability of profit. Payoff shows P&L at any NIFTY level.",
    benefit: "The full risk picture, including the worst case, before a single order is placed.",
    where: "Trader Mode › + › Strategy builder",
    steps: ["Pick a view: Up, Down, Neutral or Other.", "Tap a ready-made strategy.", "Read Max Profit, Max Loss, Breakeven and Funds Needed.", "Open Payoff and move the NIFTY target.", "Tap Proceed to review the orders."],
    note: "Use Bull Call Spread: buy one call, sell a higher call. Explain the sold call lowers the cost and caps the profit. Probability of profit is a model estimate, not a promise.",
    say: "Pick your view and a ready-made strategy. You see the most you can make and lose before you trade.",
    beats: [
      { kind: "intro", setup: (s) => { tm(s); addTab(s, { type: "builder", mode: "grid", view: "Up", view2: "Editor", legs: [], lots: 1 }); } },
      { kind: "demo", setup: (s) => { tm(s); addTab(s, { type: "builder", mode: "grid", view: "Up", view2: "Editor", legs: [], lots: 1 }); }, run: async (c) => {
        c.step(0);
        await c.say("sb-Up", "Pick your view.");
        await c.wait(2000); c.step(1);
        await c.tap("tile-BullCallSpread", { after: 1000 }); c.step(2);
        const st = M.stratStats(tab(c.s).legs, c.s.t, 1);
        await c.say("tabs", `Legs filled in.`, { side: "left" });
        await c.wait(2600);
        await c.zoom("sbt-Editor", 1);
        await c.say(".sb-mm", `Best and worst case.`);
        await c.wait(2800);
        await c.say(".sb-kv", `Breakeven and funds.`);
        await c.wait(2600); c.step(3);
        await c.tap("sbt-Payoff", { after: 900 });
        await c.say("payoff", "Profit and loss, by NIFTY level.");
        await c.wait(2600);
        await c.slide("sb-target-slider", "sbTargetSet", null, Math.round(S0() + 150));
        await c.say("payoff", "Move NIFTY. P&L follows.");
        await c.wait(2400); c.step(4);
        await c.tap("proceed", { after: 1000 });
        await c.say("tab-basket", "Straight to the basket.", { side: "left" });
        await c.wait(2400);
      } },
      { kind: "try", setup: (s) => { tm(s); addTab(s, { type: "builder", mode: "editor", view: "Up", view2: "Editor", legs: M.legsFor("Bull Call Spread", S0()), lots: 1 }); }, prompt: "Open Payoff and move the NIFTY target.", check: (s) => { const t = tab(s); return t.type === "builder" && t.view2 === "Payoff" && t.target != null; }, success: "P&L at your target, today and at expiry." },
    ],
  },
  /* ------------------------------------------------------------ 12 */
  {
    id: "finder", short: "Strategy finder", title: "Strategy finder",
    moment: "The trader has a view but no idea which strategy suits it.",
    friction: "Comparing strategies one by one takes knowledge and time most traders do not have.",
    feature: "Pick Up, Down, Neutral or Other. Finder ranks strategies with probability of profit, maximum profit, maximum loss and funds needed, and says when to choose each.",
    benefit: "Strategies ranked for the view, each with its trade-off in one card. Open any card straight in the builder.",
    where: "Trader Mode › + › Strategy finder",
    steps: ["Pick a market view.", "Read each card: when to choose it, max profit, max loss, funds.", "Tap Sort to rank by what matters to you.", "Tap › to open it in Strategy builder."],
    note: "Finder also works for MCX instruments such as crude oil in the App. Treat probability as an estimate.",
    say: "Tell Finder your view. It ranks the strategies and shows what you can make, lose and need.",
    beats: [
      { kind: "intro", setup: (s) => { tm(s); addTab(s, { type: "finder", view: "Up", sort: { key: "pop", dir: "desc" } }); } },
      { kind: "demo", setup: (s) => { tm(s); addTab(s, { type: "finder", view: "Up", sort: { key: "pop", dir: "desc" } }); }, run: async (c) => {
        c.step(0);
        await c.say("finder-views", "Your view of NIFTY.");
        await c.wait(2000); c.step(1);
        const r = finderResults(c.s, "Up", tab(c.s).sort)[0];
        await c.say("fd-card-0", `When to choose it.`);
        await c.wait(2800); c.step(2);
        await c.tap("fd-sort", { after: 800 });
        await c.tap("fs-rr", { after: 500 });
        await c.tap("fs-apply", { after: 900 });
        await c.say("fd-card-0", "Ranked your way.");
        await c.wait(2000);
        await c.tap("fv-Neutral", { after: 900 });
        await c.say("fd-card-0", "Neutral view.");
        await c.wait(2600); c.step(3);
        await c.tap("fd-open-0", { after: 1000 });
        await c.say("tabs", "Opens ready to price.", { side: "left" });
        await c.wait(2200);
      } },
      { kind: "try", setup: (s) => { tm(s); addTab(s, { type: "finder", view: "Up", sort: { key: "pop", dir: "desc" } }); }, prompt: "Switch to Down and open the top strategy.", check: (s, ev, mem) => { if (ev && ev.a === "fView" && ev.arg === "Down") mem.down = true; return mem.down && tab(s).type === "builder"; }, success: "From a view to a priced strategy in two taps." },
    ],
  },
  /* ------------------------------------------------------------ 13 */
  {
    id: "chain", short: "Option chain", title: "Option chain to basket or chart",
    moment: "Many customers start from the option chain they already know.",
    friction: "Spotting strikes on the chain, then rebuilding each leg on an order screen, doubles the work.",
    feature: "With Strategy on, tap a strike to add a Buy or Sell leg and open the basket. With Strategy off, tap a strike to open it in Scalper or Grot.",
    benefit: "The chain becomes the order screen: build a multi-leg basket, or jump to that contract's chart, in one tap.",
    where: "Trader Mode › + › Option chain › pick the underlying",
    steps: ["Turn Strategy on.", "Tap a call or put price. Choose lots, then Buy or Sell.", "Repeat for each leg. B and S mark your legs.", "Tap Open Basket.", "Strategy off: tap a strike to open it in Scalper or Grot."],
    note: "Explain OI (open interest, contracts outstanding) and IV (implied volatility) once. The gear sets strikes per side and columns, including Greeks.",
    say: "Tap strikes on the chain to build a basket, or open any strike straight on the chart.",
    beats: [
      { kind: "intro", setup: (s) => { tm(s); addTab(s, { type: "chain", exp: 1, strategy: true, legs: [] }); } },
      { kind: "demo", label: "Build a basket", setup: (s) => { tm(s); addTab(s, { type: "chain", exp: 1, strategy: true, legs: [] }); }, run: async (c) => {
        const a = ATM();
        await c.say("oc-strategy", "Tap a price to add a leg.");
        await c.wait(2000); c.step(1);
        await c.tap(`ce-${a}`, { after: 800 });
        await c.say("leg-buy", "Buy or Sell.");
        await c.wait(1600);
        await c.tap("leg-buy", { after: 800 }); c.step(2);
        await c.tap(`ce-${a + 200}`, { after: 700 });
        await c.tap("leg-sell", { after: 900 });
        await c.say(`row-${a}`, "Legs marked on the chain.");
        await c.wait(2200); c.step(3);
        await c.tap("oc-basket", { after: 1000 });
        await c.say("tab-basket", "Into the basket.", { side: "left" });
        await c.wait(2000);
      } },
      { kind: "demo", label: "Open a strike on the chart", setup: (s) => { tm(s); addTab(s, { type: "chain", exp: 1, strategy: false, legs: [] }); }, run: async (c) => {
        const a = ATM(); c.step(4);
        await c.say("oc-strategy", "Or open a strike.");
        await c.wait(2000);
        await c.tap(`ce-${a + 50}`, { after: 800 });
        await c.say("openin-scalper", "Chart or ladder.");
        await c.wait(2200);
        await c.tap("openin-scalper", { after: 1100 });
        await c.say("tab-scalper", "On the chart.", { side: "left" });
        await c.wait(2200);
      } },
      { kind: "try", setup: (s) => { tm(s); addTab(s, { type: "chain", exp: 1, strategy: true, legs: [] }); }, prompt: "Add one Buy leg and one Sell leg, then Open Basket.", check: (s) => { const t = tab(s); return t.type === "basket" && t.legs.length >= 2; }, success: "Your basket is ready to review." },
    ],
  },
  /* ------------------------------------------------------------ 14 */
  {
    id: "basket", short: "Basket order", title: "Place every leg together",
    moment: "The legs are ready. The trader wants them placed together, not one by one.",
    friction: "Placing legs separately risks one filling without the other, and hides the total funds needed.",
    feature: "Basket order lists every leg with side, contract, price type and quantity. Available and Required sit beside Place All, with a warning when funds fall short.",
    benefit: "Review every leg and the total funds required in one place, then place all legs with one tap.",
    where: "Trader Mode › Basket tab (from Proceed, Open Basket or + › Basket order)",
    steps: ["Check each leg: Buy or Sell, contract, Market or Limit, quantity.", "Compare Available with Required.", "Tap Place All."],
    note: "If the warning shows, the customer needs to reduce lots or add funds. The App shows the warning before Place All.",
    say: "Check every leg and the funds required on one screen, then place them all together.",
    beats: [
      { kind: "intro", setup: (s) => { tm(s); addTab(s, { type: "basket", product: "Delivery", legs: M.legsFor("Bull Call Spread", S0()) }); } },
      { kind: "demo", setup: (s) => { tm(s); addTab(s, { type: "basket", product: "Delivery", legs: M.legsFor("Bull Call Spread", S0()) }); }, run: async (c) => {
        c.step(0);
        await c.say("bk-leg-0", "Every leg, one screen.");
        await c.wait(2400); c.step(1);
        await c.say("place-all", `Needed vs available.`);
        await c.wait(2400);
        await c.tap("bk-plus-0", { after: 300 }); await c.tap("bk-plus-1", { after: 900 });
        await c.say("bk-warn", "Warned before you place.");
        await c.wait(2800);
        await c.tap("bk-minus-0", { after: 300 }); await c.tap("bk-minus-1", { after: 900 }); c.step(2);
        await c.tap("place-all", { after: 1200 });
        await c.tap("tab-scalper", { after: 600 });
        await c.tap("positions", { after: 900 });
        await c.say("pos-row", "All legs, one tap.");
        await c.wait(2600);
      } },
      { kind: "try", setup: (s) => { tm(s); addTab(s, { type: "basket", product: "Delivery", legs: M.legsFor("Bull Call Spread", S0()) }); }, prompt: "Raise lots until Required passes Available.", check: (s) => { const t = tab(s); return t.type === "basket" && basketRequired(s, t) > s.funds; }, success: "The warning shows before any order is sent." },
    ],
  },
  /* ------------------------------------------------------------ 15 */
  {
    id: "grot", short: "Grot", title: "Grot: the auto-trader ladder",
    moment: "Some traders buy in steps: a little now, more if the price dips, and book each piece on the bounce.",
    friction: "Placing every step and booking every piece by hand means watching the screen all day and acting fast.",
    feature: "Grot is an auto-trader. Set the start price, the step and the square-off distance. Grot buys at the start price and again at every step lower, and sells each piece once price rises by the square-off distance.",
    benefit: "Your ladder runs by your rules: each step is bought and booked for you, and Grot P&L shows the result of that session.",
    where: "Trader Mode › + › Grot, or Option chain › strike › Open in Grot",
    steps: ["Choose Buy or Sell.", "Set Per Trade Qty, Start Price, Step and Square Off.", "Tap Start Buy Scaling.", "Watch each step fill and book on the price ladder."],
    note: "Grot places real orders automatically once started. Grot Pos and P&L count this grot session only. The ladder here is an illustration of the rules, not a recorded session. Example: start 116, step 5, square off 5: buys at 116, 111, 106; each sells 5 points above its own entry.",
    say: "Grot buys in steps as price dips and books each step on the bounce, by the rules you set.",
    visual: "ladder",
    beats: [
      { kind: "intro", setup: grotSetup },
      { kind: "demo", label: "Set the rules", setup: grotSetup, run: async (c) => {
        c.step(0);
        await c.say("grot-buy", "Buy on the way down.");
        await c.wait(2400); c.step(1);
        const g = tab(c.s);
        await c.say("grot-start", `First buy at ${g.start.toFixed(2)}.`);
        await c.wait(2200);
        await c.say("grot-step", `Again every ${g.step} points lower.`);
        await c.wait(2400);
        await c.say("grot-sq", `Each sold ${g.sq} points higher.`);
        await c.wait(2600);
      } },
      { kind: "demo", label: "Watch the ladder", setup: grotSetup, run: async (c) => {
        c.step(2);
        await c.tap("grot-start-btn", { after: 600 });
        c.step(3);
        await c.say("ladder", "Falls: Grot buys.");
        await c.wait(9000);
        await c.say("ladder", "Bounces: Grot books.");
        await c.wait(10000);
        await c.say("grot-info", "This session only.", { side: "left" });
        await c.wait(2600);
      } },
      { kind: "try", setup: grotSetup, prompt: "Change the Step, then tap Start Buy Scaling.", check: (s) => { const g = tab(s); return g.type === "grot" && g.step !== 5 && g.fills.length > 0; }, success: "Your ladder ran with your step size." },
    ],
  },
];

export const END = {
  id: "end", title: "What to tell a customer",
};

/* On-screen copy: one line each. The long fields above feed the printable guide and branch notes. */
const SHORT = {
  enter: ["Ready to trade on the F&O tab.", "Chart, order and positions sit on separate screens.", "One tap into your all-in-one trading hub."],
  "rising-fast": ["Which option is moving right now?", "Scanning the chain strike by strike is too slow.", "See what is moving. Tap to trade it."],
  tools: ["Chart, chain and strategy at once.", "Each tool usually means leaving the last one.", "Six tools, side by side as tabs."],
  dual: ["Is NIFTY itself rising?", "An option chart alone hides the index.", "Option and index on one time axis."],
  switch: ["The view flips. Now the put.", "Searching the contract again loses the moment.", "Call, put, future or index in one tap."],
  contract: ["One strike higher fits the budget.", "Typing strikes and expiries slows the decision.", "Change strike or expiry. Cost updates live."],
  order: ["How much, at what price, for how long?", "A blind price or wrong product means a wrong order.", "Price, product and lots set before the tap."],
  "auto-tgsl": ["Before buying, know where to get out.", "Most traders place the buy and forget the exits.", "One Buy. Three orders: entry, target, stop loss."],
  margin: ["The order is bigger than the funds.", "A rejected order loses the moment.", "Buy what you can afford, or add the exact gap."],
  manage: ["Filled. Now watch and adjust.", "P&L on one screen, exits on another.", "P&L, target and stop loss live on the chart."],
  positions: ["Time to check everything and get out.", "Leaving for Portfolio means losing the chart.", "See, review and exit without leaving."],
  builder: ["Same view, with the worst case capped.", "Working out the maximum loss by hand is slow.", "Best case, worst case and breakeven before you order."],
  finder: ["A view, but no strategy in mind.", "Comparing strategies one by one takes expertise.", "Strategies ranked for your view."],
  chain: ["Many customers start from the option chain.", "Rebuilding each leg elsewhere doubles the work.", "The chain becomes the order screen."],
  basket: ["All legs ready. Place them together.", "Legs placed one by one can fill unevenly.", "Every leg and the funds needed. One tap."],
  grot: ["Buy a little now, more on dips, book each bounce.", "Doing every step by hand means watching all day.", "Grot runs the ladder by your rules."],
};
const TRY = {
  enter: "Tap Enter Trader Mode.", "rising-fast": "Tap any row.", tools: "Open Strategy finder from +.", dual: "Turn the second chart off, then on.",
  switch: "Switch to PE, then Spot.", contract: "Step two strikes up.", order: "Switch to Lmt and raise the price.", "auto-tgsl": "Set your exits, save, then Buy.",
  margin: "Tap Buy, then buy what you can afford.", manage: "Drag the green target line up.", positions: "Exit the position.", builder: "Open Payoff and move the target.",
  finder: "Pick Down, then open the top card.", chain: "Add a Buy and a Sell leg, then Open Basket.", basket: "Raise lots past your funds.", grot: "Change Step, then Start.",
};
CHAPTERS.forEach((c) => {
  const s = SHORT[c.id]; if (s) { c.m = s[0]; c.f = s[1]; c.b = s[2]; }
  // The core motive, said once where the guide starts: separate screens are why Trader Mode is one command centre.
  if (c.id === "enter") c.hub = "That is why Trader Mode is your all-in-one trading hub: one command centre.";
  const t = c.beats.find((b) => b.kind === "try"); if (t && TRY[c.id]) t.prompt = TRY[c.id];
  // Narration track per scene: <chapter id>-<beat index> (narration/chapters.json). A missing track means a silent scene.
  c.beats.forEach((b, i) => { if (b.kind === "try") delete b.audio; else if (!b.audio) b.audio = `${c.id}-${i}`; }); // no "Your turn" voice: it broke the flow
});
