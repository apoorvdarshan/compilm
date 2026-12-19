// Shared GLSL: hashes, value noise, a few distance helpers. Colours are written
// as sRGB in the shaders and converted with lin() because the film is
// accumulated and graded in linear light.
export const lib = `
float h11(float n){return fract(sin(n*127.1+.37)*43758.5453);}
float h21(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);}
float sdSeg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h);}
float sdBox(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// Distance to a quadratic curve and the position along it, for tapered strokes.
vec2 sdCurve(vec2 p,vec2 a,vec2 b,vec2 c){
  float best=1e9,at=0.;vec2 prev=a;
  for(int i=1;i<=10;i++){
    float t=float(i)/10.;vec2 q=mix(mix(a,b,t),mix(b,c,t),t);
    vec2 pa=p-prev,ba=q-prev;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    float d=length(pa-ba*h);if(d<best){best=d;at=(float(i)-1.+h)/10.;}
    prev=q;
  }
  return vec2(best,at);
}
`;

// Fragment shaders only (uses fwidth): a tapered ink stroke along a curve.
export const draw = `
float stroke(vec2 p,vec2 a,vec2 b,vec2 c,float w){
  vec2 d=sdCurve(p,a,b,c);float taper=sin(3.14159*clamp(d.y,0.,1.));
  float ww=w*(.25+.75*taper);float aa=fwidth(p.x)+1e-5;
  return smoothstep(ww+aa,ww-aa,d.x);
}
`;
