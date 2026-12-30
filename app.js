/* CodeXstream · Atlas. Scroll is a flight path through one continuous particle world. */
(function () {
  'use strict';
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function cl(x, a, b) { return Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x)); }
  function ss(a, b, x) { if (b <= a) return x >= a ? 1 : 0; var t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var PMAX = 13.3, vh = innerHeight, vw = innerWidth, MOB = innerWidth < 800;
  var spacer = $('#spacer');
  function layout() { vh = innerHeight; vw = innerWidth; MOB = vw < 800; spacer.style.height = ((PMAX + 1) * vh) + 'px'; }
  layout(); addEventListener('resize', layout);

  /* paper grain */
  (function () {
    var c = document.createElement('canvas'); c.width = c.height = 160; var x = c.getContext('2d'), d = x.createImageData(160, 160);
    for (var i = 0; i < d.data.length; i += 4) { var v = 205 + Math.random() * 50; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); $('.grain').style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')';
  })();

  /* split display type into words */
  $$('[data-split]').forEach(function (h) {
    var i = 0;
    (function walk(n) { [].slice.call(n.childNodes).forEach(function (c) {
      if (c.nodeType === 3) { var f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(function (t) { if (!t) return; if (/^\s+$/.test(t)) { f.appendChild(document.createTextNode(' ')); return; } var w = document.createElement('span'); w.className = 'w'; var s = document.createElement('span'); s.textContent = t; s.style.setProperty('--i', i++); w.style.setProperty('--i', i); w.appendChild(s); f.appendChild(w); }); c.replaceWith(f); }
      else if (c.nodeType === 1) walk(c); }); })(h);
  });

  /* ---------- camera path ---------- */
  function cxz(z) { return Math.sin(z * .11) * 1.6; } function cyz(z) { return Math.cos(z * .09); }
  /* P, pos(3), tgt(3), fov, roll, focus, shiftDesk(2), shiftMob(2) */
  var K = [
    [0, 1.2, .7, 11.8, 0, 0, 0, 38, 0, 11.8, .34, 0, 0, .27],
    [1.0, -3.2, 1.4, 10.6, 0, 0, 0, 40, .04, 10.6, .2, 0, 0, .22],
    [1.8, 0, .5, 15.5, 0, 0, 0, 42, 0, 14, 0, 0, 0, 0],
    [2.5, .4, .1, 3.2, 0, 0, -6, 60, .1, 5.5, 0, 0, 0, 0],
    [3.1, 0, 0, 9, 0, 0, 0, 38, 0, 9, .1, 0, 0, .1],
    [3.5, 0, .2, 10.8, 0, 0, 0, 38, 0, 10.8, .30, 0, 0, .27],
    [6.0, 0, .2, 10.8, 0, 0, 0, 38, 0, 10.8, .30, 0, 0, .27],
    [6.8, cxz(5), cyz(5), 5, cxz(-2), cyz(-2), -2, 60, 0, 5, 0, 0, 0, 0],
    [9.0, cxz(-40), cyz(-40), -40, cxz(-47), cyz(-47), -47, 60, 0, 5, 0, 0, 0, 0],
    [9.8, 0, 17, -12, 0, -3, -34, 46, 0, 22, 0, 0, 0, 0],
    [10.5, 0, 3.6, -16, 0, -1.6, -40, 50, 0, 14, 0, 0, 0, 0],
    [11.3, 0, 2.6, -38, 0, -.6, -60, 50, 0, 14, 0, 0, 0, 0],
    [12.2, 0, 1.0, -44, 0, .8, -58, 46, 0, 14, 0, 0, 0, 0],
    [12.9, 0, .9, -51.5, 0, .8, -70, 52, 0, 10, 0, 0, 0, 0],
    [13.3, 0, .9, -54.5, 0, .8, -80, 56, 0, 10, 0, 0, 0, 0]
  ];
  var NV = K[0].length - 1;
  function herm(p0, p1, m0, m1, t, h) { var t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * h * m1; }
  function camKey(P) {
    P = cl(P, 0, PMAX); var i = 0; while (i < K.length - 2 && P > K[i + 1][0]) i++;
    var a = K[i], b = K[i + 1], pa = K[Math.max(i - 1, 0)], nb = K[Math.min(i + 2, K.length - 1)], h = b[0] - a[0], t = (P - a[0]) / h, o = [];
    for (var j = 1; j <= NV; j++) {
      var m0 = (b[j] - pa[j]) / ((b[0] - pa[0]) || 1), m1 = (nb[j] - a[j]) / ((nb[0] - a[0]) || 1);
      o.push(herm(a[j], b[j], m0, m1, t, h));
    }
    return o;
  }

  /* ---------- chapters, figures ---------- */
  var CH = [[0, '01', 'Signal'], [1.25, '02', 'Structure'], [3.2, '03', 'Capabilities'], [6.4, '04', 'Method'], [9.4, '05', 'Work'], [11.6, '06', 'Contact']];
  var FIGN = ['Stream', 'Lattice', 'Browser', 'Handset', 'Growth', 'Source', 'Vector', 'Mechanism', 'Passage', 'Terrain', 'Aperture'];

  /* scenes: opacity window in P */
  var SC = [
    { el: $('#s0'), a: [-1, -.5], b: [.55, 1.1] }, { el: $('#s1'), a: [1.45, 1.9], b: [2.9, 3.25] }, { el: $('#s2'), a: [3.3, 3.8], b: [6.0, 6.5] },
    { el: $('#s3'), a: [6.6, 7.1], b: [9.0, 9.5] }, { el: $('#s4'), a: [9.6, 10.1], b: [11.2, 11.7] }, { el: $('#s5'), a: [11.9, 12.5], b: [99, 100] }
  ];
  var notes = $$('.note').map(function (n) { return { el: n, w: n.dataset.win.split(' ').map(Number) }; });
  var steps = $$('.stp'), svBtns = $$('#svl button'), svDesc = $$('#sdesc p'), pwItems = $$('#pw li');

  /* ---------- input ---------- */
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, v: 0 }, shockAge = 0, shockPos = [0, 0], card = $('#card3d'), cur = $('.cur'), cx = 0, cy = 0, rx0 = 0, ry0 = 0;
  addEventListener('pointermove', function (e) {
    ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = -(e.clientY / innerHeight * 2 - 1); rx0 = e.clientX; ry0 = e.clientY;
    cur.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
    var t = e.target.closest && e.target.closest('a,button,li[data-i],.card3d'); cur.classList.toggle('hov', !!t);
  }, { passive: true });
  addEventListener('pointerdown', function (e) { cur.classList.add('dn'); if (e.target.closest && e.target.closest('a,button')) return; shockPos = [e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)]; shockAge = .001; }, { passive: true });
  addEventListener('pointerup', function () { cur.classList.remove('dn'); });
  card.addEventListener('pointermove', function (e) { var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; card.firstElementChild.style.setProperty('--ry', (x * 14).toFixed(1) + 'deg'); card.firstElementChild.style.setProperty('--rx', (-y * 14).toFixed(1) + 'deg'); });
  card.addEventListener('pointerleave', function () { card.firstElementChild.style.setProperty('--ry', '0deg'); card.firstElementChild.style.setProperty('--rx', '0deg'); });

  /* services: scroll picks a figure, hover/tap overrides it */
  var svHover = null, svHoldUntil = 0;
  svBtns.forEach(function (b) {
    var i = +b.dataset.i;
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') svHover = i; });
    b.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && svHover === i) svHover = null; });
    b.addEventListener('focus', function () { svHover = i; }); b.addEventListener('blur', function () { if (svHover === i) svHover = null; });
    b.addEventListener('click', function () { svHover = i; svHoldUntil = performance.now() + 4000; });
  });
  var pwHover = null;
  pwItems.forEach(function (li) { var i = +li.dataset.i; li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') pwHover = i; }); li.addEventListener('pointerleave', function () { if (pwHover === i) pwHover = null; }); });

  /* ---------- navigation ---------- */
  var idx = $('#idx'), idxBtn = $('#idxBtn');
  function toggleIdx(open) { open = open == null ? !idx.classList.contains('open') : open; idx.hidden = false; idx.classList.toggle('open', open); idxBtn.setAttribute('aria-expanded', open); }
  idxBtn.addEventListener('click', function () { toggleIdx(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') toggleIdx(false); });
  var anim = null;
  function jump(P) {
    var y0 = scrollY, y1 = P * vh, t0 = performance.now(), D = RM ? 1 : cl(Math.abs(y1 - y0) / vh * 220, 700, 2600);
    cancelAnimationFrame(anim);
    (function s(now) { var t = cl((now - t0) / D), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; scrollTo(0, y0 + (y1 - y0) * e); if (t < 1) anim = requestAnimationFrame(s); })(t0);
  }
  $$('[data-p]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); toggleIdx(false); jump(+a.dataset.p); }); });
  addEventListener('wheel', function () { cancelAnimationFrame(anim); }, { passive: true }); addEventListener('touchstart', function () { cancelAnimationFrame(anim); }, { passive: true });

  /* ---------- state ---------- */
  var S = 0, lastS = 0, vel = 0, t0 = performance.now(), last = t0, loaded = false, introStart = 0, intro = 0, frames = 0;
  var morph = { a: 0, b: 0, t: 1 }, hoverV = 0, svShown = 0, svWant = 0;
  var WS = { t: 0, A: 0, B: 0, tt: 0, stir: 0, breath: .1, intro: 0, focus: 11, dof: .07, hover: 0, shift: [0, 0], ptr: [0, 0], ptrV: 0, tilt: [0, 0], shock: [0, 0, 0], fog: [16, 70], cam: { pos: [0, 0, 12], tgt: [0, 0, 0], fov: 38, roll: 0 } };
  var elCnum = $('#cnum'), elCname = $('#cname'), elFig = $('#figt'), elCoord = $('#coord'), elProg = $('#prog'), lastCh = -1, lastFig = '';

  /* chapter morph timeline -> (A, B, t) */
  function morphAt(P, dt) {
    var want = svWant; /* services */
    if (want !== morph.b) { morph.a = morph.t > .5 ? morph.b : morph.a; morph.b = want; morph.t = 0; }
    morph.t = Math.min(1, morph.t + dt / (RM ? .01 : 1.15)); if (morph.t >= 1) morph.a = morph.b;
    var sv = 2 + morph.b, r;
    if (P < .8) r = [0, 0, 0];
    else if (P < 1.6) r = [0, 1, ss(.8, 1.6, P)];
    else if (P < 3.0) r = [1, 1, 0];
    else if (P < 3.5) r = [1, 2 + morph.b, ss(3.0, 3.5, P)];
    else if (P < 6.0) r = morph.t < 1 ? [2 + morph.a, 2 + morph.b, morph.t] : [sv, sv, 0];
    else if (P < 6.8) r = [sv, 8, ss(6.0, 6.8, P)];
    else if (P < 9.0) r = [8, 8, 0];
    else if (P < 9.8) r = [8, 9, ss(9.0, 9.8, P)];
    else if (P < 11.2) r = [9, 9, 0];
    else if (P < 12.0) r = [9, 10, ss(11.2, 12.0, P)];
    else r = [10, 10, 0];
    return r;
  }

  function tick(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now; var T = (now - t0) / 1000; frames++;
    /* smoothed scroll */
    var y = scrollY; S += (y - S) * (RM ? 1 : 1 - Math.exp(-dt * 5.2)); vel += (Math.abs(S - lastS) - vel) * .12; lastS = S;
    var P = cl(S / vh, 0, PMAX);
    /* pointer */
    ptr.x += (ptr.tx - ptr.x) * .09; ptr.y += (ptr.ty - ptr.y) * .09;
    var pv = Math.hypot(ptr.tx - ptr.x, ptr.ty - ptr.y); ptr.v += (pv - ptr.v) * .1;
    root.style.setProperty('--mx', (ptr.x * -1).toFixed(3)); root.style.setProperty('--my', (ptr.y).toFixed(3));
    /* intro */
    if (loaded && introStart) intro = Math.min(1, (now - introStart) / 3600);
    /* services target index */
    var scrollIdx = cl(Math.floor((P - 3.5) / 2.5 * 6), 0, 5);
    if (svHoldUntil && now > svHoldUntil) { svHoldUntil = 0; if (!svHoverPointer()) svHover = null; }
    svWant = (P > 3.3 && P < 6.3 && svHover != null) ? svHover : scrollIdx;
    /* work target */
    var workIdx = cl(Math.floor((P - 9.95) / 1.2 * 3), 0, 2); var pw = pwHover != null ? pwHover : workIdx;
    hoverV += (pw * .9 - hoverV) * (1 - Math.exp(-dt * 2.4));
    /* morph */
    var m = morphAt(P, dt);
    /* camera */
    var k = camKey(P), pos = [k[0], k[1], k[2]], tgt = [k[3], k[4], k[5]], fov = k[6], roll = k[7], focus = k[8], sh = MOB ? [k[11], k[12]] : [k[9], k[10]];
    if (P >= 6.8 && P <= 9.0) {
      var u = (P - 6.8) / 2.2, e = u * u * (3 - 2 * u) * .3 + u * .7, zc = 5 - 45 * e;
      pos = [cxz(zc), cyz(zc), zc]; tgt = [cxz(zc - 7), cyz(zc - 7), zc - 7]; roll = (cxz(zc - 7) - cxz(zc)) * .16; fov = 60 + vel * .25;
    }
    if (MOB) { var wf = (1 - ss(1.2, 1.8, P)) + ss(3.0, 3.4, P) * (1 - ss(6.3, 6.8, P)); var f = 1 + .75 * cl(wf); pos = [tgt[0] + (pos[0] - tgt[0]) * f, tgt[1] + (pos[1] - tgt[1]) * f, tgt[2] + (pos[2] - tgt[2]) * f]; }
    var calm = 1 - ss(6.5, 7, P) * (1 - ss(9, 9.4, P));
    pos[0] += ptr.x * .55 * calm + Math.sin(T * .15) * 1.0 * (1 - ss(0, 1.2, P)); pos[1] += ptr.y * .35 * calm;
    /* world state */
    WS.t = T; WS.A = m[0]; WS.B = m[1]; WS.tt = m[2]; WS.intro = RM ? 1 : intro;
    WS.stir += (cl(vel / 70, 0, 1) * .9 - WS.stir) * .1; WS.breath = P < 1.4 ? .12 : .05;
    WS.fog = P > 9 ? [20, 120] : [16, 70]; WS.focus = focus; WS.dof = P > 6.7 && P < 9.1 ? .09 : .065; WS.hover = hoverV; WS.shift = sh; WS.ptr = [ptr.x, ptr.y]; WS.ptrV = cl(ptr.v * 6, 0, 1);
    WS.tilt = [ptr.x, ptr.y];
    if (shockAge > 0) { shockAge += dt; if (shockAge > 2.6) shockAge = 0; } WS.shock = [shockPos[0], shockPos[1], shockAge];
    WS.cam.pos = pos; WS.cam.tgt = tgt; WS.cam.fov = fov; WS.cam.roll = roll;
    if (window.WORLD) WORLD.frame(WS);

    /* scenes */
    SC.forEach(function (s, i) {
      var inn = ss(s.a[0], s.a[1], P), out = ss(s.b[0], s.b[1], P), o = inn * (1 - out), el = s.el;
      if (o < .002) { if (el.style.visibility !== 'hidden') { el.style.visibility = 'hidden'; el.classList.remove('on', 'live'); } return; }
      el.style.visibility = 'visible'; el.style.opacity = o.toFixed(3);
      el.style.transform = 'perspective(1400px) translate3d(0,' + ((1 - inn) * 46 - out * 46).toFixed(1) + 'px,' + (-out * 120).toFixed(0) + 'px) rotateX(' + ((1 - inn) * 7 + out * -5).toFixed(2) + 'deg)';
      el.classList.toggle('live', o > .5); el.classList.toggle('on', o > .3 && loaded);
    });
    /* structure notes fly past the camera */
    notes.forEach(function (n) { var i = ss(n.w[0], n.w[1], P), o = ss(n.w[2], n.w[3], P), a = i * (1 - o); n.el.style.opacity = a.toFixed(3); n.el.style.transform = 'perspective(900px) translate3d(0,0,' + (-260 * (1 - i) + 220 * o).toFixed(0) + 'px) rotateY(' + ((1 - i) * -16 + o * 10).toFixed(1) + 'deg)'; });
    /* method steps: each one rushes toward the camera, then passes it */
    if (P > 6.4 && P < 9.6) { var tp = 6.8, tl = 2.2; steps.forEach(function (el, i) { var pi = tp + tl * (i + .5) / 6, d = P - pi, a = Math.exp(-d * d / .02), sc = .42 * Math.exp(d * 3.3) + .46; el.style.opacity = a.toFixed(3); el.style.transform = 'translate3d(-50%,-50%,0) scale(' + sc.toFixed(3) + ')'; el.style.visibility = a < .01 ? 'hidden' : 'visible'; }); }
    /* services */
    var sidx = morph.t > .5 ? morph.b : morph.a; if (P < 3.4) sidx = morph.b;
    svBtns.forEach(function (b, i) { b.classList.toggle('on', i === sidx); }); svDesc.forEach(function (p, i) { p.classList.toggle('on', i === sidx); });
    pwItems.forEach(function (li, i) { li.classList.toggle('on', i === pw); });
    /* HUD */
    var ci = 0; for (var q = 0; q < CH.length; q++) if (P >= CH[q][0]) ci = q;
    if (ci !== lastCh) { lastCh = ci; elCnum.textContent = CH[ci][1]; elCname.textContent = CH[ci][2]; }
    var fid = m[2] > .5 ? m[1] : m[0], ft = 'FIG. ' + (fid < 9 ? '0' : '') + (fid + 1) + ' · ' + FIGN[fid]; if (ft !== lastFig) { lastFig = ft; elFig.textContent = ft; }
    if (frames % 3 === 0) elCoord.textContent = 'x ' + pos[0].toFixed(2) + ' · y ' + pos[1].toFixed(2) + ' · z ' + pos[2].toFixed(2);
    elProg.style.width = (P / PMAX * 100).toFixed(1) + '%';
    if (cur) { cx += (rx0 - cx) * .2; }
    requestAnimationFrame(tick);
  }
  function svHoverPointer() { return !!document.querySelector('#svl button:hover'); }

  /* ---------- boot ---------- */
  var ldb = $('#ldb'); ldb.style.width = '60%';
  function start() { if (loaded) return; loaded = true; ldb.style.width = '100%'; setTimeout(function () { document.body.classList.remove('loading'); introStart = performance.now(); }, 450); }
  if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { setTimeout(start, 500); }); else setTimeout(start, 900);
  requestAnimationFrame(tick);
  window.__cx = { P: function () { return cl(S / vh, 0, PMAX); }, vh: function () { return vh; }, jump: jump };
})();
