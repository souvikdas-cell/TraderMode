# Three intro sound concepts for the opening, each mixed under the C2 cyborg voice for review.
# Every bed is synthesised here (no samples, no licences). Nothing sits on "FinX" or "Trader Mode":
# each concept lands before the first word, then stays clean or drops to a faint bed.
# Outputs: assets/audio/snippets/intro-<a|b|c>.mp3 (with voice) and assets/audio/sfx/intro-<a|b|c>.mp3 (bed only, for the site).
import json, os, subprocess
import numpy as np
import soundfile as sf
from voicefx import cyborg

SR = 48000
OUT, SFX = "assets/audio/snippets", "assets/audio/sfx"
os.makedirs(SFX, exist_ok=True)
meta = json.load(open(f"{OUT}/f1/snip.json"))
cue = {c["id"]: c for c in meta["cues"]}
FIRST = cue["l1"]["start"]                 # first word, 1.8 s
LEN = cue["tm"]["end"] + 1.5               # stop after "Trader Mode" settles
N = int(SR * LEN)
t = np.arange(N) / SR
rng = np.random.default_rng(7)

def at(t0, dur):
    """Index window and local time for an event starting at t0 seconds."""
    a, b = int(t0 * SR), min(N, int((t0 + dur) * SR))
    return slice(a, b), np.arange(b - a) / SR

def fade(x, ms_in=4, ms_out=20):
    i, o = int(SR * ms_in / 1000), int(SR * ms_out / 1000)
    sh = (slice(None), None) if x.ndim == 2 else (slice(None),)
    if i: x[:i] *= np.linspace(0, 1, i)[sh]
    if o: x[-o:] *= np.linspace(1, 0, o)[sh]
    return x

def pan(x, p):  # p -1 left .. 1 right, equal power
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)

def lowpass_sweep(x, f0, f1):
    y, z = np.empty_like(x), 0.0
    fc = f0 * (f1 / f0) ** np.linspace(0, 1, len(x))
    k = 1 - np.exp(-2 * np.pi * fc / SR)
    for n in range(len(x)):
        z += k[n] * (x[n] - z); y[n] = z
    return y

def sub(t0, f0, f1, amp, dec, dur=0.9):
    s, lt = at(t0, dur)
    ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (lt / dur)) / SR
    return s, fade(np.sin(ph) * amp * np.exp(-lt * dec), 5, 40)

def bell(t0, f, amp, dec=5.0, dur=1.2):
    s, lt = at(t0, dur)
    return s, fade(np.sin(2 * np.pi * f * lt + 1.2 * np.sin(2 * np.pi * 2 * f * lt) * np.exp(-lt * 6)) * amp * np.exp(-lt * dec), 2, 60)

# ---------- A. Boot sequence: data chirps speed up, a filtered rush rises, a soft power-on lands before "Welcome" ----------
def concept_a():
    L = np.zeros((N, 2))
    notes = [1760, 1976, 2217, 2637, 2960, 3520]
    for k in range(14):
        t0 = 0.15 + 1.4 * (k / 14) ** 0.6
        s, lt = at(t0, 0.04)
        f = notes[rng.integers(len(notes))]
        L[s] += pan(fade(np.sin(2 * np.pi * f * lt) * (0.06 + 0.05 * k / 14) * np.exp(-lt * 70), 1, 8), rng.uniform(-0.7, 0.7))
    s, lt = at(0.2, FIRST - 0.2 - 0.02)
    rush = lowpass_sweep(rng.standard_normal(len(lt)), 250, 6500) * 0.16 * (lt / lt[-1]) ** 1.6
    L[s] += pan(fade(rush, 50, 60), 0) * [1, 0.85]
    s, x = sub(FIRST - 0.08, 92, 44, 0.42, 4.5); L[s] += pan(x, 0)
    s, lt = at(FIRST - 0.08, 0.35)
    L[s] += pan(fade((np.sin(2 * np.pi * 1320 * lt) + 0.6 * np.sin(2 * np.pi * 1980 * lt)) * 0.035 * np.exp(-lt * 12), 2, 40), 0.2)
    return L

