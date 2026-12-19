import * as T from 'three';

export default async function init(job,film) {
  const {w,h,fps,samples,quality,format} = job;
  const canvas = document.createElement('canvas');
  const renderer = new T.WebGLRenderer({canvas,antialias:false,alpha:false,preserveDrawingBuffer:true});
  renderer.setSize(w,h,false);
  renderer.debug.onShaderError = (gl,program,vs,fs)=>{
    throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'));
  };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32,w/h,.05,400);
  camera.position.z=9;
  const update = await film.setup(scene,camera,{renderer,...job});
  const draw = film.frameRenderer(renderer,scene,camera,job,film.cuts);
  window.drawFrame = frame => {
    draw(frame/fps, update);
    if (renderer.getContext().isContextLost()) throw Error('WebGL context lost');
    return canvas.toDataURL(format==='png'?'image/png':'image/jpeg',quality);
  };
  const skipped = scene.userData.skipped?.length ? ` / SKIPPED: ${scene.userData.skipped.join('; ')}` : '';
  return `${w}×${h} / ${samples} samples / ${renderer.getContext().getParameter(0x1f02)}${skipped}`;
}
