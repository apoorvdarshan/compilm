import subprocess,sys,glob,os
F=os.path.dirname(os.path.dirname(os.path.dirname(os.path.realpath(__file__))))+'/out'
L=sys.argv[1]  # output folder
# shot, first, last, crop y
S=[('s02',104,125,640),('s05',262,283,520),('s08',553,574,430),('s09',606,627,300),('s11',752,773,580),('s13',926,947,560),('s15',1050,1071,500),('s16',1140,1161,520)]
inp=[];fc='';n=0
for i,(s,a,b,y) in enumerate(S):
    miss=[f for f in range(a,b+1) if not os.path.exists(f'{F}/final/{s}/{f:04d}.png')]
    if miss: sys.exit(f'{s} missing {miss[:3]}')
    inp+=['-framerate','24','-start_number',str(a),'-t',str((b-a+1)/24),'-i',f'{F}/final/{s}/%04d.png']
    fc+=f'[{i}]crop=1080:810:0:{y},scale=1440:1080:flags=lanczos,setsar=1[v{i}];'; n+=b-a+1
fc+=''.join(f'[v{i}]' for i in range(len(S)))+f'concat=n={len(S)}:v=1[v]'
subprocess.run(['ffmpeg','-v','error','-y',*inp,'-filter_complex',fc,'-map','[v]','-c:v','libx264','-crf','15','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart',f'{L}/contra-cover.mp4'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{L}/contra-cover.mp4','-vf','fps=8,scale=576:432:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0',f'{L}/upwork-cover.gif'],check=True)
print(n,'frames')
