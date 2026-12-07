# Bakes the opening's sonic treatment into shareable snippets with ffmpeg.
# Clean voice stays centred. Wet layers (synthetic comb, short reverb, electronic tail) are widened and muted for the instruction line.
import glob, json, os, subprocess

OUT = "assets/audio/snippets"
IGN = "0.13*sin(2*PI*(55*t+30*t*t))*min(t/0.9\\,1)*exp(-max(t-0.95\\,0)*2.4)+0.06*sin(2*PI*(110*t+60*t*t))*min(t/1.1\\,1)*exp(-max(t-1.1\\,0)*3)"
ASM = "0.42*sin(2*PI*(120*t-34*t*t))*exp(-t*5.5)+0.07*sin(2*PI*2400*t)*exp(-t*55)+0.05*sin(2*PI*(880*t+900*t*t))*exp(-t*9)"

for meta_path in sorted(glob.glob(f"{OUT}/*/snip.json")):
    vid = meta_path.split(os.sep)[-2] if os.sep in meta_path else meta_path.split("/")[-2]
    meta = json.load(open(meta_path))
    cue = {c["id"]: c for c in meta["cues"]}
    tms, tme, inst = cue["tm"]["start"], cue["tm"]["end"], cue["inst"]["start"]
    d = int(tms * 1000)
    src = meta_path[:-5] + ".mp3"
    dst = f"{OUT}/{vid}-sonic.mp3"
    fc = (
        f"[0:a]aresample=48000,asplit=4[dry][syn][rev][tl];"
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
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", src,
           "-f", "lavfi", "-i", f"aevalsrc=exprs={IGN}:s=48000:d=2.2",
           "-f", "lavfi", "-i", f"aevalsrc=exprs={ASM}:s=48000:d=1.2",
           "-filter_complex", fc, "-map", "[out]", "-ac", "2", "-b:a", "160k", dst]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(vid, "OK" if r.returncode == 0 else "FAILED " + r.stderr[-600:])
