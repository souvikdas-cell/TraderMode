# Verification notes and open gaps

Last checked: 7 December 2026.

## What was verified in the App

See `feature-inventory.md` for every feature with its evidence. In short: all Trader Mode controls on Android 9.8.2.261115 were opened and read on the emulator, except the controls that send or change live orders. the product owner placed one live 1-share equity order so the order states could be observed: Confirm Buy with bracket, position line, TARGET and SL bracket lines, Positions (1), Orders with one Executed and two Pending (a Limit and an SL), Not Enough Margin, Deposit with the shortfall prefilled, Modify order sheet. Claude switched 1-Click on and immediately off, and switched Dark on and back to Light. No TG/SL default was saved. The test position and its pending orders were left for the product owner to exit.

## What was verified in the guide (browser, 1600 x 900 and 375 x 812)

- All 18 demo scenes run to completion with no console errors (automated pass at 8x speed, then normal-speed visual checks of chapters 1, 2, 7, 8, 10, 13 and the intro).
- Two missing demo targets found and fixed (disabled Buy on Spot, Orders entry row).
- Stale bottom sheet carried into the next scene (reported by the product owner in Finder and chapter 1): root cause was a finished sheet animation holding its end state over the reset. Fixed: sheet state now lives in inline style, animations hold no fill.
- Focus rings and leader lines re-measure their control every 50 ms and clip to the phone screen, so they stay aligned through re-renders, live prices and zoom.
- Bracket tags no longer collide with the chart title (44 px chart header band).
- Drawer layout fits a 390 px phone with no wrapping or clipped labels; SVG icons sized correctly inside flex buttons.
- Small screens: story stacks above the phone, phone scales to width, control bar fits.
- Hero to chapter 1: the phone revolves (turn away, screen swap at the half-turn, turn back).
- Autoplay pauses on the first viewer tap on the phone; Play replays an interrupted scene.
- Timeline survives a background tab (timer-based waits, animation timeouts).

## Audit against the requested skill guides

Read and applied: nutlope/hallmark, pbakaus/impeccable (animate), emilkowalski/skills (apple-design). Changes made: removed uppercase tracked labels and the kicker style, removed middle-dot meta strings in guide chrome (App UI keeps them where the App uses them), removed the arrow glued to the Start button, hero headline cut to 6 words with one supporting line, body text 16 px minimum in guide chrome, exits faster than entrances (sheets 220 ms out, 320 ms in), progress bar animates transform instead of width, callouts appear only next to their control.
Not applied: arla6ka/skills "ai-lights" could not be found (the repository now resolves to arla6ka/design.how and has no skill by that name).

## Open gaps

| Gap | Why it matters | Needed from |
|---|---|---|
| Rising Fast row tap opening Scalper on that contract is taken from the QA spec, not observed live | The chapter demonstrates it | Product owner: tap a row on a phone where the card shows and confirm |
| Exit from Positions: whether pending bracket orders cancel automatically | The simulation cancels them on exit; the guide never states it | Product owner or dev team |
| Strategy builder Total Greeks add sold-leg values (Delta 0.76 = 0.52 + 0.24 on a bull call spread) | Possible App defect; the guide shows per-leg Greeks only | Dev team |
| Chain Strategy-on Buy / Sell were not pressed live | Leg marking taken from 18 Sep screens | None needed |
| Grot running session not observed | Ladder chapter is labelled as an illustration of the confirmed rules | Optional: a recorded session |
| Rising Fast title time windows | Guide only shows "Morning Movers" at the 10:15 scenario time (matches 18 Sep 10:34 screen) | None needed |
| Simulated indices | Only NIFTY is simulated; SENSEX, BANKNIFTY, FINNIFTY buttons explain this | None needed |

## Simulation rules

- Prices are deterministic (seeded paths, Black-Scholes premiums) and labelled "Simulated prices" on every screen.
- Expiries are computed from the viewer's date: next Tuesdays strictly after today, so no expired or expiring-today contract is shown as current. Exchange holidays are not modelled.
- Lot size 65 and the Sell margin and equity margin ratios are taken from the App screens of 7 Dec 2026.
- Simulated funds are ₹50,000.

## Second review (7 Dec 2026, afternoon)

Fixed from the product owner's review: text from the previous scene stacking under the next when moving back or fast (one outgoing layer, removed on a timer); "Skip intro" overlapping the intro line; "Simulated prices" tag removed (risk statement stays in the wrap-up, printable guide and branch notes); on-screen copy cut to a headline, one line and the benefit, callouts cut to a few words. Restyled to the Light Cyberpunk x Choice FinX direction with the Exploded Terminal intro. Added an automated eval suite (`index.html?evals`). First full run: 421 of 427 checks passed; the six failures (rings measured outside the phone while a sheet slid in, a word count that included chart labels, the App's own dash placeholder) were fixed in code or in the check.
