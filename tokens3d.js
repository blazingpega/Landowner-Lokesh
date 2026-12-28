// The six tokens as small 3D models, drawn with plain WebGL (no library).
// Model space: x is forward, y is up, z is towards the viewer. Lengths are about 2.5 units.
// SB.tokens3d.ready() is false where 3D is not available; the game then keeps its flat icons.
{
  const VIEW = 5.6;      // how many units the square canvas shows
  const GROUND = 0.68;   // how far down the canvas the ground point sits

  /* ---------- Shapes ---------- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

  // Collects triangles as position, normal, colour
  class Mesh {
    constructor(pivot = null) { this.d = []; this.pivot = pivot; }
    tri(a, b, c, na, nb, nc, col) { this.d.push(...a, ...na, ...col, ...b, ...nb, ...col, ...c, ...nc, ...col); }
    quad(a, b, c, d, na, nb, nc, nd, col) { this.tri(a, b, c, na, nb, nc, col); this.tri(a, c, d, na, nc, nd, col); }

    // Outward normals at both ends of every edge of an outline; gentle corners are smoothed
    static normals(p, closed) {
      const n = p.length, m = closed ? n : n - 1;
      const e = [...Array(m)].map((_, i) => { const a = p[i], b = p[(i + 1) % n]; return unit([b[1] - a[1], a[0] - b[0]]); });
      const mix = (a, b) => b && a[0] * b[0] + a[1] * b[1] > 0.7 ? unit([a[0] + b[0], a[1] + b[1]]) : a;
      return e.map((x, i) => [mix(x, closed ? e[(i + m - 1) % m] : e[i - 1]), mix(x, closed ? e[(i + 1) % m] : e[i + 1])]);
    }
    static round(p, r) {
      if (!r) return p;
      return p.flatMap((v, i) => {
        const cut = q => { const l = Math.hypot(q[0] - v[0], q[1] - v[1]), k = Math.min(r, l * 0.45) / l; return [v[0] + (q[0] - v[0]) * k, v[1] + (q[1] - v[1]) * k]; };
        const a = cut(p[(i + p.length - 1) % p.length]), b = cut(p[(i + 1) % p.length]);
        return [0, 0.25, 0.5, 0.75, 1].map(t => [0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * v[k] + t * t * b[k]));
      });
    }

    // A convex side outline (x, y) given thickness w along z, with softened edges
    prism(p, w, color, { r = 0.06, b = 0.05, z = 0 } = {}) {
      const area = p.reduce((s, a, i) => { const q = p[(i + 1) % p.length]; return s + a[0] * q[1] - q[0] * a[1]; }, 0);
      p = Mesh.round(area < 0 ? [...p].reverse() : p, r);
      const col = rgb(color), nor = Mesh.normals(p, true), n = p.length, h = w / 2;
      const inner = p.map((v, i) => { const k = unit([nor[i][0][0] + nor[(i + n - 1) % n][1][0], nor[i][0][1] + nor[(i + n - 1) % n][1][1]]); return [v[0] - k[0] * b, v[1] - k[1] * b]; });
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, A = p[i], B = p[j], na = [...nor[i][0], 0], nb = [...nor[i][1], 0];
        this.quad([...A, z - h + b], [...B, z - h + b], [...B, z + h - b], [...A, z + h - b], na, nb, nb, na, col);
        for (const s of [1, -1]) {
          const f = [0, 0, s], zo = z + s * (h - b), zi = z + s * h;
          this.quad([...A, zo], [...B, zo], [...inner[j], zi], [...inner[i], zi], na, nb, f, f, col);
          if (i && i < n - 1) this.tri([...inner[0], zi], [...inner[i], zi], [...inner[i + 1], zi], f, f, f, col);
        }
      }
      return this;
    }
    box(x0, x1, y0, y1, w, color, o) { return this.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], w, color, o); }

    // An outline (radius, height) spun round an axis. `colors` is one colour, or one per edge.
    lathe(p, colors, { at = [0, 0, 0], axis = 'y', seg = 30 } = {}) {
      const nor = Mesh.normals(p, false);
      const put = (r, h, a) => { const c = r * Math.cos(a), s = r * Math.sin(a); return axis === 'y' ? [c, h, s] : axis === 'z' ? [c, s, h] : [h, c, s]; };
      const add = v => v.map((x, i) => x + at[i]);
      for (let e = 0; e < p.length - 1; e++) {
        const col = rgb(Array.isArray(colors) ? colors[e] : colors), [A, B] = [p[e], p[e + 1]], [na, nb] = nor[e];
        for (let k = 0; k < seg; k++) {
          const a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2;
          this.quad(add(put(...A, a)), add(put(...B, a)), add(put(...B, b)), add(put(...A, b)), put(...na, a), put(...nb, a), put(...nb, b), put(...na, b), col);
        }
      }
      return this;
    }
    ball(x, y, z, r, color) { return this.lathe([...Array(11)].map((_, i) => { const a = (i / 10 - 0.5) * Math.PI; return [Math.max(0, Math.cos(a)) * r, Math.sin(a) * r]; }), color, { at: [x, y, z], seg: 18 }); }
    rod(x, y, z, r, len, color, axis) { return this.lathe([[0, -len / 2], [r, -len / 2], [r, len / 2], [0, len / 2]], color, { at: [x, y, z], axis, seg: 14 }); }
  }

  const wheel = (x, y, z, r, w) => {
    const m = new Mesh([x, y, z]);
    m.lathe([[0, -w / 2], [r * 0.55, -w / 2], [r * 0.6, -w / 2], [r * 0.92, -w / 2], [r, -w / 4], [r, w / 4], [r * 0.92, w / 2], [r * 0.6, w / 2], [r * 0.55, w / 2], [0, w / 2]],
      ['#c9d2d4', '#c9d2d4', '#222b2e', '#222b2e', '#222b2e', '#222b2e', '#222b2e', '#c9d2d4', '#c9d2d4'], { axis: 'z', seg: 22 });
    m.box(-r * 0.5, r * 0.5, -r * 0.1, r * 0.1, w + 0.04, '#6b787d', { r: 0, b: 0.01 }); // a spoke, so the turning shows
    return m;
  };

  /* ---------- Models ---------- */
  const MODELS = {
    auto() {
      const m = new Mesh(), Y = '#ffcf2e', G = '#1f9150';
      m.prism([[-1.08, 0.28], [1, 0.28], [1.15, 0.5], [0.92, 0.88], [-1.08, 0.88]], 1.18, G, { r: 0.12, b: 0.08 });
      m.box(-1.02, 0.86, 0.6, 0.72, 1.2, Y, { r: 0.02, b: 0.01 });
      m.box(-1.08, -0.9, 0.8, 1.6, 1.14, Y);
      m.box(-0.9, -0.35, 0.8, 1.02, 1, '#4a3328').box(-0.92, -0.74, 0.95, 1.4, 1, '#4a3328');
      m.box(0.06, 0.34, 0.85, 1.22, 0.42, '#c8a566', { r: 0.1, b: 0.1 }).ball(0.2, 1.36, 0, 0.15, '#9a623c');
      for (const z of [-0.53, 0.53]) m.prism([[0.86, 0.84], [0.95, 0.84], [0.62, 1.6], [0.53, 1.6]], 0.08, '#1b2326', { r: 0, b: 0.01, z });
      m.prism([[0.88, 0.86], [0.92, 0.86], [0.59, 1.58], [0.55, 1.58]], 0.98, '#c6ecf2', { r: 0, b: 0.01 });
      m.prism([[-1.14, 1.54], [0.7, 1.54], [0.74, 1.64], [0.42, 1.84], [-0.92, 1.87], [-1.14, 1.72]], 1.26, Y, { r: 0.1, b: 0.12 });
      m.box(-0.6, 0.1, 1.86, 1.9, 0.62, '#ffe27a', { r: 0, b: 0.02 });
      m.box(0.62, 1.12, 0.2, 0.42, 0.36, '#17683a', { r: 0.1 }).ball(1.12, 0.6, 0, 0.12, '#fff6c4');
      for (const z of [-0.36, 0.36]) m.ball(1.0, 0.68, z, 0.07, '#f08a2c');
      return [m, wheel(0.86, 0.24, 0, 0.25, 0.16), wheel(-0.62, 0.24, 0.5, 0.25, 0.16), wheel(-0.62, 0.24, -0.5, 0.25, 0.16)];
    },
    bus() {
      const m = new Mesh(), B = '#2b6cd4';
      m.box(-1.3, 1.3, 0.24, 1.6, 1.06, B, { r: 0.16, b: 0.1 });
      m.box(-1.31, 1.31, 0.5, 0.68, 1.08, '#ffffff', { r: 0.02, b: 0.01 });
      for (let i = 0; i < 5; i++) m.box(-1.16 + i * 0.44, -0.8 + i * 0.44, 0.92, 1.34, 1.08, '#cdeef6', { r: 0.05, b: 0.01 });
      m.box(1.2, 1.32, 0.82, 1.32, 0.88, '#cdeef6', { r: 0.03, b: 0.03 }).box(1.2, 1.33, 1.38, 1.52, 0.7, '#ffcf2e', { r: 0.02, b: 0.02 });
      m.box(-1.32, -1.2, 0.95, 1.32, 0.8, '#cdeef6', { r: 0.03, b: 0.03 });
      m.box(-1.1, 1.1, 1.58, 1.66, 0.8, '#7fb0f7', { r: 0.03, b: 0.04 }).box(-0.5, 0.2, 1.64, 1.78, 0.5, '#e8eef0', { r: 0.04, b: 0.05 });
      for (const z of [-0.36, 0.36]) m.ball(1.29, 0.42, z, 0.09, '#fff6c4').ball(-1.29, 0.42, z, 0.07, '#d63a2f');
      return [m, ...[[0.82, 0.46], [0.82, -0.46], [-0.78, 0.46], [-0.78, -0.46]].map(([x, z]) => wheel(x, 0.24, z, 0.26, 0.18))];
    },
    coffee() {
      const m = new Mesh(), S = '#d3dce0', L = '#eef3f5', K = '#a9b6bc';
      m.lathe([[0, 0.02], [0.72, 0.02], [0.8, 0.1], [0.92, 0.46], [1.06, 0.5], [1.06, 0.55], [0.9, 0.53], [0.76, 0.14], [0, 0.12]], [K, K, S, L, L, L, K, K]);
      m.lathe([[0, 0.12], [0.46, 0.12], [0.5, 0.18], [0.6, 1.5], [0.72, 1.58], [0.72, 1.63], [0.6, 1.6], [0.56, 1.5]], [K, K, S, L, L, L, K]);
      m.lathe([[0.57, 1.5], [0.4, 1.51], [0.34, 1.53], [0, 1.55]], ['#7a4322', '#d9b083', '#f0d6b0']);
      m.ball(0.16, 1.55, 0.12, 0.07, '#fbeedb').ball(-0.12, 1.55, 0.2, 0.05, '#fbeedb').ball(-0.05, 1.55, -0.15, 0.06, '#fbeedb');
      return [m];
    },
    dosa() {
      const m = new Mesh();
      m.lathe([[0, 0.02], [1, 0.02], [1.22, 0.14], [1.22, 0.18], [1, 0.1], [0, 0.1]], ['#2f7d42', '#2f7d42', '#6cbf78', '#6cbf78', '#4ea35c']);
      m.lathe([[0.2, -1.22], [0.36, -1.24], [0.4, -0.7], [0.42, 0], [0.4, 0.7], [0.36, 1.24], [0.2, 1.22]], ['#8f4d16', '#eeb04a', '#e39a35', '#eeb04a', '#e39a35', '#8f4d16'], { at: [0, 0.46, -0.22], axis: 'x' });
      m.lathe([[0, -1.18], [0.24, -1.2]], '#5f310d', { at: [0, 0.46, -0.22], axis: 'x' }).lathe([[0.24, 1.2], [0, 1.18]], '#5f310d', { at: [0, 0.46, -0.22], axis: 'x' });
      m.prism([[-1.05, 0.79], [1.05, 0.79], [1, 0.87], [-1, 0.87]], 0.34, '#f7c969', { r: 0.03, b: 0.05, z: -0.1 });
      for (const [x, y, z] of [[-0.7, 0.87, -0.1], [-0.1, 0.88, -0.16], [0.5, 0.87, -0.06]]) m.ball(x, y - 0.03, z, 0.07, '#c26f1c');
      for (const [x, c] of [[-0.42, '#fdfdf6'], [0.42, '#e0602c']]) {
        m.lathe([[0, 0.1], [0.24, 0.1], [0.33, 0.34], [0.36, 0.36], [0.3, 0.35], [0.28, 0.28]], ['#a9b6bc', '#dfe6e9', '#f4f8f9', '#f4f8f9', '#a9b6bc'], { at: [x, 0, 0.62] });
        m.lathe([[0.3, 0.29], [0, 0.31]], c, { at: [x, 0, 0.62] });
      }
      return [m];
    },
    scooter() {
      const m = new Mesh(), R = '#e0483c', D = '#24302f';
      m.prism([[-1.12, 0.5], [-0.98, 0.92], [-0.28, 0.94], [-0.08, 0.5], [-0.2, 0.3], [-0.95, 0.3]], 0.62, R, { r: 0.16, b: 0.14 });
      m.box(-0.25, 0.62, 0.26, 0.38, 0.52, '#b9352b', { r: 0.04 });
      m.prism([[0.44, 0.3], [0.62, 0.3], [0.78, 1.26], [0.64, 1.28]], 0.62, R, { r: 0.06, b: 0.06 });
      m.prism([[-1.05, 0.92], [-0.22, 0.92], [-0.2, 1.02], [-0.9, 1.1], [-1.08, 1.04]], 0.5, D, { r: 0.05, b: 0.08 });
      m.rod(0.7, 1.36, 0, 0.05, 1.06, '#c9d2d4', 'z').rod(0.7, 1.36, 0.46, 0.075, 0.24, D, 'z').rod(0.7, 1.36, -0.46, 0.075, 0.24, D, 'z');
      m.box(0.56, 0.84, 1.24, 1.46, 0.34, R, { r: 0.08, b: 0.08 }).ball(0.84, 1.35, 0, 0.12, '#fff6c4');
      for (const z of [-0.38, 0.38]) m.rod(0.66, 1.5, z, 0.02, 0.28, '#c9d2d4', 'y').ball(0.64, 1.66, z, 0.09, '#dfe6e9');
      m.prism([[0.52, 0.42], [1.14, 0.42], [1.02, 0.62], [0.66, 0.62]], 0.26, R, { r: 0.08, b: 0.06 }).ball(-1.1, 0.7, 0, 0.08, '#ffb13d');
      m.box(0.02, 0.4, 0.38, 0.72, 0.36, '#f5efe2', { r: 0.05, b: 0.04 }); // a parcel on the footboard
      return [m, wheel(0.84, 0.28, 0, 0.29, 0.16), wheel(-0.68, 0.28, 0, 0.29, 0.18)];
    },
    laptop() {
      const m = new Mesh();
      // The outline runs across the width, so the screen can lean back in z
      m.box(-1.05, 1.05, 0.06, 0.18, 1.4, '#cfd8dc', { r: 0.03, b: 0.04, z: 0.2 });
      for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) m.box(-0.88 + k * 0.198, -0.72 + k * 0.198, 0.17, 0.21, 0.13, '#3d4b50', { r: 0, b: 0.01, z: -0.22 + r * 0.17 });
      m.box(-0.3, 0.3, 0.17, 0.195, 0.28, '#aebbc0', { r: 0.02, b: 0.01, z: 0.68 });
      const s = new Mesh();
      s.box(-1.05, 1.05, 0, 1.36, 0.09, '#4a5a60', { r: 0.08, b: 0.03 }).box(-0.95, 0.95, 0.1, 1.26, 0.02, '#123f4a', { r: 0.03, b: 0.002, z: 0.05 });
      [[-0.8, 0.1, 1.08, '#7fe0b0'], [-0.8, -0.2, 0.9, '#ffcf2e'], [-0.62, 0.55, 0.72, '#7fe0b0'], [-0.62, 0.2, 0.54, '#8fd0ff'], [-0.8, -0.35, 0.36, '#ff8fb0']]
        .forEach(([a, b, y, c]) => s.box(a, b, y - 0.045, y + 0.045, 0.02, c, { r: 0.02, b: 0.002, z: 0.066 }));
      const t = -0.3, c = Math.cos(t), n = Math.sin(t); // lean the lid back and add it to the base
      for (let i = 0; i < s.d.length; i += 9) {
        const [x, y, z, nx, ny, nz] = s.d.slice(i, i + 6);
        m.d.push(x, y * c - z * n + 0.14, y * n + z * c - 0.46, nx, ny * c - nz * n, ny * n + nz * c, ...s.d.slice(i + 6, i + 9));
      }
      return [m];
    },
  };

  /* ---------- Drawing ---------- */
  const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const size = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const turnY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]; }; // forward becomes (cos, 0, sin)
  const turnZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };

  const VERT = `attribute vec3 p, n, c; uniform mat4 cam, world, spin; varying vec3 vn, vc;
    void main() { mat4 m = world * spin; vn = mat3(m[0].xyz, m[1].xyz, m[2].xyz) * n; vc = c; gl_Position = cam * m * vec4(p, 1.0); }`;
  const FRAG = `precision mediump float; varying vec3 vn, vc; uniform vec3 eye; uniform float shade;
    void main() {
      if (shade > 0.0) { float a = shade * vc.r; gl_FragColor = vec4(0.02 * a, 0.08 * a, 0.07 * a, a); return; }
      vec3 n = normalize(vn), l = normalize(vec3(-0.55, 0.8, 0.45));
      float d = max(dot(n, l), 0.0), up = n.y * 0.5 + 0.5, s = pow(max(dot(n, normalize(l + eye)), 0.0), 40.0);
      gl_FragColor = vec4(min(vc * (0.42 + 0.22 * up + 0.52 * d) + s * 0.22, 1.0), 1.0);
    }`;

  let gl = null, canvas = null, prog, loc = {}, dead = false;
  const cache = {};

  function start() {
    if (gl || dead) return !!gl;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'flyer'; canvas.setAttribute('aria-hidden', 'true');
      gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) throw new Error('no WebGL');
      canvas.addEventListener('webglcontextlost', () => { dead = true; gl = null; });
      prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(prog, sh);
      }
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      for (const a of ['p', 'n', 'c']) loc[a] = gl.getAttribLocation(prog, a);
      for (const u of ['cam', 'world', 'spin', 'eye', 'shade']) loc[u] = gl.getUniformLocation(prog, u);
    } catch (e) { console.info('Silk Board: flat tokens only.', e.message); dead = true; gl = null; }
    return !!gl;
  }

  const upload = m => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.d), gl.STATIC_DRAW);
    return { buf, count: m.d.length / 9, pivot: m.pivot };
  };
  const get = (key, make) => cache[key] ||= make().map(upload);
  // The player's coloured disc, like the flat icon's
  const disc = color => get('disc' + color, () => [new Mesh().lathe([[0, -0.1], [1.42, -0.1], [1.45, -0.06], [1.45, -0.02], [1.42, 0.01], [1.3, 0.01], [1.27, 0], [0, 0]], ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', color, color], { seg: 48 })]);
  const shadow = () => get('shadow', () => {
    const m = new Mesh(), at = a => [Math.cos(a), 0, Math.sin(a)], up = [0, 1, 0];
    for (let k = 0; k < 32; k++) {
      const a = k / 16 * Math.PI, b = (k + 1) / 16 * Math.PI;
      m.d.push(0, 0, 0, ...up, 1, 1, 1, ...at(a), ...up, 0, 0, 0, ...at(b), ...up, 0, 0, 0);
    }
    return [m];
  });
  function paint(parts, world, spin = 0) {
    gl.uniformMatrix4fv(loc.world, false, world);
    for (const q of parts) {
      const s = q.pivot ? mul(move(...q.pivot), turnZ(-spin)) : move(0, 0, 0);
      gl.uniformMatrix4fv(loc.spin, false, s);
      gl.bindBuffer(gl.ARRAY_BUFFER, q.buf);
      ['p', 'n', 'c'].forEach((a, i) => { gl.enableVertexAttribArray(loc[a]); gl.vertexAttribPointer(loc[a], 3, gl.FLOAT, false, 36, i * 12); });
      gl.drawArrays(gl.TRIANGLES, 0, q.count);
    }
  }

  SB.tokens3d = {
    VIEW, GROUND,
    drives: id => id === 'auto' || id === 'bus' || id === 'scooter',
    ready: start,
    get canvas() { return canvas; },
    // tilt: camera angle in degrees, 90 is straight down. lift: height off the disc. grow: overall size.
    draw(id, color, { tilt = 46, yaw = 0, lift = 0, grow = 1, spin = 0, lean = 0, squash = 0 } = {}) {
      if (!gl) return false;
      const px = Math.round(canvas.clientWidth * Math.min(3, Math.max(1.5, window.devicePixelRatio || 1))) || 240;
      if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px;
      const e = tilt * Math.PI / 180, c = Math.cos(e), s = Math.sin(e), k = 2 / VIEW;
      const cam = [k, 0, 0, 0, 0, c * k, -s / 12, 0, 0, -s * k, -c / 12, 0, 0, 1 - 2 * GROUND, 0, 1];
      gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(loc.cam, false, cam); gl.uniform3f(loc.eye, 0, s, c);
      const G = size(grow, grow, grow), blob = (r, y, a, x = 0) => { gl.uniform1f(loc.shade, a); gl.depthMask(false); paint(shadow(), mul(G, mul(move(x, y, 0), size(r, 1, r)))); gl.depthMask(true); gl.uniform1f(loc.shade, 0); };
      blob(1.75, -0.12, 0.5, 0.1);
      paint(disc(color), G);
      blob(1.3 - Math.min(0.5, lift * 0.25), 0.015, 0.55 - Math.min(0.35, lift * 0.2), lift * 0.25);
      const body = mul(mul(mul(move(0, lift, 0), turnY(yaw)), turnZ(lean)), size(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5));
      paint(get(id, MODELS[id]), mul(G, body), spin);
      return true;
    },
  };
}
