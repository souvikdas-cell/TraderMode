# Trader Mode App feature inventory

## Inspection record

| Item | Value |
|---|---|
| App | Choice FinX Android, version 9.8.2.261115 (versionCode 706) |
| Device | Android emulator, API 35, 1080 x 2400 |
| Inspected | Monday 7 December 2026, 09:58 to 11:00 IST, market open |
| Account | Live client account, F&O enabled, small available balance |
| Order safety | No order was placed by Claude. 1-Click was switched on once to observe it and switched off immediately. No TG/SL default was saved. The user placed one intraday equity order (see `verification.md`). |
| Earlier evidence | 18 September 2026 in-app screenshots supplied by the product owner (`Codex/Artifacts/fno-dashboard-walkthrough-concept/assets/live/batch-01` and `batch-02`) |
| Reference deck | "Finx - Walkthrough Ppt May 2024 (1).pptx" in Drive, now carrying the September F&O dashboard and Trader Mode slides. Used for coverage and pacing only. |

Evidence codes: **E-xx** = emulator screenshot 7 Dec 2026 (`evidence/emulator/xx-*.png`, kept in the workspace, not in the public repo because they show account details). **S1-xx / S2-xx** = September batch 01 / 02 screenshot.

Availability values: **Verified** = seen working in the App on 7 Dec 2026. **Verified (Sep)** = seen in September in-app screenshots, current behaviour not re-observed. **Prototype only**. **Unresolved**.

## Entry

| Feature | Where | What the user can do | Problem it addresses | Practical benefit | Prerequisites / limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Trade from the Chart card | F&O tab, below Funds | Tap "Enter Trader Mode" | Charts and orders live on different screens | One tap from the F&O home into the trading workspace | Logged in | E-02, E-03 | Verified |
| Tabbed workspace | Tab strip under "Trader Mode" | Keep several tools open as tabs, close with x, switch by tapping | Re-finding contracts and strategies after every switch | Each tool keeps its state while you move between them | Tabs persist between visits | E-03, E-10 | Verified |
| Open tabs list | Kebab (three dots) beside + | See all open tabs with tool type, switch or close | Tab strip overflows on a phone | Every open tool is one tap away | None | E-38 | Verified |
| New tab tool picker | Blue + | Pick Scalper, Strategy builder, Strategy finder, Option chain, Basket order or Grot | Tools are scattered across the app | Every trading tool starts from one menu | None | E-15, S1-10 | Verified |
| Add chart | + then Scalper | Quick buttons NIFTY, SENSEX, BANKNIFTY, FINNIFTY, or search any instrument | Finding the instrument | Index charts in one tap; stocks and other instruments by search | September build showed a plain "Pick underlying" search instead | E-60, S1-09 | Verified |

## Scalper (trade from the chart)

