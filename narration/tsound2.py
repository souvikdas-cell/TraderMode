# Audition 2: how hard the Indian T and D should land. Same hf_beta voice, C2 bake.
# Only English (Latin) words change; Hindi words keep their own त and द.
#   r1: retroflex ʈ ɖ (as en-fix)
#   r2: aspirated retroflex ʈʰ ɖʰ, a small burst of air, firmest
#   r3: retroflex with the stress mark moved onto the consonant, so the T or D carries the beat
import os, re
import numpy as np
import soundfile as sf
from kokoro import KPipeline
from voicefx import cyborg

SR, OUT = 24000, "assets/audio/audition-t2"
os.makedirs(OUT, exist_ok=True)
VOICE, SPEED, BREATH = "hf_beta", 0.88, 0.5

WORDS = "Tab. Target. Stop loss. Trade. Order. Trader Mode."
LINE = "Tap the T G, S L button. Set your target and stop loss, then place the order on the F n O tab."
HI_B = "Welcome to the next generation of trading. Fin-ex में आपका स्वागत है। Trader Mode."

def hard(ps, mode):
    ps = ps.replace("t̪", "t").replace("d̪", "d")
    T, D = ("ʈʰ", "ɖʰ") if mode == "r2" else ("ʈ", "ɖ")
    ps = re.sub(r"t(?![ʃs̪ʂɕ])", T, ps)
    ps = re.sub(r"d(?![ʒʐʑ])", D, ps)
    if mode == "r3":
        ps = re.sub(r"(ʈ|ɖ)ˈ", r"ˈ\1", ps)  # stress before the consonant: the T or D starts the stressed beat
    return ps

pipes = {}
def pipe_for(lang):
    if lang not in pipes:
        pipes[lang] = KPipeline(lang_code=lang)
    return pipes[lang]

def trim(a, thr=0.008):
    idx = np.where(np.abs(a) > thr)[0]
    return a if not len(idx) else a[max(0, idx[0] - int(SR * 0.02)): idx[-1] + int(SR * 0.09)]

def render(pipe, text, mode):
    runs = re.findall(r"[A-Za-z][A-Za-z\-' ,]*[A-Za-z]|[A-Za-z]|[^A-Za-z]+", text)
    got, fixed = [], []
    for run in runs:
        if not run.strip() or not re.search(r"\w", run):
            continue
        p, _ = pipe.g2p(run.strip())
        got.append(p)
        fixed.append(hard(p, mode) if re.match(r"[A-Za-z]", run) else p)
    ps = " ".join(fixed)
    pack = pipe.load_voice(VOICE).to(pipe.model.device)
    r = KPipeline.infer(pipe.model, ps, pack, SPEED)
    a = r.audio.cpu().numpy() if hasattr(r.audio, "cpu") else np.asarray(r.audio)
    return a, ps

log = []
pipe = pipe_for("h")
vocab = getattr(pipe.model, "vocab", {}) or {}
log.append("vocab: " + ", ".join(f"{c}={'yes' if c in vocab else 'NO'}" for c in ["ʈ", "ɖ", "ʰ", "ˈ"]))
print(log[-1])
for mode in ["r1", "r2", "r3"]:
    for name, text in [("words", WORDS), ("line", LINE), ("hi-b", HI_B)]:
        jid = f"{name}-{mode}"
        try:
            sents = [x for x in re.split(r"(?<=[.!?।])\s+", text.strip()) if x]
            pieces, phon = [np.zeros(int(SR * 0.3), dtype=np.float32)], []
            for k, s in enumerate(sents):
                a, ps = render(pipe, s, mode)
                if k: pieces.append(np.zeros(int(SR * BREATH), dtype=np.float32))
                pieces.append(trim(a.astype(np.float32)))
                phon.append(f"  {s}\n    {ps}")
            full = np.concatenate(pieces + [np.zeros(int(SR * 0.4), dtype=np.float32)])
            full = (full / (np.max(np.abs(full)) or 1) * 0.89).astype(np.float32)
            wav = f"/tmp/{jid}.wav"
            sf.write(wav, full, SR)
            cyborg(wav, f"{OUT}/{jid}.mp3", len(full) / SR, extra_out=("-b:a", "128k"))
            log.append(f"{jid}: OK\n" + "\n".join(phon))
        except Exception as e:
            log.append(f"{jid}: FAILED {type(e).__name__}: {e}")
        print(log[-1].splitlines()[0])
open(f"{OUT}/phonemes.txt", "w", encoding="utf-8").write("\n\n".join(log) + "\n")
