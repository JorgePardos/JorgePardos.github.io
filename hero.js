/* Portada: enzima inventada (decorativa) dibujada con WebGL2, sin librerías. */
(function () {
  var hero = document.getElementById('top'), cv = document.getElementById('enzyme'), space = document.getElementById('space');
  var labels = [].slice.call(document.querySelectorAll('.dom')), pause = document.getElementById('pause');
  var gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { hero.classList.add('no-gl'); pause.hidden = true; return; }
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- la estructura ---------- */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var COL = [[195, 19, 90], [47, 85, 212], [232, 128, 31], [20, 138, 98], [123, 53, 181]];
  var ANG = [18, 92, 164, 236, 308];
  var atoms = [], centres = [];
  ANG.forEach(function (a, d) {
    var c = [Math.cos(a * Math.PI / 180) * 17, Math.sin(a * Math.PI / 180) * 16, (rnd() - .5) * 7];
    centres.push(c);
    var mine = [], tries = 0;
    var lumps = [[c, 9.5]];
    for (var k = 0; k < 6; k++) lumps.push([[c[0] + (rnd() - .5) * 17, c[1] + (rnd() - .5) * 17, c[2] + (rnd() - .5) * 15], 4 + rnd() * 2.5]);
    while (mine.length < 640 && tries++ < 60000) {
      var L = lumps[(rnd() * lumps.length) | 0], x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1, l = x * x + y * y + z * z;
      if (l > 1 || l < .12) continue;
      var p = [L[0][0] + x * L[1], L[0][1] + y * L[1], L[0][2] + z * L[1]];
      if (Math.hypot(p[0], p[1], p[2]) < 9 || (p[2] > -3 && Math.hypot(p[0], p[1]) < 9.5)) continue;   /* hueco del centro activo */
      var free = true;
      for (var i = atoms.length - 1; i >= 0; i--) { var q = atoms[i].p; if (Math.abs(q[0] - p[0]) < 1.75 && Math.abs(q[1] - p[1]) < 1.75 && Math.abs(q[2] - p[2]) < 1.75 && Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.75) { free = false; break; } }
      if (!free) continue;
      var tint = rnd(), col = COL[d].map(function (v) { return tint < .18 ? v + (255 - v) * .42 : tint < .32 ? v * .74 : v; });
      var at = { p: p, r: 1.45 + rnd() * .55, c: col, d: d }; atoms.push(at); mine.push(at);
    }
  });
  /* sombra ambiental: cuanto más enterrado, más oscuro */
  atoms.forEach(function (a) {
    var n = 0;
    for (var i = 0; i < atoms.length; i++) { var q = atoms[i].p; if (Math.abs(q[0] - a.p[0]) < 5 && Math.abs(q[1] - a.p[1]) < 5 && Math.abs(q[2] - a.p[2]) < 5) n++; }
    a.ao = Math.max(.74, 1.18 - n / 100);
  });
  /* sustrato en el centro: dos mitades que se separan y se vuelven a unir */
  [[-4.6, .4, 0, -1], [-3, 2.3, .6, -1], [-2.8, -1.5, 1, -1], [-1.6, .4, .4, -1], [1.4, -.2, .2, 1], [3.2, 1.2, 1, 1], [3, -2.1, -.4, 1], [4.8, -.4, .6, 1]].forEach(function (s, i) {
    atoms.push({ p: [s[0], s[1], s[2] + 1], r: i === 3 || i === 4 ? 2 : 1.55, c: i % 3 === 1 ? [255, 250, 235] : [255, 190, 30], d: s[3] < 0 ? 5 : 6, ao: 1.15 });
  });

  var N = atoms.length, data = new Float32Array(N * 12);
  atoms.forEach(function (a, i) {
    var u = rnd() * 6.283, v = rnd() * 2 - 1, R = 45 + rnd() * 60, s = Math.sqrt(1 - v * v);
    data.set([a.p[0], a.p[1], a.p[2], a.r, a.c[0] / 255, a.c[1] / 255, a.c[2] / 255, a.ao, Math.cos(u) * s * R, Math.sin(u) * s * R, v * R, a.d], i * 12);
  });

  /* ---------- shaders ---------- */
  var VS = '#version 300 es\n' +
    'layout(location=0) in vec2 q; layout(location=1) in vec4 pr; layout(location=2) in vec4 ca; layout(location=3) in vec4 sd;\n' +
    'uniform mat3 R; uniform vec2 size, centre, mouse; uniform float scale, prog, wave, gap, hi, push, time;\n' +
    'out vec2 uv; out vec3 col; out float vz, vr, ao, dim, glow;\n' +
    'void main(){ float d=sd.w; vec3 p=pr.xyz; float sub=step(4.5,d);\n' +
    '  if(sub>0.) p.x += (d<5.5?-1.:1.)*gap; else p += normalize(p)*exp(-pow((length(p)-wave)/3.5,2.))*2.2;\n' +
    '  float rn=fract(sin(float(gl_InstanceID)*12.9898)*43758.5453);\n' +
    '  float t=clamp(prog*1.7-rn*.7,0.,1.); t=1.-pow(1.-t,3.);\n' +
    '  p += sd.xyz*(1.-t); p += .16*sin(time*1.7+rn*40.)*vec3(1.,.7,.4);\n' +
    '  vec3 v=R*p; float k=scale*130./(130.-v.z); vec2 s=centre+vec2(v.x,-v.y)*k; float rad=pr.w*k;\n' +
    '  vec2 m=s-mouse; float md=length(m); if(md<push && md>.1) s+=m/md*pow(1.-md/push,2.)*push*.75;\n' +
    '  dim = (hi<0.||sub>0.||abs(d-hi)<.5)?0.:1.;\n' +
    '  uv=q; col=ca.rgb; ao=ca.a; vz=v.z; vr=pr.w; glow=sub;\n' +
    '  vec2 c=(s+q*rad*(1.+sub*.9))/size*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); }';
  var FS = '#version 300 es\nprecision highp float;\n' +
    'in vec2 uv; in vec3 col; in float vz, vr, ao, dim, glow; out vec4 o;\n' +
    'void main(){ float g=1.+glow*.9; vec2 u=uv*g; float l=dot(u,u);\n' +
    '  if(l>1.){ if(glow<.5) discard; float a=pow(max(0.,1.-(sqrt(l)-1.)/(g-1.)),2.)*.55; o=vec4(vec3(1.,.72,.1)*a,a); gl_FragDepth=clamp(.5-(vz-2.)/300.,0.,1.); return; }\n' +
    '  vec3 n=vec3(u.x,-u.y,sqrt(1.-l)); vec3 L=normalize(vec3(-.5,.65,.6));\n' +
    '  float df=max(dot(n,L),0.); float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),28.);\n' +
    '  vec3 c=col*(.72+.52*df)*mix(ao,1.,glow) + vec3(.5*sp);\n' +
    '  c*= mix(1.,.72,smoothstep(.7,1.,l)*(1.-glow));\n' +
    '  float fog=clamp((-vz+2.)/48.,0.,.55)*(1.-glow); vec3 bg=vec3(.933,.941,.957); c=mix(c,bg,fog);\n' +
    '  c=mix(c,mix(vec3(dot(c,vec3(.33))),bg,.72),dim);\n' +
    '  o=vec4(c,1.); gl_FragDepth=clamp(.5-(vz+n.z*vr)/300.,0.,1.); }';

  function shader(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  var pr = gl.createProgram(); gl.attachShader(pr, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  var U = {}; ['R', 'size', 'centre', 'mouse', 'scale', 'prog', 'wave', 'gap', 'hi', 'push', 'time'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [1, 2, 3].forEach(function (l, i) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(l, 1); });
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* ---------- tamaño, interacción y bucle ---------- */
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, scale = 1;
  function resize() {
    var h = hero.getBoundingClientRect(), s = space.getBoundingClientRect();
    W = h.width; H = h.height; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height);
    cx = s.left - h.left + s.width / 2; cy = s.top - h.top + s.height / 2;
    scale = Math.min(s.width / 59, s.height / 62);
  }
  var mx = -1e4, my = -1e4, tx = -1e4, ty = -1e4, yaw = 0, pitch = 0, dyaw = 0, dpitch = 0, drag = null, moved = 0;
  var hi = -1, labelHi = -1, paused = reduce, visible = true, clock = reduce ? 1e5 : 0, last = null, M = null, R = new Float32Array(9);

  function project(p) {
    var x = R[0] * p[0] + R[3] * p[1] + R[6] * p[2], y = R[1] * p[0] + R[4] * p[1] + R[7] * p[2], z = R[2] * p[0] + R[5] * p[1] + R[8] * p[2];
    var k = scale * 130 / (130 - z); return [cx + x * k, cy - y * k];
  }
  function domainAt(x, y) {
    var best = -1, bd = scale * 12;
    centres.forEach(function (c, i) { var s = project(c), d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function draw() {
    var sec = clock / 1000;
    var a = Math.sin(sec / 3.4) * .34 + yaw, b = Math.sin(sec / 5.1) * .13 + pitch, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    R.set([ca, sa * sb, -sa * cb, 0, cb, sb, sa, -ca * sb, ca * cb]);
    var cyc = (sec + 2.5) % 6, gap = reduce ? 0 : cyc < 3 ? 0 : cyc < 3.5 ? (cyc - 3) * 4 : cyc < 4.6 ? 2 : Math.max(0, 2 - (cyc - 4.6) * 2.5);
    var wave = !reduce && cyc > 3 && cyc < 4.6 ? (cyc - 3) * 24 : -60;
    mx += (tx - mx) * .25; my += (ty - my) * .25;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(U.R, false, R);
    gl.uniform2f(U.size, W, H); gl.uniform2f(U.centre, cx, cy); gl.uniform2f(U.mouse, mx, my);
    gl.uniform1f(U.scale, scale); gl.uniform1f(U.prog, Math.min(1, clock / 2200)); gl.uniform1f(U.wave, wave);
    gl.uniform1f(U.gap, gap); gl.uniform1f(U.hi, labelHi >= 0 ? labelHi : hi); gl.uniform1f(U.push, scale * 9); gl.uniform1f(U.time, reduce ? 0 : sec);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    labels.forEach(function (el, i) {
      var c = centres[i], s = project([c[0] * 1.12, c[1] * 1.12, c[2] + 9]), w = el.offsetWidth / 2 + 6;
      el.style.left = Math.max(w, Math.min(W - w, s[0])) + 'px'; el.style.top = s[1] + 'px';
      el.classList.toggle('on', (labelHi >= 0 ? labelHi : hi) === i);
    });
  }
  function frame(now) {
    var dt = last === null ? 16 : Math.min(60, now - last); last = now;
    if (visible) {
      if (!paused) clock += dt;
      if (!drag) { yaw *= .985; pitch *= .985; }
      draw();
    }
    requestAnimationFrame(frame);
  }
  function at(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  hero.addEventListener('pointermove', function (e) {
    var p = at(e); tx = p[0]; ty = p[1]; if (mx < -999) { mx = tx; my = ty; }
    if (drag) { var dx = p[0] - drag[0], dy = p[1] - drag[1]; yaw += dx * .006; pitch = Math.max(-.7, Math.min(.7, pitch + dy * .005)); moved += Math.abs(dx) + Math.abs(dy); drag = p; }
    if (e.target === cv) { hi = domainAt(p[0], p[1]); cv.style.cursor = drag ? 'grabbing' : hi >= 0 ? 'pointer' : 'grab'; } else hi = -1;
  });
  cv.addEventListener('pointerdown', function (e) { drag = at(e); moved = 0; });
  window.addEventListener('pointerup', function () { drag = null; });
  window.addEventListener('pointercancel', function () { drag = null; });
  hero.addEventListener('pointerleave', function () { tx = ty = mx = my = -1e4; hi = -1; });
  cv.addEventListener('click', function (e) { var p = at(e), d = domainAt(p[0], p[1]); if (moved < 6 && d >= 0) labels[d].click(); });
  labels.forEach(function (el, i) {
    function on() { labelHi = i; } function off() { labelHi = -1; }
    el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off); el.addEventListener('focus', on); el.addEventListener('blur', off);
  });
  function sync() { pause.setAttribute('aria-pressed', paused); pause.textContent = paused ? 'Play motion' : 'Pause motion'; document.body.classList.toggle('paused', paused); }
  pause.addEventListener('click', function () { paused = !paused; sync(); });
  new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(hero);
  window.addEventListener('resize', resize);
  if (document.fonts) document.fonts.ready.then(resize);
  resize(); sync(); requestAnimationFrame(frame);
})();
