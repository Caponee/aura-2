/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · 3D-kartan
   Visar hemmet i 3D med riktiga material och riktigt ljus. Modellen, rummen och
   enheterna ligger i dashboarden i Home Assistant; här finns bara motorn.
   Mount: custom:button-card → window.AuraKarta.render(kort, hass, variabler)
   ═══════════════════════════════════════════════════════════════════════════ */
const AURA_KARTA = (() => {
  const VER = '1.0.0', W = window, RYMD = typeof AURA_RYMD === 'string' ? AURA_RYMD : '';
  const klamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, mjuk = (t) => { t = klamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const linj = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), rgb = (h) => [1, 3, 5].map((i) => linj(parseInt(h.slice(i, i + 2), 16) / 255));
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

  // ── Matte ──
  const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], gg: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    kryss: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], enh: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
  const m4 = {
    mul: (a, b) => { const r = new Float32Array(16); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) r[k * 4 + i] = a[i] * b[k * 4] + a[4 + i] * b[k * 4 + 1] + a[8 + i] * b[k * 4 + 2] + a[12 + i] * b[k * 4 + 3]; return r; },
    orto: (b, h, n, f) => new Float32Array([1 / b, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]),
    persp: (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0]); },
    se: (o, m, u) => { const z = v3.enh(v3.sub(o, m)), x = v3.enh(v3.kryss(u, z)), y = v3.kryss(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v3.dot(x, o), -v3.dot(y, o), -v3.dot(z, o), 1]); },
  };

  // ── WebGL ──
  const Gl = (canvas) => {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Den här webbläsaren kan inte visa 3D (WebGL 2 saknas)');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Grafikkortet klarar inte ljusberäkningen');
    const an = gl.getExtension('EXT_texture_filter_anisotropic'), g = { gl, an: an ? Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1, max: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
    const skugg = (typ, kod) => { const s = gl.createShader(typ); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler2DArrayShadow;precision highp samplerCubeShadow;\n' + kod); gl.compileShader(s); return s; };
    g.program = (vs, fs, attr = ['aP', 'aN', 'aU', 'aL', 'aM', 'aR']) => {
      const p = gl.createProgram(), a = skugg(gl.VERTEX_SHADER, vs), b = skugg(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); attr.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Skuggprogram: ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p));
      const u = {}; let enhet = 0; gl.useProgram(p);
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const x = gl.getActiveUniform(p, i), n = x.name.replace(/\[0\]$/, ''), l = gl.getUniformLocation(p, x.name), prov = [gl.SAMPLER_2D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.SAMPLER_2D_SHADOW].includes(x.type); if (prov) gl.uniform1i(l, enhet); u[n] = { l, t: x.type, e: prov ? enhet++ : -1 }; }
      const satt = { [gl.FLOAT]: (l, v) => (v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v)), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v), [gl.INT]: (l, v) => gl.uniform1i(l, v), [gl.FLOAT_MAT4]: (l, v) => gl.uniformMatrix4fv(l, false, v) };
      return { p, u, kor: (o) => { gl.useProgram(p); for (const n in o) { const x = u[n]; if (!x) continue; if (x.e >= 0) { gl.activeTexture(gl.TEXTURE0 + x.e); gl.bindTexture(o[n].mal, o[n].t); } else satt[x.t](x.l, o[n]); } } };
    };
    g.bild = (b, h, format, o = {}) => { // format: 'rgba8' | 'rgba16f' | 'r8' | 'rgb10' | 'djup'
      const t = gl.createTexture(), mal = o.kub ? gl.TEXTURE_CUBE_MAP : o.lager ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, F = { rgba8: gl.RGBA8, rgba16f: gl.RGBA16F, r8: gl.R8, rgb10: gl.RGB10_A2, djup: gl.DEPTH_COMPONENT24 }[format]; gl.bindTexture(mal, t);
      if (o.lager) gl.texStorage3D(mal, o.mip || 1, F, b, h, o.lager); else gl.texStorage2D(mal, o.mip || 1, F, b, h);
      const f = o.narmast ? gl.NEAREST : gl.LINEAR; gl.texParameteri(mal, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(mal, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : f); const w = o.upprepa ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(mal, gl.TEXTURE_WRAP_S, w); gl.texParameteri(mal, gl.TEXTURE_WRAP_T, w);
      if (format === 'djup') { gl.texParameteri(mal, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(mal, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
      if (o.mip && an) gl.texParameterf(mal, an.TEXTURE_MAX_ANISOTROPY_EXT, g.an);
      return { t, mal, b, h, bort: () => gl.deleteTexture(t) };
    };
    g.mal = () => gl.createFramebuffer();
    g.tom = gl.createVertexArray();
    g.hel = (pr, o) => { pr.kor(o); gl.bindVertexArray(g.tom); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    g.buffert = (data, steg = 12) => { const va = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let o = 0; [3, 3, 2, 2, 1, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, steg * 4, o * 4); o += n; }); gl.bindVertexArray(null); return { va, vb, n: data.length / steg, bort: () => { gl.deleteVertexArray(va); gl.deleteBuffer(vb); } }; };
    return g;
  };
  const HELVS = 'out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}';

  // ── Modellen: GLB → delar med material → ytor med egen plats i ljuskartan ──
  // Materialen: en bokstav per del. Receptet i dashboarden säger vilken; saknas det gissas den från färgen.
  const KLASS = 'gektlavmwfsbdicopzyLGBWThM', KI = (k) => Math.max(0, KLASS.indexOf(k));
  const TATHET = { g: 0.45, y: 0.55, M: 0.24, a: 0.6, b: 0.7, o: 0.6 };
  const packaUpp = (s) => String(s || '').replace(/([^\d])(\d+)/g, (m, k, n) => k.repeat(+n));
  const lasGlb = (buf) => {
    const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Modellen är inte en GLB-fil');
    let o = 12, J, B = 0; while (o < buf.byteLength) { const n = dv.getUint32(o, true), t = dv.getUint32(o + 4, true); if (t === 0x4e4f534a) J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, n))); else if (t === 0x004e4942) B = o + 8; o += 8 + n; }
    const acc = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], s = B + (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || 0, L = a.count * k;
      if (!st || st === k * T.BYTES_PER_ELEMENT) return new T(buf.slice(s, s + L * T.BYTES_PER_ELEMENT)); const ut = new T(L); for (let r = 0; r < a.count; r++) ut.set(new T(buf.slice(s + r * st, s + r * st + k * T.BYTES_PER_ELEMENT)), r * k); return ut; };
    const natt = []; (J.nodes || []).forEach((N) => { if (N.mesh == null) return; const t = N.translation || [0, 0, 0], sk = N.scale || [1, 1, 1], q = N.rotation || [0, 0, 0, 1];
      for (const p of J.meshes[N.mesh].primitives) { const P = acc(p.attributes.POSITION), ut = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const v = [P[i] * sk[0], P[i + 1] * sk[1], P[i + 2] * sk[2]], c = v3.kryss(q, v), d = v3.kryss(q, [c[0] + q[3] * v[0], c[1] + q[3] * v[1], c[2] + q[3] * v[2]]); for (let a = 0; a < 3; a++) ut[i + a] = v[a] + 2 * d[a] + t[a]; }
        const M = (J.materials || [])[p.material] || {}, pb = M.pbrMetallicRoughness || {}, tx = pb.baseColorTexture && J.textures[pb.baseColorTexture.index], im = tx && J.images[tx.source], bv = im && J.bufferViews[im.bufferView];
        natt.push({ namn: N.name || '', P: ut, uv: p.attributes.TEXCOORD_0 != null ? acc(p.attributes.TEXCOORD_0) : null, I: p.indices != null ? acc(p.indices) : Uint32Array.from({ length: P.length / 3 }, (_, i) => i), bild: bv ? new Blob([new Uint8Array(buf, B + (bv.byteOffset || 0), bv.byteLength)], { type: im.mimeType }) : null, glas: /glas/i.test((N.name || '') + (M.name || '')) || M.alphaMode === 'BLEND' }); } });
    return natt;
  };
  // Svetsade hörn och sammanhängande delar, i den ordning de ligger i filen
  const delaUpp = (P, I) => {
    const m = new Map(), w = new Uint32Array(P.length / 3); for (let i = 0; i < w.length; i++) { const k = Math.round(P[i * 3] * 1e4) + ',' + Math.round(P[i * 3 + 1] * 1e4) + ',' + Math.round(P[i * 3 + 2] * 1e4); let v = m.get(k); if (v === undefined) m.set(k, (v = m.size)); w[i] = v; }
    const par = Uint32Array.from({ length: m.size }, (_, i) => i), rot = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; for (let t = 0; t < I.length; t += 3) { const a = rot(w[I[t]]); par[rot(w[I[t + 1]])] = a; par[rot(w[I[t + 2]])] = rot(a); }
    const ordn = new Map(), del = new Uint32Array(I.length / 3); for (let t = 0; t < del.length; t++) { const r = rot(w[I[t * 3]]); let d = ordn.get(r); if (d === undefined) ordn.set(r, (d = ordn.size)); del[t] = d; } return { w, n: m.size, del, antal: ordn.size };
  };
  // Lampornas former: [radie, höjd] runt en lodrät axel
  const svarv = (prof, seg = 28) => { const t = []; for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < seg; s++) { const a = (s / seg) * 2 * Math.PI, b = ((s + 1) / seg) * 2 * Math.PI, [r0, y0] = prof[i], [r1, y1] = prof[i + 1], A = [r0 * Math.cos(a), y0, r0 * Math.sin(a)], B = [r0 * Math.cos(b), y0, r0 * Math.sin(b)], C = [r1 * Math.cos(a), y1, r1 * Math.sin(a)], D = [r1 * Math.cos(b), y1, r1 * Math.sin(b)]; if (r0 > 1e-5) t.push(A, C, B); if (r1 > 1e-5) t.push(B, C, D); } return t; };
  const klot = (r, y, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI; return [Math.abs(Math.cos(a)) * r, y + Math.sin(a) * r]; }), runda = (r, y0, y1, k = 0.012) => [[0, y0], [r - k, y0], [r, y0 + k], [r, y1 - k], [r - k, y1], [0, y1]];
  const LAMPFORM = {
    tak: (h) => [['L', klot(0.13, 0)], ['d', runda(0.006, 0.12, Math.max(0.2, h), 0.001)], ['d', runda(0.045, 0.115, 0.15, 0.008)]],
    fonster: () => [['L', [[0, -0.06], [0.082, -0.06], [0.03, 0.06], [0, 0.06]]], ['d', runda(0.004, 0.06, 0.46, 0.001)], ['d', runda(0.016, 0.055, 0.085, 0.004)]],
    vagg: () => [['L', klot(0.085, 0)], ['o', runda(0.05, -0.012, 0.012, 0.004)]],
    bord: () => [['L', klot(0.1, 0)], ['o', runda(0.01, -0.24, -0.08, 0.002)], ['o', runda(0.06, -0.25, -0.23, 0.006)]],
  };
  const byggPlan = (noder, recept, lampor, storlek) => {
    // 1. Alla trianglar i en lista: modellens delar, lamporna och marken
    const T = [], D = []; let glas = [];
    for (const N of noder) {
      if (N.glas) { const g = delaUpp(N.P, N.I); for (let t = 0; t < N.I.length; t += 3) glas.push([0, 1, 2].map((k) => { const i = N.I[t + k] * 3; return [N.P[i], N.P[i + 1], N.P[i + 2]]; })); continue; }
      const d = delaUpp(N.P, N.I), bas = D.length, kl = packaUpp(recept); for (let i = 0; i < d.antal; i++) D.push({ kl: kl.length === d.antal ? kl[i] : N.gissa ? N.gissa[i] || 'v' : 'v', i, lampa: -1, lo: [9, 9, 9], hi: [-9, -9, -9], T: [] });
      for (let t = 0; t < d.del.length; t++) { const del = D[bas + d.del[t]]; if (del.kl === '-') continue; del.T.push([0, 1, 2].map((k) => { const i = N.I[t * 3 + k] * 3; return [N.P[i], N.P[i + 1], N.P[i + 2]]; })); }
    }
    const modell = D.slice();
    lampor.forEach((l, nr) => {
      let p = l.pos; if (l.del != null && modell[l.del]) { const d = modell[l.del]; d.lampa = nr; for (const t of d.T) for (const v of t) for (let a = 0; a < 3; a++) { d.lo[a] = Math.min(d.lo[a], v[a]); d.hi[a] = Math.max(d.hi[a], v[a]); } l.p = [0, 1, 2].map((a) => (d.lo[a] + d.hi[a]) / 2); l.r = (d.hi[0] - d.lo[0]) / 2; return; }
      l.p = p; l.r = { tak: 0.13, fonster: 0.07, vagg: 0.085, bord: 0.1 }[l.typ] || 0.1;
      for (const [kl, prof] of (LAMPFORM[l.typ] || LAMPFORM.tak)(l.tak || 0.34)) { const t = svarv(prof), d = { kl, lampa: kl === 'L' ? nr : -1, egen: nr, lo: [9, 9, 9], hi: [-9, -9, -9], T: [] }; for (let i = 0; i < t.length; i += 3) d.T.push([t[i], t[i + 1], t[i + 2]].map((v) => v3.add(v, p))); D.push(d); }
    });
    let box = [[9, 9, 9], [-9, -9, -9]]; for (const d of D) for (const t of d.T) for (const v of t) for (let a = 0; a < 3; a++) { d.lo[a] = Math.min(d.lo[a], v[a]); d.hi[a] = Math.max(d.hi[a], v[a]); }
    for (const d of modell) if (d.T.length) for (let a = 0; a < 3; a++) { box[0][a] = Math.min(box[0][a], d.lo[a]); box[1][a] = Math.max(box[1][a], d.hi[a]); }
    const mx = (box[0][0] + box[1][0]) / 2, mz = (box[0][2] + box[1][2]) / 2, R = 9.5, y = box[0][1], M = [[mx - R, y, mz - R], [mx - R, y, mz + R], [mx + R, y, mz + R], [mx + R, y, mz - R]]; D.push({ kl: 'M', lampa: -1, lo: M[0], hi: M[2], T: [[M[0], M[1], M[2]], [M[0], M[2], M[3]]] });
    for (const d of D) if ((d.kl === 'v' || d.kl === 'l') && d.T.length > 12 && d.T.length < 600) { const H = new Map(); for (const t of d.T) for (const v of t) H.set(v.map((x) => Math.round(x * 1e4)).join(), v); const alla = [...H.values()], ut = [], dela = (t, niva) => { if (niva < 12) for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], c = t[(e + 2) % 3], ab = v3.sub(b, a), l2 = v3.dot(ab, ab); if (l2 < 1e-6) continue; for (const q of alla) { const aq = v3.sub(q, a), s = v3.dot(aq, ab) / l2; if (s < 1e-3 || s > 0.999) continue; const r = v3.sub(aq, v3.gg(ab, s)); if (v3.dot(r, r) > 1e-8) continue; dela([a, q, c], niva + 1); dela([q, b, c], niva + 1); return; } } ut.push(t); }; d.T.forEach((t) => dela(t, 0)); d.T = ut; }
    // 2. Normaler, riktning och grannar per del → ytor (trianglar som hänger ihop och vetter åt samma håll)
    const ytor = [], hornV = [];
    for (const d of D) {
      const n = d.T.length; if (!n) continue; const N = new Array(n), ax = new Uint8Array(n), kant = new Map(), hm = new Map(), id = d.T.map((t) => t.map((v) => { const k = Math.round(v[0] * 1e4) + ',' + Math.round(v[1] * 1e4) + ',' + Math.round(v[2] * 1e4); let h = hm.get(k); if (!h) hm.set(k, (h = { i: hm.size, t: [] })); return h; }));
      for (let t = 0; t < n; t++) { const [a, b, c] = d.T[t], x = v3.kryss(v3.sub(b, a), v3.sub(c, a)), l = Math.hypot(...x); N[t] = { n: l > 1e-12 ? v3.gg(x, 1 / l) : [0, 1, 0], a: l / 2 }; const q = N[t].n, aa = q.map(Math.abs), k = aa[1] >= aa[0] - 0.02 && aa[1] >= aa[2] - 0.02 ? 1 : aa[0] > aa[2] ? 0 : 2; ax[t] = k * 2 + (q[k] < 0 ? 1 : 0); id[t].forEach((h) => h.t.push(t));
        for (let e = 0; e < 3; e++) { const p = id[t][e].i, r = id[t][(e + 1) % 3].i, k2 = p < r ? p * 1e6 + r : r * 1e6 + p, f = kant.get(k2); if (f) f.push(t); else kant.set(k2, [t]); } }
      const sedd = new Uint8Array(n); for (let s = 0; s < n; s++) { if (sedd[s]) continue; const ko = [s]; sedd[s] = 1; for (let i = 0; i < ko.length; i++) { const t = ko[i]; for (let e = 0; e < 3; e++) { const p = id[t][e].i, r = id[t][(e + 1) % 3].i; for (const g of kant.get(p < r ? p * 1e6 + r : r * 1e6 + p)) if (!sedd[g] && ax[g] === ax[s]) { sedd[g] = 1; ko.push(g); } } } ytor.push({ d, t: ko, ax: ax[s] }); }
      d.N = N; d.id = id;
    }
    // 3. Plats i ljuskartan: samma täthet överallt, det som aldrig syns får ingen
    const S = storlek, KANT = 4, rek = []; let taAv = 0;
    for (const y of ytor) { const [u, v] = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]][y.ax]; let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (const t of y.t) for (const p of y.d.T[t]) { a = Math.min(a, p[u]); c = Math.max(c, p[u]); b = Math.min(b, p[v]); e = Math.max(e, p[v]); }
      Object.assign(y, { u, v, a, b, bredd: c - a, hojd: e - b, vrid: e - b > c - a }); if (y.ax === 3) { taAv++; continue; } y.tat = TATHET[y.d.kl] || 1; rek.push(y); }
    const packa = (D0, skarpt) => { const L = rek.map((y) => { const b = Math.max(y.bredd < 0.004 ? 1 : 4, Math.ceil(y.bredd * D0 * y.tat)), h = Math.max(y.hojd < 0.004 ? 1 : 4, Math.ceil(y.hojd * D0 * y.tat)); return { y, nu: b, nv: h, b: (y.vrid ? h : b) + KANT * 2, h: (y.vrid ? b : h) + KANT * 2 }; }).sort((p, q) => q.h - p.h); let x = 0, yy = 0, rad = 0; for (const r of L) { if (r.b > S) return false; if (x + r.b > S) { x = 0; yy += rad; rad = 0; } if (!rad) rad = r.h; if (yy + rad > S) return false; if (skarpt) Object.assign(r.y, { px: x + KANT, py: yy + KANT, Du: r.nu / Math.max(r.y.bredd, 1e-5), Dv: r.nv / Math.max(r.y.hojd, 1e-5) }); x += r.b; } return true; };
    let lag = 5, hog = 260; for (let i = 0; i < 18; i++) { const m = (lag + hog) / 2; if (packa(m)) lag = m; else hog = m; } packa(lag, true);
    // 4. Hörnen: läge, normal, mönsterläge, plats i ljuskartan, material och vilken del eller lampa
    const ut = []; let antal = 0; for (const y of ytor) antal += y.t.length;
    const data = new Float32Array(antal * 36), slut = []; let o = 0; const skriv = (y) => {
      const d = y.d, st = d.hi.map((x, i) => x - d.lo[i]), slump = d.slump != null ? d.slump : (d.slump = (Math.sin((d.lo[0] * 12.9 + d.lo[1] * 7.7 + d.lo[2] * 78.2) * 43.7) * 43758.5) % 1), lang = [0, 1, 2].reduce((m, a) => (st[a] > st[m] ? a : m), 0), golv = 'ekth'.includes(d.kl), langs = golv ? 2 : d.kl === 'M' ? 0 : lang === y.u || lang === y.v ? lang : st[y.u] > st[y.v] ? y.u : y.v, tvars = langs === y.u ? y.v : y.u;
      const dorrar = d.kl === 's' && y.ax !== 2 ? Math.max(1, Math.round(st[y.u] / 0.6)) : 0;
      for (const t of y.t) for (let h = 0; h < 3; h++) {
        const p = d.T[t][h], eget = d.N[t].n; let nx = 0, ny = 0, nz = 0; for (const g of d.id[t][h].t) { const q = d.N[g]; if (q.n[0] * eget[0] + q.n[1] * eget[1] + q.n[2] * eget[2] > 0.62) { nx += q.n[0] * q.a; ny += q.n[1] * q.a; nz += q.n[2] * q.a; } } let nn = v3.enh([nx || eget[0], ny || eget[1], nz || eget[2]]); if (d.T.length > 180 && 'WGB'.includes(d.kl)) nn = v3.enh(v3.add(nn, v3.gg(v3.enh([0, 1, 2].map((a) => (p[a] - (d.lo[a] + d.hi[a]) / 2) / (st[a] * st[a]))), 2.5)));
        let U, VV; if (golv || d.kl === 'M' || d.kl === 'v') { U = p[langs]; VV = p[tvars]; } else if (dorrar) { U = ((p[y.u] - d.lo[y.u]) / st[y.u]) * dorrar; VV = d.hi[1] - p[1]; } else { U = p[langs] - d.lo[langs]; VV = p[tvars] - d.lo[tvars]; }
        let lx = -1, ly = -1; if (y.px != null) { const a = (p[y.u] - y.a) * y.Du, b = (p[y.v] - y.b) * y.Dv; lx = (y.px + (y.vrid ? b : a)) / S; ly = (y.py + (y.vrid ? a : b)) / S; }
        data[o++] = p[0]; data[o++] = p[1]; data[o++] = p[2]; data[o++] = nn[0]; data[o++] = nn[1]; data[o++] = nn[2]; data[o++] = U; data[o++] = VV; data[o++] = lx; data[o++] = ly; data[o++] = KI(d.kl) + (dorrar ? 0.25 : 0); data[o++] = d.kl === 'L' ? d.lampa + 1 : Math.abs(slump);
      } };
    // Skuggkastarna först, sedan lampglas och sladdar, sist marken
    const ordning = (y) => (y.d.kl === 'M' ? 2 : y.d.kl === 'L' || (y.d.egen != null && y.d.kl === 'd') ? 1 : 0); ytor.sort((a, b) => ordning(a) - ordning(b)); let skugga = 0, utanMark = 0; for (const y of ytor) { skriv(y); if (ordning(y) === 0) skugga = o / 12; if (ordning(y) < 2) utanMark = o / 12; }
    const gd = new Float32Array(glas.length * 36); o = 0; for (const t of glas) { const n = v3.enh(v3.kryss(v3.sub(t[1], t[0]), v3.sub(t[2], t[0]))); for (const p of t) { gd.set([p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, 0, 0, 0, 0], o); o += 12; } }
    return { data, glas: gd, skugga, utanMark, box, tathet: lag, S, delar: D, ytor, lampor };
  };

  // ── Ljuset räknas ut en gång i grafikkortet: himmel, sol, måne, studsar och varje lampa för sig ──
  const DJUPVS = 'in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP,1.);}', DJUPFS = 'void main(){}';
  const BAKVS = 'in vec3 aP;in vec3 aN;in vec2 aL;in float aR;out vec3 vP;out vec3 vN;flat out float vR;void main(){vP=aP;vN=aN;vR=aR;gl_Position=vec4(aL*2.-1.,0.,1.);}';
  const MASKFS = 'in vec3 vP;in vec3 vN;flat in float vR;out vec4 ut;void main(){vec3 a=abs(vN);float k=a.y>a.x&&a.y>a.z?1.:a.x>a.z?2.:3.;ut=vec4(.55+.44*fract(vR*13.7+k*.37+step(0.,vN.x+vN.y+vN.z)*.19));}';
  // Jämnar ut studsljuset inom varje yta, aldrig över en kant
  const SLIPFS = `uniform sampler2D uA;uniform sampler2D uMask;uniform float uSteg;out vec4 ut;void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uA,0)-1;float m=texelFetch(uMask,p,0).r;vec4 c=vec4(0.);float w=0.;if(m<.5){ut=vec4(0.);return;}for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 q=clamp(p+ivec2(x,y)*int(uSteg),ivec2(0),s);if(abs(texelFetch(uMask,q,0).r-m)>.002)continue;float k=exp(-float(x*x+y*y)*.28);c+=texelFetch(uA,q,0)*k;w+=k;}ut=c/max(w,1e-4);}`;
  const SOLFS = `in vec3 vP;in vec3 vN;uniform sampler2DArrayShadow uS;uniform mat4 uM[4];uniform vec3 uD[4];uniform vec4 uV[4];out vec4 ut;
void main(){vec3 n=normalize(vN);vec4 s=vec4(0.);for(int i=0;i<4;i++){float c=dot(n,uD[i]);if(c<=0.)continue;vec3 p=(uM[i]*vec4(vP+n*.012+uD[i]*.007+vec3(0.,.011,0.),1.)).xyz*.5+.5;float v=texture(uS,vec4(p.xy,float(i),p.z-.0006));if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)v=1.;s+=uV[i]*c*v;}ut=s;}`;
  // En punkt som lyser: lampan själv, eller en upplyst yta som studsar ljuset vidare (uR = ytans riktning)
  const PUNKTFS = `in vec3 vP;in vec3 vN;uniform samplerCubeShadow uS;uniform vec3 uL;uniform vec4 uR;uniform vec4 uV;uniform vec2 uNF;out vec4 ut;
void main(){vec3 n=normalize(vN),d=uL-vP;float r2=dot(d,d),r=sqrt(r2);vec3 l=d/max(r,1e-4);float c=dot(n,l);if(c<=0.){ut=vec4(0.);return;}float e=uR.w>0.?max(dot(uR.xyz,-l),0.):1.;vec3 q=-(d-n*.012);vec3 a=abs(q);float m=max(a.x,max(a.y,a.z))-.014;
float z=.5*((uNF.y+uNF.x)/(uNF.y-uNF.x)-2.*uNF.y*uNF.x/((uNF.y-uNF.x)*max(m,uNF.x)))+.5;float v=texture(uS,vec4(q,z));ut=uV*(c*e*v/(r2+(uR.w>0.?uR.w:.014)));}`;
  // Fyller kanterna runt varje yta och packar ner till åtta bitar, med lite brus så att inga trappsteg syns
  const KLARFS = `uniform sampler2D uA;uniform sampler2D uMask;uniform vec4 uSk;uniform sampler2D uB;uniform float uMed;in vec2 vU;out vec4 ut;vec4 tag(ivec2 q){vec4 c=texelFetch(uA,q,0);if(uMed>.5)c+=texelFetch(uB,q,0);return c;}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uA,0)-1;vec4 c=vec4(0.);if(texelFetch(uMask,p,0).r>.5)c=tag(p);else{float w=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ivec2 q=clamp(p+ivec2(x,y),ivec2(0),s);float m=texelFetch(uMask,q,0).r/float(x*x+y*y+1);m*=m;c+=tag(q)*m;w+=m;}c=w>0.?c/w:vec4(0.);}
ut=sqrt(clamp(c*uSk,0.,1.))+(h(gl_FragCoord.xy)-.5)/255.;}`;
  const LAMPMAX = 5;
  const BLANDFS = 'uniform sampler2DArray uA;uniform vec3 uF[32];uniform int uN;in vec2 vU;out vec4 ut;void main(){vec3 s=vec3(0.);for(int i=0;i<8;i++){if(i*4>=uN)break;vec4 t=texture(uA,vec3(vU,float(i)));t*=t*5.;s+=t.x*uF[i*4]+t.y*uF[i*4+1]+t.z*uF[i*4+2]+t.w*uF[i*4+3];}ut=vec4(s,1.);}';
  const LJUSPR = (g) => (g.ljuspr = g.ljuspr || { djup: g.program(DJUPVS, DJUPFS), mask: g.program(BAKVS, MASKFS), sol: g.program(BAKVS, SOLFS), punkt: g.program(BAKVS, PUNKTFS), klar: g.program(HELVS, KLARFS), slip: g.program(HELVS, SLIPFS), bland: g.program(HELVS, BLANDFS) });
  const KUB = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
  const Ljus = (g, plan, val) => {
    const gl = g.gl, pr = LJUSPR(g), S = plan.S, s2 = S >> 1, ds = val.latt ? 768 : 1280, ks = val.latt ? 256 : 384, NF = [0.02, 16];
    const pos = new Float32Array((plan.data.length / 12) * 3); for (let i = 0; i < pos.length / 3; i++) pos.set(plan.data.subarray(i * 12, i * 12 + 3), i * 3);
    const djupVa = gl.createVertexArray(), djupVb = gl.createBuffer(); gl.bindVertexArray(djupVa); gl.bindBuffer(gl.ARRAY_BUFFER, djupVb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    const dag = g.bild(S, S, 'rgba8'), studs = g.bild(s2, s2, 'rgba8'), nL = Math.max(1, Math.ceil(plan.lampor.length / 4)), lager = g.bild(s2, s2, 'rgba8', { lager: nL }), lampa = g.bild(s2, s2, 'rgba16f'), fb = g.mal(), dfb = g.mal(), lfb = g.mal();
    for (const t of [dag, studs, lampa]) { gl.bindFramebuffer(gl.FRAMEBUFFER, lfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } for (let i = 0; i < nL; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, lager.t, 0, i); gl.clear(gl.COLOR_BUFFER_BIT); }
    const mal = (t, b, h = b) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); gl.viewport(0, 0, b, h); }, lage = (d, bl, cu) => { d ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); gl.depthMask(!!d); bl ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.CULL_FACE); };
    const yta = (n = plan.data.length / 12) => { gl.bindVertexArray(val.va); gl.drawArrays(gl.TRIANGLES, 0, n); }, tomd = (t, b) => { mal(t, b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
    const maskor = {}, mask = (b) => { if (maskor[b]) return maskor[b]; const m = (maskor[b] = g.bild(b, b, 'r8', { narmast: 1 })); tomd(m, b); lage(0, 0); pr.mask.kor({}); yta(); return m; };
    const slipa = (a, b) => { const c = g.bild(b, b, 'rgba16f'), m = mask(b); let x = a, y = c; for (const st of val.latt ? [1, 3, 2] : [1, 2, 4, 7, 3, 1]) { mal(y, b); lage(0, 0); g.hel(pr.slip, { uA: x, uMask: m, uSteg: st }); [x, y] = [y, x]; } y.bort(); return x; };
    const klar = (fran, till, b, sk, lagerNr, med) => { const m = mask(b); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); if (lagerNr == null) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, till.t, 0); else gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, till.t, 0, lagerNr); gl.viewport(0, 0, b, b); lage(0, 0); g.hel(pr.klar, { uA: fran, uB: med || fran, uMed: med ? 1 : 0, uMask: m, uSk: sk }); };
    // Skuggkarta rakt från ett håll: alla skuggkastare ryms precis
    const [lo, hi] = plan.box, hornen = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] + 0.05 : lo[1], i & 4 ? hi[2] : lo[2]]), mitt = v3.gg(v3.add(lo, hi), 0.5);
    const rakt = (d) => { const V = m4.se(v3.add(mitt, v3.gg(d, 12)), mitt, Math.abs(d[1]) > 0.97 ? [0, 0, 1] : [0, 1, 0]); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const p of hornen) for (let k = 0; k < 3; k++) { const x = V[k] * p[0] + V[4 + k] * p[1] + V[8 + k] * p[2] + V[12 + k]; a[k] = Math.min(a[k], x); b[k] = Math.max(b[k], x); }
      const bx = (b[0] - a[0]) / 2 + 0.03, by = (b[1] - a[1]) / 2 + 0.03, P = m4.orto(bx, by, -b[2] - 0.05, -a[2] + 0.05); P[12] = -(a[0] + b[0]) / 2 / bx; P[13] = -(a[1] + b[1]) / 2 / by; return m4.mul(P, V); };
    const kon = (d, grader, u, v) => { const t = Math.sqrt(u) * Math.tan((grader * Math.PI) / 180), f = v * 2 * Math.PI, x = v3.enh(v3.kryss(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), y = v3.kryss(d, x); return v3.enh(v3.add(d, v3.add(v3.gg(x, t * Math.cos(f)), v3.gg(y, t * Math.sin(f))))); };
    // Lysande punkter: en kub av skuggkartor runt varje
    let kub = null, kfb = null; const kubVP = (p) => KUB.map(([d, u]) => m4.mul(m4.persp(Math.PI / 2, 1, NF[0], NF[1]), m4.se(p, v3.add(p, d), u)));
    const punkt = (p, rikt, vikt, till, b, antal) => {
      if (!kub) { kub = g.bild(ks, ks, 'djup', { kub: 1 }); kfb = g.mal(); } const VP = kubVP(p); gl.bindFramebuffer(gl.FRAMEBUFFER, kfb); lage(1, 0); gl.viewport(0, 0, ks, ks); gl.bindVertexArray(djupVa);
      for (let i = 0; i < 6; i++) { if (rikt && v3.dot(KUB[i][0], rikt) < -0.7) continue; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, kub.t, 0); gl.clear(gl.DEPTH_BUFFER_BIT); pr.djup.kor({ uVP: VP[i] }); gl.drawArrays(gl.TRIANGLES, 0, antal); }
      mal(till, b); lage(0, 1); pr.punkt.kor({ uS: kub, uL: p, uR: rikt ? [...rikt, 0.42] : [0, 1, 0, 0], uV: vikt, uNF: NF }); yta(); };
    // Punkter på upplysta ytor som skickar ljuset vidare, jämnt fördelade efter yta
    const punkter = (n, filter) => { const L = plan.ytor.filter((y) => y.px != null && MATR[y.d.kl] && filter(y)), kum = []; let A = 0; for (const y of L) { for (const t of y.t) { const a = y.d.N[t].a * (y.d.kl === 'M' ? 0.5 : 1); A += a; kum.push([A, y, t]); } } const ut = []; if (!kum.length) return ut;
      for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * A; let a = 0, b = kum.length - 1; while (a < b) { const m = (a + b) >> 1; if (kum[m][0] < s) a = m + 1; else b = m; } const [, y, t] = kum[a]; let u = halton(i + 1, 2), v = halton(i + 1, 3); if (u + v > 1) { u = 1 - u; v = 1 - v; } const T = y.d.T[t], p = [0, 1, 2].map((k) => T[0][k] * (1 - u - v) + T[1][k] * u + T[2][k] * v), nn = y.d.N[t].n;
        const lx = (p[y.u] - y.a) * y.Du, ly = (p[y.v] - y.b) * y.Dv; ut.push({ p: v3.add(p, v3.gg(nn, 0.03)), n: nn, A: A / n, farg: ((c) => { const l = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; return c.map((x) => lerp(x, l, 0.45)); })(rgb(MATR[y.d.kl][0])), px: y.px + (y.vrid ? ly : lx), py: y.py + (y.vrid ? lx : ly) }); } return ut; };
    const avlas = (t, L, skala) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); const b = new Float32Array(4); return L.map((q) => { gl.readPixels(klamp(Math.floor(q.px * skala), 0, t.b - 1), klamp(Math.floor(q.py * skala), 0, t.h - 1), 1, 1, gl.RGBA, gl.FLOAT, b); return [...b]; }); };
    const L = { dag, studs, lampa, andel: 0, bakad: new Set(), klart: false, andrad: true };
    L.solRikt = val.sol; const MANE = v3.enh([0.55, 0.9, -0.5]);
    // Dagsljuset: många riktningar läggs ihop, blandat så att bilden ser rimlig ut redan från början
    L.dagsljus = function* () {
      const nH = val.latt ? 120 : 208, nS = val.latt ? 28 : 48, nM = val.latt ? 12 : 24, lista = []; for (let i = 0; i < nH; i++) { const y = halton(i + 1, 2), r = Math.sqrt(1 - y * y), f = halton(i + 1, 3) * 2 * Math.PI, d = [r * Math.cos(f), Math.max(0.02, y), r * Math.sin(f)]; lista.push([(i + 0.5) / nH, d, [0, 2, 0, 0]]); } for (let i = 0; i < nS; i++) lista.push([(i + 0.5) / nS, kon(L.solRikt, 6.2, halton(i + 1, 2), halton(i + 1, 3)), [1, 0, 0, 0]]); for (let i = 0; i < nM; i++) lista.push([(i + 0.5) / nM, kon(MANE, 14, halton(i + 1, 2), halton(i + 1, 3)), [0, 0, 1, 0]]); lista.sort((a, b) => a[0] - b[0]);
      const ack = g.bild(S, S, 'rgba16f'), djup = g.bild(ds, ds, 'djup', { lager: 4 }), summa = [0, 0, 0, 0]; tomd(ack, S); const sk = () => [1 / Math.max(1, summa[0]), 1 / Math.max(1, summa[1] / 2), 1 / Math.max(1, summa[2]), 1];
      for (let i = 0; i < lista.length; i += 4) { const grp = [0, 1, 2, 3].map((k) => lista[i + k] || [0, [0, 1, 0], [0, 0, 0, 0]]), M = new Float32Array(64), D = new Float32Array(12), Vk = new Float32Array(16); gl.bindFramebuffer(gl.FRAMEBUFFER, dfb); lage(1, 0); gl.viewport(0, 0, ds, ds); gl.bindVertexArray(djupVa);
        grp.forEach(([, d, w], k) => { const VP = rakt(d); M.set(VP, k * 16); D.set(d, k * 3); Vk.set(w, k * 4); w.forEach((x, q) => (summa[q] += x)); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, djup.t, 0, k); gl.clear(gl.DEPTH_BUFFER_BIT); pr.djup.kor({ uVP: VP }); gl.drawArrays(gl.TRIANGLES, 0, plan.utanMark); });
        mal(ack, S); lage(0, 1); pr.sol.kor({ uS: djup, uM: M, uD: D, uV: Vk }); yta(); L.andel = (i + 4) / lista.length * 0.75; if (i === 24 || (i && i % 96 === 0)) { klar(ack, dag, S, sk()); L.andrad = true; } yield; }
      klar(ack, dag, S, sk()); L.andrad = true; yield;
      // Studsarna: upplysta golv, väggar och mark lyser i sin tur på allt runt omkring
      const nP = val.latt ? 72 : 176, P = punkter(nP, (y) => y.ax !== 3), q = sk(), E = avlas(ack, P, 1).map((e) => e[0] * q[0] * 1.15 + e[1] * q[1] * 0.95), a1 = g.bild(s2, s2, 'rgba16f'); tomd(a1, s2); let a2 = a1;
      for (let i = 0; i < P.length; i++) { const o = P[(i * 37) % P.length], e = E[(i * 37) % P.length]; if (e > 0.02) punkt(o.p, o.n, o.farg.map((c) => (c * e * o.A) / Math.PI).concat(0), a2, s2, plan.utanMark); L.andel = 0.75 + (i / P.length) * 0.25; if (i % 4 === 3) yield; }
      a2 = slipa(a2, s2); klar(a2, studs, s2, [1, 1, 1, 1]); ack.bort(); a2.bort(); djup.bort(); L.andel = 1; L.klart = true; L.andrad = true; };
    // Fyra lampor i taget: ljuset från själva glaset och studsen från det som lampan lyser på
    L.lampljus = function* (grupp) {
      const ids = [0, 1, 2, 3].map((k) => grupp * 4 + k).filter((i) => i < plan.lampor.length), a = g.bild(s2, s2, 'rgba16f'); let b = g.bild(s2, s2, 'rgba16f'); tomd(a, s2); tomd(b, s2); const nD = val.latt ? 6 : 12, nB = val.latt ? 10 : 20;
      for (const i of ids) { const l = plan.lampor[i], w = [0, 0, 0, 0]; w[i % 4] = (1.5 * (l.kraft || 1)) / nD; for (let k = 0; k < nD; k++) { const y = 1 - 2 * ((k + 0.5) / nD), r = Math.sqrt(1 - y * y), f = k * 2.39996; punkt(v3.add(l.p, v3.gg([r * Math.cos(f), y, r * Math.sin(f)], l.r * 0.75)), null, w, a, s2, plan.skugga); if (k % 3 === 2) yield; }
        const P = punkter(nB, (q) => q.ax !== 3 && q.d.kl !== 'M' && Math.hypot((q.d.lo[0] + q.d.hi[0]) / 2 - l.p[0], (q.d.lo[2] + q.d.hi[2]) / 2 - l.p[2]) < 2.2 + Math.hypot(q.d.hi[0] - q.d.lo[0], q.d.hi[2] - q.d.lo[2]) / 2), E = avlas(a, P, 0.5).map((e) => Math.min(3, e[i % 4]));
        for (let k = 0; k < P.length; k++) { const o = P[k]; if (E[k] < 0.004) continue; const v = [0, 0, 0, 0]; v[i % 4] = ((o.farg[0] * 0.3 + o.farg[1] * 0.6 + o.farg[2] * 0.1) * E[k] * o.A) / Math.PI; punkt(o.p, o.n, v, b, s2, plan.skugga); if (k % 3 === 2) yield; } }
      b = slipa(b, s2); klar(a, lager, s2, [1, 1, 1, 1].map(() => 1 / LAMPMAX), grupp, b); a.bort(); b.bort(); ids.forEach((i) => L.bakad.add(i)); L.andrad = true; };
    L.blanda = (farger) => { mal(lampa, s2); lage(0, 0); const F = new Float32Array(96); farger.forEach((f, i) => F.set(f, i * 3)); g.hel(pr.bland, { uA: lager, uF: F, uN: plan.lampor.length }); };
    L.bort = () => { [dag, studs, lager, lampa, kub, ...Object.values(maskor)].forEach((t) => t && t.bort()); gl.deleteVertexArray(djupVa); gl.deleteBuffer(djupVb); [fb, dfb, lfb, kfb].forEach((f) => f && gl.deleteFramebuffer(f)); };
    return L;
  };

  // ── Materialen: färg och glans. Mönstren ritas i grafikkortet och är skarpa hur nära man än går ──
  const MATR = { g: ['#A39E94', 0.05], e: ['#B8976F', 0.3], k: ['#BDB4A6', 0.42], t: ['#A98461', 0.16], l: ['#F4F2ED', 0.3], a: ['#3B3D41', 0.45], v: ['#EBE7E0', 0.04], m: ['#DDD3C5', 0], w: ['#BB966B', 0.3], f: ['#E2DACD', 0], s: ['#F3F1EC', 0.34], b: ['#0E0F11', 0.95], d: ['#2C2D30', 0.3], i: ['#A7A9AB', 0.9], c: ['#F5F3EE', 0.7], o: ['#B08D4C', 0.75], p: ['#B5683E', 0.1], z: ['#5A4630', 0.05], y: ['#55793F', 0.22], L: ['#F7F3EA', 0.25], G: ['#A0AE9C', 0], B: ['#D2B39A', 0], W: ['#F3F1EC', 0], T: ['#C2AE97', 0], h: ['#AF9A7E', 0], M: ['#CFCDC8', 0] };
  const STRFS = `in vec2 vU;out vec4 ut;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p,vec2 q){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(mod(i,q)),h(mod(i+vec2(1,0),q)),f.x),mix(h(mod(i+vec2(0,1),q)),h(mod(i+vec2(1,1),q)),f.x),f.y);}
float fb(vec2 u,vec2 q,int n){float s=0.,a=.5,t=0.;for(int i=0;i<n;i++){s+=a*vn(u*q,q);t+=a;q*=2.;a*=.55;}return s/t;}
void main(){vec2 u=vU;float w=fb(u,vec2(2,3),4),w2=fb(u+.37,vec2(3,5),3);float ad=fb(u+vec2(0,w*.02),vec2(5,150),3);ad=mix(ad,fb(u,vec2(14,420),1),.35);
float fig=.5+.5*sin((u.y*9.+w*5.2+w2*1.4)*6.28318);fig=mix(fig,fb(u+vec2(0,w*.1),vec2(2,26),4),.55);vec2 v=u*64.;float vav=(.5+.5*sin(v.x*6.28318))*(.5+.5*cos(v.y*6.28318+3.14159*mod(floor(v.x),2.)));vav=mix(vav,fb(u,vec2(90),2),.5);ut=vec4(ad,fig,vav,fb(u,vec2(6),6));}`;
  const HUSVS = 'in vec3 aP;in vec3 aN;in vec2 aU;in vec2 aL;in float aM;in float aR;uniform mat4 uVP;uniform float uY;out vec3 vP;out vec3 vN;out vec2 vU;out vec2 vL;flat out float vM;flat out float vR;void main(){vP=aP;vN=aN;vU=aU;vL=aL;vM=aM;vR=aR;gl_Position=uVP*vec4(aP.x,aP.y+uY,aP.z,1.);}';
  const TON = `vec3 ton(vec3 c){float t=max(c.r,max(c.g,c.b));if(t>.72){float n=1.-.0784/(t-.44);c*=n/t;c=mix(c,vec3(n),1.-1./(.16*(t-n)+1.));}return c;}
vec3 srgb(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}float brus(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`;
  const HUSFS = `in vec3 vP;in vec3 vN;in vec2 vU;in vec2 vL;flat in float vM;flat in float vR;out vec4 ut;
uniform sampler2D uDag;uniform sampler2D uStuds;uniform sampler2D uLampa;uniform sampler2D uStr;uniform vec4 uKl[26];uniform vec3 uLg[33];
uniform vec3 uOga;uniform vec3 uSolR;uniform vec3 uSol;uniform vec3 uSky;uniform vec3 uMane;uniform vec3 uStudsK;uniform vec3 uMark;uniform vec3 uBg;uniform vec3 uOppen;uniform vec2 uMitt;uniform float uExp;uniform float uTon;uniform vec4 uRum;uniform vec3 uRumF;
${TON}
float h1(float n){return fract(sin(n*91.3458)*47453.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(41.37,289.13)))*43758.5453);}
float linje(float d,float g,float w){return clamp((g+.5*w-d)/max(w,1e-5),0.,1.)*min(1.,2.*g/max(w,1e-5));}
vec3 tra(vec3 f,vec2 u,vec2 dx,vec2 dy,float sl,float k){vec2 o=vec2(h1(sl+.1),h1(sl+.7))*7.;vec2 s=vec2(.62,1.55);vec4 t=textureGrad(uStr,u*s+o,dx*s,dy*s);float a=(t.g-.5)*.3+(t.r-.5)*.34;return f*(1.+a*k)*mix(vec3(1.),vec3(1.03,.985,.93),clamp(-a*k*2.2,0.,1.));}
void main(){int k=int(vM);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(uOga-vP),f=uKl[k].rgb;float gl=uKl[k].a,kant=1.,skrov=.5;vec2 dx=dFdx(vU),dy=dFdy(vU);vec2 w=abs(dx)+abs(dy);vec3 bula=vec3(0.);
if(k==1){const float B=.128,L=.96;float r=floor(vU.y/B),x=vU.x+h1(r)*L*3.7,q=floor(x/L),id=h2(vec2(r,q));float fy=fract(vU.y/B),fx=fract(x/L);float s=max(linje(min(fy,1.-fy)*B,.0011,w.y),linje(min(fx,1.-fx)*L,.0011,w.x));f=tra(f,vU,dx,dy,id*17.+r,1.);f*=mix(.84,1.1,id)*mix(vec3(1.),vec3(1.02,.99,.95),h1(id*9.));f*=1.-.62*s;gl*=1.-s;}
else if(k==3){const float B=.142;float r=floor(vU.y/B),id=h1(r+3.),fy=fract(vU.y/B),d=min(fy,1.-fy)*B;float s=linje(d,.0032,w.y);f=tra(f,vU,dx,dy,r*3.1,1.15)*mix(.88,1.1,id);f*=1.-.82*s;gl*=1.-s;}
else if(k==2){const float B=.3;vec2 q=vU/B,c=floor(q),e=fract(q);e=min(e,1.-e)*B;float s=max(linje(e.x,.0022,w.x),linje(e.y,.0022,w.y));vec4 t=texture(uStr,vU*.7+h2(c)*3.);f*=mix(.95,1.05,h2(c))*(1.+(t.a-.5)*.16);f=mix(f,f*.72,s);gl*=1.-s;}
else if(k==7){vec4 t=texture(uStr,vU*3.1),t2=texture(uStr,vU*.9);float r=.5+.5*sin(vU.y*6.28318/.034);f*=1.+(t.b-.5)*.16+(t2.a-.5)*.1+(r-.5)*.07*clamp(1.-w.y/.02,0.,1.);}
else if(k==24){vec4 t=texture(uStr,vU*2.3),t2=texture(uStr,vU*.37);f*=1.+(t.a-.5)*.1+(t2.a-.5)*.06+(t.b-.5)*.12;}
else if(k==8){f=tra(f,vU,dx,dy,vR*31.,1.05)*mix(.95,1.05,h1(vR*77.));}
else if(k==10){if(fract(vM)>.1){float x=abs(fract(vU.x+.5)-.5)*.6,i=step(.3,floor(vU.x+.5))*step(.02,w.x*0.+1.);float s=linje(x,.0018,w.x*.6);f*=1.-.55*s;f*=1.-.5*linje(abs(vU.y-.035),.004,w.y);}f*=mix(.99,1.01,vR);}
else if(k==9||k==20||k==21||k==23||k==22){vec4 t=texture(uStr,vU*5.),t2=texture(uStr,vU*(k==22?.9:.7)+vR);f*=1.+(t.b-.5)*(k==22?.05:.13)+(t2.a-.5)*.05;float e=.012;vec2 g=vec2(texture(uStr,vU*(k==22?.9:.7)+vR+vec2(e,0)).a-t2.a,texture(uStr,vU*(k==22?.9:.7)+vR+vec2(0,e)).a-t2.a);skrov=1.+dot(g,vec2(.7,.5))*(k==22?.9:.6);}
else if(k==6||k==0){vec4 t=texture(uStr,vU*.55),t2=texture(uStr,vU*6.);f*=1.+(t.a-.5)*(k==0?.2:.045)+(t2.a-.5)*(k==0?.2:.025);}
else if(k==18){vec4 t=texture(uStr,vU*2.+vR);f*=mix(vec3(.72,.8,.66),vec3(1.22,1.16,.98),vR)*(1.+(t.a-.5)*.6);}
else if(k==16){vec4 t=texture(uStr,vU*2.);f*=1.+(t.a-.5)*.25;}
bool karta=vL.x>=0.;vec4 D=karta?texture(uDag,vL):vec4(.02,.04,.03,0.);D*=D;vec3 S=karta?texture(uStuds,vL).rgb:vec3(.2);S*=S;vec3 P=karta?texture(uLampa,vL).rgb:vec3(0.);
if(k==25){float q=0.,r=length(vP.xz-uMitt);{vec2 st=2.6/vec2(textureSize(uDag,0));for(int i=0;i<12;i++){float a=float(i)*2.39996,rr=sqrt((float(i)+.5)/12.);vec4 X=texture(uDag,vL+vec2(cos(a),sin(a))*rr*st);X*=X;q+=dot(uSol*X.r+uSky*X.g+uMane*X.b,vec3(.33))/12.;}q=clamp(q/dot(uOppen,vec3(.33))*1.02+.03,0.,1.);}q=mix(q,1.,smoothstep(5.8,9.3,r));vec3 c=uBg*mix(1.,q,.86)+uBg*P*(1.-smoothstep(5.8,9.3,r))*.55*uTon;ut=vec4(srgb(c)+(brus(gl_FragCoord.xy)-.5)/255.,1.);return;}
if(skrov!=.5)D.rg*=clamp(skrov,.75,1.25);if(k==19){D=vec4(.15+.55*max(dot(n,uSolR),0.),.72+.28*n.y,.4,1.);S=vec3(.16);}
vec3 E=uSol*D.r+uSky*D.g+uMane*D.b+S*uStudsK+P;E+=uMark*clamp(.5-.5*n.y,0.,1.)*D.g*.5;
vec3 c=f*E;float nv=max(dot(n,v),0.);vec3 r=reflect(-v,n);float F=.04+.96*pow(1.-nv,5.);if(k==13||k==15)F=.75;float oc=clamp(D.g*1.5+dot(S,vec3(.5))+.08,0.,1.);
vec3 env=mix(uMark*.5,uSky*1.15,smoothstep(-.15,.55,r.y));float sb=smoothstep(.93,.995,dot(r,uSolR))*mix(.3,1.,clamp(gl,0.,1.));env+=uSol*(sb*3.2+pow(max(dot(r,uSolR),0.),9.)*.5);vec3 tin=k==13||k==15?f*1.15:vec3(1.);
c=mix(c,c*(k==13||k==15?.25:1.),gl)+env*tin*F*gl*oc+P*F*gl*.8;
if(k==9||k==20||k==21||k==22||k==23||k==7)c+=f*E*.12*pow(1.-nv,3.);
if(k==18)c+=f*vec3(.9,1.1,.5)*E*.1;
if(k==19){int i=int(vR+.5);vec3 g=i>0?uLg[i]:vec3(0.);c=c*.92+g*mix(.55,1.25,nv);}
if(uRum.z>uRum.x&&vP.x>uRum.x&&vP.x<uRum.z&&vP.z>uRum.y&&vP.z<uRum.w)c+=uRumF*(k==6?.35:1.);
c=ton(c*uExp);ut=vec4(srgb(c)+(brus(gl_FragCoord.xy)-.5)/255.,1.);}`;
  const GLASFS = `in vec3 vP;in vec3 vN;in vec2 vU;in vec2 vL;flat in float vM;flat in float vR;uniform vec3 uOga;uniform vec3 uSky;uniform vec3 uSol;uniform vec3 uSolR;uniform vec3 uGlod;uniform float uExp;out vec4 ut;${TON}
void main(){vec3 n=normalize(vN),v=normalize(uOga-vP);if(dot(n,v)<0.)n=-n;float nv=dot(n,v),F=.05+.95*pow(1.-nv,5.);vec3 r=reflect(-v,n);vec3 e=uSky*mix(.55,1.1,smoothstep(-.3,.6,r.y))+uSol*pow(max(dot(r,uSolR),0.),40.)*2.5;float a=clamp(.075+F*.75,0.,.8);vec3 c=mix(vec3(.72,.84,.88)*uSky*.55,e,clamp(F*3.,0.,1.))+uGlod;ut=vec4(srgb(ton(c*uExp)),a);}`;
  const GLODVS = 'uniform mat4 uVP;uniform vec3 uH;uniform vec3 uU;uniform vec4 uP;uniform vec3 uMot;out vec2 vQ;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;gl_Position=uVP*vec4(uP.xyz+uMot*.16+(uH*q.x+uU*q.y)*uP.w,1.);}';
  const GLODFS = 'in vec2 vQ;uniform vec3 uF;out vec4 ut;void main(){float r=length(vQ),a=exp(-r*r*5.5)*.55+exp(-r*r*26.)*.5;a*=smoothstep(1.,.55,r);ut=vec4(uF*a,0.);}';
  const VISAFS = 'uniform sampler2D uA;uniform float uK;in vec2 vU;out vec4 ut;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){ut=vec4(texture(uA,vU).rgb*uK+(h(gl_FragCoord.xy)-.5)/255.,1.);}';

  // ── Scenen: kamera, ritning och allt som rör sig. Ritar bara när något händer ──
  const STAMNING = {
    dag: { sol: [1.0, 0.93, 0.82], himmel: [0.86, 0.89, 0.93], mane: [0.05, 0.055, 0.065], studs: [1.55, 1.55, 1.55], mark: [0.55, 0.53, 0.5], exp: 0.98, ton: 1 },
    kvall: { sol: [0.0, 0.0, 0.0], himmel: [0.085, 0.105, 0.165], mane: [0.1, 0.13, 0.21], studs: [0.09, 0.11, 0.17], mark: [0.05, 0.06, 0.09], exp: 1.12, ton: 1 },
  };
  const Scen = (canvas, val = {}) => {
    const g = Gl(canvas), gl = g.gl, pr = { str: g.program(HELVS, STRFS), hus: g.program(HUSVS, HUSFS), glas: g.program(HUSVS, GLASFS), glod: g.program(GLODVS, GLODFS), visa: g.program(HELVS, VISAFS) }, SOL = v3.enh(val.sol || [-0.46, 1.05, 0.4]);
    const str = g.bild(1024, 1024, 'rgba8', { mip: 11, upprepa: 1 }), fb = g.mal(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, str.t, 0); gl.viewport(0, 0, 1024, 1024); gl.disable(gl.DEPTH_TEST); g.hel(pr.str, {}); gl.bindTexture(gl.TEXTURE_2D, str.t); gl.generateMipmap(gl.TEXTURE_2D);
    const kl = new Float32Array(26 * 4); [...KLASS].forEach((k, i) => kl.set([...rgb(MATR[k][0]), MATR[k][1]], i * 4));
    const S = { g, planer: {}, visa: [], st: { ...STAMNING.dag }, stMal: 'dag', bg: [0.8, 0.78, 0.75], lampor: {}, kam: { az: -0.2, pol: 0.62, d: 20, m: [0, 0.3, 0], sx: 0, sy: 0 }, mal: null, fart: null, fov: (30 * Math.PI) / 180, n: 0, N: val.latt ? 8 : 24, dpr: 1, lyft: 0, rum: [0, 0, 0, 0], rumF: [0, 0, 0], efter: [], andel: 0 };
    S.mal = { ...S.kam, m: [...S.kam.m] };
    S.plan = (nr, noder, recept, lampor) => { const p = byggPlan(noder, recept, lampor, val.latt ? 1024 : Math.min(2048, g.max)), b = g.buffert(p.data), gb = p.glas.length ? g.buffert(p.glas) : null; p.b = b; p.gb = gb; p.ljus = Ljus(g, p, { latt: val.latt, va: b.va, sol: SOL }); p.nu = p.lampor.map(() => [0, 0, 0]); p.till = p.lampor.map(() => [0, 0, 0]); p.y = 0; S.planer[nr] = p; return p; };
    // Beräkningen delas upp så att sidan aldrig fryser
    const jobb = []; let takt = 2, vakt = null; S.rakna = (gen, forst) => { forst ? jobb.unshift(gen) : jobb.push(gen); S.vack(); };
    const arbeta = () => { if (!jobb.length) return false; if (vakt) { const r = gl.clientWaitSync(vakt, 0, 0); if (r === gl.TIMEOUT_EXPIRED) { takt = Math.max(1, takt * 0.7); return true; } gl.deleteSync(vakt); vakt = null; takt = Math.min(val.latt ? 8 : 24, takt * 1.25 + 0.2); } const t0 = performance.now(); for (let i = 0; i < takt && jobb.length; i++) { const r = jobb[0].next(); if (r.done) jobb.shift(); if (performance.now() - t0 > 22) break; } vakt = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return true; };
    S.arbetar = () => jobb.length > 0;
    S.matris = (jx = 0, jy = 0) => { const k = S.kam, b = canvas.width, h = canvas.height, r = [Math.sin(k.pol) * Math.sin(k.az), Math.cos(k.pol), Math.sin(k.pol) * Math.cos(k.az)], o = v3.add(k.m, v3.gg(r, k.d)), P = m4.persp(S.fov, b / h, Math.max(0.1, k.d - 16), k.d + 30); P[8] = -k.sx - (jx * 2) / b; P[9] = -k.sy - (jy * 2) / h; const Vw = m4.se(o, k.m, [0, 1, 0]); return { o, r, V: Vw, VP: m4.mul(P, Vw) }; };
    S.punkt = (p, M = S.sista || S.matris()) => { const m = M.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5, w]; };
    const scen = (till, M) => { const s = S.st, b = canvas.width, h = canvas.height; gl.bindFramebuffer(gl.FRAMEBUFFER, till); gl.viewport(0, 0, b, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const c = S.bg.map((x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const oppen = [0, 1, 2].map((i) => s.sol[i] * SOL[1] + s.himmel[i] + s.mane[i] * 0.8), L = S.visa.map((nr) => S.planer[nr]).filter(Boolean);
      L.forEach((p, i) => { const o = [M.o[0], M.o[1] - p.y, M.o[2]], lg = new Float32Array(99); p.nu.forEach((f, q) => lg.set(f.map((x) => x * 1.15), (q + 1) * 3)); const u = { uVP: M.VP, uY: p.y, uDag: p.ljus.dag, uStuds: p.ljus.studs, uLampa: p.ljus.lampa, uStr: str, uKl: kl, uLg: lg, uOga: o, uSolR: SOL, uSol: s.sol, uSky: s.himmel, uMane: s.mane, uStudsK: s.studs, uMark: s.mark, uBg: S.bg, uOppen: oppen, uMitt: [(p.box[0][0] + p.box[1][0]) / 2, (p.box[0][2] + p.box[1][2]) / 2], uExp: s.exp, uTon: s.ton, uRum: p === S.rumPlan ? S.rum : [0, 0, 0, 0], uRumF: S.rumF };
        pr.hus.kor(u); gl.bindVertexArray(p.b.va); gl.drawArrays(gl.TRIANGLES, 0, i === 0 && p.y < 0.01 ? p.b.n : p.utanMark); });
      gl.enable(gl.BLEND); gl.depthMask(false); L.forEach((p) => { if (!p.gb) return; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); pr.glas.kor({ uVP: M.VP, uY: p.y, uOga: [M.o[0], M.o[1] - p.y, M.o[2]], uSky: s.himmel, uSol: s.sol, uSolR: SOL, uGlod: [0, 0, 0], uExp: s.exp }); gl.bindVertexArray(p.gb.va); gl.drawArrays(gl.TRIANGLES, 0, p.gb.n); });
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(g.tom); const hr = [M.V[0], M.V[4], M.V[8]], up = [M.V[1], M.V[5], M.V[9]], mot = [M.V[2], M.V[6], M.V[10]]; L.forEach((p) => p.lampor.forEach((l, i) => { const f = p.nu[i], m = Math.max(...f); if (m < 0.01) return; pr.glod.kor({ uVP: M.VP, uH: hr, uU: up, uMot: mot, uP: [l.p[0], l.p[1] + p.y, l.p[2], 0.34 + 0.5 * Math.sqrt(m)], uF: f.map((x) => x * (S.stMal === 'kvall' ? 0.5 : 0.2)) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); })); gl.depthMask(true); gl.disable(gl.BLEND); };
    // Stillbild: flera lätt förskjutna bilder läggs ihop till en helt slät
    let buf = null; const buffert = () => { const b = canvas.width, h = canvas.height; if (buf && buf.b === b && buf.h === h) return buf; if (buf) { buf.a.bort(); buf.s.bort(); gl.deleteRenderbuffer(buf.d); gl.deleteFramebuffer(buf.fa); gl.deleteFramebuffer(buf.fs); } const a = g.bild(b, h, 'rgba8'), s = g.bild(b, h, 'rgba16f'), d = gl.createRenderbuffer(), fa = g.mal(), fs = g.mal(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, b, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fa); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); gl.bindFramebuffer(gl.FRAMEBUFFER, fs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0); return (buf = { b, h, a, s, d, fa, fs }); };
    const still = () => { const B = buffert(), i = S.n++; scen(B.fa, S.matris(halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5)); gl.bindFramebuffer(gl.FRAMEBUFFER, B.fs); gl.disable(gl.DEPTH_TEST); if (!i) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); g.hel(pr.visa, { uA: B.a, uK: 1 }); gl.disable(gl.BLEND); if (i >= 3) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, B.b, B.h); g.hel(pr.visa, { uA: B.s, uK: 1 / S.n }); } gl.enable(gl.DEPTH_TEST); };
    const mot = (a, b, k) => { let d = 0; for (const n of ['az', 'pol', 'd', 'sx', 'sy']) { const q = b[n] - a[n]; a[n] += q * k; d = Math.max(d, Math.abs(q) * (n === 'd' ? 0.05 : 1)); } for (let i = 0; i < 3; i++) { const q = b.m[i] - a.m[i]; a.m[i] += q * k; d = Math.max(d, Math.abs(q) * 0.1); } if (d < 2e-4) { Object.assign(a, { ...b, m: [...b.m] }); return false; } return true; };
    let raf = 0, forra = 0, dod = false; S.vack = () => { if (!raf && !dod) raf = requestAnimationFrame(slag); }; S.ny = () => { S.n = 0; S.smutsig = true; S.vack(); };
    const narma = (a, b, k) => { let d = 0; for (let i = 0; i < a.length; i++) { const q = b[i] - a[i]; a[i] += q * k; d = Math.max(d, Math.abs(q)); } if (d < 0.002) { for (let i = 0; i < a.length; i++) a[i] = b[i]; return d > 0; } return true; };
    const slag = (t) => { raf = 0; if (dod) return; if (!canvas.isConnected) { S.bort(); return; } const dt = Math.min(0.05, (t - forra) / 1000 || 0.016); forra = t; let ror = S.smutsig; S.smutsig = false;
      if (S.fore) ror = S.fore(dt) || ror; if (mot(S.kam, S.mal, 1 - Math.exp(-dt * (S.tag || 9)))) ror = true;
      const sm = STAMNING[S.stMal]; for (const n of ['sol', 'himmel', 'mane', 'studs', 'mark']) { S.st[n] = [...S.st[n]]; if (narma(S.st[n], sm[n], 1 - Math.exp(-dt * 5))) ror = true; } for (const n of ['exp', 'ton']) { const a = [S.st[n]]; if (narma(a, [sm[n]], 1 - Math.exp(-dt * 5))) ror = true; S.st[n] = a[0]; } if (S.bgMal && narma(S.bg, S.bgMal, 1 - Math.exp(-dt * 6))) ror = true; if (narma(S.rumF, S.rumFMal || [0, 0, 0], 1 - Math.exp(-dt * 10))) ror = true;
      for (const nr of S.visa) { const p = S.planer[nr]; if (!p) continue; let b = false; p.nu.forEach((f, i) => { if (narma(f, p.ljus.bakad.has(i) ? p.till[i] : [0, 0, 0], 1 - Math.exp(-dt * 7))) b = true; }); if (b || p.ljus.andrad) { p.ljus.andrad = false; p.ljus.blanda(p.nu); ror = true; } const ym = p.yMal || 0; if (Math.abs(p.y - ym) > 0.002) { p.y += (ym - p.y) * (1 - Math.exp(-dt * 7)); ror = true; } else p.y = ym; }
      if (S.klar) { if (ror) { S.n = 0; scen(null, (S.sista = S.matris())); } else if (S.n < S.N) { for (let i = 0; i < (jobb.length ? 1 : 2) && S.n < S.N; i++) still(); } } const arb = arbeta(); if (S.efterBild) S.efterBild(ror);
      if (ror || arb || (S.klar && S.n < S.N) || S.fart) S.vack(); };
    S.storlek = (b, h, dpr) => { S.dpr = dpr; const B = Math.max(2, Math.round(b * dpr)), H = Math.max(2, Math.round(h * dpr)); if (canvas.width !== B || canvas.height !== H) { canvas.width = B; canvas.height = H; S.ny(); } };
    // Rummar in en låda i den fria ytan: f = [vänster, uppe, höger, nere] i andelar av bilden
    S.ramaIn = (box, az, pol, f = [0, 0, 1, 1]) => { const asp = canvas.width / canvas.height, t = Math.tan(S.fov / 2), r = [Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)], m = [0, 1, 2].map((i) => (box[0][i] + box[1][i]) / 2), Vw = m4.se(v3.add(m, r), m, [0, 1, 0]), P = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const q = [box[i & 1][0] - m[0], box[(i >> 1) & 1][1] - m[1], box[i >> 2][2] - m[2]]; return [0, 1, 2].map((k) => Vw[k] * q[0] + Vw[4 + k] * q[1] + Vw[8 + k] * q[2]); });
      const bf = f[2] - f[0], hf = f[3] - f[1]; let lag = 2, hog = 90, ut; for (let i = 0; i < 30; i++) { const d = (lag + hog) / 2; let a = 9, b = -9, c = 9, e = -9; for (const q of P) { const z = d - q[2]; if (z < 0.5) { a = -99; break; } const x = q[0] / (z * t * asp), y = q[1] / (z * t); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); } if (a > -50 && (b - a) / 2 <= bf && (e - c) / 2 <= hf) { hog = d; ut = { d, x: (a + b) / 2, y: (c + e) / 2 }; } else lag = d; } return { az, pol, d: ut.d, m, sx: f[0] + f[2] - 1 - ut.x, sy: 1 - (f[1] + f[3]) - ut.y }; };
    // Vad finns under fingret? Närmaste yta längs synlinjen
    S.traff = (x, y) => { const M = S.matris(), k = S.kam, t = Math.tan(S.fov / 2), nx = (x * 2 - 1 - k.sx) * t * (canvas.width / canvas.height), ny = (1 - y * 2 - k.sy) * t, d = v3.enh([0, 1, 2].map((i) => M.V[i * 4] * nx + M.V[i * 4 + 1] * ny - M.V[i * 4 + 2])); let b = null; for (const nr of S.visa) { const p = S.planer[nr], D = p.data, o = [M.o[0], M.o[1] - p.y, M.o[2]]; for (let i = 0; i < p.utanMark * 12; i += 36) { const e1x = D[i + 12] - D[i], e1y = D[i + 13] - D[i + 1], e1z = D[i + 14] - D[i + 2], e2x = D[i + 24] - D[i], e2y = D[i + 25] - D[i + 1], e2z = D[i + 26] - D[i + 2], px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, dt = e1x * px + e1y * py + e1z * pz; if (dt > -1e-9 && dt < 1e-9) continue; const q = 1 / dt, tx = o[0] - D[i], ty = o[1] - D[i + 1], tz = o[2] - D[i + 2], u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * q; if (v < 0 || u + v > 1) continue; const s = (e2x * qx + e2y * qy + e2z * qz) * q; if (s > 0.05 && (!b || s < b.s)) b = { s, nr, p: v3.add(o, v3.gg(d, s)), kl: KLASS[Math.floor(D[i + 10])], lampa: KLASS[Math.floor(D[i + 10])] === 'L' ? Math.round(D[i + 11]) - 1 : -1 }; } } return b; };
    S.bort = () => { if (dod) return; dod = true; cancelAnimationFrame(raf); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    return S;
  };

  return { VERSION: VER, Scen, lasGlb, packaUpp, delaUpp, byggPlan, KLASS, MATR, STAMNING };
})();
window.AuraKarta = AURA_KARTA;
return true;
