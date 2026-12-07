# Feature to chapter coverage map

Every feature marked Verified in `feature-inventory.md` maps to a finished chapter. Chapter ids are the URL hashes (`index.html#<id>`).

| Feature (inventory) | Chapter | Demo scene | Try it |
|---|---|---|---|
| F&O tab, Trade from the Chart card | 1 `enter` | F&O tab, card, Enter Trader Mode | Open Trader Mode |
| Rising Fast (Movers card) | 2 `rising-fast` | Scroll to card, Nifty / Sensex, countdown, Last 5 Min, top row, tap opens the option | Tap any row |
| Tabbed workspace, new tab picker, open tabs list | 3 `tools` | + picker, Strategy builder tab, three-dots list | Open a Strategy finder tab |
| Dual chart, collapse drawer, chart tools, Dark / Light | 4 `dual` | Split off and on, fold panel, Trade pill, toolbar, Dark and back | Toggle split twice |
| CE / PE / FUT / Spot (Spot disables trading) | 5 `switch` | PE, FUT, Spot with disabled Buy / Sell, back to CE | PE then Spot |
| Strike stepper, expiry selector, Buy amount | 6 `contract` | › strike, Buy amount, tab name, expiry sheet | Step two strikes up |
| Mkt / Lmt with LIMIT line, Delivery / Intraday, lots, 1-Click | 7 `order` | Lmt, tick steps, Intraday, 2 lots, 1-Click explained | Raise a limit price |
| **Auto TG / SL (Default TG / SL), preview lines, bracket on confirm, pending Limit + SL** | **8 `auto-tgsl` (Flagship)** | Preview lines, sheet, sliders to 10 % / 5 %, Points note, Save; Buy, Confirm with bracket, TARGET and SL lines, Orders shows Limit and SL pending | Set, save, buy |
| Not Enough Margin, Buy N Shares, Add Funds to Deposit with shortfall | 9 `margin` | Equity Buy beyond funds, sheet, Add Funds, Deposit prefilled | Continue with affordable quantity |
| Position line, bracket lines, drag, pencil Modify order, Contract P&L | 10 `manage` | Live clock, line callouts, drag target, Modify SL, Contract P&L | Drag the target line |
| Positions and Orders sheet, Exit, Exit All | 11 `positions` | Grouped positions, Orders tabs, Exit | Exit the position |
| Strategy builder | 12 `builder` | Bull Call Spread, max profit / loss, breakeven, funds, Payoff, slider, Proceed to Basket | Payoff + move target |
| Strategy finder | 13 `finder` | Card read, Sort by reward / risk, Neutral, open in builder | Down + open top strategy |
| Option chain: legs and basket; Open in Scalper / Grot; settings | 14 `chain` | Two scenes: build basket; open strike in Scalper | Two legs + Open Basket |
| Basket order | 15 `basket` | Lots up to trigger warning, back down, Place All, Positions | Trigger the warning |
| Grot auto-trader | 16 `grot` | Two scenes: rules; animated ladder with the large ladder visual | Change Step + Start |

Supporting coverage: hero (promise built only from verified features, revolve into chapter 1); wrap-up (one customer line per chapter plus the risk statement); `print.html` (where, moment, friction, feature, steps, benefit, customer line and branch note per chapter).

Not covered, by design: Web Trader Mode; Buy / Sell long-press preview; the position-line reverse button; live Grot sessions (illustrated from the confirmed rules only); SENSEX, BANKNIFTY and FINNIFTY simulations (buttons explain this).
