# Trader Mode App guide: narrative storyboard

## Thesis

A trader's day breaks into small jobs: read the market, pick a contract, protect it, place it, watch it, get out. Most apps put each job on a different screen. Trader Mode keeps them on one.

Central question on every chapter: **what can the customer do here, and why is that useful?**

## Scenario

One illustrative trader, one illustrative morning. NIFTY is around 25,750. The trader thinks NIFTY may rise today.

- Chapters 1 to 6 follow that trader through one call option trade: enter, read, pick, protect, place, manage.
- Chapter 7 shows the same view expressed as a capped-risk spread (Strategy builder), then chapter 8 lets the App suggest the strategy (Finder).
- Chapter 9 starts from the option chain, the screen many customers already know, and shows the two exits from it: a basket, or a chart.
- Chapter 10 places the basket.
- Chapter 11 is a different style of trader: one who buys in steps. Grot gets its own example and a ladder animation.

All prices are illustrative and generated from fixed seeds. Expiries are computed from the viewer's date, so no expired contract ever appears.

## Opening: hero reveal (about 12 seconds, skippable)

1. Black text on white: "Chart here. Order there. Positions somewhere else." Three small screen outlines appear and a tap counter ticks up.
2. The three outlines slide into one phone. The Trader Mode screen comes into focus.
3. Promise: "Trader Mode. Chart, contract, order, target, stop loss and positions on one screen."
4. Button: "Start the guide". Lands on chapter 1.

Every claim in the promise is verified in the App (see `feature-inventory.md`).

## Chapters

Built order and numbering: see `coverage-map.md`. Rising Fast was added as chapter 2 after review on 7 Dec, and Auto TG / SL became the flagship (chapter 8). The table below keeps the original planning numbers.

Each chapter has the same seven beats: The moment, The friction, The feature, The demonstration (one or more scenes), The benefit, Try it, Branch note (presenter drawer).

| # | Chapter | Moment | Friction | Demonstration | Benefit on slide | Try it |
|---|---|---|---|---|---|---|
| 1 | Enter Trader Mode | Customer opens the F&O tab to trade | Trading tools are spread across the app | F&O tab, "Trade from the Chart" card, tap Enter Trader Mode, workspace opens; + shows the six tools; kebab shows open tabs | One tap from F&O home to every trading tool | Open Trader Mode from the card |
| 2 | Read the market: dual chart | Trader wants to know if NIFTY is rising | Option chart alone hides the index | Split shows option above, NIFTY below; collapse drawer gives full chart; Trade pill brings it back | See the contract and the index move together | Toggle single and dual chart |
| 3 | Switch the instrument: CE, PE, FUT, Spot | Trader wants the put, or the future | Rebuilding a contract by search | Tap PE, FUT, Spot; Spot disables Buy and Sell | One tap changes the instrument, same strike | Switch to PE, then back |
| 4 | Pick the contract: strike and expiry | ATM looks costly, trader wants one strike higher | Typing strikes and expiries | `>` moves 25,750 to 25,800; tab, chart, Buy amount, TG/SL lines update; expiry sheet | Change strike or expiry without leaving the chart | Step to the 25,800 strike |
| 5 | Protect first: Default TG / SL | Trader wants every trade to carry an exit | Forgetting to set a stop loss | Chip opens sheet; Percent or Points; sliders; preview Buy or Sell; Save; chip and chart lines update | Every new order carries a target and a stop loss | Set target 10 %, stop loss 5 %, save |
| 6 | Place the order | Trader is ready | Not knowing cost; wrong product; tapping by accident | Mkt / Lmt with LIMIT line; Delivery / Intraday; lots; Buy shows amount; 1-Click Off shows Confirm Buy with bracket TG and SL | Cost, product and exits are visible before the tap | Place a simulated order |
| 6b | Not enough funds | Order is bigger than funds | Rejected order, lost moment | Not Enough Margin sheet: affordable quantity or Add Funds | Continue with what you can afford, or add funds in one tap | Choose the affordable quantity |
| 7 | Manage on the chart | Order filled | Watching P&L elsewhere; editing exits | Position line with P&L, TARGET and SL bracket lines with expected profit and loss, drag target, Contract P&L ticks | P&L and exits live on the chart | Drag the target line |
| 8 | Positions and Orders | Trader wants out | Going to Portfolio to exit | Positions sheet grouped F&O, Equity, MCX; Exit; Orders with Pending, Executed, Rejected, Cancelled | Exit without leaving Trader Mode | Exit the simulated position |
| 9 | Strategy builder | Trader wants the same view with capped risk | Not knowing the worst case | Ready-made by view; Bull Call Spread; editor numbers; Payoff; target slider; Proceed | Max profit, max loss, breakeven, funds and odds before ordering | Move the NIFTY target and watch P&L |
| 10 | Strategy finder | Trader has a view but no strategy | Too many strategies to compare | Up; ranked cards with probability, max profit, max loss, funds; Sort; open in builder | Strategies ranked for the view, trade-off shown | Change view to Neutral |
| 11 | Option chain | Customer starts from the chain | Building legs one by one | Chain; settings; Strategy on: tap strike, Buy or Sell leg, B and S marks, Open Basket; Strategy off: Open in Scalper or Grot | Build a basket from the chain, or jump to the chart | Add two legs |
| 12 | Basket order | Legs ready | Placing legs separately | Basket review; Available vs Required; insufficient funds banner; Place All | Review every leg and the total needed, place together | Raise lots and watch Required |
| 13 | Grot: auto-trader ladder | Trader likes to buy in steps | Placing and booking each step by hand | Configuration; Start Buy Scaling; animated ladder: price falls, rungs fill every 5 points, price rises, each rung books 5 points | Grot places and books each step for you, by your rules | Change Step and see the ladder redraw |
| End | What to say to a customer | | | One-line script per chapter, risk statement | | |

## Motion language

- The phone persists across scenes. Only the screen inside it changes.
- A pointer travels to the exact centre of each control, presses, then the App responds. The caption arrives after the response.
- Sheets rise from the bottom (300 ms). Scene changes cross-fade text (600 to 800 ms).
- Zoom: the stage scales into the active area for detail beats (chart lines, drawer row), then returns.
- One callout at a time, placed beside its control, removed before the next.