# ---------- B. Market pulse: a two-beat heartbeat, then a rising five-note line like a chart going up, a quiet warm bed under the voice ----------
def concept_b():
    L = np.zeros((N, 2))
    for t0, a in [(0.12, 0.42), (0.36, 0.28), (0.82, 0.42), (1.06, 0.28)]:
        s, x = sub(t0, 62, 48, a, 10, 0.5); L[s] += pan(x, 0)
    for k, f in enumerate([440, 554.4, 659.3, 880, 1108.7]):
        s, x = bell(1.0 + k * 0.15, f, 0.10 + 0.01 * k); L[s] += pan(x, -0.6 + 0.3 * k)
    s, lt = at(1.35, LEN - 1.35)
    env = np.minimum(lt / 0.8, 1) * (0.06 + 0.10 * np.exp(-lt * 1.2)) * np.clip((LEN - 1.35 - lt) / 1.5, 0, 1)
    pad = np.zeros((len(lt), 2))
    for f in [110, 164.8, 220, 277.2]:
        for d, p in [(-0.5, -0.5), (0.5, 0.5)]:
            pad += pan(np.sin(2 * np.pi * (f + d) * lt) + 0.15 * np.sin(2 * np.pi * 2 * (f + d) * lt), p)
    L[s] += pad * env[:, None] * 0.25
    return L

# ---------- C. Neural link: a reversed swell builds and cuts, a short glitch stutter, a faint shimmer fades under the first line ----------
def concept_c():
    L = np.zeros((N, 2))
    s, lt = at(0.0, FIRST - 0.04)
    sw = np.zeros((len(lt), 2))
    for f, p in [(110, 0), (164.8, -0.4), (220, 0.4), (329.6, -0.6), (440, 0.6)]:
        for d in (-0.7, 0.7):
            sw += pan(np.sin(2 * np.pi * (f + d) * lt) + 0.2 * np.sin(2 * np.pi * 3 * (f + d) * lt), p)
    L[s] += fade(sw * ((lt / lt[-1]) ** 3)[:, None] * 0.055, 0, 25)
    for t0 in [FIRST - 0.36, FIRST - 0.29, FIRST - 0.23, FIRST - 0.18, FIRST - 0.14]:
        s, lt = at(t0, 0.018)
        L[s] += pan(fade(np.diff(rng.standard_normal(len(lt) + 1)) * 0.07, 1, 4), rng.uniform(-0.5, 0.5))
    s, x = sub(FIRST - 0.04, 70, 40, 0.34, 5); L[s] += pan(x, 0)
    s, lt = at(FIRST - 0.04, 4.0)
    sh = sum(pan(np.sin(2 * np.pi * f * lt) * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * lt + i)), p)
             for i, (f, p) in enumerate([(1760, -0.5), (2637, 0.5), (3520, 0)]))
    L[s] += fade(sh * (np.exp(-lt * 1.1) * 0.012)[:, None], 20, 200)
    return L

# Voice: C2 cyborg, trimmed to the opening lines.
vwav = "/tmp/intro-voice.wav"
cyborg(f"{OUT}/f1/snip.mp3", vwav, meta["duration"])
v, vsr = sf.read(vwav)
assert vsr == SR
v = np.pad(v, ((0, max(0, N - len(v))), (0, 0)))[:N]
v[-int(SR * 0.6):] *= np.linspace(1, 0, int(SR * 0.6))[:, None]

def write(path, x):
    peak = np.max(np.abs(x))
    if peak > 0.95: x = np.tanh(x / peak * 1.4) / np.tanh(1.4) * 0.95
    tmp = path[:-4] + ".wav"
    sf.write(tmp, x.astype(np.float32), SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-b:a", "160k", path], check=True)
    os.remove(tmp)

for name, fn in [("a", concept_a), ("b", concept_b), ("c", concept_c)]:
    bed = fn()
    write(f"{SFX}/intro-{name}.mp3", bed.copy())
    write(f"{OUT}/intro-{name}.mp3", v + bed)
    print(name, "OK", f"bed peak {np.max(np.abs(bed)):.2f}")
