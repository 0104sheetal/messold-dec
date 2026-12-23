/* MiniKlub case study: a garment that folds and unfolds in real time.
   Plain WebGL 1, no libraries. The garment is a mesh textured with MiniKlub's own front and back product
   photographs of the same piece. Front faces show the front photograph; faces turned away from the viewer
   (a flap folded over) show the back photograph, mirrored, as a real folded garment would.
   Fold order (folding): side flaps over the front, then the lower half up. Unfolding (t: 0 -> 1) reverses it.
   window.MKFold(canvas, frontSrc, backSrc, aspect) -> { set(t), view(rx, ry), ready, destroy() } or null. */
(function () {
  'use strict';
  var NX = 36, NY = 60;
  var VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;attribute float aO;uniform mat4 uM;uniform mat4 uR;' +
    'varying vec2 vU;varying vec3 vN;varying float vO;void main(){vU=aU;vO=aO;vN=mat3(uR)*aN;gl_Position=uM*uR*vec4(aP,1.0);}';
  var FS = 'precision mediump float;uniform sampler2D uF;uniform sampler2D uB;varying vec2 vU;varying vec3 vN;varying float vO;' +
    'void main(){vec4 f=texture2D(uF,vU);if(f.a<0.5)discard;vec3 n=normalize(vN);vec3 c;' +
    'if(gl_FrontFacing){c=f.rgb;}else{vec4 b=texture2D(uB,vec2(1.0-vU.x,vU.y));c=mix(f.rgb*0.9,b.rgb,step(0.5,b.a));n=-n;}' +
    'vec3 L=normalize(vec3(-0.35,0.55,1.0));float d=max(dot(n,L),0.0);float l=0.7+0.34*d;' +
    'float s=pow(max(dot(reflect(-L,n),vec3(0.0,0.0,1.0)),0.0),18.0)*0.05;' +
    'gl_FragColor=vec4((c*l+s)*vO,1.0);}';

  function smooth(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  /* Bend a flap by angle th with radius r. d: distance from the crease inside the flap.
     Returns [along, up, cos, sin] of the local frame at that point. */
  function bend(d, th, r) {
    if (th <= 0) return [d, 0, 1, 0];
    var a = r * th;
    if (d <= a) { var p = d / r; return [r * Math.sin(p), r * (1 - Math.cos(p)), Math.cos(p), Math.sin(p)]; }
    var e = d - a, c = Math.cos(th), s = Math.sin(th);
    return [r * s + e * c, r * (1 - c) + e * s, c, s];
  }

  function persp(fov, asp, n, f) {
    var t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
    return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
  }
  function mul(a, b) {
    var o = new Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
      o[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
    }
    return o;
  }
  function rot(rx, ry) {
    var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    return [cy, sx * sy, -cx * sy, 0, 0, cx, sx, 0, sy, -sx * cy, cx * cy, 0, 0, 0, 0, 1];
  }

  window.MKFold = function (canvas, frontSrc, backSrc, aspect) {
    var gl = null;
    try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true }); } catch (e) { gl = null; }
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);

    var W = aspect, H = 1, N = (NX + 1) * (NY + 1);
    var pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2), ao = new Float32Array(N);
    var idx = [];
    for (var j = 0; j <= NY; j++) for (var i = 0; i <= NX; i++) { var k = j * (NX + 1) + i; uv[k * 2] = i / NX; uv[k * 2 + 1] = j / NY; }
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
      var a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    function buf(data, loc, size) {
      var bo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      var l = gl.getAttribLocation(pr, loc); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); return bo;
    }
    var bP = buf(pos, 'aP', 3), bN = buf(nor, 'aN', 3), bO = buf(ao, 'aO', 1);
    buf(uv, 'aU', 2);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    var uM = gl.getUniformLocation(pr, 'uM'), uR = gl.getUniformLocation(pr, 'uR');
    gl.uniform1i(gl.getUniformLocation(pr, 'uF'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'uB'), 1);
    gl.enable(gl.DEPTH_TEST);

    var tex = [null, null], loaded = 0, api = { ready: false };
    function load(src, unit, done) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () {
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        tex[unit] = t; loaded++;
        if (loaded === 2) { api.ready = true; draw(); if (done) done(); }
      };
      im.src = src;
    }

    var SA = 0.27, SB = 0.5, R1 = 0.012, R2 = 0.034;
    var state = { t: 1, rx: 0.12, ry: 0, dirty: true };

    function geometry(t) {
      /* t = 0 folded, 1 open. The lower half opens first, then the sides. */
      var th2 = Math.PI * (1 - smooth(0.0, 0.58, t)), th1 = Math.PI * (1 - smooth(0.42, 1.0, t));
      var cxL = (SA - 0.5) * W, cxR = (0.5 - SA) * W, cy = (0.5 - SB) * H;
      var open = smooth(0.8, 1, t);
      for (var j = 0; j <= NY; j++) for (var i = 0; i <= NX; i++) {
        var k = j * (NX + 1) + i, u = i / NX, v = j / NY;
        var x = (u - 0.5) * W, y = (0.5 - v) * H, z = 0, nx = 0, ny = 0, nz = 1, o = 1, q;
        /* a soft drape on the open garment */
        z = open * 0.012 * Math.sin(u * 5.2 + v * 2.4) * Math.sin(v * 3.1);
        if (x < cxL || x > cxR) {
          var left = x < cxL, dd = left ? cxL - x : x - cxR;
          q = bend(dd, th1, R1);
          var alongX = q[0] - q[3] * z, zz = q[1] + q[2] * z;
          x = left ? cxL - alongX : cxR + alongX; z = zz;
          nx = (left ? 1 : -1) * q[3] * 1; nz = q[2];
          if (dd < R1 * th1) o = 0.86 + 0.14 * Math.cos(dd / R1);
        }
        if (y < cy) {
          var d2 = cy - y;
          q = bend(d2, th2, R2);
          /* point at local offset z along the bent normal; normals rotate with the frame */
          var ny0 = ny, nz0 = nz;
          y = cy - (q[0] - q[3] * z); z = q[1] + q[2] * z;
          var aAl = -ny0, aUp = nz0;
          var rAl = aAl * q[2] - aUp * q[3], rUp = aAl * q[3] + aUp * q[2];
          ny = -rAl; nz = rUp;
          if (d2 < R2 * th2) o *= 0.84 + 0.16 * Math.cos(d2 / R2);
        }
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l; ao[k] = o;
      }
    }

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
      var cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; state.dirty = true; }
      return w / Math.max(1, h);
    }

    var raf = 0;
    function draw() {
      raf = 0;
      if (!api.ready) return;
      var asp = size();
      geometry(state.t);
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.bindBuffer(gl.ARRAY_BUFFER, bN); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
      gl.bindBuffer(gl.ARRAY_BUFFER, bO); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ao);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      /* fit the open garment with a margin, whatever the canvas shape */
      var fov = 0.5, dist = 0.62 / Math.tan(fov / 2) * Math.max(1, (W * 1.08) / asp);
      var M = mul(persp(fov, asp, 0.1, 20), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -dist, 1]);
      gl.uniformMatrix4fv(uM, false, new Float32Array(M));
      gl.uniformMatrix4fv(uR, false, new Float32Array(rot(state.rx, state.ry)));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
    function ask() { if (!raf) raf = requestAnimationFrame(draw); }

    api.set = function (t) { t = Math.min(1, Math.max(0, t)); if (Math.abs(t - state.t) > 1e-4) { state.t = t; ask(); } };
    api.view = function (rx, ry) { state.rx = rx; state.ry = ry; ask(); };
    api.resize = ask;
    api.destroy = function () { if (raf) cancelAnimationFrame(raf); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    api.load = function (done) { load(frontSrc, 0, done); load(backSrc, 1, done); };
    return api;
  };
})();