| Feature | Where | What the user can do | Problem | Benefit | Prerequisites / limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Dual chart | Split button in trade drawer | Option chart on top, index (spot) chart below; toggle to one chart | Option price alone hides what the index is doing | See the contract and the index move together | Default on in this account | E-05, E-50, S1-07 | Verified |
| CE / PE / FUT / Spot switch | Chip on the chart | Switch the chart and order panel between call, put, future and spot of the same strike | Rebuilding the contract by search | One tap changes the instrument | Spot is view only: Buy and Sell are disabled | E-03, E-04, S1-06 | Verified |
| Strike stepper | `<` contract `>` in drawer | Move one strike up or down | Typing strikes | Chart, tab name, Buy amount and TG/SL lines all update to the new strike | NIFTY step 50 | E-05, E-06 | Verified |
| Expiry selector | Expiry chip in drawer | "Select expiry, NIFTY, weekly & monthly" chips | Wrong expiry selection | All listed expiries in one row | Dates come from exchange calendar | E-07 | Verified |
| Product | Delivery / Intraday toggle | Choose carry-forward or intraday | Product mistakes | Visible before every order | App shows Delivery / Intraday, not NRML / MIS | E-48, E-59 | Verified |
| Order type | Mkt / Lmt | Market, or Limit with a price stepper; a LIMIT line appears on the chart | Setting a price blind | Limit price is seen against the candles | None | E-48, E-50 | Verified |
| Quantity in lots | Qty stepper | Step by lot, shows "(1 lot)" | Lot-size errors | Quantity is always a valid lot multiple | NIFTY lot 65 in this build | E-05 | Verified |
| Buy / Sell with amount | Bottom of drawer | Buy shows premium value for the qty, Sell shows margin needed | Not knowing cost before tapping | Cost is on the button | Buy green, Sell red in App | E-05, E-06 | Verified |
| Available funds | "Avail" in drawer | See funds while ordering | Leaving to check funds | No screen change needed | None | E-05 | Verified |
| 1-Click | 1-Click Off / On | Off: Buy and Sell go through a review. On: they place immediately | Speed vs safety | Trader chooses | Switches instantly, no confirmation | E-57, E-58 | Verified |
| Refresh | Circular arrows in drawer | Reloads chart, prices and margin | Stale data | Fresh numbers without leaving | Meaning confirmed by the product owner 7 Dec | E-49 | Verified |
| Collapse drawer | Chevron above drawer | Hide the drawer, chart gets the full height, a "Trade" pill brings it back | Small screen | Full chart when analysing | None | E-51, S1-07 | Verified |
| Default TG / SL | TG % SL % chip | Auto TG/SL on or off, Percent or Points, target 0.5 to 50 %, stop loss 0.5 to 30 % (points 0.05 to 500, 0.05 tick), preview for Buy or Sell, Save | Forgetting protection | Every new order carries a target and a stop loss, applies to this tab and every new one | Long-press Buy or Sell previews that side (tip in sheet, not exercised) | E-11, E-12, S1-08 | Verified |
| Target and Stop Loss preview lines | On the chart | Dashed Target and Stop Loss lines with price and % before ordering | Not seeing where the exit sits | Exit levels are visible before entry | Follows the current LTP | E-05, E-06 | Verified |
| Live position line | On chart after order | Position line with qty and P&L, reverse and x controls | Tracking P&L on another screen | P&L is on the chart | Requires an executed order | S2-01, E-62 (7 Dec) | Verified |
| Bracket target and SL lines | On chart after order | TARGET and SL lines with expected profit and loss, edit and cancel buttons, draggable handle | Managing exits separately | Exit orders are managed on the chart | Requires an executed order | S2-01, E-62 | Verified |
| Not Enough Margin | After Buy beyond funds | Shows the quantity your margin allows, "Buy N Shares" or "Add Funds" | Rejected orders | Continue with what you can afford, or fund | Requires a Buy beyond margin | S2-02, E-72 | Verified |
| Contract P&L | Drawer top left | P&L of the open contract | Mixing P&L across holdings | Per-contract P&L | None | E-05 | Verified |
| Positions and Orders sheet | Positions button | Positions grouped F&O, Equity, MCX with Exit per row and Exit All; Orders with Pending, Executed, Rejected, Cancelled | Leaving to Portfolio | Monitor and exit inside Trader Mode | Exit All shows when positions exist | E-13, E-14, S2-03 | Verified |
| Chart tools | Toolbar | Interval 1 minute to 1 month, chart type, indicators, templates, Dark, undo, redo, settings, full screen, drawing tools, price scale menu | Needing another charting app | Full charting toolkit in the same screen | TradingView-based | E-52 to E-56 | Verified |

## Strategy builder

| Feature | Where | What | Problem | Benefit | Limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Ready-made strategies | + then Strategy builder | Up, Down, Neutral, Other, Saved; index and expiry selectors; Up has 10 templates (Buy Call to Long Synthetic Future) | Building multi-leg trades from scratch | Pick a view, get the legs | Thumbnails render on device; emulator showed placeholders | E-30, S2-05 | Verified |
| Editor | Strategy tab | Legs with B/S, delete, expand; Lots; Clear All; Net Premium; Save / Save As; Max Profit, Max Loss, Risk/Reward, Breakeven, Funds Needed, Probability of Profit | Not knowing worst case | Full risk picture before ordering | Bull Call Spread figures reconcile: 121.20 - 40.65 = 80.55 net, max loss 80.55 x 65 = 5,235.75, max profit (200 - 80.55) x 65 = 7,764.25, breakeven 25,830.55 | E-31 | Verified |
| Summary, Payoff, P&L, Greeks | Strategy tabs | Payoff chart today vs expiry with OI bars; NIFTY Target and Target Date sliders; per-leg P&L; Greeks per leg | Guessing outcomes | See P&L at any target level and date | Strategy tab rendered blank in the emulator | E-32 to E-36 | Verified |
| Proceed to basket | Proceed | Opens Basket tab with the legs | Re-entering legs | One tap to the order | None | E-37 | Verified |

