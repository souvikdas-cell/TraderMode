# Shared voice treatment: the chosen "C2" cyborg voice (Souvik picked C2 on 7 Dec 2026).
# Clean voice blended with a robotised copy, a ring-modulated metallic copy, a lower synthetic double and a light bit-crush,
# then an even short space on every line. No tails or hits tied to any word.
import subprocess

C2 = dict(dry=0.62, rob=0.42, ring=0.18, dbl=0.22, crush=0.22, comb=0.35)

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-700:])

def cyborg(src, dst, dur, lv=C2, space=True, extra_out=()):
    """Writes the treated voice to dst (stereo, 48 kHz). extra_out: ffmpeg output args (e.g. mp3 bitrate)."""
    sp = (
        "[v]asplit=3[dry][syn][rev];"
        "[syn]highpass=f=900,aecho=0.8:0.7:4.2:0.55,volume=0.2[synw];"
        "[rev]aecho=0.8:0.5:47|83|131:0.3|0.22|0.15,volume=0.4[revw];"
        "[synw][revw]amix=inputs=2:normalize=0:duration=longest,pan=stereo|c0=c0|c1=c0,adelay=0|14[wets];"
        "[dry]pan=stereo|c0=c0|c1=c0[drys];"
        "[drys][wets]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.93[out]"
    ) if space else "[v]pan=stereo|c0=c0|c1=c0[out]"
    fc = (
        "[0:a]aresample=48000,aformat=channel_layouts=mono,asplit=4[d][r][g][o];"
        f"[r]afftfilt=real='hypot(re\\,im)':imag='0':win_size=1024:overlap=0.8125,highpass=f=180,volume={lv['rob']}[rw];"
        f"[g][1:a]amultiply,aecho=0.9:0.9:5|9:{lv['comb']}|{lv['comb'] * 0.7:.2f},highpass=f=300,volume={lv['ring']}[gw];"
        f"[o]asetrate=48000*0.94,aresample=48000,atempo=1.0638,lowpass=f=3800,volume={lv['dbl']}[ow];"
        f"[d]volume={lv['dry']}[dw];"
        "[dw][rw][gw][ow]amix=inputs=4:normalize=0:duration=first,"
        f"acrusher=bits=11:mix={lv['crush']}:mode=log:aa=1,"
        "equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=250:t=q:w=1:g=-2,alimiter=limit=0.9[v];" + sp
    )
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", src,
         "-f", "lavfi", "-i", f"sine=frequency=110:sample_rate=48000:duration={dur + 1:.1f}",
         "-filter_complex", fc, "-map", "[out]", "-ac", "2", *extra_out, dst])
