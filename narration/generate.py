# Narration generator for the Trader Mode guide. Kokoro-82M (Apache 2.0), CPU, runs on GitHub Actions.
# Input: a JSON job file. Each job is a list of segments; each segment is spoken on its own and followed by a set pause.
# Output: one MP3 per job plus a timing JSON (segment start and end in seconds) used as the cue manifest source.
import json, os, re, subprocess, sys, time
import numpy as np
import soundfile as sf
import torch
from kokoro import KPipeline

SR = 24000
spec_path = sys.argv[1]
spec = json.load(open(spec_path, encoding="utf-8"))
OUT = spec.get("out", "assets/audio")
os.makedirs(OUT, exist_ok=True)

pipes = {}
def pipe_for(lang):
    if lang not in pipes:
        pipes[lang] = KPipeline(lang_code=lang)
    return pipes[lang]

def voice_tensor(pipe, voice):
    # "a:0.6,b:0.4" blends built-in voices by weight into one original voice.
    if "," not in voice and ":" not in voice:
        return voice
    parts = []
    for item in voice.split(","):
        name, _, w = item.partition(":")
        parts.append((pipe.load_single_voice(name.strip()), float(w or 1)))
    total = sum(w for _, w in parts)
    return sum(t * (w / total) for t, w in parts)

# Indian English T and D. The Hindi engine reads English t and d as soft dental (त, द), which sounds Spanish.
# "hard" swaps them to retroflex (ट, ड) in English words only; Hindi words keep their own sounds.
# Modes: r1 retroflex, r2 retroflex with a small burst of air, r3 retroflex carrying the stress.
def hard_phonemes(ps, mode):
    ps = ps.replace("t̪", "t").replace("d̪", "d")
    T, D = ("ʈʰ", "ɖʰ") if mode == "r2" else ("ʈ", "ɖ")
    ps = re.sub(r"t(?![ʃs̪ʂɕ])", T, ps)
    ps = re.sub(r"d(?![ʒʐʑ])", D, ps)
    if mode == "r3":
        ps = re.sub(r"(ʈ|ɖ)ˈ", r"ˈ\1", ps)
    return ps

def hard_say(pipe, text, voice, speed, mode):
    runs = re.findall(r"[A-Za-z][A-Za-z\-' ,]*[A-Za-z]|[A-Za-z]|[^A-Za-z]+", text)
    out = []
    for run in runs:
        if not run.strip() or not re.search(r"\w", run):
            continue
        p, _ = pipe.g2p(run.strip())
        out.append(hard_phonemes(p, mode) if re.match(r"[A-Za-z]", run) else p)
    pack = (pipe.load_voice(voice) if isinstance(voice, str) else voice).to(pipe.model.device)
    r = KPipeline.infer(pipe.model, " ".join(out), pack, speed)
    return np.asarray(r.audio.cpu().numpy() if hasattr(r.audio, "cpu") else r.audio, dtype=np.float32)

def trim(a, thr=0.008):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx):
        return a
    return a[max(0, idx[0] - int(SR * 0.02)): idx[-1] + int(SR * 0.09)]

# script.json style: every track in every voice, written to OUT/<voiceId>/<trackId>.mp3/.json
if "voices" in spec and "tracks" in spec:
    only = os.environ.get("VOICES", "").split(",") if os.environ.get("VOICES") else list(spec["voices"])
    spec["jobs"] = []
    for vid in only:
        v = spec["voices"][vid]
        for tid, tr in spec["tracks"].items():
            spec["jobs"].append({"id": f"{vid}/{tid}", "lang": v["lang"], "voice": v["voice"], "speed": v.get("speed", 1.0),
                                 "lead": tr.get("lead", 0.3), "segments": tr["segments"],
                                 # Unhurried delivery: a breath between sentences and extra room between lines.
                                 # A track marked "fixed" keeps its exact timing (the opening is locked to the intro sound).
                                 "breath": None if tr.get("fixed") else spec.get("breath"),
                                 "pause_add": 0.0 if tr.get("fixed") else spec.get("pause_add", 0.0),
                                 "hard": spec.get("hard_td")})
        os.makedirs(f"{OUT}/{vid}", exist_ok=True)

log = []
for job in spec["jobs"]:
    t0 = time.time()
    try:
        pipe = pipe_for(job.get("lang", "a"))
        voice = voice_tensor(pipe, job["voice"])
        speed = job.get("speed", 1.0)
        lead = job.get("lead", 0.0)
        audio = [np.zeros(int(SR * lead), dtype=np.float32)]
        t = lead
        cues = []
        for seg in job["segments"]:
            # Optional "breath": render each sentence alone and join with a short pause (Hindi needs it; Kokoro runs sentences together).
            breath = job.get("breath")
            sents = [x for x in re.split(r"(?<=[.!?।])\s+", seg["say"].strip()) if x] if breath else [seg["say"]]
            pieces = []
            for sent in sents:
                if job.get("hard"):
                    parts = [hard_say(pipe, sent, voice, speed, job["hard"])]
                else:
                    parts = [np.asarray(a, dtype=np.float32) for _, _, a in pipe(sent, voice=voice, speed=speed) if a is not None]
                if not parts: continue
                if pieces: pieces.append(np.zeros(int(SR * breath), dtype=np.float32))
                pieces.append(trim(np.concatenate(parts)))
            a = np.concatenate(pieces) if pieces else np.zeros(1, dtype=np.float32)
            start = t
            audio.append(a); t += len(a) / SR
            cues.append({"id": seg.get("id"), "text": seg.get("caption", seg["say"]), "start": round(start, 3), "end": round(t, 3)})
            gap = seg.get("pause", 0.45) + job.get("pause_add", 0.0)
            audio.append(np.zeros(int(SR * gap), dtype=np.float32)); t += gap
        full = np.concatenate(audio)
        peak = float(np.max(np.abs(full))) or 1.0
        full = (full / peak * 0.89).astype(np.float32)  # about -1 dBFS peak
        wav = f"{OUT}/{job['id']}.wav"
        sf.write(wav, full, SR)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-b:a", "80k", f"{OUT}/{job['id']}.mp3"], check=True)
        os.remove(wav)
        json.dump({"id": job["id"], "voice": job["voice"], "lang": job.get("lang", "a"), "speed": speed, "duration": round(t, 3), "cues": cues},
                  open(f"{OUT}/{job['id']}.json", "w"), indent=1)
        line = f"{job['id']}: {t:.1f}s, {len(cues)} cues, {time.time()-t0:.1f}s CPU"
    except Exception as e:
        line = f"{job['id']}: FAILED {type(e).__name__}: {e}"
    print(line); log.append(line)
open(f"{OUT}/log-{os.path.basename(spec_path)}.txt".replace("/", "_") if False else f"{OUT}/log-{os.path.basename(spec_path)}.txt", "w").write("\n".join(log) + "\n")