## Strategy finder

| Feature | Where | What | Problem | Benefit | Limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Finder | + then Strategy finder | Up, Down, Neutral, Other; Instrument, Expiry, Strike; ranked cards with Profit Probability, "Choose this if you think...", Max Profit, Max Loss, Funds Needed | Not knowing which strategy fits a view | Strategies ranked for your view with the trade-off shown | Works for NIFTY and MCX (Crude Oil Mini seen) | E-39, S2-09 | Verified |
| Sort | Sort | Max Profit, Max Loss, Funds Required, Reward/Risk, Probability of Profit; High to Low or Low to High | Comparing manually | Rank by what matters to you | None | E-40 | Verified |
| Open result | Card chevron | Opens the strategy in Strategy builder with legs filled | Rebuilding | Straight to the risk view | None | E-41 | Verified |

## Option chain

| Feature | Where | What | Problem | Benefit | Limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Chain | + then Option chain | Pick underlying, expiry chip; Calls OI, LTP; Strike, IV; Puts LTP, OI; spot pill | Reading a chain on a phone | Compact chain around ATM | None | E-42, E-43 | Verified |
| Chain settings | Gear | Strikes per side 10, 20, 25, All; columns OI Chg %, OI Chg, OI, LTP; Greeks Delta, Gamma, Theta, Vega | Fixed columns | Choose what you see | None | E-45 | Verified |
| Strategy on: build legs | Strategy toggle on, tap a strike | Sheet with contract, LTP, IV, Lots, Buy, Sell; legs marked B / S; Clear; Open Basket (n) | Building spreads leg by leg elsewhere | Build a multi-leg basket from the chain | Buy / Sell here add legs; not pressed on 7 Dec | E-44, S2-06 | Verified (sheet) / Verified (Sep) for legs |
| Strategy off: open in tool | Toggle off, tap a strike | "Open in" Scalper or Grot | Hand-off between tools | Go from chain to chart or ladder in one tap | None | E-46, E-47 | Verified |

## Basket order

| Feature | Where | What | Problem | Benefit | Limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Basket | + then Basket order, or Proceed, or Open Basket | Place Order: Delivery / Market for all; per leg Buy/Sell, contract, LTP, Market/Limit, price, qty; + Add legs; Available vs Required; insufficient funds banner; Place All | Placing legs one by one | All legs reviewed and placed together | Insufficient funds banner when Required exceeds Available | E-37, S2-07 | Verified |

## Grot (auto-trader ladder)

| Feature | Where | What | Problem | Benefit | Limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| New grot | + then Grot, or chain "Open in Grot" | Quick index or search; choose expiry, strike, Call/Put; Open grot | Setting up a scaling trade manually | Contract picked in one sheet | None | E-16, E-17 | Verified |
| Configuration | Grot tab | Buy or Sell; instrument (Change, Update Instrument); Product; Per Trade Qty (lots); Start Price; Step; Square Off; Min step INR 1.00; Start Buy / Sell Scaling | Placing and booking ladder orders by hand | Grot places an order at the start price and at every step against you, and books each one at the square-off distance | Logic confirmed by the product owner 7 Dec: Buy 65 at 116.30, 65 more at each 5-point drop, each lot sold 5 points above its entry | E-19 | Verified (config) / Start not pressed |
| Price ladder | Collapse configuration | BUY, BIDS, PRICE, OFFERS, SELL ladder with live depth | Not seeing where orders sit | Ladder shows price levels and depth | Tapping ladder cells may place orders; not tapped | E-27, E-28 | Verified |
| Session-only P&L | Grot Pos, Grot P&L, info | Position and P&L for this grot session only; note that broker position may differ | Confusing grot P&L with total P&L | Clear scope | "Grot is now self-contained" notice | E-18, E-22 | Verified |
| Positions from Grot | Briefcase icon | Same Positions and Orders sheet | Leaving Grot | Monitor without leaving | None | E-29 | Verified |

