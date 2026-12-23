# Trader Mode App guide

Interactive guide to Choice FinX Trader Mode on the App. Every feature is a chapter with the moment, the friction, a live simulation and the benefit. The last slide gives the Product team address for queries.

- `index.html`: the presentation (16:9 stage on desktop, one screen without page scroll on phones, `css/mobile.css`).
- `print.html`: the training deck PDF from `assets/docs/`.
- Direct links: `index.html#<chapter-id>` (for example `#auto-tgsl`, `#rising-fast`, `#grot`). Add `/1`, `/2` for a later scene.

## Controls

Arrows move, Space plays or pauses, R replays the chapter, Home restarts, 1 to 9 jump to a chapter, F goes full screen. Tapping the phone pauses autoplay; Play resumes. The half-moon button turns on reduced motion (also follows the system setting).

## Structure

| Path | What |
|---|---|
| `js/content.js` | Chapter copy, steps, benefits and scene scripts |
| `js/director.js` | Timeline: pointer, taps, callouts, zoom, pause and cancel |
| `js/sim.js` | Deterministic market, option pricing, expiries, strategies, Rising Fast, Grot ladder |
| `js/store.js` | Simulation state and every action (shared by demos and viewer taps) |
| `js/ui.js`, `js/chart.js`, `js/visuals.js` | Phone UI, chart, payoff and ladder rendering |
| `js/main.js` | Player: sequencing, controls, routing, hero and revolve |
| `css/guide.css`, `css/phone.css` | Presentation chrome and the App UI |
| `assets/` | Onest font and brand marks (local) |
| `docs/` | Feature inventory, storyboard, coverage map, verification notes |

## Run locally

No build step and no dependencies. Serve the folder with any static server, for example from the workspace root:

```powershell
powershell -ExecutionPolicy Bypass -File .claude/serve.ps1 -Port 5241 -Root Projects/FinX-App/experiments/2026-12-app-21-trader-mode-guide/site
```

Then open http://localhost:5241. ES modules need http, so opening the file directly will not work.

## Deploy

Static site. On Vercel: framework preset Other, root `./`, no build command, no output directory. `vercel.json` sets clean URLs and asset caching. Every push to `main` redeploys once the repository is connected to a Vercel project.

## Captions

English and Hindi, in `assets/captions/en` and `hi`: one JSON per scene (`<chapter id>-<scene index>`) with caption text and timings. There is no spoken voice. The viewer picks the language on the start screen; the EN / हिंदी button switches mid-guide. Demo lines are `s1..sN`, one per on-screen callout, in order: a callout appears as its caption starts, and captions wait for the scene. The caption clock (`js/audio.js`) paces every scene, so edit timings there with care.

Sound effects: a short intro sound (`assets/audio/sfx/intro-c.mp3`) and soft ticks. The speaker button turns them off.

## Content rules

Plain English, no em dashes, no unsupported claims. Every feature in the guide is verified in the App or flagged in `docs/verification.md`. All prices are simulated.

## Evals

Open `index.html?evals` in a desktop browser window and keep it visible. The suite drives every scene and checks the bug classes found in review: one story layer after any navigation (including rapid forward, rapid back and back-and-forth), no stale bottom sheet, story text fits, at most 45 words per scene, callouts at most 9 words and never over the phone or the story, focus rings inside the phone, no clipped labels in the phone, no dead controls, no missing demo targets or console errors, the intro's Skip button clear of other elements, no em dashes in guide copy. Caption checks: they belong to the scene on screen after any navigation, run on Play, Next, Previous and the arrow keys, pause and resume, and Play flows from chapter to chapter and into the wrap-up. Restart shows the boot screen, then a clean, centred start screen. Full flow (`index.html?evals=flow`): every scene in English and Hindi with Play on, at 3x. Run it after every caption change. A panel lists failures; `window.__evalReport` has every result.

## Visual direction

Light Cyberpunk x Choice FinX: white canvas, Onest throughout, oversized uppercase headlines, small spaced technical labels that each mark something real (chapter index, active product region, callout step), thin rules and corner brackets, tabular numerals. Saturated colour stays under about 5 % of the canvas. The intro's Exploded Terminal splits the real Scalper screen into its three regions as shallow planes, then locks them into the phone. It is a presentation device: the App itself is flat. On phones and with reduced motion the planes assemble flat. The App UI inside the phone keeps the App's own styles.
