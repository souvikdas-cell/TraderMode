# Accent audition, 24 Dec 2026. Same hf_beta voice, natural (no effect), at the guide's final speed.
#   now: today's sound. Hindi engine, British English sounds, only T and D made Indian (r1).
#   dev: every English word is written in Devanagari first, so the Hindi voice speaks only sounds it was trained on.
#   map: English engine for the words (keeps every R), then each sound swapped for its nearest Hindi one.
# Writes assets/audio/accent/<line>-<mode>.mp3 and phonemes.txt.
import os, re, subprocess
import numpy as np
import soundfile as sf
import torch
if not hasattr(torch.jit, "script"):  # new torch dropped it; the English engine only uses it as a decorator
    torch.jit.script = lambda f=None, *a, **k: f
from kokoro import KPipeline

SR, OUT, VOICE, SPEED = 24000, "assets/audio/accent", "hf_beta", 0.88
os.makedirs(OUT, exist_ok=True)

LINES = {
    "en1": "Tap the target and stop loss button. Set them once. Every order then carries both.",
    "en2": "This is Grot, your auto trader. It buys on the dips, and books profit on the bounce.",
    "hi1": "NIFTY change करिए। P and L साथ में चलता है।",
    "hi2": "एक तैयार strategy पर tap कीजिए। Target और stop loss पहले से set हैं।",
}
LEX = dict(w.split("=") for w in """tap=टैप the=द target=टार्गेट and=ऐंड stop=स्टॉप loss=लॉस button=बटन set=सेट them=देम once=वन्स
every=एवरी order=ऑर्डर then=देन carries=कैरीज़ both=बोथ this=दिस is=इज़ grot=ग्रॉट your=योर auto=ऑटो trader=ट्रेडर it=इट buys=बाइज़
on=ऑन dips=डिप्स books=बुक्स profit=प्रॉफ़िट bounce=बाउंस nifty=निफ़्टी change=चेंज p=पी l=एल strategy=स्ट्रैटेजी""".split())
MAP = {"A": "eː", "O": "oː", "Q": "oː", "I": "aːɪ", "W": "aːʊ", "Y": "ɔːɪ", "æ": "ɛː", "ɑ": "aː", "ɔ": "ɔː", "ɜ": "ə", "ᵊ": "ə", "ᵻ": "ɪ",
       "ʌ": "ə", "i": "iː", "u": "uː", "ɹ": "ɾ", "ɾ": "ʈ", "T": "ʈ", "ʔ": "ʈ", "ð": "d̪", "θ": "t̪ʰ", "w": "ʋ", "v": "ʋ", "t": "ʈ", "d": "ɖ"}

hi, en = KPipeline(lang_code="h"), KPipeline(lang_code="a")
pack = hi.load_voice(VOICE).to(hi.model.device)

def runs(text):
    return [r.strip() for r in re.findall(r"[A-Za-z][A-Za-z\-' ,]*[A-Za-z]|[A-Za-z]|[^A-Za-z]+", text) if re.search(r"\w", r)]

def phonemes(text, mode):
    if mode == "dev":
        return hi.g2p(re.sub(r"[A-Za-z]+", lambda m: LEX[m[0].lower()], text))[0]
    out = []
    for r in runs(text):
        if not re.match(r"[A-Za-z]", r):
            out.append(hi.g2p(r)[0])
        elif mode == "map":
            out.append("".join(MAP.get(c, c) for c in en.g2p(r)[0]))
        else:
            p = hi.g2p(r)[0].replace("t̪", "t").replace("d̪", "d")
            out.append(re.sub(r"d(?![ʒʐʑ])", "ɖ", re.sub(r"t(?![ʃsʂɕ])", "ʈ", p)))
    return " ".join(out)

def trim(a, thr=0.008):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(0, idx[0] - int(SR * 0.02)): idx[-1] + int(SR * 0.09)]

log = []
for lid, text in LINES.items():
    for mode in ("now", "dev", "map"):
        pieces = []
        for s in re.split(r"(?<=[.!?।])\s+", text):
            ps = phonemes(s, mode)
            lost = sorted({c for c in ps if c not in hi.model.vocab})
            log.append(f"{lid}-{mode}: {ps}" + (f"   NOT IN VOICE: {lost}" if lost else ""))
            print(log[-1])
            a = np.asarray(KPipeline.infer(hi.model, ps, pack, SPEED).audio.cpu().numpy(), dtype=np.float32)
            pieces += [trim(a), np.zeros(int(SR * 0.4), dtype=np.float32)]
        full = np.concatenate(pieces)
        wav = f"/tmp/{lid}-{mode}.wav"
        sf.write(wav, full / np.max(np.abs(full)) * 0.89, SR)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "atempo=1.3", "-b:a", "128k", f"{OUT}/{lid}-{mode}.mp3"], check=True)
open(f"{OUT}/phonemes.txt", "w", encoding="utf-8").write("\n".join(log) + "\n")
