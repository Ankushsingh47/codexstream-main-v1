/* CodeXstream · WORLD
   One continuous particle world. ~100k points are re-arranged by the vertex shader into eleven
   formations (stream, lattice, six service figures, passage, terrain, aperture). Every frame the
   camera, depth of field, pointer and scroll velocity act on the same cloud. No libraries. */
(function () {
  'use strict';
  var cv = document.getElementById('world'), TAU = Math.PI * 2;
  var gl = null;
  try { gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) {}
  if (!gl) { window.WORLD = null; document.documentElement.classList.add('no-gl'); return; }

  var MOB = Math.min(innerWidth, innerHeight) < 700 || /Android|iPhone|iPad/i.test(navigator.userAgent);
  var G = MOB ? 38 : 48, N = G * G * G; /* lattice is a perfect cube of points */
  var M_RING = 288, RINGS = Math.floor(N / M_RING);

  var VS = '#version 300 es\n' +
  'precision highp float;precision highp int;\n' +
  'in vec4 aR;in vec3 aS0;in vec3 aS1;in vec3 aS2;in vec3 aS3;in vec3 aS4;in vec3 aS5;\n' +
  'uniform mat4 uVP;uniform float uTime,uTT,uStir,uBreath,uIntro,uAspect,uPx,uSize,uFocus,uDof,uHover,uGrid,uN,uRings,uPtrV,uFogN,uFogF;\n' +
  'uniform int uA,uB;uniform vec2 uShift,uPtr,uTilt;uniform vec3 uShock;uniform vec3 uBg;\n' +
  'out vec4 vCol;\n' +
  'const float PI=3.14159265,TAU=6.2831853;float gAcc,gSz;\n' +
  'float h11(float n){return fract(sin(n*127.1)*43758.5453);}\n' +
  'mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}\n' +
  'vec3 flow(vec3 p,float t){return vec3(sin(p.y*1.7+t)+sin(p.z*1.3-t*.8),sin(p.z*1.5+t*.9)+sin(p.x*1.4-t),sin(p.x*1.6-t*.7)+sin(p.y*1.2+t*1.1))*.5;}\n' +
  'vec3 knot(float s,int k){float p=2.,q=3.,sc=1.15;if(k==1){p=3.;q=2.;sc=.95;}else if(k==2){p=2.;q=5.;sc=.75;}float rr=2.+cos(q*s);return vec3(rr*cos(p*s),sin(q*s)*1.25,rr*sin(p*s))*sc;}\n' +
  'vec3 pHero(vec4 r){float st=floor(r.w*3.);float w2=fract(r.w*3.);\n' +
  ' if(w2>.88){vec3 d=vec3(h11(r.x*91.7+1.),h11(r.x*53.3+2.),h11(r.x*17.9+3.))*2.-1.;gAcc=0.;return d*vec3(16.,9.,12.);}\n' +
  ' float dir=st==1.?-1.:1.;float s=r.x*TAU+uTime*(.10+.025*st)*dir;int k=int(st);\n' +
  ' vec3 c=knot(s,k),c2=knot(s+.03,k);vec3 T=normalize(c2-c);vec3 N=normalize(cross(T,vec3(.3,1.,.2)));vec3 B=cross(T,N);\n' +
  ' float tr=(.05+.40*pow(r.y,1.9))*(.75+.45*sin(s*3.+st*2.));vec3 p=c+(N*cos(r.z)+B*sin(r.z))*tr;p.yz=rot(.4)*p.yz;\n' +
  ' gAcc=st==2.?.7:.06;return p;}\n' +
  'vec3 pLattice(int vid){float g=uGrid,i=float(vid);float ix=mod(i,g),iy=mod(floor(i/g),g),iz=floor(i/(g*g));\n' +
  ' vec3 p=(vec3(ix,iy,iz)-(g-1.)*.5)*.40;p+=vec3(sin(p.y*.8+uTime*.6),sin(p.z*.7+uTime*.5),sin(p.x*.75+uTime*.7))*.07;\n' +
  ' gAcc=mod(iz,12.)<.5?.9:.02;return p;}\n' +
  'vec3 pShape(vec3 s){vec3 p=s;float ry=sin(uTime*.35)*.35+uTilt.x*.9,rx=uTilt.y*.45;p.xz=rot(ry)*p.xz;p.yz=rot(rx)*p.yz;gAcc=.09;return p;}\n' +
  'vec3 pTunnel(vec4 r,int vid){float ring=floor(float(vid)/288.);float a=(float(vid)-ring*288.)/288.*TAU+ring*.05;float z=6.-ring*(62./uRings);\n' +
  ' float R=2.9+.45*sin(z*.33)+.3*sin(a*3.+z*.25)+(r.y-.5)*.35;vec2 cc=vec2(sin(z*.11)*1.6,cos(z*.09)*1.0);\n' +
  ' gSz=1.25;gAcc=mod(ring,10.)<.5?.92:.03;return vec3(cc+R*vec2(cos(a),sin(a)),z);}\n' +
  'float terr(float x,float z){float f=1.+uHover*.35;return 2.6*sin(x*.11*f+sin(z*.08)*1.8)*cos(z*.1*f+cos(x*.07)*1.5)+1.1*sin(x*.27+z*.19+uTime*.35)*(.5+.5*sin(z*.05))+.45*sin(x*.6-uTime*.6)*sin(z*.5);}\n' +
  'vec3 pTerrain(vec4 r,int vid){float W=ceil(sqrt(uN));float ix=mod(float(vid),W),iz=floor(float(vid)/W);float x=(ix/W-.5)*66.,z=-34.+(iz/W-.5)*66.;\n' +
  ' float h=terr(x,z);gSz=1.9;gAcc=fract(h*.8)<.11?.95:.02;return vec3(x,-3.+h,z)+(r.xyz-.5)*.05;}\n' +
  'vec3 pTorus(vec4 r){vec3 C=vec3(0.,.8,-58.);\n' +
  ' if(r.w>.86){float rad=pow(r.y,.7)*1.5;float z=(fract(r.x*5.+uTime*.12)-.5)*40.;gAcc=.8;return C+vec3(cos(r.z)*rad,sin(r.z)*rad,z);}\n' +
  ' float phi=r.x*TAU+uTime*.12;float rr=1.25*(.35+.65*sqrt(r.y));float Rm=4.2+rr*cos(r.z);gAcc=.4;\n' +
  ' return C+vec3(Rm*cos(phi),Rm*sin(phi),rr*sin(r.z)*1.2);}\n' +
  'vec3 P(int id,vec4 r,int vid){gSz=1.;if(id==0)return pHero(r);if(id==1)return pLattice(vid);\n' +
  ' if(id==2)return pShape(aS0);if(id==3)return pShape(aS1);if(id==4)return pShape(aS2);if(id==5)return pShape(aS3);if(id==6)return pShape(aS4);if(id==7)return pShape(aS5);\n' +
  ' if(id==8)return pTunnel(r,vid);if(id==9)return pTerrain(r,vid);return pTorus(r);}\n' +
  'void main(){int vid=gl_VertexID;vec4 r=aR;\n' +
  ' vec3 pa=P(uA,r,vid);float accA=gAcc,szA=gSz;vec3 pb=pa;float accB=accA,szB=szA;float ti=0.;\n' +
  ' if(uTT>0.){pb=P(uB,r,vid);accB=gAcc;szB=gSz;ti=smoothstep(0.,1.,clamp(uTT*1.8-r.w*.8,0.,1.));}\n' +
  ' vec3 pos=mix(pa,pb,ti);float arc=sin(ti*PI);\n' +
  ' pos+=flow(pos*.3+r.xyz*9.,uTime*.35)*arc*2.6;\n' +
  ' pos+=flow(pos*.55+vec3(0.,0.,uTime*.15),uTime*.5)*(uBreath+uStir);\n' +
  ' if(uIntro<1.){vec3 sc=normalize(vec3(h11(r.x*7.1),h11(r.y*3.3+5.),h11(r.z*1.7+9.))*2.-1.)*(26.+22.*r.w);float ie=1.-pow(1.-clamp(uIntro*1.5-r.w*.5,0.,1.),4.);pos=mix(sc,pos,ie);}\n' +
  ' float acc=mix(accA,accB,ti);bool isAcc=fract(r.w*37.7)<acc;\n' +
  ' vec4 clip=uVP*vec4(pos,1.);float w=clip.w;clip.xy+=uShift*w;vec2 ndc=clip.xy/w;\n' +
  ' vec2 asp=vec2(uAspect,1.);vec2 d=(ndc-uPtr)*asp;float dl=length(d);float infl=smoothstep(.55,0.,dl);infl*=infl;\n' +
  ' vec2 dir=d/(dl+1e-4);vec2 perp=vec2(-dir.y,dir.x);\n' +
  ' ndc+=((dir*.10+perp*.05)*infl*(.7+uPtrV*3.)*clamp(9./w,.5,2.))/asp;\n' +
  ' if(uShock.z>0.){vec2 sd=(ndc-uShock.xy)*asp;float sl=length(sd);float rad=uShock.z*1.5;float k=exp(-pow((sl-rad)/.12,2.))*exp(-uShock.z*1.7);ndc+=(sd/(sl+1e-4))*k*.2/asp;}\n' +
  ' gl_Position=vec4(ndc*w,clip.z,w);\n' +
  ' float coc=clamp(abs(w-uFocus)*uDof,0.,1.);\n' +
  ' float sz=clamp(uSize*mix(szA,szB,ti)*(.55+.9*fract(r.w*91.3))*(10./w),.8,6.)*(1.+coc*2.2);gl_PointSize=sz*uPx;\n' +
  ' float al=(.62+.3*fract(r.w*13.7));al*=mix(1.,.45,coc)/(1.+coc*1.6);al*=smoothstep(.4,2.,w);\n' +
  ' float fog=smoothstep(uFogN,uFogF,w)*.9;vec3 col=isAcc?vec3(1.,.29,.11):vec3(.055,.06,.075);col=mix(col,uBg,fog);vCol=vec4(col,al);}\n';
  var FS = '#version 300 es\nprecision mediump float;in vec4 vCol;out vec4 o;void main(){vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;o=vec4(vCol.rgb,smoothstep(1.,.35,d)*vCol.a);}';

  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  var prog;
  try {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn('world shader', e); window.WORLD = null; document.documentElement.classList.add('no-gl'); return; }
  gl.useProgram(prog);

  /* ---------- the six service figures, drawn on a canvas and sampled into points ---------- */
  var S = 512, WID = 6.6;
  function L(ctx, w, st) { ctx.lineWidth = w; ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.lineCap = ctx.lineJoin = 'round'; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function hatch(c, x, y, w, h, gap) { c.save(); rr(c, x, y, w, h, 6); c.clip(); c.lineWidth = 3; for (var k = -h; k < w; k += gap) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); } c.restore(); }
  var FIGS = [
    /* 0 · browser */
    [[-.9, function (c) { L(c, 8); rr(c, 56, 104, 400, 304, 30); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(56, 160); c.lineTo(456, 160); c.stroke(); }],
     [0, function (c) { L(c, 5); [92, 118, 144].forEach(function (x) { c.beginPath(); c.arc(x, 132, 8, 0, TAU); c.fill(); }); rr(c, 190, 118, 230, 30, 15); c.stroke(); rr(c, 84, 184, 84, 196, 10); c.stroke(); rr(c, 190, 184, 246, 86, 10); c.stroke(); hatch(c, 190, 184, 246, 86, 14); }],
     [.9, function (c) { L(c, 6); rr(c, 196, 290, 108, 84, 12); c.stroke(); rr(c, 326, 290, 110, 84, 12); c.stroke(); c.beginPath(); c.moveTo(360, 318); c.lineTo(360, 368); c.lineTo(374, 354); c.lineTo(392, 372); c.lineTo(400, 366); c.lineTo(384, 349); c.lineTo(404, 346); c.closePath(); c.fill(); }]],
    /* 1 · handset */
    [[-.9, function (c) { L(c, 9); rr(c, 160, 40, 192, 432, 40); c.stroke(); c.lineWidth = 4; rr(c, 176, 74, 160, 364, 18); c.stroke(); }],
     [0, function (c) { L(c, 5); rr(c, 226, 54, 60, 12, 6); c.fill(); for (var j = 0; j < 4; j++) for (var i = 0; i < 3; i++) { rr(c, 196 + i * 46, 108 + j * 50, 34, 34, 10); if ((i + j) % 4 === 1) c.fill(); else c.stroke(); } rr(c, 214, 420 - 0, 84, 8, 4); c.fill(); }],
     [1, function (c) { L(c, 6); rr(c, 70, 190, 220, 62, 16); c.stroke(); c.beginPath(); c.arc(106, 221, 14, 0, TAU); c.fill(); c.lineWidth = 4; c.beginPath(); c.moveTo(136, 210); c.lineTo(250, 210); c.moveTo(136, 232); c.lineTo(214, 232); c.stroke(); L(c, 6); rr(c, 250, 300, 190, 56, 16); c.stroke(); c.beginPath(); c.moveTo(280, 326); c.lineTo(400, 326); c.stroke(); }]],
    /* 2 · growth */
    [[-.8, function (c) { L(c, 7); c.beginPath(); c.moveTo(70, 70); c.lineTo(70, 430); c.lineTo(450, 430); c.stroke(); }],
     [0, function (c) { L(c, 4); [[110, 120], [180, 190], [250, 260], [320, 330], [390, 390]].forEach(function (b, i) { var h = 40 + i * 62; c.fillRect(b[0], 430 - h, 46, h); }); }],
     [.9, function (c) { L(c, 9); c.beginPath(); c.moveTo(100, 340); c.lineTo(200, 270); c.lineTo(290, 300); c.lineTo(440, 130); c.stroke(); c.beginPath(); c.moveTo(440, 130); c.lineTo(392, 138); c.moveTo(440, 130); c.lineTo(432, 178); c.stroke(); [[200, 270], [290, 300]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 14, 0, TAU); c.fill(); }); L(c, 5); [34, 20].forEach(function (r) { c.beginPath(); c.arc(130, 120, r, 0, TAU); c.stroke(); }); }]],
    /* 3 · source */
    [[-.6, function (c) { L(c, 8); rr(c, 40, 120, 432, 272, 26); c.stroke(); }],
     [.2, function (c) { L(c, 26); c.beginPath(); c.moveTo(188, 170); c.lineTo(112, 256); c.lineTo(188, 342); c.stroke(); c.beginPath(); c.moveTo(324, 170); c.lineTo(400, 256); c.lineTo(324, 342); c.stroke(); c.beginPath(); c.moveTo(284, 150); c.lineTo(228, 362); c.stroke(); }],
     [1, function (c) { L(c, 8); [[88, 428, 150], [88, 450, 90]].forEach(function (l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[0] + l[2], l[1]); c.stroke(); }); c.fillRect(300, 418, 28, 38); }]],
    /* 4 · vector */
    [[-.5, function (c) { L(c, 9); c.beginPath(); c.moveTo(80, 390); c.bezierCurveTo(130, 60, 370, 470, 432, 120); c.stroke(); }],
     [.3, function (c) { L(c, 3); c.beginPath(); c.moveTo(80, 390); c.lineTo(130, 60); c.moveTo(432, 120); c.lineTo(370, 470); c.stroke(); c.fillRect(66, 376, 28, 28); c.fillRect(418, 106, 28, 28); [[130, 60], [370, 470]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 15, 0, TAU); c.stroke(); }); }],
     [1, function (c) { L(c, 6); [[400, 84, 34], [446, 112, 34], [418, 138, 34]].forEach(function (s, i) { c.beginPath(); c.arc(s[0], s[1], s[2] - i * 4, 0, TAU); if (i === 0) c.fill(); else c.stroke(); }); }]],
    /* 5 · mechanism */
    [[-.7, function (c) { L(c, 8); var cx = 256, cy = 256, T = 12; c.beginPath(); for (var i = 0; i < T; i++) { var a = i / T * TAU, w = TAU / T; [[a - w * .22, 150], [a - w * .12, 190], [a + w * .12, 190], [a + w * .22, 150]].forEach(function (p, k) { var x = cx + Math.cos(p[0]) * p[1], y = cy + Math.sin(p[0]) * p[1]; (i === 0 && k === 0) ? c.moveTo(x, y) : c.lineTo(x, y); }); } c.closePath(); c.stroke(); c.beginPath(); c.arc(cx, cy, 56, 0, TAU); c.stroke(); }],
     [0, function (c) { L(c, 4); c.beginPath(); c.arc(256, 256, 112, 0, TAU); c.stroke(); for (var i = 0; i < 6; i++) { var a = i / 6 * TAU; c.beginPath(); c.moveTo(256 + Math.cos(a) * 56, 256 + Math.sin(a) * 56); c.lineTo(256 + Math.cos(a) * 112, 256 + Math.sin(a) * 112); c.stroke(); } }],
     [.9, function (c) { L(c, 6); var cx = 408, cy = 408, T = 8; c.beginPath(); for (var i = 0; i < T; i++) { var a = i / T * TAU, w = TAU / T; [[a - w * .22, 56], [a - w * .12, 76], [a + w * .12, 76], [a + w * .22, 56]].forEach(function (p, k) { var x = cx + Math.cos(p[0]) * p[1], y = cy + Math.sin(p[0]) * p[1]; (i === 0 && k === 0) ? c.moveTo(x, y) : c.lineTo(x, y); }); } c.closePath(); c.stroke(); c.beginPath(); c.arc(cx, cy, 22, 0, TAU); c.stroke(); }]]
  ];
  function sampleFig(fig) {
    var pts = [];
    fig.forEach(function (ly) {
      var cn = document.createElement('canvas'); cn.width = cn.height = S; var c = cn.getContext('2d', { willReadFrequently: true });
      c.fillStyle = '#000'; c.fillRect(0, 0, S, S); ly[1](c); var d = c.getImageData(0, 0, S, S).data;
      for (var i = 0; i < S * S; i++) if (d[i * 4] > 140) pts.push([i % S, (i / S) | 0, ly[0]]);
    });
    var out = new Float32Array(N * 3);
    for (var k = 0; k < N; k++) {
      var p = pts[(Math.random() * pts.length) | 0];
      out[k * 3] = ((p[0] + Math.random() - .5) / S - .5) * WID;
      out[k * 3 + 1] = -((p[1] + Math.random() - .5) / S - .5) * WID;
      out[k * 3 + 2] = p[2] * 1.15 + (Math.random() - .5) * .1;
    }
    return out;
  }

  /* ---------- buffers ---------- */
  var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  function attr(name, data, size) {
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    var l = gl.getAttribLocation(prog, name); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0);
  }
  var R = new Float32Array(N * 4); for (var i = 0; i < N; i++) { R[i * 4] = Math.random(); R[i * 4 + 1] = Math.random(); R[i * 4 + 2] = Math.random() * TAU; R[i * 4 + 3] = Math.random(); }
  attr('aR', R, 4);
  FIGS.forEach(function (f, k) { attr('aS' + k, sampleFig(f), 3); });

  /* ---------- uniforms ---------- */
  var U = {}; ['uVP','uTime','uTT','uStir','uBreath','uIntro','uAspect','uPx','uSize','uFocus','uDof','uHover','uGrid','uN','uRings','uPtrV','uFogN','uFogF','uA','uB','uShift','uPtr','uTilt','uShock','uBg'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  var BG = [237 / 255, 234 / 255, 227 / 255];
  gl.uniform1f(U.uGrid, G); gl.uniform1f(U.uN, N); gl.uniform1f(U.uRings, RINGS); gl.uniform3f(U.uBg, BG[0], BG[1], BG[2]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);

  /* ---------- matrices ---------- */
  function persp(f, a, n, fa) { var t = 1 / Math.tan(f / 2), r = 1 / (n - fa); return [t / a,0,0,0, 0,t,0,0, 0,0,(n + fa) * r,-1, 0,0,2 * n * fa * r,0]; }
  function look(e, t, roll) {
    var z = [e[0] - t[0], e[1] - t[1], e[2] - t[2]], l = Math.hypot(z[0], z[1], z[2]) || 1; z = [z[0] / l, z[1] / l, z[2] / l];
    var up = [Math.sin(roll), Math.cos(roll), 0];
    var x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; l = Math.hypot(x[0], x[1], x[2]) || 1; x = [x[0] / l, x[1] / l, x[2] / l];
    var y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1];
  }
  function mul(a, b) { var o = new Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }

  /* ---------- size / adaptive quality ---------- */
  var scale = Math.min(window.devicePixelRatio || 1, MOB ? 1.5 : 2), W = 1, H = 1, ema = 16, frames = 0;
  function size() { W = innerWidth; H = innerHeight; cv.width = Math.round(W * scale); cv.height = Math.round(H * scale); gl.viewport(0, 0, cv.width, cv.height); }
  addEventListener('resize', size); size();

  var last = 0;
  function frame(s) {
    var now = performance.now(), dt = last ? now - last : 16; last = now; ema += (dt - ema) * .05; frames++;
    if (frames % 90 === 0) { if (ema > 24 && scale > .75) { scale = Math.max(.75, scale - .25); size(); } }
    gl.clearColor(BG[0], BG[1], BG[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    var vp = mul(persp(s.cam.fov * Math.PI / 180, W / H, .1, 160), look(s.cam.pos, s.cam.tgt, s.cam.roll));
    gl.uniformMatrix4fv(U.uVP, false, new Float32Array(vp));
    gl.uniform1f(U.uTime, s.t); gl.uniform1f(U.uTT, s.tt); gl.uniform1i(U.uA, s.A); gl.uniform1i(U.uB, s.B);
    gl.uniform1f(U.uStir, s.stir); gl.uniform1f(U.uBreath, s.breath); gl.uniform1f(U.uIntro, s.intro);
    gl.uniform1f(U.uAspect, W / H); gl.uniform1f(U.uPx, scale * (MOB ? .85 : 1)); gl.uniform1f(U.uSize, 2.1);
    gl.uniform1f(U.uFocus, s.focus); gl.uniform1f(U.uDof, s.dof); gl.uniform1f(U.uHover, s.hover);
    gl.uniform2f(U.uShift, s.shift[0], s.shift[1]); gl.uniform2f(U.uPtr, s.ptr[0], s.ptr[1]); gl.uniform1f(U.uPtrV, s.ptrV); gl.uniform2f(U.uTilt, s.tilt[0], s.tilt[1]);
    gl.uniform3f(U.uShock, s.shock[0], s.shock[1], s.shock[2]);
    gl.uniform1f(U.uFogN, s.fog[0]); gl.uniform1f(U.uFogF, s.fog[1]);
    gl.drawArrays(gl.POINTS, 0, N);
  }
  window.WORLD = { frame: frame, mobile: MOB, count: N };
})();
