"""Moving 4:3 cover from the finished picture: `tools/loop43.py out/final-1.mp4 OUT_FOLDER` writes contra-cover.mp4 and upwork-cover.gif."""
import subprocess, sys
SRC, L = sys.argv[1:3]
# first frame, last frame, top of the 1080x810 crop
S = [(88, 109, 520), (212, 233, 230), (252, 273, 370), (298, 319, 500), (462, 505, 330), (820, 847, 400), (996, 1019, 60)]
fc = f"[0]split={len(S)}" + "".join(f"[i{i}]" for i in range(len(S))) + ";"
for i, (a, b, y) in enumerate(S):
    fc += f"[i{i}]trim=start_frame={a}:end_frame={b + 1},setpts=PTS-STARTPTS,crop=1080:810:0:{y},scale=1440:1080:flags=lanczos,setsar=1[v{i}];"
fc += "".join(f"[v{i}]" for i in range(len(S))) + f"concat=n={len(S)}:v=1[v]"
run = lambda *a: subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
run("-i", SRC, "-filter_complex", fc, "-map", "[v]", "-an", "-r", "24", "-c:v", "libx264", "-crf", "15", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{L}/contra-cover.mp4")
run("-i", f"{L}/contra-cover.mp4", "-vf", "fps=6,scale=448:336:flags=lanczos,split[a][b];[a]palettegen=max_colors=80:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", "-loop", "0", f"{L}/upwork-cover.gif")
