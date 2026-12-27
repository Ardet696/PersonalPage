/* A small WebGL2 renderer for technical line drawings. No dependencies.

   - Faces are filled with the paper colour, so they hide the lines behind them.
   - Lines are instanced quads, so weight is in real pixels at any zoom.
   - Every line belongs to a part. Parts can move, light up or fill in.
   - Orthographic camera: parallel edges stay parallel, as in a real drawing. */
(function () {
  "use strict";
  var MAX = 32;

  var CAMERA =
    "uniform vec4 uCam;uniform vec4 uView;" + // sin/cos yaw, sin/cos pitch | scale.xy, centre.xy
    "vec4 project(vec3 p){" +
    "vec2 r=vec2(p.x*uCam.y-p.z*uCam.x,p.x*uCam.x+p.z*uCam.y);" +
    "float y=p.y*uCam.w-r.y*uCam.z;float d=p.y*uCam.z+r.y*uCam.w;" +
    "return vec4((r.x-uView.z)*uView.x,(y-uView.w)*uView.y,-d*0.02,1.);}";

  var FACE_VS = "#version 300 es\nprecision highp float;" + CAMERA +
    "uniform vec3 uOff[" + MAX + "];uniform float uFill[" + MAX + "];" +
    "in vec3 aPos;in float aPart;out float vFill;" +
    "void main(){int i=int(aPart);vFill=uFill[i];gl_Position=project(aPos+uOff[i]);}";
  var FACE_FS = "#version 300 es\nprecision highp float;" +
    "uniform vec3 uPaper;uniform vec3 uInk;in float vFill;out vec4 o;" +
    "void main(){o=vec4(mix(uPaper,uInk,vFill),1.);}";

  var LINE_VS = "#version 300 es\nprecision highp float;" + CAMERA +
    "uniform vec3 uOff[" + MAX + "];uniform float uFill[" + MAX + "];uniform float uLevel[" + MAX + "];" +
    "uniform vec2 uRes;uniform float uDpr;uniform float uDraw;uniform float uTime;" +
    "in vec2 aCorner;in vec3 aA;in vec3 aB;in vec4 aInfo;in vec4 aRun;in vec2 aExtra;" +
    // aInfo: partA, partB, draw order, weight | aRun: start, end, total, phase | aExtra: silhouette radius, dashed
    "out float vLevel;out float vS;out float vDash;flat out vec2 vRun;" +
    "void main(){int ia=int(aInfo.x),ib=int(aInfo.y);" +
    "vec3 side=vec3(uCam.y,0.,-uCam.x)*aExtra.x;" +
    "vec4 a=project(aA+uOff[ia]+side),b=project(aB+uOff[ib]+side);" +
    "float k=clamp((uDraw*1.35-aInfo.z)/.35,0.,1.);b=mix(a,b,k);" +
    "vec2 pa=a.xy*uRes*.5,pb=b.xy*uRes*.5;vec2 d=pb-pa;float len=length(d);" +
    "vec2 t=len>.001?d/len:vec2(1.,0.);vec2 n=vec2(-t.y,t.x);" +
    "float w=max(aInfo.w*uDpr,1.)*.5*(k>0.?1.:0.);" +
    "vec2 q=mix(pa,pb,aCorner.x)+n*aCorner.y*w+t*(aCorner.x*2.-1.)*w*.7;" +
    "float z=mix(a.z,b.z,aCorner.x)-.0016;" +
    "gl_Position=vec4(q/(uRes*.5),z,1.);" +
    "vLevel=uLevel[ia]*(1.-uFill[ia]);vS=mix(aRun.x,aRun.y,aCorner.x);" +
    "vRun=vec2(aRun.z,aRun.w);vDash=aExtra.y>0.?aCorner.x*len/uDpr:-1.;}";
  var LINE_FS = "#version 300 es\nprecision highp float;" +
    "uniform vec3 uPaper;uniform vec3 uInk;uniform float uTime;uniform float uPulse;" +
    "in float vLevel;in float vS;in float vDash;flat in vec2 vRun;out vec4 o;" +
    "void main(){float l=vLevel;" +
    "if(vRun.x>0.){float h=mod(uTime*3.4+vRun.y,vRun.x+4.);float b=h-vS;" +
    "l=max(l,uPulse*step(0.,b)*(1.-smoothstep(.4,2.2,b)));}" +
    "if(vDash>=0.&&mod(vDash,8.)>4.&&l<.95)discard;" +
    "o=vec4(mix(uPaper,uInk,l),1.);}";

  var DOT_VS = "#version 300 es\nprecision highp float;" + CAMERA +
    "uniform vec3 uOff[" + MAX + "];uniform float uDots[" + MAX + "];uniform float uDpr;" +
    "in vec3 aPos;in float aPart;out float vL;" +
    "void main(){int i=int(aPart);vL=uDots[i];gl_Position=project(aPos+uOff[i]);" +
    "gl_Position.z-=.003;gl_PointSize=vL>.01?4.*uDpr:0.;if(vL<=.01)gl_Position=vec4(3.);}";
  var DOT_FS = "#version 300 es\nprecision highp float;" +
    "uniform vec3 uPaper;uniform vec3 uInk;in float vL;out vec4 o;" +
    "void main(){o=vec4(mix(uPaper,uInk,vL),1.);}";

  /* ---------- Geometry ---------- */
  function Model() {
    this.faces = [];
    this.lines = [];
    this.dots = [];
    this.names = {};
    this.count = 0;
    this.anchors = {};
    this.seen = {};
  }
  Model.prototype.part = function (name) {
    if (!(name in this.names)) this.names[name] = this.count++;
    return this.names[name];
  };
  Model.prototype.dot = function (p, part) {
    var key = part + ":" + p.map(function (v) { return v.toFixed(2); }).join();
    if (this.seen[key]) return;
    this.seen[key] = true;
    this.dots.push(p[0], p[1], p[2], part);
  };
  /* o: weight, partB, run [start, end, total, phase], silhouette, dashed, quiet (no vertex marks) */
  Model.prototype.line = function (part, a, b, o) {
    o = o || {};
    var run = o.run || [0, 0, 0, 0];
    var order = o.order === undefined ? ((this.lines.length * 7919) % 997) / 997 : o.order;
    this.lines.push([a[0], a[1], a[2], b[0], b[1], b[2],
      part, o.partB === undefined ? part : o.partB, order, o.weight || 1,
      run[0], run[1], run[2], run[3], o.silhouette || 0, o.dashed ? 1 : 0]);
    if (!o.quiet) { this.dot(a, part); if (o.partB === undefined) this.dot(b, part); }
  };
  Model.prototype.tri = function (part, a, b, c) {
    this.faces.push(a[0], a[1], a[2], part, b[0], b[1], b[2], part, c[0], c[1], c[2], part);
  };
  Model.prototype.quad = function (part, a, b, c, d) { this.tri(part, a, b, c); this.tri(part, a, c, d); };

  /* Extrude a convex outline [[x, z], ...] from y0 to y1. */
  Model.prototype.prism = function (part, pts, y0, y1, o) {
    o = o || {};
    var n = pts.length;
    for (var i = 0; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n];
      var a = [p[0], y0, p[1]], b = [q[0], y0, q[1]], c = [q[0], y1, q[1]], d = [p[0], y1, p[1]];
      this.quad(part, a, b, c, d);
      if (i > 1) {
        this.tri(part, [pts[0][0], y1, pts[0][1]], [pts[i - 1][0], y1, pts[i - 1][1]], d);
        this.tri(part, [pts[0][0], y0, pts[0][1]], [pts[i - 1][0], y0, pts[i - 1][1]], a);
      }
      this.line(part, a, b, o);
      this.line(part, d, c, o);
      if (!o.smooth) this.line(part, a, d, o);
    }
  };
  Model.prototype.box = function (part, x, y, z, w, h, d, o) {
    this.prism(part, [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], y, y + h, o);
  };
  Model.prototype.cylinder = function (part, x, y, z, r, h, o) {
    o = Object.assign({ smooth: true, quiet: true }, o);
    var pts = [], n = 32;
    for (var i = 0; i < n; i++) pts.push([x + r * Math.cos(i / n * 2 * Math.PI), z + r * Math.sin(i / n * 2 * Math.PI)]);
    this.prism(part, pts, y, y + h, o);
    [r, -r].forEach(function (s) {
      this.line(part, [x, y, z], [x, y + h, z], { silhouette: s, quiet: true, weight: o.weight });
    }, this);
  };
  /* Polyline on a board with a signal running along it. */
  Model.prototype.trace = function (part, pts, phase, o) {
    o = o || {};
    var total = 0, s = [0];
    for (var i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      s.push(total);
    }
    for (i = 1; i < pts.length; i++) {
      this.line(part, pts[i - 1], pts[i], {
        quiet: true, weight: o.weight || 1, run: phase === null ? null : [s[i - 1], s[i], total, phase]
      });
    }
  };

  function chamfer(w, d, c) {
    var x = w / 2, z = d / 2;
    return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]];
  }

  /* ---------- Renderer ---------- */
  function compile(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader failed");
    var cache = {};
    return { id: p, u: function (n) { return n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)); } };
  }

  function rgb(css) {
    var m = /^#(..)(..)(..)$/.exec(css.trim());
    return m ? [1, 2, 3].map(function (i) { return parseInt(m[i], 16) / 255; }) : [0, 0, 0];
  }

  /* options: model, yaw, pitch, bounds {w, h, x, y} in drawing units, update(state, dt), after(project) */
  function Drawing(canvas, options) {
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
    if (!gl) return null;
    var model = options.model;
    var self = this;
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var faces = compile(gl, FACE_VS, FACE_FS);
    var lines = compile(gl, LINE_VS, LINE_FS);
    var dots = compile(gl, DOT_VS, DOT_FS);

    function buffer(data) {
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    }
    function attribs(prog, stride, list, divisor) {
      list.forEach(function (a) {
        var loc = gl.getAttribLocation(prog.id, a[0]);
        if (loc < 0) return;
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, a[1], gl.FLOAT, false, stride * 4, a[2] * 4);
        gl.vertexAttribDivisor(loc, divisor);
      });
    }
    var faceVao = gl.createVertexArray();
    gl.bindVertexArray(faceVao);
    buffer(model.faces);
    attribs(faces, 4, [["aPos", 3, 0], ["aPart", 1, 3]], 0);

    var lineVao = gl.createVertexArray();
    gl.bindVertexArray(lineVao);
    buffer([0, -1, 1, -1, 0, 1, 1, 1]);
    attribs(lines, 2, [["aCorner", 2, 0]], 0);
    buffer([].concat.apply([], model.lines));
    attribs(lines, 16, [["aA", 3, 0], ["aB", 3, 3], ["aInfo", 4, 6], ["aRun", 4, 10], ["aExtra", 2, 14]], 1);

    var dotVao = gl.createVertexArray();
    gl.bindVertexArray(dotVao);
    buffer(model.dots);
    attribs(dots, 4, [["aPos", 3, 0], ["aPart", 1, 3]], 0);

    var state = this.state = {
      yaw: options.yaw, pitch: options.pitch, time: 0, draw: still ? 1 : 0, pulse: still ? 0 : 1,
      off: new Float32Array(MAX * 3), fill: new Float32Array(MAX),
      level: new Float32Array(MAX).fill(0.6), dots: new Float32Array(MAX), still: still
    };

    var paper, ink;
    function readColours() {
      var cs = getComputedStyle(document.documentElement);
      paper = rgb(cs.getPropertyValue("--paper"));
      ink = rgb(cs.getPropertyValue("--ink"));
    }
    readColours();

    var w = 0, h = 0, dpr = 1;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    function project(p, part) {
      var o = part === undefined ? 0 : part * 3, off = part === undefined ? [0, 0, 0] : state.off;
      var x = p[0] + off[o], y = p[1] + off[o + 1], z = p[2] + off[o + 2];
      var sy = Math.sin(state.yaw), cy = Math.cos(state.yaw), sp = Math.sin(state.pitch), cp = Math.cos(state.pitch);
      var k = scale();
      return [w / 2 + (x * cy - z * sy - options.bounds.x) * k,
              h / 2 - (y * cp - (x * sy + z * cy) * sp - options.bounds.y) * k];
    }
    function scale() { return Math.min(w / options.bounds.w, h / options.bounds.h); }

    function common(prog) {
      gl.useProgram(prog.id);
      gl.uniform4f(prog.u("uCam"), Math.sin(state.yaw), Math.cos(state.yaw), Math.sin(state.pitch), Math.cos(state.pitch));
      var k = scale();
      gl.uniform4f(prog.u("uView"), 2 * k / w, 2 * k / h, options.bounds.x, options.bounds.y);
      gl.uniform3fv(prog.u("uOff[0]"), state.off);
      gl.uniform3fv(prog.u("uPaper"), paper);
      gl.uniform3fv(prog.u("uInk"), ink);
    }

    function render() {
      if (!w || !h) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(paper[0], paper[1], paper[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);

      common(faces);
      gl.uniform1fv(faces.u("uFill[0]"), state.fill);
      gl.bindVertexArray(faceVao);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, model.faces.length / 4);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      common(lines);
      gl.uniform1fv(lines.u("uFill[0]"), state.fill);
      gl.uniform1fv(lines.u("uLevel[0]"), state.level);
      gl.uniform2f(lines.u("uRes"), canvas.width, canvas.height);
      gl.uniform1f(lines.u("uDpr"), dpr);
      gl.uniform1f(lines.u("uDraw"), state.draw);
      gl.uniform1f(lines.u("uTime"), state.time);
      gl.uniform1f(lines.u("uPulse"), state.pulse);
      gl.bindVertexArray(lineVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, model.lines.length);

      common(dots);
      gl.uniform1fv(dots.u("uDots[0]"), state.dots);
      gl.uniform1f(dots.u("uDpr"), dpr);
      gl.bindVertexArray(dotVao);
      gl.drawArrays(gl.POINTS, 0, model.dots.length / 4);

      if (options.after) options.after(project, w, h);
    }

    /* Only runs while the drawing is on screen. */
    var visible = false, frame = 0, last = 0;
    function tick(now) {
      frame = 0;
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      self.step(dt);
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function wake() {
      if (frame || !visible || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    this.step = function (dt) {
      state.time += dt;
      if (options.update) options.update(state, dt);
      render();
      if (state.draw >= 1) canvas.parentNode.classList.add("is-ready");
    };

    new ResizeObserver(function () { resize(); render(); }).observe(canvas);
    new IntersectionObserver(function (e) {
      visible = e[e.length - 1].isIntersecting;
      wake();
    }, { threshold: 0.15 }).observe(canvas);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("printchange", function () { readColours(); render(); });

    /* Drag to turn. Vertical swipes still scroll the page on touch screens. */
    var grab = null;
    canvas.addEventListener("pointerdown", function (e) {
      grab = [e.clientX, e.clientY, state.yaw, state.pitch];
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!grab) return;
      state.yaw = grab[2] - (e.clientX - grab[0]) * 0.008;
      if (e.pointerType === "mouse") {
        state.pitch = Math.max(0.2, Math.min(1.1, grab[3] + (e.clientY - grab[1]) * 0.005));
      }
    });
    ["pointerup", "pointercancel"].forEach(function (n) {
      canvas.addEventListener(n, function () { grab = null; });
    });
    this.project = project;
  }

  window.Schematic = {
    Model: Model,
    chamfer: chamfer,
    supported: function () {
      try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; }
    },
    draw: function (canvas, options) { return new Drawing(canvas, options); },
    ease: function (t) { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); },
    approach: function (from, to, dt, rate) { return from + (to - from) * (1 - Math.exp(-dt * rate)); }
  };
})();
