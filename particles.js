// The hero's laptop, drawn as ~28k points in WebGL. Scrolling breaks it apart
// from the right edge, and the points stream off toward the page edges and fade out.
(() => {
  const canvas = document.getElementById('field');
  const anchor = document.getElementById('laptopAnchor');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Without WebGL, or with reduced motion, the page keeps its code card.
  const gl = reduced.matches ? null : canvas.getContext('webgl', { alpha: true, antialias: false });
  if (!gl) {
    canvas.remove();
    return;
  }

  // Seeded so the laptop looks the same on every visit.
  let seed = 20280501;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- Model -------------------------------------------------------------
  // Units: the base is 2 wide (x), 1.36 deep (z, + toward the viewer), top at y = 0.
  const CHASSIS = 0, KEYS = 1, LID = 2, PANEL = 3, SIGNAL = 4, TEXT = 5;
  const pos = [], kind = [];
  const add = (x, y, z, k) => { pos.push(x, y, z); kind.push(k); };

  const HALF_W = 1, HALF_D = 0.68, THICK = 0.05;
  const LEAN = (14 * Math.PI) / 180, LID_H = 1.3;
  const lid = (u, v, k) => add(u, v * Math.cos(LEAN), -HALF_D - v * Math.sin(LEAN), k);

  // A point on the outline of a rectangle.
  const onRect = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0;
    let t = rand() * 2 * (w + d);
    if (t < w) return [x0 + t, z0];
    t -= w;
    if (t < d) return [x1, z0 + t];
    t -= d;
    if (t < w) return [x1 - t, z1];
    return [x0, z1 - (t - w)];
  };

  // Base: top surface, edges, sides.
  for (let i = 0; i < 3200; i++) add(lerp(-HALF_W, HALF_W, rand()), 0, lerp(-HALF_D, HALF_D, rand()), CHASSIS);
  for (let i = 0; i < 2600; i++) {
    const [x, z] = onRect(-HALF_W, HALF_W, -HALF_D, HALF_D);
    add(x, rand() < 0.5 ? 0 : -THICK * rand(), z, CHASSIS);
  }

  // Keyboard: 5 rows of 14 keys, drawn mostly by their edges.
  const KX0 = -0.86, KX1 = 0.86, KZ0 = -0.56, KZ1 = 0.1, ROWS = 5, COLS = 14, GAP = 0.022;
  const kw = (KX1 - KX0) / COLS, kd = (KZ1 - KZ0) / ROWS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      // The bottom row carries a space bar across six columns.
      if (r === ROWS - 1 && c > 4 && c < 10) continue;
      const x0 = KX0 + c * kw + GAP / 2, x1 = x0 + kw - GAP;
      const z0 = KZ0 + r * kd + GAP / 2, z1 = z0 + kd - GAP;
      for (let i = 0; i < 80; i++) {
        if (rand() < 0.6) { const [x, z] = onRect(x0, x1, z0, z1); add(x, 0.012, z, KEYS); }
        else add(lerp(x0, x1, rand()), 0.012, lerp(z0, z1, rand()), KEYS);
      }
    }
  }
  {
    const x0 = KX0 + 4 * kw + GAP / 2, x1 = KX0 + 10 * kw - GAP / 2;
    const z0 = KZ0 + 4 * kd + GAP / 2, z1 = KZ1 - GAP / 2;
    for (let i = 0; i < 420; i++) {
      if (rand() < 0.6) { const [x, z] = onRect(x0, x1, z0, z1); add(x, 0.012, z, KEYS); }
      else add(lerp(x0, x1, rand()), 0.012, lerp(z0, z1, rand()), KEYS);
    }
  }
  // Trackpad outline.
  for (let i = 0; i < 520; i++) { const [x, z] = onRect(-0.3, 0.3, 0.2, 0.6); add(x, 0.004, z, CHASSIS); }

  // Lid: outer edge, bezel line, dim panel.
  for (let i = 0; i < 2600; i++) { const [u, v] = onRect(-HALF_W, HALF_W, 0, LID_H); lid(u, v, LID); }
  const PU = 0.93, PV0 = 0.07, PV1 = LID_H - 0.07;
  for (let i = 0; i < 1400; i++) { const [u, v] = onRect(-PU, PU, PV0, PV1); lid(u, v, LID); }
  for (let i = 0; i < 4200; i++) lid(lerp(-PU, PU, rand()), lerp(PV0, PV1, rand()), PANEL);

  // On screen: the hero's code card, set in points. Strings are green, as on the card.
  {
    const W = 480, H = 300, SIZE = 18, LINE = 27, PAD = 18;
    const c2 = document.createElement('canvas');
    c2.width = W; c2.height = H;
    const ctx = c2.getContext('2d', { willReadFrequently: true });
    ctx.font = `600 ${SIZE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textBaseline = 'top';
    const WHITE = '#ff0000', GREEN = '#00ff00'; // channel tags, read back below
    const lines = [
      [['const tarun = {', WHITE]],
      [['  interests: [', WHITE]],
      [['    ', WHITE], ['"AI/ML Engineering"', GREEN], [',', WHITE]],
      [['    ', WHITE], ['"Software Engineering"', GREEN], [',', WHITE]],
      [['    ', WHITE], ['"Data Engineering"', GREEN]],
      [['  ],', WHITE]],
      [['  status:', WHITE]],
      [['    ', WHITE], ['"building + exploring"', GREEN]],
      [['};', WHITE]],
    ];
    lines.forEach((parts, row) => {
      let x = PAD;
      for (const [text, color] of parts) {
        ctx.fillStyle = color;
        ctx.fillText(text, x, PAD + row * LINE);
        x += ctx.measureText(text).width;
      }
    });
    const px = ctx.getImageData(0, 0, W, H).data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = px[i], g = px[i + 1];
        if (Math.max(r, g) < 140 || rand() > 0.62) continue;
        const u = lerp(-PU, PU, (x + rand()) / W);
        const v = lerp(PV1, PV0, (y + rand()) / H);
        lid(u, v, g > r ? SIGNAL : TEXT);
      }
    }
  }

  // ---- Where each point ends up: one island per part ----------------------
  // Viewport fractions. Islands sit toward the edges so the text column stays calm.
  const islands = {
    [CHASSIS]: [0.06, 0.3, 0.03, 0.1, 0.25],
    [KEYS]: [0.945, 0.66, 0.028, 0.11, -0.2],
    [LID]: [0.55, 0.045, 0.12, 0.022, 0.05],
    [PANEL]: [0.07, 0.83, 0.04, 0.07, -0.3],
    [SIGNAL]: [0.93, 0.2, 0.035, 0.07, 0.35],
    [TEXT]: [0.3, 0.955, 0.1, 0.02, -0.04],
  };
  const count = kind.length;
  const end = new Float32Array(count * 2);
  const rnd = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [cx, cy, sx, sy, rot] = islands[kind[i]];
    let x, y;
    if (rand() < 0.025) { x = rand(); y = rand(); } // strays, as in any real plot
    else {
      const a = gauss() * sx, b = gauss() * sy;
      x = cx + a * Math.cos(rot) - b * Math.sin(rot);
      y = cy + a * Math.sin(rot) + b * Math.cos(rot);
    }
    end[i * 2] = x; end[i * 2 + 1] = y;
    rnd[i * 3] = rand(); rnd[i * 3 + 1] = rand(); rnd[i * 3 + 2] = rand();
  }

  // ---- GL ------------------------------------------------------------------
  const VERT = `
    attribute vec3 aPos;
    attribute vec2 aEnd;
    attribute vec3 aRnd;
    attribute float aKind;
    uniform vec2 uRes, uAnchor, uTilt;
    uniform vec3 uTrail[8]; // recent pointer positions: x, y, strength
    uniform float uScale, uP, uTime, uDpr;
    varying vec4 vColor;

    // A slow, smooth current. Neighbouring points get nearly the same push,
    // so they leave in streams instead of scattering as noise.
    vec2 current(vec2 q, float phase) {
      float t = uTime;
      return vec2(
        sin(q.y * 1.7 + t * 0.33 + phase) + 0.6 * sin(q.x * 2.3 - t * 0.21 + q.y * 0.9),
        cos(q.x * 1.5 - t * 0.29 + phase) + 0.6 * cos(q.y * 2.1 + t * 0.25 - q.x * 0.7));
    }

    void main() {
      vec3 p = aPos;
      p.y -= 0.42;
      float yaw = -0.5 + uTilt.x, pitch = 0.36 + uTilt.y;
      float cy = cos(yaw), sy = sin(yaw), cx = cos(pitch), sx = sin(pitch);
      p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
      p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
      float f = 4.0 / (4.0 - p.z);
      vec2 start = uAnchor + vec2(p.x, -p.y) * uScale * f;

      // The break-up starts at the top right and works down and left.
      float order = (1.0 - (aPos.x + 1.0) * 0.5) * 0.24 + (1.0 - clamp(aPos.y / 1.26, 0.0, 1.0)) * 0.1;
      float delay = order + aRnd.x * 0.22;
      float t = clamp((uP - delay) / 0.44, 0.0, 1.0);
      t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
      float arc = sin(3.14159 * t);

      vec2 rest = aEnd * uRes;
      vec2 px = mix(start, rest, t);
      vec2 flow = current(px * 0.0035, aRnd.y * 1.6);
      px += flow * (60.0 + 110.0 * aRnd.z) * arc;                // carried by the current in flight
      px += vec2(0.55, -1.0) * (50.0 + 70.0 * aRnd.x) * arc;     // lifted up and away first

      // The pointer breaks whatever it passes through: each point is thrown
      // its own way, and the wake behind the cursor heals as it fades.
      float hit = 0.0;
      vec2 away = vec2(0.0);
      for (int i = 0; i < 8; i++) {
        vec2 d = px - uTrail[i].xy;
        float w = uTrail[i].z * exp(-dot(d, d) / 7000.0);
        hit += w;
        away += normalize(d + 0.001) * w;
      }
      hit = min(hit, 1.6);
      float a2 = aRnd.z * 6.283;
      px += (vec2(cos(a2), sin(a2)) * (40.0 + 150.0 * aRnd.x) + flow * 50.0) * hit + away * 45.0;

      gl_Position = vec4((px / uRes * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);

      // The site's own greens: outline and strings bright, keys mid, body muted, code in the text white.
      vec3 bright = vec3(0.29, 0.87, 0.50), mid = vec3(0.13, 0.77, 0.37), muted = vec3(0.60, 0.65, 0.61), white = vec3(0.95, 0.96, 0.95);
      vec3 color = aKind < 0.5 ? muted : aKind < 1.5 ? mid : aKind < 2.5 ? bright : aKind < 3.5 ? mid : aKind < 4.5 ? bright : white;
      float base = aKind < 0.5 ? 0.5 : aKind < 1.5 ? 0.6 : aKind < 2.5 ? 0.85 : aKind < 3.5 ? 0.12 : 0.95;
      // Gone by the time the break-up finishes: nothing is left behind the page.
      float alpha = base * (1.0 - smoothstep(0.3, 0.95, t)) * (1.0 - 0.45 * min(hit, 1.0));
      vColor = vec4(color * alpha, alpha);
      float size = aKind > 3.5 ? 1.15 : 1.25;
      gl_PointSize = uDpr * mix(size * f, 1.2, t) * (1.0 + 0.5 * min(hit, 1.0)) * (0.8 + 0.5 * aRnd.x);
    }`;
  const FRAG = `
    precision mediump float;
    varying vec4 vColor;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vColor * smoothstep(0.5, 0.15, d);
    }`;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.error(err);
    canvas.remove();
    return;
  }
  document.documentElement.classList.add('has-field');
  gl.useProgram(prog);

  const attr = (name, data, size) => {
    const loc = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  attr('aPos', new Float32Array(pos), 3);
  attr('aEnd', end, 2);
  attr('aRnd', rnd, 3);
  attr('aKind', new Float32Array(kind), 1);

  const U = {};
  for (const n of ['uRes', 'uAnchor', 'uTilt', 'uTrail', 'uScale', 'uP', 'uTime', 'uDpr']) U[n] = gl.getUniformLocation(prog, n);

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.clearColor(0, 0, 0, 0);

  // ---- Frame ---------------------------------------------------------------
  let dpr = 1, vw = 0, vh = 0;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener('resize', resize);

  // Scroll and pointer are both eased, so the points lag and catch up like something in water.
  const mouse = { x: 0, y: 0, moved: false, tx: 0, ty: 0, sx: 0, sy: 0 };
  const TRAIL = 8;
  const trail = new Float32Array(TRAIL * 3);
  let head = 0;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true;
      mouse.tx = (e.clientX / vw - 0.5) * 0.22;
      mouse.ty = (e.clientY / vh - 0.5) * 0.12;
    });
  }

  let eased = -1, last = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const r = anchor.getBoundingClientRect();
    const centerY = r.top + r.height / 2;
    // Intact until the laptop's centre rises past 40% of the viewport, apart 0.8 screens later.
    const target = Math.max(0, Math.min(1, (vh * 0.4 - centerY) / (vh * 0.8)));
    const k = 1 - Math.exp(-dt * 3.2);
    eased = eased < 0 ? target : eased + (target - eased) * k;

    mouse.sx += (mouse.tx - mouse.sx) * 0.05;
    mouse.sy += (mouse.ty - mouse.sy) * 0.05;
    // Drop a fresh break point where the pointer is; older ones fade over about a second.
    for (let i = 0; i < TRAIL; i++) trail[i * 3 + 2] *= Math.exp(-dt * 2.6);
    if (mouse.moved) {
      mouse.moved = false;
      head = (head + 1) % TRAIL;
      trail[head * 3] = mouse.x; trail[head * 3 + 1] = mouse.y; trail[head * 3 + 2] = 1;
    }

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uRes, vw, vh);
    gl.uniform2f(U.uAnchor, r.left + r.width / 2, centerY);
    gl.uniform3fv(U.uTrail, trail);
    gl.uniform2f(U.uTilt, mouse.sx, mouse.sy);
    gl.uniform1f(U.uScale, Math.min(r.width / 2.5, r.height / 2.0));
    gl.uniform1f(U.uP, eased);
    gl.uniform1f(U.uTime, now / 1000);
    gl.uniform1f(U.uDpr, dpr);
    gl.drawArrays(gl.POINTS, 0, count);
  };
  requestAnimationFrame(frame);
})();
