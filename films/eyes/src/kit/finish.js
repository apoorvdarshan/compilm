import * as T from 'three';

// The finishing pass: everything that happens to the picture after the scene
// is drawn. Every frame is the average of several exposures spread over a
// short shutter (never across a cut). For each exposure the solid things are
// drawn first and inked from their depth, then everything see-through (the
// eyes, glows) is drawn on top of the ink, then the HUD. The sum gets depth of
// field, glow, a lens, a grade and grain. Every size here is a fraction of the
// frame, so a half-size test looks like the full-size film.
//
// A shot steers it through ctx.look. The fields film.js resets on every call:
//   bg [r,g,b]   linear clear colour
//   ink 0–1      opacity of the contour lines; above 1 they also get heavier
//   bloom        all the glow: 0 none, 1 normal, 3 blown out
//   aberration   colour fringe toward the corners: 0 none, 1 a trace, 4 a prism
//   vignette     corners fall off to indigo: 0 none, 1 normal, 3 a tunnel
//   grain        film grain: 0 none, 1 fine, 4 heavy
//   exposure     1 normal; 0 is true black
//   tint [r,g,b] multiplies the picture
//   flash 0–1    to white        invert 0–1   to the negative (part way is solarised, from the highlights down)
//   zoomBlur 0–1 streaks toward centre [u,v]
//   warp         + bulge, − pinch, about centre
//   split        red and blue pulled apart sideways (a glitch, hard on purpose)
//   posterize 0–1 flat colour steps
// Extra fields, all optional, cleared before every call (leave out = neutral):
//   dof {focus,range,strength}  depth of field. focus = distance from the camera
//                that is sharp (world units); within 0.2×range of it nothing
//                blurs, at range away the blur is full. strength 1 = a blur
//                circle 1.1% of the frame height in radius; up to about 3.
//   blur 0–3     the whole picture out of focus by that much (same unit)
//   shake [x,y,roll]  moves the finished picture: x,y in frame widths, roll in
//                radians. Set per call, so the shutter blurs it like any move.
//   smear [x,y]  a straight streak that long (frame widths), for snap moves
//   scan 0–1     scan lines
//   diffusion    the soft glow over the whole picture (default 1; 0 off, 3 dream)
//   halation     red halo round the hottest highlights (default 1)
//   streak       a horizontal lens streak through the very brightest points (default 0; 1 clear, 3 loud)
//   chill 0–1    cold grade: teal and blue, warm colours drained
//   heat 0–1     hot grade: magenta and amber, harder contrast
//   sat          saturation (default 1; 0 is grey, 1.5 lurid)
//   contrast     default 1
//   paper        a still paper tooth over the picture (default 1; 0 off, 4 rough)
//   crease       lines along folds and corners, not just outlines (default 1; 0 off)
//   inkWidth     line weight (default 1)
//   inkTone [r,g,b]  what a line does to the colour under it (default [.1,.06,.16], dark violet)
// A see-through material (material.transparent) is drawn over the ink and gets
// no ink of its own; set material.userData.ink=true to have it inked like a solid.
const extras=['dof','blur','shake','smear','scan','diffusion','halation','streak','chill','heat','sat','contrast','paper','crease','inkWidth','inkTone'];

