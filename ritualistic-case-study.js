/* PlateStage: the hero object of the Ritualistic case study, rendered with WebGL 1 and no dependencies.
   - plate: a pressed-metal wall plate (10-inch Madhubani Single Wall Plate). The front face is the product's own
            artwork (assets/gl/plate-art-*.webp, flattened from the brand's photograph), lacquer-glossy, with a raised
            rim, a shallow dished field and the paint's own relief read from the artwork. The back is matte black
            with the brand's gold mark and the hanging hook, as on the real product.
   - stand: the wooden easel it ships with (two cradle feet, a cross bar and a hinged back leg), procedural grain.
   - floor: a soft contact shadow. The canvas is transparent; the studio backdrop is CSS.
   Units: plate radius = 1. Every GL resource is released by destroy(). */
var PlateStage = (function () {
  'use strict';
  var PVS = [
    'attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;attribute float aK;',
    'uniform mat4 uVP;varying vec3 vN;varying vec2 vU;varying vec3 vW;varying float vK;',
    'void main(){vN=aN;vU=aU;vW=aP;vK=aK;gl_Position=uVP*vec4(aP,1.0);}'].join('\n');
  // aK: 0 = artwork face, 1 = back face, 2 = rolled edge, 3 = wood
  var PFS = [
    'precision highp float;',
    'uniform sampler2D uArt,uBack;uniform vec3 uL,uEye;uniform vec2 uTx;uniform float uRelief,uSoft,uGloss;',
    'varying vec3 vN;varying vec2 vU;varying vec3 vW;varying float vK;',
    'float lum(vec2 u){return dot(texture2D(uArt,u).rgb,vec3(.3,.59,.11));}',
    'float h1(float n){return fract(sin(n)*43758.5453);}',
    'vec3 env(vec3 r){',  // a studio: one large softbox upper-left, a strip on the right, dark floor
    ' float box=smoothstep(.55,.9,dot(r,normalize(vec3(-.55,.62,.56))));',
    ' float strip=smoothstep(.93,.99,dot(r,normalize(vec3(.9,.18,-.1))))*.55;',
    ' float sky=smoothstep(-.1,.9,r.y)*.10;',
    ' return vec3(1.0,.985,.96)*(box*uSoft+strip+sky);',
    '}',
    'void main(){',
    ' vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);vec3 L=normalize(uL);',
    ' vec3 col;float spec=0.0;float rough=1.0;float refl=0.0;',
    ' if(vK<0.5){',
    '  col=texture2D(uArt,vU).rgb;',
    '  float hx=lum(vU+vec2(uTx.x,0.))-lum(vU-vec2(uTx.x,0.));',
    '  float hy=lum(vU-vec2(0.,uTx.y))-lum(vU+vec2(0.,uTx.y));',
    '  n=normalize(n+vec3(hx,hy,0.)*uRelief);',
    '  rough=.18;refl=.035+.42*pow(1.0-max(dot(n,V),0.0),4.0);',
    ' } else if(vK<1.5){',
    '  col=texture2D(uBack,vU).rgb;rough=.7;refl=.03;',
    ' } else if(vK<2.5){',
    '  col=vec3(.22,.2,.18);rough=.25;refl=.35;',
    ' } else {',
    '  float g=vW.x*1.3+vW.y*9.0+sin(vW.y*3.1+vW.z*7.0)*.6+sin(vW.x*17.0)*.08;',
    '  float ring=.5+.5*sin(g*6.2832);',
    '  col=mix(vec3(.24,.105,.07),vec3(.39,.19,.12),ring*.7+h1(floor(vW.x*90.0)+floor(vW.y*40.0))*.05);',
    '  rough=.55;refl=.025;',
    ' }',
    ' if(dot(n,V)<0.0)n=-n;',
    ' float df=max(dot(n,L),0.0);',
    ' float fill=max(dot(n,normalize(vec3(.7,.1,.8))),0.0)*.22;',
    ' float back=pow(max(dot(n,normalize(vec3(.4,.5,-1.0))),0.0),2.0)*.25;',
    ' float ao=vK>2.5?1.0:mix(.86,1.0,smoothstep(-1.05,-.2,vW.y));',
    ' vec3 H=normalize(L+V);',
    ' spec=pow(max(dot(n,H),0.0),mix(220.0,18.0,rough))*mix(1.0,.08,rough)*uGloss;',
    ' vec3 lit=col*(.16+.92*df+fill+back)*ao;',
    ' lit+=env(reflect(-V,n))*refl*uGloss+spec;',
    ' gl_FragColor=vec4(lit,1.0);',
    '}'].join('\n');
  var SVS = 'attribute vec2 aQ;uniform mat4 uVP;uniform vec4 uR;varying vec2 vQ;void main(){vQ=aQ;gl_Position=uVP*vec4(uR.x+aQ.x*uR.z,uR.y,aQ.y*uR.w,1.0);}';
  var SFS = 'precision mediump float;varying vec2 vQ;uniform float uS;void main(){float r=length(vQ);float a=smoothstep(1.0,0.0,r);gl_FragColor=vec4(0.0,0.0,0.0,a*a*uS);}';

  // ---------------------------------------------------------------- math (column-major)
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function persp(f, asp, n, fa, sx, sy) { var t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[8] = sx || 0; o[9] = sy || 0; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function look(eye, at) {
    var z = nrm(sub(eye, at)), x = nrm(crs([0, 1, 0], z)), y = crs(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }

  // ---------------------------------------------------------------- geometry
  var TH = .034;                       // metal thickness (exaggerated slightly so the rolled edge reads)
  function prof(r) {                   // front-face height: raised rim, sloped wall, shallow dished field
    var dish = -.055, w = r < .79 ? 0 : r > .87 ? 1 : (function (t) { return t * t * (3 - 2 * t); })((r - .79) / .08);
    var lip = r > .965 ? -Math.pow((r - .965) / .035, 2) * .018 : 0;
    return dish * (1 - w) + lip + dish * .12 * (1 - r * r) * (1 - w);
  }
  function dprof(r) { var e = .002; return (prof(r + e) - prof(r - e)) / (2 * e); }
  function buildPlate(lite) {
    var R = lite ? 44 : 72, A = lite ? 96 : 180, P = [], N = [], U = [], K = [], I = [];
    function v(p, n, u, k) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(u[0], u[1]); K.push(k); return K.length - 1; }
    var TR = .985;                     // texture radius of the rim
    [0, 1].forEach(function (side) {
      var base = K.length;
      for (var i = 0; i <= R; i++) {
        var r = Math.pow(i / R, .8), z = prof(r), d = dprof(r);
        for (var j = 0; j <= A; j++) {
          var a = j / A * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r;
          var n = nrm([-d * Math.cos(a), -d * Math.sin(a), 1]);
          if (side === 0) v([x, y, z], n, [.5 + x * .5 * TR, .5 - y * .5 * TR], 0);
          else v([x, y, z - TH], [-n[0], -n[1], -n[2]], [.5 - x * .5, .5 - y * .5], 1);
        }
      }
      for (i = 0; i < R; i++) for (var j2 = 0; j2 < A; j2++) {
        var a0 = base + i * (A + 1) + j2, b0 = a0 + A + 1;
        if (side === 0) I.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); else I.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      }
    });
    // rolled edge: a half-round band joining front and back at r = 1
    var eb = K.length, ES = 8, z1 = prof(1);
    for (var s = 0; s <= ES; s++) {
      var t = s / ES, ang = -Math.PI / 2 + t * Math.PI, rr = 1 + Math.cos(ang) * TH * .5, zz = z1 - TH * .5 + Math.sin(ang) * TH * .5;
      for (var j3 = 0; j3 <= A; j3++) {
        var a3 = j3 / A * Math.PI * 2, c = Math.cos(a3), sn = Math.sin(a3);
        v([c * rr, sn * rr, zz], [c * Math.cos(ang), sn * Math.cos(ang), Math.sin(ang)], [0, 0], 2);
      }
    }
    for (s = 0; s < ES; s++) for (j3 = 0; j3 < A; j3++) { var q = eb + s * (A + 1) + j3, w2 = q + A + 1; I.push(q, q + 1, w2, q + 1, w2 + 1, w2); }
    // the stand (boxes in plate space; the plate leans back a little on it)
    function box(c, h, rotX) {
      var ca = Math.cos(rotX || 0), sa = Math.sin(rotX || 0);
      function T(p) { var y = p[1] * ca - p[2] * sa, z = p[1] * sa + p[2] * ca; return [p[0] + c[0], y + c[1], z + c[2]]; }
      function TN(n) { return [n[0], n[1] * ca - n[2] * sa, n[1] * sa + n[2] * ca]; }
      var F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
      F.forEach(function (f) {
        var n = f[0], u = f[1], w = f[2], b = K.length;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
          v(T([n[0] * h[0] + u[0] * q[0] * h[0] + w[0] * q[1] * h[0], n[1] * h[1] + u[1] * q[0] * h[1] + w[1] * q[1] * h[1], n[2] * h[2] + u[2] * q[0] * h[2] + w[2] * q[1] * h[2]]), TN(n), [0, 0], 3);
        });
        I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      });
    }
    box([-.34, -1.035, .02], [.09, .07, .075]);      // cradle feet, in front
    box([.34, -1.035, .02], [.09, .07, .075]);
    box([-.34, -.985, .085], [.09, .055, .02]);       // their front lips
    box([.34, -.985, .085], [.09, .055, .02]);
    box([0, -1.05, -.09], [.48, .055, .04]);          // cross bar behind
    box([-.045, -.52, -.38], [.04, .6, .022], .52); // hinged back leg, two slats
    box([.045, -.52, -.38], [.04, .6, .022], .52);
    return { P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), K: new Float32Array(K), I: I };
  }

  function sh(gl, t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function prog(gl, vs, fs, unis, attrs) {
    var p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
    var o = { p: p, u: {}, a: {} };
    unis.forEach(function (n) { o.u[n] = gl.getUniformLocation(p, n); });
    attrs.forEach(function (n) { o.a[n] = gl.getAttribLocation(p, n); });
    return o;
  }
  function load(src) { return new Promise(function (res, rej) { var i = new Image(); i.decoding = 'async'; i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }

  function S(canvas, o) {
    this.c = canvas; this.o = o || {}; this.dirty = true; this.dead = false; this.res = [];
    this.cam = { yaw: 0, pitch: 0, dist: 3.4, tx: 0, ty: -.12, tz: 0, fov: 30, shiftX: 0, shiftY: 0 };
    this.light = [-.6, .75, .9]; this.soft = 1; this.gloss = 1; this.relief = 1.5; this.shadow = .55;
    this.vp = null; this.w = 1; this.h = 1;
  }
  S.prototype.init = function () {
    var self = this, c = this.c;
    try {
      var gl = c.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }) || c.getContext('experimental-webgl');
      if (!gl) return Promise.reject(new Error('no webgl'));
      this.gl = gl;
      this._lost = function (e) { e.preventDefault(); self.dead = true; if (self.o.onLost) self.o.onLost(); };
      c.addEventListener('webglcontextlost', this._lost);
      this.af = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      this.ui = gl.getExtension('OES_element_index_uint');
      this.pp = prog(gl, PVS, PFS, ['uVP', 'uArt', 'uBack', 'uL', 'uEye', 'uTx', 'uRelief', 'uSoft', 'uGloss'], ['aP', 'aN', 'aU', 'aK']);
      this.sp = prog(gl, SVS, SFS, ['uVP', 'uR', 'uS'], ['aQ']);
      var g = buildPlate(this.o.lite || !this.ui);
      function buf(d, t) { var b = gl.createBuffer(); gl.bindBuffer(t || gl.ARRAY_BUFFER, b); gl.bufferData(t || gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); self.res.push(['b', b]); return b; }
      this.bP = buf(g.P); this.bN = buf(g.N); this.bU = buf(g.U); this.bK = buf(g.K);
      var big = g.I.length > 0 && Math.max.apply(null, g.I.slice(-8)) > 65535 || g.K.length > 65535;
      this.iType = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      this.bI = buf(big ? new Uint32Array(g.I) : new Uint16Array(g.I), gl.ELEMENT_ARRAY_BUFFER); this.nI = g.I.length;
      this.bQ = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    } catch (e) { return Promise.reject(e); }
    return Promise.resolve();
  };
  S.prototype.tex = function (img) {
    var gl = this.gl, t = gl.createTexture(); this.res.push(['t', t]);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.af) gl.texParameterf(gl.TEXTURE_2D, this.af.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  };
  S.prototype.load = function (art, back) {
    var self = this;
    this._ready = Promise.all([load(art), load(back)]).then(function (im) {
      if (self.dead) throw new Error('dead');
      self.tArt = self.tex(im[0]); self.tBack = self.tex(im[1]); self.txs = 1 / im[0].width; self.dirty = true;
    });
    return this._ready;
  };
  S.prototype.ready = function () { return this._ready || Promise.resolve(); };
  S.prototype.size = function () {
    var c = this.c, d = Math.min(window.devicePixelRatio || 1, this.o.maxDpr || 2), w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this.dirty = true; }
    this.w = c.clientWidth || 1; this.h = c.clientHeight || 1;
    return [w, h];
  };
  S.prototype.matrices = function () {
    var k = this.cam, y = k.yaw * Math.PI / 180, p = k.pitch * Math.PI / 180;
    var at = [k.tx, k.ty, k.tz], eye = [at[0] + Math.sin(y) * Math.cos(p) * k.dist, at[1] + Math.sin(p) * k.dist, at[2] + Math.cos(y) * Math.cos(p) * k.dist];
    var P = persp(k.fov * Math.PI / 180, this.w / this.h, .05, 40, -k.shiftX, -k.shiftY);
    this.vp = mul(P, look(eye, at)); this.eye = eye;
    return this.vp;
  };
  // world point -> CSS pixels inside the canvas (for DOM overlays that must line up with the plate)
  S.prototype.project = function (p) {
    var m = this.vp || this.matrices(), x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / w * .5 + .5) * this.w, (.5 - y / w * .5) * this.h];
  };
  S.prototype.draw = function () {
    if (this.dead || !this.gl || !this.tArt) return;
    var gl = this.gl, wh = this.size();
    if (!this.dirty) return; this.dirty = false;
    var VP = this.matrices();
    gl.viewport(0, 0, wh[0], wh[1]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // contact shadow under the stand
    var s = this.sp; gl.useProgram(s.p); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(s.u.uVP, false, VP); gl.uniform4f(s.u.uR, 0, -1.105, 1.25, .55); gl.uniform1f(s.u.uS, this.shadow);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bQ); gl.enableVertexAttribArray(s.a.aQ); gl.vertexAttribPointer(s.a.aQ, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.uniform4f(s.u.uR, 0, -1.104, .7, .22); gl.uniform1f(s.u.uS, this.shadow * .9); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(s.a.aQ);
    // plate and stand
    var p = this.pp; gl.useProgram(p.p); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uL, this.light); gl.uniform3fv(p.u.uEye, this.eye);
    gl.uniform2f(p.u.uTx, this.txs * 1.5, this.txs * 1.5); gl.uniform1f(p.u.uRelief, this.relief); gl.uniform1f(p.u.uSoft, this.soft); gl.uniform1f(p.u.uGloss, this.gloss);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tArt); gl.uniform1i(p.u.uArt, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tBack); gl.uniform1i(p.u.uBack, 1);
    [['aP', this.bP, 3], ['aN', this.bN, 3], ['aU', this.bU, 2], ['aK', this.bK, 1]].forEach(function (a) {
      gl.bindBuffer(gl.ARRAY_BUFFER, a[1]); gl.enableVertexAttribArray(p.a[a[0]]); gl.vertexAttribPointer(p.a[a[0]], a[2], gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI); gl.drawElements(gl.TRIANGLES, this.nI, this.iType, 0);
  };
  S.prototype.destroy = function () {
    var gl = this.gl; this.dead = true;
    if (this.c && this._lost) this.c.removeEventListener('webglcontextlost', this._lost);
    if (!gl) return;
    this.res.forEach(function (r) { if (r[0] === 'b') gl.deleteBuffer(r[1]); else gl.deleteTexture(r[1]); });
    if (this.pp) gl.deleteProgram(this.pp.p); if (this.sp) gl.deleteProgram(this.sp.p);
    var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    this.gl = null; this.res = [];
  };
  return S;
})();

