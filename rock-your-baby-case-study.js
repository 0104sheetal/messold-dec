/* Stage: one WebGL scene per pinned sequence.
   - garment: a real flat-lay inflated into a closed two-sided shell (front photo on +z, back photo on -z),
              lit as fabric, with optional hem sway. Height comes from the garment's own silhouette,
              surface detail from the photo's own shading (assets/gl/<g>-data.png).
   - plane:   a photograph as a thin card in the same space (optionally bent like a printed page).
   - ribbon:  the Return Loop, a woven twill tape swept along a 3D curve, with two faces (it twists),
              edge stitching, a draw range and an optional "face the camera" mode for the flat graphic line.
   No dependencies. Every GL resource is released by destroy(). */
var Stage = (function () {
  'use strict';
  var GVS = [
    'attribute vec2 aP;',
    'uniform mat4 uVP,uMd;uniform sampler2D uD;uniform vec2 uA;uniform float uPil,uDet,uSide,uWave,uT,uPlane,uBend;',
    'varying vec2 vUv;varying vec3 vN0;varying vec3 vW;',
    'float hgt(vec2 uv){vec4 d=texture2D(uD,uv);return (d.r*uPil+(d.g-0.5)*uDet)*d.a;}',
    'void main(){',
    ' vUv=vec2(aP.x,1.0-aP.y);',
    ' vec3 p=vec3((aP.x-0.5)*uA.x,(aP.y-0.5),0.0);',
    ' float hem=clamp(0.5-p.y,0.0,1.0);',
    ' if(uPlane>0.5){ p.z=uBend*(p.x*p.x*4.0)-uBend; }',
    ' else { p.z=uSide*hgt(vUv); }',
    ' float w=uWave*hem*hem;',
    ' p.z+=w*sin(p.y*7.0+uT*1.7+p.x*3.0)*0.06;',
    ' p.x+=w*sin(uT*1.1+p.y*3.0)*0.025;',
    ' vec4 wp=uMd*vec4(p,1.0);vW=wp.xyz;',
    ' gl_Position=uVP*wp;',
    '}'].join('\n');
  var GFS = [
    'precision highp float;',
    'uniform sampler2D uC,uD;uniform mat4 uMd;uniform vec2 uA,uTx;uniform float uPil,uDet,uSide,uPlane,uAlpha,uR,uDim;uniform vec3 uL,uEye,uBackCol;',
    'varying vec2 vUv;varying vec3 vW;',
    'float hgt(vec2 uv){vec4 d=texture2D(uD,uv);return (d.r*uPil+(d.g-0.5)*uDet)*d.a;}',
    'void main(){',
    ' vec3 col;vec3 n;float a=1.0;',
    ' if(uPlane>0.5){',
    '  vec2 q=abs(vUv-0.5)*vec2(uA.x,1.0)-vec2(uA.x*0.5-uR,0.5-uR);',
    '  float dd=length(max(q,0.0))-uR; if(dd>0.0)discard;',
    '  col=gl_FrontFacing?texture2D(uC,vUv).rgb:uBackCol;',
    '  n=vec3(0.0,0.0,gl_FrontFacing?1.0:-1.0);',
    ' } else {',
    '  vec4 d=texture2D(uD,vUv); if(d.a<0.5)discard;',
    '  vec2 e=uTx;',
    '  float hx=hgt(vUv+vec2(e.x,0.0))-hgt(vUv-vec2(e.x,0.0));',
    '  float hy=hgt(vUv-vec2(0.0,e.y))-hgt(vUv+vec2(0.0,e.y));',
    '  n=normalize(vec3(-hx*uSide/(2.0*e.x*uA.x),-hy*uSide/(2.0*e.y),uSide));',
    '  col=texture2D(uC,vUv).rgb;',
    ' }',
    ' n=normalize((uMd*vec4(n,0.0)).xyz);',
    ' vec3 V=normalize(uEye-vW);if(dot(n,V)<0.0)n=-n;',
    ' vec3 L=normalize(uL);',
    ' float df=max(dot(n,L)*0.75+0.25,0.0);',
    ' float fill=max(dot(n,normalize(vec3(0.6,0.2,0.7))),0.0)*0.22;',
    ' float rim=pow(1.0-max(dot(n,V),0.0),3.0);',
    ' vec3 lit=col*(0.42+0.7*df+fill)+vec3(1.0)*rim*(uPlane>0.5?0.0:0.16);',
    ' vec3 H=normalize(L+V);float sp=pow(max(dot(n,H),0.0),36.0)*0.07;',
    ' lit+=sp;',
    ' lit=mix(lit,vec3(0.0),uDim);',
    ' gl_FragColor=vec4(lit*uAlpha,uAlpha);',
    '}'].join('\n');
  // soft contact shadow on the floor, as a quad
  var SVS = 'attribute vec2 aP;uniform mat4 uVP,uMd;varying vec2 vQ;void main(){vQ=aP*2.0-1.0;gl_Position=uVP*uMd*vec4(vQ.x,0.0,vQ.y,1.0);}';
  var SFS = 'precision mediump float;varying vec2 vQ;uniform float uS;void main(){float r=length(vQ);float a=smoothstep(1.0,0.0,r);gl_FragColor=vec4(0.0,0.0,0.0,a*a*uS);}';
  var RVS = [
    'attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;',
    'uniform mat4 uVP;varying vec3 vN;varying vec2 vU;varying vec3 vW;',
    'void main(){vN=aN;vU=aU;vW=aP;gl_Position=uVP*vec4(aP,1.0);}'].join('\n');
  var RFS = [
    'precision highp float;',
    'uniform vec3 uCA,uCB,uSA,uSB,uL,uEye;uniform float uK0,uK1,uLen,uAlpha,uStitch;',
    'varying vec3 vN;varying vec2 vU;varying vec3 vW;',
    'void main(){',
    ' float s=vU.x/uLen; if(s>uK1||s<uK0)discard;',
    ' bool f=gl_FrontFacing; vec3 base=f?uCA:uCB; vec3 st=f?uSA:uSB;',
    ' float t=abs(vU.y);',
    ' float tw=0.5+0.5*sin((vU.x*uStitch*1.6+vU.y*2.2)*6.2832);',
    ' vec3 col=base*(0.93+0.07*tw);',
    ' float sd=step(0.64,t)*step(t,0.74)*step(fract(vU.x*uStitch),0.58);',
    ' col=mix(col,st,sd);',
    ' col*=1.0-0.18*smoothstep(0.86,1.0,t);',
    ' vec3 n=normalize(vN);if(!f)n=-n;',
    ' vec3 V=normalize(uEye-vW);',
    ' vec3 L=normalize(uL);',
    ' float df=abs(dot(n,L))*0.6+0.4;',
    ' vec3 H=normalize(L+V);float sp=pow(abs(dot(n,H)),40.0)*0.12;',
    ' gl_FragColor=vec4((col*df+sp)*uAlpha,uAlpha);',
    '}'].join('\n');

  // ---------- math (column-major) ----------
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function persp(f, asp, n, fa) { var t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function scl(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function look(eye, at) {
    var z = nrm(sub(eye, at)), x = nrm(crs([0, 1, 0], z)), y = crs(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }
  function model(o) {
    var s = o.scale || 1, a = o.yaw || 0, b = o.pitch || 0, c = o.roll || 0;
    var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    // R = Ry(a) * Rx(b) * Rz(c)
    var Rz = [cc, sc, 0, -sc, cc, 0, 0, 0, 1], Rx = [1, 0, 0, 0, cb, sb, 0, -sb, cb], Ry = [ca, 0, -sa, 0, 1, 0, sa, 0, ca];
    function m3(A, B) { var O = []; for (var cI = 0; cI < 3; cI++) for (var r = 0; r < 3; r++) { var v = 0; for (var k = 0; k < 3; k++) v += A[k * 3 + r] * B[cI * 3 + k]; O[cI * 3 + r] = v; } return O; }
    var R = m3(Ry, m3(Rx, Rz)), p = o.pos || [0, 0, 0];
    return new Float32Array([R[0] * s, R[1] * s, R[2] * s, 0, R[3] * s, R[4] * s, R[5] * s, 0, R[6] * s, R[7] * s, R[8] * s, 0, p[0], p[1], p[2], 1]);
  }
  function hex(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; }

  // ---------- curves ----------
  // Catmull-Rom through pts (open or closed) sampled at `n` points.
  function spline(pts, n, closed) {
    var out = [], m = pts.length, segs = closed ? m : m - 1;
    function P(i) { if (closed) return pts[((i % m) + m) % m]; return pts[Math.max(0, Math.min(m - 1, i))]; }
    for (var k = 0; k < n; k++) {
      var u = k / (closed ? n : n - 1) * segs, i = Math.min(Math.floor(u), segs - 1), t = u - i;
      var p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), t2 = t * t, t3 = t2 * t, v = [];
      for (var d = 0; d < 3; d++) v.push(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3));
      out.push(v);
    }
    return out;
  }
  // Ribbon strip: returns {pos, nor, uv, len}. opts: width, twist(f)->rad, face (vector the flat side faces), faceMix(f) 0..1, closed
  function strip(pts, o) {
    var n = pts.length, closed = !!o.closed, T = [], L = [0];
    for (var i = 0; i < n; i++) {
      var a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      T.push(nrm(sub(b, a)));
      if (i) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    }
    // parallel transport
    var N = [], up = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    N[0] = nrm(crs(crs(T[0], up), T[0]));
    for (i = 1; i < n; i++) { var v = sub(N[i - 1], scl(T[i], dot(N[i - 1], T[i]))); N[i] = nrm(v); }
    if (closed) { // distribute the holonomy so the seam meets
      var B0 = crs(T[0], N[0]), last = N[n - 1], ang = Math.atan2(dot(last, B0), dot(last, N[0]));
      for (i = 0; i < n; i++) { var f0 = -ang * i / n, c = Math.cos(f0), s = Math.sin(f0), B = crs(T[i], N[i]); N[i] = add(scl(N[i], c), scl(B, s)); }
    }
    var tot = L[n - 1] + (closed ? Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1], pts[0][2] - pts[n - 1][2]) : 0);
    var pos = [], nor = [], uv = [], hw = (o.width || 0.1) / 2;
    var cnt = closed ? n + 1 : n;
    for (var j = 0; j < cnt; j++) {
      i = j % n;
      var f = (closed && j === n) ? 1 : L[i] / tot, nn = N[i], bb = crs(T[i], nn);
      if (o.face) { // flat graphic mode: side vector perpendicular to the view direction
        var fb = nrm(crs(T[i], o.face)), fn = nrm(crs(fb, T[i])), m = o.faceMix ? o.faceMix(f) : 1;
        nn = nrm(add(scl(nn, 1 - m), scl(fn, m))); bb = nrm(add(scl(bb, 1 - m), scl(fb, m)));
        if (dot(bb, crs(T[i], nn)) < 0) bb = scl(bb, -1);
      }
      var tw = o.twist ? o.twist(f) : 0, c2 = Math.cos(tw), s2 = Math.sin(tw);
      var side = add(scl(bb, c2), scl(nn, s2)), norm = add(scl(nn, c2), scl(bb, -s2));
      var w = hw * (o.taper ? o.taper(f) : 1), P0 = pts[i];
      pos.push(P0[0] + side[0] * w, P0[1] + side[1] * w, P0[2] + side[2] * w, P0[0] - side[0] * w, P0[1] - side[1] * w, P0[2] - side[2] * w);
      nor.push(norm[0], norm[1], norm[2], norm[0], norm[1], norm[2]);
      var sl = (closed && j === n) ? tot : L[i];
      uv.push(sl, 1, sl, -1);
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), len: tot, count: cnt * 2 };
  }

  // ---------- textures (shared image cache, one GL texture per stage) ----------
  var IMG = {};
  function load(src) {
    if (!IMG[src]) IMG[src] = new Promise(function (ok, no) { var i = new Image(); i.decoding = 'async'; i.onload = function () { ok(i); }; i.onerror = function () { delete IMG[src]; no(new Error('img ' + src)); }; i.src = src; });
    return IMG[src];
  }
  function sh(gl, t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function prog(gl, vs, fs, unis, attrs) {
    var p = gl.createProgram(), a = sh(gl, gl.VERTEX_SHADER, vs), b = sh(gl, gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b);
    (attrs || ['aP']).forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p); gl.deleteShader(a); gl.deleteShader(b);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var U = {}; unis.forEach(function (n) { U[n] = gl.getUniformLocation(p, n); }); return { p: p, u: U };
  }

  function S(canvas, o) {
    this.c = canvas; this.o = o || {}; this.ok = false; this.dirty = true; this.objs = {}; this.order = [];
    this.cam = { at: [0, 0, 0], dist: 4, yaw: 0, pitch: 0, fov: 0.62, shiftX: 0, shiftY: 0 };
    this.light = [-0.45, 0.7, 0.75];
    this.t = 0;
  }
  S.prototype.init = function () {
    var self = this;
    var gl = this.c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return Promise.reject(new Error('no webgl'));
    if (gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 1) return Promise.reject(new Error('no vertex textures'));
    this.gl = gl;
    this.G = prog(gl, GVS, GFS, ['uVP', 'uMd', 'uD', 'uC', 'uA', 'uTx', 'uPil', 'uDet', 'uSide', 'uWave', 'uT', 'uPlane', 'uBend', 'uAlpha', 'uR', 'uDim', 'uL', 'uEye', 'uBackCol']);
    this.SH = prog(gl, SVS, SFS, ['uVP', 'uMd', 'uS']);
    this.RB = prog(gl, RVS, RFS, ['uVP', 'uCA', 'uCB', 'uSA', 'uSB', 'uL', 'uEye', 'uK0', 'uK1', 'uLen', 'uAlpha', 'uStitch'], ['aP', 'aN', 'aU']);
    this.onLost = function (e) { e.preventDefault(); self.ok = false; if (self.o.onLost) self.o.onLost(); };
    this.c.addEventListener('webglcontextlost', this.onLost);
    this.sq = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sq); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.grids = {}; this.tex = {};
    var px = new Uint8Array([128, 128, 128, 255]);
    this.flat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.flat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.ok = true;
    return Promise.resolve();
  };
  function pot(n) { var p = 1; while (p < n && p < 2048) p *= 2; return p; }
  S.prototype.texture = function (src) {
    var self = this, gl = this.gl;
    if (this.tex[src]) return this.tex[src].p;
    var rec = this.tex[src] = { t: null };
    rec.p = load(src).then(function (im) {
      if (!self.gl || self.gl !== gl) return null;
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      // colour textures are resampled to a power of two and mipmapped, so large photos stay clean when minified;
      // data textures (png: height, detail, alpha) are uploaded as they are
      var mip = !/\.png(\?|$)/.test(src), up = im;
      if (mip) {
        var pw = pot(im.width), ph = pot(im.height);
        if (pw !== im.width || ph !== im.height) { up = document.createElement('canvas'); up.width = pw; up.height = ph; up.getContext('2d').drawImage(im, 0, 0, pw, ph); }
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, up);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      rec.t = t; rec.w = im.width; rec.h = im.height; self.dirty = true; return rec;
    });
    return rec.p;
  };
  S.prototype.grid = function (nx, ny) {
    var k = nx + 'x' + ny, gl = this.gl;
    if (this.grids[k]) return this.grids[k];
    var v = [], idx = [], i, j;
    for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) v.push(i / nx, j / ny);
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    var g = { vb: gl.createBuffer(), ib: gl.createBuffer(), n: idx.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return (this.grids[k] = g);
  };
  /* add(id, spec)
     garment: {type:'garment', front, back, data, aspect, pil, det, wave, shadow}
     plane:   {type:'plane', src, aspect, bend, radius, back:'#242424'}
     ribbon:  {type:'ribbon', colA, colB, stA, stB, stitch} then .path(id, pts, opts) */
  S.prototype.add = function (id, sp) {
    var o = { id: id, sp: sp, pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1, alpha: 1, dim: 0, k0: 0, k1: 1, visible: true, ready: false };
    var self = this, srcs = sp.type === 'garment' ? [sp.front, sp.back, sp.data] : sp.type === 'plane' ? [sp.src] : [];
    o.p = Promise.all(srcs.map(function (s) { return self.texture(s); })).then(function () { o.ready = true; self.dirty = true; });
    if (sp.type === 'ribbon') { o.ready = true; o.vb = null; }
    this.objs[id] = o; this.order.push(id);
    return o;
  };
  S.prototype.ready = function () { var self = this; return Promise.all(this.order.map(function (k) { return self.objs[k].p; })); };
  S.prototype.set = function (id, k) { var o = this.objs[id]; if (!o) return; for (var n in k) if (o[n] !== k[n]) { o[n] = k[n]; this.dirty = true; } };
  S.prototype.setCam = function (k) { for (var n in k) if (this.cam[n] !== k[n]) { this.cam[n] = k[n]; this.dirty = true; } };
  // ribbon path: pts are 3D control points; samples = resolution
  S.prototype.path = function (id, pts, opt) {
    var o = this.objs[id], gl = this.gl; if (!o || !gl) return;
    opt = opt || {};
    var sm = spline(pts, opt.samples || 220, !!opt.closed), st = strip(sm, opt);
    var buf = new Float32Array(st.count * 8);
    for (var i = 0; i < st.count; i++) {
      buf.set(st.pos.subarray(i * 3, i * 3 + 3), i * 8); buf.set(st.nor.subarray(i * 3, i * 3 + 3), i * 8 + 3); buf.set(st.uv.subarray(i * 2, i * 2 + 2), i * 8 + 6);
    }
    if (!o.vb) o.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW);
    o.count = st.count; o.len = st.len; o.samples = sm; this.dirty = true;
    return sm;
  };
  S.prototype.size = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, this.o.maxDpr || 2), w = Math.max(1, Math.round(this.c.clientWidth * dpr)), h = Math.max(1, Math.round(this.c.clientHeight * dpr));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; this.dirty = true; }
  };
  S.prototype.matrices = function () {
    var c = this.cam, W = this.c.clientWidth || 1, H = this.c.clientHeight || 1, asp = W / H;
    var cp = Math.cos(c.pitch), eye = [c.at[0] + c.dist * Math.sin(c.yaw) * cp, c.at[1] + c.dist * Math.sin(c.pitch), c.at[2] + c.dist * Math.cos(c.yaw) * cp];
    var P = persp(c.fov, asp, 0.05, 60);
    // lens shift: move the subject off-centre without rotating the camera (keeps text columns clear)
    P[8] = -(c.shiftX || 0); P[9] = -(c.shiftY || 0);
    var V = look(eye, c.at);
    return { VP: mul(P, V), eye: eye, W: W, H: H };
  };
  // world point -> CSS px in the canvas box; z<0 means behind camera
  S.prototype.project = function (p) {
    var m = this._m || this.matrices(), M = m.VP;
    var x = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], y = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
    w = Math.max(w, 1e-4);
    return [(x / w * 0.5 + 0.5) * m.W, (0.5 - y / w * 0.5) * m.H, w];
  };
  S.prototype.draw = function (force) {
    if (!this.ok) return;
    this.size();
    if (!this.dirty && !force) return;
    this.dirty = false;
    var gl = this.gl, m = this._m = this.matrices(), self = this;
    gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // shadows
    gl.disable(gl.DEPTH_TEST); gl.useProgram(this.SH.p); gl.uniformMatrix4fv(this.SH.u.uVP, false, m.VP);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    this.order.forEach(function (k) {
      var o = self.objs[k], sp = o.sp; if (!o.visible || !o.ready || !sp.shadow || o.alpha <= 0) return;
      var sw = (sp.aspect || 1) * o.scale * 0.62, sd = o.scale * 0.22, y = o.floor != null ? o.floor : o.pos[1] - o.scale * 0.52;
      gl.uniformMatrix4fv(self.SH.u.uMd, false, new Float32Array([sw, 0, 0, 0, 0, 1, 0, 0, 0, 0, sd, 0, o.pos[0], y, o.pos[2], 1]));
      gl.uniform1f(self.SH.u.uS, sp.shadow * o.alpha); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    // garments + planes
    var G = this.G, U = G.u; gl.useProgram(G.p);
    gl.uniformMatrix4fv(U.uVP, false, m.VP); gl.uniform3f(U.uL, this.light[0], this.light[1], this.light[2]); gl.uniform3f(U.uEye, m.eye[0], m.eye[1], m.eye[2]);
    gl.uniform1f(U.uT, this.t);
    var hi = this.o.lite ? 0 : 1;
    this.order.forEach(function (k) {
      var o = self.objs[k], sp = o.sp; if (!o.visible || !o.ready || o.alpha <= 0 || sp.type === 'ribbon') return;
      var asp = sp.aspect || 1;
      gl.uniformMatrix4fv(U.uMd, false, model(o)); gl.uniform2f(U.uA, asp, 1); gl.uniform1f(U.uAlpha, o.alpha); gl.uniform1f(U.uDim, o.dim || 0);
      gl.uniform1f(U.uWave, sp.wave ? (o.wave != null ? o.wave : 1) : 0);
      if (sp.type === 'plane') {
        var tc = self.tex[sp.src]; if (!tc || !tc.t) return;
        var g = self.grid(24, 24);
        gl.uniform1f(U.uPlane, 1); gl.uniform1f(U.uBend, o.bend != null ? o.bend : (sp.bend || 0)); gl.uniform1f(U.uR, sp.radius || 0.012);
        var bc = hex(sp.back || '#242424'); gl.uniform3f(U.uBackCol, bc[0], bc[1], bc[2]);
        gl.uniform1f(U.uPil, 0); gl.uniform1f(U.uDet, 0); gl.uniform1f(U.uSide, 1);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, self.flat); gl.uniform1i(U.uD, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tc.t); gl.uniform1i(U.uC, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib);
        gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
        return;
      }
      var tf = self.tex[sp.front], tb = self.tex[sp.back], td = self.tex[sp.data];
      if (!tf.t || !tb.t || !td.t) return;
      var nx = hi ? 150 : 90, gg = self.grid(nx, Math.round(nx / asp));
      gl.uniform1f(U.uPlane, 0); gl.uniform1f(U.uPil, sp.pil != null ? sp.pil : 0.16); gl.uniform1f(U.uDet, sp.det != null ? sp.det : 0.012);
      gl.uniform2f(U.uTx, 1.5 / td.w, 1.5 / td.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, td.t); gl.uniform1i(U.uD, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gg.vb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gg.ib);
      [[1, tf], [-1, tb]].forEach(function (side) {
        gl.uniform1f(U.uSide, side[0]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, side[1].t); gl.uniform1i(U.uC, 1);
        gl.drawElements(gl.TRIANGLES, gg.n, gl.UNSIGNED_SHORT, 0);
      });
    });
    // ribbons
    var R = this.RB, RU = R.u; gl.useProgram(R.p);
    gl.uniformMatrix4fv(RU.uVP, false, m.VP); gl.uniform3f(RU.uL, this.light[0], this.light[1], this.light[2]); gl.uniform3f(RU.uEye, m.eye[0], m.eye[1], m.eye[2]);
    this.order.forEach(function (k) {
      var o = self.objs[k], sp = o.sp; if (sp.type !== 'ribbon' || !o.visible || !o.vb || o.alpha <= 0 || o.k1 <= o.k0) return;
      var A = hex(sp.colA || '#111111'), B = hex(sp.colB || '#E9E9E9'), sa = hex(sp.stA || '#E9E9E9'), sb = hex(sp.stB || '#111111');
      gl.uniform3f(RU.uCA, A[0], A[1], A[2]); gl.uniform3f(RU.uCB, B[0], B[1], B[2]); gl.uniform3f(RU.uSA, sa[0], sa[1], sa[2]); gl.uniform3f(RU.uSB, sb[0], sb[1], sb[2]);
      gl.uniform1f(RU.uK0, o.k0); gl.uniform1f(RU.uK1, o.k1); gl.uniform1f(RU.uLen, o.len); gl.uniform1f(RU.uAlpha, o.alpha); gl.uniform1f(RU.uStitch, sp.stitch || 14);
      gl.bindBuffer(gl.ARRAY_BUFFER, o.vb);
      gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, o.count);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    });
  };
  // point at fraction f along a ribbon's sampled path (for HTML markers)
  S.prototype.along = function (id, f) {
    var o = this.objs[id]; if (!o || !o.samples) return [0, 0, 0];
    var s = o.samples, n = s.length, u = Math.max(0, Math.min(1, f)) * (n - 1), i = Math.floor(u), t = u - i, a = s[i], b = s[Math.min(n - 1, i + 1)];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  S.prototype.destroy = function () {
    var gl = this.gl, self = this; if (!gl) return;
    this.c.removeEventListener('webglcontextlost', this.onLost);
    Object.keys(this.tex).forEach(function (k) { if (self.tex[k].t) gl.deleteTexture(self.tex[k].t); });
    Object.keys(this.grids).forEach(function (k) { gl.deleteBuffer(self.grids[k].vb); gl.deleteBuffer(self.grids[k].ib); });
    this.order.forEach(function (k) { if (self.objs[k].vb) gl.deleteBuffer(self.objs[k].vb); });
    [this.G, this.SH, this.RB].forEach(function (p) { if (p) gl.deleteProgram(p.p); });
    if (this.sq) gl.deleteBuffer(this.sq); if (this.flat) gl.deleteTexture(this.flat);
    var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    this.gl = null; this.ok = false; this.tex = {}; this.grids = {};
  };
  S.spline = spline; S.load = load;
  return S;
})();

