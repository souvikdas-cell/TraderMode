# Semi-robotic "cyborg" treatments of one chosen voice take, then the same sonic layer as fx.py.
# Voice layer: clean voice blended with a robotised copy (phase-flattened FFT, fixed buzz pitch),
# a ring-modulated metallic copy, a lower synthetic double and a light bit-crush. Strength rises c1 to c3.
import json, subprocess, sys

OUT = "assets/audio/snippets"
SRC = sys.argv[1] if len(sys.argv) > 1 else "f1"
IGN = "0.13*sin(2*PI*(55*t+30*t*t))*min(t/0.9\\,1)*exp(-max(t-0.95\\,0)*2.4)+0.06*sin(2*PI*(110*t+60*t*t))*min(t/1.1\\,1)*exp(-max(t-1.1\\,0)*3)"
ASM = "0.42*sin(2*PI*(120*t-34*t*t))*exp(-t*5.5)+0.07*sin(2*PI*2400*t)*exp(-t*55)+0.05*sin(2*PI*(880*t+900*t*t))*exp(-t*9)"

# dry, robot, ring, double, crush mix, metallic comb decay
LEVELS = {
    "c1": (0.82, 0.26, 0.10, 0.12, 0.10, 0.25),
    "c2": (0.62, 0.42, 0.18, 0.22, 0.22, 0.35),
    "c3": (0.42, 0.62, 0.26, 0.32, 0.35, 0.45),
}

meta = json.load(open(f"{OUT}/{SRC}/snip.json"))
cue = {c["id"]: c for c in meta["cues"]}
tms, tme, inst = cue["tm"]["start"], cue["tm"]["end"], cue["inst"]["start"]
d = int(tms * 1000)
src = f"{OUT}/{SRC}/snip.mp3"
dur = meta.get("duration") or (max(c["end"] for c in meta["cues"]) + 3)

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    return r.returncode == 0, r.stderr[-700:]

for vid, (dry, rob, ring, dbl, crush, comb) in LEVELS.items():
    voice = f"/tmp/{SRC}-{vid}-voice.wav"
    # Pass 1: the cyborg voice itself (mono).
    fc1 = (
        f"[0:a]aresample=48000,aformat=channel_layouts=mono,asplit=4[d][r][g][o];"
        # Robotised copy: magnitude only, hop 192 at 48 kHz gives a steady 250 Hz buzz that sits near her pitch.
        f"[r]afftfilt=real='hypot(re\\,im)':imag='0':win_size=1024:overlap=0.8125,highpass=f=180,volume={rob}[rw];"
        # Metallic copy: ring modulated at 110 Hz, then a short resonant comb.
        f"[g][1:a]amultiply,aecho=0.9:0.9:5|9:{comb}|{comb * 0.7:.2f},highpass=f=300,volume={ring}[gw];"
        # Lower synthetic double, about a semitone down, kept in time.
        f"[o]asetrate=48000*0.94,aresample=48000,atempo=1.0638,lowpass=f=3800,volume={dbl}[ow];"
        f"[d]volume={dry}[dw];"
        f"[dw][rw][gw][ow]amix=inputs=4:normalize=0:duration=first,"
        f"acrusher=bits=11:mix={crush}:mode=log:aa=1,"
        f"equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=250:t=q:w=1:g=-2,alimiter=limit=0.9[v]"
    )
    ok, err = run(["ffmpeg", "-y", "-loglevel", "error", "-i", src,
                   "-f", "lavfi", "-i", f"sine=frequency=110:sample_rate=48000:duration={dur + 1:.1f}",
                   "-filter_complex", fc1, "-map", "[v]", voice])
    if not ok:
        print(vid, "FAILED voice", err); continue
    # Pass 2: same sonic treatment as fx.py (synthetic comb, reverb, electronic tail, ignition, assemble hit).
    dst = f"{OUT}/{SRC}-{vid}-cyborg.mp3"
    fc2 = (
        f"[0:a]asplit=4[dry][syn][rev][tl];"
        f"[syn]highpass=f=900,aecho=0.8:0.7:4.2:0.55,volume=0.2,volume=0:enable='gte(t,{inst - 0.2:.2f})'[synw];"
        f"[rev]aecho=0.8:0.5:47|83|131:0.3|0.22|0.15,volume=0.55,volume=0:enable='gte(t,{inst - 0.2:.2f})'[revw];"
        f"[tl]atrim=start={tms:.3f}:end={tme + 0.05:.3f},asetpts=PTS-STARTPTS,apad=pad_dur=2.2,"
        f"aecho=0.8:0.62:210|420|630|840:0.45|0.32|0.2|0.12,lowpass=f=2600,adelay={d}|{d},volume=0.9[tailw];"
        f"[synw][revw][tailw]amix=inputs=3:normalize=0:duration=longest[wet];"
        f"[wet]pan=stereo|c0=c0|c1=c0,adelay=0|14[wets];"
        f"[dry]pan=stereo|c0=c0|c1=c0[drys];"
        f"[1:a]pan=stereo|c0=c0|c1=c0,volume=0.9[ign];"
        f"[2:a]adelay={max(d - 60, 0)}|{max(d - 60, 0)},pan=stereo|c0=c0|c1=c0[asm];"
        f"[drys][wets][ign][asm]amix=inputs=4:normalize=0:duration=first,alimiter=limit=0.93[out]"
    )
    ok, err = run(["ffmpeg", "-y", "-loglevel", "error", "-i", voice,
                   "-f", "lavfi", "-i", f"aevalsrc=exprs={IGN}:s=48000:d=2.2",
                   "-f", "lavfi", "-i", f"aevalsrc=exprs={ASM}:s=48000:d=1.2",
                   "-filter_complex", fc2, "-map", "[out]", "-ac", "2", "-b:a", "160k", dst])
    print(vid, "OK" if ok else "FAILED sonic " + err)
