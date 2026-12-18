import * as THREE from 'three';

// Painted in a common coordinate system, with the joint between the words at y=0.
// Each entry is a silhouette, the light along its crown, and a dry-brush glint.
const F = [
  'M3 13 Q4 5 13 5 Q93 -4 187 3 Q196 4 194 13 L181 82 Q180 88 172 87 Q124 82 91 87 L90 122 Q119 117 156 119 Q163 119 162 126 L155 188 Q154 194 146 193 Q113 190 89 193 L94 278 Q95 286 86 287 L14 296 Q6 297 7 288 Q15 155 3 13Z',
  'M16 58 L14 21 Q14 15 22 15 Q91 6 181 13 Q95 14 28 26 L22 63Z',
  'M100 132 Q125 126 149 130 L144 138 Q123 134 100 136Z',
];
const R = [
  'M4 14 Q5 8 15 7 C97 -5 203 -12 203 78 Q205 144 152 163 Q177 222 219 268 Q225 276 214 279 L134 299 Q127 301 124 293 L84 193 L88 281 Q88 288 80 288 L10 284 Q2 284 3 276 Q14 166 4 14Z M84 70 L83 130 C125 131 136 61 84 70Z',
  'M17 53 L15 24 Q15 18 23 17 Q124 -1 163 28 Q124 10 30 27 L23 55Z',
  'M112 189 L148 272 L141 274 Q122 233 112 189Z',
];
const E = [
  'M4 12 Q4 5 12 5 L171 0 Q180 0 178 9 L169 74 Q168 82 160 81 Q113 76 83 82 L82 112 L142 110 Q149 110 148 116 L143 173 Q143 180 135 179 L82 177 L84 211 Q120 215 176 205 Q185 204 184 213 L181 282 Q181 291 171 291 L9 288 Q2 288 3 280 Q12 139 4 12Z',
  'M17 50 L15 21 Q15 15 23 15 L163 10 L29 25 L23 52Z',
  'M93 224 Q129 227 171 217 L166 227 Q137 231 93 224Z',
];
const A = [
  'M-6 277 Q34 160 57 12 Q58 5 65 5 L173 0 Q181 0 182 9 Q211 182 248 279 Q251 287 242 288 L164 294 Q157 295 156 287 L147 240 L88 242 L81 290 Q80 297 72 296 L0 287 Q-10 286 -6 277Z M97 176 L135 174 Q124 117 115 78 Q104 125 97 176Z',
  'M50 102 L66 21 Q67 15 74 15 L164 11 L79 25Z',
  'M162 248 L171 277 L165 279Z',
];
const L = [
  'M5 12 Q4 4 12 4 L95 0 Q104 -1 103 8 Q89 125 92 204 Q132 205 176 194 Q186 192 185 201 L182 277 Q182 284 174 285 L8 293 Q0 293 1 284 Q13 162 5 12Z',
  'M18 78 L16 21 Q16 14 23 14 L90 10 L30 24Z',
  'M103 216 Q137 217 172 207 L168 217 Q135 222 103 216Z',
];
const boot = [
  'M4 14 Q4 7 12 6 L95 -1 Q106 -2 104 8 Q88 116 91 202 Q146 196 209 159 Q222 151 220 165 L210 252 Q209 261 200 265 Q114 301 7 298 Q-2 298 0 289 Q13 156 4 14Z',
  'M17 66 L15 22 Q15 16 23 16 L91 10 L28 25Z',
  'M103 214 Q152 205 206 174 L202 188 Q153 211 103 214Z',
];

const rows = [
  [[F,-394,-296,1,1,-2], [R,-195,-289,.99,.97,1],
    [E,16,-296,1,1,-1], [E,208,-308,1.04,1.03,2]],
  [[F,-386,7,1.04,1.09,-3], [A,-207,8,1,1.04,0],
    [L,47,11,1,1.01,1], [boot,240,-2,1,1,-1]],
];
const ink = '#321637';
const cream = '#fffbd1';

function draw(c, d, color, stroke, width) {
  const p = new Path2D(d);
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
  if (color) {
    c.fillStyle = color;
    c.fill(p, 'evenodd');
  }
}

function gradient(c, stops) {
  const g = c.createLinearGradient(0,0,12,296);
  for (const [t,color] of stops) g.addColorStop(t,color);
  return g;
}