var RYB_META = {"romper":{"aspect":0.68262,"name":"La Mer Knitted Romper in Stripe"},"belinda":{"aspect":0.83058,"name":"Belinda Bow Dress in Red"},"kitty":{"aspect":0.85915,"name":"Kitty Long Sleeve Cardigan"},"stripe":{"aspect":0.98017,"name":"Printed Stripe Short Sleeve T-Shirt"},"harris":{"aspect":1.00524,"name":"Harris Tee in Santa Red"},"barrel":{"aspect":0.69658,"name":"Barrel Jean in Denim"},"p-rock":{"aspect":0.75},"p-ryb2":{"aspect":1.5},"p-ryb5":{"aspect":1.25},"p-ryb7":{"aspect":1.0},"p-ryb3":{"aspect":0.99907},"p-ryb6":{"aspect":1.49792},"p-ryb1":{"aspect":1.24855},"p-ryb4":{"aspect":1.24892},"p-knit":{"aspect":0.8}};
/* Rock Your Baby case study — "Fashion in Motion. Commerce in Focus."
   Depends on Stage (src/stage.js, used only by the hero film) and RYB_META (garment aspect ratios).
   Desktop (>=1024 wide, >=620 tall, motion allowed): selected sections pin and are driven by scroll.
   Tablet/mobile: no pinning; scenes are driven by the element's own travel through the viewport, or play while visible.
   Reduced motion: no pinning, no autoplay; every scene shows a composed still state.
   Without JS the CSS default state of every scene is its composed still state. */
