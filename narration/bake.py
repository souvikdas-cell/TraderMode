# Bakes the chosen C2 cyborg voice into every generated track (v1 = English, v1hi = Hindi; both hf_beta).
# Writes assets/audio/c2/ and assets/audio/c2-hi/ and copies the timing JSON, so cues and captions stay identical.
import glob, json, os
from voicefx import cyborg

for src_dir, dst_dir in [("v1", "c2"), ("v1hi", "c2-hi")]:
    files = sorted(glob.glob(f"assets/audio/{src_dir}/*.json"))
    if not files:
        continue
    os.makedirs(f"assets/audio/{dst_dir}", exist_ok=True)
    for js in files:
        name = os.path.basename(js)[:-5]
        if name.startswith("log-"):
            continue
        meta = json.load(open(js, encoding="utf-8"))
        cyborg(f"assets/audio/{src_dir}/{name}.mp3", f"assets/audio/{dst_dir}/{name}.mp3", meta.get("duration", 30), extra_out=("-b:a", "128k"))
        meta["voice"] = f"{dst_dir} (hf_beta, cyborg)"
        json.dump(meta, open(f"assets/audio/{dst_dir}/{name}.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(dst_dir, name, "OK")
