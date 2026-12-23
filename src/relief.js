/* Photo relief: a real product photograph displaced into a lit surface.
   data texture: R pillow height, G embroidery height, B stitch reveal time (0..1), A alpha.
   With a `plain` texture the embroidery is stitched in as `reveal` runs 0 -> 1. */
var Relief = (function () {
  var VS = [
    'attribute vec2 aP;',
    'uniform mat4 uM;uniform sampler2D uD;uniform vec2 uA;uniform float uPil,uEmb,uRev,uMode;',
    'varying vec2 vUv;varying vec3 vW;',
    'void main(){',
    ' vUv=vec2(aP.x,1.0-aP.y);',
    ' vec3 p;',
    ' if(uMode>0.5){ p=vec3((aP.x-0.5)*uA.x*1.5,-0.5,(aP.y-0.5)*0.9); }',
    ' else {',
    '  vec4 d=texture2D(uD,vUv);',
    '  float r=clamp((uRev-d.b)/0.03,0.0,1.0);',
    '  float h=d.r*uPil+d.g*uEmb*mix(0.0,1.0,r);',
    '  p=vec3((aP.x-0.5)*uA.x,(aP.y-0.5),h*d.a);',
    ' }',
    ' vW=p;gl_Position=uM*vec4(p,1.0);',
    '}'].join('\n');
  var FS = [
    'precision highp float;',
    'uniform sampler2D uC,uPl,uD;uniform vec2 uA,uTx;uniform float uPil,uEmb,uRev,uMode,uHasPl,uSpec,uAmb,uGlow;uniform vec3 uL;',
    'varying vec2 vUv;varying vec3 vW;',
    'float H0(vec2 uv){vec4 d=texture2D(uD,uv);return d.r*uPil*d.a;}float H1(vec2 uv){vec4 d=texture2D(uD,uv);return (d.r*uPil+d.g*uEmb)*d.a;}',
    'void main(){',
    ' if(uMode>0.5){',
    '  vec2 q=(vUv-0.5)*vec2(1.0,1.0);float e=length(q*vec2(1.25,2.6));',
    '  float a=smoothstep(0.62,0.0,e)*0.62;gl_FragColor=vec4(0.0,0.0,0.0,a);return;}',
    ' vec4 d=texture2D(uD,vUv);if(d.a<0.01)discard;',
    ' vec2 e=uTx;',
    ' float r=clamp((uRev-d.b)/0.03,0.0,1.0);',
    ' vec2 dx=vec2(e.x,0.0),dy=vec2(0.0,e.y);',
    ' float hx=mix(H0(vUv+dx)-H0(vUv-dx),H1(vUv+dx)-H1(vUv-dx),r);',
    ' float hy=mix(H0(vUv-dy)-H0(vUv+dy),H1(vUv-dy)-H1(vUv+dy),r);',
    ' vec3 n=normalize(vec3(-hx/(2.0*e.x*uA.x),-hy/(2.0*e.y),1.0));',
    ' float m=smoothstep(0.02,0.3,d.g);float mb=step(0.002,d.b);',
    ' vec3 named=texture2D(uC,vUv).rgb;',
    ' vec3 col=named;',
    ' if(uHasPl>0.5){vec3 pl=texture2D(uPl,vUv).rgb;col=mix(pl,named,mix(1.0,r,mb));}',
    ' vec3 L=normalize(uL);',
    ' float k=(uAmb+(1.0-uAmb)*max(dot(n,L),0.0))/(uAmb+(1.0-uAmb)*max(L.z,0.2));',
    ' col*=clamp(k,0.35,1.6);',
    ' vec3 Hh=normalize(L+vec3(0.0,0.0,1.0));',
    ' float s=pow(max(dot(n,Hh),0.0),48.0)*(0.06+0.94*m*r)*uSpec;',
    ' col+=vec3(1.0,0.97,0.9)*s;',
    ' float f=exp(-pow((uRev-d.b)/0.006,2.0))*m*step(0.001,uRev)*step(uRev,0.999);',
    ' col+=vec3(1.0,0.96,0.88)*f*uGlow;',
    ' gl_FragColor=vec4(col*d.a,d.a);',
    '}'].join('\n');

  function sh(gl, t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function tex(gl, img, linear) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.decoding = 'async'; i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  // column-major 4x4 helpers
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function persp(f, asp, n, fa) { var t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; }
  function tr(x, y, z) { var o = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); return o; }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }

  // camera shared by the renderer and by the SVG thread that is projected onto the same surface
  function camera(s, aspect, asp) {
    var fov = 0.52, half = Math.tan(fov / 2);
    // distance at which the object (aspect x 1) fills `fit` of the view, then zoom in
    var need = Math.max(0.5 / (half * s.fit), (aspect * 0.5) / (half * asp * s.fit));
    var dist = need / s.zoom;
    var proj = persp(fov, asp, 0.02, 20);
    // ox/oy: screen-space offset of the object (fraction of the view's half-size)
    var view = mul(tr(s.ox * half * asp * dist, s.oy * half * dist, -dist), mul(rx(s.pitch), mul(ry(s.yaw), tr(-s.tx * aspect, -s.ty, 0))));
    return mul(proj, view);
  }
  // object-space points [x, y, r] -> CSS pixels in a W x H view. r is pillow height (0..1), scaled by s.pil.
  function project(s, aspect, W, H, pts, lift) {
    var M = camera(s, aspect, W / H), out = [], l = lift || 0.004;
    for (var i = 0; i < pts.length; i++) {
      var x = pts[i][0], y = pts[i][1], z = (pts[i][2] || 0) * s.pil + l;
      var cx = M[0] * x + M[4] * y + M[8] * z + M[12], cy = M[1] * x + M[5] * y + M[9] * z + M[13], cw = Math.max(0.02, M[3] * x + M[7] * y + M[11] * z + M[15]);
      out.push([(cx / cw * 0.5 + 0.5) * W, (0.5 - cy / cw * 0.5) * H]);
    }
    return out;
  }

  function R(canvas, o) {
    this.c = canvas; this.o = o; this.ok = false; this.dirty = true;
    this.s = { yaw: 0, pitch: 0, zoom: 1, tx: 0, ty: 0, ox: 0, oy: 0, reveal: 1, light: [-0.5, 0.6, 0.8], spec: 0.8, amb: 0.55, glow: 0.7, pil: 0.12, emb: 0.012, shadow: 1, fit: 0.82 };
  }
  R.prototype.init = function () {
    var self = this, o = this.o;
    var gl = this.c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return Promise.reject(new Error('no webgl'));
    if (gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 1) return Promise.reject(new Error('no vertex textures'));
    this.gl = gl;
    var p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return Promise.reject(new Error(gl.getProgramInfoLog(p)));
    this.p = p; var U = this.u = {};
    ['uM', 'uD', 'uC', 'uPl', 'uA', 'uTx', 'uPil', 'uEmb', 'uRev', 'uMode', 'uHasPl', 'uSpec', 'uAmb', 'uGlow', 'uL'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
    this.onLost = function (e) { e.preventDefault(); self.ok = false; if (o.onLost) o.onLost(); };
    this.c.addEventListener('webglcontextlost', this.onLost);
    var srcs = [o.color, o.data].concat(o.plain ? [o.plain] : []);
    return Promise.all(srcs.map(load)).then(function (im) {
      if (!self.gl) return;
      self.aspect = im[1].width / im[1].height;
      self.tC = tex(gl, im[0]); self.tD = tex(gl, im[1]); if (o.plain) self.tP = tex(gl, im[2]);
      self.texel = [1 / im[1].width, 1 / im[1].height];
      var nx = o.grid || 180, ny = Math.round(nx / self.aspect), v = [], idx = [];
      for (var j = 0; j <= ny; j++) for (var i = 0; i <= nx; i++) v.push(i / nx, j / ny);
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      self.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, self.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      self.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, self.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      self.n = idx.length;
      self.sq = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, self.sq); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      self.ok = true; self.dirty = true;
    });
  };
  R.prototype.set = function (k) { for (var n in k) if (this.s[n] !== k[n]) { this.s[n] = k[n]; this.dirty = true; } };
  R.prototype.size = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, this.o.maxDpr || 2), w = Math.max(1, Math.round(this.c.clientWidth * dpr)), h = Math.max(1, Math.round(this.c.clientHeight * dpr));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; this.dirty = true; }
  };
  R.prototype.draw = function () {
    if (!this.ok) return;
    this.size();
    if (!this.dirty) return;
    this.dirty = false;
    var gl = this.gl, s = this.s, U = this.u, W = this.c.width, Hh = this.c.height, asp = W / Hh;
    gl.viewport(0, 0, W, Hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var M = camera(s, this.aspect, asp);
    gl.useProgram(this.p);
    gl.uniformMatrix4fv(U.uM, false, M);
    gl.uniform2f(U.uA, this.aspect, 1); gl.uniform2f(U.uTx, this.texel[0] * 1.5, this.texel[1] * 1.5);
    gl.uniform1f(U.uPil, s.pil); gl.uniform1f(U.uEmb, s.emb); gl.uniform1f(U.uRev, s.reveal);
    gl.uniform1f(U.uHasPl, this.tP ? 1 : 0); gl.uniform1f(U.uSpec, s.spec); gl.uniform1f(U.uAmb, s.amb); gl.uniform1f(U.uGlow, s.glow);
    gl.uniform3f(U.uL, s.light[0], s.light[1], s.light[2]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tD); gl.uniform1i(U.uD, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tC); gl.uniform1i(U.uC, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tP || this.tC); gl.uniform1i(U.uPl, 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enableVertexAttribArray(0);
    if (s.shadow > 0) {
      gl.disable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sq); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(U.uMode, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.uMode, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0);
  };
  R.prototype.destroy = function () {
    var gl = this.gl; if (!gl) return;
    this.c.removeEventListener('webglcontextlost', this.onLost);
    [this.tC, this.tD, this.tP].forEach(function (t) { if (t) gl.deleteTexture(t); });
    [this.vb, this.ib, this.sq].forEach(function (b) { if (b) gl.deleteBuffer(b); });
    if (this.p) gl.deleteProgram(this.p);
    var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    this.gl = null; this.ok = false;
  };
  R.camera = camera; R.project = project;
  R.DEFAULTS = { yaw: 0, pitch: 0, zoom: 1, tx: 0, ty: 0, ox: 0, oy: 0, reveal: 1, light: [-0.5, 0.6, 0.8], spec: 0.8, amb: 0.55, glow: 0.7, pil: 0.12, emb: 0.012, shadow: 1, fit: 0.82 };
  return R;
})();