(function () {
  'use strict';
  var root = document.getElementById('rock-your-baby-case-study');
  if (!root || root.dataset.rybInit) return;
  root.dataset.rybInit = '1';
  var C = root.classList, MOTION = C.contains('ryb--motion'), GL = C.contains('ryb--gl') && typeof Stage === 'function';
  var VW = innerWidth, VH = innerHeight, PIN = C.contains('ryb--pin'), MOB = VW < 768, NOW = 0;

  // ---------------------------------------------------------------- helpers
  function cl(v, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(t, a, b) { return cl((t - a) / (b - a)); }
  function eio(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function eo(t) { return 1 - Math.pow(1 - t, 3); }
  function lv(a, b, t) { return a.map(function (x, i) { return lerp(x, b[i], t); }); }
  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function rect(el) { return el.getBoundingClientRect(); }
  function pinP(sec) { var p = $('.ryb-pin', sec) || sec, r = rect(p); return cl(-r.top / Math.max(1, r.height - VH)); }
  function cross(el, a, b) { var r = rect(el); return cl((VH * a - r.top) / (VH * (a - b))); }
  function near(el, m) { var r = rect(el); m = m == null ? .5 : m; return r.bottom > -VH * m && r.top < VH * (1 + m); }
  function onScreen(el) { var r = rect(el); return r.bottom > 0 && r.top < VH; }
  function px(el, k, v) { if (el) el.style.setProperty(k, v); }
  function tf(el, v) { if (el && el.__tf !== v) { el.__tf = v; el.style.transform = v; } }
  function op(el, v) { v = (+v).toFixed(3); if (el && el.__op !== v) { el.__op = v; el.style.opacity = v; } }
  function tog(el, c, on) { if (el && el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); }
  function Clock() { this.t = 0; this.last = 0; }
  Clock.prototype.tick = function (vis) { var n = NOW / 1000; if (vis && this.last) this.t += Math.min(.1, n - this.last); this.last = n; return this.t; };
  // a smoothed value, so scrubbed scenes glide instead of stepping with the wheel
  function Damp(k) { this.v = null; this.k = k || .14; }
  Damp.prototype.to = function (x) { if (this.v === null || !MOTION) this.v = x; else { this.v += (x - this.v) * this.k; if (Math.abs(x - this.v) < 1e-4) this.v = x; } return this.v; };
  // stepped progress: holds on each step, then moves to the next (n steps over 0..1)
  function steps(p, n, hold) { var x = p * (n - 1), k = Math.floor(x), f = x - k; if (k >= n - 1) return n - 1; return k + eio(seg(f, hold || .45, 1)); }

  var G = function (k, o) {
    var m = RYB_META[k] || { aspect: .8 }, s = { type: 'garment', front: 'assets/gl/' + k + '-front.webp', back: 'assets/gl/' + k + '-back.webp', data: 'assets/gl/' + k + '-data.png', aspect: m.aspect, shadow: .42, wave: 1, pil: .15, det: .012 };
    for (var n in o || {}) s[n] = o[n];
    return s;
  };

  // ---------------------------------------------------------------- stage lifecycle (WebGL only exists near the viewport)
  var STAGES = [];
  function stage(name, build) {
    var fig = $('[data-ryb-stage="' + name + '"]'); if (!fig) return null;
    var S = { fig: fig, box: $('.ryb-stage__box', fig), canvas: $('canvas', fig), st: null, state: 'idle', build: build, live: false, gen: 0 };
    if (!GL) { fig.classList.add('is-fb'); S.state = 'failed'; }
    STAGES.push(S);
    return S;
  }
  function manage() {
    STAGES.forEach(function (S) {
      if (S.state === 'failed') return;
      var close = near(S.box, .9), far = !near(S.box, 2);
      if (S.state === 'idle' && close) {
        S.state = 'loading';
        var gen = ++S.gen, st = new Stage(S.canvas, { lite: MOB, maxDpr: MOB ? 1.5 : 2, onLost: function () { S.live = false; S.state = 'idle'; } });
        st.init().then(function () { S.build(st); return st.ready(); }).then(function () {
          if (gen !== S.gen) { st.destroy(); return; }
          S.st = st; S.live = true; S.state = 'live'; S.fig.classList.add('is-live');
        }).catch(function () { st.destroy(); if (gen === S.gen) { S.state = 'failed'; S.fig.classList.add('is-fb'); } });
      } else if ((S.state === 'live' || S.state === 'loading') && far) {
        S.gen++; if (S.st) S.st.destroy(); S.st = null; S.live = false; S.state = 'idle'; S.fig.classList.remove('is-live');
        var c = S.canvas.cloneNode(false); S.canvas.parentNode.replaceChild(c, S.canvas); S.canvas = c;
      }
    });
  }

  // ---------------------------------------------------------------- entrances: each element animates on its own as it enters
  var INS = $$('[data-ryb-in]');
  if (!MOTION || !('IntersectionObserver' in window)) INS.forEach(function (el) { el.classList.add('is-in'); });
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -10% 0px', threshold: .12 });
    INS.forEach(function (el) { io.observe(el); });
  }
  $$('.ryb-w').forEach(function (w) { var h = w.parentNode, i = Array.prototype.indexOf.call(h.querySelectorAll('.ryb-w'), w); px(w, '--i', i); });

  // ================================================================ 01 HERO — fashion film (3D moment 01)
  var hero = $('[data-ryb-scene="hero"]'), hClock = new Clock(), hDone = false;
  var sHero = stage('hero', function (st) { st.add('dress', G('belinda', { shadow: .5, wave: 1, det: .003, pil: .1 })); });
  function heroUpdate() {
    var live = sHero && sHero.live, failed = !sHero || sHero.state === 'failed';
    var T = MOTION ? hClock.tick(near(hero, 0) && (live || failed)) : 99;
    if (T > (failed ? .3 : 3.1)) { tog(hero, 'is-in', 1); hDone = true; }
    tog(hero, 'is-film', live && T < 3.1);
    var p = !MOTION ? 0 : PIN ? pinP(hero) : cross($('.ryb-hero__stage', hero), .2, -.6);
    px(hero, '--hp', p.toFixed(4));
    if (!live) return;
    var st = sHero.st, wide = VW >= 1024;
    st.t = NOW / 1000;
    var pan = eo(seg(T, 0, 2.1)), back = eio(seg(T, 1.5, 3.7)), turn = eio(seg(T, 1.1, 4.2)), slide = eio(seg(T, 2.3, 4.2));
    var sp = eio(p);
    st.set('dress', { pos: [0, 0, 0], scale: 1.32, yaw: lerp(.62, -.24, turn) + Math.sin(sp * Math.PI * .5) * .5, pitch: 0, alpha: 1, wave: lerp(.4, 1, back) });
    var macroAt = lv([-.2, .34, .32], [.16, .02, .32], pan);
    st.setCam({
      at: lv(macroAt, [0, -.02 - sp * .08, 0], back),
      dist: lerp(.64, wide ? 3.35 : 3.0, back) + sp * .35,
      yaw: lerp(.18, -.06, back) - sp * .12, pitch: lerp(.02, .07, back) + sp * .08, fov: lerp(.5, .6, back),
      shiftX: wide ? lerp(0, .44, slide) : 0, shiftY: 0
    });
  }

  // ================================================================ 02 BRAND — editorial image mask + camera move
  var brand = $('[data-ryb-scene="brand"]'), bFig = $('[data-ryb-brand]', brand), bMask = $('.ryb-brand__mask', brand), bImg = $('.ryb-brand__img', brand), bD = new Damp(.16);
  function brandUpdate() {
    var p = bD.to(MOTION ? cross(bFig, 1, .05) : 1), m = eio(seg(p, 0, .75));
    px(bMask, '--mt', lerp(34, 0, m).toFixed(2) + '%'); px(bMask, '--mx', lerp(38, 0, m).toFixed(2) + '%');
    tf(bImg, 'translate3d(0,' + lerp(-6, 4, p).toFixed(2) + '%,0) scale(' + lerp(1.38, 1.04, eo(p)).toFixed(4) + ')');
  }

  // ================================================================ 04 STRATEGY — dimensional interface composition
  var stg = $('[data-ryb-scene="strategy"]'), stWorld = $('[data-ryb-st-world]', stg), stPn = $$('[data-ryb-pn]', stg), stWs = $$('[data-ryb-ws]', stg), stOne = $('.ryb-st__one', stg), stD = new Damp(.12);
  var SLOT = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  function stUpdate() {
    var p = stD.to(!MOTION ? 1 : PIN ? pinP(stg) : cross($('.ryb-st__box', stg), .95, .1));
    var W = stWorld.clientWidth, H = stWorld.clientHeight, pw = W * .49, ph = H * .49;
    // 0..0.64: the four workstreams enter one by one (focus), 0.64..0.86: they dock into one board, then it turns frontal
    var a = p / .64, dock = eio(seg(p, .62, .86)), front = eio(seg(p, .72, .97));
    var cur = Math.min(3, Math.floor(a * 4)); if (p >= .64) cur = 4;
    stPn.forEach(function (el, k) {
      var e = eio(seg(a * 4 - k, 0, .55)), f = eio(seg(a * 4 - k - 1, 0, .6));   // e: arrive in focus, f: step aside for the next one
      var gap = lerp(W * .03, W * .012, dock);
      var sx = SLOT[k][0] * (pw / 2 + gap / 2), sy = SLOT[k][1] * (ph / 2 + gap / 2);
      var spread = [sx * 1.08 + SLOT[k][0] * W * .02, sy * 1.06, -60 - (3 - k) * 30];
      var focus = [0, 0, 170];
      var pos = lv(lv([0, H * .25, -700], focus, e), spread, f), ry = lerp(lerp(-32, -8, e), SLOT[k][0] * -10, f), rx = lerp(18, 0, e);
      pos = lv(pos, [sx, sy, 0], dock); ry = lerp(ry, 0, dock); rx = lerp(rx, 0, dock);
      tf(el, 'translate(-50%,-50%) translate3d(' + pos[0].toFixed(1) + 'px,' + pos[1].toFixed(1) + 'px,' + pos[2].toFixed(1) + 'px) rotateY(' + ry.toFixed(2) + 'deg) rotateX(' + rx.toFixed(2) + 'deg)');
      op(el, MOTION ? cl(e * 1.6) : 1);
      tog(el, 'is-cur', k === cur);
    });
    tf(stWorld, 'rotateX(' + lerp(10, 0, front).toFixed(2) + 'deg) rotateY(' + lerp(-16, 0, front).toFixed(2) + 'deg) scale(' + lerp(.86, .94, dock).toFixed(3) + ')');
    op(stOne, MOTION ? seg(p, .86, .97) : 1);
    stWs.forEach(function (el, k) { tog(el, 'is-on', !MOTION || !PIN || cur === 4 || k === cur); tog(el, 'is-open', PIN && MOTION && k === Math.min(3, cur)); });
  }

  // ================================================================ 05 STOREFRONT — 3D website transformation (3D moment 02)
  var sf = $('[data-ryb-scene="store"]'), sfWorld = $('[data-ryb-sf-world]', sf), sfSteps = $$('[data-ryb-step]', sf), sfDots = $$('.ryb-sf__dots li', sf), sfClock = new Clock(), sfD = new Damp(.1);
  var L = {}; $$('[data-ryb-l]', sf).forEach(function (el) { L[el.getAttribute('data-ryb-l')] = el; });
  //            rx,  ry,  tx(% of world), ty, z,   scale
  var SF_CAM = [[12, -18, 3, 0, 0, .94], [6, 14, -2, 0, 0, .98], [8, -10, -12, -2, 90, 1.06], [16, -24, 2, 2, -40, .9], [8, 20, 4, 0, -20, .92]];
  function sfUpdate() {
    var s;
    if (!MOTION) s = 3;
    else if (PIN) s = steps(pinP(sf), 5, .5);
    else { var t = sfClock.tick(onScreen($('.ryb-sf__box', sf))), per = 3.2, k = Math.floor(t / per) % 5; s = k + (k < 4 ? eio(seg(t % per, 2.4, per)) : 0); if (k === 4 && t % per > 2.4) s = 4 - eio(seg(t % per, 2.4, per)) * 4; }
    s = sfD.to(s);
    var k0 = Math.min(4, Math.floor(s)), k1 = Math.min(4, k0 + 1), f = s - k0, A = SF_CAM[k0], B = SF_CAM[k1], c = lv(A, B, f);
    var W = sfWorld.clientWidth;
    tf(sfWorld, 'translate3d(' + (c[2] * W / 100).toFixed(1) + 'px,' + (c[3] * W / 100).toFixed(1) + 'px,' + c[4].toFixed(1) + 'px) rotateX(' + c[0].toFixed(2) + 'deg) rotateY(' + c[1].toFixed(2) + 'deg) scale(' + c[5].toFixed(3) + ')');
    var cur = Math.round(s);
    sfSteps.forEach(function (el, i) { tog(el, 'is-on', i === cur); });
    sfDots.forEach(function (el, i) { tog(el, 'is-on', i === cur); });
    // layers
    var pdp = seg(s, .25, .95), fit = seg(s, 1.3, 1.9) - seg(s, 2.55, 3.1), recs = seg(s, 2.3, 2.95), co = seg(s, 3.3, 3.95);
    tf(L.col, 'translate3d(0,' + (-eio(pdp) * 104).toFixed(2) + '%,0)');
    tf(L.pdp, 'translate3d(0,' + ((1 - eio(pdp)) * 104).toFixed(2) + '%,0)');
    op(L.size, cl(fit * 1.5));
    tf(L.fit, 'translate3d(' + ((1 - eio(cl(fit))) * 40).toFixed(2) + '%,0,' + (eio(cl(fit)) * 70).toFixed(1) + 'px)'); op(L.fit, cl(fit * 1.4));
    var r = eio(recs) * (1 - eio(co) * .6);
    tf(L.pair, 'translate3d(' + lerp(-10, 0, r).toFixed(2) + '%,' + lerp(12, 0, r).toFixed(2) + '%,' + (r * 120).toFixed(1) + 'px) rotateY(' + lerp(-6, 0, r).toFixed(2) + 'deg)'); op(L.pair, r);
    tf(L.like, 'translate3d(0,' + lerp(20, 0, r).toFixed(2) + '%,' + (r * 70).toFixed(1) + 'px)'); op(L.like, r);
    var b = eio(co);
    tf(L.browser, 'translate3d(' + (-b * 14).toFixed(2) + '%,0,' + (-b * 160).toFixed(1) + 'px) rotateY(' + (b * 10).toFixed(2) + 'deg)');
    op(L.browser, 1 - b * .45);
    tf(L.phone, 'translate3d(' + lerp(40, 0, b).toFixed(2) + '%,' + lerp(10, 0, b).toFixed(2) + '%,' + (b * 140).toFixed(1) + 'px) rotateY(' + lerp(-24, -8, b).toFixed(2) + 'deg)'); op(L.phone, b);
    tf(L.co, 'translate3d(' + lerp(30, 0, b).toFixed(2) + '%,0,' + (b * 60).toFixed(1) + 'px)'); op(L.co, cl(seg(s, 3.55, 4)));
  }

  // ================================================================ 06 ACQUISITION — campaign image planes in perspective
  var aq = $('[data-ryb-scene="acq"]'), aqHero = $('[data-ryb-aq-hero]', aq), aqPl = $$('[data-ryb-pl]', aq), aqCh = $$('[data-ryb-ch]', aq), aqD = new Damp(.12);
  function aqUpdate() {
    var p = aqD.to(!MOTION ? 1 : PIN ? pinP(aq) : cross($('.ryb-aq__box', aq), .95, .05));
    var h = eio(seg(p, .02, .22)), n = aqPl.length, a = seg(p, .14, .96) * n;
    tf(aqHero, 'translate3d(' + lerp(0, -8, h).toFixed(2) + '%,0,' + lerp(0, -260, h).toFixed(1) + 'px) rotateY(' + lerp(0, 16, h).toFixed(2) + 'deg) scale(' + lerp(1, .9, h).toFixed(3) + ')');
    op(aqHero, lerp(1, .38, h));
    var cur = 0;
    aqPl.forEach(function (el, k) {
      var e = eio(seg(a - k, 0, .7)), back = Math.max(0, a - k - 1);
      var depth = eio(cl(back)) + Math.max(0, back - 1) * .9;
      if (e > 0) cur = k;
      px(el, '--clip', ((1 - e) * 100).toFixed(2) + '%');
      tf(el, 'translate3d(' + (lerp(26, 0, e) - depth * 9).toFixed(2) + '%,' + (lerp(6, 0, e) - depth * 4).toFixed(2) + '%,' + (lerp(120, 60, e) - depth * 150).toFixed(1) + 'px) rotateY(' + lerp(-26, -6, e).toFixed(2) + 'deg)');
      op(el, e <= 0 ? 0 : cl(1 - depth * .7, 0, 1));
    });
    if (!MOTION) cur = n - 1;
    var zone = aqPl[cur] ? aqPl[cur].getAttribute('data-ryb-zone') : 'meta';
    aqCh.forEach(function (el) { tog(el, 'is-on', !MOTION || !PIN || el.getAttribute('data-ryb-ch') === zone || (zone === 'store' && el.getAttribute('data-ryb-ch') !== 'store' && false)); });
    tog(aq, 'is-arrived', !MOTION || zone === 'store');
  }

  // ================================================================ 07 RETENTION — one device, one customer, over time
  var rt = $('[data-ryb-scene="ret"]'), rtM = $$('[data-ryb-m]', rt), rtSc = $$('[data-ryb-sc]', rt), rtW = $$('[data-ryb-when]', rt), rtPh = $('.ryb-rt__phone', rt), rtClock = new Clock(), rtD = new Damp(.12);
  function rtUpdate() {
    var n = rtSc.length, s;
    if (!MOTION) s = 0;
    else if (PIN) s = steps(pinP(rt), n, .5);
    else { var t = rtClock.tick(onScreen($('.ryb-rt__box', rt))), per = 3, k = Math.floor(t / per) % n; s = k + (k < n - 1 ? eio(seg(t % per, 2.3, per)) : 0); }
    s = rtD.to(s);
    var cur = Math.round(s);
    rtSc.forEach(function (el, k) {
      var d = s - k;   // <0 upcoming, 0 current, >0 gone
      var x = d < 0 ? Math.min(1, -d) * 100 : -Math.min(1, d) * 28, z = d > 0 ? -Math.min(1, d) * 80 : 0;
      tf(el, 'translate3d(' + x.toFixed(2) + '%,0,' + z.toFixed(1) + 'px)');
      op(el, d > 0 ? 1 - Math.min(1, d) * .7 : 1);
      tog(el, 'is-cur', k === cur);
      px(el, '--z', d < 0 ? 3 : d > .99 ? 1 : 2);
    });
    rtW.forEach(function (el, k) {
      var d = s - k, e = cl(1 - Math.abs(d));
      tf(el, 'translate3d(0,' + (-50 - d * 70).toFixed(1) + '%,' + (-Math.abs(d) * 220).toFixed(1) + 'px) rotateX(' + (d * 42).toFixed(2) + 'deg)');
      op(el, MOTION ? e : (k === 0 ? 1 : 0));
    });
    tf(rtPh, 'rotateY(' + (MOTION ? lerp(-14, 10, s / (n - 1)) : -8).toFixed(2) + 'deg) rotateX(' + (MOTION ? 4 + Math.sin(s * 1.3) * 2 : 4).toFixed(2) + 'deg)');
    rtM.forEach(function (el, k) { tog(el, 'is-on', k === cur); });
  }

  // ================================================================ 08 TECHNOLOGY — layered system assembly (3D moment 03)
  var tk = $('[data-ryb-scene="tech"]'), tkWorld = $('[data-ryb-tk-world]', tk), tkIt = $$('[data-ryb-tk]', tk), tkD = new Damp(.12);
  var TC = {}; $$('[data-ryb-tc]', tk).forEach(function (el) { TC[el.getAttribute('data-ryb-tc')] = el; });
  var TW = {}; $$('[data-ryb-tw]', tk).forEach(function (el) { TW[el.getAttribute('data-ryb-tw')] = el; });
  // each component: [from (x,y,z in % of world width / px), to, enter window]
  var TK = {
    store: [[0, 0, -300], [0, 0, 0], [-.12, .08]],
    eng: [[0, 0, -420], [0, 0, -70], [.34, .5]],
    data: [[0, 0, -560], [0, 0, -140], [.46, .62]],
    meta: [[-62, -22, 40], [-36, -18, 70], [.16, .3]],
    google: [[-62, 18, 40], [-36, 14, 70], [.22, .36]],
    life: [[62, 0, 40], [36, -4, 70], [.56, .72]]
  };
  var TK_ORDER = ['store', 'meta', 'google', 'eng', 'life', 'data'];
  function tkUpdate() {
    var p = tkD.to(!MOTION ? 1 : PIN ? pinP(tk) : cross($('.ryb-tk__box', tk), .95, .05));
    var W = tkWorld.clientWidth, iso = eio(seg(p, .06, .5));
    tf(tkWorld, 'rotateX(' + lerp(8, 54, iso).toFixed(2) + 'deg) rotateZ(' + lerp(0, -32, iso).toFixed(2) + 'deg) scale(' + lerp(1, .9, iso).toFixed(3) + ')');
    var active = 0;
    TK_ORDER.forEach(function (k, i) {
      var d = TK[k], e = MOTION ? eio(seg(p, d[2][0], d[2][1])) : 1, q = lv(d[0], d[1], e);
      if (e > .5) active = i;
      tf(TC[k], 'translate(-50%,-50%) translate3d(' + (q[0] * W / 100).toFixed(1) + 'px,' + (q[1] * W / 100).toFixed(1) + 'px,' + q[2].toFixed(1) + 'px)');
      op(TC[k], cl(e * 1.5));
    });
    // dimensional words stand up out of the plane once the system is assembled
    [['acq', .62], ['conv', .7], ['ret', .78]].forEach(function (w) {
      var e = MOTION ? eio(seg(p, w[1], w[1] + .14)) : 1;
      tf(TW[w[0]], 'translate(-50%,-100%) rotateZ(32deg) translateZ(' + lerp(0, 110, e).toFixed(1) + 'px) rotateX(' + lerp(0, -90, e).toFixed(2) + 'deg)');
      op(TW[w[0]], e);
    });
    if (p > .86) active = 6;
    tkIt.forEach(function (el) { var i = TK_ORDER.indexOf(el.getAttribute('data-ryb-tk')); tog(el, 'is-on', !MOTION || !PIN || active === 6 || i === active); tog(el, 'is-open', PIN && MOTION && i === Math.min(5, active)); });
  }

  // ================================================================ 09 IMPACT — testimonial read-through
  var im = $('[data-ryb-scene="impact"]'), qWords = $$('.ryb-qw', im), qFig = $('[data-ryb-q]', im), qD = new Damp(.2), qLast = -1;
  function imUpdate() {
    var p = qD.to(MOTION ? cross($('.ryb-q__text', im), .82, .2) : 1), n = Math.round(p * qWords.length);
    if (n === qLast) return; qLast = n;
    qWords.forEach(function (w, i) { tog(w, 'is-on', i < n); });
    tog(qFig, 'is-in', !MOTION || p > 0);
  }

  // ================================================================ 10 NEXT — cinematic image transition
  var nx = $('[data-ryb-scene="next"]'), nxMedia = $('[data-ryb-nx]', nx), nxImg = $('.ryb-nx__img', nx), nxC = $$('.ryb-nx__c > span', nx), nxD = new Damp(.14);
  function nxUpdate() {
    var p = nxD.to(!MOTION ? 1 : PIN ? pinP(nx) : cross(nx, .95, .15)), m = eio(seg(p, .04, .7));
    px(nxMedia, '--t', lerp(18, 0, m).toFixed(2) + '%'); px(nxMedia, '--r', lerp(VW < 768 ? 8 : 6, 0, m).toFixed(2) + '%');
    px(nxMedia, '--b', lerp(18, 0, m).toFixed(2) + '%'); px(nxMedia, '--l', lerp(VW < 768 ? 8 : 46, 0, m).toFixed(2) + '%');
    tf(nxImg, 'scale(' + lerp(1.16, 1, eio(p)).toFixed(4) + ')');
    nxC.forEach(function (c, i) { var e = MOTION ? eo(seg(p, .3 + i * .025, .55 + i * .025)) : 1; tf(c, 'translate3d(0,' + ((1 - e) * 110).toFixed(1) + '%,0)'); });
    tog(nx, 'is-in', !MOTION || p > .62);
  }

  // ================================================================ loop
  var SCENES = [[hero, heroUpdate], [brand, brandUpdate], [stg, stUpdate], [sf, sfUpdate], [aq, aqUpdate], [rt, rtUpdate], [tk, tkUpdate], [im, imUpdate], [nx, nxUpdate]];
  var frame = 0;
  function tick(now) {
    NOW = now || performance.now();
    if (frame++ % 10 === 0) manage();
    SCENES.forEach(function (s) { if (s[0] && (near(s[0], .3) || frame < 3)) { try { s[1](); } catch (e) { if (window.console) console.error(e); } } });
    STAGES.forEach(function (S) { if (S.live && S.st && near(S.box, .1)) { if (MOTION) S.st.dirty = true; S.st.draw(); } });
    requestAnimationFrame(tick);
  }
  function resize() {
    VW = innerWidth; VH = innerHeight; MOB = VW < 768;
    var pin = MOTION && VW >= 1024 && VH >= 620;
    if (pin !== PIN) { PIN = pin; tog(root, 'ryb--pin', pin); }
  }
  addEventListener('resize', resize, { passive: true });
  addEventListener('pagehide', function () { STAGES.forEach(function (S) { S.gen++; if (S.st) S.st.destroy(); S.st = null; S.live = false; S.state = 'idle'; }); });
  addEventListener('pageshow', function (e) { if (e.persisted) manage(); });
  root.dataset.rybReady = '1';
  requestAnimationFrame(tick);
})();
