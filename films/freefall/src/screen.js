import * as T from 'three';

export default async function init(job,film) {
  const {w,h,fps,samples,quality,format} = job;
  const canvas = document.createElement('canvas');
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
  renderer.setSize(w,h,false);
  renderer.debug.onShaderError = (gl,program,vs,fs)=>{
    throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'));
  };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32,w/h,.2,160);
  camera.position.z=9.3;
  scene.background=new T.Color(0x83d6ed);
  const update = await film.setup(scene,camera,{renderer,...job});
  const draw = film.frameRenderer ? film.frameRenderer(renderer,scene,camera,job) :
    (t)=> { update(t); renderer.render(scene,camera) };
  window.drawFrame = frame => {
    draw(frame/fps, update);
    if (renderer.getContext().isContextLost()) throw Error('WebGL context lost');
    const image=(!job.raw && scene.userData.cel?.(frame/fps,canvas)) || canvas;
    return image.toDataURL(format==='png'?'image/png':'image/jpeg',quality);
  };
  return `${w}×${h} / ${samples} samples / ${renderer.getContext().getParameter(0x1f02)}`;
}
