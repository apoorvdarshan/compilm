#!/usr/bin/env node
// Assemble only a complete take. Keep the previous movie until the new one passes inspection.
//   node encode.mjs                     out/sequence + out/mix.wav -> out/eyes.mp4
import {execFileSync} from 'node:child_process';
import {readdirSync, renameSync, rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
import {fps, duration as seconds, W, H} from './src/story.js';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const frames=fps*seconds;
const files=new Set(readdirSync('out/sequence'));
for(let f=0;f<frames;f++){
  const name=`f${String(f).padStart(5,'0')}.png`;
  if(!files.has(name))throw Error(`Missing ${name}. Resume the PNG render before encoding.`);
}
function probe(file){
  const data=execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]);
  return JSON.parse(data).streams;
}
const [master]=probe('out/mix.wav');
assert.equal(master.channels,2);
assert.equal(+master.sample_rate,48000);
assert.equal(+master.duration_ts,48000*seconds);
const available=execFileSync('ffmpeg',['-hide_banner','-encoders'],{encoding:'utf8'});
const audio=/\baac_at\b/.test(available)?'aac_at':'aac';
const temp=`out/eyes-${process.pid}.mp4`;
const dest='out/eyes.mp4';
try{
  execFileSync('ffmpeg',[
    '-nostdin','-hide_banner','-loglevel','warning','-xerror','-stats_period','10','-stats',
    '-framerate',String(fps),'-start_number','0','-i','out/sequence/f%05d.png',
    '-i','out/mix.wav','-map','0:v:0','-map','1:a:0','-t',String(seconds),
    // Keep the display curve of the WebGL canvas through RGB to limited-range YUV.
    '-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
    '-color_primaries','bt709','-color_trc','iec61966-2-1','-colorspace','bt709','-color_range','tv',
    '-c:v','libx264','-preset','slow','-tune','animation','-crf','14','-profile:v','high',
    '-level:v','4.1','-refs','4','-g','60','-maxrate','48M','-bufsize','58M',
    '-c:a',audio,'-b:a','320k','-ar','48000','-movflags','+faststart',
    '-metadata','title=Eyes','-metadata','artist=Compilm',temp,
  ],{stdio:'inherit'});
  const [v,a]=probe(temp);
  assert.equal(v.codec_name,'h264');
  assert.equal(v.pix_fmt,'yuv420p');
  assert.deepEqual([v.width,v.height],[W,H]);
  assert.equal(v.avg_frame_rate,`${fps}/1`);
  assert.equal(+v.nb_frames,frames);
  assert.equal(a.codec_name,'aac');
  assert.equal(a.channels,2);
  assert.equal(+a.sample_rate,48000);
  for(const track of [v,a])assert.equal(+track.start_time,0);
  assert.equal(+v.duration,seconds);
  // AAC comes in blocks of 1024 samples, and 46 s is not a whole number of them:
  // the sound may run past the picture by less than one block of silence.
  const extra=+a.duration-seconds;
  assert.ok(extra>=0&&extra<1024/48000,`audio is ${a.duration} s`);
  renameSync(temp,dest);
  console.log(`${dest}: ${frames} frames, ${seconds} seconds, ${W}×${H}, stereo (${audio})`);
}finally{
  rmSync(temp,{force:true});
}
