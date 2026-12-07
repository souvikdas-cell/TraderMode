# Audition: Indian English T and D, "F n O", and a plain-spoken Hindi intro. Same hf_beta voice, C2 cyborg bake.
# Problem: the Hindi engine (lang "h") reads English t and d as dental (त, द), which sounds Spanish.
# Indian English uses retroflex (ट, ड). Fix tried here: swap the phonemes before synthesis.
# Writes assets/audio/audition-t/<id>.mp3 and phonemes.txt (what the engine was asked to say).
import json, os, re
import numpy as np
import soundfile as sf
import torch
from kokoro import KPipeline
from voicefx import cyborg

SR, OUT = 24000, "assets/audio/audition-t"
os.makedirs(OUT, exist_ok=True)
VOICE, SPEED, BREATH = "hf_beta", 0.88, 0.5

EN = "Tap the target. Set your stop loss, then place the order. Trade from the chart, on the F n O tab."
FNO = "Open the F n O tab. Open the F-n-O tab. Open the F and O tab."
HI_A = "Trading की next generation में आपका स्वागत है। Fin-ex में आपका स्वागत है। Trader Mode."
HI_B = "Welcome to the next generation of trading. Fin-ex में आपका स्वागत है। Trader Mode."

def retroflex(ps):
    # Dental or plain t/d become retroflex, except where they start ch/j sounds (tʃ, dʒ) or are already retroflex.
    ps = ps.replace("t̪", "ʈ").replace("d̪", "ɖ")
    ps = re.sub(r"t(?![ʃs̪ʂɕ])", "ʈ", ps)
    ps = re.sub(r"d(?![ʒʐʑ])", "ɖ", ps)
    return ps

JOBS = [
    ("en-now", "h", EN, False, "As now: Hindi engine, dental T and D"),
    ("en-fix", "h", EN, True, "Hindi engine, T and D swapped to Indian retroflex"),
    ("en-us", "a", EN, False, "English engine (American sounds), same voice"),
    ("en-uk", "b", EN, False, "English engine (British sounds), same voice"),
    ("fno-now", "h", FNO, False, "F n O spellings, as now"),
    ("fno-fix", "h", FNO, True, "F n O spellings, retroflex fix"),
    ("hi-a", "h", HI_A, False, "Hindi intro A, everyday words"),
    ("hi-a-fix", "h", HI_A, True, "Hindi intro A, retroflex fix on English words"),
    ("hi-b", "h", HI_B, False, "Hindi intro B, English first line"),
    ("hi-b-fix", "h", HI_B, True, "Hindi intro B, retroflex fix"),
]

pipes = {}
def pipe_for(lang):
    if lang not in pipes:
        pipes[lang] = KPipeline(lang_code=lang)
    return pipes[lang]

def trim(a, thr=0.008):
    idx = np.where(np.abs(a) > thr)[0]
    return a if not len(idx) else a[max(0, idx[0] - int(SR * 0.02)): idx[-1] + int(SR * 0.09)]

def say(pipe, text, fix):
    out = []
    if fix:
        # Only English (Latin) words get the hard T and D. Hindi words keep their own त and द.
        runs = re.findall(r"[A-Za-z][A-Za-z\-' ]*[A-Za-z]|[A-Za-z]|[^A-Za-z]+", text)
        got, fixed = [], []
        for run in runs:
            if not run.strip() or not re.search(r"\w", run):
                continue
            p, _ = pipe.g2p(run.strip())
            got.append(p)
            fixed.append(retroflex(p) if re.match(r"[A-Za-z]", run) else p)
        ps, ps2 = " ".join(got), " ".join(fixed)
        pack = pipe.load_voice(VOICE).to(pipe.model.device)
        r = KPipeline.infer(pipe.model, ps2, pack, SPEED)
        out.append(r.audio.cpu().numpy() if hasattr(r.audio, "cpu") else np.asarray(r.audio))
        return np.concatenate(out), ps, ps2
    ps_all = []
    for res in pipe(text, voice=VOICE, speed=SPEED):
        ps_all.append(res.phonemes or "")
        if res.audio is not None:
            out.append(res.audio.cpu().numpy() if hasattr(res.audio, "cpu") else np.asarray(res.audio))
    return np.concatenate(out), " ".join(ps_all), ""

log = []
for jid, lang, text, fix, note in JOBS:
    try:
        pipe = pipe_for(lang)
        sents = [x for x in re.split(r"(?<=[.!?।])\s+", text.strip()) if x]
        pieces, phon = [np.zeros(int(SR * 0.3), dtype=np.float32)], []
        for k, s in enumerate(sents):
            a, ps, ps2 = say(pipe, s, fix)
            if k: pieces.append(np.zeros(int(SR * BREATH), dtype=np.float32))
            pieces.append(trim(a.astype(np.float32)))
            phon.append(f"  {s}\n    asked: {ps}" + (f"\n    fixed: {ps2}" if ps2 else ""))
        full = np.concatenate(pieces + [np.zeros(int(SR * 0.4), dtype=np.float32)])
        full = (full / (np.max(np.abs(full)) or 1) * 0.89).astype(np.float32)
        wav = f"/tmp/{jid}.wav"
        sf.write(wav, full, SR)
        cyborg(wav, f"{OUT}/{jid}.mp3", len(full) / SR, extra_out=("-b:a", "128k"))
        log.append(f"{jid}: OK ({note})\n" + "\n".join(phon))
    except Exception as e:
        log.append(f"{jid}: FAILED {type(e).__name__}: {e}")
    print(log[-1].splitlines()[0])
open(f"{OUT}/phonemes.txt", "w", encoding="utf-8").write("\n\n".join(log) + "\n")