const vs = `varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}`;
const noise = `
  float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
  float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
// Where a point of the finished frame comes from once the picture is shaken.
const moved = `
  uniform vec4 shake; uniform float aspect;
  vec2 moved(vec2 p){ vec2 d=(p-.5)*vec2(aspect,1.); d=vec2(d.x*shake.z-d.y*shake.w,d.x*shake.w+d.y*shake.z); return d/vec2(aspect,1.)+.5-shake.xy; }`;

// Ink. Depth is read as 1/distance, which runs straight across any flat
// surface however steeply it is seen, so floors and walls never speckle. A
// line is drawn on the near side of a jump in depth (two rings of taps give it
// a weight that is the same at any resolution), heavier underneath and to the
// right like a pen, lighter where the jump is small; and, thinner, wherever
// the surface folds by more than about fifty degrees.
const contour = `
  varying vec2 uv0;
  uniform sampler2D picture, zMap;
  uniform vec2 px; uniform vec4 lens; uniform vec3 inkTone;
  uniform float ink, weight, crease, res;
  const vec2 U[4]=vec2[4](vec2(1.,0.),vec2(.7071,.7071),vec2(0.,1.),vec2(-.7071,.7071));
  const vec2 V[4]=vec2[4](vec2(.9239,.3827),vec2(.3827,.9239),vec2(-.3827,.9239),vec2(-.9239,.3827));
  float wAt(vec2 p){ return lens.z-texture2D(zMap,p).x*lens.w; }
  void main(){
    vec3 c=clamp(texture2D(picture,uv0).rgb,0.,8.);
    float d=texture2D(zMap,uv0).x, w=lens.z-d*lens.w, z=1./w;
    gl_FragDepth=d;
    if(ink>0.&&z<300.){
      float r1=max(1.,res), r2=max(2.,2.2*res), e1=0., e2=0., bump=0.;
      vec2 g=vec2(0.); vec4 ax=vec4(w);
      for(int i=0;i<4;i++){
        float a1=wAt(uv0+U[i]*r1*px), b1=wAt(uv0-U[i]*r1*px), a2=wAt(uv0+V[i]*r2*px), b2=wAt(uv0-V[i]*r2*px);
        float d1=(2.*w-a1-b1)/w, d2=(2.*w-a2-b2)/w;
        e1=max(e1,d1); e2=max(e2,d2); bump=max(bump,abs(d1));
        g+=U[i]*(a1-b1)+V[i]*(a2-b2);
        if(i==0) ax.xy=vec2(a1,b1);
        if(i==2) ax.zw=vec2(a1,b1);
      }
      float s1=smoothstep(.005,.02,e1), s2=smoothstep(.005,.02,e2), jump=max(s1,s2);
      float distant=smoothstep(12.,60.,z);
      vec2 n=-g/(length(g)+.002*w);
      float wd=1.6*res*weight*max(ink,1.)*mix(.62,1.,jump)*(1.+.3*dot(n,vec2(.55,-.835)))*mix(1.,.7,distant);
      float line=max(s1*clamp(wd/r1,0.,1.),s2*clamp((wd-r1)/(r2-r1),0.,1.))*mix(.9,.25,distant);
      if(crease>0.&&z<60.){
        vec2 t=(uv0*2.-1.)*lens.xy, dt=2.*r1*px*lens.xy;
        vec2 gp=vec2(ax.x-w,ax.z-w)/dt, gm=vec2(w-ax.y,w-ax.w)/dt;
        vec3 n1=normalize(vec3(gp,w-dot(t,gp))), n2=normalize(vec3(gm,w-dot(t,gm)));
        vec3 n3=normalize(vec3(gp.x,gm.y,w-t.x*gp.x-t.y*gm.y)), n4=normalize(vec3(gm.x,gp.y,w-t.x*gm.x-t.y*gp.y));
        float fold=smoothstep(.72,.42,min(dot(n1,n2),dot(n3,n4)))*(1.-smoothstep(.005,.012,bump))*(1.-smoothstep(20.,60.,z));
        line=max(line,fold*.6*min(res,1.)*crease);
      }
      line*=min(ink,1.);
      c=mix(c,c*inkTone+vec3(.006,.0015,.014),line);
      gl_FragColor=vec4(c,1.-line);   // alpha remembers where the ink is, for the glow
      return;
    }
    gl_FragColor=vec4(c,1.);
  }`;

const copy = `
  varying vec2 uv0; uniform sampler2D picture; uniform float exposure;
  void main(){ vec4 c=texture2D(picture,uv0); gl_FragColor=vec4(c.rgb*exposure,c.a); }`;
const gather = `
  varying vec2 uv0; uniform sampler2D picture; uniform float exposure; ${moved}
  void main(){ gl_FragColor=texture2D(picture,moved(uv0))*exposure; }`;

// Depth of field. Each exposure adds how far out of focus every point is
// (minus in front of the focus, plus behind; the HUD is always sharp).
const circle = `
  varying vec2 uv0; uniform sampler2D zMap, hudMap; uniform vec4 lens, dof; uniform float hud, exposure; ${moved}
  void main(){
    vec2 p=moved(uv0);
    float x=(1./(lens.z-texture2D(zMap,p).x*lens.w)-dof.x)/max(dof.y,1e-4);
    float r=sign(x)*clamp((abs(x)-.2)/.8,0.,1.)*dof.z;
    r+=(r<0.?-1.:1.)*dof.w;
    if(hud>0.) r*=1.-texture2D(hudMap,p).a;
    gl_FragColor=vec4(r*exposure);
  }`;
// How far the blurred foreground reaches, in coarse tiles, so sharp things behind it know to look that far.
const reach = `
  varying vec2 uv0; uniform sampler2D picture; uniform vec2 tap; uniform float first, spread;
  void main(){
    float m=0.;
    for(int i=0;i<25;i++){
      vec2 o=vec2(float(i%5)-2.,float(i/5)-2.);
      float v=texture2D(picture,uv0+o*tap).x; v=first>0.?max(-v,0.):v;
      if(spread==0.||v*spread>length(o)-1.) m=max(m,v);
    }
    gl_FragColor=vec4(m);
  }`;
// The blur itself: a disc of taps. A tap counts if its own blur circle reaches
// this point, and nothing behind a point spreads over it further than the
// point itself is blurred, so sharp edges stay clean against a soft background.
const bokeh = `
  varying vec2 uv0; uniform sampler2D picture, cocMap, tile; uniform vec2 px; uniform float unit, fill;
  ${noise}
  void main(){
    vec3 c0=texture2D(picture,uv0).rgb;
    float r0=texture2D(cocMap,uv0).x, a0=abs(r0)*unit;
    if(fill>0.){              // second pass: close the gaps between the taps
      float k=texture2D(picture,uv0).a*.16; vec4 c=vec4(c0,1.)*2.;
      if(k>.2) for(int i=0;i<8;i++){ float a=float(i)*.7854+.39; vec2 o=vec2(cos(a),sin(a))*k*(i%2==0?1.:.55);
        vec4 s=texture2D(picture,uv0+o*px); c+=vec4(s.rgb,1.)*min(1.,s.a/(k*3.)); }
      gl_FragColor=vec4(c.rgb/c.a,1.); return;
    }
    float k=max(a0,texture2D(tile,uv0).x*unit);
    if(k<.6){ gl_FragColor=vec4(c0,a0); return; }
    vec3 acc=c0; float n=1., rad=a0, turn=ign(gl_FragCoord.xy)*6.2832;
    for(int i=0;i<40;i++){
      float f=float(i)+.5, l=sqrt(f/40.)*k, a=f*2.39996+turn;
      vec2 q=uv0+vec2(cos(a),sin(a))*l*px;
      float rs=texture2D(cocMap,q).x, ar=abs(rs)*unit;
      if(rs>r0) ar=min(ar,a0);
      vec3 s=texture2D(picture,q).rgb;
      float wt=clamp(ar-l+1.,0.,1.)*(1.+.5*dot(s,vec3(.3,.6,.1)));
      acc+=s*wt; n+=wt; rad+=ar*wt;
    }
    gl_FragColor=vec4(acc/n,rad/n);
  }`;

// Glow. The picture is shrunk to a small copy of fixed size (so the glow is the
// same at any resolution), halved again and again, then built back up, each
// size adding its own share. "knee" keeps only the bright parts.
const shrink = `
  varying vec2 uv0; uniform sampler2D picture; uniform vec2 tap, knee;
  void main(){
    vec3 c=vec3(0.);
    for(int i=0;i<16;i++){
      vec2 o=vec2(float(i%4)-1.5,float(i/4)-1.5);
      vec3 s=clamp(texture2D(picture,uv0+o*tap).rgb,0.,6.);
      c+=s*(knee.y>0.?smoothstep(knee.x,knee.y,max(s.r,max(s.g,s.b))):1.);
    }
    c/=16.;
    gl_FragColor=vec4(c,dot(c,vec3(.3,.5,.2)));
  }`;
const down = `
  varying vec2 uv0; uniform sampler2D picture; uniform vec2 px; uniform float knee;
  void main(){
    vec4 c=texture2D(picture,uv0)*4.+texture2D(picture,uv0+px)+texture2D(picture,uv0-px)
      +texture2D(picture,uv0+vec2(px.x,-px.y))+texture2D(picture,uv0-vec2(px.x,-px.y));
    c/=8.;
    c*=mix(1.,smoothstep(.06,.7,dot(c.rgb,vec3(.25,.6,.15))),knee);
    gl_FragColor=c;
  }`;
const up = `
  varying vec2 uv0; uniform sampler2D picture, here; uniform vec2 px; uniform vec4 gain, carry;
  void main(){
    vec4 c=texture2D(picture,uv0+vec2(px.x,0.))+texture2D(picture,uv0-vec2(px.x,0.))
      +texture2D(picture,uv0+vec2(0.,px.y))+texture2D(picture,uv0-vec2(0.,px.y))
      +2.*(texture2D(picture,uv0+px*.5)+texture2D(picture,uv0-px*.5)
      +texture2D(picture,uv0+vec2(px.x,-px.y)*.5)+texture2D(picture,uv0-vec2(px.x,-px.y)*.5));
    gl_FragColor=c/12.*carry+texture2D(here,uv0)*gain;
  }`;

// Lens, glow, grade, grain.
const grade = `
  varying vec2 uv0;
  uniform sampler2D picture, glowMap, softMap, inkMap, cocMap, streakMap;
  uniform float frame, res, aspect, flash, bloom, aberration, vignette, grain, exposure, invert, zoomBlur, warp, split, posterize;
  uniform float diffusion, halation, streak, scan, chill, heat, satur, contrast, tooth, focusUnit;
  uniform vec3 tint; uniform vec2 centre, smear;
  ${noise}
  const vec3 W=vec3(.25,.64,.11);
  vec3 shoulder(vec3 c){ return mix(c,min(.8+.3*(1.-exp(-(max(c,.8)-.8)/.3)),1.),step(.8,c)); }
  float grains(vec2 g,vec2 o){
    float fine;
    if(res<.75){ vec2 i=floor(g*.5)*2.+o; fine=(hash(i)+hash(i+vec2(1.,0.))+hash(i+vec2(0.,1.))+hash(i+1.))*.25-.5; }
    else fine=hash(floor(g)+o)-.5;
    return fine+(vnoise(g/2.6+o*1.7)-.5)*.9;
  }
  void main(){
    vec2 d0=uv0-centre;
    vec2 p=centre+d0*(1.+warp*.9*(dot(d0,d0)-.25));
    vec2 d=p-.5;
    // The lens: a colour fringe that only shows toward the corners (so thin
    // ink is never split), seven taps across the spectrum instead of three
    // hard copies. Zoom and smear streaks spread their taps the same way.
    float rr=dot(d*vec2(aspect,1.),d*vec2(aspect,1.));
    vec2 off=d*rr*rr*.038*aberration, sp=vec2(split*.012,0.), sm=smear*vec2(1.,aspect);
    bool streaks=zoomBlur>0.||dot(smear,smear)>0.;
    int n=streaks?24:7;
    float j=ign(gl_FragCoord.xy+mod(frame,64.)*5.588);
    vec3 c=vec3(0.), k=vec3(0.);
    for(int i=0;i<24;i++){
      if(i>=n) break;
      float u=(float(i)+(streaks?j:.5))/float(n), l=streaks?fract(float(i)*.618034+j)*2.-1.:float(i)/3.-1.;
      vec3 wt=max(vec3(l,1.-abs(l),-l),0.)+.02;
      float sc=1.-zoomBlur*.16*u;
      vec2 q=centre+(p-centre)*sc+sm*(u-.5)+off*l*sc;
      c+=wt*(split==0.?texture2D(picture,q).rgb:vec3(texture2D(picture,q+sp).r,texture2D(picture,q).g,texture2D(picture,q-sp).b));
      k+=wt;
    }
    c/=k;
    // Glow: a soft diffusion of the whole picture (held off the ink lines so
    // they keep their weight), a tight hot glow, a red halo, a streak.
    vec2 gf=d*rr*.03*aberration;                       // the glow fringes sooner than the picture, like light in glass
    vec4 hot=texture2D(glowMap,p); hot.r=texture2D(glowMap,p+gf).r; hot.b=texture2D(glowMap,p-gf).b;
    float inked=1.-min(texture2D(inkMap,p).a,1.);
    if(focusUnit>0.) inked*=1.-clamp(abs(texture2D(cocMap,p).x)*focusUnit*.5,0.,1.);
    float b=bloom<1.?bloom:sqrt(bloom);
    // (laid on like a screen, so it fills the dark next to a light without flattening what is already bright)
    c+=texture2D(softMap,p).rgb*.25*diffusion*b*(1.-.85*inked)*(1.-.7*smoothstep(.1,.9,dot(c,W)));
    c+=hot.rgb*bloom*vec3(1.,.92,1.06);
    c+=hot.a*vec3(1.,.28,.1)*.75*halation*b*(1.-.85*smoothstep(.6,1.4,dot(c,W)));   // the red halo sits round a light, not in it
    if(streak>0.) c+=texture2D(streakMap,p).rgb*vec3(.55,.8,1.3)*streak;
    vec2 q=(uv0-.5)*vec2(.9,1.);
    float vg=vignette*smoothstep(.1,.62,dot(q,q));
    c*=exp(-(.55*vg+.14*vg*max(vg-1.,0.))*vec3(1.,.96,.8));                       // corners fall to indigo, never to grey
    c=max(c*exposure*tint*.985,0.);          // a hair under, to sit between the old half-size and full-size pictures
    float y=dot(c,W);
    c=mix(c,y*vec3(.62,1.02,1.5),.45*chill)*mix(vec3(1.),vec3(.86,1.,1.14),chill);
    c=mix(c,pow(c,vec3(1.18))*vec3(1.5,.95,1.02)+y*vec3(.1,0.,.07),.7*heat);
    y=dot(c,W);
    c=mix(vec3(y),c,1.16*satur*(1.+.12*heat));
    if(contrast!=1.) c=.18*pow(max(c,0.)/.18,vec3(contrast));
    c=max(c,0.);
    // Dark greys take a violet cast; shadows are never neutral.
    float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b));
    c=mix(c,y*vec3(1.05,.72,2.5),.5*(1.-smoothstep(0.,.14,y))*(1.-(mx-mn)/(mx+1e-4)));
    // Highlights roll off: half keeping their hue, half bleeding to white; the hottest go all the way to white.
    c=mix(shoulder(c),c*(shoulder(vec3(mx)).x/max(mx,1e-4)),.5*(1.-smoothstep(.9,1.6,mx)));
    c=sRGBTransferOETF(vec4(max(c,0.),1.)).rgb;
    c+=(1.-smoothstep(0.,.3,y))*vec3(.012,.0,.03)*smoothstep(0.,.25,exposure); // violet toe, never dead black
    if(posterize>0.){ vec3 s=c*5., aa=fwidth(s)*.7+1e-4; c=mix(c,(floor(s)+smoothstep(.5-aa,.5+aa,fract(s)))/5.,posterize); }
    c*=1.-scan*.34*(.5-.5*cos(uv0.y*1507.96));
    // The negative creeps down from the highlights, so half way is a solarised picture, not flat grey.
    if(invert>0.){ float th=1.12-1.24*invert; c=mix(c,1.-c,smoothstep(th-.12,th+.12,c)); }
    c=mix(c,vec3(1.,.97,.95),flash);
    vec2 gq=gl_FragCoord.xy/res, o=vec2(mod(frame,61.)*37.,mod(frame,47.)*91.);
    float yd=dot(c,W);
    c*=1.+(vnoise(gq/5.)*.5+vnoise(gq/19.+7.)*.33+vnoise(gq/67.+3.)*.17-.5)*.035*tooth;
    vec3 gr=vec3(grains(gq,o))+(vec3(hash(gq+o+3.1),hash(gq+o+5.7),hash(gq+o+9.3))-.5)*.3;
    c+=gr*.034*grain*mix(.6,1.,smoothstep(0.,.25,yd))*(1.-.6*smoothstep(.6,1.,yd));
    c+=(hash(gl_FragCoord.xy+o+1.3)+hash(gl_FragCoord.xy+o+8.9)-1.)/255.;        // dither, so soft gradients never band
    gl_FragColor=vec4(c,1.);
  }`;

const quad=new T.PlaneGeometry(2,2), screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
function pass(fs,values,extra={}) {
  const uniforms=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
  const mesh=new T.Mesh(quad,new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms,depthTest:false,depthWrite:false,...extra}));
  mesh.frustumCulled=false; mesh.u=uniforms;
  return mesh;
}

export function frameRenderer(r,scene,camera,{w,h,samples,fps,raw},cuts=[]) {
  const info=scene.userData, bg=new T.Color();
  if(raw) return (t,update)=>{update(t);r.setRenderTarget(null);r.setClearColor(0,1);r.render(scene,camera);};
  const msaa=samples<4?4:0, res=w/1080, aspect=w/h;
  const target=(tw,th,o={})=>{
    const x=new T.WebGLRenderTarget(tw,th,{type:T.HalfFloatType,depthBuffer:false,...o});
    x.texture.wrapS=x.texture.wrapT=T.MirroredRepeatWrapping; return x;
  };
  const capture=target(w,h,{depthBuffer:true,depthTexture:new T.DepthTexture(w,h),samples:msaa});
  capture.depthTexture.wrapS=capture.depthTexture.wrapT=T.MirroredRepeatWrapping;
  const stage=target(w,h,{depthBuffer:true,samples:msaa}), over=target(w,h,{samples:msaa}), sum=target(w,h);
  const px=new T.Vector2(1/w,1/h), lens=new T.Vector4(), shake=new T.Vector4(0,0,1,0);
  const add={transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor};
  const show=(to,mesh)=>{r.setRenderTarget(to);r.render(mesh,screenCam);};

  // The ink and the HUD ride in the scene itself, as the first and last things
  // drawn in the second pass, so the see-through things land between them.
  const inker=pass(contour,{picture:capture.texture,zMap:capture.depthTexture,px,lens,inkTone:new T.Vector3(),ink:1,weight:1,crease:1,res},
    {depthTest:true,depthFunc:T.AlwaysDepth,depthWrite:true});
  const lay=pass(copy,{picture:over.texture,exposure:1},{transparent:true,blending:T.CustomBlending,
    blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
  inker.renderOrder=-1e30; lay.renderOrder=1e30; inker.visible=lay.visible=false; scene.add(inker,lay);
  const addUp=pass(gather,{picture:stage.texture,exposure:1/samples,shake,aspect},add);
  const clear=[], solid=[];
  const sort=()=>{
    clear.length=solid.length=0;
    scene.traverseVisible(o=>{
      if(!o.material||o===inker||o===lay) return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]) if(m.visible) (m.transparent&&!m.userData.ink?clear:solid).push(m);
    });
  };
  const hide=(list,off)=>{for(const m of list) m.visible=!off;};

  // Depth of field is only built the first time a shot asks for it.
  let lensBlur=null;
  const focusKit=()=>lensBlur??=(()=>{
    const coc=target(w,h), tiles=[target(Math.ceil(w/8),Math.ceil(h/8)),target(Math.ceil(w/32),Math.ceil(h/32)),target(Math.ceil(w/32),Math.ceil(h/32))];
    const a=target(w,h), b=target(w,h), unit=.011*h;
    return {coc,tiles,a,b,unit,
      mark:pass(circle,{zMap:capture.depthTexture,hudMap:over.texture,lens,dof:new T.Vector4(),hud:0,exposure:1/samples,shake,aspect},add),
      far:pass(reach,{picture:null,tap:new T.Vector2(),first:0,spread:0}),
      disc:pass(bokeh,{picture:null,cocMap:coc.texture,tile:tiles[2].texture,px,unit,fill:0})};
  })();

  // Glow sizes: a base 270 wide whatever the render size, then halves of it.
  const bw=270, bh=Math.round(270*h/w);
  const steps=(n,wide)=>Array.from({length:n},(_,i)=>[0,1].map(()=>target(Math.ceil(bw/2**i),wide?(i?Math.ceil(bh/2):bh):Math.ceil(bh/2**i))));
  const hotLv=steps(6), softLv=steps(6), streakLv=steps(6,true);
  const small=pass(shrink,{picture:null,tap:new T.Vector2(.25/bw,.25/bh),knee:new T.Vector2()});
  const halve=pass(down,{picture:null,px:new T.Vector2(),knee:0});
  const grow=pass(up,{picture:null,here:null,px:new T.Vector2(),gain:new T.Vector4(),carry:new T.Vector4()});
  // Halve down the list, then come back up adding each size's share. Returns the finished texture.
  const pyramid=(lv,gains,{from=0,knee=-1,wide=false}={})=>{
    for(let i=1;i<lv.length;i++){
      const s=lv[i-1][0]; halve.u.picture.value=s.texture; halve.u.px.value.set(1/s.width,wide&&i>1?0:1/s.height); halve.u.knee.value=i===knee?1:0;
      show(lv[i][0],halve);
    }
    let last=lv.at(-1)[0];
    for(let i=lv.length-2;i>=from;i--){
      grow.u.picture.value=last.texture; grow.u.here.value=lv[i][0].texture; grow.u.px.value.set(1/last.width,wide&&i>0?0:1/last.height);
      grow.u.gain.value.set(...gains[i]); grow.u.carry.value.set(...(i===lv.length-2?gains[i+1]:[1,1,1,1]));
      show(lv[i][1],grow); last=lv[i][1];
    }
    return last.texture;
  };
  const final=pass(grade,{picture:sum.texture,glowMap:null,softMap:null,inkMap:sum.texture,cocMap:null,streakMap:null,focusUnit:0,
    frame:0,res,aspect,flash:0,bloom:1,aberration:1,vignette:1,grain:1,exposure:1,invert:0,zoomBlur:0,warp:0,split:0,posterize:0,
    diffusion:1,halation:1,streak:0,scan:0,chill:0,heat:0,satur:1,contrast:1,tooth:1,
    tint:new T.Vector3(1,1,1),centre:new T.Vector2(.5,.5),smear:new T.Vector2()});

  return (t,update)=>{
    r.autoClear=false;
    r.setRenderTarget(sum); r.setClearColor(0x000000,0); r.clear();
    const end=cuts.find(c=>c>t+1e-6)??Infinity;
    const shutter=Math.min(.36/fps,Math.max(end-t-1e-4,0));
    let look=info.look, soften=0;
    for(let i=0;i<samples;i++){
      const f=samples===1?0:(i+.5)/samples;
      for(const k of extras) delete look[k];
      update(t+f*shutter);
      look=info.look;
      if(samples>1){
        const sign=i%2?1:-1, j=(i>>1)+1;
        const jit=n=>i===samples-1&&i%2===0?0:sign*((j*n)%1-.5);
        camera.setViewOffset(w,h,jit(.754877666),jit(.569840291),w,h);
      }
      const ty=Math.tan(camera.fov*Math.PI/360)/(camera.zoom||1);
      lens.set(ty*camera.aspect,ty,1/camera.near,1/camera.near-1/camera.far);
      // Solid things first, into the capture.
      sort(); hide(clear,true);
      r.setRenderTarget(capture); r.setClearColor(bg.setRGB(...look.bg),1); r.clear();
      r.render(scene,camera);
      hide(clear,false);
      const hud=info.hud?.children.length>0;
      if(hud){ r.setRenderTarget(over); r.setClearColor(0x000000,0); r.clear(); r.render(info.hud,info.hudCamera); }
      // Then ink, the see-through things over it, and the HUD, into the stage.
      const u=inker.u;
      u.ink.value=look.ink; u.weight.value=look.inkWidth??1; u.crease.value=look.crease??1; u.inkTone.value.set(...(look.inkTone??[.1,.06,.16]));
      hide(solid,true); inker.visible=true; lay.visible=hud;
      r.setRenderTarget(stage); r.setClearColor(0x000000,1); r.clear();
      r.render(scene,camera);
      hide(solid,false); inker.visible=lay.visible=false;
      if(samples>1) camera.clearViewOffset();
      const [sx=0,sy=0,roll=0]=look.shake??[];
      shake.set(sx,sy*aspect,Math.cos(roll),Math.sin(roll));
      show(sum,addUp);
      const dof=look.dof, strength=dof?.strength??0, blur=look.blur??0;
      if(strength>0||blur>0){
        const k=focusKit();
        if(!soften){ r.setRenderTarget(k.coc); r.setClearColor(0x000000,0); r.clear(); }
        k.mark.u.dof.value.set(dof?.focus??1,dof?.range??1,strength,blur); k.mark.u.hud.value=hud?1:0;
        show(k.coc,k.mark);
        soften=Math.max(soften,strength+blur);
      }
    }
    let picture=sum.texture;
    if(soften){
      const k=lensBlur, [t8,t32,t32b]=k.tiles, u=k.far.u;
      u.picture.value=k.coc.texture; u.tap.value.set(2/w,2/h); u.first.value=1; u.spread.value=0; show(t8,k.far);
      u.picture.value=t8.texture; u.tap.value.set(1/t8.width,1/t8.height); u.first.value=0; show(t32,k.far);
      u.picture.value=t32.texture; u.tap.value.set(1/t32.width,1/t32.height); u.spread.value=k.unit/32; show(t32b,k.far);
      k.disc.u.picture.value=sum.texture; k.disc.u.fill.value=0; show(k.a,k.disc);
      k.disc.u.picture.value=k.a.texture; k.disc.u.fill.value=1; show(k.b,k.disc);
      picture=k.b.texture; final.u.cocMap.value=k.coc.texture;
    }
    final.u.focusUnit.value=soften?lensBlur.unit:0;
    const u=final.u;
    // Glow: the whole picture and its bright parts, each shrunk to the base size and spread.
    small.u.picture.value=picture;
    small.u.knee.value.set(0,0); show(softLv[0][0],small);
    small.u.knee.value.set(.6,1.4); show(hotLv[0][0],small);
    u.softMap.value=pyramid(softLv,[[0],[.1],[.25],[.3],[.25],[.1]].map(([g])=>[g,g,g,g]),{from:1,knee:1});
    u.glowMap.value=pyramid(hotLv,[[.07,0],[.18,.25],[.22,.45],[.25,.3],[.25,0],[.21,0]].map(([g,a])=>[g,g,g,a]));
    const streak=look.streak??0;
    if(streak>0){
      small.u.knee.value.set(1.,2.); show(streakLv[0][0],small);
      u.streakMap.value=pyramid(streakLv,[[0],[.1],[.2],[.3],[.3],[.3]].map(([g])=>[g,g,g,g]),{from:1,wide:true});
    }
    u.picture.value=picture;
    u.frame.value=Math.round(t*fps); u.flash.value=look.flash; u.bloom.value=look.bloom;
    u.aberration.value=look.aberration; u.vignette.value=look.vignette; u.grain.value=look.grain;
    u.exposure.value=look.exposure; u.invert.value=look.invert; u.tint.value.set(...look.tint);
    u.zoomBlur.value=look.zoomBlur; u.warp.value=look.warp; u.split.value=look.split; u.posterize.value=look.posterize;
    u.centre.value.set(...look.centre); u.smear.value.set(...(look.smear??[0,0]));
    u.diffusion.value=look.diffusion??1; u.halation.value=look.halation??1; u.streak.value=streak; u.scan.value=look.scan??0;
    u.chill.value=look.chill??0; u.heat.value=look.heat??0; u.satur.value=look.sat??1; u.contrast.value=look.contrast??1; u.tooth.value=look.paper??1;
    show(null,final);
    r.autoClear=true;
  };
}