/* Ritualistic case study — scene controller (GSAP 3 + ScrollTrigger).
   One timeline per scene, built inside gsap.context() and gsap.matchMedia(): "desk" pins five scenes and scrubs them;
   "mob" (tablet and phone) never pins, each scene scrubs over its own travel; reduced motion builds nothing, and the CSS
   default of every scene is already its composed final state. window.RitualisticCaseStudy.destroy() undoes everything. */
(function () {
  'use strict';
  var root = document.getElementById('ritualistic-case-study');
  if (!root || root.__rx) return;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST) return;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });
  root.__rx = true;

  var q = function (s, c) { return (c || root).querySelector(s); };
  var qa = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var offs = [];
  var on = function (t, e, f, o) { t.addEventListener(e, f, o); offs.push(function () { t.removeEventListener(e, f, o); }); };
  var W = function () { return window.innerWidth; }, H = function () { return window.innerHeight; };

  /* ---------------------------------------------------------------- WebGL plate (experience 02) */
  var G = { st: null, gen: 0, cam: { yaw: 0, pitch: 0, dist: 9, tx: 0, ty: 0, shiftX: 0, shiftY: 0, ly: -.5, soft: 1 }, fig: q('[data-rx-stage]') };
  G.canvas = G.fig && q('.rx-gl', G.fig);
  G.pdp = G.fig && q('[data-rx-pdp]', G.fig);
  function glApply() {
    var s = G.st; if (!s || !s.live) return;
    var c = G.cam, k = s.cam;
    k.yaw = c.yaw; k.pitch = c.pitch; k.dist = c.dist; k.tx = c.tx; k.ty = c.ty; k.shiftX = c.shiftX; k.shiftY = c.shiftY;
    s.light = [Math.sin(c.ly) * .85, .72, Math.cos(c.ly) * .9]; s.soft = c.soft; s.dirty = true; s.draw();
    // the product page frames the plate's projected square
    var a = s.project([-1, 1, 0]), b = s.project([1, -1, 0]);
    var x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
    G.pdp.style.setProperty('--gx', x.toFixed(1) + 'px'); G.pdp.style.setProperty('--gy', y.toFixed(1) + 'px');
    G.pdp.style.setProperty('--gw', Math.abs(b[0] - a[0]).toFixed(1) + 'px'); G.pdp.style.setProperty('--gh', Math.abs(b[1] - a[1]).toFixed(1) + 'px');
  }
  function glStart(lite) {
    if (G.st || !G.canvas || !root.classList.contains('rx--gl') || typeof PlateStage === 'undefined') return;
    var gen = ++G.gen, st;
    try { st = new PlateStage(G.canvas, { lite: lite, maxDpr: lite ? 1.5 : 2, onLost: function () { glStop(); } }); } catch (e) { return; }
    G.st = st;
    st.init().then(function () {
      if (gen !== G.gen) return;
      return st.load(lite ? 'assets/gl/plate-art-1024.webp' : 'assets/gl/plate-art-2048.webp', 'assets/gl/plate-back-512.webp').then(function () {
        if (gen !== G.gen || !G.st) return;
        st.live = true; G.fig.classList.add('is-live'); glApply();
      });
    }).catch(function () { if (gen === G.gen) glStop(); });
  }
  function glStop() {
    G.gen++;
    if (G.st) { try { G.st.destroy(); } catch (e) { /* already lost */ } G.st = null; }
    if (G.fig) G.fig.classList.remove('is-live');
  }
  on(window, 'resize', function () { if (G.st && G.st.live) { G.st.dirty = true; glApply(); } }, { passive: true });

  /* ---------------------------------------------------------------- the chapter index */
  var IX = { n: q('[data-rx-index-n]'), t: q('[data-rx-index-t]'), bar: q('[data-rx-index-bar]'), el: q('[data-rx-index]') };
  function indexTo(sec) { if (IX.n.textContent !== sec.dataset.rxN) { IX.n.textContent = sec.dataset.rxN; IX.t.textContent = sec.dataset.rxT; } }

  var ctx = gsap.context(function () {}, root);
  var mm = gsap.matchMedia(root);

  mm.add({
    desk: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
    mob: '(max-width: 1023px) and (prefers-reduced-motion: no-preference)'
  }, function (mc) {
    var desk = mc.conditions.desk;
    root.classList.add('rx--live');
    if (desk) root.classList.add('rx--desk');
    var mouse = desk && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var pin = function (trigger, len, tl, extra) {
      var o = { trigger: trigger, start: 'top top', end: '+=' + len + '%', pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true, animation: tl };
      for (var k in extra) o[k] = extra[k];
      return ST.create(o);
    };

    /* ============================================================ 01 THE OPENING */
    (function () {
      var stage = q('[data-rx-open]'), cam = q('[data-rx-cam]', stage), strips = qa('[data-rx-strip]', stage);
      var lines = qa('.rx-open__h .rx-ln > span', stage), h1 = q('.rx-open__h', stage);
      var ps = function () { return cam.offsetWidth * .33065; };
      // macro: the camera sits on the lower half of the plate, 2.4x
      var MS = desk ? 2.4 : 2.1;
      var mX = function () { return -MS * 0 * ps(); }, mY = function () { return -MS * .14 * ps(); };
      // wall: the whole five-plate composition fills the frame
      var wS = function () { return Math.min(.9 * H(), 1.5 * W()) / cam.offsetWidth; };
      var wX = function () { return -wS() * .019 * cam.offsetWidth + (desk ? W() * .1 : 0); };
      var wY = function () { return -wS() * .018 * cam.offsetWidth - H() * .035; };
      var alt = function (i) { return i % 2 ? 1 : -1; };

      // intro: strips open like slats, the camera drifts in, the title arrives in two movements
      var intro = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: .15 });
      intro.fromTo(cam, { scale: MS * 1.12, x: mX, y: function () { return mY() + H() * .06; } }, { scale: MS, x: mX, y: mY, duration: 2.6, ease: 'power3.out' }, 0)
        .fromTo(strips, { clipPath: 'inset(50% 0% 50% 0%)', yPercent: function (i) { return alt(i) * 24; } },
          { clipPath: 'inset(0% 0% 0% 0%)', yPercent: function (i) { return alt(i) * 7; }, duration: 1.8, stagger: { each: .07, from: 'center' } }, .1)
        .from(q('[data-rx-kick]', stage), { autoAlpha: 0, y: 12, duration: 1 }, .7)
        .from(lines[0], { yPercent: 110, duration: 1.4 }, .8)
        .from(lines[1], { yPercent: 110, xPercent: -6, duration: 1.4 }, 1.05)
        .from(q('[data-rx-sub]', stage), { autoAlpha: 0, y: 18, duration: 1.2 }, 1.4)
        .from(q('[data-rx-meta]', stage).children, { autoAlpha: 0, y: 10, duration: 1, stagger: .06 }, 1.5)
        .from(q('[data-rx-cue]', stage), { autoAlpha: 0, duration: 1 }, 1.9);

      // scroll: macro -> the plate recomposes -> the composition; dark -> light
      var tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
      tl.fromTo(cam, { scale: MS, x: mX, y: mY }, { scale: 1, x: 0, y: 0, duration: .45, ease: 'power2.inOut', immediateRender: false }, 0)
        .fromTo(strips, { yPercent: function (i) { return alt(i) * 7; } }, { yPercent: 0, duration: .4, ease: 'power2.inOut', stagger: { each: .008, from: 'edges' }, immediateRender: false }, 0)
        .to(h1, { letterSpacing: '-0.085em', duration: .4 }, 0)
        .to(lines[0], { xPercent: -3, duration: .45 }, 0)
        .to(lines[1], { xPercent: 8, duration: .45 }, 0)
        .to([h1, q('[data-rx-kick]', stage)], { autoAlpha: 0, duration: .12 }, .3)
        .to(q('[data-rx-sub]', stage), { autoAlpha: 0, y: -30, duration: .15 }, .22)
        .to(q('[data-rx-cue]', stage), { autoAlpha: 0, duration: .05 }, 0)
        .to(cam, { scale: wS, x: wX, y: wY, duration: .45, ease: 'power2.inOut' }, .5)
        .to(stage, { backgroundColor: '#FFFFFF', duration: .3 }, .55)
        .to(q('[data-rx-shade]', stage), { autoAlpha: 0, duration: .3 }, .5)
        .to(q('[data-rx-meta]', stage), { color: '#111111', borderTopColor: 'rgba(8,8,8,.16)', duration: .2 }, .7)
        .to(qa('[data-rx-meta] dt', stage), { color: '#777777', duration: .2 }, .7)
        .fromTo(q('[data-rx-wallcap]', stage), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .15, immediateRender: false }, .8)
        .to({}, { duration: .1 });
      if (desk) {
        pin(stage, 230, tl, { onEnter: function () { intro.progress(1); }, onUpdate: function (s) { if (s.progress > .002 && intro.isActive()) intro.progress(1); } });
      } else {
        ST.create({ trigger: stage, start: 'top top', end: 'bottom top', scrub: .6, animation: tl, invalidateOnRefresh: true,
          onUpdate: function (s) { if (s.progress > .002 && intro.isActive()) intro.progress(1); } });
      }

      if (mouse) {
        var para = q('[data-rx-para]', stage), copy = q('.rx-open__copy', stage);
        var px = gsap.quickTo(para, 'x', { duration: 1.2, ease: 'power3' }), py = gsap.quickTo(para, 'y', { duration: 1.2, ease: 'power3' });
        var cx = gsap.quickTo(copy, 'x', { duration: 1.4, ease: 'power3' }), cy = gsap.quickTo(copy, 'y', { duration: 1.4, ease: 'power3' });
        on(stage, 'pointermove', function (e) { var nx = e.clientX / W() - .5, ny = e.clientY / H() - .5; px(nx * -22); py(ny * -16); cx(nx * 10); cy(ny * 6); });
        on(stage, 'pointerleave', function () { px(0); py(0); cx(0); cy(0); });
      }
    })();

    /* ============================================================ 02 THE OBJECT BECOMES THE STORY */
    (function () {
      var stage = q('[data-rx-obj]'), c = G.cam, fig = G.fig;
      var copyR = function () { var el = q('.rx-obj__copy', stage); return el.offsetLeft + el.offsetWidth; };
      var tan = Math.tan(15 * Math.PI / 180);
      // final, face-on: the plate square sized and placed so the product page fits beside the copy (desk) or below it (mob)
      var fin = function () {
        var w = fig.clientWidth, h = fig.clientHeight;
        if (desk) {
          var D = Math.min(.4 * h, .23 * w), cx = copyR() + .032 * w + .035 * w + D / 2;
          return { dist: 1 / ((D / h) * tan), shiftX: cx / w * 2 - 1, shiftY: -.04 };
        }
        var d2 = (w < 600 ? .52 : .4) * w; return { dist: 1 / ((d2 / h) * tan), shiftX: 0, shiftY: 1 - 2 * (w < 600 ? .29 : .3) };
      };
      var notes = q('[data-rx-notes]', stage), state = q('[data-rx-objstate]', stage), pdp = G.pdp;
      var tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true, onUpdate: glApply });
      // macro: raking light across the painted surface
      tl.fromTo(c, { yaw: 16, pitch: 4, dist: 2.1, tx: .25, ty: .3, shiftX: desk ? .28 : 0, shiftY: desk ? 0 : .2, ly: -1.4, soft: 1.3 },
        { yaw: -6, pitch: 8, dist: 2.6, tx: -.1, ty: .2, ly: .2, duration: .28, ease: 'sine.inOut' }, 0)
        // pull back and turn: the object in space, on its stand
        .to(c, { yaw: -38, pitch: 12, dist: function () { return fin().dist * 1.05; }, tx: 0, ty: -.32, shiftX: desk ? .3 : 0, shiftY: desk ? -.02 : .12, ly: 1.1, soft: .9, duration: .3, ease: 'power2.inOut' }, .28)
        .fromTo(notes, { autoAlpha: 0, x: 20 }, { autoAlpha: 1, x: 0, duration: .08, immediateRender: false }, .44)
        // face-on and settling into a product frame
        .to(notes, { autoAlpha: 0, duration: .06 }, .6)
        .to(c, { yaw: 0, pitch: 0, tx: 0, ty: 0, dist: function () { return fin().dist; }, shiftX: function () { return fin().shiftX; }, shiftY: function () { return fin().shiftY; }, ly: -.4, soft: 1, duration: .22, ease: 'power3.inOut' }, .58)
        .from(q('[data-rx-obj-b]', stage).querySelectorAll('.rx-ln > span'), { yPercent: 110, duration: .12, ease: 'power3.out' }, .6)
        .from(q('[data-rx-obj-p]', stage), { autoAlpha: 0, y: 16, duration: .1 }, .66)
        .fromTo(q('[data-rx-pdp-frame]', pdp), { autoAlpha: 0, scale: .9 }, { autoAlpha: 1, scale: 1, duration: .1, ease: 'power2.out', immediateRender: true }, .76)
        .fromTo(q('[data-rx-pdp-top]', pdp), { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: .06 }, .8)
        .fromTo(q('[data-rx-pdp-thumbs]', pdp).children, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .06, stagger: .015 }, .82)
        .fromTo(q('[data-rx-pdp-info]', pdp).children, { autoAlpha: 0, x: 18 }, { autoAlpha: 1, x: 0, duration: .06, stagger: .012 }, .83)
        .to({}, { duration: .06 });
      var lastS = '';
      tl.eventCallback('onUpdate', function () {
        glApply();
        var p = tl.progress(), t = p > .75 ? 'The product page' : p > .3 ? 'The object in space' : 'The physical object';
        if (t !== lastS) { lastS = t; state.textContent = t; }
        stage.style.setProperty('--veil', p < .34 ? 1 : 0);
      });
      if (desk) {
        gsap.set(q('[data-rx-obj-a]', stage).querySelectorAll('.rx-ln > span'), { yPercent: 0 });
        pin(stage, 300, tl);
        ST.create({ trigger: stage, start: 'top 90%', end: 'top 20%', scrub: 1, animation: gsap.from(q('[data-rx-obj-a]', stage).querySelectorAll('.rx-ln > span'), { yPercent: 110, ease: 'power3.out' }) });
      } else {
        ST.create({ trigger: fig, start: 'top 70%', end: 'bottom 45%', scrub: .6, animation: tl, invalidateOnRefresh: true });
      }
      tl.progress(0);
      // the renderer exists only while the scene is near the viewport
      ST.create({ trigger: stage.parentNode, start: 'top bottom+=60%', end: 'bottom top-=60%', onToggle: function (s) { if (s.isActive) glStart(!desk); else glStop(); } });
      return function () { glStop(); state.textContent = 'The physical object'; };
    })();

    /* ============================================================ 03 THE BREAKPOINT */
    (function () {
      var stage = q('[data-rx-break]'), scene = q('[data-rx-brscene]', stage);
      var tiles = qa('[data-rx-tile]', scene), bubs = qa('[data-rx-bub]', scene), chs = qa('[data-rx-ch]', stage);
      var cq = function (v) { return v * scene.clientWidth / 100; };
      var from = tiles.map(function (t) { return t.dataset.rxScatter.split(',').map(Number); });
      var co = q('[data-rx-brco]', scene), pdp = q('[data-rx-brpdp]', scene), ad = q('[data-rx-brad]', scene), chn = q('[data-rx-brch]', scene), store = q('[data-rx-store]', scene);
      var tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
      // state 0: posts scattered across the feed, the order lives in DMs
      tl.fromTo(tiles, { x: function (i) { return cq(from[i][0]); }, y: function (i) { return cq(from[i][1]); }, rotation: function (i) { return from[i][2]; }, scale: function (i) { return from[i][3]; } },
        { x: 0, y: 0, rotation: 0, scale: 1, duration: .25, ease: 'power3.inOut', stagger: .012, immediateRender: true }, .3)
        .fromTo(qa('.rx-tile__post', scene), { autoAlpha: 1 }, { autoAlpha: 0, duration: .05, immediateRender: true }, .3)
        .fromTo(bubs, { autoAlpha: 1, scale: 1, x: 0, y: 0 }, { autoAlpha: 0, scale: .4, duration: .12, stagger: .012, ease: 'power2.in', immediateRender: true,
          x: function (i, el) { return co.offsetLeft + co.offsetWidth / 2 - el.offsetLeft - el.offsetWidth / 2; },
          y: function (i, el) { return co.offsetTop + co.offsetHeight / 2 - el.offsetTop; } }, .08)
        // 01: the DM collapses into a checkout
        .fromTo(co, { autoAlpha: 0, scale: .7, clipPath: 'inset(40% 30% 40% 30% round 12px)' }, { autoAlpha: 1, scale: 1, clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: .12, ease: 'power3.out', immediateRender: true }, .14)
        // 02: the feed becomes a structured catalogue
        .fromTo(store, { clipPath: 'inset(0% 0% 100% 0% round 12px)' }, { clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: .2, ease: 'power2.inOut', immediateRender: true }, .3)
        .fromTo(qa('[data-rx-nav] li', scene), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, stagger: .015, duration: .05, immediateRender: true }, .42)
        .fromTo(pdp, { autoAlpha: 0, y: function () { return cq(6); }, rotationX: -25, transformPerspective: 900 }, { autoAlpha: 1, y: 0, rotationX: 0, duration: .12, ease: 'power3.out', immediateRender: true }, .44)
        // 03: paid acquisition docks into the system
        .fromTo(ad, { autoAlpha: 0, x: function () { return -cq(14); }, rotation: -8 }, { autoAlpha: 1, x: 0, rotation: 0, duration: .14, ease: 'power3.out', immediateRender: true }, .56)
        // 04: the store opens to other destinations
        .fromTo(chn, { autoAlpha: 0, clipPath: 'inset(0% 100% 0% 0%)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: .14, ease: 'power2.out', immediateRender: true }, .78)
        .fromTo(chn.querySelectorAll('b'), { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: .02, duration: .06, immediateRender: true }, .82)
        .fromTo(q('[data-rx-babar]', stage), { scaleX: 0 }, { scaleX: 1, duration: 1, immediateRender: true }, 0);
      if (desk) {
        var cur = -1;
        var setCh = function (p) { var i = clamp(Math.floor(p * 4.0001 - (p > .02 ? 0 : 0)), 0, 3); if (i !== cur) { cur = i; chs.forEach(function (c, k) { c.classList.toggle('is-on', k === i); }); } };
        setCh(0);
        pin(stage, 320, tl, { onUpdate: function (s) { setCh(s.progress); } });
        ST.create({ trigger: stage, start: 'top 85%', end: 'top 15%', scrub: 1, animation: gsap.from(qa('.rx-br__h .rx-ln > span', stage), { yPercent: 110, stagger: .1, ease: 'power3.out' }) });
      } else {
        ST.create({ trigger: scene, start: 'top 80%', end: 'bottom 55%', scrub: .6, animation: tl, invalidateOnRefresh: true });
        chs.forEach(function (c) { gsap.from(c, { autoAlpha: 0, y: 24, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 88%', toggleActions: 'play none none reverse' } }); });
      }
      return function () { chs.forEach(function (c) { c.classList.remove('is-on'); }); };
    })();

    /* ============================================================ 04 THE COMMERCE ECOSYSTEM */
    (function () {
      var stage = q('[data-rx-eco]'), sceneEl = q('[data-rx-ecoscene]', stage), world = q('[data-rx-world]', stage);
      var store = q('[data-rx-ecostore]', stage), shot = q('[data-rx-shot]', stage), shotImg = q('.rx-eco__img', stage);
      var ly = qa('[data-rx-ly]', stage), ws = qa('[data-rx-ws]', stage);
      var cq = function (v) { return v * sceneEl.clientWidth / 100; };
      var phone = !desk && W() < 768;
      // each layer: its own direction and depth of entry, and its resting angle (CSS)
      var ENTER = {
        amz: { x: 34, y: -6, z: -60, ry: -70 }, fk: { x: 44, y: 10, z: -30, ry: -80 }, ads: { x: -40, y: -14, z: 30, ry: 70 },
        inf: { x: -10, y: 40, z: -70, ry: 40 }, seo: { x: -38, y: 18, z: -40, ry: 80 }, pop: { x: 10, y: 34, z: 40, ry: -30 }
      };
      var REST = { amz: -26, fk: -26, pop: -26, ads: 26, inf: 26, seo: 26 };
      var key = function (el) { return el.className.match(/rx-ly--(\w+)/)[1]; };
      var order = [ly.filter(function (e) { return e.dataset.rxLy === '1'; }), qa('.rx-ly--ads', stage), qa('.rx-ly--inf', stage), qa('.rx-ly--seo', stage), qa('.rx-ly--pop', stage)];
      var tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
      tl.fromTo(world, { rotationY: phone ? 0 : -24, rotationX: phone ? 18 : 10, z: phone ? -200 : -cq(30) }, { rotationY: phone ? 0 : 7, rotationX: phone ? 6 : 3, z: 0, duration: 1, ease: 'power1.inOut', immediateRender: true }, 0)
        .fromTo(store, { autoAlpha: 0, z: -cq(40), scale: .86 }, { autoAlpha: 1, z: 0, scale: 1, duration: .12, ease: 'power3.out', immediateRender: true }, 0)
        .fromTo(qa('[data-rx-chip]', stage), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, stagger: .015, duration: .04, immediateRender: true }, .08)
        .fromTo(shotImg, { y: 0 }, { y: function () { return -Math.max(0, shotImg.offsetHeight - shot.offsetHeight); }, duration: .9, ease: 'sine.inOut', immediateRender: true }, .08);
      order.forEach(function (group, k) {
        group.forEach(function (el, j) {
          var e = ENTER[key(el)], r = phone ? 0 : REST[key(el)];
          tl.fromTo(el, { autoAlpha: 0, x: function () { return cq(e.x * (phone ? .4 : 1)); }, y: function () { return cq(e.y * (phone ? .4 : 1)); }, z: function () { return cq(e.z); }, rotationY: phone ? e.ry * .3 : e.ry },
            { autoAlpha: 1, x: 0, y: 0, z: 0, rotationY: r, duration: .12, ease: 'power3.out', immediateRender: true }, .16 + k * .155 + j * .05);
        });
      });
      tl.to({}, { duration: .04 }, .96);
      if (desk) {
        var cur = -1;
        var setWs = function (p) {
          var i = p < .16 ? 0 : clamp(Math.floor((p - .16) / .155) + 1, 1, 5);
          if (i === cur) return; cur = i;
          ws.forEach(function (w, k) { w.classList.toggle('is-on', k === i); w.classList.toggle('is-done', k < i); });
          ly.forEach(function (l) { l.classList.toggle('is-cur', +l.dataset.rxLy === i); });
        };
        setWs(0);
        pin(stage, 380, tl, { onUpdate: function (s) { setWs(s.progress); } });
        ST.create({ trigger: stage, start: 'top 85%', end: 'top 15%', scrub: 1, animation: gsap.from(qa('.rx-eco__h .rx-ln > span', stage), { yPercent: 110, stagger: .1, ease: 'power3.out' }) });
        if (mouse) {
          var po = { x: 50, y: 40 };
          on(sceneEl, 'pointermove', function (e) { var r = sceneEl.getBoundingClientRect(); gsap.to(po, { x: 50 - ((e.clientX - r.left) / r.width - .5) * 24, y: 40 - ((e.clientY - r.top) / r.height - .5) * 18, duration: 1.2, ease: 'power3', overwrite: true, onUpdate: function () { sceneEl.style.perspectiveOrigin = po.x.toFixed(2) + '% ' + po.y.toFixed(2) + '%'; } }); });
        }
      } else {
        ST.create({ trigger: sceneEl, start: 'top 85%', end: 'bottom 70%', scrub: .6, animation: tl, invalidateOnRefresh: true });
      }
      return function () { ws.forEach(function (w) { w.classList.remove('is-on', 'is-done'); }); ly.forEach(function (l) { l.classList.remove('is-cur'); }); sceneEl.style.perspectiveOrigin = ''; };
    })();

    /* ============================================================ 05 RETENTION */
    (function () {
      var stage = q('[data-rx-ret]'), scr = qa('[data-rx-scr]', stage), steps = qa('[data-rx-step]', stage), b = q('[data-rx-retb]', stage);
      var fig = q('[data-rx-retfig]', stage);
      if (desk) {
        var P = { c: 0 }, cur = -1;
        var lay = function () {
          var sw = scr[0].offsetWidth, gap = sw * .66;
          scr.forEach(function (el, i) {
            var d = i - P.c, ad = Math.abs(d);
            gsap.set(el, { x: d * gap + (d > 0 ? 1 : d < 0 ? -1 : 0) * Math.min(ad, 1) * sw * .18, z: -ad * 190, rotationY: clamp(-d * 34, -52, 52),
              autoAlpha: d < 0 ? clamp(1 + (d + .6) * 1.2, 0, 1) : clamp(3.2 - d, 0, 1), zIndex: 100 - Math.round(ad * 10), filter: 'brightness(' + (1 - Math.min(ad, 2) * .06).toFixed(3) + ')' });
          });
          var k = Math.round(P.c);
          if (k !== cur) { cur = k; steps.forEach(function (s, i) { s.classList.toggle('is-on', i === k); }); }
          b.textContent = Math.round(lerp(25, 60, clamp((P.c - 2) / 3, 0, 1))) + '%';
        };
        var tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true, onUpdate: lay });
        tl.to({}, { duration: .3 });
        for (var k = 1; k < 6; k++) tl.to(P, { c: k, duration: 1, ease: 'power2.inOut' }).to({}, { duration: .45 });
        tl.fromTo(fig, { scale: 1 }, { scale: 1.04, duration: .5, transformOrigin: '0% 100%' }, '-=.5');
        lay();
        pin(stage, 400, tl);
        ST.create({ trigger: stage, start: 'top 85%', end: 'top 15%', scrub: 1, animation: gsap.from(qa('.rx-ret__h .rx-ln > span', stage), { yPercent: 110, stagger: .1, ease: 'power3.out' }) });
        if (mouse) {
          var track = q('[data-rx-track]', stage), ry = gsap.quickTo(track, 'rotationY', { duration: 1.4, ease: 'power3' }), rx = gsap.quickTo(track, 'rotationX', { duration: 1.4, ease: 'power3' });
          on(stage, 'pointermove', function (e) { ry((e.clientX / W() - .5) * 8); rx((e.clientY / H() - .5) * -5); });
        }
        return function () { scr.forEach(function (el) { el.style.filter = ''; }); steps.forEach(function (s) { s.classList.remove('is-on'); }); b.textContent = '60%'; };
      }
      // mobile: native swipe row; the figure counts once as it arrives
      var o = { v: 25 };
      gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 85%', toggleActions: 'play none none none' } })
        .fromTo(o, { v: 25 }, { v: 60, duration: 1.6, ease: 'power2.out', onUpdate: function () { b.textContent = Math.round(o.v) + '%'; } });
      gsap.from(scr, { autoAlpha: 0, x: 60, rotationY: -20, transformPerspective: 800, stagger: .08, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: q('[data-rx-retview]', stage), start: 'top 85%' } });
      return function () { b.textContent = '60%'; };
    })();

    /* ============================================================ 06 THE COMMERCIAL REVEAL */
    (function () {
      var stage = q('[data-rx-rev]');
      var A = q('[data-rx-from]', stage), B = q('[data-rx-to]', stage), X = q('[data-rx-x]', stage), M = qa('[data-rx-m]', stage);
      var bars = qa('.rx-bars i', stage), note = q('[data-rx-barsnote]', stage);
      if (desk) {
        var toC = function (el, ax) { return ax === 'x' ? stage.clientWidth / 2 - (el.offsetLeft + el.offsetWidth / 2) : stage.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2); };
        var big = function (el, s) { return { x: function () { return toC(el, 'x'); }, y: function () { return toC(el, 'y'); }, scale: s }; };
        var settled = [];
        var tl = gsap.timeline({ defaults: { ease: 'power3.inOut' }, paused: true });
        var moment = function (el, s, at, hold) {
          var v = big(el, s);
          tl.fromTo(el, { autoAlpha: 0, x: v.x, y: v.y, scale: s * .92 }, { autoAlpha: 1, scale: s, duration: .05, ease: 'power2.out', immediateRender: true }, at);
          if (settled.length) tl.to(settled.slice(), { opacity: .08, duration: .04 }, at);
          tl.to(el, { x: 0, y: 0, scale: 1, duration: .06 }, at + .05 + hold);
          if (settled.length) tl.to(settled.slice(), { opacity: 1, duration: .04 }, at + .07 + hold);
          settled.push(el);
        };
        moment(A, 3.4, 0, .04);
        moment(B, 1.25, .14, .05);
        tl.fromTo(bars, { scaleY: 0 }, { scaleY: 1, duration: .1, stagger: .004, ease: 'power2.out', immediateRender: true }, .3)
          .fromTo(note, { autoAlpha: 0 }, { autoAlpha: 1, duration: .03, immediateRender: true }, .38);
        settled.push(q('[data-rx-bars]', stage), note);
        moment(X, 1.05, .44, .05);
        moment(M[0], 1.9, .6, .04);
        moment(M[1], 1.9, .74, .04);
        moment(M[2], 1.7, .87, .04);
        tl.to({}, { duration: .03 });
        pin(stage, 500, tl);
        return;
      }
      // mobile: each figure rises out of its own mask as it arrives
      [A, B, X].concat(M).forEach(function (el) {
        var t = q('span', el);
        gsap.fromTo(t, { yPercent: 105, clipPath: 'inset(0% 0% 100% 0%)' }, { yPercent: 0, clipPath: 'inset(0% 0% 0% 0%)', ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 62%', scrub: .5 } });
      });
      gsap.fromTo(bars, { scaleY: 0 }, { scaleY: 1, stagger: .03, ease: 'power2.out', scrollTrigger: { trigger: q('[data-rx-bars]', stage), start: 'top 90%', end: 'bottom 60%', scrub: .5 } });
    })();

    /* ============================================================ the final moment + voice + next (both modes) */
    (function () {
      var end = q('[data-rx-end]'), es = qa('[data-rx-estrip]', end), frame = q('[data-rx-endframe]', end), obj = q('[data-rx-endobj]', end);
      var tl = gsap.timeline({ defaults: { ease: 'none' } });
      tl.fromTo(es, { yPercent: function (i) { return (i % 2 ? 1 : -1) * 34; } }, { yPercent: 0, ease: 'power2.out', stagger: { each: .02, from: 'center' } }, 0)
        .fromTo(frame, { clipPath: 'inset(0% 0% 0% 100% round 14px)', xPercent: 8 }, { clipPath: 'inset(0% 0% 0% 0% round 14px)', xPercent: 0, ease: 'power2.out' }, .1)
        .fromTo(obj, { rotation: -14 }, { rotation: 0, ease: 'power2.out' }, 0);
      ST.create({ trigger: end, start: 'top 85%', end: 'center 55%', scrub: .8, animation: tl, invalidateOnRefresh: true });
      gsap.from(qa('.rx-end__h .rx-ln > span', end), { yPercent: 110, stagger: .12, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: q('.rx-end__h', end), start: 'top 85%' } });

      var words = qa('.rx-vw'), n = -1;
      ST.create({ trigger: q('[data-rx-voice]'), start: 'top 75%', end: 'bottom 70%', scrub: true, onUpdate: function (s) {
        var k = Math.round(s.progress * words.length);
        if (k === n) return; n = k; words.forEach(function (w, i) { w.classList.toggle('is-on', i < k); });
      }, onLeave: function () { words.forEach(function (w) { w.classList.add('is-on'); }); } });

      var nx = q('[data-rx-next]'), media = q('[data-rx-nextmedia]', nx), name = q('.rx-next__name', nx);
      ST.create({ trigger: nx, start: 'top 90%', end: 'top 30%', scrub: .8, animation: gsap.timeline()
        .fromTo(media, { clipPath: 'inset(18% 18% 18% 18% round 6px)' }, { clipPath: 'inset(0% 0% 0% 0% round 6px)', ease: 'none' }, 0)
        .fromTo(name, { letterSpacing: '0.02em', xPercent: -4 }, { letterSpacing: '-0.06em', xPercent: 0, ease: 'none' }, 0) });
      return function () { words.forEach(function (w) { w.classList.remove('is-on'); }); };
    })();

    /* ============================================================ the chapter index (desk) */
    if (desk) {
      qa('.rx-s').forEach(function (sec) {
        ST.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: function (s) { if (s.isActive) indexTo(sec); },
          onUpdate: function (s) { if (s.isActive) gsap.set(IX.bar, { scaleX: s.progress }); } });
      });
      ST.create({ trigger: q('[data-rx-scene="obj"]'), endTrigger: root, start: 'top 60%', end: 'bottom bottom', toggleClass: { targets: IX.el, className: 'is-on' } });
    }

    return function () { root.classList.remove('rx--live', 'rx--desk'); glStop(); };
  });

  // refresh pins once the web font changes line lengths
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (root.__rx) ST.refresh(); });
  on(window, 'load', function () { ST.refresh(); });

  window.RitualisticCaseStudy = {
    destroy: function () {
      mm.revert(); ctx.revert(); glStop();
      offs.forEach(function (f) { f(); }); offs = [];
      root.__rx = false;
    }
  };
})();