## Conflicts and observations

| Topic | Finding | Resolution |
|---|---|---|
| Strategy thumbnails | Emulator showed broken image placeholders | Product owner: thumbnails render on device. Guide draws its own payoff thumbnails. |
| Greeks total | Bull Call Spread Total Greeks shows Delta 0.76 = 0.52 + 0.24. A sold call should subtract (expected about 0.28). Theta and Vega also look added. | Reported to the product owner as a possible defect. Guide does not show the totals row. |
| Strategy tab | Blank in emulator | Not used in the guide. |
| Add chart sheet | September: "Pick underlying" search. December: "Add chart" with quick index buttons plus search. | Guide uses December. |
| Toolbar | September had a lightning-search icon; December has settings and full screen | Guide uses December. |
| Morning Movers / Rising Fast | Not on the emulator account's F&O tab on 7 Dec; live on the product owner's phone as "Mid Day Movers" | Covered in chapter 2 from the 7 Dec screenshots. |
| Grot tooltips | Field info icons did not open on the emulator | Logic confirmed by the product owner. |

## Kept out of the App guide

| Item | Reason |
|---|---|
| Web Trader Mode features | Web phase comes later |
| Long-press preview of Buy/Sell levels | Tip text seen, behaviour not exercised (risk of order) |
| Grot running state, live ladder fills | Start Scaling not pressed. Ladder chapter is an illustration built from the confirmed rules and labelled as such. |

## Added after the first pass (7 Dec 2026)

| Feature | Where | What | Problem | Benefit | Limits | Evidence | Availability |
|---|---|---|---|---|---|---|---|
| Rising Fast (Movers card) | F&O tab, directly under Trade from the Chart | Title by time of day (Morning / Mid Day / Closing Hour Movers); Live dot and refresh countdown ring; Nifty / Sensex pills; Last 5 Min index move; five rows of OPTION, 5 min sparkline and %, LTP with day change; tap a row to open that option in Trader Mode | Finding which option is moving now | Moving options listed and one tap from the chart | Refresh every 15 s, MCX after 4 PM, F&O activation flow for non-activated accounts, row opens Scalper on the exact contract: from the Rising Fast QA review. Card not shown on the emulator account on 7 Dec. | product owner's phone screenshots 7 Dec 2026 11:32 ("Mid Day Movers", Nifty and Sensex); S2-04 ("Morning Movers", 18 Sep) | Verified (card, 7 Dec screenshots) / row tap per spec |
| Dark / Light workspace | Scalper toolbar, Dark button | Switches tabs, toolbar, charts and trade panel to dark; button then reads Light | Glare in long sessions | One tap theme for the whole workspace | Header bar stays light | E-77 | Verified |
| Modify order (bracket pencil) | Pencil on a TARGET or SL line | Sheet "Modify order, <instrument> · SL · BRACKET": Quantity and New price (from old price), Cancel / Confirm | Editing exits elsewhere | Change an exit from the chart | Confirm not pressed on the live order | E-75, E-76 | Verified (sheet) |
| Bracket orders placed with Buy | Orders tab after a Buy with Auto TG / SL | Entry Executed; target as pending Limit and stop loss as pending SL, both sell orders; Cancel All | Exit orders forgotten | One tap, three orders | Live 1-share equity order placed by the product owner, 7 Dec | E-62, E-67, E-68 | Verified |
| Not Enough Margin and Deposit prefill | Buy beyond funds | "Your available margin is enough to buy N shares", Buy N Shares / Add Funds; Deposit opens with the exact shortfall prefilled | Rejected orders | Continue or fund the gap | Check runs before any order is sent (event scalper_margin_short) | E-72, E-73 | Verified |
| Line drag | TARGET / SL line handle | Drag to move the exit | | | Emulator touch could not drag; the product owner confirms the feature exists | the product owner 7 Dec | Verified by owner |
