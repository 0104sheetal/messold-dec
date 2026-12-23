/* LiquidStage: the opening of the KimTrue case study. WebGL 1, no dependencies.
   Two of Kimtrue's photographs (a macro of the cleansing balm's surface, and the jar) are drawn on one full-screen quad.
   - flow:   the macro surface moves like a liquid (displacement from a flowing noise field);
   - front:  a refractive front spreads out from the centre and dissolves the macro into the jar, with a lens-like rim
             (offset sampling and a slight chromatic split along the edge);
   - camera: the jar image is sampled from a close crop on the label out to the full packshot (macro-to-wide);
   - lens:   on desktop a soft droplet lens follows the cursor (foreground depth).
   State (set by GSAP): flow, front, zoom, lens, mx, my. Call draw() after changing it; destroy() frees everything. */
var LiquidStage = (function () {
  'use strict';
  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'varying vec2 v;uniform sampler2D uA,uB;uniform vec2 uRes;uniform float uT,uFlow,uFront,uZoomA,uZoomB,uLens,uFocusY;uniform vec2 uM;uniform vec3 uBg;',
    // 2D simplex noise (Ashima Arts / Stefan Gustavson, MIT)
    'vec3 pm(vec3 x){return mod(((x*34.)+1.)*x,289.);}',
    'float sn(vec2 v){const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);',
    ' vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);',
    ' vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.);vec3 p=pm(pm(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));',
    ' vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m=m*m;m=m*m;',
    ' vec3 x=2.*fract(p*C.www)-1.;vec3 h=abs(x)-.5;vec3 ox=floor(x+.5);vec3 a0=x-ox;',
    ' m*=1.79284291400159-.85373472095314*(a0*a0+h*h);vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);}',
    // cover-fit a square image into the canvas, zoomed around a focus point
    'vec2 cover(vec2 uv,float z,vec2 f){float a=uRes.x/uRes.y;vec2 q=uv-.5;if(a>1.)q.y/=a;else q.x*=a;return f+q/z;}',
    'vec3 tB(vec2 u){vec2 c=clamp(u,0.,1.);float o=max(max(-u.x,u.x-1.),max(-u.y,u.y-1.));return mix(texture2D(uB,c).rgb,uBg,smoothstep(0.,.04,o));}',
    'void main(){',
    ' float a=uRes.x/uRes.y;vec2 uv=v;uv.y=1.-uv.y;',
    ' vec2 sp=(uv-.5)*vec2(a,1.);',
    // droplet lens following the cursor
    ' vec2 md=sp-(uM-.5)*vec2(a,1.);float ld=length(md);float lr=.17;float lk=uLens*smoothstep(lr,lr*.55,ld);',
    ' uv-=md/vec2(a,1.)*lk*.32*(1.-ld/lr);',
    // flowing liquid displacement
    ' float t=uT*.06;vec2 fl=vec2(sn(uv*2.6+vec2(t,-t*.7)),sn(uv*2.6+vec2(-t*.8,t)+7.3));',
    ' vec2 fl2=vec2(sn(uv*7.+vec2(t*1.6,0.)+3.1),sn(uv*7.+vec2(0.,t*1.4)+9.2));',
    ' vec2 dsp=(fl*.022+fl2*.006)*uFlow;',
    // the refractive front: radius grows with uFront, its edge wobbles
    ' float r=length(sp*vec2(1.,1.08))+sn(sp*3.+t*2.)*.07+sn(sp*9.-t)*.02;float R=uFront*1.35;',
    ' float edge=smoothstep(R-.06,R,r)-smoothstep(R,R+.05,r);float inB=1.-smoothstep(R-.015,R+.015,r);',
    ' vec2 nrm=normalize(sp+1e-4)/vec2(a,1.);vec2 rim=-nrm*edge*.05;',
    ' vec2 ua=cover(uv+dsp+rim,uZoomA,vec2(.5,.52));',
    ' vec2 ub=cover(uv+dsp*.35+rim,uZoomB,vec2(.5,uFocusY));',
    ' vec3 A=vec3(texture2D(uA,ua+rim*.4).r,texture2D(uA,ua).g,texture2D(uA,ua-rim*.4).b);',
    ' vec3 B=vec3(tB(ub+rim*.5).r,tB(ub).g,tB(ub-rim*.5).b);',
    ' vec3 col=mix(A,B,inB);',
    ' col+=edge*.06;',
    // lens highlight and soft shadow
    ' col+=uLens*(smoothstep(lr*.98,lr*.9,ld)-smoothstep(lr*.9,lr*.6,ld))*.05;',
    ' col*=1.-uLens*.05*smoothstep(lr*1.25,lr,ld)*(1.-smoothstep(lr,lr*.8,ld));',
    ' gl_FragColor=vec4(col,1.);',
    '}'].join('\n');

  function sh(gl, t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function img(src) { return new Promise(function (ok, no) { var i = new Image(); i.decoding = 'async'; i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  function L(canvas, o) {
    this.c = canvas; this.o = o || {}; this.dead = false; this.live = false;
    this.s = { flow: 1, front: 0, zoomA: 1.15, zoomB: 2.4, lens: 0, mx: .5, my: .5, focusY: .5 };
    this.t0 = performance.now();
  }
  L.prototype.init = function () {
    var self = this, c = this.c;
    try {
      var gl = c.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
      if (!gl) return Promise.reject(new Error('no webgl'));
      this.gl = gl;
      var p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
      this.p = p; gl.useProgram(p);
      this.u = {}; ['uA', 'uB', 'uRes', 'uT', 'uFlow', 'uFront', 'uZoomA', 'uZoomB', 'uLens', 'uM', 'uBg', 'uFocusY'].forEach(function (n) { self.u[n] = gl.getUniformLocation(p, n); });
      this.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this._lost = function (e) { e.preventDefault(); self.dead = true; if (self.o.onLost) self.o.onLost(); };
      c.addEventListener('webglcontextlost', this._lost);
    } catch (e) { return Promise.reject(e); }
    return Promise.resolve();
  };
  L.prototype.tex = function (im, unit) {
    var gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  L.prototype.load = function (a, b) {
    var self = this;
    return Promise.all([img(a), img(b)]).then(function (im) {
      if (self.dead) throw new Error('dead');
      var gl = self.gl; self.tA = self.tex(im[0], 0); self.tB = self.tex(im[1], 1);
      gl.uniform1i(self.u.uA, 0); gl.uniform1i(self.u.uB, 1);
      // the jar photo's own backdrop colour, sampled from its corners, fills the frame when the camera pulls back
      try {
        var k = document.createElement('canvas'); k.width = k.height = 16; var x = k.getContext('2d'); x.drawImage(im[1], 0, 0, 16, 16);
        var d = x.getImageData(0, 0, 16, 16).data, r = 0, g = 0, bb = 0, n = 0;
        [[0, 0], [15, 0], [0, 15], [15, 15], [8, 0], [0, 8], [15, 8]].forEach(function (q) { var i = (q[1] * 16 + q[0]) * 4; r += d[i]; g += d[i + 1]; bb += d[i + 2]; n++; });
        self.bg = [r / n / 255, g / n / 255, bb / n / 255];
      } catch (e) { self.bg = [.92, .93, .93]; }
      self.live = true;
    });
  };
  L.prototype.size = function () {
    var c = this.c, d = Math.min(window.devicePixelRatio || 1, this.o.maxDpr || 1.75), w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h];
  };
  L.prototype.draw = function () {
    if (this.dead || !this.live) return;
    var gl = this.gl, s = this.s, wh = this.size(), u = this.u;
    gl.viewport(0, 0, wh[0], wh[1]);
    gl.uniform2f(u.uRes, wh[0], wh[1]); gl.uniform1f(u.uT, (performance.now() - this.t0) / 1000);
    gl.uniform1f(u.uFlow, s.flow); gl.uniform1f(u.uFront, s.front); gl.uniform1f(u.uZoomA, s.zoomA); gl.uniform1f(u.uZoomB, s.zoomB);
    gl.uniform1f(u.uLens, s.lens); gl.uniform2f(u.uM, s.mx, s.my); gl.uniform3fv(u.uBg, this.bg); gl.uniform1f(u.uFocusY, s.focusY);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  L.prototype.destroy = function () {
    this.dead = true; this.live = false;
    var gl = this.gl; if (!gl) return;
    try {
      if (this.tA) gl.deleteTexture(this.tA); if (this.tB) gl.deleteTexture(this.tB);
      if (this.b) gl.deleteBuffer(this.b); if (this.p) gl.deleteProgram(this.p);
      this.c.removeEventListener('webglcontextlost', this._lost);
      var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    } catch (e) { /* context already gone */ }
    this.gl = null;
  };
  return L;
})();

/* KimTrue case study — scene controller (GSAP 3 + ScrollTrigger).
   One timeline per experience, built inside gsap.context() and gsap.matchMedia(): "desk" pins the six experiences and
   scrubs them; "mob" (tablet and phone) never pins: each scene scrubs over its own travel or plays once. Reduced motion
   builds nothing: the CSS default of every scene is its composed final state. window.KimtrueCaseStudy.destroy() undoes
   everything (timelines, triggers, pins, WebGL, listeners). */
(function () {
  'use strict';
  var root = document.getElementById('kimtrue-case-study');
  if (!root || root.__kt) return;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST) return;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });
  root.__kt = true;

  var q = function (s, c) { return (c || root).querySelector(s); };
  var qa = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var offs = [];
  var on = function (t, e, f, o) { t.addEventListener(e, f, o); offs.push(function () { t.removeEventListener(e, f, o); }); };
  var W = function () { return window.innerWidth; }, H = function () { return window.innerHeight; };
  // layout offset of el inside anc (ignores transforms, so it is stable while timelines run)
  var rel = function (el, anc) { var x = 0, y = 0, n = el; while (n && n !== anc) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight }; };
  var BLOB0 = 'M300 150 C350 150 382 190 386 246 C390 306 356 350 300 352 C244 354 210 312 212 252 C214 194 250 150 300 150 Z';
  var ENDB0 = 'M300 330 C340 330 362 356 362 392 C362 436 340 470 300 470 C258 470 238 440 238 400 C238 360 260 330 300 330 Z';
  var ENDB1 = 'M300 120 C470 110 560 220 548 380 C536 560 470 700 300 712 C130 724 52 580 60 400 C68 230 140 130 300 120 Z';

  /* ---------------------------------------------------------------- WebGL opening (experience 01) */
  var L = { st: null, gen: 0, raf: 0, vis: true, media: q('[data-kt-media]'),
    s: { flow: 1, front: 0, zoomA: 1.12, zoomB: 2.7, lens: 0, mx: .5, my: .5, focusY: .37 } };
  L.canvas = L.media && q('.kt-open__gl', L.media);
  function lLoop() {
    if (L.raf || !L.st || !L.st.live || !L.vis) return;
    var tick = function () { if (!L.st || !L.st.live || !L.vis) { L.raf = 0; return; } L.st.draw(); L.raf = requestAnimationFrame(tick); };
    L.raf = requestAnimationFrame(tick);
  }
  function lStart() {
    if (L.st || !L.canvas || !root.classList.contains('kt--gl') || typeof LiquidStage === 'undefined') return;
    var gen = ++L.gen, st;
    try { st = new LiquidStage(L.canvas, { maxDpr: 1.75, onLost: function () { lStop(); } }); } catch (e) { return; }
    st.s = L.s; L.st = st;
    st.init().then(function () {
      if (gen !== L.gen) return;
      return st.load('assets/img/hero-macro-1500.webp', 'assets/img/hero-jar-1500.webp').then(function () {
        if (gen !== L.gen || !L.st) return;
        st.draw(); L.media.classList.add('is-live'); lLoop();
      });
    }).catch(function () { if (gen === L.gen) lStop(); });
  }
  function lStop() {
    L.gen++;
    if (L.raf) { cancelAnimationFrame(L.raf); L.raf = 0; }
    if (L.st) { try { L.st.destroy(); } catch (e) { /* already lost */ } L.st = null; }
    if (L.media) L.media.classList.remove('is-live');
  }

  /* ---------------------------------------------------------------- the chapter index */
  var IX = { el: q('[data-kt-index]'), n: q('[data-kt-index-n]'), t: q('[data-kt-index-t]'), ticks: qa('[data-kt-tick]') };
  function indexTo(sec) {
    var n = sec.dataset.ktN; if (IX.n.textContent === n) return;
    IX.n.textContent = n; IX.t.textContent = sec.dataset.ktT;
    IX.ticks.forEach(function (t, i) { t.classList.toggle('is-on', i === parseInt(n, 10) - 1); });
  }
  // focus one item of a list (challenges, strategy layers, journey steps)
  function focusList(sec, items, k) {
    sec.classList.toggle('has-focus', k >= 0);
    items.forEach(function (el, i) { el.classList.toggle('is-on', i === k); });
  }

  var ctx = gsap.context(function () {}, root);
  var mm = gsap.matchMedia(root);

  mm.add({
    desk: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
    mob: '(max-width: 1023px) and (prefers-reduced-motion: no-preference)'
  }, function (mc) {
    var desk = mc.conditions.desk;
    root.classList.add('kt--live');
    if (desk) root.classList.add('kt--desk');
    var mouse = desk && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var pin = function (stage, len, tl, extra) {
      var o = { trigger: stage, start: 'top top', end: '+=' + len + '%', pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true, animation: tl };
      for (var k in extra) o[k] = extra[k];
      return ST.create(o);
    };
    var lnIn = function (tl, els, at, d, st) { return tl.fromTo(els, { yPercent: 112 }, { yPercent: 0, duration: d || 1, stagger: st || .12, ease: 'power3.out' }, at); };

    /* ============================================================ 01 THE VIRAL MOMENT
       Liquid surface (WebGL) -> a refractive front dissolves the balm's surface into the jar -> the camera pulls back from
       the label to the packshot. Typography is revealed by clipping. Mobile: the same story told by a mask, once. */
    (function () {
      var sec = q('[data-kt-scene="open"]'), stage = q('[data-kt-open]', sec);
      var A = qa('[data-kt-ha] .kt-ln > span', sec), B = qa('[data-kt-hb] .kt-ln > span', sec);
      var k = q('[data-kt-k]', sec), sub = q('[data-kt-sub]', sec), cap = q('[data-kt-cap]', sec), meta = q('[data-kt-meta]', sec);
      var fbB = q('.kt-open__fb-b', sec), fa = q('.kt-open__fa', sec);
      var intro = gsap.timeline({ delay: .15 });
      intro.fromTo(k, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'power2.inOut' }, 0);
      lnIn(intro, A, .15, 1.3, .14);
      intro.fromTo(cap, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'power2.out' }, .5);
      if (desk) {
        lStart();
        var tl = gsap.timeline({ defaults: { ease: 'none' } });
        tl.fromTo(L.s, { front: 0 }, { front: 1, duration: 4, ease: 'power1.inOut' }, .2)
          .fromTo(L.s, { zoomA: 1.12 }, { zoomA: 1.7, duration: 4.2, ease: 'power1.in' }, 0)
          .fromTo(L.s, { zoomB: 2.7, focusY: .37 }, { zoomB: .64, focusY: .45, duration: 4.6, ease: 'power2.inOut' }, 1.2)
          .fromTo(L.s, { flow: 1 }, { flow: .22, duration: 5 }, 0)
          // without WebGL the same reveal is carried by a mask on the photograph
          .fromTo(fbB, { clipPath: 'ellipse(0% 0% at 50% 50%)' }, { clipPath: 'ellipse(76% 76% at 50% 50%)', duration: 4, ease: 'power1.inOut' }, .2)
          .fromTo(fbB, { scale: 1.8 }, { scale: 1, duration: 4.6, ease: 'power2.inOut' }, 1.2)
          .fromTo(fa, { scale: 1 }, { scale: 1.5, duration: 4.2, ease: 'power1.in' }, 0)
          .to(A, { yPercent: -18, duration: 4 }, .4);
        lnIn(tl, B, 3.6, 1.1, .2);
        tl.fromTo(sub, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'power2.out' }, 4.4)
          .fromTo(meta, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.4, ease: 'power2.inOut' }, 4.6)
          .to({}, { duration: .5 });
        pin(stage, 190, tl);
        // created after the pin so that its end includes the pin's travel
        ST.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: function (s) { L.vis = s.isActive; lLoop(); } });
        if (mouse) {
          var mx = gsap.quickTo(L.s, 'mx', { duration: .9, ease: 'power3.out' }), my = gsap.quickTo(L.s, 'my', { duration: .9, ease: 'power3.out' });
          on(stage, 'pointermove', function (e) { var r = stage.getBoundingClientRect(); mx((e.clientX - r.left) / r.width); my((e.clientY - r.top) / r.height); gsap.to(L.s, { lens: 1, duration: .6, overwrite: 'auto' }); });
          on(stage, 'pointerleave', function () { gsap.to(L.s, { lens: 0, duration: .8, overwrite: 'auto' }); });
        }
      } else {
        intro.fromTo(fbB, { clipPath: 'ellipse(0% 0% at 50% 50%)', scale: 1.5 }, { clipPath: 'ellipse(80% 80% at 50% 50%)', scale: 1, duration: 2.2, ease: 'power2.inOut' }, .9)
          .fromTo(fa, { scale: 1 }, { scale: 1.35, duration: 2.2, ease: 'power2.in' }, .9);
        lnIn(intro, B, 2.2, 1.2, .16);
        intro.fromTo(sub, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'power2.out' }, 2.7)
          .fromTo(meta, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.2, ease: 'power2.inOut' }, 2.9);
      }
    })();

    /* ============================================================ 02 WHEN ATTENTION OUTGREW THE SYSTEM
       Short-form frames travel in from the right, expand, overlap and leave the viewport; they break into outlines that
       resolve into a structured acquisition and commerce interface. Each challenge is revealed with its part of the system. */
    (function () {
      var sec = q('[data-kt-scene="att"]'), stage = q('[data-kt-att]', sec);
      var frs = qa('[data-kt-fr]', sec), bars = qa('.kt-fr__prog i', sec), ghosts = qa('[data-kt-ghost]', sec), chs = qa('[data-kt-ch]', sec);
      var spike = q('[data-kt-spike-wrap]', sec), spikeK = q('[data-kt-spike-k]', sec), sys = q('[data-kt-sys]', sec), frames = q('[data-kt-frames]', sec);
      var reg = qa('[data-kt-sys-reg] span', sec), tiles = qa('.kt-sys__p', sec), refill = q('[data-kt-sys-refill]', sec), acq = q('[data-kt-sys-acq]', sec);
      var chIn = function (tl, el, at) { return tl.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8, ease: 'power2.out' }, at); };
      if (desk) {
        var tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: function () {
          var t = tl.time(); focusList(sec, chs, t < 1.4 ? -1 : t < 6.3 ? 0 : t < 7.4 ? 1 : t < 8.4 ? 2 : 3);
        } });
        tl.fromTo(spike, { clipPath: 'inset(0 100% 0 0)', opacity: 1 }, { clipPath: 'inset(0 0% 0 0)', duration: 3.2 }, 0)
          .fromTo(spikeK, { autoAlpha: 0 }, { autoAlpha: .7, duration: .6 }, .2)
          .fromTo(frs, { autoAlpha: 1, x: function (i) { return W() * (.62 + i * .1); }, scale: .86, zIndex: function (i) { return i; } },
            { x: 0, scale: 1, duration: 2.6, stagger: .16, ease: 'power2.out' }, 0)
          .fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: 3.4, stagger: .12 }, 0);
        chIn(tl, chs[0], 1.4);
        // expand, overlap, leave the frame
        tl.to(frs, { x: function (i) { return W() * [-.12, -.06, 0, .07, .16][i]; }, y: function (i) { return H() * [.04, -.06, .02, -.03, .06][i]; },
          scale: function (i) { return [1.25, 1.5, 1.7, 1.45, 1.3][i]; }, duration: 1.6, ease: 'power2.in' }, 3.1)
          .to(spike, { opacity: .45, duration: 1 }, 3.4)
          .to(frs, { clipPath: 'inset(46% 0% 46% 0% round 14px)', duration: 1.1, stagger: .08, ease: 'power2.in' }, 4.4)
          .to(frs, { y: function (i) { return H() * (i % 2 ? -.9 : .9); }, autoAlpha: 0, duration: 1.1, stagger: .08, ease: 'power2.in' }, 4.9)
          .fromTo(ghosts, { autoAlpha: 0, scale: .5 }, { autoAlpha: 1, scale: 1, duration: .6, stagger: .05 }, 4.7)
          .to(ghosts, { x: function (i, el) { var s = rel(sys, stage), g = rel(el, stage); return s.x + s.w * (.15 + (i % 4) * .22) - g.x; },
            y: function (i, el) { var s = rel(sys, stage), g = rel(el, stage); return s.y + s.h * (i < 4 ? .35 : .6) - g.y; },
            scale: .4, duration: 1.2, stagger: .04, ease: 'power2.inOut' }, 5.4)
          .to(ghosts, { autoAlpha: 0, duration: .4 }, 6.4)
          // the system assembles
          .fromTo(sys, { autoAlpha: 0, rotationX: -38, y: 60, transformPerspective: 1200, transformOrigin: '50% 0%' }, { autoAlpha: 1, rotationX: 0, y: 0, duration: 1.2, ease: 'power2.out' }, 6)
          .fromTo(tiles, { clipPath: 'inset(50% 50% 50% 50% round 8px)' }, { clipPath: 'inset(0% 0% 0% 0% round 8px)', duration: .8, stagger: .12, ease: 'power2.out' }, 6.5)
          .fromTo(reg, { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: .5, stagger: .14 }, 6.4);
        chIn(tl, chs[1], 6.3);
        tl.fromTo(refill, { clipPath: 'inset(0 100% 0 0 round 10px)', x: -40 }, { clipPath: 'inset(0 0% 0 0 round 10px)', x: 0, duration: .9, ease: 'power2.out' }, 7.4);
        chIn(tl, chs[2], 7.4);
        tl.fromTo(acq, { clipPath: 'inset(0 0 0 100% round 10px)', x: 40 }, { clipPath: 'inset(0 0 0 0% round 10px)', x: 0, duration: .9, ease: 'power2.out' }, 8.4);
        chIn(tl, chs[3], 8.4);
        tl.to({}, { duration: 1 });
        pin(stage, 340, tl);
      } else {
        // phone/tablet: the frames move horizontally while the section passes; the system folds in; challenges are unmasked
        gsap.fromTo(frames, { x: function () { return W() * .25; } }, { x: function () { return -(frames.scrollWidth - W() + 40); }, ease: 'none',
          scrollTrigger: { trigger: frames, start: 'top bottom', end: 'bottom top', scrub: .6, invalidateOnRefresh: true } });
        gsap.fromTo(spike, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'none', scrollTrigger: { trigger: spike, start: 'top 90%', end: 'top 45%', scrub: .6 } });
        gsap.fromTo(sys, { rotationX: -32, y: 50, transformPerspective: 900, transformOrigin: '50% 0%' }, { rotationX: 0, y: 0, ease: 'power1.out', scrollTrigger: { trigger: sys, start: 'top 95%', end: 'top 50%', scrub: .6 } });
        gsap.fromTo(tiles, { clipPath: 'inset(50% 50% 50% 50% round 8px)' }, { clipPath: 'inset(0% 0% 0% 0% round 8px)', stagger: .1, scrollTrigger: { trigger: sys, start: 'top 85%', end: 'top 40%', scrub: .6 } });
        chs.forEach(function (el) { gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 62%', scrub: .6 } }); });
      }
    })();

    /* ============================================================ 03 THE FORMULATION ENGINE
       The cleansing oil sits inside a liquid-shaped lens that grows out of a droplet; three translucent layers, stacked
       behind it, separate in depth to reveal the strategy behind each touchpoint. */
    (function () {
      var sec = q('[data-kt-scene="lab"]'), stage = q('[data-kt-lab]', sec), world = q('[data-kt-labworld]', sec);
      var anchor = q('[data-kt-anchor]', sec), blob = q('[data-kt-blob]', sec), rim = q('[data-kt-blobrim]', sec);
      var pls = qa('[data-kt-pl]', sec), sts = qa('[data-kt-st]', sec), final = blob.getAttribute('d');
      if (desk) {
        var tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: function () {
          var t = tl.time(); focusList(sec, sts, t < 2.2 ? -1 : t < 3.9 ? 0 : t < 5.6 ? 1 : 2);
        } });
        tl.fromTo([blob, rim], { attr: { d: BLOB0 } }, { attr: { d: final }, duration: 2.4, ease: 'power2.inOut' }, 0)
          .fromTo(anchor, { scale: .82, z: -80 }, { scale: 1, z: 0, duration: 2.6, ease: 'power2.out' }, 0)
          .fromTo(world, { rotationY: -24, rotationX: 6 }, { rotationY: -7, rotationX: 2, duration: 7.2, ease: 'power1.inOut' }, 0);
        pls.forEach(function (pl, i) {
          var at = 2.2 + i * 1.7;
          tl.fromTo(pl, { autoAlpha: 0, x: function () { var a = rel(anchor, world), p = rel(pl, world); return a.x + a.w * .5 - (p.x + p.w * .5); },
            y: function () { var a = rel(anchor, world), p = rel(pl, world); return a.y + a.h * .5 - (p.y + p.h * .5); }, z: -260, scale: .62 },
          { autoAlpha: 1, x: 0, y: 0, z: [60, 110, 30][i], scale: 1, duration: 1.5, ease: 'power3.out' }, at)
            .fromTo(pl.children, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .5, stagger: .06 }, at + .5);
        });
        tl.to({}, { duration: .8 });
        pin(stage, 260, tl);
      } else {
        gsap.fromTo([blob, rim], { attr: { d: BLOB0 } }, { attr: { d: final }, ease: 'power1.inOut', scrollTrigger: { trigger: anchor, start: 'top 90%', end: 'center 50%', scrub: .6 } });
        pls.forEach(function (pl, i) {
          gsap.fromTo(pl, { xPercent: i % 2 ? 18 : -18, clipPath: 'inset(0 0 100% 0 round 14px)' }, { xPercent: 0, clipPath: 'inset(0 0 0% 0 round 14px)', ease: 'power2.out',
            scrollTrigger: { trigger: pl, start: 'top 95%', end: 'top 55%', scrub: .6 } });
        });
      }
    })();

    /* ============================================================ 04 THE GLOBAL EXPANSION
       One storefront plane in the centre separates into three regional storefronts; the camera then travels across
       them (horizontal movement), stopping on each region while its growth engine is revealed. */
    (function () {
      var sec = q('[data-kt-scene="glb"]'), stage = q('[data-kt-glb]', sec), world = q('[data-kt-glbworld]', sec);
      var sf = { us: q('[data-kt-sf="us"]', sec), sea: q('[data-kt-sf="sea"]', sec), me: q('[data-kt-sf="me"]', sec) };
      var metaOf = function (k) { return q('.kt-sf__meta', sf[k]); };
      if (desk) {
        var dx = function (k) { return function () { return rel(sf.us, world).x - rel(sf[k], world).x; }; };
        var span = function () { return rel(sf.us, world).x - rel(sf.sea, world).x; };
        var tl = gsap.timeline({ defaults: { ease: 'none' } });
        tl.fromTo(world, { scale: 1.3, transformOrigin: '50% 0%' }, { scale: 1, duration: 2.4, ease: 'power2.inOut' }, 0)
          .fromTo(sf.sea, { x: dx('sea'), z: -160, rotationY: 14 }, { x: 0, z: 0, rotationY: 0, duration: 2.2, ease: 'power3.inOut' }, .5)
          .fromTo(sf.me, { x: dx('me'), z: -320, rotationY: -14 }, { x: 0, z: 0, rotationY: 0, duration: 2.2, ease: 'power3.inOut' }, .5)
          .fromTo([sf.sea, sf.me], { autoAlpha: .4 }, { autoAlpha: 1, duration: 1.2 }, .5)
          .fromTo(metaOf('us'), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8 }, 1.6)
          // camera: to Southeast Asia, across to the Middle East, back to the whole system
          .to(world, { x: function () { return span() * .9; }, scale: 1.1, transformOrigin: '50% 0%', duration: 1.4, ease: 'power2.inOut' }, 3)
          .fromTo(metaOf('sea'), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8 }, 3.8)
          .to(world, { x: function () { return -span() * .9; }, duration: 2.2, ease: 'power2.inOut' }, 5)
          .fromTo(metaOf('me'), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8 }, 6.4)
          .to(world, { x: 0, scale: 1, duration: 1.4, ease: 'power2.inOut' }, 7.6)
          .to({}, { duration: .6 });
        pin(stage, 300, tl);
      } else {
        qa('.kt-sf__plane', sec).forEach(function (p) {
          gsap.fromTo(p, { clipPath: 'inset(8% 8% 8% 8% round 12px)' }, { clipPath: 'inset(0% 0% 0% 0% round 12px)', ease: 'power2.out', scrollTrigger: { trigger: world, start: 'top 95%', end: 'top 50%', scrub: .6 } });
        });
      }
    })();

    /* ============================================================ 05 THE REPEAT PURCHASE FORMULA
       One shopping interface moves through the journey; the product is the anchor that travels from a discovery card
       into the product page. Retention fills the vial as the automated communication arrives. */
    (function () {
      var sec = q('[data-kt-scene="rf"]'), stage = q('[data-kt-rf]', sec), ui = q('[data-kt-rfui]', sec), body = q('.kt-rf__body', sec);
      var disc = q('[data-kt-slot="0"]', sec), ph0 = q('[data-kt-ph="0"]', sec), pdp = q('[data-kt-slot="1"]', sec), prod = q('[data-kt-prod]', sec);
      var info = q('[data-kt-rf-info]', sec), buy = q('[data-kt-rf-buy]', sec), mail = q('[data-kt-rf-mail]', sec), wa = q('[data-kt-rf-wa]', sec), done = q('[data-kt-rf-done]', sec);
      var opts = qa('[data-kt-opt]', sec), steps = qa('[data-kt-step]', sec), liq = q('[data-kt-liq]', sec), retb = q('[data-kt-retb]', sec);
      var state = { r: 0 };
      var tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: function () {
        var t = tl.time();
        focusList(sec, steps, t < 1.4 ? 0 : t < 3.4 ? 1 : t < 5.3 ? 2 : t < 7.3 ? 3 : 4);
        var o = t < 4.4 ? 0 : 1; opts.forEach(function (el, i) { el.classList.toggle('is-on', i === o); });
        retb.textContent = Math.round(32 + 23 * state.r) + '%';
      } });
      var px = function (k) { return function () { var a = rel(ph0, body), b = rel(prod, body); return k === 'x' ? a.x - b.x : k === 'y' ? a.y - b.y : a.w / b.w; }; };
      tl.fromTo(disc, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0% round 12px)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: .01 }, 0)
        .fromTo(prod, { x: px('x'), y: px('y'), scale: px('s') }, { x: 0, y: 0, scale: 1, duration: 1.4, ease: 'power3.inOut' }, 1.2)
        .to(disc, { clipPath: 'inset(0% 0% 100% 0% round 12px)', duration: .9, ease: 'power2.in' }, 1.1)
        .set(disc, { autoAlpha: 0 }, 2)
        .fromTo(pdp, { autoAlpha: 0 }, { autoAlpha: 1, duration: .6 }, 1.6)
        .fromTo(info, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.2, ease: 'power2.out' }, 2.2)
        .fromTo(buy, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'power2.inOut' }, 3.4)
        .fromTo(prod, { scale: 1 }, { scale: .94, duration: .6, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 4.3)
        .fromTo(mail, { xPercent: 40, clipPath: 'inset(0 0 0 100% round 10px)' }, { xPercent: 0, clipPath: 'inset(0 0 0 0% round 10px)', duration: 1, ease: 'power3.out' }, 5.4)
        .fromTo(wa, { xPercent: 40, clipPath: 'inset(0 0 0 100% round 10px)' }, { xPercent: 0, clipPath: 'inset(0 0 0 0% round 10px)', duration: 1, ease: 'power3.out' }, 6.3)
        .fromTo(done, { scale: .4, autoAlpha: 0, transformOrigin: '100% 0%' }, { scale: 1, autoAlpha: 1, duration: .9, ease: 'back.out(1.4)' }, 7.4)
        .fromTo(liq, { y: 161 }, { y: 108.6, duration: 2.8, ease: 'power1.inOut' }, 5.4)
        .fromTo(liq, { x: -40 }, { x: 0, duration: 4.6 }, 4)
        .fromTo(state, { r: 0 }, { r: 1, duration: 2.8, ease: 'power1.inOut' }, 5.4)
        .to({}, { duration: .8 });
      if (desk) pin(stage, 320, tl);
      else ST.create({ trigger: ui, start: 'top 70%', end: 'bottom 30%', scrub: .6, animation: tl, invalidateOnRefresh: true });
    })();

    /* ============================================================ 06 THE GROWTH REVEAL
       $69K is written large, then drains into a small label while $796K is drawn as an outline and fills from below like
       liquid; 11.4x follows with a true-to-scale comparison; the remaining figures are set as an editorial specification. */
    (function () {
      var sec = q('[data-kt-scene="rev"]'), stage = q('[data-kt-rev]', sec);
      var from = q('[data-kt-from] span', sec), out = q('.kt-rev__out', sec), wave = q('[data-kt-wave]', sec), numk = q('[data-kt-numk]', sec);
      var xv = q('.kt-rev__xv span', sec), xl = q('.kt-rev__xl', sec), s0 = q('[data-kt-s0]', sec), s1 = q('[data-kt-s1]', sec);
      var rows = qa('[data-kt-spec]', sec), speck = q('.kt-spec__k', sec);
      var tl = gsap.timeline({ defaults: { ease: 'none' } });
      tl.fromTo(from, { scale: function () { return desk ? 5.6 : 3.6; }, y: function () { return desk ? 90 : 40; }, transformOrigin: '0% 50%' },
        { scale: 1, y: 0, duration: 1.8, ease: 'power3.inOut' }, 1)
        .fromTo(out, { strokeDasharray: 2600, strokeDashoffset: 2600, autoAlpha: 0 }, { strokeDashoffset: 0, autoAlpha: 1, duration: 2.4, ease: 'power1.inOut' }, 1.3)
        .fromTo(wave, { y: 350, x: -200 }, { y: 0, x: 0, duration: 2.6, ease: 'power1.inOut' }, 2.6)
        .fromTo(numk, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1 }, 4)
        .fromTo(xv, { yPercent: 105 }, { yPercent: 0, duration: 1, ease: 'power3.out' }, 4.8)
        .fromTo(xl, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .8 }, 5.1)
        .fromTo(qa('.kt-scale span', sec), { autoAlpha: 0 }, { autoAlpha: 1, duration: .4, stagger: .3 }, 5.2)
        .fromTo(s0, { scaleX: 0 }, { scaleX: 1, duration: .6, ease: 'power2.out' }, 5.2)
        .fromTo(s1, { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: 'power2.inOut' }, 5.5)
        .fromTo(speck, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .6 }, 6.4);
      rows.forEach(function (r, i) {
        var at = 6.7 + i * .8;
        tl.fromTo(q('.kt-spec__rule', r), { scaleX: 0 }, { scaleX: 1, duration: .9, ease: 'power2.inOut' }, at)
          .fromTo(q('.kt-spec__v > span', r), { yPercent: 105 }, { yPercent: 0, duration: .8, ease: 'power3.out' }, at + .2)
          .fromTo([q('.kt-spec__l', r), q('.kt-spec__d', r)], { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .6 }, at + .35);
      });
      tl.to({}, { duration: .8 });
      if (desk) pin(stage, 300, tl);
      else ST.create({ trigger: stage, start: 'top 75%', end: 'bottom 60%', scrub: .6, animation: tl, invalidateOnRefresh: true });
    })();

    /* ============================================================ CLOSE: liquid reveal of the final product, the client's voice */
    (function () {
      var sec = q('[data-kt-scene="end"]'), blob = q('[data-kt-endblob]', sec), final = blob.getAttribute('d'), media = q('[data-kt-endmedia]', sec);
      var tl = gsap.timeline({ defaults: { ease: 'none' } });
      tl.fromTo(blob, { attr: { d: ENDB0 } }, { attr: { d: ENDB1 }, duration: 1, ease: 'power1.in' })
        .to(blob, { attr: { d: final }, duration: 1, ease: 'power2.out' });
      ST.create({ trigger: media, start: 'top 85%', end: 'center 45%', scrub: .7, animation: tl });
      var hl = qa('.kt-end__h .kt-ln > span', sec);
      gsap.fromTo(hl, { yPercent: 112 }, { yPercent: 0, stagger: .2, ease: 'power3.out', scrollTrigger: { trigger: q('.kt-end__h', sec), start: 'top 88%', end: 'top 55%', scrub: .6 } });
      var vp = q('.kt-voice blockquote p', sec);
      gsap.fromTo(vp, { '--sw': '-12%' }, { '--sw': '112%', ease: 'none', scrollTrigger: { trigger: vp, start: 'top 85%', end: 'bottom 50%', scrub: .6 } });
    })();

    /* ============================================================ NEXT CASE STUDY */
    (function () {
      var sec = q('[data-kt-scene="next"]'), media = q('[data-kt-nextmedia]', sec), name = q('.kt-next__name', sec);
      gsap.fromTo(media, { clipPath: 'inset(22% 22% 22% 22% round 6px)' }, { clipPath: 'inset(0% 0% 0% 0% round 6px)', ease: 'power1.out', scrollTrigger: { trigger: sec, start: 'top 85%', end: 'top 25%', scrub: .6 } });
      gsap.fromTo(name, { xPercent: 6 }, { xPercent: 0, ease: 'power1.out', scrollTrigger: { trigger: sec, start: 'top 90%', end: 'top 30%', scrub: .6 } });
    })();

    /* ============================================================ the chapter index (desk) */
    if (desk && IX.el) {
      qa('[data-kt-scene]').forEach(function (sec) {
        if (sec.dataset.ktScene === 'end' || sec.dataset.ktScene === 'next') return;
        ST.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: function (s) { if (s.isActive) indexTo(sec); } });
      });
      ST.create({ trigger: q('[data-kt-scene="att"]'), endTrigger: q('[data-kt-scene="rev"]'), start: 'top 60%', end: 'bottom 40%', onToggle: function (s) { IX.el.classList.toggle('is-on', s.isActive); } });
    }

    return function () {
      lStop(); L.vis = true;
      root.classList.remove('kt--live', 'kt--desk');
      qa('.has-focus').forEach(function (el) { el.classList.remove('has-focus'); });
      if (IX.el) IX.el.classList.remove('is-on');
      L.s.front = 0; L.s.lens = 0;
    };
  });

  var refresh = function () { if (root.__kt) ST.refresh(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  on(window, 'load', refresh);

  window.KimtrueCaseStudy = {
    destroy: function () {
      mm.revert(); ctx.revert(); lStop();
      offs.splice(0).forEach(function (f) { f(); });
      root.__kt = false;
      delete window.KimtrueCaseStudy;
    }
  };
})();
