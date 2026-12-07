# Trader Mode App guide

Interactive branch guide to Choice FinX Trader Mode on the App. Every feature is a chapter with the moment, the friction, a live simulation, the benefit, a "Try it" task and a branch note.

- `index.html`: the presentation (16:9 stage on desktop, stacked layout on phones).
- `print.html`: printable guide with every chapter's steps, benefit and customer line.
- Direct links: `index.html#<chapter-id>` (for example `#auto-tgsl`, `#rising-fast`, `#grot`). Add `/1`, `/2` for a later scene.

## Controls

Arrows move, Space plays or pauses, R replays the chapter, Home restarts, 1 to 9 jump to a chapter, N opens the branch note, F goes full screen. Tapping the phone pauses autoplay; Play resumes. The half-moon button turns on reduced motion (also follows the system setting).

## Structure

| Path | What |
|---|---|
| `js/content.js` | Chapter copy, steps, benefits, notes and scene scripts |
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

## Narration

English and Hindi, one speaker in two voices: Kokoro-82M `hf_beta` (Apache 2.0). **Natural** (default) is the clean take (`assets/audio/v1`, `v1hi`); **Cyborg** adds the semi-robotic "C2" treatment baked in by ffmpeg (`c2`, `c2-hi`). Same script, pronunciation and timing in both. The start screen sets language and voice; the bar below switches either mid-guide. The viewer picks the language on the start screen; the EN / हिंदी button in the control bar switches mid-guide.

- Scripts: `narration/chapters.json` (English) and `narration/hi.json` (Hindi). Track key = `<chapter id>-<scene index>`. Demo lines are `s1..sN`, one per on-screen callout, in order: a callout appears as its line starts and the voice waits for the scene (it never runs ahead).
- Delivery: a breath between sentences, extra room between lines, speed 0.88. English T and D are said the Indian way (hard ट and ड, `hard_td: r1`); Hindi words keep their own sounds. Hindi is everyday Hinglish: product and trading terms in Latin, numbers as Hindi words.
- Audio: `assets/audio/c2` and `assets/audio/c2-hi` (MP3 plus a timing JSON per track). Intro sound: `assets/audio/sfx/intro-c.mp3` ("Neural link"), synthesised, no samples.
- Generating: audio is built on GitHub Actions on the `narration` branch (`.github/workflows/narration.yml`). Put the steps in `narration/ACTIVE` (for example `chapters.json hi.json bake`), push to `narration`, then copy `assets/audio/c2*` into `main`. Main never runs the workflow.

## Content rules

Plain English, no em dashes, no unsupported claims. Every feature in the guide is verified in the App or flagged in `docs/verification.md`. All prices are simulated.

## Evals

Open `index.html?evals` in a desktop browser window and keep it visible. The suite drives every scene and checks the bug classes found in review: one story layer after any navigation (including rapid forward, rapid back and back-and-forth), no stale bottom sheet, story text fits, at most 45 words per scene, callouts at most 9 words and never over the phone or the story, focus rings inside the phone, no clipped labels in the phone, no dead controls, no missing demo targets or console errors, the intro's Skip button clear of other elements, no em dashes in guide copy. Voice checks: the voice belongs to the scene on screen after any navigation, it plays on Play, Next, Previous and the arrow keys, pauses and resumes, survives fast next-then-back with real audio starts, finishes even when the audio stops a hair short of its rounded length, and Play flows from chapter to chapter and into the wrap-up. Restart shows the boot screen, then a clean, centred start screen. Real-audio flow (`index.html?evals=flow`): plays the actual MP3s muted and at 3x through every scene in English and Hindi, checks every file matches its timing file, and flags any scene that stops moving with the reason. Run it after every narration change; bump `AUDIO_V` in `js/main.js` whenever audio is regenerated. A panel lists failures; `window.__evalReport` has every result.

## Visual direction

Light Cyberpunk x Choice FinX: white canvas, Onest throughout, oversized uppercase headlines, small spaced technical labels that each mark something real (chapter index, active product region, callout step), thin rules and corner brackets, tabular numerals. Saturated colour stays under about 5 % of the canvas. The intro's Exploded Terminal splits the real Scalper screen into its three regions as shallow planes, then locks them into the phone. It is a presentation device: the App itself is flat. On phones and with reduced motion the planes assemble flat. The App UI inside the phone keeps the App's own styles.