function word(c, row) {
  // Ink the whole silhouette before painting the individual planes of the relief.
  for (let pass=0; pass<3; pass++) {
    for (const [[letter,shine,fleck],x,y,w,h,angle] of rows[row]) {
      c.save();
      c.translate(x,y);
      c.rotate(angle*Math.PI/180);
      c.scale(w,h);
      if (pass < 2) {
        const side = gradient(c, [[0,'#ff793a'],[.45,'#f4421c'],[1,'#cf2034']]);
        for (let depth=30; depth>=0; depth-=5) {
          c.save();
          c.translate(-depth*.52,depth);
          if (!pass) draw(c,letter,ink,ink,31);
          else {
            const color = depth===30 ? '#941d3e' : side;
            draw(c,letter,color,color,9);
          }
          c.restore();
        }
      } else {
        const face = gradient(c,[[0,'#fff38b'],[.34,'#ffdf45'],[.69,'#ffc132'],[1,'#ff8d39']]);
        draw(c,letter,face,ink,13);
        c.save();
        c.clip(new Path2D(letter),'evenodd');
        draw(c,letter,null,'#ff7823',21);
        c.translate(-3,-8);
        draw(c,letter,face);
        c.restore();
        draw(c,shine,cream);
        draw(c,fleck,'#fff59f');
      }
      c.restore();
    }
  }
}

function spark(c,x,y,r,angle) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(r,r);
  draw(c,'M0 -1.4 Q.12 -.13 1 0 Q.1 .12 0 1.4 Q-.11 .15 -1 0 Q-.12 -.13 0 -1.4Z',cream,ink,.19);
  c.restore();
}

function credit(c) {
  c.save();
  c.transform(1,0,.13,1,0,0);
  c.font = '900 38px Helvetica, Arial, sans-serif';
  c.textAlign = 'center';
  c.fillStyle = cream;
  c.strokeStyle = ink;
  c.lineWidth = 9;
  const line = 'A COMPILM FILM';
  const width = ch => c.measureText(ch).width+6;
  let x = -[...line].reduce((n,ch)=>n+width(ch),0)/2;
  for (const ch of line) {
    const mid=x+width(ch)/2;
    c.strokeText(ch,mid,-358);
    c.fillText(ch,mid,-358);
    x+=width(ch);
  }
  for (const sign of [-1,1]) {
    c.save();
    c.scale(sign,1);
    draw(c,`M${x+14} -378 l101 6 -101 6Z`,cream,ink,7);
    c.restore();
  }
  c.restore();
}

function flourish(c) {
  draw(c,'M-320 396 Q-21 327 263 351 C331 357 324 394 262 409 Q289 387 231 383 Q-59 365 -320 396Z','#f54520',ink,17);
  draw(c,'M-320 396 Q-21 327 263 351 Q300 355 304 367 Q154 343 -320 396Z','#ffda37');
  draw(c,'M-92 360 Q73 338 228 350 Q82 346 -92 360Z',cream);
}

function layer(row) {
  const canvas = document.createElement('canvas');
  const center = row ? 192 : -192;
  canvas.width = 2320;
  canvas.height = 1200;
  const c = canvas.getContext('2d');
  c.setTransform(2,0,0,2,1160,600-2*center);
  c.lineJoin = c.lineCap = 'round';
  c.transform(1,-.105,-.13,1,0,0);
  if (row) {
    c.save();
    c.translate(4,30);
    flourish(c);
    c.restore();
    spark(c,423,365,34,.3);
    spark(c,478,309,15,.3);
  } else {
    credit(c);
    spark(c,-467,-217,33,-.2);
    spark(c,-433,-297,14,-.2);
  }
  word(c,row);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1160/270,600/270),
    new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false,
      fog:false,toneMapped:false}));
  mesh.renderOrder = 900+row;
  return mesh;
}

// Seconds since cue, vertical offset, scale x/y, rotation. Land, compress, rebound.
const keys = [
  [0,3.85,.53,1.27,-.15], [.115,.38,.91,1.16,-.03],
  [.16,-.12,1.075,.8,.035], [.24,.07,.97,1.075,-.018],
  [.32,-.025,1.02,.966,.008], [.43,0,1,1,0],
];

export default class Title {
  constructor() {
    this.root = new THREE.Group();
    this.rows = [layer(0),layer(1)];
    this.root.add(...this.rows);
    this.pose(0);
  }
  pose(t) {
    this.root.visible = t>=58 && t<=60;
    if (!this.root.visible) return;
    for (let i=0;i<2;i++) {
      const m = this.rows[i];
      const u = t-58-i*.205;
      m.visible = u>=0;
      if (!m.visible) continue;
      let k=1;
      while (k<keys.length-1 && u>keys[k][0]) k++;
      const a=keys[k-1], b=keys[k];
      const v=Math.min(1,(u-a[0])/(b[0]-a[0]));
      const f=k<3?v:v*v*(3-2*v);
      const at = j=>a[j]+(b[j]-a[j])*f;
      // FALL has farther to travel from the bottom of the portrait frame.
      const travel = at(1)+(i && k===1 ? .7*(1-f) : 0);
      m.position.set(0,.35+(i?-1:1)*(192/270+travel),0);
      m.scale.set(at(2),at(3),1);
      m.rotation.z=at(4);
    }
  }
}
