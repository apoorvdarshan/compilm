# cut.py OUT A|B s10 s11 .. : joins the rough clips of consecutive shots and lays the matching stretch of the mix under them
import sys,subprocess,json,os
F='/private/var/folders/lz/q5g78gnn0039f4ks9758z0ym0000gn/T/opencode/moon/films/moon'; out,mix,*S=sys.argv[1:]
sh=json.loads(subprocess.run(['node','--input-type=module','-e',f"import('{F}/src/story.js').then(m=>console.log(JSON.stringify(m.SHOTS)))"],capture_output=True,text=True).stdout)
a,b=sh[S[0]][0],sh[S[-1]][1]; assert all(sh[S[i]][1]+1==sh[S[i+1]][0] for i in range(len(S)-1)),'not consecutive'
n=0; lst='/tmp/moon-cut.txt'
with open(lst,'w') as f:
    for s in S:
        for k in range(sh[s][0],sh[s][1]+1):
            p=f'{F}/look/rough/{s}/{k:04d}.png'; assert os.path.exists(p),p; f.write(f"file '{p}'\nduration {1/24:.8f}\n"); n+=1
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',lst,'-ss',f'{(a-1)/24:.5f}','-t',f'{n/24:.5f}','-i',f'{F}/out/mix_{mix.lower()}.wav','-map','0:v','-map','1:a','-vf','scale=540:960','-r','24','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',out],check=True)
print(out,n,'frames',n/24,'s')
