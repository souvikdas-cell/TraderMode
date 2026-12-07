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
    benefit: "One tap from the F&O home into a single trading screen.",
    where: "F&O tab › Trade from the Chart › Enter Trader Mode",
    steps: ["Open the F&O tab.", "Find the Trade from the Chart card below Funds.", "Tap Enter Trader Mode."],
    note: "Start on the customer's own F&O tab. Point at the card under Funds. Say: this is where chart trading starts.",
    say: "Tap Enter Trader Mode on your F&O tab. Everything for the trade opens on one screen.",
    beats: [
      { kind: "intro", setup: (s) => { s.screen = "fno"; } },
      { kind: "demo", setup: (s) => { s.screen = "fno"; }, run: async (c) => {
        c.step(0);
        await c.tap("fo-nav", { after: 500 });
        await c.say("fo-tab", "F&O sits in the top bar, and first in the bottom bar. Open it.");
        await c.wait(2400); c.step(1);
        await c.say("enter-card", "The Trade from the Chart card sits right under Funds.");
        await c.wait(2200); c.step(2);
        await c.tap("enter-tm", { after: 900 });
        await c.say("tabs", "Trader Mode opens on a NIFTY chart, with the trade panel below.", { side: "left" });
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
        await c.say("rf-nifty", "Nifty or Sensex. The card ranks options of that index.");
        await c.wait(2200);
        await c.say("rf-ring", "Live, with a countdown. The list refreshes every 15 seconds.", { side: "right" });
        await c.wait(2400); c.step(1);
        await c.say("rf-idx", "Last 5 Min: how far the index itself moved.", { side: "right" });
        await c.wait(2200); c.step(2);
        const r = M.risingFast(c.s.t)[0];
        await c.say("rf-0", `Top row: ${r.kind} ${r.strike} rose ${r.move.toFixed(2)}% in 5 minutes. Price ${Math.round(r.ltp)}.`);
        await c.wait(2800); c.step(3);
        await c.tap("rf-0", { after: 1000 });
        await c.say("contract", "That exact option opens in Trader Mode, ready to trade with Auto TG / SL.");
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
        await c.say("tool-scalper", "Six tools. Each opens as its own tab.");
        await c.wait(2600); c.step(1);
        await c.tap("tool-builder", { after: 900 });
        await c.say("tab-builder", "Strategy builder opened as a new tab. The chart tab is still there.");
        await c.wait(2200); c.step(2);
        await c.tap("kebab", { after: 700 });
        await c.say("ot-scalper", "Open tabs lists every tool with its type. Tap one to switch.");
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
        await c.say("chart-top", "Top: the NIFTY call you would trade.");
        await c.wait(2000);
        await c.say("chart-spot", "Bottom: NIFTY spot. Same time axis.");
        await c.wait(2200); c.step(0);
        await c.tap("split", { after: 800 });
        await c.say("chart-top", "Split off: one larger option chart.");
        await c.wait(1800);
        await c.tap("split", { after: 700 });
        c.step(1);
        await c.tap("drawer-toggle", { after: 800 });
        await c.say("trade-pill", "The panel folds away. Both charts get the full height.");
        await c.wait(2000); c.step(2);
        await c.tap("trade-pill", { after: 700 });
        await c.say("tb-interval", "The toolbar keeps a full chart kit: intervals, indicators, drawing tools.", { side: "left" });
        await c.wait(2400); c.step(3);
        await c.tap("tb-dark", { after: 900 });
        await c.say("tb-dark", "Dark turns the whole workspace dark. The button now reads Light.", { side: "left" });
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
        await c.say("kind-chip", "CE is a call. PE is a put. FUT is the future. Spot is the index.");
        await c.wait(2400); c.step(0);
        await c.tap("kind-PE", { after: 900 });
        await c.say("contract", `Chart, tab and panel now show the ${tab(c.s).inst.strike} put.`);
        await c.wait(2000); c.step(1);
        await c.tap("kind-FUT", { after: 900 });
        await c.wait(900); c.step(2);
        await c.tap("kind-SPOT", { after: 900 });
        await c.say("buy", "On Spot, Buy and Sell switch off. Spot is for reading the index.");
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
        await c.say("buy", `One lot of the ${tab(c.s).inst.strike} call costs about ${rs(before)}.`);
        await c.wait(2200); c.step(0);
        await c.tap("strike-next", { after: 900 });
        c.step(1);
        await c.say("buy", `One strike higher: ${tab(c.s).inst.strike} CE. Buy now shows ${rs(nums(c.s).buyAmt)}.`);
        await c.wait(2600);
        await c.say("tab-scalper", "The tab name and the chart followed the strike.", { side: "left" });
        await c.wait(2000); c.step(2);
        await c.tap("expiry", { after: 800 });
        await c.say("exp-1", "Weekly and monthly expiries in one row.");
        await c.wait(2000);
        await c.tap("exp-1", { after: 800 });
        await c.say("contract", `Now trading the ${M.EXPIRIES[1].label} expiry.`);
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
        await c.say("limit-line", "Lmt adds a LIMIT line on the chart at your price.");
        await c.wait(1800);
        await c.tap("lmt-plus", { after: 250 }); await c.tap("lmt-plus", { after: 250 }); await c.tap("lmt-plus", { after: 600 });
        await c.say("lmt-plus", `Limit price ${tab(c.s).lmt.toFixed(2)}. Each tap moves one 0.05 tick.`);
        await c.wait(2000);
        await c.tap("mkt", { after: 600 }); c.step(1);
        await c.tap("intraday", { after: 600 });
        await c.say("intraday", "Intraday closes the same day. Delivery carries forward.");
        await c.wait(2200); c.step(2);
        await c.tap("qty-plus", { after: 800 });
        await c.say("buy", `2 lots = ${tab(c.s).qty} units. Buy now shows ${rs(nums(c.s).buyAmt)}.`);
        await c.wait(2400);
        await c.say("oneclick", "1-Click Off: every Buy or Sell asks you to confirm first. On: orders go out on the first tap.");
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
      { kind: "intro", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }) },
      { kind: "demo", label: "Set it once", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }), run: async (c) => {
        await c.zoom("chart-top", 1.25, "left");
        await c.say("tgPreview", "Before any order, the chart already shows the target level...");
        await c.wait(2000);
        await c.say("slPreview", "...and the stop-loss level, both from your saved default.");
        await c.wait(2200);
        await c.zoom(null);
        c.step(0);
        await c.tap("tgsl-chip", { after: 900 });
        c.step(1);
        await c.say("tg-auto", "Auto TG / SL on means every new order carries both exits.");
        await c.wait(2400); c.step(2);
        await c.slide("tg-tg-slider", "tgSet", "tg", 10);
        await c.say("tg-tg", "Target 10% above the entry price.");
        await c.wait(1500);
        await c.slide("tg-sl-slider", "tgSet", "sl", 5);
        await c.say("tg-sl", "Stop loss 5% below it.");
        await c.wait(1500);
        await c.say("tg-pts", "Prefer points? Switch to Points. Steps follow the 0.05 tick.");
        await c.wait(2200);
        await c.tap("tg-save", { after: 900 });
        await c.say("tgsl-chip", "Saved. Applies to this tab and every new one.");
        await c.wait(2200);
      } },
      { kind: "demo", label: "One tap, three orders", setup: (s) => { tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }); s.tgsl = { auto: true, mode: "pct", tg: 10, sl: 5, preview: "BUY" }; }, run: async (c) => {
        c.step(3);
        await c.tap("buy", { after: 900 });
        await c.say("confirm-ok", "The confirmation states the bracket: TG 10% SL 5%.");
        await c.wait(2600);
        await c.tap("confirm-ok", { after: 1100 });
        await c.zoom("chart-top", 1.25, "left");
        const p = c.s.positions[0];
        await c.say("target-tag", `Target sell order at ${p.tgt.toFixed(2)}, with the profit it would book.`);
        await c.wait(2600);
        await c.say("sl-tag", `Stop-loss sell order at ${p.sl.toFixed(2)}, with the loss it would cap.`);
        await c.wait(2600);
        await c.zoom(null);
        await c.tap("positions", { after: 700 });
        await c.tap("ps-orders", { after: 900 });
        await c.say("ord-tgt", "Orders shows them waiting: a Limit for the target and an SL for the stop loss.");
        await c.wait(3200);
      } },
      { kind: "try", setup: (s) => tm(s, { inst: { kind: "CE", strike: ATM() + 50, exp: 0 } }), prompt: "Set your own target and stop loss, save, then Buy and confirm.", check: (s) => s.positions.length > 0 && s.positions[0].tgt != null && s.positions[0].sl != null, success: "Your buy went out with its target and stop loss attached." },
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
        await c.say("buy", `${M.inr(tab(c.s).qty, 0)} shares need ${rs(nums(c.s).buyAmt)}. Available is ${rs(c.s.funds)}.`);
        await c.wait(2600); c.step(0);
        await c.tap("buy", { after: 900 }); c.step(1);
        await c.say("margin-buy", `Not Enough Margin: your funds cover ${M.inr(c.s.sheet.can, 0)} shares.`);
        await c.wait(2800); c.step(2);
        await c.tap("add-funds", { after: 1100 });
        await c.say(null, `Deposit opens with ${rs(c.s.deposit)} filled in: the exact shortfall.`);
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
        await c.say("pos-line", "Blue line: your entry, quantity and live P&L.");
        await c.wait(2600); c.step(1);
        await c.say("target-tag", "Green: the target order and the profit it would book.");
        await c.wait(2400);
        await c.say("sl-tag", "Orange: the stop-loss order and the loss it would cap.");
        await c.wait(2400); c.step(2);
        await c.unsay();
        const p = c.s.positions[0];
        await c.drag("target", p.tgt + (p.tgt - p.avg) * 0.5);
        await c.say("target-tag", `Target moved to ${c.s.positions[0].tgt.toFixed(2)}. The expected profit updated with it.`);
        await c.wait(2600);
        await c.zoom(null); c.step(3);
        await c.tap("sl-edit", { after: 800 });
        await c.say("mod-plus", "The pencil opens Modify order: quantity and new price.");
        await c.wait(2000);
        await c.tap("mod-plus", { after: 300 }); await c.tap("mod-plus", { after: 700 });
        await c.say("mod-plus", `Stop loss raised from ${c.s.sheet.from.toFixed(2)} to ${c.s.sheet.price.toFixed(2)}.`);
        await c.wait(2000);
        await c.tap("mod-confirm", { after: 900 });
        await c.say("drawer", "Contract P&L in the panel ticks with the price.", { side: "left" });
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
        await c.say("pos-row", "Positions grouped by F&O, Equity and MCX, with live P&L.");
        await c.wait(2600); c.step(2);
        await c.tap("ps-orders", { after: 800 });
        await c.say("ot-Pending", "Orders: Pending shows the waiting target and stop loss. Executed, Rejected and Cancelled sit beside it.");
        await c.wait(2000);
        await c.tap("ot-Executed", { after: 800 });
        await c.wait(1600);
        await c.tap("ps-positions", { after: 700 }); c.step(3);
        await c.say("exit-pos", "Exit closes this position. Exit All closes everything.");
        await c.wait(2400);
        await c.tap("exit-pos", { after: 1000 });
        await c.say("ps-positions", "Position closed without leaving the chart.");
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
        await c.say("sb-Up", "Strategies grouped by market view.");
        await c.wait(2000); c.step(1);
        await c.tap("tile-BullCallSpread", { after: 1000 }); c.step(2);
        const st = M.stratStats(tab(c.s).legs, c.s.t, 1);
        await c.say("tabs", `Buy ${tab(c.s).legs[0].strike} CE, sell ${tab(c.s).legs[1].strike} CE. Net premium ${st.net.toFixed(2)}.`, { side: "left" });
        await c.wait(2600);
        await c.zoom("sbt-Editor", 1);
        await c.say(".sb-mm", `Most it can make: ${rs(st.maxProfit)}. Most it can lose: ${rs(Math.abs(st.maxLoss))}.`);
        await c.wait(2800);
        await c.say(".sb-kv", `Breakeven ${st.breakeven[0].toFixed(2)}. Funds needed ${rs(st.funds)}.`);
        await c.wait(2600); c.step(3);
        await c.tap("sbt-Payoff", { after: 900 });
        await c.say("payoff", "Green: profit zone at expiry. Red: loss zone. The purple curve is today.");
        await c.wait(2600);
        await c.slide("sb-target-slider", "sbTargetSet", null, Math.round(S0() + 150));
        await c.say("payoff", "Move the NIFTY target. Today and Expiry P&L update.");
        await c.wait(2400); c.step(4);
        await c.tap("proceed", { after: 1000 });
        await c.say("tab-basket", "Proceed opens the legs as a basket, ready to review.", { side: "left" });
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
        await c.say("finder-views", "Start with your view of NIFTY.");
        await c.wait(2000); c.step(1);
        const r = finderResults(c.s, "Up", tab(c.s).sort)[0];
        await c.say("fd-card-0", `"Choose this if you think" ${r.think.replace("NIFTY", "NIFTY")}.`);
        await c.wait(2800); c.step(2);
        await c.tap("fd-sort", { after: 800 });
        await c.tap("fs-rr", { after: 500 });
        await c.tap("fs-apply", { after: 900 });
        await c.say("fd-card-0", "Ranked by reward to risk.");
        await c.wait(2000);
        await c.tap("fv-Neutral", { after: 900 });
        await c.say("fd-card-0", "Neutral view: range strategies, with the range they need.");
        await c.wait(2600); c.step(3);
        await c.tap("fd-open-0", { after: 1000 });
        await c.say("tabs", "Opened in Strategy builder with the legs filled in.", { side: "left" });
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
        await c.say("oc-strategy", "Strategy on: tapping a price adds a leg.");
        await c.wait(2000); c.step(1);
        await c.tap(`ce-${a}`, { after: 800 });
        await c.say("leg-buy", "Choose lots, then Buy or Sell.");
        await c.wait(1600);
        await c.tap("leg-buy", { after: 800 }); c.step(2);
        await c.tap(`ce-${a + 200}`, { after: 700 });
        await c.tap("leg-sell", { after: 900 });
        await c.say(`row-${a}`, "B and S mark the legs on the chain.");
        await c.wait(2200); c.step(3);
        await c.tap("oc-basket", { after: 1000 });
        await c.say("tab-basket", "Both legs land in the basket.", { side: "left" });
        await c.wait(2000);
      } },
      { kind: "demo", label: "Open a strike on the chart", setup: (s) => { tm(s); addTab(s, { type: "chain", exp: 1, strategy: false, legs: [] }); }, run: async (c) => {
        const a = ATM(); c.step(4);
        await c.say("oc-strategy", "Strategy off: a tap opens the strike in a tool.");
        await c.wait(2000);
        await c.tap(`ce-${a + 50}`, { after: 800 });
        await c.say("openin-scalper", "Open in Scalper for the chart, or Grot for a ladder.");
        await c.wait(2200);
        await c.tap("openin-scalper", { after: 1100 });
        await c.say("tab-scalper", "That strike, on the chart, ready to trade.", { side: "left" });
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
        await c.say("bk-leg-0", "Each leg: side, contract, LTP, Market or Limit, quantity.");
        await c.wait(2400); c.step(1);
        await c.say("place-all", `Required ${rs(basketRequired(c.s, tab(c.s)))} against Available ${rs(c.s.funds)}.`);
        await c.wait(2400);
        await c.tap("bk-plus-0", { after: 300 }); await c.tap("bk-plus-1", { after: 900 });
        await c.say("bk-warn", "Two lots need more than Available. The warning appears before you place.");
        await c.wait(2800);
        await c.tap("bk-minus-0", { after: 300 }); await c.tap("bk-minus-1", { after: 900 }); c.step(2);
        await c.tap("place-all", { after: 1200 });
        await c.tap("tab-scalper", { after: 600 });
        await c.tap("positions", { after: 900 });
        await c.say("pos-row", "Both legs placed together and showing in Positions.");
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
        await c.say("grot-buy", "Buy scaling buys as price falls. Sell scaling does the reverse.");
        await c.wait(2400); c.step(1);
        const g = tab(c.s);
        await c.say("grot-start", `Start Price ${g.start.toFixed(2)}: the first buy.`);
        await c.wait(2200);
        await c.say("grot-step", `Step ${g.step.toFixed(2)}: buy ${g.qty} more every ${g.step} points lower.`);
        await c.wait(2400);
        await c.say("grot-sq", `Square Off ${g.sq.toFixed(2)}: sell each piece ${g.sq} points above its own entry.`);
        await c.wait(2600);
      } },
      { kind: "demo", label: "Watch the ladder", setup: grotSetup, run: async (c) => {
        c.step(2);
        await c.tap("grot-start-btn", { after: 600 });
        c.step(3);
        await c.say("ladder", "Price falls. Each step down, Grot buys one more lot.");
        await c.wait(9000);
        await c.say("ladder", "Price bounces. Each lot sells at its own square-off price.");
        await c.wait(10000);
        await c.say("grot-info", "Grot Pos and Grot P&L cover this session only.", { side: "left" });
        await c.wait(2600);
      } },
      { kind: "try", setup: grotSetup, prompt: "Change the Step, then tap Start Buy Scaling.", check: (s) => { const g = tab(s); return g.type === "grot" && g.step !== 5 && g.fills.length > 0; }, success: "Your ladder ran with your step size." },
    ],
  },
];

export const END = {
  id: "end", title: "What to tell a customer",
};
