# Bakes the chosen C2 cyborg voice into every generated v1 track (v1 is the same hf_beta take as F1).
# Writes assets/audio/c2/<track>.mp3 and copies the timing JSON, so cues and captions stay identical.
import glob, json, os, shutil
from voicefx import cyborg

os.makedirs("assets/audio/c2", exist_ok=True)
for js in sorted(glob.glob("assets/audio/v1/*.json")):
    name = os.path.basename(js)[:-5]
    meta = json.load(open(js))
    cyborg(f"assets/audio/v1/{name}.mp3", f"assets/audio/c2/{name}.mp3", meta.get("duration", 30), extra_out=("-b:a", "128k"))
    meta["voice"] = "c2 (hf_beta, cyborg)"
    json.dump(meta, open(f"assets/audio/c2/{name}.json", "w"), indent=1)
    print(name, "OK")
