/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · 3D-kartan
   Visar hemmet i 3D med riktiga material och riktigt ljus. Modellen, rummen och
   enheterna ligger i dashboarden i Home Assistant; här finns bara motorn.
   Mount: custom:button-card → window.AuraKarta.render(kort, hass, variabler)
   ═══════════════════════════════════════════════════════════════════════════ */
const AURA_KARTA = (() => {
  const VER = '1.1.2', W = window, RYMD = typeof AURA_RYMD === 'string' && AURA_RYMD ? '-' + AURA_RYMD : '';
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
    const gd = new Float32Array(glas.length * 36); o = 0; for (const t of glas) { const n = v3.enh(v3.kryss(v3.sub(t[1], t[0]), v3.sub(t[2], t[0]))), sid = [0, 1, 2].map((i) => v3.sub(t[(i + 1) % 3], t[i])), yt = Math.hypot(...v3.kryss(sid[0], sid[1])), kant = yt / Math.max(...sid.map((s) => Math.hypot(...s))) < 0.045 ? 1 : 0; for (const p of t) { gd.set([p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, 0, 0, 0, kant], o); o += 12; } }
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
        grp.forEach(([, d, w], k) => { const VP = rakt(d); M.set(VP, k * 16); D.set(d, k * 3); Vk.set(w, k * 4); w.forEach((x, q) => (summa[q] += x)); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, djup.t, 0, k); gl.clear(gl.DEPTH_BUFFER_BIT); pr.djup.kor({ uVP: VP }); gl.drawArrays(gl.TRIANGLES, 0, plan.skugga); });
        mal(ack, S); lage(0, 1); pr.sol.kor({ uS: djup, uM: M, uD: D, uV: Vk }); yta(); L.andel = (i + 4) / lista.length * 0.75; if (i === 24 || (i && i % 96 === 0)) { klar(ack, dag, S, sk()); L.andrad = true; } yield; }
      klar(ack, dag, S, sk()); L.andrad = true; yield;
      // Studsarna: upplysta golv, väggar och mark lyser i sin tur på allt runt omkring
      const nP = val.latt ? 72 : 176, P = punkter(nP, (y) => y.ax !== 3), q = sk(), E = avlas(ack, P, 1).map((e) => e[0] * q[0] * 1.15 + e[1] * q[1] * 0.95), a1 = g.bild(s2, s2, 'rgba16f'); tomd(a1, s2); let a2 = a1;
      for (let i = 0; i < P.length; i++) { const o = P[(i * 37) % P.length], e = E[(i * 37) % P.length]; if (e > 0.02) punkt(o.p, o.n, o.farg.map((c) => (c * e * o.A) / Math.PI).concat(0), a2, s2, plan.skugga); L.andel = 0.75 + (i / P.length) * 0.25; if (i % 4 === 3) yield; }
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
  const MATR = { g: ['#A39E94', 0.05], e: ['#B29672', 0.3], k: ['#D3CDC3', 0.42], t: ['#A8896C', 0.16], l: ['#F4F2ED', 0.3], a: ['#3B3D41', 0.45], v: ['#EBE7E0', 0.04], m: ['#D9D2C8', 0], w: ['#B5977A', 0.3], f: ['#E1DACF', 0], s: ['#F3F1EC', 0.34], b: ['#0E0F11', 0.95], d: ['#2C2D30', 0.3], i: ['#A7A9AB', 0.9], c: ['#F5F3EE', 0.7], o: ['#B08D4C', 0.75], p: ['#B5683E', 0.1], z: ['#5A4630', 0.05], y: ['#55793F', 0.22], L: ['#F7F3EA', 0.25], G: ['#A0AE9C', 0], B: ['#D2B39A', 0], W: ['#F3F1EC', 0], T: ['#C2AE97', 0], h: ['#AF9A7E', 0], M: ['#CFCDC8', 0] };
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
uniform vec3 uOga;uniform vec3 uSolR;uniform vec3 uSol;uniform vec3 uSky;uniform vec3 uMane;uniform vec3 uStudsK;uniform vec3 uMark;uniform vec3 uBg;uniform vec3 uOppen;uniform vec2 uMitt;uniform float uExp;uniform float uTon;uniform vec4 uRum[3];uniform vec3 uRumF;uniform float uUte;
${TON}
float h1(float n){return fract(sin(n*91.3458)*47453.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(41.37,289.13)))*43758.5453);}
float linje(float d,float g,float w){return clamp((g+.5*w-d)/max(w,1e-5),0.,1.)*min(1.,2.*g/max(w,1e-5));}
vec3 tra(vec3 f,vec2 u,vec2 dx,vec2 dy,float sl,float k){vec2 o=vec2(h1(sl+.1),h1(sl+.7))*7.;vec2 s=vec2(.62,1.55);vec4 t=textureGrad(uStr,u*s+o,dx*s,dy*s);float a=(t.g-.5)*.3+(t.r-.5)*.34;return f*(1.+a*k)*mix(vec3(1.),vec3(1.03,.985,.93),clamp(-a*k*2.2,0.,1.));}
void main(){int k=int(vM);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(uOga-vP),f=uKl[k].rgb;float gl=uKl[k].a,kant=1.,skrov=.5;vec2 dx=dFdx(vU),dy=dFdy(vU);vec2 w=abs(dx)+abs(dy);vec3 bula=vec3(0.);
if(k==1){const float B=.0735,L=.49;float r=floor(vU.y/B),x=vU.x+.11,q=floor(x/L),id=h2(vec2(r,q));float fy=fract(vU.y/B),fx=fract(x/L);float s=max(linje(min(fy,1.-fy)*B,.0012,w.y),linje(min(fx,1.-fx)*L,.0015,w.x));f=tra(f,vU,dx,dy,id*17.+r,.85);f*=mix(.87,1.09,id)*mix(vec3(1.),vec3(1.02,.99,.95),h1(id*9.));f*=1.-.6*s;gl*=1.-s;}
else if(k==3){const float B=.142,L=2.19;float q=floor((vU.x+.02)/L),fx=fract((vU.x+.02)/L),r=floor(vU.y/B),id=h2(vec2(r,q+3.)),fy=fract(vU.y/B),d=min(fy,1.-fy)*B;float s=max(linje(d,.0052,w.y),linje(min(fx,1.-fx)*L,.0045,w.x));f=tra(f,vU,dx,dy,id*9.+r*3.1,.95)*mix(.9,1.08,id);f*=1.-.8*s;gl*=1.-s;}
else if(k==2){const float B=.3;vec2 q=vU/B,c=floor(q),e=fract(q);e=min(e,1.-e)*B;float s=max(linje(e.x,.0026,w.x),linje(e.y,.0026,w.y));vec4 t=texture(uStr,vU*.7+h2(c)*3.);f*=mix(.965,1.035,h2(c))*(1.+(t.a-.5)*.1);f=mix(f,f*.6,s);gl*=1.-s;}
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
if(uUte<.999||uRumF.r>0.){float i=0.;for(int q=0;q<3;q++)if(uRum[q].z>uRum[q].x){vec2 m=max(uRum[q].xy-vP.xz,vP.xz-uRum[q].zw);i=max(i,1.-smoothstep(-.01,.11,max(m.x,m.y)));}c=c*mix(uUte,1.,i)+f*uRumF*i;}
c=ton(c*uExp);ut=vec4(srgb(c)+(brus(gl_FragCoord.xy)-.5)/255.,1.);}`;
  const GLASFS = `in vec3 vP;in vec3 vN;in vec2 vU;in vec2 vL;flat in float vM;flat in float vR;uniform vec3 uOga;uniform vec3 uSky;uniform vec3 uSol;uniform vec3 uSolR;uniform vec3 uGlod;uniform float uExp;out vec4 ut;${TON}
void main(){vec3 n=normalize(vN),v=normalize(uOga-vP);if(dot(n,v)<0.)n=-n;float nv=dot(n,v),F=.05+.95*pow(1.-nv,5.);vec3 r=reflect(-v,n);vec3 e=uSky*mix(.55,1.1,smoothstep(-.3,.6,r.y))+uSol*pow(max(dot(r,uSolR),0.),40.)*2.5;float a=clamp(.075+F*.75,0.,.8);vec3 c=mix(vec3(.72,.84,.88)*uSky*.55,e,clamp(F*3.,0.,1.))+uGlod;if(vR>.5){c=vec3(.5,.72,.66)*(uSky*1.25+uSol*.35);a=.82;}ut=vec4(srgb(ton(c*uExp)),a);}`;
  const GLODVS = 'uniform mat4 uVP;uniform vec3 uH;uniform vec3 uU;uniform vec4 uP;uniform vec3 uMot;out vec2 vQ;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;gl_Position=uVP*vec4(uP.xyz+uMot*.16+(uH*q.x+uU*q.y)*uP.w,1.);}';
  const GLODFS = 'in vec2 vQ;uniform vec3 uF;out vec4 ut;void main(){float r=length(vQ),a=exp(-r*r*5.5)*.55+exp(-r*r*26.)*.5;a*=smoothstep(1.,.55,r);ut=vec4(uF*a,0.);}';
  const VISAFS = 'uniform sampler2D uA;uniform float uK;in vec2 vU;out vec4 ut;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){ut=vec4(texture(uA,vU).rgb*uK+(h(gl_FragCoord.xy)-.5)/255.,1.);}';

  // ── Scenen: kamera, ritning och allt som rör sig. Ritar bara när något händer ──
  const STAMNING = {
    dag: { sol: [1.0, 0.93, 0.82], himmel: [0.86, 0.89, 0.93], mane: [0.05, 0.055, 0.065], studs: [1.55, 1.55, 1.55], mark: [0.55, 0.53, 0.5], exp: 0.86, ton: 1 },
    kvall: { sol: [0.0, 0.0, 0.0], himmel: [0.066, 0.08, 0.118], mane: [0.092, 0.115, 0.172], studs: [0.075, 0.09, 0.132], mark: [0.04, 0.047, 0.068], exp: 1.12, ton: 1 },
  };
  // Kameran kretsar runt en punkt: k = { az, pol, d, m, sx, sy } (vinkel, lutning, avstånd, mitt, förskjutning på skärmen)
  const kameraM = (k, fov, b, h, jx = 0, jy = 0) => { const r = [Math.sin(k.pol) * Math.sin(k.az), Math.cos(k.pol), Math.sin(k.pol) * Math.cos(k.az)], o = v3.add(k.m, v3.gg(r, k.d)), P = m4.persp(fov, b / h, Math.max(0.1, k.d - 16), k.d + 30); P[8] = -k.sx - (jx * 2) / b; P[9] = -k.sy - (jy * 2) / h; const V = m4.se(o, k.m, [0, 1, 0]); return { o, r, V, VP: m4.mul(P, V) }; };
  const tillSkarm = (M, p) => { const m = M.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5, w]; };
  // Synlinjen genom en punkt på skärmen (0–1)
  const stralen = (k, fov, asp, M, x, y) => { const t = Math.tan(fov / 2), nx = (x * 2 - 1 - k.sx) * t * asp, ny = (1 - y * 2 - k.sy) * t; return v3.enh([0, 1, 2].map((i) => M.V[i * 4] * nx + M.V[i * 4 + 1] * ny - M.V[i * 4 + 2])); };
  // Rummar in en låda i den fria ytan: f = [vänster, uppe, höger, nere] i andelar av bilden
  const ramaIn = (box, az, pol, f, fov, asp) => { const t = Math.tan(fov / 2), r = [Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)], m = [0, 1, 2].map((i) => (box[0][i] + box[1][i]) / 2), V = m4.se(v3.add(m, r), m, [0, 1, 0]), P = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const q = [box[i & 1][0] - m[0], box[(i >> 1) & 1][1] - m[1], box[i >> 2][2] - m[2]]; return [0, 1, 2].map((k) => V[k] * q[0] + V[4 + k] * q[1] + V[8 + k] * q[2]); });
    const bf = Math.max(0.05, f[2] - f[0]), hf = Math.max(0.05, f[3] - f[1]); let lag = 2, hog = 90, ut = { d: 90, x: 0, y: 0 }; for (let i = 0; i < 30; i++) { const d = (lag + hog) / 2; let a = 9, b = -9, c = 9, e = -9; for (const q of P) { const z = d - q[2]; if (z < 0.5) { a = -99; break; } const x = q[0] / (z * t * asp), y = q[1] / (z * t); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); } if (a > -50 && (b - a) / 2 <= bf && (e - c) / 2 <= hf) { hog = d; ut = { d, x: (a + b) / 2, y: (c + e) / 2 }; } else lag = d; } return { az, pol, d: ut.d, m, sx: f[0] + f[2] - 1 - ut.x, sy: 1 - (f[1] + f[3]) - ut.y }; };
  const Scen = (canvas, val = {}) => {
    const g = Gl(canvas), gl = g.gl, pr = { str: g.program(HELVS, STRFS), hus: g.program(HUSVS, HUSFS), glas: g.program(HUSVS, GLASFS), glod: g.program(GLODVS, GLODFS), visa: g.program(HELVS, VISAFS) }, SOL = v3.enh(val.sol || [-0.46, 1.05, 0.4]);
    const str = g.bild(1024, 1024, 'rgba8', { mip: 11, upprepa: 1 }), fb = g.mal(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, str.t, 0); gl.viewport(0, 0, 1024, 1024); gl.disable(gl.DEPTH_TEST); g.hel(pr.str, {}); gl.bindTexture(gl.TEXTURE_2D, str.t); gl.generateMipmap(gl.TEXTURE_2D);
    const kl = new Float32Array(26 * 4); [...KLASS].forEach((k, i) => kl.set([...rgb(MATR[k][0]), MATR[k][1]], i * 4));
    const S = { g, planer: {}, visa: [], st: { ...STAMNING.dag }, natt: 0, nattNu: 0, bg: [0.8, 0.78, 0.75], bgDag: [0.8, 0.78, 0.75], bgKvall: [0.008, 0.008, 0.011], kam: { az: -0.2, pol: 0.62, d: 20, m: [0, 0.3, 0], sx: 0, sy: 0 }, mal: null, fart: null, fov: (30 * Math.PI) / 180, n: 0, N: val.latt ? 8 : 24, dpr: 1, rum: new Float32Array(12), rumPlan: null, rumF: [0, 0, 0], ute: [1], uteMal: [1] };
    S.mal = { ...S.kam, m: [...S.kam.m] };
    S.plan = (nr, noder, recept, lampor) => { const p = byggPlan(noder, recept, lampor, val.latt ? 1024 : Math.min(2048, g.max)), b = g.buffert(p.data), gb = p.glas.length ? g.buffert(p.glas) : null; p.b = b; p.gb = gb; p.ljus = Ljus(g, p, { latt: val.latt, va: b.va, sol: SOL }); p.nu = p.lampor.map(() => [0, 0, 0]); p.till = p.lampor.map(() => [0, 0, 0]); p.y = 0; p.studsNu = 0; S.planer[nr] = p; return p; };
    // Beräkningen delas upp så att sidan aldrig fryser
    // Det som syns räknas först, sedan resten i bakgrunden
    const jobb = []; let takt = 2, vakt = null; S.rakna = (gen, plan = 0, pri = 0) => { jobb.push({ gen, plan, pri }); S.vack(); };
    const nasta = () => { let b = 0, bv = 1e9; jobb.forEach((j, i) => { const v = (S.visa.includes(j.plan) ? 0 : 100) + j.pri; if (v < bv) { bv = v; b = i; } }); return b; };
    const arbeta = () => { if (!jobb.length) return false; if (vakt) { const r = gl.clientWaitSync(vakt, 0, 0); if (r === gl.TIMEOUT_EXPIRED) { takt = Math.max(1, takt * 0.7); return true; } gl.deleteSync(vakt); vakt = null; takt = Math.min(val.latt ? 8 : 24, takt * 1.25 + 0.2); } const t0 = performance.now(); for (let i = 0; i < takt && jobb.length; i++) { const n = nasta(), r = jobb[n].gen.next(); if (r.done) jobb.splice(n, 1); if (performance.now() - t0 > 22) break; } vakt = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return true; };
    S.arbetar = () => jobb.length > 0;
    S.matris = (jx = 0, jy = 0) => kameraM(S.kam, S.fov, canvas.width, canvas.height, jx, jy);
    S.punkt = (p, M = S.sista || S.matris()) => tillSkarm(M, p);
    const ingaRum = new Float32Array(12);
    const scen = (till, M) => { const s = S.st, b = canvas.width, h = canvas.height; gl.bindFramebuffer(gl.FRAMEBUFFER, till); gl.viewport(0, 0, b, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const c = S.bg.map((x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const oppen = [0, 1, 2].map((i) => s.sol[i] * SOL[1] + s.himmel[i] + s.mane[i] * 0.8), L = S.visa.map((nr) => S.planer[nr]).filter(Boolean);
      L.forEach((p, i) => { const o = [M.o[0], M.o[1] - p.y, M.o[2]], lg = new Float32Array(99); p.nu.forEach((f, q) => lg.set(f.map((x) => x * 1.15), (q + 1) * 3)); const u = { uVP: M.VP, uY: p.y, uDag: p.ljus.dag, uStuds: p.ljus.studs, uLampa: p.ljus.lampa, uStr: str, uKl: kl, uLg: lg, uOga: o, uSolR: SOL, uSol: s.sol, uSky: s.himmel, uMane: s.mane, uStudsK: s.studs.map((x) => x * p.studsNu), uMark: s.mark, uBg: S.bg, uOppen: oppen, uMitt: [(p.box[0][0] + p.box[1][0]) / 2, (p.box[0][2] + p.box[1][2]) / 2], uExp: s.exp, uTon: s.ton, uRum: p === S.rumPlan ? S.rum : ingaRum, uRumF: S.rumF, uUte: S.ute[0] };
        pr.hus.kor(u); gl.bindVertexArray(p.b.va); gl.drawArrays(gl.TRIANGLES, 0, i === 0 && p.y < 0.01 ? p.b.n : p.utanMark); });
      gl.enable(gl.BLEND); gl.depthMask(false); L.forEach((p) => { if (!p.gb) return; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); pr.glas.kor({ uVP: M.VP, uY: p.y, uOga: [M.o[0], M.o[1] - p.y, M.o[2]], uSky: s.himmel, uSol: s.sol, uSolR: SOL, uGlod: [0, 0, 0], uExp: s.exp }); gl.bindVertexArray(p.gb.va); gl.drawArrays(gl.TRIANGLES, 0, p.gb.n); });
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(g.tom); const hr = [M.V[0], M.V[4], M.V[8]], up = [M.V[1], M.V[5], M.V[9]], mot = [M.V[2], M.V[6], M.V[10]]; L.forEach((p) => p.lampor.forEach((l, i) => { const f = p.nu[i], m = Math.max(...f); if (m < 0.01) return; pr.glod.kor({ uVP: M.VP, uH: hr, uU: up, uMot: mot, uP: [l.p[0], l.p[1] + p.y, l.p[2], 0.34 + 0.5 * Math.sqrt(m)], uF: f.map((x) => x * lerp(0.2, 0.5, S.nattNu)) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); })); gl.depthMask(true); gl.disable(gl.BLEND); };
    // Stillbild: flera lätt förskjutna bilder läggs ihop till en helt slät
    let buf = null; const buffert = () => { const b = canvas.width, h = canvas.height; if (buf && buf.b === b && buf.h === h) return buf; if (buf) { buf.a.bort(); buf.s.bort(); gl.deleteRenderbuffer(buf.d); gl.deleteFramebuffer(buf.fa); gl.deleteFramebuffer(buf.fs); } const a = g.bild(b, h, 'rgba8'), s = g.bild(b, h, 'rgba16f'), d = gl.createRenderbuffer(), fa = g.mal(), fs = g.mal(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, b, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fa); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); gl.bindFramebuffer(gl.FRAMEBUFFER, fs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0); return (buf = { b, h, a, s, d, fa, fs }); };
    const still = () => { const B = buffert(), i = S.n++; scen(B.fa, S.matris(halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5)); gl.bindFramebuffer(gl.FRAMEBUFFER, B.fs); gl.disable(gl.DEPTH_TEST); if (!i) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); g.hel(pr.visa, { uA: B.a, uK: 1 }); gl.disable(gl.BLEND); if (i >= 3) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, B.b, B.h); g.hel(pr.visa, { uA: B.s, uK: 1 / S.n }); } gl.enable(gl.DEPTH_TEST); };
    const mot = (a, b, k) => { let d = 0; for (const n of ['az', 'pol', 'd', 'sx', 'sy']) { const q = b[n] - a[n]; a[n] += q * k; d = Math.max(d, Math.abs(q) * (n === 'd' ? 0.05 : 1)); } for (let i = 0; i < 3; i++) { const q = b.m[i] - a.m[i]; a.m[i] += q * k; d = Math.max(d, Math.abs(q) * 0.1); } if (d < 2e-4) { Object.assign(a, { ...b, m: [...b.m] }); return false; } return true; };
    let raf = 0, forra = 0, dod = false; S.vack = () => { if (!raf && !dod) raf = requestAnimationFrame(slag); }; S.ny = () => { S.n = 0; S.smutsig = true; S.vack(); };
    const narma = (a, b, k) => { let d = 0; for (let i = 0; i < a.length; i++) { const q = b[i] - a[i]; a[i] += q * k; d = Math.max(d, Math.abs(q)); } if (d < 0.002) { for (let i = 0; i < a.length; i++) a[i] = b[i]; return d > 0; } return true; };
    // Mellan dag och kväll: ljuset sjunker mjukt och solen blir varmare på vägen ner
    const stam = () => { const e = S.nattNu, A = STAMNING.dag, B = STAMNING.kvall, sk = 4 * e * (1 - e); for (const n of ['himmel', 'mane', 'studs', 'mark']) S.st[n] = A[n].map((x, i) => x ** (1 - e) * B[n][i] ** e); S.st.sol = A.sol.map((x, i) => x * (1 - e) ** 1.7 * (1 - sk * [0, 0.2, 0.42][i])); S.st.exp = lerp(A.exp, B.exp, e); S.st.ton = lerp(A.ton, B.ton, e); const b = mjuk((e - 0.1) / 0.5); S.bg = S.bgDag.map((x, i) => x ** (1 - b) * S.bgKvall[i] ** b); };
    S.stamma = () => { S.nyStam = true; S.vack(); };
    // Långsamma grafikkort: färre bildpunkter medan bilden rör sig, full skärpa så fort den står still
    let matt = [2, 2, 1], skala = 1, medel = 16, antal = 0, rorde = false; const satt = (k) => { const B = Math.max(2, Math.round(matt[0] * matt[2] * k)), H = Math.max(2, Math.round(matt[1] * matt[2] * k)); if (canvas.width === B && canvas.height === H) return false; canvas.width = B; canvas.height = H; return true; };
    const slag = (t) => { raf = 0; if (dod) return; if (!canvas.isConnected) return; const gick = t - forra, dt = Math.min(0.05, gick / 1000 || 0.016); forra = t; let ror = S.smutsig; S.smutsig = false;
      if (S.fore) ror = S.fore(dt) || ror; if (mot(S.kam, S.mal, 1 - Math.exp(-dt * (S.tag || 9)))) ror = true;
      const nn = [S.nattNu]; if (narma(nn, [S.natt], 1 - Math.exp(-dt * 4)) || S.nyStam) { S.nattNu = nn[0]; S.nyStam = false; stam(); ror = true; } if (narma(S.ute, S.uteMal, 1 - Math.exp(-dt * 7))) ror = true; if (narma(S.rumF, S.rumFMal || [0, 0, 0], 1 - Math.exp(-dt * 10))) ror = true;
      for (const nr of S.visa) { const p = S.planer[nr]; if (!p) continue; let b = false; p.nu.forEach((f, i) => { if (narma(f, p.ljus.bakad.has(i) ? p.till[i] : [0, 0, 0], 1 - Math.exp(-dt * 7))) b = true; }); if (b || p.ljus.andrad) { p.ljus.andrad = false; p.ljus.blanda(p.nu); ror = true; } if (p.ljus.klart && p.studsNu < 1) { p.studsNu = Math.min(1, p.studsNu + dt * 2.6); ror = true; } const ym = p.yMal || 0; if (Math.abs(p.y - ym) > 0.002) { p.y += (ym - p.y) * (1 - Math.exp(-dt * 7)); ror = true; } else p.y = ym; }
      if (ror && rorde && gick < 900) { medel += (gick - medel) * 0.12; if (++antal > 12 && medel > 40 && skala > 0.5) { skala = Math.max(0.5, skala * 0.78); antal = 0; medel = 30; } } rorde = ror; S.skala = skala;
      if (S.klar) { if (satt(ror ? skala : 1)) ror = true; if (ror) { S.n = 0; scen(null, (S.sista = S.matris())); } else if (S.n < S.N) { for (let i = 0; i < (jobb.length ? 1 : 2) && S.n < S.N; i++) still(); } } const arb = arbeta(); if (S.efterBild) S.efterBild(ror);
      if (ror || arb || (S.klar && S.n < S.N) || S.fart) S.vack(); };
    S.storlek = (b, h, dpr) => { S.dpr = dpr; matt = [b, h, dpr]; if (satt(1)) S.ny(); };
    S.ritaNu = () => scen(null, S.sista || S.matris());
    S.ramaIn = (box, az, pol, f = [0, 0, 1, 1]) => ramaIn(box, az, pol, f, S.fov, canvas.width / canvas.height);
    // Vad finns under fingret? Närmaste yta längs synlinjen
    S.traff = (x, y) => { const M = S.matris(), d = stralen(S.kam, S.fov, canvas.width / canvas.height, M, x, y); let b = null; for (const nr of S.visa) { const p = S.planer[nr], D = p.data, o = [M.o[0], M.o[1] - p.y, M.o[2]]; for (let i = 0; i < p.utanMark * 12; i += 36) { const e1x = D[i + 12] - D[i], e1y = D[i + 13] - D[i + 1], e1z = D[i + 14] - D[i + 2], e2x = D[i + 24] - D[i], e2y = D[i + 25] - D[i + 1], e2z = D[i + 26] - D[i + 2], px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, dt = e1x * px + e1y * py + e1z * pz; if (dt > -1e-9 && dt < 1e-9) continue; const q = 1 / dt, tx = o[0] - D[i], ty = o[1] - D[i + 1], tz = o[2] - D[i + 2], u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * q; if (v < 0 || u + v > 1) continue; const s = (e2x * qx + e2y * qy + e2z * qz) * q; if (s > 0.05 && (!b || s < b.s)) b = { s, nr, p: v3.add(o, v3.gg(d, s)), kl: KLASS[Math.floor(D[i + 10])], lampa: KLASS[Math.floor(D[i + 10])] === 'L' ? Math.round(D[i + 11]) - 1 : -1 }; } } return b; };
    S.bort = () => { if (dod) return; dod = true; cancelAnimationFrame(raf); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    return S;
  };

  // ── Färger, form och typsnitt: samma val som i Anpassa Aura ──
/* ── STIL: början (ändra i stil.js, kör sedan node scripts/bygg-stil.mjs) ── */
const STIL = (() => {
  const VERSION = 4;
  // Testversionen av Aura får ett eget utrymme (AURA_RYMD), så att den aldrig rör den riktiga
  const RYMD = typeof AURA_RYMD === 'string' && AURA_RYMD ? '-' + AURA_RYMD : '';
  const NYCKEL = 'aura' + RYMD;
  const klamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = (v) => (Math.round(v * 10) / 10).toString();

  // ───────────── Färgräkning ─────────────
  const HEX = /^#[0-9a-f]{6}$/i;
  const delar = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tillHex = (r, g, b) => '#' + [r, g, b].map((v) => klamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  const lyster = (h) => { const [r, g, b] = delar(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const kontrast = (a, b) => { const x = lyster(a), y = lyster(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // OKLCH: ljushet, mättnad och kulör så som ögat ser dem
  const tillOk = (h) => {
    const [r, g, b] = delar(h).map(lin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  };
  const rakOk = (L, C, H) => {
    const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  };
  // Går färgen inte att visa på skärmen sänks mättnaden tills den gör det
  const franOk = (L, C, H) => { let c = Math.max(0, C), v = rakOk(L, c, H); for (let i = 0; i < 40 && v.some((x) => x < -0.0008 || x > 1.0008); i++) { c *= 0.92; v = rakOk(L, c, H); } return tillHex(...v.map((x) => gam(klamp(x, 0, 1)))); };
  const blanda = (a, b, t) => { const x = delar(a), y = delar(b); return tillHex(...x.map((v, i) => v + (y[i] - v) * t)); };
  const genom = (h, a) => `rgba(${delar(h).join(',')},${a})`;
  const blackPa = (h) => (kontrast(h, '#FFFFFF') >= 3.9 ? '#FFFFFF' : franOk(0.2, Math.min(0.03, tillOk(h)[1] * 0.3), tillOk(h)[2]));
  // Flyttar färgens ljushet tills den syns mot bakgrunden – kulören behålls
  const passa = (h, mot, min) => {
    if (kontrast(h, mot) >= min) return h;
    const [L, C, H] = tillOk(h), upp = lyster(mot) < 0.25;
    for (let i = 1; i <= 40; i++) { const n = franOk(klamp(L + (upp ? 1 : -1) * i * 0.015, 0.05, 0.99), C, H); if (kontrast(n, mot) >= min) return n; }
    return upp ? '#FFFFFF' : '#111111';
  };

  // ───────────── Paletter ─────────────
  // Varje palett finns i ljust och mörkt. h/c = ytornas kulör och mättnad, l/m = accent och glans i ljust och mörkt
  const PALETTER = [
    { id: 'klassisk', namn: 'Klassisk', under: 'Kräm & brons, marin & indigo', sig: 'ljus' },
    { id: 'noir', namn: 'Noir', under: 'Svart & champagne', sig: 'mork' },
    { id: 'glas', namn: 'Glas', under: 'Ert foto bakom frostat glas', sig: 'mork' },
    { id: 'linne', namn: 'Linne', under: 'Varmvitt & salvia', sig: 'ljus' },
    { id: 'aurora', namn: 'Aurora', under: 'Norrsken bakom glas', sig: 'mork' },
    { id: 'havre', namn: 'Havre', under: 'Ljung, halm & honung', h: 92, c: 0.017, l: ['#8A7340', '#C4AE78'], m: ['#DCC78F', '#F3E6C2'] },
    { id: 'eukalyptus', namn: 'Eukalyptus', under: 'Blågrönt & stillsamt', h: 172, c: 0.011, l: ['#3C7C71', '#86B9AE'], m: ['#8ECFC1', '#C9EFE6'] },
    { id: 'dimma', namn: 'Dimma', under: 'Svalt grått & ljusblått', h: 248, c: 0.007, l: ['#54728D', '#9DB6CB'], m: ['#AEC9E0', '#DCEBF7'] },
    { id: 'terrakotta', namn: 'Terrakotta', under: 'Bränd lera & sand', h: 48, c: 0.016, l: ['#B5553A', '#DE977B'], m: ['#F09E7E', '#FBD0BC'] },
    { id: 'skiffer', namn: 'Skiffer', under: 'Blågrå sten', h: 262, c: 0.013, l: ['#435F8A', '#8CA4CB'], m: ['#9FBAE6', '#D3E1F8'] },
    { id: 'hamn', namn: 'Hamn', under: 'Djupt vatten & cyan', h: 236, c: 0.019, l: ['#12698F', '#5FABCB'], m: ['#62C2EC', '#B8E6FA'] },
    { id: 'skymning', namn: 'Skymning', under: 'Violett & rosa himmel', h: 308, c: 0.015, l: ['#7A55AE', '#C98FC4'], m: ['#C6A5F4', '#F4C2DE'] },
    { id: 'glod', namn: 'Glöd', under: 'Kol & eldsken', h: 52, c: 0.013, l: ['#C4531B', '#EE9A5C'], m: ['#FF9C58', '#FFD09A'] },
    { id: 'fjall', namn: 'Fjäll', under: 'Glaciär & klippa', h: 205, c: 0.012, l: ['#2A7681', '#78B3BA'], m: ['#82D2D9', '#CDF1F3'] },
    { id: 'lingon', namn: 'Lingon', under: 'Djuprött & tuva', h: 16, c: 0.011, l: ['#A62B45', '#D97F90'], m: ['#F58C9F', '#FCCAD2'] },
    { id: 'blabar', namn: 'Blåbär', under: 'Indigo & natt', h: 279, c: 0.019, l: ['#484EB6', '#9196E3'], m: ['#A5ABFF', '#D9DBFF'] },
    { id: 'kantarell', namn: 'Kantarell', under: 'Guldgult & skogsbryn', h: 82, c: 0.016, l: ['#A8730A', '#E0B14C'], m: ['#F5C04A', '#FDE6A8'] },
    { id: 'citrus', namn: 'Citrus', under: 'Lime & morgonljus', h: 118, c: 0.014, l: ['#667E0F', '#A9C04C'], m: ['#C8E060', '#ECF7B4'] },
    { id: 'mynta', namn: 'Mynta', under: 'Friskt grönt', h: 162, c: 0.012, l: ['#128068', '#61BDA3'], m: ['#6FE2C1', '#C2F7E5'] },
    { id: 'pion', namn: 'Pion', under: 'Rosa & rosenblad', h: 356, c: 0.012, l: ['#B53D6C', '#E590B1'], m: ['#F89DC1', '#FDD3E3'] },
    { id: 'mossa', namn: 'Mossa', under: 'Skogsmark & granbarr', h: 138, c: 0.014, l: ['#4C7434', '#9CBD84'], m: ['#A9D48A', '#DCF2C9'] },
    { id: 'kakao', namn: 'Kakao', under: 'Choklad & grädde', h: 62, c: 0.018, l: ['#8A5533', '#C79A78'], m: ['#DDB08C', '#F5DDC7'] },
    { id: 'plommon', namn: 'Plommon', under: 'Mörkt & moget', h: 338, c: 0.014, l: ['#87406F', '#C58DB3'], m: ['#E2A3D0', '#F7D9EC'] },
    { id: 'kol', namn: 'Kol', under: 'Bara svart & vitt', h: 260, c: 0.002, l: ['#232326', '#6B6B71'], m: ['#EDEDF0', '#FFFFFF'] },
  ];
  const PAL = Object.fromEntries(PALETTER.map((p) => [p.id, p]));
  // Äldre temanamn ↔ palett och läge
  const TEMAN = { ljus: ['klassisk', 1], mork: ['klassisk', 0], noir: ['noir', 0], glas: ['glas', 0], linne: ['linne', 1], aurora: ['aurora', 0] };
  const BASTON = { varm: [70, 0.014], neutral: [260, 0.002], sval: [248, 0.012] };
  const STATUS = { l: { ok: '#388F5A', varn: '#B47A12', fel: '#D0503F', info: '#3B7DD8' }, m: { ok: '#6FCF97', varn: '#F0BC55', fel: '#F07F74', info: '#7DB4F0' } };

  const ytor = (h, c, ljus) => (ljus
    ? { bg: franOk(0.927, c * 0.95, h), yta: franOk(0.984, c * 0.36, h), yta2: franOk(0.954, c * 0.62, h), yta3: franOk(0.914, c * 0.95, h), text: franOk(0.225, c * 0.8, h) }
    : { bg: franOk(0.148, c * 0.75, h), yta: franOk(0.208, c * 0.95, h), yta2: franOk(0.251, c * 1.05, h), yta3: franOk(0.308, c * 1.15, h), text: franOk(0.968, c * 0.45, h) });
  // Signaturernas ytor: de ursprungliga temana ordagrant, plus deras motsvarighet för dag eller natt
  const SIGNATUR = {
    'klassisk-l': { bg: '#ECE6DD', yta: '#FBF9F5', yta2: '#F2EDE5', yta3: '#E7E0D5', text: '#1E1A15', acc: '#B07D3A', acc2: '#D9B072', ink: '#FFFFFF', g1: '#F7F2EA', g2: '#E2D6C4', ok: '#3E9A62', varn: '#C68A1A', fel: '#D0503F', info: '#3B7DD8' },
    'klassisk-m': { bg: '#080A15', yta: '#111427', yta2: '#181C34', yta3: '#222744', text: '#EEF0FF', acc: '#7568FF', acc2: '#A69EFF', ink: '#FFFFFF', g1: '#7568FF', g2: '#1E6BFF', ok: '#4ADE80', varn: '#FBBF24', fel: '#FB7185', info: '#60A5FA' },
    'noir-m': { bg: '#0D0B09', yta: '#1B1815', yta2: '#25211D', yta3: '#332E28', text: '#F7F1E8', acc: '#D4AF7A', acc2: '#F0D9AE', ink: '#1B150D', g1: '#D4AF7A', g2: '#6B4523', ok: '#7CC9A0', varn: '#E8B85C', fel: '#E3806F', info: '#8DB4DE' },
    'noir-l': { bg: '#F1EEE8', yta: '#FFFFFF', yta2: '#F7F4EE', yta3: '#E9E3D8', text: '#14110D', acc: '#94702F', acc2: '#CFAE6E', ink: '#FFFFFF', g1: '#FFFFFF', g2: '#E4DACA', ok: '#2F8A57', varn: '#B87A10', fel: '#C4452F', info: '#2F6FC4' },
    'glas-m': { bg: '#07080A', yta: '#141210', yta2: '#1E1B17', yta3: '#2A2620', text: '#FFFFFF', acc: '#F3D7A4', acc2: '#FFF1D6', ink: '#1D150A', g1: '#5A4632', g2: '#14100C', ok: '#7CC9A0', varn: '#E8B85C', fel: '#E3806F', info: '#8DB4DE' },
    'glas-l': { bg: '#DFE3E8', yta: '#F7F8FA', yta2: '#ECEFF2', yta3: '#DCE1E6', text: '#14171C', acc: '#8C6224', acc2: '#C79A54', ink: '#FFFFFF', g1: '#FFFFFF', g2: '#C9D3DD', ok: '#2F8A57', varn: '#B0740C', fel: '#C4452F', info: '#2F6FC4' },
    'linne-l': { bg: '#E9ECE4', yta: '#FBFCF8', yta2: '#F0F3EB', yta3: '#E2E7DA', text: '#1B211C', acc: '#6F8F6A', acc2: '#A9C49B', ink: '#FFFFFF', g1: '#F7F8F1', g2: '#D3DDC8', ok: '#3E9A62', varn: '#C68A1A', fel: '#D0503F', info: '#3B7DD8' },
    'linne-m': { bg: '#0D110D', yta: '#171D17', yta2: '#1F2720', yta3: '#2B352B', text: '#EFF4EC', acc: '#A6C69A', acc2: '#D3E6C8', ink: '#11190F', g1: '#54704E', g2: '#3B4A2C', ok: '#7CC9A0', varn: '#E3BB63', fel: '#E68A7A', info: '#8DB4DE' },
    'aurora-m': { bg: '#04060D', yta: '#0C1120', yta2: '#151C30', yta3: '#202A44', text: '#FFFFFF', acc: '#8FE3CF', acc2: '#D3FFF3', ink: '#062B24', g1: '#18A88E', g2: '#6A47D6', ok: '#7FDDAE', varn: '#F0C568', fel: '#F58C8C', info: '#8BBBF7' },
    'aurora-l': { bg: '#E6F0F2', yta: '#F8FBFC', yta2: '#ECF3F5', yta3: '#DBE6EA', text: '#10201F', acc: '#1B8370', acc2: '#6CC9B5', ink: '#FFFFFF', g1: '#A5E8D8', g2: '#CFC0F7', ok: '#2F8A57', varn: '#B0740C', fel: '#C4452F', info: '#2F6FC4' },
  };
  const NATIV = { 'klassisk-l': 'ljus', 'klassisk-m': 'mork', 'noir-m': 'noir', 'glas-m': 'glas', 'linne-l': 'linne', 'aurora-m': 'aurora' };
  const GLASIGA = new Set(['glas-m', 'glas-l', 'aurora-m', 'aurora-l']);

  const egenPalett = (s, id) => (s && Array.isArray(s.egna) ? s.egna : []).find((p) => 'egen:' + p.id === id) || null;
  const paletten = (s, id) => PAL[id] || (egenPalett(s, id) ? { ...egenPalett(s, id), id } : null);

  // Alla färger för en palett i ett läge. Används av dashboarden, fönstren, diagrammen och studions bilder
  const farger = (s, id, ljus) => {
    const p = paletten(s, id) || PAL.klassisk, lm = ljus ? 'l' : 'm', sig = SIGNATUR[`${p.id}-${lm}`];
    let t;
    if (sig) t = { ...sig };
    else if (p.acc) {
      // Egen palett: grundton, accent och glans valda av användaren
      const [bh, bc] = BASTON[p.bas] || BASTON.neutral, ah = tillOk(p.acc), ton = klamp(p.ton == null ? 30 : +p.ton, 0, 100) / 100;
      const h = ton > 0.02 && p.bas === 'neutral' ? ah[2] : bh, c = p.bas === 'neutral' ? 0.002 + ton * 0.022 : bc * (0.4 + ton * 1.5);
      const y = ytor(h, c, ljus), acc = passa(p.acc, y.yta, ljus ? 3.9 : 4);
      t = { ...y, acc, acc2: p.acc2 && HEX.test(p.acc2) ? p.acc2 : franOk(klamp(tillOk(acc)[0] + 0.13, 0, 0.96), tillOk(acc)[1] * 0.72, tillOk(acc)[2]), g1: ljus ? '#FFFFFF' : acc, g2: ljus ? y.yta3 : franOk(0.42, Math.min(0.12, ah[1]), (ah[2] + 50) % 360), ...STATUS[lm] };
    } else {
      const y = ytor(p.h, p.c, ljus), [acc, acc2] = p[lm];
      t = { ...y, acc, acc2, g1: ljus ? franOk(0.985, p.c * 0.3, p.h) : acc, g2: ljus ? franOk(0.885, p.c * 1.5, p.h) : franOk(0.45, Math.min(0.13, tillOk(acc)[1] + 0.01), (tillOk(acc)[2] + 48) % 360), ...STATUS[lm] };
    }
    if (s && s.accent && HEX.test(s.accent)) {
      t.acc = s.exakt ? s.accent : passa(s.accent, t.yta, ljus ? 3.9 : 3.6);
      const [L, C, H] = tillOk(t.acc);
      t.acc2 = s.accent2 && HEX.test(s.accent2) ? s.accent2 : franOk(klamp(L + 0.12, 0, 0.97), C * 0.74, H); t.ink = null; t.egen = true;
    } else if (s && s.accent2 && HEX.test(s.accent2)) { t.acc2 = s.accent2; t.egen = true; }
    for (const [n, f] of [['ok', 'statusOk'], ['varn', 'statusVarn'], ['fel', 'statusFel'], ['info', 'statusInfo']]) if (s && s[f] && HEX.test(s[f])) { t[n] = s.exakt ? s[f] : passa(s[f], t.yta, 2.6); t.status = true; }
    if (!t.ink) t.ink = blackPa(t.acc);
    t.id = p.id; t.ljus = !!ljus; t.nyckel = `${p.id}-${lm}`; t.glas = GLASIGA.has(t.nyckel); t.nativ = NATIV[t.nyckel] || '';
    t.tema = t.nativ || `${p.id}-${ljus ? 'ljus' : 'mork'}`;
    t.dim = genom(t.text, ljus ? 0.6 : 0.64); t.svag = genom(t.text, ljus ? 0.38 : 0.42); t.rad = genom(t.text, ljus ? 0.08 : 0.07); t.tog = ljus ? blanda(t.yta3, t.text, 0.07) : genom(t.text, 0.16);
    t.kant = t.glas ? (ljus ? 'rgba(255,255,255,.72)' : 'rgba(255,255,255,.14)') : ljus ? genom(blanda(t.text, t.acc, 0.3), 0.09) : genom(t.text, 0.09);
    t.skugga = ljus ? `0 1px 2px ${genom(t.text, 0.05)}, 0 20px 44px -26px ${genom(blanda(t.text, t.acc, 0.25), 0.36)}` : `inset 0 1px 0 ${genom(t.text, 0.055)}, 0 24px 50px -28px rgba(0,0,0,.92)`;
    return t;
  };
  const tokCss = (t) => {
    const g = t.glas, d = (a) => (t.ljus ? `rgba(255,255,255,${a})` : `rgba(255,255,255,${a})`);
    return `--bg:${t.bg};--yta:${g ? d(t.ljus ? 0.62 : 0.075) : t.yta};--yta2:${g ? d(t.ljus ? 0.56 : 0.09) : t.yta2};--yta3:${g ? (t.ljus ? genom(t.text, 0.13) : d(0.14)) : t.yta3};--text:${t.text};--dim:${t.dim};--svag:${t.svag};--kant:${t.kant};--acc:${t.acc};--acc2:${t.acc2};--acc-ink:${t.ink};--tog:${t.tog};--ok:${t.ok};--varn:${t.varn};--fel:${t.fel};--info:${t.info};--skugga:${t.skugga};--rad:${t.rad};`;
  };
  // Seriefärger i diagram: sex färger som hör ihop med paletten, eller en egen uppsättning
  const SERIER = {
    jord: ['#B5794A', '#8C9A5B', '#C9A24D', '#6F7F86', '#A65F4E', '#D3B58C'], hav: ['#2F7FB5', '#4FB3BF', '#7C8FD6', '#A7D3E8', '#2B9B8A', '#5A6FA8'], skog: ['#4E8A5B', '#9DB46A', '#C7A24A', '#5E9E95', '#7D6B4F', '#B7CFA5'],
    bar: ['#B5345A', '#7A55AE', '#E08AA6', '#4F58B8', '#D9694E', '#C3A1DE'], neon: ['#22D3EE', '#A78BFA', '#F472B6', '#FACC15', '#4ADE80', '#FB923C'], gra: ['#5B6068', '#8A9099', '#B4B9C0', '#3E434A', '#9EA5AE', '#737983'],
  };
  const serier = (s, t) => {
    if (s.serier === 'egna' && s.serieEgna.length) return [0, 1, 2, 3, 4, 5].map((i) => s.serieEgna[i % s.serieEgna.length]);
    if (SERIER[s.serier]) return SERIER[s.serier].map((f) => passa(f, t.yta, 1.9));
    const [L, C, H] = tillOk(t.acc), c = klamp(C, 0.06, 0.14);
    return [t.acc, ...[52, 150, 205, 265, 318].map((d, i) => franOk(klamp(L + (i % 2 ? 0.05 : -0.03), 0.45, 0.86), c, (H + d) % 360))];
  };

  // En mätares färg i diagrammen: temats accent, eller platsen i den valda färgserien
  const SERIEPLATS = { temperatur: 0, fukt: 1, vatten: 1, effekt: 2, energi: 2, ljus: 2, batteri: 3, pris: 4, luft: 5, ovrigt: 0 };
  const seriefarg = (s, t, sort, annars) => (s.serier === 'tema' ? annars || 'var(--acc)' : serier(s, t)[SERIEPLATS[sort] || 0]);

  // ───────────── Alla val, med standardvärden som ger dagens utseende ─────────────
  const VAL = (d, ...l) => ({ typ: 'val', d, l }), TAL = (d, min, max, steg, tomt) => ({ typ: 'tal', d, min, max, steg, tomt }), JA = (d) => ({ typ: 'ja', d }), FARG = () => ({ typ: 'farg', d: null }), TXT = (d, max) => ({ typ: 'txt', d, max });
  const LISTA = (l) => ({ typ: 'lista', d: [], l }), KARTA = (max) => ({ typ: 'karta', d: {}, max }), KLOCKA = (d) => ({ typ: 'klocka', d });
  const MATARE = ['streck', 'tavla', 'bage', 'ring', 'linjal', 'stapel', 'vatska', 'tank', 'batteri', 'puls', 'luft', 'sol', 'himmel', 'termometer'];
  const SORTER = { temperatur: 'streck', fukt: 'vatska', batteri: 'batteri', effekt: 'puls', energi: 'ring', pris: 'tavla', ljus: 'sol', luft: 'luft', vatten: 'tank', ovrigt: 'bage' };
  const SORTNAMN = { temperatur: ['Temperatur', 'mdi:thermometer'], fukt: ['Fuktighet', 'mdi:water-percent'], batteri: ['Batterier', 'mdi:battery-60'], effekt: ['Effekt', 'mdi:flash'], energi: ['Energi', 'mdi:lightning-bolt-outline'], pris: ['Pris', 'mdi:cash'], ljus: ['Ljus', 'mdi:white-balance-sunny'], luft: ['Luftkvalitet', 'mdi:weather-windy'], vatten: ['Vatten', 'mdi:water'], ovrigt: ['Andra mätare', 'mdi:gauge'], kontakt: ['Dörrar, rörelse & larm', 'mdi:door'] };
  const SIDOR = ['hem', 'ljus', 'media', 'energi', 'sakerhet', 'vader', 'varme', 'portar', 'hushall', 'system'];
  // Korten på varje sida: id och namn. Hem kan också låna kort från de andra sidorna
  const KORT = {
    hem: [['hero', 'Bilden av hemmet'], ['enheter', 'Lampor & enheter'], ['klimat', 'Klimat'], ['forslag', 'Smart förslag'], ['mediamini', 'Spelas nu'], ['vaderkort', 'Väder'], ['elmini', 'Elpris'], ['hemma', 'Hushållet']],
    ljus: [['scener', 'Scener'], ['ljusrum', 'Lampor rum för rum']], media: [['media', 'Spelaren'], ['bib', 'Sök & bibliotek']],
    energi: [['elnu', 'Elpris just nu'], ['topplaster', 'Vad som drar mest'], ['elbil', 'Elbilen'], ['elgraf', 'Timpriser'], ['elapp', 'Vad kostar det?'], ['solkort', 'Sol & batteri'], ['vpdrift', 'Värmepumpens drift'], ['elhist', 'Förbrukning över tid'], ['elstat', 'Elpriset i siffror']],
    sakerhet: [['larm', 'Larmet'], ['kameror', 'Kameror'], ['handelser', 'Händelser'], ['skydd', 'Dörrar & fönster']],
    vader: [['vnu', 'Vädret just nu'], ['vsido', 'Sol, måne & varningar'], ['vkoll', 'Kläder & råd'], ['vute', 'Ute i detalj'], ['vprog', 'Prognos']],
    varme: [['vmlagen', 'Lägen'], ['varmepump', 'Värmepumpen'], ['rumklimat', 'Daggpunkt & frostvakt'], ['varmekort', 'Termostater']], portar: [['portlagen', 'Lägen'], ['portgrupp', 'Gardiner & portar']],
    hushall: [['spa', 'Spabadet'], ['handla', 'Handla'], ['todo', 'Kom ihåg'], ['kaffe', 'Kaffe'], ['dammsugare', 'Dammsugare'], ['buss', 'Bussen'], ['vaxter', 'Växter'], ['kalender', 'Kalender']],
    system: [['server', 'Servern'], ['halsa', 'Hälsa'], ['tema', 'Utseende'], ['batterier', 'Batterier']],
  };
  const LANA = ['scener', 'elnu', 'elgraf', 'topplaster', 'elhist', 'vpdrift', 'varmepump', 'larm', 'vprog', 'handla', 'kalender', 'dammsugare', 'kaffe', 'buss', 'spa', 'server', 'halsa', 'batterier'], HEMKORT = KORT.hem.map((x) => x[0]).concat(LANA), HEMSTD = [['klimat', 'forslag', 'mediamini'], ['hero', 'enheter'], ['vaderkort', 'hemma', 'elmini']];
  const SCHEMA = {
    // Färg
    palett: { typ: 'palett', d: '' }, lage: VAL('tema', 'tema', 'ljus', 'mork', 'auto', 'sol', 'tid'), nattPalett: { typ: 'palett', d: '' }, dagFran: KLOCKA('07:00'), nattFran: KLOCKA('21:00'),
    accent: FARG(), accent2: FARG(), exakt: JA(false), fyllning: VAL('skimmer', 'skimmer', 'slat', 'tonad'), egna: { typ: 'egna', d: [] },
    statusOk: FARG(), statusVarn: FARG(), statusFel: FARG(), statusInfo: FARG(),
    // Form
    radie: TAL(20, 0, 40, 1), knappform: VAL('pill', 'pill', 'mjuk', 'skarp', 'fyrkant'), ikonform: VAL('rund', 'rund', 'mjuk', 'utan'),
    // Kort
    yta: VAL('tema', 'tema', 'fylld', 'kontur', 'platt', 'glas'), opacitet: TAL(null, 0, 100, 5, true), oskarpa: TAL(null, 0, 40, 2, true), kant: VAL('tema', 'tema', 'av', 'tunn', 'tydlig', 'accent'), skugga: VAL('tema', 'tema', 'av', 'mjuk', 'djup'),
    tathet: VAL('normal', 'kompakt', 'normal', 'luftig'), gap: VAL(0, 0, 8, 12, 16, 20, 24), rubrik: VAL('versal', 'versal', 'vanlig', 'stor'), fonster: VAL('tema', 'tema', 'glas'),
    // Bakgrund
    bg: VAL('tema', 'tema', 'farg', 'toning', 'bild'), bgFarg: FARG(), bgFarg2: FARG(), bgVinkel: TAL(160, 0, 360, 5), bgBild: TXT('', 400), bgMork: TAL(40, 0, 80, 5), bgOskarpa: TAL(24, 0, 60, 2), bgRum: JA(false), bgSidor: { typ: 'bgsidor', d: {} },
    // Egna bilder: en på Hem och en för varje rum
    hemBild: { typ: 'bild', d: '' }, rumBild: { typ: 'rumbild', d: {} },
    // Meny, flikar och topplist
    navInne: VAL('auto', 'auto', 'ikoner', 'bada', 'namn'), navMark: VAL('platta', 'platta', 'fylld', 'streck', 'prick'), navForm: VAL('flytande', 'flytande', 'fast'), navTathet: VAL('normal', 'normal', 'kompakt'), navLogga: JA(true), navAvdelare: JA(false),
    rumStil: VAL('kapsel', 'kapsel', 'piller', 'streck', 'dold'), rumInne: VAL('namn', 'namn', 'ikoner', 'bada'), toppDolda: LISTA(['datum', 'halsning', 'klocka', 'vader', 'larm', 'notiser', 'godnatt', 'meny']), toppSamla: JA(false),
    // Text och fält
    typsnitt: VAL('manrope', 'manrope', 'inter', 'nunito', 'outfit', 'lexend', 'grotesk', 'fraunces', 'system'), textvikt: VAL('normal', 'latt', 'normal', 'kraftig'), siffror: VAL('tunna', 'tunna', 'normala', 'feta'), falt: VAL('mjuk', 'mjuk', 'kontur', 'fylld', 'linje'),
    // Enheter och kort
    lampor: VAL('standard', 'standard', 'slider', 'rader', 'runda'), enhetBild: VAL('illustration', 'illustration', 'utan'), tillstand: VAL('aktiv', 'aktiv', 'aldrig', 'alltid'), tillstandSom: VAL('ton', 'ton', 'kant', 'fylld', 'knapp'), lampfarg: VAL('lampa', 'lampa', 'accent', 'aldrig'),
    ikonVila: VAL('neutral', 'neutral', 'accent'), ikonNiva: JA(false), otillganglig: VAL('blek', 'blek', 'streckad', 'somav'), vaxel: VAL('vipp', 'vipp', 'smal', 'kontur', 'knapp', 'punkt', 'varde'), mobilkol: VAL(2, 1, 2, 3),
    hjalte: VAL('full', 'full', 'kompakt', 'dold'), termostat: VAL('standard', 'standard', 'kompakt', 'linjar', 'matare'), energi: VAL('standard', 'standard', 'kompakt', 'detaljerad'), dolda: { typ: 'fria', d: [] }, ordning: { typ: 'fria', d: [] }, hemKol: { typ: 'kolumner', d: [] }, hemBredd: { typ: 'bredder', d: [] },
    // Scener: utseende, antal i bredd (0 = så många som får plats), raden under namnet, plats på Ljus-sidan, och egen ordning, ikon och färg per scen
    scener: VAL('brickor', 'brickor', 'rutnat', 'ikoner', 'band', 'chips', 'rader'), scenKol: VAL(0, 0, 2, 3, 4, 5), scenText: JA(true), scenPlats: VAL('forst', 'forst', 'sist'),
    scenOrdning: { typ: 'ider', d: [] }, scenDolda: { typ: 'ider', d: [] }, scenIkon: { typ: 'idkarta', d: {}, av: 'ikon' }, scenFarg: { typ: 'idkarta', d: {}, av: 'farg' },
    // Reglage
    reglage: VAL('tema', 'tema', 'linjal', 'stapel', 'vatska', 'fyll'), reglageKnopp: VAL('rund', 'rund', 'visare', 'ingen'), reglageOrd: VAL('av', 'av', 'andar', 'alla'),
    // Diagram och mätare
    diagram: VAL('klassisk', 'klassisk', 'mjuk', 'glod', 'minimal', 'steg', 'staplar', 'kolumner', 'band'), kurva: VAL('mjuk', 'mjuk', 'rak'), linje: TAL(2.5, 1, 5, 0.25), fyll: TAL(50, 0, 80, 5), fyllSort: VAL('toning', 'toning', 'platt'), diaSkugga: TAL(null, 0, 12, 1, true),
    rutnat: VAL('subtilt', 'av', 'harstreck', 'subtilt', 'tydligt'), punkter: VAL('av', 'av', 'toppar', 'alla'), slut: VAL('knopp', 'knopp', 'prick', 'ingen'), nuMark: VAL('prick', 'prick', 'linje', 'ingen'), stapelform: VAL('topp', 'topp', 'bada', 'rak'), bubbla: VAL('mork', 'mork', 'serie', 'ljus'),
    serier: VAL('tema', 'tema', ...Object.keys(SERIER), 'egna'), serieEgna: { typ: 'farger', d: [], max: 6 }, vagor: VAL('medel', 'lag', 'medel', 'hog'), diaRorelse: JA(true), tid: VAL(24, 4, 12, 24, 48, 168), takt: VAL(0, 0, 5, 15, 30, 60),
    matare: { typ: 'matare', d: {} }, matarfarg: VAL('accent', 'accent', 'status', 'neutral'), matarskala: JA(true), fuktMatare: VAL('bage', 'bage', 'ring', 'stapel'), matarKort: JA(false),
    // Detaljblad
    detalj: JA(true), detaljDolda: LISTA(Object.keys(SORTER).concat('kontakt')), histDolda: LISTA(Object.keys(SORTER).concat('kontakt')),
    // Sidor, rum och genvägar
    sidordning: LISTA(SIDOR), sidDolda: LISTA(SIDOR), sidNamn: KARTA(18), sidIkon: KARTA(60), start: VAL('senaste', 'senaste', ...SIDOR), genvagar: { typ: 'genvagar', d: [] },
    rumOrdning: VAL('installd', 'installd', 'az', 'egen'), rumLista: { typ: 'fria', d: [] }, rumDolda: { typ: 'fria', d: [] },
    // Egna namn på prylar och rum. Nyckeln är prylens entitet, rum:<namnet i dashboarden> eller sak:<värmepump, elbil, spabad>
    namn: { typ: 'namn', d: {}, max: 40 },
    aktivitet: JA(false), haFarger: VAL('av', 'av', 'aura', 'alltid'),
  };
  // Det som bara gäller skärmen man sitter vid
  const ENHET = {
    eget: JA(false), storlek: TAL(100, 80, 150, 5), prestanda: VAL('auto', 'auto', 'full', 'latt'), rorelse: VAL('full', 'full', 'lugn', 'av'), haptik: JA(true), hall: JA(false), blad: VAL('standard', 'standard', 'full'),
    vagg: JA(false), vilo: VAL(-1, -1, 0, 1, 2, 3, 5, 10, 30), viloKlocka: VAL('tunn', 'tunn', 'fet', 'analog', 'ingen'), viloBg: VAL('landskap', 'landskap', 'foto', 'aura', 'svart'), viloDampa: TAL(0, 0, 80, 10), viloDolda: LISTA(['datum', 'vader', 'buss', 'el']), viloUt: VAL('tryck', 'tryck', 'dubbel', 'hall'),
    natt: VAL('av', 'av', 'sol', 'tid'), nattFran: KLOCKA('22:00'), nattTill: KLOCKA('06:00'), nattDim: VAL(40, 0, 20, 40, 60, 80), hemEfter: VAL(0, 0, 1, 2, 5, 10),
  };
  const PID = /^(egen:[a-z0-9]{1,16}|[a-z]{2,16})$/;
  const BILD = /^(\/|https?:\/\/)[^\s"'()<>\\]{1,400}$/;
  const NAMNID = /^((rum|sak):.{1,60}|[a-z_]+\.[a-z0-9_]{1,200})$/;
  const ENTID = /^[a-z_]+\.[a-z0-9_]{1,200}$/, IKON = /^[a-z0-9]+:[a-z0-9-]{1,60}$/;
  const KOLLA = {
    val: (v, f) => { const n = typeof f.d === 'number' && v != null && v !== '' ? +v : v; return f.l.includes(n) ? n : f.d; },
    tal: (v, f) => { if (v == null || v === '') return f.tomt ? null : f.d; const n = +v; return isNaN(n) ? f.d : klamp(Math.round(n / f.steg) * f.steg, f.min, f.max); },
    ja: (v, f) => (typeof v === 'boolean' ? v : f.d),
    farg: (v) => (HEX.test(String(v || '')) ? String(v).toUpperCase() : null),
    txt: (v, f) => (typeof v === 'string' ? v.slice(0, f.max) : f.d),
    bild: (v) => (typeof v === 'string' && BILD.test(v) ? v : ''),
    rumbild: (v) => { const o = {}; if (v && typeof v === 'object') for (const [n, x] of Object.entries(v).slice(0, 40)) { const b = KOLLA.bild(x); if (n && b) o[n.slice(0, 60)] = b; } return o; },
    klocka: (v, f) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? v : f.d),
    lista: (v, f) => (Array.isArray(v) ? [...new Set(v.map(String))].filter((x) => f.l.includes(x)) : []),
    fria: (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 60)))].slice(0, 80) : []),
    ikon: (v) => (typeof v === 'string' && IKON.test(v) ? v : ''),
    ider: (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && ENTID.test(x)))].slice(0, 80) : []),
    idkarta: (v, f) => { const o = {}; if (v && typeof v === 'object') for (const n of Object.keys(v).filter((x) => ENTID.test(x)).sort().slice(0, 80)) { const x = KOLLA[f.av](v[n]); if (x) o[n] = x; } return o; },
    kolumner: (v) => { if (!Array.isArray(v)) return []; const sedda = new Set(), ut = v.slice(0, 4).map((k) => (Array.isArray(k) ? k.filter((n) => HEMKORT.includes(n) && !sedda.has(n) && sedda.add(n)) : [])); return sedda.size ? ut : []; },
    bredder: (v) => (Array.isArray(v) ? v.slice(0, 4).map((x) => klamp(Math.round((+x || 1) * 4) / 4, 0.5, 3)) : []),
    farger: (v, f) => (Array.isArray(v) ? v.map((x) => KOLLA.farg(x)).filter(Boolean).slice(0, f.max) : []),
    karta: (v, f) => { const o = {}; if (v && typeof v === 'object') for (const [n, x] of Object.entries(v)) if (SIDOR.includes(n) && typeof x === 'string' && x.trim()) o[n] = x.trim().slice(0, f.max); return o; },
    namn: (v, f) => { const o = {}; if (v && typeof v === 'object') for (const n of Object.keys(v).filter((x) => NAMNID.test(x)).sort().slice(0, 300)) { const x = typeof v[n] === 'string' ? v[n].replace(/\s+/g, ' ').trim().slice(0, f.max).trim() : ''; if (x) o[n] = x; } return o; },
    palett: (v) => (typeof v === 'string' && PID.test(v) && (PAL[v] || v.startsWith('egen:')) ? v : ''),
    matare: (v) => { const o = {}; if (v && typeof v === 'object') for (const n of Object.keys(SORTER)) if (MATARE.includes(v[n])) o[n] = v[n]; return o; },
    bgsidor: (v) => { const o = {}; if (v && typeof v === 'object') for (const n of SIDOR) { const x = v[n]; if (!x || typeof x !== 'object') continue; if (x.farg && HEX.test(x.farg)) o[n] = { farg: x.farg.toUpperCase() }; else if (typeof x.bild === 'string' && x.bild) o[n] = { bild: x.bild.slice(0, 400) }; } return o; },
    genvagar: (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x.url === 'string' && /^(\/|https?:\/\/)/.test(x.url)).slice(0, 8).map((x) => ({ namn: String(x.namn || 'Länk').slice(0, 18), ikon: /^[a-z0-9]+:[a-z0-9-]+$/.test(x.ikon || '') ? x.ikon : 'mdi:link-variant', url: x.url.slice(0, 200) })) : []),
    egna: (v) => (Array.isArray(v) ? v.filter((p) => p && HEX.test(p.acc || '')).slice(0, 12).map((p, i) => ({ id: /^[a-z0-9]{1,16}$/.test(p.id || '') ? p.id : 'p' + (i + 1), namn: String(p.namn || 'Min palett').slice(0, 24), bas: BASTON[p.bas] ? p.bas : 'neutral', acc: p.acc.toUpperCase(), acc2: HEX.test(p.acc2 || '') ? p.acc2.toUpperCase() : null, ton: klamp(Math.round(p.ton == null ? 30 : +p.ton || 0), 0, 100) })) : []),
  };
  const normMed = (sch) => (ra) => { const o = {}; for (const [n, f] of Object.entries(sch)) o[n] = ra && ra[n] !== undefined ? KOLLA[f.typ](ra[n], f) : f.d && typeof f.d === 'object' ? JSON.parse(JSON.stringify(f.d)) : f.d; return o; };
  const norm = (ra) => { const o = normMed(SCHEMA)(ra); for (const n of ['palett', 'nattPalett']) if (o[n].startsWith('egen:') && !egenPalett(o, o[n])) o[n] = ''; return o; };
  const normEnhet = normMed(ENHET);
  const lika = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // Bara det som skiljer sig från standard sparas – då följer nya versioner med automatiskt
  const skillnad = (sch, n) => (v) => { const a = n(v), d = n({}), o = {}; for (const k of Object.keys(sch)) if (!lika(a[k], d[k])) o[k] = a[k]; return o; };
  const bara = skillnad(SCHEMA, norm), baraEnhet = skillnad(ENHET, normEnhet);

  // Scenerna i den ordning man valt. En ny scen i dashboarden hamnar sist tills man flyttat den
  const scenOrdna = (s, l, id = (x) => x) => { const p = (x) => { const i = s.scenOrdning.indexOf(id(x)); return i < 0 ? 500 : i; }; return l.map((x, i) => [x, i]).sort((a, b) => p(a[0]) - p(b[0]) || a[1] - b[1]).map((x) => x[0]); };

  // ───────────── Från de tidigare versionernas val ─────────────
  const FLIKAR = { belysning: 'ljus', klimat: 'varme', media: 'media', energi: 'energi', vader: 'vader', rutiner: 'hushall' };
  const franGammal = (g, tema) => {
    const o = {}, v = (x, k) => (x != null && k[x] !== undefined ? k[x] : undefined), satt = (n, x) => { if (x !== undefined) o[n] = x; };
    if (TEMAN[tema]) { o.palett = TEMAN[tema][0]; o.lage = TEMAN[tema][1] ? 'ljus' : 'mork'; }
    if (!g || typeof g !== 'object') return o;
    if (HEX.test(g.accent || '')) o.accent = g.accent;
    satt('radie', v(g.radius, { skarp: 10, mjuk: 26, rund: 32 })); satt('tathet', v(g.density, { kompakt: 'kompakt', luftig: 'luftig' }));
    if (g.cardStyle === 'platt') { o.yta = 'platt'; o.skugga = 'av'; } else if (g.cardStyle === 'skugga') o.skugga = 'djup'; else if (g.cardStyle === 'glas') o.yta = 'glas';
    if (g.border === 'av') o.kant = 'av'; else if (g.border === 'tydlig') o.kant = 'tydlig';
    satt('mobilkol', +g.mobileCols === 1 ? 1 : undefined); satt('hjalte', v(g.heroStyle, { kompakt: 'kompakt', dold: 'dold' })); satt('lampor', v(g.lightStyle, { slider: 'slider', rader: 'rader', kompakt: 'rader', runda: 'runda' }));
    satt('termostat', v(g.thermostatStyle, { kompakt: 'kompakt', linjar: 'linjar' })); satt('vaxel', v(g.switchStyle, { punkt: 'punkt', varde: 'varde' })); satt('scener', v(g.sceneStyle, { chips: 'chips', rader: 'rader' })); satt('energi', v(g.energyStyle, { kompakt: 'kompakt', detaljerad: 'detaljerad' }));
    if (g.roomTabs === 'dolj') o.rumStil = 'dold'; if (g.navStyle === 'etiketter') o.navInne = 'bada'; else if (g.navStyle === 'kompakt') o.navTathet = 'kompakt'; if (g.smartTips === 'dolj') o.dolda = ['hem/forslag'];
    if (Array.isArray(g.hiddenTabs)) { const d = g.hiddenTabs.map((x) => FLIKAR[x]).filter(Boolean); if (d.length) o.sidDolda = d; }
    if (g.chartCurve === 'steg') o.diagram = 'steg'; else if (g.chartCurve === 'rak') o.kurva = 'rak'; satt('linje', v(g.chartStroke, { tunn: 1.5, tjock: 3.5 }));
    if (g.chartFill === 'av') o.fyll = 0; else if (g.chartFill === 'platt') o.fyllSort = 'platt'; satt('rutnat', v(g.chartGrid, { av: 'av', tydligt: 'tydligt' })); satt('punkter', v(g.chartDots, { toppar: 'toppar', alla: 'alla' }));
    satt('fuktMatare', v(g.gaugeStyle, { ring: 'ring', stapel: 'stapel' })); satt('matarfarg', v(g.gaugeColor, { status: 'status', neutral: 'neutral' })); if (g.gaugeScale === 'av') o.matarskala = false;
    return o;
  };

  // ───────────── Vilket utseende gäller just nu? ─────────────
  const minuter = (t) => { const [h, m] = String(t).split(':'); return +h * 60 + +m; };
  const inomTid = (fran, till, nu) => { const a = minuter(fran), b = minuter(till), n = nu.getHours() * 60 + nu.getMinutes(); return a <= b ? n >= a && n < b : n >= a || n < b; };
  const arMorkt = (s, hass, nu) => {
    if (s.lage === 'ljus') return false; if (s.lage === 'mork') return true;
    if (s.lage === 'auto') { if (hass && hass.themes && typeof hass.themes.darkMode === 'boolean') return hass.themes.darkMode; return !!(typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches); }
    if (s.lage === 'sol') { const x = hass && hass.states && hass.states['sun.sun']; return x ? x.state === 'below_horizon' : inomTid('20:00', '07:00', nu); }
    if (s.lage === 'tid') return inomTid(s.nattFran, s.dagFran, nu);
    return null;
  };
  // dash = temat som står i dashboarden (_tema) – gäller tills man valt något annat
  const aktuell = (s, hass, dash, nu = new Date()) => {
    const d = TEMAN[dash] || TEMAN.ljus, m = arMorkt(s, hass, nu); let id = s.palett || d[0];
    const ljus = m == null ? (s.palett ? (paletten(s, id) || {}).sig !== 'mork' : !!d[1]) : !m;
    if (!ljus && s.nattPalett && ['auto', 'sol', 'tid'].includes(s.lage)) id = s.nattPalett;
    return farger(s, id, ljus);
  };
  const arLjus = (tema) => !tema || tema === 'ljus' || tema === 'linne' || /-ljus$/.test(tema);
  const klass = (tema) => ({ noir: 'mork noir', glas: 'mork noir glas', aurora: 'mork noir glas aurora', linne: 'ljus linne', ljus: 'ljus', mork: 'mork' }[tema]) || (tema === 'glas-ljus' ? 'ljus glasdag' : tema === 'aurora-ljus' ? 'ljus glasdag auroradag' : arLjus(tema) ? 'ljus palett' : 'mork palett');
  // Närmaste ursprungliga tema, för sidor som bara kan de sex
  const gammaltTema = (t) => t.nativ || (t.id === 'glas' ? 'ljus' : t.id === 'aurora' ? 'ljus' : t.ljus ? 'ljus' : tillOk(t.yta)[1] > 0.012 && tillOk(t.yta)[2] > 220 && tillOk(t.yta)[2] < 320 ? 'mork' : 'noir');

  const TYPSNITT = {
    manrope: ["'Manrope',ui-sans-serif,system-ui,-apple-system,sans-serif", ''], inter: ["'Inter',ui-sans-serif,system-ui,sans-serif", 'Inter:wght@200..900'], nunito: ["'Nunito',ui-rounded,system-ui,sans-serif", 'Nunito:wght@200..900'], outfit: ["'Outfit',ui-sans-serif,system-ui,sans-serif", 'Outfit:wght@200..900'],
    grotesk: ["'Space Grotesk',ui-sans-serif,system-ui,sans-serif", 'Space+Grotesk:wght@300..700'], lexend: ["'Lexend',ui-sans-serif,system-ui,sans-serif", 'Lexend:wght@200..900'], fraunces: ["'Manrope',ui-sans-serif,system-ui,sans-serif", 'Fraunces:opsz,wght@9..144,300..800'], system: ["ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif", ''],
  };
  const typsnittLank = (s) => (TYPSNITT[s.typsnitt] || TYPSNITT.manrope)[1];
  const radieFaktor = (r) => (r <= 20 ? r / 20 : 1 + (r - 20) / 20 * 0.6);
  const KNAPP = { pill: '999px', mjuk: '13px', skarp: '7px', fyrkant: '2px' };

  // ───────────── CSS för alla val ─────────────
  const reglageCss = (sel, s) => {
    const t = sel.map((x) => x + '::-webkit-slider-thumb').join(','), m = sel.map((x) => x + '::-moz-range-thumb').join(','), i = sel.join(',');
    const bada = (regler) => `${t} { ${regler} } ${m} { ${regler} }`; let ut = '';
    if (s.reglage === 'linjal') ut += `${i} { height:44px !important; border-radius:0 !important; box-shadow:none !important; background:linear-gradient(90deg, transparent var(--v, 0%), color-mix(in srgb, var(--rb, var(--yta)) 74%, transparent) var(--v, 0%)), repeating-linear-gradient(90deg, var(--acc) 0 2.5px, transparent 2.5px max(10%, 30px)) center / 100% 62% no-repeat, repeating-linear-gradient(90deg, var(--acc) 0 1.5px, transparent 1.5px max(2%, 6px)) center / 100% 32% no-repeat !important; }`;
    if (s.reglage === 'stapel') ut += `${i} { height:14px !important; border-radius:99px !important; background:linear-gradient(90deg, var(--acc2), var(--acc) var(--v, 0%), var(--yta3) var(--v, 0%)) !important; }`;
    if (s.reglage === 'vatska') ut += `${i} { height:34px !important; border-radius:99px !important; box-shadow:inset 0 2px 6px rgba(0,0,0,.18), inset 0 0 0 1px var(--kant) !important; background:linear-gradient(180deg, rgba(255,255,255,.34), transparent 44%) 0 0 / var(--v, 0%) 100% no-repeat, linear-gradient(90deg, transparent var(--v, 0%), var(--yta3) var(--v, 0%)), linear-gradient(90deg, transparent var(--v, 0%), var(--bg) var(--v, 0%)), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 34' preserveAspectRatio='none'%3E%3Cpath d='M0 19q13 -9 26 0t26 0V34H0z' fill='%23fff' fill-opacity='.24'/%3E%3Cpath d='M0 24q13 8 26 0t26 0V34H0z' fill='%23000' fill-opacity='.09'/%3E%3C/svg%3E") 0 0 / 52px 100% repeat-x, linear-gradient(90deg, var(--acc), color-mix(in srgb, var(--acc) 72%, var(--acc2))) !important; animation:reglageVag ${{ lag: 9, medel: 6, hog: 3.4 }[s.vagor]}s linear infinite; }
      @keyframes reglageVag { to { background-position:0 0, 0 0, 0 0, 52px 0, 0 0; } }`;
    if (s.reglage === 'fyll') ut += `${i} { height:46px !important; border-radius:calc(14px * var(--rk, 1)) !important; overflow:hidden; background:linear-gradient(90deg, color-mix(in srgb, var(--acc) 88%, transparent) var(--v, 0%), var(--yta3) var(--v, 0%)) !important; }`;
    const hojd = { linjal: 40, stapel: 26, vatska: 34, fyll: 46 }[s.reglage], topp = s.reglage === 'stapel' ? '' : '';
    if (s.reglageKnopp === 'visare') ut += bada(`width:5px !important; height:${hojd || 26}px !important; border-radius:3px !important; border:0 !important; background:${s.reglage === 'fyll' ? '#fff' : 'var(--text)'} !important; box-shadow:0 1px 5px rgba(0,0,0,.35) !important;${topp}`);
    else if (s.reglageKnopp === 'ingen') ut += bada('width:1px !important; opacity:0 !important; box-shadow:none !important;');
    else if (s.reglage === 'linjal') ut += bada('width:26px !important; height:26px !important; border-radius:50% !important; border:0 !important; background:#fff !important; box-shadow:0 0 0 5px color-mix(in srgb, var(--acc) 30%, transparent), 0 3px 10px rgba(0,0,0,.3) !important;');
    else if (hojd) ut += bada(`width:${{ stapel: 24, vatska: 28, fyll: 10 }[s.reglage]}px !important; height:${{ stapel: 24, vatska: 28, fyll: 34 }[s.reglage]}px !important; border-radius:${s.reglage === 'fyll' ? 6 : 50}px !important; border:0 !important; background:#fff !important; box-shadow:0 2px 8px rgba(0,0,0,.3) !important;`);
    return ut;
  };
  // Strömbrytarnas utseende. V(tillägg) ger selektorn, så att Anpassa Aura kan rita samma knappar i smått
  const vaxelCss = (V, s) => { const ut = [];
    if (s.vaxel === 'smal') ut.push(`${V()} { box-sizing:border-box; width:42px; height:24px; border:solid transparent; border-width:6px 2px; background:var(--tog) padding-box !important; border-radius:8px / 12px; box-shadow:none !important; } ${V('::after')} { top:-5px; left:-2px; width:22px; height:22px; } ${V('.pa')} { background:color-mix(in srgb, var(--acc) 48%, transparent) padding-box !important; } ${V('.pa::after')} { background:var(--acc); transform:translateX(20px); }`);
    if (s.vaxel === 'kontur') ut.push(`${V()} { background:transparent !important; box-shadow:inset 0 0 0 2px color-mix(in srgb, var(--text) 30%, transparent) !important; } ${V('::after')} { top:5px; left:5px; width:16px; height:16px; background:color-mix(in srgb, var(--text) 46%, transparent); box-shadow:none; } ${V('.pa')} { box-shadow:inset 0 0 0 2px var(--acc) !important; } ${V('.pa::after')} { background:var(--acc); }`);
    const KRAFT = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.3' stroke-linecap='round'%3E%3Cpath d='M12 4v7.5M7.4 7a7 7 0 1 0 9.2 0'/%3E%3C/svg%3E")`;
    if (s.vaxel === 'knapp') ut.push(`${V()} { width:34px; height:34px; border-radius:min(50%, calc(50% * var(--rk, 1))); } ${V('::after')} { inset:8px; top:8px; left:8px; width:18px; height:18px; border-radius:0; background:var(--dim); box-shadow:none; -webkit-mask:${KRAFT} center/contain no-repeat; mask:${KRAFT} center/contain no-repeat; transform:none !important; } ${V(':active::after')} { width:18px; } ${V('.pa::after')} { background:var(--acc-ink); }`);
    if (s.vaxel === 'punkt') ut.push(`${V()} { width:26px; height:26px; background:none !important; box-shadow:none !important; } ${V('::after')} { top:7px; left:7px; width:12px; height:12px; background:color-mix(in srgb, var(--text) 24%, transparent); box-shadow:none; transform:none !important; } ${V('.pa::after')} { background:var(--ok); box-shadow:0 0 0 4px color-mix(in srgb, var(--ok) 26%, transparent); }`);
    if (s.vaxel === 'varde') ut.push(`${V()} { width:auto; min-width:40px; height:26px; padding:0 10px; display:inline-grid; place-items:center; background:var(--tog) !important; box-shadow:none !important; border-radius:var(--rp); } ${V('::after')} { position:static; width:auto; height:auto; background:none; box-shadow:none; content:'Av'; font-size:12px; font-weight:800; color:var(--dim); transform:none !important; } ${V('.pa')} { background:color-mix(in srgb, var(--acc) 22%, transparent) !important; } ${V('.pa::after')} { content:'På'; color:var(--acc); }`);
    return ut.join('\n'); };
  const DIA_CSS = (r) => `
    ${r} .dia { position:absolute; inset:0; --df:var(--acc); } ${r} .dia-svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
    ${r} .dia-sk { filter:blur(4px); opacity:.34; transform:translateY(var(--ds, 5px)); }
    ${r} .dia-p { position:absolute; width:6px; height:6px; margin:-3px 0 0 -3px; border-radius:50%; background:var(--df); box-shadow:0 0 0 2px var(--dbg, var(--yta)); } ${r} .dia-p.min { background:#5BA8F0; } ${r} .dia-p.max { background:#E8694A; }
    ${r} .dia-slut { position:absolute; width:10px; height:10px; margin:-5px 0 0 -5px; border-radius:50%; background:var(--df); box-shadow:0 0 0 3px var(--dbg, var(--yta)), 0 0 0 6px color-mix(in srgb, var(--df) 30%, transparent); } ${r} .dia-slut.prick { width:7px; height:7px; margin:-3.5px 0 0 -3.5px; box-shadow:none; }
    ${r} .dia-nu { position:absolute; top:-2px; bottom:-2px; width:0; border-left:1.5px dashed color-mix(in srgb, var(--text) 42%, transparent); }
    ${r} .dia-st { position:absolute; inset:0; display:flex; align-items:stretch; gap:var(--dg, 2px); } ${r} .dia-st > i { position:relative; flex:1 1 0; min-width:0; border-radius:var(--dr, 4px 4px 1px 1px); overflow:hidden; } ${r} .dia-st > i::after { content:''; position:absolute; left:0; right:0; bottom:0; height:var(--h); border-radius:var(--dr, 4px 4px 1px 1px); background:linear-gradient(180deg, color-mix(in srgb, var(--sf, var(--df)) 84%, #fff), var(--sf, var(--df))); opacity:.62; transition:height .6s cubic-bezier(.22,1,.36,1); }
    ${r} .dia-st > i.nu::after { opacity:1; } ${r} .dia-kolumner .dia-st > i { background:var(--yta3); } ${r} .dia-kolumner .dia-st > i::after { opacity:.9; }
    ${r} .dia.ror .dia-l { stroke-dasharray:1; stroke-dashoffset:0; animation:diaRita 1.3s cubic-bezier(.65,0,.35,1) both; } @keyframes diaRita { from { stroke-dashoffset:1; } } ${r} .dia.ror .dia-y { animation:diaTona .9s ease .35s both; } @keyframes diaTona { from { opacity:0; } } ${r} .dia.ror .dia-st > i::after { animation:diaVaxa .8s cubic-bezier(.22,1,.36,1) both; animation-delay:calc(var(--j, 0) * 14ms); } @keyframes diaVaxa { from { height:0; } }
    ${r} .dia.ror .dia-slut:not(.prick) { animation:diaPuls 2.6s ease-in-out 1.2s infinite; } @keyframes diaPuls { 50% { box-shadow:0 0 0 3px var(--dbg, var(--yta)), 0 0 0 9px color-mix(in srgb, var(--df) 14%, transparent); } }
    ${r} .mt { display:block; width:100%; height:100%; overflow:visible; font-family:inherit; } ${r} .mt text { fill:var(--text); font-variant-numeric:tabular-nums; letter-spacing:-.04em; } ${r} .mt .mt-e { fill:var(--dim); letter-spacing:0; }
    ${r} .mt-vag { animation:mtVag var(--mv, 4s) linear infinite; } ${r} .mt-vag.b { animation-duration:calc(var(--mv, 4s) * 1.6); animation-direction:reverse; } @keyframes mtVag { to { transform:translateX(-60px); } }
    ${r} .mt-ekg { stroke-dasharray:.34 .66; animation:mtEkg 2.4s linear infinite; } @keyframes mtEkg { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } } ${r} .mt-korn { animation:mtKorn var(--kt, 7s) ease-in-out infinite alternate; } @keyframes mtKorn { from { transform:translate(0, 0); } to { transform:translate(var(--kx, 6px), var(--ky, -6px)); } } ${r} .mt-stralar { transform-origin:60px 60px; animation:mtSnurr 60s linear infinite; } @keyframes mtSnurr { to { transform:rotate(360deg); } }
    ${r} .mt.stilla * { animation:none !important; }
    @media (prefers-reduced-motion: reduce) { ${r} .dia *, ${r} .mt * { animation:none !important; } }`;

  // o.aktiv = väljarna för den valda sidan i menyn, e = enhetens egna val
  const css = (s, t, o = {}) => {
    const e = o.enhet || normEnhet({}), R = '.aura.aura.aura.aura', ut = [], k = (x) => ut.push(x), latt = o.latt;
    const KORT = `${R} .kort:not(.hero):not(.forslag)`, kol = (sel) => sel.split(',').map((x) => `${R} ${x.trim()}`).join(', ');
    k(DIA_CSS('.aura'));
    // Färger: de ursprungliga temana är orörda, allt annat får sina färger härifrån
    if (!t.nativ) {
      k(`${R} { ${tokCss(t)} }`);
      if (t.glas) {
        k(`${R}.glasdag .bg { background:${t.bg}; } ${R}.glasdag .bg::before { content:''; position:absolute; inset:-80px; width:auto; height:auto; border-radius:0; opacity:1; background:${t.id === 'aurora' ? `radial-gradient(40% 44% at 20% 24%, #9FE7D6, transparent 64%), radial-gradient(44% 48% at 80% 18%, #CBBBF6, transparent 64%), radial-gradient(46% 50% at 58% 92%, #F6C4D8, transparent 64%), radial-gradient(34% 34% at 92% 72%, #B7D5F8, transparent 64%), ${t.bg}` : `var(--glasbild, radial-gradient(70% 60% at 30% 20%, #F4EFE6, #CBD5DE 70%)) center/cover`}; filter:blur(${t.id === 'aurora' ? 46 : 54}px) saturate(${t.id === 'aurora' ? 108 : 125}%) brightness(${t.id === 'aurora' ? 1 : 1.12}); }
          ${R}.glasdag .bg::after { content:''; position:absolute; inset:0; width:auto; height:auto; right:0; bottom:0; border-radius:0; filter:none; opacity:1; background:linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.2)); animation:none; }
          ${R}.glasdag .kort:not(.hero):not(.forslag) { background:linear-gradient(160deg, rgba(255,255,255,.82), rgba(255,255,255,.56) 55%, rgba(255,255,255,.5)); border:1px solid rgba(255,255,255,.72); backdrop-filter:blur(30px) saturate(160%); -webkit-backdrop-filter:blur(30px) saturate(160%); box-shadow:inset 0 1px 0 #fff, 0 22px 50px -30px ${genom(t.text, 0.42)}; }
          ${R}.glasdag .chip, ${R}.glasdag .flikar { background:rgba(255,255,255,.6); backdrop-filter:blur(22px); -webkit-backdrop-filter:blur(22px); border-color:rgba(255,255,255,.72); }`);
      } else {
        k(t.ljus ? `${R} .bg::before { background:radial-gradient(60% 50% at 15% 0%, ${t.g1}, transparent 60%), radial-gradient(50% 50% at 100% 100%, ${t.g2}, transparent 60%); }`
          : `${R} .bg::before { background:radial-gradient(circle, color-mix(in srgb, ${t.g1} 45%, transparent), transparent 60%); opacity:.34; } ${R} .bg::after { background:radial-gradient(circle, ${t.g2}, transparent 60%); opacity:.3; }`);
        if (!t.ljus) k(`${R} .hero-utan { background:radial-gradient(80% 90% at 85% 0%, color-mix(in srgb, var(--acc) 48%, ${t.yta}), ${t.bg} 75%); }`);
      }
      const [L, C, H] = tillOk(t.acc);
      k(t.ljus ? `${R} .forslag { background:linear-gradient(135deg, ${franOk(Math.min(L + 0.06, 0.68), C, H)}, ${franOk(Math.min(L, 0.56), C, H)} 70%); }` : `${R} .forslag { background:linear-gradient(135deg, ${franOk(0.33, C * 0.55, H)}, ${franOk(0.5, C * 0.9, H)} 62%, ${franOk(0.62, C, H)}); }`);
    } else if (t.egen || t.status) {
      k(`${R} { --acc:${t.acc};--acc2:${t.acc2};--acc-ink:${t.ink};--ok:${t.ok};--varn:${t.varn};--fel:${t.fel};--info:${t.info}; }`);
      if (t.egen) { const [L, C, H] = tillOk(t.acc);
        k(`${R} .nav-logo { background:linear-gradient(145deg, var(--acc2), var(--acc) 58%, color-mix(in srgb, var(--acc) 82%, #000)); color:var(--acc-ink); }`);
        k(t.glas ? `${R} .forslag { background:linear-gradient(150deg, color-mix(in srgb, var(--acc) 42%, transparent), color-mix(in srgb, var(--acc) 13%, transparent)); border-color:color-mix(in srgb, var(--acc) 35%, transparent); }` : `${R} .forslag { background:linear-gradient(135deg, ${franOk(t.ljus ? Math.min(L + 0.06, 0.68) : 0.34, t.ljus ? C : C * 0.6, H)}, ${franOk(t.ljus ? Math.min(L, 0.56) : 0.56, C, H)} 70%); }`); }
    }
    if (s.fyllning === 'slat') k(`${kol('.knapp.prim, .vxl.pa, .flik.pa, .glid, .nav-logo, .mm-spela')} { background-image:none !important; background-color:var(--acc) !important; } ${kol('.nav > .glid')} { background-color:var(--yta) !important; } ${kol('.nav-logo::after')} { display:none; } ${kol('.knapp')} { background-image:none; background-color:var(--yta2); } ${kol('.knapp.prim')} { background-color:var(--acc); }`);
    if (s.fyllning === 'tonad') k(`${kol('.knapp.prim, .flik.pa, .flikar > .glid, .mm-spela')} { background:color-mix(in srgb, var(--acc) 20%, var(--yta)) !important; color:var(--acc) !important; box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--acc) 38%, transparent) !important; } ${kol('.flikar.medglid > .flik.pa')} { color:var(--acc) !important; box-shadow:none !important; }`);

    // Form
    const rk = radieFaktor(s.radie); k(`${R} { --r:${s.radie}px; --rk:${f1(rk * 100) / 100}; --rp:${KNAPP[s.knappform]}; }`);
    if (s.ikonform === 'mjuk') k(`${kol('.kh-ik, .enh-ik, .chip-ik, .ikk, .rund')} { border-radius:calc(11px * var(--rk)) !important; }`);
    if (s.ikonform === 'utan') k(`${kol('.kh-ik')} { background:none !important; box-shadow:none !important; width:20px; } ${kol('.kh-ik ha-icon')} { --mdc-icon-size:18px !important; width:18px !important; height:18px !important; } ${kol('.enh:not(.pa) .enh-ik, .chip:not(.gnchip) .chip-ik, .scen:not(.pa) .scen-ik')} { background:none !important; box-shadow:none !important; }`);

    // Kortens yta
    const bas = t.yta, fast = latt && t.glas && s.opacitet == null && s.yta !== 'kontur';
    if (s.yta === 'fylld' || fast) k(`${KORT} { background:${fast ? genom(bas, t.ljus ? 0.94 : 0.9) : bas}; backdrop-filter:none; -webkit-backdrop-filter:none; }`);
    if (s.yta === 'platt') k(`${KORT} { background:${t.glas ? 'var(--yta2)' : t.yta2}; box-shadow:none; }`);
    if (s.yta === 'kontur') k(`${KORT} { background:transparent; box-shadow:none; border:1.5px solid color-mix(in srgb, var(--text) 17%, transparent); backdrop-filter:none; -webkit-backdrop-filter:none; }`);
    if (s.yta === 'glas' && !latt) k(`${KORT} { background:linear-gradient(160deg, ${genom(bas, t.ljus ? 0.8 : 0.66)}, ${genom(bas, t.ljus ? 0.56 : 0.42)}); backdrop-filter:blur(26px) saturate(165%); -webkit-backdrop-filter:blur(26px) saturate(165%); border-color:${t.ljus ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.13)'}; box-shadow:inset 0 1px 0 ${t.ljus ? '#fff' : 'rgba(255,255,255,.16)'}, var(--skugga); }`);
    if (s.opacitet != null) k(`${KORT}, ${kol('.chip:not(.gnchip), .flikar')} { background:${genom(bas, s.opacitet / 100)} !important; }`);
    if (s.oskarpa != null && !latt) k(`${KORT}, ${kol('.chip:not(.gnchip), .flikar')} { backdrop-filter:${s.oskarpa ? `blur(${s.oskarpa}px) saturate(150%)` : 'none'}; -webkit-backdrop-filter:${s.oskarpa ? `blur(${s.oskarpa}px) saturate(150%)` : 'none'}; }`);
    const sk = { av: 'none', mjuk: t.ljus ? `0 10px 30px -20px ${genom(t.text, 0.3)}` : '0 16px 36px -24px rgba(0,0,0,.7)', djup: t.ljus ? `0 2px 6px ${genom(t.text, 0.06)}, 0 34px 60px -28px ${genom(t.text, 0.5)}` : '0 2px 8px rgba(0,0,0,.3), 0 40px 70px -26px #000' }[s.skugga];
    if (sk) k(`${R} { --skugga:${sk}; } ${KORT} { box-shadow:${sk}; }`);
    if (s.kant === 'av') k(`${KORT}, ${kol('.chip, .flikar')} { border-color:transparent !important; ${sk ? '' : 'box-shadow:var(--skugga);'} }`);
    if (s.kant === 'tunn') k(`${KORT} { border:1px solid color-mix(in srgb, var(--text) 9%, transparent); }`);
    if (s.kant === 'tydlig') k(`${KORT}, ${kol('.chip, .flikar')} { border:1px solid color-mix(in srgb, var(--text) 20%, transparent); }`);
    if (s.kant === 'accent') k(`${KORT}, ${kol('.chip:not(.gnchip), .flikar')} { border:1px solid color-mix(in srgb, var(--acc) 44%, transparent); }`);
    if (s.tathet === 'kompakt') k(`${R} { --gap:11px; } ${KORT} { padding:13px 14px; } ${kol('.kh')} { margin-bottom:9px; } ${kol('.enheter')} { gap:8px; }`);
    if (s.tathet === 'luftig') k(`${R} { --gap:20px; } ${KORT} { padding:22px; } ${kol('.enheter')} { gap:16px; }`);
    if (s.gap) k(`${R} { --gap:${s.gap}px; } ${kol('.enheter')} { gap:${Math.max(6, Math.round(s.gap * 0.75))}px; }`);
    if (s.rubrik === 'vanlig') k(`${kol('.kh-t')} { text-transform:none; letter-spacing:-.01em; font-size:14px; font-weight:700; color:var(--text); }`);
    if (s.rubrik === 'stor') k(`${kol('.kh-t')} { text-transform:none; letter-spacing:-.025em; font-size:17px; font-weight:700; color:var(--text); } ${kol('.forslag .kh-t')} { color:#fff; }`);

    // Bakgrund
    const bgCss = (sel, b) => {
      if (b.farg) return `${sel} { background:${b.farg} !important; } ${sel}::before, ${sel}::after { display:none !important; }`;
      return `${sel} { background:${t.bg} !important; } ${sel}::before { content:'' !important; display:block !important; position:absolute !important; inset:-${Math.round(s.bgOskarpa * 1.6)}px !important; left:-${Math.round(s.bgOskarpa * 1.6)}px !important; top:-${Math.round(s.bgOskarpa * 1.6)}px !important; width:auto !important; height:auto !important; border-radius:0 !important; opacity:1 !important; animation:none !important; background:${b.bild} center/cover !important; filter:${s.bgOskarpa && !latt ? `blur(${s.bgOskarpa}px)` : 'none'} !important; }
        ${sel}::after { content:'' !important; display:block !important; position:absolute !important; inset:0 !important; width:auto !important; height:auto !important; border-radius:0 !important; filter:none !important; opacity:1 !important; animation:none !important; background:${genom(t.ljus ? t.bg : '#000000', s.bgMork / 100)} !important; }`;
    };
    const url = (x) => `url("${String(x).replace(/["\\\n]/g, '')}")`;
    if (s.bg === 'farg' && s.bgFarg) k(bgCss(`${R} .bg`, { farg: s.bgFarg }));
    if (s.bg === 'toning') k(bgCss(`${R} .bg`, { farg: `linear-gradient(${s.bgVinkel}deg, ${s.bgFarg || t.bg}, ${s.bgFarg2 || blanda(t.bg, t.acc, 0.35)})` }));
    if (s.bg === 'bild') k(bgCss(`${R} .bg`, { bild: s.bgBild ? url(s.bgBild) : `var(--glasbild, linear-gradient(160deg, ${t.bg}, ${t.g2}))` }));
    for (const [sida, b] of Object.entries(s.bgSidor)) k(bgCss(`${R}[data-sida="${sida}"] .bg`, b.farg ? b : { bild: url(b.bild) }));
    if (s.bgRum) k(bgCss(`${R}.harrumbild[data-sida="hem"] .bg`, { bild: 'var(--rumbild)' }));

    // Meny
    const A = o.aktiv || '.navk.pa', TEL = '@media not all and (min-width:1000px) and (min-height:580px)', BORD = '@media (min-width:1000px) and (min-height:580px)';
    if (s.navInne === 'ikoner') k(`${kol('.navk span')} { display:none; } ${BORD} { ${kol('.navk')} { height:52px; } }`);
    if (s.navInne === 'namn') k(`${kol('.navk svg, .navk ha-icon')} { display:none; } ${kol('.navk span')} { display:block; font-size:11.5px; } ${BORD} { ${kol('.navk')} { width:76px; height:38px; } }`);
    if (s.navInne === 'bada' || s.navInne === 'namn') k(`${TEL} { ${kol('.nav')} { overflow-x:auto; justify-content:flex-start; scrollbar-width:none; gap:2px; } ${kol('.nav::-webkit-scrollbar')} { display:none; } ${kol('.navk')} { flex:1 0 auto; width:auto; min-width:58px; padding:0 9px; height:52px; } ${kol('.navk span')} { display:block; font-size:${s.navInne === 'namn' ? 12.5 : 9.5}px; } }`);
    const AR = A.split(',').map((x) => `${R}${x.trim().replace(/^\.aura/, '')}`).join(', ');
    if (s.navMark === 'fylld') k(`${kol('.nav > .glid')} { background:${s.fyllning === 'slat' ? 'var(--acc)' : 'linear-gradient(140deg, var(--acc2), var(--acc) 64%)'} !important; box-shadow:0 10px 22px -10px color-mix(in srgb, var(--acc) 85%, transparent) !important; } ${AR} { color:var(--acc-ink) !important; }`);
    if (s.navMark === 'streck') k(`${kol('.nav > .glid')} { background:linear-gradient(var(--acc), var(--acc)) 0 50% / 3.5px 46% no-repeat !important; box-shadow:none !important; border-radius:0 !important; } ${TEL} { ${kol('.nav > .glid')} { background:linear-gradient(var(--acc), var(--acc)) 50% 100% / 44% 3px no-repeat !important; } }`);
    if (s.navMark === 'prick') k(`${kol('.nav > .glid')} { background:radial-gradient(circle at 50% calc(100% - 4px), var(--acc) 0 2.6px, transparent 3.2px) !important; box-shadow:none !important; border-radius:0 !important; }`);
    if (s.navForm === 'fast') k(`${TEL} { ${kol('.nav')} { left:0; right:0; bottom:0; height:calc(62px + env(safe-area-inset-bottom, 0px)); padding:0 8px env(safe-area-inset-bottom, 0px); border-radius:0; border-width:1px 0 0; box-shadow:none; } ${kol('.main')} { padding-bottom:calc(82px + env(safe-area-inset-bottom, 0px)); } }`);
    if (s.navTathet === 'kompakt') k(`${kol('.nav')} { gap:0; } ${BORD} { ${R} { grid-template-columns:72px minmax(0, 1fr); } ${kol('.navk')} { width:54px; height:46px; } } ${TEL} { ${kol('.nav')} { height:56px; } ${kol('.navk')} { height:42px; width:40px; } }`);
    if (!s.navLogga) k(`${kol('.nav-logo')} { display:none; }`);
    if (s.navAvdelare) k(`${BORD} { ${kol('.nav')} { border-right:1px solid var(--rad); } ${R} .main { padding-left:20px; } }`);
    // Rumsflikar
    if (s.rumStil === 'piller') k(`${kol('.topp .flikar')} { background:none !important; border-color:transparent !important; box-shadow:none !important; padding:0; gap:8px; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; } ${kol('.topp .flik:not(.pa)')} { background:var(--yta); box-shadow:inset 0 0 0 1px var(--kant); }`);
    if (s.rumStil === 'streck') k(`${kol('.topp .flikar')} { background:none !important; border-color:transparent !important; box-shadow:none !important; border-radius:0; padding:0; gap:2px; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; } ${kol('.topp .flikar > .glid')} { border-radius:0; box-shadow:none !important; background:linear-gradient(var(--acc), var(--acc)) 50% 100% / calc(100% - 24px) 3px no-repeat !important; } ${kol('.topp .flikar.medglid > .flik.pa, .topp .flik.pa')} { color:var(--text) !important; background:none !important; box-shadow:none !important; }`);
    if (s.rumStil === 'dold') k(`${kol('.topp .flikar')} { display:none !important; }`);
    if (s.toppSamla) k(`${kol('.topp-h')} { position:relative; } ${kol('.topp-h .samlade')} { position:absolute; right:0; top:calc(100% + 8px); z-index:40; display:none; flex-direction:column; align-items:stretch; gap:6px; padding:8px; min-width:190px; border-radius:calc(20px * var(--rk)); background:${genom(bas, 0.97)}; border:1px solid var(--kant); box-shadow:0 30px 60px -20px rgba(0,0,0,.45); } ${kol('.topp-h .samlade.oppen')} { display:flex; animation:samlaIn .28s cubic-bezier(.22,1,.36,1); } @keyframes samlaIn { from { opacity:0; transform:translateY(-8px) scale(.97); } } ${kol('.topp-h .samlade .chip')} { width:100% !important; height:auto !important; justify-content:flex-start !important; padding:6px 14px 6px 6px !important; background:var(--yta2) !important; box-shadow:none !important; border-radius:calc(14px * var(--rk)) !important; } ${kol('.topp-h .samlade .chip .txt, .topp-h .samlade .chip small')} { display:inline !important; }`);

    // Text
    if (s.typsnitt !== 'manrope') { k(`${R} { font-family:${TYPSNITT[s.typsnitt][0]}; }`); if (s.typsnitt === 'fraunces') k(`${kol('h1, h2, .hero-namn, .forslag-t, .kl-temp, .vk-temp, .jatte, .klocka')} { font-family:'Fraunces',Georgia,serif; letter-spacing:-.03em; }`); }

    // Fält
    const FALT = kol('.sokfalt, .todo-ny, label.todo-ny');
    if (s.falt === 'kontur') k(`${FALT} { background:none; box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--text) 22%, transparent); }`);
    if (s.falt === 'fylld') k(`${FALT} { background:var(--yta3); box-shadow:inset 0 -2px 0 color-mix(in srgb, var(--acc) 60%, transparent); }`);
    if (s.falt === 'linje') k(`${FALT} { background:none; border-radius:0; padding-inline:4px; box-shadow:inset 0 -1.5px 0 color-mix(in srgb, var(--text) 26%, transparent); }`);
    if (s.falt !== 'mjuk') k(`${FALT.split(', ').map((x) => x + ':focus-within').join(', ')} { box-shadow:inset 0 ${s.falt === 'kontur' ? '0 0 2px' : '-2px 0'} var(--acc); }`);

    // Enheternas rutor
    if (s.enhetBild === 'utan') k(`${kol('.enh .produkt')} { display:none; } ${kol('.enheter, .tiles')} { grid-auto-rows:minmax(118px, auto); }`);
    if (s.lampfarg === 'accent') k(`${kol('.enh')} { --c:${delar(t.acc).join(',')} !important; }`);
    if (s.lampfarg === 'aldrig') k(`${kol('.enh')} { --c:${delar(t.text).join(',')} !important; }`);
    const C = 'rgb(var(--c, 255,190,110))';
    if (s.tillstand === 'aldrig') k(`${kol('.enh.pa')} { background:var(--yta2); box-shadow:none; }`);
    if (s.tillstand === 'alltid') k(`${kol('.enh:not(.pa):not(.av)')} { background:color-mix(in srgb, var(--acc) 8%, var(--yta2)); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--acc) 16%, transparent); }`);
    if (s.tillstand !== 'aldrig' && s.tillstandSom === 'kant') k(`${kol('.enh.pa')} { background:var(--yta2); box-shadow:inset 0 0 0 2px ${C}; }`);
    if (s.tillstand !== 'aldrig' && s.tillstandSom === 'fylld') k(`${kol('.enh.pa')} { --acc:#17130D; --acc2:#3A3226; --acc-ink:#fff; --tog:rgba(23,19,13,.24); background:linear-gradient(160deg, color-mix(in srgb, ${C} 88%, #fff), ${C}); color:#17130D; box-shadow:0 16px 30px -18px ${C}; } ${kol('.enh.pa .enh-sub, .enh.pa .enh-watt')} { color:rgba(23,19,13,.68); } ${kol('.enh.pa .enh-txt')} { text-shadow:none; } ${kol('.enh.pa .enh-ik')} { background:rgba(255,255,255,.5); color:#17130D; } ${kol('.enh.pa .vxl.pa')} { background:rgba(23,19,13,.32); box-shadow:none; } ${kol('.enh.pa .enh-bar')} { background:rgba(23,19,13,.18); } ${kol('.enh.pa .enh-bar i')} { background:#17130D; }`);
    if (s.tillstand !== 'aldrig' && s.tillstandSom === 'knapp') k(`${kol('.enh.pa')} { background:var(--yta2); box-shadow:none; } ${kol('.enh.pa .enh-ik')} { background:${C}; color:#17130D; box-shadow:0 8px 18px -8px ${C}; }`);
    if (s.ikonVila === 'accent') k(`${kol('.enh .enh-ik, .kh-ik')} { color:var(--acc); } ${kol('.forslag .kh-ik')} { color:#fff; }`);
    if (s.ikonNiva) k(`${kol('.enh.dim.pa .enh-ik')} { background:radial-gradient(circle, ${t.glas ? t.yta : 'var(--yta)'} 0 61%, transparent 63%), conic-gradient(${C} var(--fyll), color-mix(in srgb, var(--text) 14%, transparent) 0); } ${kol('.enh.dim.pa button.enh-ik::after')} { display:none; }`);
    if (s.otillganglig === 'streckad') k(`${kol('.enh.av')} { opacity:.82; background:transparent; box-shadow:none; outline:1.5px dashed color-mix(in srgb, var(--text) 30%, transparent); outline-offset:-1.5px; }`);
    if (s.otillganglig === 'somav') k(`${kol('.enh.av')} { opacity:1; }`);
    if (s.lampor === 'rader') k(`${kol('.enheter, .tiles')} { grid-template-columns:1fr !important; grid-auto-rows:auto !important; gap:6px !important; align-content:start; } ${kol('.enh')} { flex-direction:row; align-items:center; justify-content:flex-start; gap:12px; min-height:56px; padding:9px 12px; border-radius:calc(16px * var(--rk)); } ${kol('.enh-topp')} { display:contents; } ${kol('.enh .vxl')} { order:3; } ${kol('.enh .enh-sl')} { display:none; } ${kol('.enh .enh-txt')} { flex:1; min-width:0; margin:0; } ${kol('.enh .enh-namn')} { -webkit-line-clamp:1; } ${kol('.enh .produkt')} { display:none; } ${kol('.enh .enh-bar')} { left:0; right:0; bottom:0; width:100%; height:3px; border-radius:0; } ${kol('.enh .enh-foto, .enh.foto::before')} { display:none; } ${kol('.enh-plugg .enh-txt')} { max-width:none; } ${BORD} { ${kol('.ljuslay .rumsek')} { flex:none; min-height:0; margin-bottom:18px; } ${kol('.ljuslay .tiles')} { flex:none; min-height:0; grid-template-columns:repeat(2, minmax(0, 1fr)) !important; grid-template-rows:none !important; } }`);
    if (s.lampor === 'runda') k(`${kol('.enh')} { align-items:center; justify-content:center; gap:8px; text-align:center; } ${kol('.enh .enh-topp')} { justify-content:center; } ${kol('.enh .enh-topp .vxl')} { display:none; } ${kol('.enh .enh-ik')} { width:58px; height:58px; } ${kol('.enh .enh-ik ha-icon')} { --mdc-icon-size:26px !important; width:26px !important; height:26px !important; } ${kol('.enh.pa .enh-ik')} { background:${C}; color:#17130D; box-shadow:0 12px 26px -10px ${C}; } ${kol('.enh .produkt')} { display:none; } ${kol('.enh .enh-bar')} { left:28%; width:44%; } ${kol('.enh-plugg .enh-txt')} { max-width:none; } ${BORD} { ${kol('.ljuslay .rumsek')} { flex:none; min-height:0; margin-bottom:18px; } ${kol('.ljuslay .tiles')} { flex:none; min-height:0; grid-template-columns:repeat(auto-fill, minmax(138px, 1fr)) !important; grid-template-rows:none !important; grid-auto-rows:138px !important; } }`);
    if (s.lampor === 'slider') k(`${kol('.enh.dim .enh-bar')} { left:14px; width:calc(100% - 28px); bottom:12px; height:8px; border-radius:99px; } ${kol('.enh.dim .enh-txt')} { margin-bottom:16px; } ${kol('.enh-sl')} { position:absolute; left:10px; right:10px; bottom:2px; width:calc(100% - 20px); height:28px !important; opacity:.001; cursor:ew-resize; z-index:3; }`);
    k(`@media (max-width:639px) { ${s.mobilkol !== 2 ? `${kol('.enheter')} { grid-template-columns:repeat(${s.mobilkol}, minmax(0, 1fr)) !important; }` : ''} ${s.mobilkol === 3 ? `${kol('.enh')} { padding:10px; } ${kol('.enh .enh-namn')} { font-size:12.5px; } ${kol('.enh .vxl')} { transform:scale(.82); transform-origin:100% 0; }` : ''} }`);
    // Strömbrytare
    k(vaxelCss((x = '') => kol(`.vxl${x}`), s));

    // Kort för kort
    if (s.hjalte === 'kompakt') k(`${kol('.kort.hero')} { min-height:150px !important; flex:0 0 150px !important; } ${kol('.hero .hero-namn')} { font-size:26px; }`);
    if (s.hjalte === 'dold') k(`${kol('.kort.hero')} { display:none !important; }`);
    if (s.termostat === 'kompakt') k(`${kol('.vmkort .vm-bild')} { display:none; } ${kol('.vmkort .vm-topp')} { flex-direction:row; align-items:center; } ${kol('.vmkort .vm-nu b')} { font-size:34px; } ${kol('.vmkort .vm-mal')} { padding:4px; } ${kol('.vmkort .vm-mal button')} { width:38px; height:38px; } ${kol('.vmkort .vm-mal b')} { font-size:19px; } ${kol('.vmkort .vm-chips.pre')} { display:none; } ${BORD} { ${kol('.vmlay')} { grid-auto-rows:154px; align-content:start; } ${kol('.vmlay > .met-kompakt')} { overflow-y:auto; } }`);
    if (s.termostat === 'linjar' || s.termostat === 'matare') k(`${kol('.vmkort .vm-bild')} { display:none; }`);
    k(`.vm-linje { position:relative; width:100%; height:9px; margin:16px 0 12px; border-radius:99px; background:linear-gradient(90deg, #5BA8F0, #7FC4C0 34%, #D9B25F 56%, #EE9A4A 76%, #E8694A); } .vm-linje i { position:absolute; top:50%; left:var(--nu); width:20px; height:20px; margin:-10px 0 0 -10px; border-radius:50%; background:#fff; box-shadow:0 0 0 4px var(--yta), 0 6px 14px rgba(0,0,0,.35); transition:left .8s cubic-bezier(.22,1,.36,1); } .vm-linje u { position:absolute; top:-7px; bottom:-7px; left:var(--mal); width:3px; margin-left:-1.5px; border-radius:3px; background:var(--text); transition:left .5s cubic-bezier(.22,1,.36,1); } .vm-matare { width:min(168px, 100%); aspect-ratio:1; margin:-4px auto -8px; flex:none; } @container vm (max-height:290px) { .vm-matare { width:104px; margin:-8px 0; } .vm-topp:has(.vm-matare) .vm-nu b, .vm-topp:has(.vm-matare) .vm-nu small { display:none; } .vm-topp:has(.vm-linje) { flex-direction:column; align-items:stretch; gap:0; } .vm-linje { margin:12px 0 8px; } }`);
    // Scener. Kolumnerna räknas på kortets egen bredd: så många man valt, men färre när en ruta annars blir för smal
    const SL = '[data-s="scener"] .scenlista', SC = SL + ' > .scen', KP = { kompakt: 14, luftig: 22 }[s.tathet] || 18, spalter = (mal, minst, gap) => `repeat(auto-fill, minmax(${mal ? `max(${minst}px, calc((100% - ${(mal - 1) * gap}px) / ${mal}))` : minst + 'px'}, 1fr))`;
    if (s.scener === 'brickor' && s.scenKol > 1) k(`${kol(SL)} { display:grid; grid-template-columns:${spalter(2, 132, 8)}; } ${kol(SC)} { gap:10px; padding:9px; font-size:13.5px; } ${kol(SC + ' > div')} { min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' .scen-ik')} { width:36px; height:36px; border-radius:12px; }`);
    if (s.scener === 'rutnat') k(`${kol(SL)} { display:grid; grid-template-columns:${spalter(s.scenKol, s.scenKol > 3 ? 74 : s.scenKol > 2 ? 80 : 94, 8)}; } ${kol(SC)} { flex-direction:column; align-items:flex-start; justify-content:space-between; gap:12px; min-height:92px; padding:${s.scenKol > 3 ? '10px 8px' : '11px 10px'}; font-size:${s.scenKol > 3 ? 11.5 : 13}px; line-height:1.18; text-align:left; } ${kol(SC + ' > div')} { width:100%; min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' small')} { display:none; }${s.scenKol > 2 ? ` ${BORD} { ${kol('.ljuslay:not(.fritt) ' + SC)} { padding:10px 8px; font-size:11.5px; } }` : ''}`);
    if (s.scener === 'ikoner') k(`${kol(SL)} { display:grid; grid-template-columns:${spalter(s.scenKol, s.scenKol > 4 ? 54 : 68, 6)}; gap:14px 6px; } ${kol(SC)} { flex-direction:column; justify-content:flex-start; gap:7px; padding:2px 0; font-size:12px; line-height:1.2; text-align:center; background:none; box-shadow:none; overflow:visible; } ${kol(SC + '.pa')} { background:none; box-shadow:none; } ${kol(SC + '.pa::after')} { display:none; } ${kol(SC + ' > div')} { width:100%; min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' small')} { display:none; } ${kol(SC + ' .scen-ik')} { width:54px; height:54px; border-radius:50%; } ${kol(SC + ' .scen-ik ha-icon')} { --mdc-icon-size:24px !important; width:24px !important; height:24px !important; }`);
    if (s.scener === 'band') k(`${kol(SL)} { flex-direction:row; align-items:stretch; overflow-x:auto; overscroll-behavior-x:contain; scroll-snap-type:x proximity; scrollbar-width:none; margin-inline:-${KP}px; padding-inline:${KP}px; scroll-padding-inline:${KP}px; } ${kol(SL + '::-webkit-scrollbar')} { display:none; } ${kol(SC)} { flex:0 0 106px; width:106px; flex-direction:column; align-items:flex-start; justify-content:space-between; gap:12px; min-height:96px; padding:11px; font-size:13px; line-height:1.18; text-align:left; scroll-snap-align:start; } ${kol(SC + ' > div')} { width:100%; min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' small')} { display:none; }
      ${BORD} { ${kol('.ljuslay:not(.fritt)')} { grid-template-columns:minmax(0, 1fr) !important; grid-template-rows:${s.scenPlats === 'sist' ? 'minmax(0, 1fr) auto' : 'auto minmax(0, 1fr)'}; } ${kol('.ljuslay:not(.fritt) > [data-s="ljusrum"]')} { opacity:.999; /* Chrome målar annars svarta hörn */ } ${kol('.ljuslay:not(.fritt) ' + SL)} { flex-wrap:wrap; overflow:visible; margin-inline:0; padding-inline:0; } ${kol('.ljuslay:not(.fritt) ' + SC)} { flex:1 0 118px; max-width:200px; min-height:88px; } }`);
    if (s.scener === 'chips') k(`${kol(SL)} { flex-direction:row; flex-wrap:wrap; } ${kol('[data-s="scener"] .scen')} { width:auto; flex:0 1 auto; border-radius:var(--rp); padding:6px 16px 6px 6px; } ${kol('[data-s="scener"] .scen small')} { display:none; } ${kol('[data-s="scener"] .scen-ik')} { width:32px; height:32px; border-radius:50%; }`);
    if (s.scener === 'rader') k(`${kol(SL)} { gap:0; } ${kol('[data-s="scener"] .scen')} { border-radius:0; background:none; padding:11px 4px; box-shadow:inset 0 -1px 0 var(--rad); } ${kol('[data-s="scener"] .scen-ik')} { width:32px; height:32px; }`);
    if (!s.scenText) k(`${kol(SL + '.scenval > .scen:not(.pa) small')} { display:none; }`);
    if (s.scenPlats === 'sist') k(`${kol('.ljuslay > [data-s="scener"]')} { order:2; } ${BORD} { ${kol('.ljuslay:not(.fritt)')} { grid-template-columns:minmax(0, 1fr) 300px; } }`);
    if (s.energi === 'kompakt') k(`${kol('.eh-brk, .met-kompakt .vd-fot')} { display:none; } ${kol('.eh-staplar')} { height:84px !important; } ${kol('.eh-kpi b')} { font-size:16px; }`);
    if (s.energi === 'detaljerad') k(`${kol('.eh-brk')} { gap:12px; } ${kol('.eh-kpi b')} { font-size:22px; } ${kol('.eh-brk-bar, .tl-bar')} { height:9px; border-radius:5px; }`);
    k(`${BORD} { ${R} .hem.egna > .kol { overflow-y:auto; scrollbar-width:none; } ${R} .hem.egna > .kol::-webkit-scrollbar { display:none; } ${R} .hem.egna > .kol > .kort { flex-shrink:0; flex-basis:auto; } ${R} .hem.egna > .kol > .enheter-kort { min-height:300px; } ${R} .hem.egna > .kol > .hero { min-height:170px; } ${R} .hem.egna > .kol > .forslag { flex-grow:.25; } }`);
    s.ordning.forEach((n, i) => k(`${R} .hem [data-s="${n}"] { order:${i + 1}; }`));

    // Staplar och mätare i hela Aura
    const stapR = { topp: '7px 7px 3px 3px', bada: '99px', rak: '1px' }[s.stapelform];
    if (s.stapelform !== 'topp') k(`${kol('.stapel i, .eh-stapel i, .minibars i')} { border-radius:${stapR} !important; }`);
    k(`${R} { --dr:${{ topp: '5px 5px 1px 1px', bada: '99px', rak: '1px' }[s.stapelform]}; }`);
    if (!s.matarskala) k(`${kol('.kl-mm small, .axel, .eh-axel')} { display:none; }`);
    if (s.rutnat === 'av') k(`${kol('.kl-graf .kl-band')} { opacity:0; }`);
    if (s.matarfarg === 'status') k(`${kol('.eb-bar > i, .tl-bar i, .eh-stapel i, .kl-gauge-bar > i')} { background:linear-gradient(90deg, var(--ok), color-mix(in srgb, var(--varn) 55%, var(--ok)), var(--fel)) !important; } ${kol('.eh-stapel i')} { background:linear-gradient(0deg, var(--ok), color-mix(in srgb, var(--varn) 55%, var(--ok)), var(--fel)) !important; } ${kol('.kl-ring .kl-ring-v')} { stroke:var(--ok); }`);
    if (s.matarfarg === 'neutral') k(`${kol('.eb-bar > i, .tl-bar i, .eh-stapel i, .kl-gauge-bar > i')} { background:color-mix(in srgb, var(--text) 42%, var(--yta3)) !important; } ${kol('.kl-ring .kl-ring-v')} { stroke:var(--dim); }`);
    if (s.serier !== 'tema') serier(s, t).forEach((f, i) => k(`${kol(`.tl-lista > :nth-child(6n + ${i + 1}) .tl-bar i, .eh-brk > :nth-child(6n + ${i + 1}) .eh-brk-bar i`)} { background:${f} !important; } ${kol(`.eh-brk > :nth-child(6n + ${i + 1}) b`)} { color:${f}; }`));
    k(reglageCss([`${R} input[type=range]:not(.enh-sl)`], s));
    k('.kl-gauge-stapel { display:inline-flex; align-items:center; gap:6px; } .kl-gauge-bar { display:inline-block; width:40px; height:5px; border-radius:3px; background:var(--yta3); vertical-align:middle; position:relative; } .kl-gauge-bar > i { position:absolute; left:0; top:0; bottom:0; border-radius:3px; background:linear-gradient(90deg, var(--acc2), var(--acc)); } .kl-ring.full { transform:rotate(-90deg); }');

    // Den här skärmen: storlek, natt, rörelse och prestanda
    if (e.storlek !== 100) k(`${R} { zoom:${e.storlek / 100}; min-height:calc(100dvh / ${e.storlek / 100}); } ${BORD} { ${R} { height:calc(var(--h, 100dvh) / ${e.storlek / 100}); min-height:0; } ${e.storlek > 100 ? `${R} .hem > .kol { overflow-y:auto; scrollbar-width:none; } ${R} .hem > .kol > .kort { flex-shrink:0; }` : ''} }`);
    k(`.aura > .nattdim { position:fixed; inset:0; z-index:9000; background:#000; opacity:0; pointer-events:none; transition:opacity 2.5s ease; } .aura.nattnu > .nattdim { opacity:${e.nattDim / 100}; }`);
    if (!s.diaRorelse || e.rorelse !== 'full' || latt) k(`${kol('.dia *, .mt *, .kl-graf svg, .kl-pkt, .stapel i, .minibars i')} { animation:none !important; }`);
    if (e.rorelse === 'lugn' || latt) k(`${kol('.bg::before, .bg::after, .hero-bild, .kl-bg, .fs-sym, .nav-logo::after, .mm-hero, .gnk-o::before, .mm-bild')} { animation:none !important; }`);
    if (e.rorelse === 'av') k(`${R} *, ${R} *::before, ${R} *::after { animation-duration:.001s !important; animation-delay:0s !important; animation-iteration-count:1 !important; transition-duration:.001s !important; }`);
    if (latt) k(`${R} *, ${R} *::before { backdrop-filter:none !important; -webkit-backdrop-filter:none !important; } ${kol('.nav, .chip:not(.gnchip), .flikar')} { background:${genom(bas, 0.96)} !important; } ${kol('.mm-bg')} { display:none; }`);
    return ut.join('\n');
  };

  // Runda hörn och textvikt sitter på hundratals ställen i Auras CSS: skrivs om när man valt något annat än standard
  const formCss = (text, s) => {
    const rk = radieFaktor(s.radie), rund = rk !== 1 || s.knappform !== 'pill', vikt = s.textvikt !== 'normal' || s.siffror !== 'tunna'; if (!rund && !vikt) return text;
    const ror = /\.vxl|-vxl|range|bar\b|prog|prick|dot|pkt|-p\b|\.eq|knopp|thumb|\.dia|\.mt/;
    const W = { latt: { 900: 750, 800: 640, 700: 560, 600: 500 }, normal: {}, kraftig: { 600: 700, 700: 800, 500: 600 } }[s.textvikt], S = { tunna: {}, normala: { 200: 460, 300: 520 }, feta: { 200: 760, 300: 760, 400: 700 } }[s.siffror];
    return text.replace(/([^{}]+)\{([^{}]*)\}/g, (hela, sel, kropp) => {
      let b = kropp;
      if (rund && b.includes('border-radius') && !ror.test(sel)) b = b.replace(/border-radius:([^;}]+)/g, (m, v) => 'border-radius:' + v.replace(/\b(\d+(?:\.\d+)?)px/g, (x, n) => (+n >= 90 ? 'var(--rp, 999px)' : +n >= 7 && +n <= 42 && rk !== 1 ? `calc(${n}px * var(--rk, 1))` : x)));
      if (vikt && b.includes('font-weight')) b = b.replace(/font-weight:(\d+)/g, (m, n) => `font-weight:${W[n] || S[n] || n}`);
      return b === kropp ? hela : `${sel}{${b}}`;
    });
  };
  // Fönster som ligger utanför dashboarden (lampor, larm, detaljer) och – om man vill – Home Assistants egna
  const ytterCss = (s, t, e, latt) => {
    const P = ':is([id^="aura-"])', ut = [`${P} { ${tokCss(t.glas ? { ...t, glas: false } : t)} --rk:${f1(radieFaktor(s.radie) * 100) / 100}; --rp:${KNAPP[s.knappform]}; --dr:${{ topp: '5px 5px 1px 1px', bada: '99px', rak: '1px' }[s.stapelform]}; }`];
    if (s.typsnitt !== 'manrope') ut.push(`${P}, ${P} button, ${P} input { font-family:${TYPSNITT[s.typsnitt][0]} !important; }`);
    ut.push(reglageCss(['#aura-ljus .lp-r.ljus', '#aura-port .pp-r'], s), DIA_CSS(P));
    if (s.fonster === 'glas' && !latt) ut.push(`#aura-ljus .lp, #aura-detalj .ad { background:${genom(t.yta, t.ljus ? 0.72 : 0.62)} !important; backdrop-filter:blur(34px) saturate(170%); -webkit-backdrop-filter:blur(34px) saturate(170%); box-shadow:inset 0 1px 0 ${genom('#FFFFFF', t.ljus ? 0.8 : 0.16)}, 0 40px 100px rgba(0,0,0,.4) !important; }`);
    if (e.blad === 'full') ut.push('@media (min-width:601px) { #aura-ljus, #aura-detalj { place-items:end stretch !important; } #aura-ljus .lp, #aura-detalj .ad { width:100vw !important; max-width:none !important; border-radius:32px 32px 0 0 !important; } }');
    if (latt) ut.push(`${P} { backdrop-filter:none !important; -webkit-backdrop-filter:none !important; }`);
    if (e.rorelse === 'av') ut.push(`${P}, ${P} * { animation-duration:.001s !important; transition-duration:.001s !important; }`);
    return ut.join('\n');
  };
  const haCss = (t) => `html { --primary-color:${t.acc} !important; --accent-color:${t.acc2} !important; --text-primary-color:${t.ink} !important; --primary-background-color:${t.bg} !important; --secondary-background-color:${t.yta2} !important; --card-background-color:${t.yta} !important; --ha-card-background:${t.yta} !important; --dialog-surface:${t.yta}; --ha-dialog-surface-background:${t.yta} !important; --mdc-theme-surface:${t.yta} !important; --mdc-theme-primary:${t.acc} !important; --primary-text-color:${t.text} !important; --secondary-text-color:${t.dim} !important; --disabled-text-color:${t.svag} !important; --divider-color:${t.rad} !important; --sidebar-background-color:${t.bg} !important; --sidebar-text-color:${t.text} !important; --sidebar-icon-color:${t.dim} !important; --sidebar-selected-icon-color:${t.acc} !important; --sidebar-selected-text-color:${t.acc} !important; --app-header-background-color:${t.bg} !important; --app-header-text-color:${t.text} !important; --state-active-color:${t.acc} !important; --success-color:${t.ok} !important; --warning-color:${t.varn} !important; --error-color:${t.fel} !important; --info-color:${t.info} !important; --switch-checked-color:${t.acc} !important; }`;

  // ───────────── Diagram ─────────────
  // Mjuk kurva som aldrig slår över mätvärdena (monoton kubisk)
  const kurvD = (p, form) => {
    const q = (x) => x.toFixed(1); if (!p.length) return '';
    if (form === 'steg') return p.reduce((d, b, i) => d + (i ? `H${q(b[0])}V${q(b[1])}` : `M${q(b[0])} ${q(b[1])}`), '');
    if (form === 'rak' || p.length < 3) return p.map((b, i) => `${i ? 'L' : 'M'}${q(b[0])} ${q(b[1])}`).join('');
    const n = p.length, dx = [], m = [], k = []; for (let i = 0; i < n - 1; i++) { dx[i] = Math.max(1e-6, p[i + 1][0] - p[i][0]); m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    k[0] = m[0]; k[n - 1] = m[n - 2]; for (let i = 1; i < n - 1; i++) k[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = `M${q(p[0][0])} ${q(p[0][1])}`; for (let i = 0; i < n - 1; i++) d += `C${q(p[i][0] + dx[i] / 3)} ${q(p[i][1] + k[i] * dx[i] / 3)} ${q(p[i + 1][0] - dx[i] / 3)} ${q(p[i + 1][1] - k[i + 1] * dx[i] / 3)} ${q(p[i + 1][0])} ${q(p[i + 1][1])}`;
    return d;
  };
  const fack = (p, t0, t1, n) => { const ut = Array.from({ length: n }, () => []); p.forEach((x) => { const i = Math.floor((x.t - t0) / (t1 - t0) * n); if (i >= 0 && i <= n) ut[Math.min(n - 1, i)].push(x.v); }); let sist = (p.find((x) => x.t >= t0) || p[0] || { v: 0 }).v;
    return ut.map((l, i) => { if (!l.length) l = [sist]; sist = l[l.length - 1]; return { t: t0 + (i + 0.5) / n * (t1 - t0), v: l.reduce((a, b) => a + b, 0) / l.length, lo: Math.min(...l), hi: Math.max(...l) }; }); };
  /* p = [{t, v}], t0–t1 = tiden som visas, lo–hi = värdeskalan. band = [från, till, färg], linjer = värden, lodrat = tider, nu = tiden just nu.
     Ger ett färdigt <div class="dia"> som fyller sin ruta. staplar = antal staplar, annars räknas det fram */
  const diagram = (o) => {
    const s = o.s, p = o.p.filter((x) => x && isFinite(x.v)); if (p.length < 2) return '';
    const t0 = o.t0 ?? p[0].t, t1 = o.t1 ?? p[p.length - 1].t, farg = o.farg || 'var(--acc)', id = o.id || 'dia', still = o.stilla || !s.diaRorelse, lo = o.lo ?? Math.min(...p.map((x) => x.v)), hi = o.hi ?? Math.max(...p.map((x) => x.v));
    const X = (t) => klamp((t - t0) / (t1 - t0 || 1), 0, 1) * 1000, Y = (v) => 1000 - klamp((v - lo) / (hi - lo || 1), 0, 1) * 1000, typ = s.diagram, pr = (v) => (v / 10).toFixed(2) + '%';
    let grund = '', linje = '', skugga = '', html = '', sk = 0;
    const ruta = { av: 0, harstreck: 0.16, subtilt: 0.3, tydligt: 0.5 }[s.rutnat], streck = s.rutnat === 'harstreck' ? '' : ' stroke-dasharray="2 4"';
    if (o.band) grund += `<rect x="0" y="${f1(Y(o.band[1]))}" width="1000" height="${f1(Math.max(0, Y(o.band[0]) - Y(o.band[1])))}" fill="${o.band[2]}" opacity=".09"/>`;
    if (ruta && typ !== 'minimal') { (o.linjer || []).forEach((v) => { grund += `<path d="M0 ${f1(Y(v))}H1000" stroke="${o.band ? o.band[2] : 'var(--text)'}" stroke-opacity="${o.band ? ruta : ruta * 0.6}"${streck} vector-effect="non-scaling-stroke"/>`; }); (o.lodrat || []).forEach((t) => { const x = X(t); if (x > 12 && x < 988) grund += `<path d="M${f1(x)} 0V1000" stroke="var(--text)" stroke-opacity="${ruta * 0.5}"${streck} vector-effect="non-scaling-stroke"/>`; }); }
    if (typ === 'staplar' || typ === 'kolumner') {
      const n = o.staplar || (typ === 'kolumner' ? 18 : 24), f = fack(p, t0, t1, n), iNu = o.nu != null ? klamp(Math.floor((o.nu - t0) / (t1 - t0) * n), 0, n - 1) : n - 1;
      html += `<div class="dia-st" style="--dg:${typ === 'kolumner' ? 3 : 2}px">${f.map((x, i) => `<i class="${i === iNu ? 'nu' : ''}" style="--h:${Math.max(4, 100 - Y(x.v) / 10).toFixed(1)}%;--j:${i}"></i>`).join('')}</div>`;
    } else {
      const form = typ === 'steg' ? 'steg' : s.kurva, glest = typ === 'mjuk' || typ === 'band' || p.length > 160 ? fack(p, t0, t1, Math.min(typ === 'mjuk' ? 20 : typ === 'band' ? 32 : 120, Math.max(8, p.length))) : null;
      const kalla = glest ? [{ t: p[0].t, v: p[0].v }, ...glest.slice(1, -1), { t: p[p.length - 1].t, v: p[p.length - 1].v }] : p, pt = kalla.map((x) => [X(x.t), Y(x.v)]), d = kurvD(pt, form), slut = pt[pt.length - 1];
      const b = s.linje * (typ === 'minimal' ? 0.7 : typ === 'mjuk' ? 1.2 : 1), join = form === 'mjuk' ? 'round' : 'miter', drag = (w, op, extra = '') => `<path d="${d}" fill="none" stroke="${farg}" stroke-width="${f1(w)}" stroke-opacity="${op}" stroke-linejoin="${join}" stroke-linecap="round" vector-effect="non-scaling-stroke"${extra}/>`;
      if (typ === 'band') { const g = glest, opp = kurvD(g.map((x) => [X(x.t), Y(x.hi)]), 'mjuk'), ner = kurvD(g.map((x) => [X(x.t), Y(x.lo)]).reverse().map((q) => [-q[0], q[1]]), 'mjuk').replace(/(-?\d+\.\d) (-?\d+\.\d)/g, (m, x, y) => `${f1(-x)} ${y}`);
        grund += `<path class="dia-y" d="${opp}${ner.replace(/^M/, 'L')}Z" fill="${farg}" fill-opacity="${Math.max(0.12, s.fyll / 100 * 0.55).toFixed(2)}"/>`; }
      else if (s.fyll > 0 && typ !== 'minimal') { const a = s.fyll / 100 * (typ === 'mjuk' ? 0.8 : 1);
        grund += s.fyllSort === 'platt' ? '' : `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${farg}" stop-opacity="${a.toFixed(2)}"/><stop offset=".7" stop-color="${farg}" stop-opacity="${(a * 0.16).toFixed(3)}"/><stop offset="1" stop-color="${farg}" stop-opacity="0"/></linearGradient></defs>`;
        grund += `<path class="dia-y" d="${d}L${f1(slut[0])} 1000L${f1(pt[0][0])} 1000Z" fill="${s.fyllSort === 'platt' ? farg : `url(#${id})`}"${s.fyllSort === 'platt' ? ` fill-opacity="${(a * 0.4).toFixed(2)}"` : ''}/>`; }
      if (typ === 'glod') linje += drag(b * 7, 0.07) + drag(b * 4.4, 0.11) + drag(b * 2.6, 0.2);
      else if (typ === 'klassisk' || typ === 'steg') linje += drag(b * 2.6, 0.16);
      // Utan eget val har bara den mjuka stilen en skugga
      sk = s.diaSkugga == null ? (typ === 'mjuk' ? 5 : 0) : s.diaSkugga;
      if (sk) skugga = `<svg class="dia-svg dia-sk" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${drag(b * 1.15, 1)}</svg>`;
      linje += drag(b, 1, ' class="dia-l" pathLength="1"');
      if (typ === 'glod') linje += `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="${f1(Math.max(0.6, b * 0.32))}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
      if (s.punkter === 'alla') { const steg = Math.max(1, Math.ceil(pt.length / 26)); html += pt.filter((x, i) => i % steg === 0).map((q) => `<i class="dia-p" style="left:${pr(q[0])};top:${pr(q[1])}"></i>`).join(''); }
      if (s.punkter === 'toppar') { const v = p.map((x) => x.v), a = v.indexOf(Math.min(...v)), c = v.indexOf(Math.max(...v)); html += [[a, 'min'], [c, 'max']].map(([i, kl]) => `<i class="dia-p ${kl}" style="left:${pr(X(p[i].t))};top:${pr(Y(p[i].v))}"></i>`).join(''); }
      if (s.slut !== 'ingen' && o.slut !== false) html += `<i class="dia-slut ${s.slut === 'prick' || typ === 'minimal' ? 'prick' : ''}" style="left:${pr(slut[0])};top:${pr(slut[1])}"></i>`;
    }
    if (o.nu != null && s.nuMark === 'linje') html += `<i class="dia-nu" style="left:${pr(X(o.nu))}"></i>`;
    return `<div class="dia dia-${typ} ${still ? '' : 'ror'}" style="--df:${farg}${o.bg ? `;--dbg:${o.bg}` : ''}${sk ? `;--ds:${f1(sk * (o.ds || 1))}px` : ''}">${skugga}<svg class="dia-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${grund}${linje}</svg>${html}</div>`;
  };

  // ───────────── Mätare ─────────────
  const pol = (r, g, cx = 60, cy = 60) => [cx + r * Math.cos((g - 90) * Math.PI / 180), cy + r * Math.sin((g - 90) * Math.PI / 180)];
  const bage = (r, a, b, cx = 60, cy = 60) => { const p = pol(r, a, cx, cy), q = pol(r, b, cx, cy); return `M${f1(p[0])} ${f1(p[1])}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f1(q[0])} ${f1(q[1])}`; };
  const MATARNAMN = { streck: 'Streck', tavla: 'Visare', bage: 'Båge', ring: 'Ring', linjal: 'Linjal', stapel: 'Stapel', vatska: 'Vätska', tank: 'Tank', batteri: 'Batteri', puls: 'Puls', luft: 'Luft', sol: 'Sol', himmel: 'Himmel', termometer: 'Termometer' };
  /* o: { v, min, max, text, enhet, farg, s, id, zoner: [[till, färg], …], stilla } */
  const matare = (typ, o) => {
    const s = o.s, min = o.min ?? 0, max = o.max ?? 100, a = o.v == null || isNaN(o.v) ? 0 : klamp((o.v - min) / (max - min || 1), 0, 1), id = o.id || 'mt', T = o.text ?? (o.v == null ? '–' : f1(o.v)), E = o.enhet || '', svag = 'var(--yta3)';
    const zon = (o.zoner || []).find((z) => o.v != null && o.v <= z[0]), F = s.matarfarg === 'neutral' ? 'var(--dim)' : s.matarfarg === 'status' ? (zon ? zon[1] : a > 0.85 ? 'var(--fel)' : a > 0.6 ? 'var(--varn)' : 'var(--ok)') : o.farg || 'var(--acc)';
    const str = (y, px, v = 300) => `<text x="60" y="${y}" text-anchor="middle" style="font-size:${T.length > 5 ? px * 0.78 : px}px;font-weight:${v}">${esc(T)}${E[0] === '°' ? '<tspan dx="-.5">°</tspan>' : E ? `<tspan class="mt-e" dx="1.5" style="font-size:${Math.max(8, px * 0.4)}px;font-weight:700">${esc(E)}</tspan>` : ''}</text>`;
    const skala = (y, x0 = 22, x1 = 98) => (s.matarskala ? `<text class="mt-e" x="${x0}" y="${y}" text-anchor="middle" style="font-size:7.5px;font-weight:700">${esc(f1(min))}</text><text class="mt-e" x="${x1}" y="${y}" text-anchor="middle" style="font-size:7.5px;font-weight:700">${esc(f1(max))}</text>` : '');
    const vag = (amp) => { let d = `M-60 0`; for (let i = -60; i < 240; i += 30) d += `q7.5 ${-amp} 15 0t15 0`; return d + 'V140H-60Z'; }, amp = { lag: 1.8, medel: 4, hog: 7.5 }[s.vagor], mv = { lag: 7, medel: 4.5, hog: 2.6 }[s.vagor];
    const vatten = (y) => `<g transform="translate(0 ${f1(y)})"><path class="mt-vag b" d="${vag(amp * 0.8)}" fill="${F}" opacity=".35"/><path class="mt-vag" d="${vag(amp)}" fill="${F}" opacity=".82"/></g>`;
    let g = '';
    if (typ === 'streck') { const n = 46; for (let i = 0; i < n; i++) { const b = i / (n - 1), v = -135 + b * 270, pa = b <= a + 0.001, h = Math.abs(b - a) < 0.5 / n * 1.1, p = pol(h ? 39 : 43, v), q = pol(53, v); g += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" stroke="${pa ? F : svag}" stroke-width="${h ? 3.4 : 2.3}" stroke-linecap="round"/>`; } g += str(69, 27) + skala(107, 27, 93); }
    else if (typ === 'tavla') { const v = -125 + a * 250; for (let i = 0; i <= 25; i++) { const w = -125 + i * 10, st = i % 5 === 0, p = pol(st ? 42 : 45, w), q = pol(49, w); g += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" stroke="var(--text)" stroke-opacity="${st ? 0.55 : 0.24}" stroke-width="${st ? 1.8 : 1.1}" stroke-linecap="round"/>`; }
      g = `<path d="${bage(54, -125, 125)}" fill="none" stroke="${svag}" stroke-width="4" stroke-linecap="round"/>${a > 0.01 ? `<path d="${bage(54, -125, v)}" fill="none" stroke="${F}" stroke-width="4" stroke-linecap="round"/>` : ''}${g}<g transform="rotate(${f1(v)} 60 60)"><path d="M58.3 64L60 20L61.7 64Z" fill="${F}"/></g><circle cx="60" cy="60" r="5.5" fill="${F}"/><circle cx="60" cy="60" r="2" fill="var(--dbg, var(--yta))"/>${str(94, 19, 600)}`; }
    else if (typ === 'bage') g = `<path d="${bage(48, -120, 120)}" fill="none" stroke="${svag}" stroke-width="10" stroke-linecap="round"/>${a > 0.005 ? `<path d="${bage(48, -120, -120 + a * 240)}" fill="none" stroke="${F}" stroke-width="10" stroke-linecap="round"/>` : ''}${str(69, 28)}${skala(100, 24, 96)}`;
    else if (typ === 'ring') g = `<circle cx="60" cy="60" r="49" fill="none" stroke="${svag}" stroke-width="9"/><circle cx="60" cy="60" r="49" fill="none" stroke="${F}" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="${f1(a * 100)} 100" transform="rotate(-90 60 60)"/>${str(69, 27)}`;
    else if (typ === 'linjal') { for (let i = 0; i <= 30; i++) { const x = 10 + i * (100 / 30), st = i % 5 === 0, pa = i / 30 <= a; g += `<path d="M${f1(x)} ${st ? 66 : 71}V84" stroke="${pa ? F : 'var(--text)'}" stroke-opacity="${pa ? 1 : 0.2}" stroke-width="${st ? 2.2 : 1.4}" stroke-linecap="round"/>`; } const x = 10 + a * 100; g += `<path d="M${f1(x)} 60V90" stroke="var(--text)" stroke-width="3" stroke-linecap="round"/><path d="M${f1(x - 5)} 54h10l-5 6.5z" fill="var(--text)"/>${str(44, 27)}${skala(100, 13, 107)}`; }
    else if (typ === 'stapel') g = `<rect x="8" y="68" width="104" height="14" rx="7" fill="${svag}"/><rect x="8" y="68" width="${f1(Math.max(14, a * 104))}" height="14" rx="7" fill="${F}"/>${str(54, 29)}${skala(98, 13, 107)}`;
    else if (typ === 'vatska') g = `<defs><clipPath id="${id}-c"><circle cx="60" cy="60" r="49"/></clipPath></defs><circle cx="60" cy="60" r="49" fill="${svag}" opacity=".7"/><g clip-path="url(#${id}-c)" style="--mv:${mv}s">${vatten(109 - a * 98)}<ellipse cx="42" cy="30" rx="17" ry="8" fill="#fff" opacity=".14" transform="rotate(-28 42 30)"/></g><circle cx="60" cy="60" r="53.5" fill="none" stroke="${F}" stroke-opacity=".5" stroke-width="2"/>${str(69, 27, 600)}`;
    else if (typ === 'tank') g = `<defs><clipPath id="${id}-c"><rect x="14" y="10" width="46" height="100" rx="13"/></clipPath></defs><rect x="14" y="10" width="46" height="100" rx="13" fill="${svag}" opacity=".7"/><g clip-path="url(#${id}-c)" style="--mv:${mv}s">${vatten(110 - a * 98)}<rect x="19" y="16" width="5" height="88" rx="2.5" fill="#fff" opacity=".16"/></g><rect x="14" y="10" width="46" height="100" rx="13" fill="none" stroke="${F}" stroke-opacity=".45" stroke-width="2"/>${s.matarskala ? [0, 25, 50, 75, 100].map((x) => `<path d="M64 ${110 - x}h${x % 50 ? 4 : 7}" stroke="var(--text)" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round"/>`).join('') : ''}<text x="92" y="66" text-anchor="middle" style="font-size:${T.length > 3 ? 15 : 21}px;font-weight:500">${esc(T)}${E === '°' ? '°' : ''}</text>${E === '°' ? '' : `<text class="mt-e" x="92" y="79" text-anchor="middle" style="font-size:9px;font-weight:700">${esc(E)}</text>`}`;
    else if (typ === 'batteri') { const n = 5, fylld = Math.max(a > 0 ? 1 : 0, Math.round(a * n)); g = `<rect x="11" y="26" width="90" height="46" rx="12" fill="none" stroke="var(--text)" stroke-opacity=".34" stroke-width="3"/><path d="M106 41v16" stroke="var(--text)" stroke-opacity=".34" stroke-width="5" stroke-linecap="round"/>${Array.from({ length: n }, (_, i) => `<rect x="${17.5 + i * 15.6}" y="32.5" width="13" height="33" rx="5" fill="${i < fylld ? F : svag}"/>`).join('')}${str(103, 25)}`; }
    else if (typ === 'puls') { const h = 8 + a * 26; g = `<path d="M6 52h24l5 -5 5 5h8l5 ${f1(h * 0.5)} 7 ${f1(-h * 1.5)} 7 ${f1(h * 1.35)} 5 ${f1(-h * 0.35)}h8l6 -6 6 6h22" fill="none" stroke="${svag}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path class="mt-ekg" pathLength="1" d="M6 52h24l5 -5 5 5h8l5 ${f1(h * 0.5)} 7 ${f1(-h * 1.5)} 7 ${f1(h * 1.35)} 5 ${f1(-h * 0.35)}h8l6 -6 6 6h22" fill="none" stroke="${F}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" style="animation-duration:${f1(3.4 - a * 2.2)}s"/>${str(101, 25)}`; }
    else if (typ === 'luft') { const n = Math.round(6 + a * 40); let r = 7; const sl = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const v = sl() * 360, R = Math.sqrt(sl()) * 45, p = pol(R, v); g += `<circle class="mt-korn" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(1.1 + sl() * 2.2)}" fill="${F}" opacity="${f1(0.35 + sl() * 0.6)}" style="--kt:${f1(5 + sl() * 6)}s;--kx:${f1((sl() - 0.5) * 16)}px;--ky:${f1((sl() - 0.5) * 16)}px"/>`; } g = `<circle cx="60" cy="60" r="53" fill="${F}" opacity=".08"/><circle cx="60" cy="60" r="53" fill="none" stroke="${F}" stroke-opacity=".4" stroke-width="2"/>${g}<text x="60" y="69" text-anchor="middle" style="font-size:${T.length > 4 ? 21 : 27}px;font-weight:600;paint-order:stroke;stroke:var(--dbg, var(--yta));stroke-width:5px;stroke-linejoin:round">${esc(T)}<tspan class="mt-e" dx="1.5" style="font-size:9px;font-weight:700">${esc(E)}</tspan></text>`; }
    else if (typ === 'sol') { const n = 16; let st = ''; for (let i = 0; i < n; i++) { const v = i * 360 / n, pa = i / n < a || (a > 0 && i === 0), p = pol(39, v), q = pol(pa ? 53 : 47, v); st += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" stroke="${pa ? F : svag}" stroke-width="4.4" stroke-linecap="round"/>`; } g = `<g>${st}</g><circle cx="60" cy="60" r="31" fill="${F}" opacity="${f1(0.14 + a * 0.3)}"/><circle cx="60" cy="60" r="31" fill="none" stroke="${F}" stroke-opacity=".55" stroke-width="1.6"/>${str(67, 20, 600)}`; }
    else if (typ === 'himmel') { const v = -90 + a * 180, p = pol(44, v, 60, 72); g = `<defs><linearGradient id="${id}-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${F}" stop-opacity=".34"/><stop offset="1" stop-color="${F}" stop-opacity="0"/></linearGradient></defs><path d="M16 72a44 44 0 0 1 88 0z" fill="url(#${id}-h)"/><path d="${bage(44, -90, 90, 60, 72)}" fill="none" stroke="var(--text)" stroke-opacity=".28" stroke-width="1.8" stroke-dasharray="2 4.5" stroke-linecap="round"/><path d="M6 72h108" stroke="var(--text)" stroke-opacity=".3" stroke-width="1.8" stroke-linecap="round"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="13" fill="${F}" opacity=".24"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="7.5" fill="${F}"/>${str(101, 22)}`; }
    else { const y = 84 - a * 62; g = `<rect x="29" y="10" width="18" height="86" rx="9" fill="${svag}"/><circle cx="38" cy="96" r="15" fill="${svag}"/><circle cx="38" cy="96" r="10" fill="${F}"/><rect x="33.5" y="${f1(y)}" width="9" height="${f1(96 - y)}" rx="4.5" fill="${F}"/>${s.matarskala ? [0, 1, 2, 3, 4].map((i) => `<path d="M52 ${84 - i * 15.5}h${i % 2 ? 4 : 7}" stroke="var(--text)" stroke-opacity=".34" stroke-width="1.5" stroke-linecap="round"/>`).join('') : ''}<text x="88" y="62" text-anchor="middle" style="font-size:${T.length > 4 ? 20 : 25}px;font-weight:300">${esc(T)}${E === '°' ? '°' : ''}</text>${E === '°' ? '' : `<text class="mt-e" x="88" y="76" text-anchor="middle" style="font-size:10px;font-weight:700">${esc(E)}</text>`}`; }
    return `<svg class="mt mt-${typ} ${o.stilla || !s.diaRorelse ? 'stilla' : ''}" viewBox="0 0 120 120" role="img" aria-label="${esc(T + ' ' + E)}">${g}</svg>`;
  };
  const matareFor = (s, sort) => s.matare[sort] || SORTER[sort] || 'bage';

  // ───────────── Lagring: hela huset (Home Assistant), den här skärmen (webbläsaren) ─────────────
  const LS = { hus: NYCKEL + '.stil', enhet: NYCKEL + '.enhet', prov: NYCKEL + '.prov' };
  const Lager = ({ ls, hamtaHass, andrad }) => {
    const las = (n) => { try { const x = JSON.parse(ls.getItem(n) || 'null'); return x && typeof x === 'object' ? x : null; } catch (e) { return null; } };
    const skriv = (n, v) => { try { if (v == null) ls.removeItem(n); else ls.setItem(n, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const txt = (n) => { try { return ls.getItem(n) || ''; } catch (e) { return ''; } };
    const L = { kalla: 'enhet', utkast: null, last: false };
    const gammalt = () => { let g = null, t = txt('aura.tema'); try { g = JSON.parse(txt('aura_custom_ui_v1') || 'null'); } catch (e) {} if (!t) { const d = las('aura_shared_theme_v1'); t = (d && d.mode) || ''; } return bara(franGammal(g, String(t))); };
    const start = () => { const h = las(LS.hus); return h && h.u ? { t: +h.t || 0, u: h.u } : { t: 0, u: gammalt() }; };
    L.hus = start(); L.enhet = las(LS.enhet) || {};
    // Egna namn gäller alltid hela hemmet, också på en skärm med eget utseende
    const utanNamn = ({ namn, ...u }) => u, egen = () => (L.enhet.eget && L.enhet.u ? { ...L.enhet.u, namn: L.hus.u.namn } : L.hus.u);
    // Provet har egna namn bara om man ändrat några i det, annars följer det husets
    L.provar = () => { const p = las(LS.prov); return p && p.u && Date.now() - p.t < 30 * 6e4 ? { ...p, u: { ...p.u, namn: p.namn || L.hus.u.namn } } : null; };
    // Det som gäller på den här skärmen just nu: utkast (studions förhandsvisning) → prov → egen skärm → huset
    L.gallande = () => norm(L.utkast || (L.provar() || {}).u || egen());
    L.sparat = () => norm(egen());
    L.enhetVal = () => normEnhet(L.utkastEnhet || L.enhet.v);
    const ta = (v, kalla) => { if (!v || v.v !== VERSION || !v.u || typeof v.u !== 'object') return; const t = +v.t || 0; L.kalla = kalla; if (t <= L.hus.t && lika(v.u, L.hus.u)) return; if (t < L.hus.t) return; L.hus = { t, u: bara(v.u) }; skriv(LS.hus, { v: VERSION, ...L.hus }); andrad(); };
    L.koppla = () => { const h = hamtaHass(); if (!h || !h.connection || !h.connection.subscribeMessage || L._ansl === h.connection) return; L._ansl = h.connection;
      const pren = (typ, kalla) => { try { Promise.resolve(h.connection.subscribeMessage((m) => ta(m && m.value, kalla), { type: typ, key: NYCKEL })).catch(() => {}); } catch (e) {} };
      pren('frontend/subscribe_system_data', 'hus'); pren('frontend/subscribe_user_data', 'person'); };
    // Sparar för alla skärmar. Går det inte (bara administratörer får ändra för huset) sparas valet på den egna inloggningen
    const husets = async (u) => { const v = { v: VERSION, t: Date.now(), u: bara(u) }, h = hamtaHass(); L.hus = { t: v.t, u: v.u }; skriv(LS.hus, v); andrad();
      if (!h || !h.callWS) return 'enhet';
      try { await h.callWS({ type: 'frontend/set_system_data', key: NYCKEL, value: v }); L.kalla = 'hus'; return 'hus'; } catch (e) {}
      try { await h.callWS({ type: 'frontend/set_user_data', key: NYCKEL, value: v }); L.kalla = 'person'; return 'person'; } catch (e) { return 'enhet'; } };
    L.sparaHus = (u) => { skriv(LS.prov, null); return husets(u); };
    L.sparaSkarm = async (u) => { const n = norm(u).namn; L.enhet = { ...L.enhet, eget: true, u: utanNamn(bara(u)) }; skriv(LS.enhet, L.enhet); skriv(LS.prov, null); if (lika(n, norm(L.hus.u).namn)) andrad(); else await husets({ ...L.hus.u, namn: n }); return 'enhet'; };
    L.egenSkarm = (pa) => { L.enhet = { ...L.enhet, eget: !!pa, u: pa ? L.enhet.u || utanNamn(L.hus.u) : undefined }; skriv(LS.enhet, L.enhet); andrad(); };
    L.spara = (u) => (L.enhet.eget ? L.sparaSkarm(u) : L.sparaHus(u));
    // Byter ett namn direkt, utan att röra det man just nu har på prov. Tomt namn = tillbaka till det ursprungliga
    L.bytNamn = (n, x) => { const satt = (o) => ({ ...o, namn: { ...o.namn, [n]: x || '' } }), p = las(LS.prov); if (p && p.namn) skriv(LS.prov, satt(p)); return husets(satt(L.hus.u)); };
    L.sparaEnhet = (v) => { L.enhet = { ...L.enhet, v: baraEnhet(v) }; skriv(LS.enhet, L.enhet); andrad(); };
    L.prova = (u) => { const n = norm(u).namn; skriv(LS.prov, u ? { t: Date.now(), u: utanNamn(bara(u)), ...(lika(n, norm(L.hus.u).namn) ? {} : { namn: n }) } : null); andrad(); };
    L.synk = (n) => { if (n && !Object.values(LS).includes(n)) return; const h = las(LS.hus); if (h && h.u) L.hus = { t: +h.t || 0, u: h.u }; L.enhet = las(LS.enhet) || {}; andrad(); };
    return L;
  };
  // Lätt läge på svaga skärmar (äldre väggplattor): ingen oskärpa, mindre rörelse
  const arLatt = (e) => { if (e.prestanda === 'latt') return true; if (e.prestanda === 'full') return false; const n = typeof navigator !== 'undefined' ? navigator : {}; return !!((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2)); };

  return { VERSION, NYCKEL, RYMD, LS, PALETTER, PAL, TEMAN, SERIER, SORTER, SORTNAMN, SIDOR, KORT, LANA, HEMKORT, HEMSTD, MATARE, MATARNAMN, SCHEMA, ENHET, TYPSNITT, BASTON, HEX, klamp, esc, norm, normEnhet, bara, baraEnhet, lika, scenOrdna, franGammal, paletten, farger, tokCss, aktuell, arMorkt, arLjus, klass, gammaltTema, inomTid, serier, seriefarg, css, formCss, ytterCss, haCss, reglageCss, vaxelCss, DIA_CSS, diagram, kurvD, fack, matare, matareFor, typsnittLank, radieFaktor, KNAPP, Lager, arLatt, blanda, genom, kontrast, passa, blackPa, tillOk, franOk };
})();
/* ── STIL: slut ── */

  // ── Kartans utseende. Färgerna (--text, --acc …) kommer från Anpassa Aura ──
  const KARTCSS = `
    .ak, .ak * { box-sizing:border-box; }
    .ak { position:relative; width:100%; height:100vh; height:100dvh; min-height:320px; overflow:hidden; background:var(--sbg); color:var(--text); font-family:var(--font); font-size:14px; line-height:1.25; text-align:left; white-space:normal; -webkit-user-select:none; user-select:none; -webkit-tap-highlight-color:transparent; --ease:cubic-bezier(.22,1,.36,1); --fjader:cubic-bezier(.34,1.56,.64,1); --uv:max(16px, var(--safe-area-inset-left, env(safe-area-inset-left, 0px))); --uh:max(16px, var(--safe-area-inset-right, env(safe-area-inset-right, 0px))); --ut:var(--safe-area-inset-top, env(safe-area-inset-top, 0px)); --un:var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)); }
    :where(.ak) button { font:inherit; color:inherit; border:0; background:none; padding:0; margin:0; cursor:pointer; -webkit-tap-highlight-color:transparent; touch-action:manipulation; }
    .ak button:focus-visible, .ak input:focus-visible, .ak-scen:focus-visible { outline:2px solid var(--acc); outline-offset:2px; }
    .ak ha-icon { --mdc-icon-size:20px; width:20px; height:20px; display:inline-flex; flex:none; }
    .ak [hidden] { display:none !important; }
    .ak-scen { position:absolute; inset:0; overflow:hidden; touch-action:none; cursor:grab; outline-offset:-3px !important; }
    .ak-scen.drar { cursor:grabbing; } .ak.foto .ak-scen { cursor:default; }
    .ak-duk, .ak-duk > * { position:absolute; inset:0; width:100%; height:100%; display:block; }
    .ak-duk > canvas.live { opacity:0; transition:opacity .9s var(--ease); } .ak-duk.klar > canvas.live { opacity:1; }
    .ak-duk > canvas.over { transition:opacity .5s ease; pointer-events:none; } .ak-duk > canvas.over.bort { opacity:0; }
    .ak-bild { position:absolute; max-width:none; transition:opacity .8s ease, filter .8s ease; pointer-events:none; filter:brightness(calc(1.115 - .76 * var(--natt, 0))) saturate(calc(1 - .2 * var(--natt, 0))); } .ak-bild.dold { opacity:0; } .ak.mork .ak-bild { --mk:15%; }
    .ak-bild { --mk:6%; -webkit-mask-image:linear-gradient(90deg, transparent, #000 var(--mk), #000 calc(100% - var(--mk)), transparent), linear-gradient(180deg, transparent, #000 var(--mk), #000 calc(100% - var(--mk)), transparent); -webkit-mask-composite:source-in; mask-image:linear-gradient(90deg, transparent, #000 var(--mk), #000 calc(100% - var(--mk)), transparent), linear-gradient(180deg, transparent, #000 var(--mk), #000 calc(100% - var(--mk)), transparent); mask-composite:intersect; }

    /* Glasytorna: knappar, väljare och rader som svävar över huset */
    .ak-gl { background:var(--glas); border:1px solid var(--gkant); box-shadow:var(--gskugga); -webkit-backdrop-filter:var(--gblur); backdrop-filter:var(--gblur); }
    .ak-topp { position:absolute; z-index:6; top:0; left:0; right:0; padding:calc(var(--ut) + 14px) var(--uh) 0 var(--uv); display:flex; align-items:flex-start; justify-content:space-between; gap:10px; pointer-events:none; }
    .ak-grupp { display:flex; align-items:center; gap:8px; pointer-events:auto; min-width:0; }
    .ak-k { height:40px; padding:0 14px; border-radius:var(--rp); display:inline-flex; align-items:center; gap:6px; font-size:13px; font-weight:700; white-space:nowrap; transition:transform .25s var(--fjader), background .25s; }
    .ak-k.rund { width:40px; padding:0; justify-content:center; border-radius:min(50%, var(--rp)); } .ak-k:active { transform:scale(.94); }
    .ak-k ha-icon { --mdc-icon-size:18px; width:18px; height:18px; } .ak-k.fore ha-icon { margin-left:-5px; } .ak-k.efter ha-icon { margin-right:-5px; }
    .ak-titel { display:flex; flex-direction:column; justify-content:center; gap:2px; padding:0 8px 0 4px; min-width:0; text-shadow:0 0 3px var(--sbg), 0 0 10px var(--sbg), 0 0 18px var(--sbg); } .ak-titel b { font-size:16px; font-weight:800; letter-spacing:-.02em; white-space:nowrap; } .ak-titel span { font-size:11.5px; font-weight:600; color:var(--dim); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .ak-seg { position:relative; display:inline-flex; padding:3px; height:40px; border-radius:var(--rp); }
    .ak-seg button { position:relative; z-index:1; height:32px; min-width:38px; padding:0 13px; border-radius:var(--rp); display:inline-flex; align-items:center; justify-content:center; gap:5px; font-size:12.5px; font-weight:700; color:var(--dim); white-space:nowrap; transition:color .3s; }
    .ak-seg button.pa { color:var(--acc-ink); } .ak-seg button ha-icon { --mdc-icon-size:17px; width:17px; height:17px; }
    .ak-seg > i { position:absolute; z-index:0; top:3px; left:0; height:32px; width:var(--gw, 0); transform:translateX(var(--gx, 0)); border-radius:var(--rp); background:linear-gradient(135deg, var(--acc2), var(--acc) 75%); box-shadow:0 6px 14px -8px var(--acc); transition:transform .45s var(--ease), width .45s var(--ease); }
    .ak-seg.bred { display:flex; width:100%; background:var(--yta2); } .ak-seg.bred button { flex:1; padding:0 6px; }

    .ak-kam { position:absolute; z-index:5; right:var(--uh); bottom:calc(var(--un) + 16px); display:flex; flex-direction:column; padding:4px; border-radius:calc(20px * var(--rk)); transition:opacity .3s, transform .4s var(--ease); }
    .ak-kam button { width:40px; height:40px; border-radius:calc(16px * var(--rk)); display:grid; place-items:center; color:var(--dim); font-size:12px; font-weight:800; transition:color .2s, background .2s, transform .25s var(--fjader); } .ak-kam button.pa { color:var(--acc); background:color-mix(in srgb, var(--acc) 15%, transparent); } .ak-kam button:active { transform:scale(.9); }
    .ak-kam hr { width:20px; height:1px; margin:3px auto; border:0; background:var(--rad); }
    .ak-fot { position:absolute; z-index:5; left:var(--uv); right:calc(var(--uh) + 60px); bottom:calc(var(--un) + 16px); display:flex; gap:8px; flex-wrap:wrap; pointer-events:none; transition:opacity .3s; }
    .ak-chip { pointer-events:auto; height:40px; padding:0 14px 0 11px; border-radius:var(--rp); display:inline-flex; align-items:center; gap:8px; font-size:13px; white-space:nowrap; transition:transform .25s var(--fjader); } .ak-chip:active { transform:scale(.96); }
    .ak-chip ha-icon { --mdc-icon-size:18px; width:18px; height:18px; color:var(--acc); } .ak-chip b { font-weight:700; } .ak-chip span { color:var(--dim); font-weight:600; font-variant-numeric:tabular-nums; }
    .ak .larm ha-icon, .ak .larm .t { color:var(--fel) !important; }

    /* Rummens etiketter och lamporna i huset */
    .ak-lager { position:absolute; inset:0; pointer-events:none; opacity:0; transition:opacity .6s ease; } .ak-lager.syns { opacity:1; }
    .ak-e { position:absolute; left:0; top:0; will-change:transform; pointer-events:auto; background:var(--glas3); -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); display:inline-flex; align-items:center; gap:7px; height:30px; padding:0 11px; border-radius:var(--rp); font-size:12.5px; font-weight:700; white-space:nowrap; transition:opacity .35s, background .3s, color .3s; }
    .ak-e .t { font-weight:600; color:var(--dim); font-variant-numeric:tabular-nums; } .ak-e .p { width:8px; height:8px; border-radius:50%; background:var(--ljus); box-shadow:0 0 0 3px color-mix(in srgb, var(--ljus) 28%, transparent), 0 0 12px var(--ljus); } .ak-e.larm .p { background:var(--fel); box-shadow:0 0 0 3px color-mix(in srgb, var(--fel) 30%, transparent); animation:akPuls 1.4s ease-in-out infinite; }
    @keyframes akPuls { 50% { opacity:.35; } }
    .ak-e.tyst, .ak-m.tyst, .ak-e.skymd, .ak-m.skymd, .ak-e.trangd { opacity:0; pointer-events:none; } .ak.enbart-temp .ak-e .n { display:none; }
    .ak-m { position:absolute; left:-17px; top:-17px; width:34px; height:34px; will-change:transform; pointer-events:auto; display:grid; place-items:center; transition:opacity .35s; }
    .ak-m i { width:12px; height:12px; border-radius:50%; border:2px solid var(--mring); background:var(--mfyll); box-shadow:0 1px 4px rgba(0,0,0,.28); transition:transform .3s var(--fjader), background .3s, border-color .3s, box-shadow .3s; } .ak-m:hover i { transform:scale(1.35); } .ak-m:active i { transform:scale(.8); }
    .ak-m.uttag i { border-radius:3.5px; } .ak-m.pa i { border-color:#fff; background:var(--mf, var(--ljus)); box-shadow:0 0 0 4px color-mix(in srgb, var(--mf, var(--ljus)) 30%, transparent), 0 0 18px 2px var(--mf, var(--ljus)); } .ak-m.borta { opacity:.4; }
    .ak.platt .ak-m.pa:not(.uttag)::before { content:''; position:absolute; inset:-64px; border-radius:50%; background:radial-gradient(closest-side, color-mix(in srgb, var(--mf, var(--ljus)) 62%, transparent), transparent); mix-blend-mode:screen; pointer-events:none; }

    /* Telefonen: rummen ligger i en rad längst ner */
    .ak-remsa { display:none; position:absolute; z-index:5; left:0; right:0; bottom:0; padding:10px var(--uh) calc(var(--un) + 14px) var(--uv); gap:8px; overflow-x:auto; scrollbar-width:none; scroll-snap-type:x proximity; scroll-padding:0 16px; overscroll-behavior-x:contain; transition:opacity .3s, transform .45s var(--ease); } .ak-remsa::-webkit-scrollbar { display:none; }
    .ak-r { position:relative; flex:none; scroll-snap-align:start; width:112px; height:78px; padding:11px 12px; border-radius:calc(20px * var(--rk)); text-align:left; display:flex; flex-direction:column; justify-content:space-between; transition:transform .25s var(--fjader); } .ak-r:active { transform:scale(.95); }
    .ak-r .n { font-size:12.5px; font-weight:700; line-height:1.15; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; } .ak-r .t { font-size:18px; font-weight:300; letter-spacing:-.03em; font-variant-numeric:tabular-nums; } .ak-r .t.ord { font-size:12px; font-weight:600; letter-spacing:0; color:var(--dim); } .ak-r .l { position:absolute; right:11px; bottom:12px; display:inline-flex; align-items:center; gap:2px; font-size:11.5px; font-weight:800; color:var(--ljus-t); } .ak-r .l ha-icon { --mdc-icon-size:15px; width:15px; height:15px; }

    /* Rumsbladet */
    .ak-blad { position:absolute; z-index:8; top:calc(var(--ut) + 68px); right:var(--uh); width:min(372px, calc(100% - 32px)); max-height:calc(100% - 84px - var(--ut) - var(--un)); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; padding:20px; border-radius:calc(30px * var(--rk)); background:var(--glas2); border:1px solid var(--gkant); box-shadow:0 40px 90px -30px rgba(0,0,0,.5), var(--gskugga); -webkit-backdrop-filter:var(--gblur2); backdrop-filter:var(--gblur2); opacity:0; visibility:hidden; transform:translateX(28px) scale(.985); transform-origin:100% 30%; transition:opacity .3s, transform .5s var(--ease), visibility 0s .5s; touch-action:pan-y; } .ak-blad::-webkit-scrollbar { display:none; }
    .ak-blad.oppen { opacity:1; visibility:visible; transform:none; transition:opacity .3s, transform .5s var(--ease); }
    .ak-bh { display:flex; align-items:flex-start; gap:12px; } .ak-bh > div { flex:1; min-width:0; } .ak-bh h2 { margin:0; font-size:22px; font-weight:800; letter-spacing:-.03em; line-height:1.15; } .ak-bh p { margin:5px 0 0; font-size:12.5px; font-weight:600; color:var(--dim); line-height:1.4; }
    .ak-x { width:38px; height:38px; flex:none; border-radius:50%; display:grid; place-items:center; background:var(--yta2); }
    .ak-sek { margin-top:18px; } .ak-sek > h3 { margin:0 2px 9px; font-size:11.5px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; color:var(--dim); display:flex; justify-content:space-between; align-items:center; gap:8px; min-height:18px; } .ak-sek > h3 button { font-size:12px; font-weight:800; letter-spacing:0; text-transform:none; color:var(--acc); padding:5px 2px; margin:-5px 0; }
    .ak-rad { display:flex; align-items:center; gap:12px; flex-wrap:wrap; padding:11px 13px; border-radius:calc(18px * var(--rk)); background:var(--yta2); } .ak-rad + .ak-rad { margin-top:8px; }
    .ak-ik { padding:0; width:38px; height:38px; flex:none; border-radius:min(50%, var(--rp)); display:grid; place-items:center; color:var(--dim); background:var(--yta3); transition:background .4s, color .4s, box-shadow .4s; } .ak-rad.pa .ak-ik.lampa { background:var(--mf, var(--ljus)); color:#2A1C08; box-shadow:0 6px 18px -6px var(--mf, var(--ljus)); } .ak-rad.pa .ak-ik:not(.lampa) { background:color-mix(in srgb, var(--acc) 20%, transparent); color:var(--acc); } .ak-rad.fel .ak-ik { background:color-mix(in srgb, var(--fel) 20%, transparent) !important; color:var(--fel); } .ak-rad.ok .ak-ik { background:color-mix(in srgb, var(--ok) 18%, transparent); color:var(--ok); }
    .ak-txt { flex:1; min-width:0; text-align:left; } .ak-txt b { display:block; font-size:14px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ak-txt span { display:block; margin-top:2px; font-size:12px; font-weight:600; color:var(--dim); font-variant-numeric:tabular-nums; }
    .ak-rad input[type=range] { flex:1 0 100%; width:100%; }
    .ak input[type=range] { -webkit-appearance:none; appearance:none; min-width:0; height:6px; border-radius:99px; outline:none; margin:5px 0 4px; cursor:pointer; touch-action:pan-y; background:linear-gradient(90deg, var(--acc) var(--v, 0%), var(--yta3) var(--v, 0%)); }
    .ak input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:22px; height:22px; border-radius:50%; background:#fff; box-shadow:0 2px 8px rgba(0,0,0,.3); } .ak input[type=range]::-moz-range-thumb { width:22px; height:22px; border:0; border-radius:50%; background:#fff; }
    .ak .vxl { position:relative; flex:none; width:44px; height:26px; border-radius:999px; background:var(--tog); box-shadow:inset 0 1px 3px rgba(0,0,0,.28), inset 0 0 0 1px rgba(255,255,255,.04); transition:background .4s var(--ease), box-shadow .4s var(--ease); }
    .ak .vxl::after { content:''; position:absolute; top:3px; left:3px; width:20px; height:20px; border-radius:999px; background:radial-gradient(circle at 35% 28%, #fff 0 30%, #F3EEE6 62%, #DCD3C6); box-shadow:0 2px 6px rgba(0,0,0,.3), 0 0 0 .5px rgba(0,0,0,.08); transition:transform .55s var(--fjader), width .25s var(--ease); }
    .ak .vxl:active::after { width:25px; } .ak .vxl.pa { background:linear-gradient(135deg, var(--acc2), var(--acc) 70%); box-shadow:inset 0 1px 1px rgba(255,255,255,.35), 0 0 0 1px color-mix(in srgb, var(--acc) 40%, transparent), 0 6px 16px -6px color-mix(in srgb, var(--acc) 85%, transparent); } .ak .vxl.pa::after { transform:translateX(18px); } .ak .vxl.pa:active::after { transform:translateX(13px); }
    .ak-klimat { display:flex; align-items:center; gap:14px; padding:14px 14px 14px 18px; border-radius:calc(22px * var(--rk)); background:var(--yta2); } .ak-klimat > div:first-child { flex:1; min-width:0; } .ak-klimat strong { display:block; font-size:38px; font-weight:200; letter-spacing:-.05em; line-height:1; font-variant-numeric:tabular-nums; } .ak-klimat em { display:block; margin-top:7px; font-style:normal; font-size:12px; font-weight:700; color:var(--dim); } .ak-klimat em.varm { color:var(--acc); }
    .ak-steg { display:flex; align-items:center; gap:4px; } .ak-steg span { min-width:58px; text-align:center; font-size:17px; font-weight:800; font-variant-numeric:tabular-nums; } .ak-steg button { width:42px; height:42px; border-radius:min(50%, var(--rp)); background:var(--yta3); display:grid; place-items:center; transition:transform .25s var(--fjader); } .ak-steg button:active { transform:scale(.88); }
    .ak-rut { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; } .ak-rut > div { padding:12px 13px; border-radius:calc(18px * var(--rk)); background:var(--yta2); min-width:0; } .ak-rut span { display:block; font-size:11.5px; font-weight:700; color:var(--dim); } .ak-rut b { display:block; margin-top:4px; font-size:17px; font-weight:700; letter-spacing:-.02em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums; }
    .ak-knr { display:flex; gap:8px; } .ak-knr button, .ak-mer { flex:1; min-height:44px; padding:0 12px; border-radius:calc(16px * var(--rk)); background:var(--yta2); font-size:13px; font-weight:800; display:inline-flex; align-items:center; justify-content:center; gap:7px; } .ak-knr button:active, .ak-mer:active { transform:scale(.97); } .ak-knr .prim { background:linear-gradient(135deg, var(--acc2), var(--acc) 70%); color:var(--acc-ink); } .ak-mer { width:100%; margin-top:8px; } .ak-blad > .ak-mer { margin-top:20px; } .ak-blad > .ak-mer + .ak-mer { margin-top:8px; } .ak-not { margin:10px 2px 0; font-size:12px; font-weight:600; line-height:1.45; color:var(--dim); }

    .ak-tips { position:absolute; z-index:5; left:50%; bottom:calc(var(--un) + 74px); transform:translateX(-50%); padding:9px 16px; border-radius:99px; font-size:12.5px; font-weight:700; white-space:nowrap; pointer-events:none; animation:akTips .6s var(--ease) 1.2s both; transition:opacity .4s; } .ak-tips.bort { opacity:0; } .ak.smal .ak-tips { bottom:calc(var(--un) + 160px); font-size:11.5px; padding:8px 13px; } @keyframes akTips { from { opacity:0; } }
    /* Medan huset hämtas och ljuset räknas ut */
    .ak-ladd { position:absolute; z-index:4; left:50%; top:50%; transform:translate(-50%, -50%); display:flex; flex-direction:column; align-items:center; gap:14px; max-width:min(340px, 84%); text-align:center; font-size:13px; font-weight:700; color:var(--dim); transition:opacity .5s; pointer-events:none; } .ak-ladd.klar { opacity:0; } .ak-ladd svg { width:54px; height:54px; transform:rotate(-90deg); } .ak-ladd circle { fill:none; stroke-width:3; stroke:var(--tog); } .ak-ladd circle + circle { stroke:var(--acc); stroke-linecap:round; stroke-dasharray:100; stroke-dashoffset:var(--kvar, 100); transition:stroke-dashoffset .3s; }
    .ak-ladd.fel svg { display:none; } .ak-ladd.fel { pointer-events:auto; } .ak-ladd b { display:block; font-size:16px; color:var(--text); margin-bottom:6px; } .ak-ladd .ak-k { margin:4px 4px 0; color:var(--text); } .ak-ladd br { display:block; content:''; margin-top:10px; }
    .ak.foto .ak-ladd:not(.fel) { top:auto; bottom:calc(var(--un) + 84px); flex-direction:row; gap:9px; padding:7px 14px 7px 8px; border-radius:99px; background:var(--glas); } .ak.foto .ak-ladd:not(.fel) svg { width:24px; height:24px; } .ak.foto .ak-ladd circle { stroke-width:5; }

    /* Smala skärmar */
    .ak.smal .ak-topp { flex-wrap:wrap; gap:8px; } .ak.smal .ak-grupp { width:100%; } .ak.smal .ak-titel { flex:1; } .ak.smal .ak-grupp + .ak-grupp { justify-content:space-between; } .ak.smal .ak-k { height:38px; } .ak.smal .ak-k.rund { width:38px; } .ak.smal .ak-seg { height:38px; } .ak.smal .ak-seg button { height:30px; padding:0 11px; } .ak.smal .ak-seg > i { height:30px; } .ak.litet .ak-seg.ikon button { padding:0 11px; } .ak.litet .ak-seg.ikon button span { display:none; } .ak:not(.litet) .ak-seg.ikon button ha-icon { display:none; } .ak.smal .ak-seg.ikon button { padding:0; }
    .ak.smal .ak-fot { display:none; } .ak.smal .ak-remsa { display:flex; } .ak.smal .ak-kam { bottom:calc(var(--un) + 104px); flex-direction:row; align-items:center; border-radius:var(--rp); } .ak.smal .ak-kam button { width:42px; height:34px; border-radius:var(--rp); } .ak.smal .ak-kam hr { width:1px; height:18px; margin:0 3px; }
    .ak.litet .ak-e { height:auto; min-height:20px; padding:4px 8px; gap:2px 5px; font-size:10.5px; letter-spacing:-.01em; border-radius:calc(11px * var(--rk)); display:grid; grid-template-columns:auto auto; justify-content:center; justify-items:center; line-height:1.1; } .ak.litet .ak-e[hidden] { display:none; } .ak.litet .ak-e .n { grid-column:1 / -1; } .ak.litet .ak-e .t:last-of-type:not([hidden]) + .p[hidden] { display:none; } .ak.litet .ak-e.ensam .t, .ak.litet .ak-e.ensam .p { grid-column:1 / -1; } .ak.litet .ak-e .p { width:6px; height:6px; box-shadow:0 0 0 2px color-mix(in srgb, var(--ljus) 28%, transparent); } .ak.litet .ak-m i { width:9px; height:9px; border-width:1.5px; }
    .ak.smal .ak-blad { top:auto; right:0; left:0; bottom:0; width:100%; max-height:min(64%, 560px); padding:10px 18px calc(var(--un) + 20px); border-radius:calc(30px * var(--rk)) calc(30px * var(--rk)) 0 0; border-width:1px 0 0; transform:translateY(102%); } .ak.smal .ak-blad.oppen { transform:translateY(var(--dy, 0)); } .ak.smal .ak-blad.drar { transition:none; }
    .ak.smal .ak-bh { position:relative; margin:-10px -18px 0; padding:26px 18px 0; touch-action:none; } .ak.smal .ak-bh::before { content:''; position:absolute; top:10px; left:50%; width:38px; height:4px; margin-left:-19px; border-radius:4px; background:var(--tog); } .ak.smal.bladpa .ak-remsa, .ak.smal.bladpa .ak-kam { opacity:0; pointer-events:none; transform:translateY(20px); } .ak:not(.smal).bladpa .ak-kam { opacity:0; pointer-events:none; }
    .ak.lag .ak-topp { padding-top:calc(var(--ut) + 8px); } .ak.lag .ak-titel span { display:none; } .ak.lag .ak-blad { top:calc(var(--ut) + 8px); max-height:calc(100% - 16px - var(--ut) - var(--un)); }
    .ak.ligg .ak-k, .ak.ligg .ak-seg { height:36px; } .ak.ligg .ak-k.rund { width:36px; } .ak.ligg .ak-seg button { height:28px; padding:0 11px; } .ak.ligg .ak-seg > i { height:28px; } .ak.ligg .ak-chip { height:34px; } .ak.ligg .ak-fot, .ak.ligg .ak-kam { bottom:calc(var(--un) + 8px); } .ak.ligg .ak-kam button { height:34px; } .ak.ligg .ak-blad { width:min(340px, 50%); } .ak.ligg .ak-tips { bottom:calc(var(--un) + 50px); } .ak.ligg.trang .ak-titel { display:none; } .ak.ligg.bladpa .ak-grupp + .ak-grupp { visibility:hidden; }
    .ak.latt .ak-gl, .ak.latt .ak-blad { -webkit-backdrop-filter:none; backdrop-filter:none; }
    .ak.stilla *, .ak.stilla *::before, .ak.stilla *::after { transition-duration:.001s !important; animation-duration:.001s !important; } @media (prefers-reduced-motion: reduce) { .ak * { transition-duration:.001s !important; animation-duration:.001s !important; } }`;

  // ═════════════ Kartan i dashboarden: rum, lampor och knappar ═════════════
  const DOK = document, esc = STIL.esc, ikon = (n) => `<ha-icon icon="${esc(n)}"></ha-icon>`;
  const tal = (x) => { const n = parseFloat(x); return Number.isFinite(n) ? n : null; }, visaTal = (n, d = 1) => (n == null ? '–' : n.toFixed(d).replace('.', ','));
  const skapa = (tag, klass = '', html = '') => { const e = DOK.createElement(tag); if (klass) e.className = klass; if (html) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };
  const text = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } }, ga = (vag) => { history.pushState(null, '', vag); W.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); };
  const MINNE = 'aura.karta' + RYMD, las = () => { try { return JSON.parse(localStorage.getItem(MINNE) || 'null') || {}; } catch (e) { return {}; } };

  // Modellen ligger kvar i Home Assistant: den läses ur den dashboard som äger den och hålls sedan i minnet
  const HAMTAT = new Map(), en = (nyckel, f) => { if (!HAMTAT.has(nyckel)) { const p = f(); p.catch(() => HAMTAT.delete(nyckel)); HAMTAT.set(nyckel, p); } return HAMTAT.get(nyckel); };
  const iMall = (cfg, namn) => { for (const m of Object.values((cfg && cfg.button_card_templates) || {})) if (m && m.variables && m.variables[namn]) return m.variables[namn]; return null; };
  // Rummen och modellen ligger ofta i samma dashboard: den läses en gång och glöms strax efteråt
  const LASTA = new Map(), dash = (hass, vag) => { let p = LASTA.get(vag); if (!p) { p = hass.callWS({ type: 'lovelace/config', url_path: vag, force: false }); LASTA.set(vag, p); p.then(() => setTimeout(() => LASTA.delete(vag), 8000), () => LASTA.delete(vag)); } return p; };
  const modellnamn = (v) => v._modell || (v._glbGz ? 'egen' : 'hem-3d');
  const packaUr = async (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); if (u[0] !== 0x1f || u[1] !== 0x8b) return u.buffer; if (typeof DecompressionStream === 'undefined') throw new Error('Webbläsaren är för gammal för 3D-modellen. Uppdatera den och försök igen.'); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
  const modellen = (hass, v) => en('modell:' + modellnamn(v), async () => { const vag = modellnamn(v), b = v._glbGz || iMall(await dash(hass, vag), '_glbGz'); if (!b) throw new Error(`Hittar ingen 3D-modell i dashboarden ”${vag}”.`); return lasGlb(await packaUr(b)); });
  const bilderna = (hass, v) => (v._plan1 ? Promise.resolve({ 1: v._plan1, 2: v._plan2 }) : en('bilder:' + (v._bilder || 'hem-3d-foto'), async () => { const c = await dash(hass, v._bilder || 'hem-3d-foto'); return { 1: iMall(c, '_plan1'), 2: iMall(c, '_plan2') }; }));

  // Rummen och lamporna kan stå i en annan dashboard (_karta är då dess adress), så att de bara finns på ett ställe
  const RUMMEN = new Map();
  const rummen = (kort, hass, v, igen) => { const vag = v._karta; if (typeof vag !== 'string') return v; if (RUMMEN.has(vag)) return { ...v, _karta: RUMMEN.get(vag) }; if (kort._akVantar) return null; kort._akVantar = true;
    en('karta:' + vag, async () => { const k = iMall(await dash(hass, vag), '_karta'); if (!k || typeof k !== 'object') throw new Error(`Hittar inga rum i dashboarden ”${vag}”.`); RUMMEN.set(vag, k); })
      .then(() => { kort._akVantar = false; igen(); }, (e) => { const f = kort.shadowRoot && kort.shadowRoot.querySelector('.ak-fast'); if (f) f.innerHTML = `<div style="padding:28px;font-family:sans-serif">Kartan kunde inte starta: ${esc((e && e.message) || 'rummen gick inte att hämta')}</div>`; setTimeout(() => { kort._akVantar = false; igen(); }, 8000); }); return null; };

  // Lampans sken: egen färg om den har en, annars vitt efter färgtemperaturen
  const VITT = [[2000, 1, 0.55, 0.2], [2700, 1, 0.71, 0.4], [4000, 1, 0.87, 0.71], [6500, 0.93, 0.97, 1.05]];
  const vitton = (k) => { k = klamp(k, 2000, 6499); let i = 0; while (k >= VITT[i + 1][0]) i++; const a = VITT[i], b = VITT[i + 1], t = (k - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((n) => lerp(a[n], b[n], t)); };
  const lampton = (a) => (a.rgb_color && !['color_temp', 'brightness', 'onoff', 'white', undefined, null].includes(a.color_mode) ? a.rgb_color.map((x) => 0.015 + 0.985 * linj(x / 255)) : vitton(a.color_temp_kelvin || 2700));
  const cssFarg = (f) => `rgb(${f.map((x) => Math.round(255 * klamp(x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055, 0, 1))).join(',')})`;
  const MATT = { lage: { docked: 'i dockan', cleaning: 'städar', returning: 'på väg hem', paused: 'pausad', idle: 'väntar', error: 'behöver hjälp' }, varme: { heating: 'Värmer', idle: 'Vilar', off: 'Avstängd', cooling: 'Kyler', fan: 'Fläkt', drying: 'Torkar' }, ord: { on: 'på', off: 'av', operating: 'går', running: 'går', starting: 'startar', stopping: 'stannar', standby: 'väntar', idle: 'vilar', heating: 'värmer', cooling: 'kyler', defrosting: 'avfrostar', open: 'öppen', closed: 'stängd', alarm: 'larm' } };

  // Alla kartor på sidan delar stilval och ritmotor, så att ljuset bara räknas ut en gång
  const KARTOR = new Set(), DELAD = { S: null, canvas: null, nyckel: '', agare: null }; let senHass = null;
  const lager = STIL.Lager({ ls: localStorage, hamtaHass: () => senHass, andrad: () => KARTOR.forEach((k) => k.nyStil()) });
  W.addEventListener('storage', (e) => { if (String(e.key || '').startsWith(STIL.NYCKEL)) lager.synk(e.key); });
  W.addEventListener('aura-stil' + STIL.RYMD, () => lager.synk());
  W.addEventListener('location-changed', () => { lager.synk(); [0, 120, 600].forEach((t) => setTimeout(kromen, t)); });

  // Home Assistants egen rubrikrad göms medan kartan visas, och kommer tillbaka när man går därifrån eller redigerar
  const GOMT = new Set();
  const huiRot = (e) => { for (let n = e, i = 0; n && i < 60; i++) { const r = n.getRootNode(); if (!r || !r.host) return null; if (r.host.localName === 'hui-root') return r; n = r.host; } return null; };
  const kromen = () => { const vill = new Set(); for (const k of KARTOR) { if (!k.kort.isConnected || !k.rot.offsetWidth) continue; const r = huiRot(k.kort); if (!r || /[?&]edit=1/.test(location.search) || r.host.hasAttribute('edit-mode') || (r.host.lovelace && r.host.lovelace.editMode)) continue; vill.add(r); }
    for (const r of vill) if (!r.querySelector('style.aura-karta')) { const s = skapa('style', 'aura-karta'); s.textContent = ':host { --header-height:0px !important; } .header, app-header { display:none !important; } #view { padding:0 !important; margin-top:0 !important; min-height:0 !important; }'; r.append(s); GOMT.add(r); }
    for (const r of GOMT) if (!vill.has(r)) { const s = r.querySelector('style.aura-karta'); if (s) s.remove(); GOMT.delete(r); } };

  // Stilbildens kamera (synfält i grader, vinkel, lutning, avstånd, mitt), så att Foto-vyn börjar exakt där bilden är tagen
  const STILKAMERA = [30, -0.2, 0.5737, 20, 0, 0.8, 0];

  const Karta = (kort, v) => {
    const C = v._karta || {}, foto = v._lage === 'foto', medGrund = (x) => ({ ...x, grund: x.namn || '' }), RUM = (C.rum || []).map((r) => ({ ...medGrund(r), uttag: (r.uttag || []).map(medGrund), lacka: (r.lacka || []).map(medGrund), pump: r.pump && medGrund(r.pump) })), rumAv = (id) => RUM.find((r) => r.id === id), PLANER = Object.keys(C.lampor || { 1: [], 2: [] }).map(Number), LANK = { hem: '/hem-aura2', foto: '/hem-3d-foto', karta: '/hem-3d', studio: '/hem-anpassa', ...(C.lankar || {}), ...(v._lankar || {}) };
    const val = { plan: 1, ljus: 'auto', etik: 'allt', knappar: true, snurr: false, kval: 'auto', ...las() }, spara = () => { try { localStorage.setItem(MINNE, JSON.stringify(val)); } catch (e) {} }; if (foto && !val.plan) val.plan = 1;
    const K = { kort, rot: null, hass: null, mork: false }, op = {}; let S = null, B = 0, H = 0, vy = 'iso', rord = false, valt = null, blad = null, tillbaka = null, dod = false, patch = [], ramT = 0;
    const plY = (nr) => (S && S.planer[nr] ? S.planer[nr].y : 0), syns = (nr) => (val.plan ? nr === val.plan : true);

    // ── Stommen ──
    const rot = (K.rot = skapa('div', 'ak' + (foto ? ' foto' : ''))), stil = skapa('style'), tok = skapa('style'), scen = skapa('div', 'ak-scen'), duk = skapa('div', 'ak-duk'), lMark = skapa('div', 'ak-lager'), lEtik = skapa('div', 'ak-lager');
    scen.tabIndex = 0; scen.setAttribute('aria-label', foto ? 'Huset. Tryck på ett rum eller en lampa' : 'Huset i 3D. Dra för att vrida, nyp för att zooma, tryck på ett rum eller en lampa'); scen.append(duk, lMark, lEtik);
    const ladd = skapa('div', 'ak-ladd', '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/><circle cx="18" cy="18" r="15.9"/></svg><div>Hämtar huset …</div>');
    const knapp = (klass, html, f, titel) => { const b = skapa('button', klass, html); b.onclick = f; if (titel) { b.title = titel; b.setAttribute('aria-label', titel); } return b; };
    // Väljare där markeringen glider till det man väljer
    const Seg = (lista, nu, valj, klass = '') => { const s = skapa('div', 'ak-seg ' + klass), g = skapa('i'); s.append(g); const L = lista.map(([id, namn, ik]) => { const b = knapp('', (ik ? ikon(ik) : '') + `<span>${esc(namn)}</span>`, () => valj(id), namn); s.append(b); return [id, b]; }); s.nytt = () => { const x = nu(); for (const [id, b] of L) { const pa = id === x; b.classList.toggle('pa', pa); b.setAttribute('aria-pressed', pa); if (pa && b.offsetWidth) { const m = b.offsetLeft + '|' + b.offsetWidth; if (g._m !== m) { g._m = m; g.style.setProperty('--gx', b.offsetLeft + 'px'); g.style.setProperty('--gw', b.offsetWidth + 'px'); } } } }; return s; };
    const topp = skapa('header', 'ak-topp'), g1 = skapa('div', 'ak-grupp'), g2 = skapa('div', 'ak-grupp'), titel = skapa('div', 'ak-titel', `<b>${esc(C.titel || (foto ? '3D-Karta · Foto' : '3D-Karta'))}</b><span></span>`);
    const segPlan = Seg([...PLANER.map((n) => [n, 'Plan ' + n]), ...(foto ? [] : [[0, 'Båda']])], () => val.plan, (n) => bytPlan(n), 'ak-gl'), segLjus = Seg([['auto', 'Auto', 'mdi:theme-light-dark'], ['dag', 'Dag', 'mdi:weather-sunny'], ['kvall', 'Kväll', 'mdi:weather-night']], () => val.ljus, (x) => { val.ljus = x; spara(); uppdatera(); }, 'ak-gl ikon');
    g1.append(knapp('ak-k ak-gl rund', ikon('mdi:menu'), () => kort.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true })), 'Meny'), titel, knapp('ak-k ak-gl fore', ikon('mdi:chevron-left') + 'Hem', () => ga(LANK.hem), 'Tillbaka till Hem'), knapp('ak-k ak-gl efter', (foto ? '3D' : 'Foto') + ikon('mdi:chevron-right'), () => ga(foto ? LANK.karta : LANK.foto), foto ? 'Roterbar 3D' : 'Foto-vy')); g2.append(segPlan, segLjus); topp.append(g1, g2);
    const kam = skapa('div', 'ak-kam ak-gl'), kIso = knapp('', 'Iso', () => { vy = 'iso'; rord = false; rama(); uppdatera(); }, 'Snett ovanifrån'), kTopp = knapp('', 'Topp', () => { vy = 'topp'; rord = false; rama(); uppdatera(); }, 'Rakt ovanifrån');
    if (!foto) kam.append(kIso, kTopp, skapa('hr'), knapp('', ikon('mdi:fit-to-screen-outline'), () => { vy = 'iso'; rord = false; stang(); rama(); uppdatera(); }, 'Återställ')); kam.append(knapp('', ikon('mdi:tune-variant'), () => oppna({ typ: 'visning' }), 'Visning'));
    const fot = skapa('div', 'ak-fot'), remsa = skapa('div', 'ak-remsa'), ark = skapa('aside', 'ak-blad'); ark.setAttribute('role', 'dialog');
    rot.append(stil, tok, scen, ladd, topp, kam, fot, remsa, ark); stil.textContent = KARTCSS;
    for (const t of ['touchstart', 'touchend', 'touchcancel', 'mousedown', 'click', 'contextmenu']) rot.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'contextmenu') e.preventDefault(); }, t.startsWith('touch') ? { passive: true } : false);

    // ── Vad Home Assistant säger just nu ──
    const ent = (id) => (id && K.hass && K.hass.states[id]) || null;
    const lage = (id) => { const s = ent(id), a = (s && s.attributes) || {}, finns = !!s && s.state !== 'unavailable' && s.state !== 'unknown', bri = a.brightness != null ? a.brightness / 255 : 1; let o = op[id];
      if (o && (performance.now() > o.slut || (!o.hall && s !== o.s && finns && (s.state === 'on') === o.pa && (o.niva == null || !o.pa || Math.abs(bri - o.niva) < 0.03)))) { delete op[id]; o = null; } return { a, finns, pa: o ? o.pa : finns && s.state === 'on', niva: o && o.niva != null ? o.niva : bri, dimbar: (a.supported_color_modes || []).some((m) => m !== 'onoff') }; };
    const LAMPOR = PLANER.flatMap((nr) => (C.lampor[nr] || []).map((l, i) => ({ ...medGrund(l), plan: nr, i }))), UTTAG = RUM.flatMap((r) => r.uttag.map((u) => ({ ...u, rum: r.id, plan: r.plan }))), CHIPV = (C.chips || []).map(medGrund);
    const rumLage = (r) => { const k = ent(r.klimat), t = k ? tal(k.attributes.current_temperature) : tal((ent(r.temp) || {}).state), pa = LAMPOR.filter((l) => l.rum === r.id && lage(l.entity).pa).length, ut = UTTAG.filter((u) => u.rum === r.id && lage(u.entity).pa).length, larm = (r.lacka || []).some((x) => (ent(x.entity) || {}).state === 'on') || (r.pump && (ent(r.pump.larm) || {}).state === 'on'); return { temp: t, pa, ut, larm: !!larm }; };
    const kanna = () => { if (lager.enhetVal().haptik) W.dispatchEvent(new CustomEvent('haptic', { detail: 'light' })); }, tjanst = (dom, namn, data) => { try { return Promise.resolve(K.hass.callService(dom, namn, data)); } catch (e) { return Promise.reject(e); } };
    const merInfo = (id) => kort.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId: id } }));
    // Lampan svarar direkt i bilden, sedan kommer beskedet från Home Assistant
    const styr = (id, pa, niva, mer = {}) => { op[id] = { pa, niva, s: ent(id), slut: performance.now() + 4500, ...mer }; setTimeout(() => !dod && uppdatera(), 4600); uppdatera(); }, angra = (id) => () => { delete op[id]; uppdatera(); };
    const vaxla = (id, pa = !lage(id).pa) => { if (!lage(id).finns) return merInfo(id); kanna(); styr(id, pa, null); tjanst(id.split('.')[0], pa ? 'turn_on' : 'turn_off', { entity_id: id }).catch(angra(id)); };
    const dimma = (id, niva, klar) => { const nu = performance.now(), f = op[id]; if (!klar && f && f.hall && nu - f.skickat < 320) { f.niva = niva; f.slut = nu + 4500; return uppdatera(); } styr(id, niva > 0, niva, { hall: !klar, skickat: nu }); tjanst('light', niva > 0 ? 'turn_on' : 'turn_off', niva > 0 ? { entity_id: id, brightness: Math.max(1, Math.round(niva * 255)) } : { entity_id: id }).catch(angra(id)); };

    // ── Egna namn från Anpassa Aura. "grund" är namnet i dashboarden ──
    const dop = () => { const N = lager.gallande().namn || {}, s = JSON.stringify(N); if (K.namnS === s) return false; K.namnS = s; const rum = new Map(Object.keys(N).filter((k) => k.startsWith('rum:')).map((k) => [k.slice(4).toLowerCase(), N[k]]));
      for (const r of RUM) { r.namn = rum.get(r.grund.toLowerCase()) || r.grund; for (const x of r.lacka) x.namn = N[x.entity] || x.grund; if (r.pump) r.pump.namn = N['sak:varmepump'] || r.pump.grund; } for (const x of [...LAMPOR, ...UTTAG, ...CHIPV]) x.namn = N[x.entity] || x.grund; return true; };
    const markNamn = (l) => { const r = rumAv(l.rum); return `${r ? r.namn + ' · ' : ''}${l.namn}`; }, chipNamn = (c, r) => (!r ? c.namn : !c.grund || c.grund === r.grund ? r.namn : r.pump && c.grund === r.pump.grund ? r.pump.namn : c.namn); dop();
    const namnUt = () => { for (const x of ETIK) { text(x.e.firstChild, x.r.namn); x.b = 0; } for (const { l, e } of MARK) { e.title = markNamn(l); e.setAttribute('aria-label', e.title); } for (const { c, r, e, k } of CHIPS) { text(e.querySelector('b'), chipNamn(c, r)); text(k.firstChild, chipNamn(c, r)); } for (const { r, k } of KORT) text(k.firstChild, r.namn);
      if (blad) { const y = ark.scrollTop; patch = []; iHand = null; ark.textContent = ''; BLAD[blad.typ](blad); for (const f of patch) f(); ark.scrollTop = y; } };

    // ── Etiketter, lampknappar, chips och telefonens rumsrad ──
    const ETIK = RUM.filter((r) => r.etikett).map((r) => { const e = skapa('button', 'ak-e ak-gl', `<span class="n">${esc(r.namn)}</span><span class="t"></span><i class="p"></i>`); e.dataset.a = 'rum'; e.dataset.v = r.id; lEtik.append(e); return { r, e, t: e.children[1], p: e.children[2], ox: 0, oy: 0, b: 0, h: 0, trang: false, vikt: (r.klimat || r.temp ? 1000 : 0) + (LAMPOR.some((l) => l.rum === r.id) ? 200 : 0) + (r.yta || []).reduce((a, q) => a + (q[2] - q[0]) * (q[3] - q[1]), 0) }; });
    const MARK = [...LAMPOR, ...UTTAG.filter((u) => u.pos)].map((l) => { const e = skapa('button', 'ak-m' + (l.typ ? '' : ' uttag'), '<i></i>'); e.dataset.a = 'vaxla'; e.dataset.v = l.entity; e.title = markNamn(l); e.setAttribute('aria-label', e.title); lMark.append(e); return { ...l, l, e, p: l.pos }; });
    const CHIPS = CHIPV.map((c) => { const r = c.rum && rumAv(c.rum), namn = chipNamn(c, r), gor = () => (c.typ === 'robot' ? oppna({ typ: 'robot', c }) : valjRum(c.rum)), e = knapp('ak-chip ak-gl', `${ikon(c.ikon || 'mdi:home-outline')}<b>${esc(namn)}</b><span class="t"></span>`, gor), k = knapp('ak-r ak-gl', `<span class="n">${esc(namn)}</span><span class="t"></span>`, gor); fot.append(e); return { c, r, e, k }; });
    const KORT = RUM.filter((r) => r.plan).map((r) => { const k = knapp('ak-r ak-gl', `<span class="n">${esc(r.namn)}</span><span class="t"></span><span class="l" hidden>${ikon('mdi:lightbulb')}<span></span></span>`, () => valjRum(r.id)); remsa.append(k); return { r, k }; }); CHIPS.forEach((c) => remsa.append(c.k));

    // ── Uppdatering: körs vid varje ändring i Home Assistant och rör bara det som ändrats ──
    const skymning = () => { if (val.ljus !== 'auto') return val.ljus === 'kvall' ? 1 : 0; const s = ent('sun.sun'), h = s && tal(s.attributes.elevation); if (!s || h == null) return +(!!s && s.state === 'below_horizon'); const e = 1 - mjuk((h + 4) / 7); return e > 0.15 && e < 0.5 ? (e < 0.33 ? 0.15 : 0.5) : e; };
    const uppdatera = (K.uppdatera = () => { if (dod || !K.hass) return; const natt = skymning(), mork = natt > 0.3; if (mork !== K.mork || !K.stilad) { K.mork = mork; nyStil(); } if (S && S.natt !== natt) { S.natt = natt; if (!S.klar) S.nattNu = natt; S.stamma(); } rot.style.setProperty('--natt', natt.toFixed(2));
      segPlan.nytt(); segLjus.nytt(); kIso.classList.toggle('pa', vy === 'iso' && !rord); kTopp.classList.toggle('pa', vy === 'topp' && !rord); let tanda = 0;
      for (const l of LAMPOR) { const q = lage(l.entity); if (q.pa && syns(l.plan)) tanda++; l.ton = lampton(q.a); l.q = q; const P = S && S.planer[l.plan]; if (P) { const k = q.pa ? 0.1 + 0.9 * klamp(q.niva, 0.01, 1) ** 1.35 : 0, f = l.ton.map((x) => x * k), t = P.till[l.i]; if (t && (t[0] !== f[0] || t[1] !== f[1] || t[2] !== f[2])) { P.till[l.i] = f; S.vack(); } } }
      for (const m of MARK) { const q = m.typ ? LAMPOR.find((l) => l.entity === m.entity).q : lage(m.entity); m.e.classList.toggle('pa', q.pa); m.e.classList.toggle('borta', !q.finns); if (m.typ) { const f = cssFarg(lampton(q.a)); if (m._f !== f) { m._f = f; m.e.style.setProperty('--mf', f); } } m.e.hidden = !val.knappar || !syns(m.plan); m.e.classList.toggle('tyst', !!valt && m.rum !== valt); }
      text(titel.lastChild, `${val.plan ? 'Plan ' + val.plan : 'Båda'} · ${tanda ? tanda + (tanda === 1 ? ' lampa tänd' : ' lampor tända') : 'allt släckt'}`);
      for (const x of ETIK) { const q = rumLage(x.r), t = q.temp == null ? '' : visaTal(q.temp) + '°', p = !(q.pa || q.ut || q.larm), m = t + p + x.r.id; x.e.hidden = val.etik === 'av' || !syns(x.r.plan) || (val.etik === 'temp' && q.temp == null); x.e.classList.toggle('larm', q.larm); x.e.classList.toggle('tyst', !!valt); if (x._m !== m) { x._m = m; x.b = 0; text(x.t, t); x.t.hidden = !t; x.p.hidden = p; x.e.classList.toggle('ensam', !t || p); } }
      for (const { c, r, e, k } of CHIPS) { let t, larm = false; if (c.typ === 'robot') { const s = ent(c.entity); t = s ? MATT.lage[s.state] || s.state : '–'; larm = !!s && s.state === 'error'; } else { const q = rumLage(r), n = c.varde ? tal((ent(c.varde) || {}).state) : q.temp; t = n == null ? '' : visaTal(n, c.varde ? 0 : 1) + '°'; larm = q.larm; } for (const x of [e, k]) { const y = x.querySelector('.t'); text(y, t); y.classList.toggle('ord', c.typ === 'robot'); x.classList.toggle('larm', larm); } }
      for (const { r, k } of KORT) { const q = rumLage(r), t = k.children[1], l = k.children[2]; k.hidden = !syns(r.plan); text(t, q.larm ? 'Läcka!' : q.temp != null ? visaTal(q.temp) + '°' : LAMPOR.some((x) => x.rum === r.id) ? (q.pa ? 'Tänt' : 'Släckt') : (r.lacka || []).length ? 'Torrt' : ''); t.classList.toggle('ord', q.larm || q.temp == null); k.classList.toggle('larm', q.larm); l.hidden = !q.pa; text(l.lastChild, q.pa > 1 ? String(q.pa) : ''); }
      for (const f of patch) f(); K.etikNy = true; if (S) S.vack(); else lagg(); });

    // ── Färger och form från Anpassa Aura. Ljust på dagen och mörkt på kvällen, i den valda paletten ──
    const nyStil = (K.nyStil = () => { if (!K.hass) return; K.stilad = true; if (dop()) namnUt(); const s = lager.gallande(), e = lager.enhetVal(), dag = !K.mork, nu = new Date(), egen = !s.accent && !s.palett && STIL.HEX.test(v._accent || '') ? { ...s, accent: v._accent, accent2: v._accent2, exakt: true } : s, bas = STIL.aktuell(s, K.hass, v._tema || 'glas', nu).id, id = !dag && s.nattPalett && ['auto', 'sol', 'tid'].includes(s.lage) ? s.nattPalett : s.palett || bas, T = STIL.farger(egen, id, dag), latt = STIL.arLatt(e), g = STIL.genom;
      const bgD = STIL.blanda('#E4E2DE', STIL.farger(s, id, true).bg, 0.3), bgK = STIL.blanda('#0B0B0F', STIL.farger(s, id, false).bg, 0.5), t = STIL.tokCss({ ...T, glas: false }), yta = dag ? STIL.blanda(T.yta, '#FFFFFF', 0.65) : T.yta;
      const css = `.ak { ${t} --sbg:${dag ? bgD : bgK}; --font:${STIL.TYPSNITT[s.typsnitt][0]}; --rk:${STIL.radieFaktor(s.radie).toFixed(3)}; --rp:${STIL.KNAPP[s.knappform]}; --yta2:${g(T.text, dag ? 0.055 : 0.075)}; --yta3:${g(T.text, dag ? 0.1 : 0.13)}; --glas:${g(yta, latt ? 0.95 : dag ? 0.7 : 0.58)}; --glas2:${g(yta, latt ? 0.98 : dag ? 0.84 : 0.78)}; --glas3:${g(yta, latt ? 0.95 : dag ? 0.86 : 0.7)}; --gkant:${dag ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.11)'}; --gskugga:${dag ? '0 1px 2px rgba(40,32,24,.07), 0 14px 30px -16px rgba(40,32,24,.34)' : '0 14px 32px -16px rgba(0,0,0,.85)'}; --gblur:blur(20px) saturate(170%); --gblur2:blur(34px) saturate(170%); --ljus:#FFBE5C; --ljus-t:${dag ? '#9A5F0C' : '#FFCF86'}; --mring:${dag ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.72)'}; --mfyll:${dag ? 'rgba(70,62,54,.42)' : 'rgba(24,24,32,.55)'}; }`;
      const allt = css + STIL.vaxelCss((x = '') => `.ak .vxl${x}`, s) + STIL.reglageCss(['.ak input[type=range]'], s); if (tok._c !== allt) { tok._c = allt; tok.textContent = allt; stil.textContent = STIL.formCss(KARTCSS, { ...s, radie: 20, knappform: 'pill' }); for (const x of ETIK) x.b = 0; segPlan.nytt(); segLjus.nytt(); }
      rot.classList.toggle('mork', !dag); rot.classList.toggle('latt', latt); rot.classList.toggle('stilla', e.rorelse === 'av'); K.stilla = e.rorelse === 'av' || (W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); K.lattVal = latt;
      for (const [fid, h] of [['aura-font', 'Manrope:wght@300..800'], ['aura-font2' + STIL.RYMD, STIL.typsnittLank(s)]]) { if (!h) continue; let l = DOK.getElementById(fid); if (l && fid === 'aura-font') continue; if (!l) { l = skapa('link'); l.id = fid; l.rel = 'stylesheet'; DOK.head.append(l); } const u = `https://fonts.googleapis.com/css2?family=${h}&display=swap`; if (l.href !== u) l.href = u; }
      if (S) { S.bgDag = rgb(bgD); S.bgKvall = rgb(bgK); S.stamma(); } });

    // ── Rumsbladet: byggs när det öppnas, sedan ändras bara siffrorna ──
    let iHand = null; const LAMPIKON = { tak: 'mdi:ceiling-light', fonster: 'mdi:lamp', vagg: 'mdi:wall-sconce-round', bord: 'mdi:lamp' };
    const huvud = (namn, under) => { const h = skapa('div', 'ak-bh', `<div><h2>${esc(namn)}</h2><p></p></div>`), p = h.querySelector('p'); h.append(knapp('ak-x', ikon('mdi:close'), () => stang(), 'Stäng')); ark.append(h); ark.setAttribute('aria-label', namn); patch.push(() => { const t = under(); text(p, t); p.hidden = !t; }); };
    const sek = (namn, hoger) => { const s = skapa('div', 'ak-sek', `<h3><span>${esc(namn)}</span></h3>`); if (hoger) s.firstChild.append(hoger); ark.append(s); return s; };
    const rad = (till, ik, namn, mer, klass = '') => { const r = skapa('div', 'ak-rad'), i = mer ? knapp('ak-ik ' + klass, ikon(ik), () => merInfo(mer), 'Mer om ' + namn) : skapa('span', 'ak-ik ' + klass, ikon(ik)), t = skapa('div', 'ak-txt', `<b>${esc(namn)}</b><span></span>`); r.append(i, t); till.append(r); return { r, i, under: t.lastChild }; };
    const vippa = (r, namn, id) => { const b = knapp('vxl', '', () => vaxla(id), namn); b.setAttribute('role', 'switch'); r.append(b); return (pa) => { b.classList.toggle('pa', pa); b.setAttribute('aria-checked', pa); r.classList.toggle('pa', pa); }; };
    const lampRad = (till, l) => { const { r, under } = rad(till, LAMPIKON[l.typ] || 'mdi:lightbulb', l.namn, l.entity, 'lampa'), v2 = vippa(r, l.namn, l.entity), d = skapa('input'); Object.assign(d, { type: 'range', min: 0, max: 100, step: 1 }); d.setAttribute('aria-label', 'Ljusstyrka ' + l.namn); r.append(d);
      d.oninput = () => { iHand = d; dimma(l.entity, d.value / 100, false); }; d.onchange = () => { iHand = null; dimma(l.entity, d.value / 100, true); };
      patch.push(() => { const q = lage(l.entity); v2(q.pa); text(under, !q.finns ? 'Svarar inte' : !q.pa ? 'Släckt' : q.dimbar ? `Tänd · ${Math.round(q.niva * 100)} %` : 'Tänd'); r.style.setProperty('--mf', cssFarg(lampton(q.a))); d.hidden = !q.dimbar || !q.finns; if (iHand !== d) d.value = q.pa ? Math.round(q.niva * 100) : 0; d.style.setProperty('--v', d.value + '%'); }); };
    const uttagRad = (till, u) => { const { r, under } = rad(till, /radiator|element/i.test(u.grund) ? 'mdi:radiator' : 'mdi:power-socket-eu', u.namn, u.entity), v2 = vippa(r, u.namn, u.entity); patch.push(() => { const q = lage(u.entity), w = tal((ent(u.effekt) || {}).state); v2(q.pa); text(under, !q.finns ? 'Svarar inte' : (q.pa ? 'På' : 'Av') + (w != null ? ` · ${visaTal(w, w < 100 ? 1 : 0)} W` : '')); }); };
    const klimatDel = (id) => { const s = sek('Värme'), k = skapa('div', 'ak-klimat', '<div><strong></strong><em></em></div>'), st = skapa('div', 'ak-steg'), mitt = skapa('span'); let vill = null, t1 = 0; const nu = k.querySelector('strong'), em = k.querySelector('em');
      const steg = (d) => { const a = (ent(id) || {}).attributes || {}, m = vill ?? tal(a.temperature); if (m == null) return merInfo(id); vill = klamp(Math.round((m + d) * 2) / 2, a.min_temp ?? 5, a.max_temp ?? 35); kanna(); uppdatera(); clearTimeout(t1); t1 = setTimeout(() => { tjanst('climate', 'set_temperature', { entity_id: id, temperature: vill }).catch(() => {}); t1 = setTimeout(() => { vill = null; uppdatera(); }, 3000); }, 600); };
      st.append(knapp('', ikon('mdi:minus'), () => steg(-0.5), 'Sänk'), mitt, knapp('', ikon('mdi:plus'), () => steg(0.5), 'Höj')); k.append(st); s.append(k);
      patch.push(() => { const e = ent(id), a = (e && e.attributes) || {}, m = vill ?? tal(a.temperature), h = a.hvac_action || (e && e.state === 'off' ? 'off' : ''), c = tal(a.current_temperature); text(nu, visaTal(c) + '°'); text(mitt, m == null ? '–' : visaTal(m) + '°'); text(em, !e || e.state === 'unavailable' ? 'Svarar inte' : h === 'heating' && m != null && c != null && c >= m ? 'Varmt nog' : MATT.varme[h] || 'Just nu'); em.classList.toggle('varm', h === 'heating'); }); };
    const ruta = (till, namn, f) => { const d = skapa('div', '', `<span>${esc(namn)}</span><b></b>`); till.append(d); patch.push(() => text(d.lastChild, f())); };
    const varde = (id, enhet) => { const s = ent(id), n = s ? tal(s.state) : null; if (!s || /^(unavailable|unknown)$/.test(s.state)) return '–'; if (n == null || !/^[-\d.]+$/.test(s.state)) { let t = MATT.ord[s.state.toLowerCase()] || s.state; if (t === s.state && K.hass.formatEntityState) { try { t = K.hass.formatEntityState(s) || t; } catch (e) {} } return t.charAt(0).toUpperCase() + t.slice(1); } return visaTal(n, enhet === '%' || Number.isInteger(n) ? 0 : 1) + (enhet ? (enhet === '°' ? '°' : ' ' + enhet) : ''); };
    const BLAD = {
      rum: ({ id }) => { const r = rumAv(id), L = LAMPOR.filter((l) => l.rum === id), U = UTTAG.filter((u) => u.rum === id); huvud(r.namn, () => { const q = rumLage(r), f = tal((ent(r.fukt) || {}).state); return [r.plan ? 'Plan ' + r.plan : 'Utomhus', q.temp != null && visaTal(q.temp) + '°', f != null && Math.round(f) + ' % fukt', r.text].filter(Boolean).join(' · '); });
        if (L.length) { const alla = knapp('', '', () => { const pa = L.some((l) => lage(l.entity).pa); L.forEach((l) => lage(l.entity).finns && lage(l.entity).pa === pa && vaxla(l.entity, !pa)); }), s = sek('Belysning', L.length > 1 ? alla : null); L.forEach((l) => lampRad(s, l)); patch.push(() => text(alla, L.some((l) => lage(l.entity).pa) ? 'Släck alla' : 'Tänd alla')); }
        if (r.klimat) klimatDel(r.klimat); if (U.length) { const s = sek('Uttag'); U.forEach((u) => uttagRad(s, u)); }
        if (r.temp) { const s = sek('Klimat'), g = skapa('div', 'ak-rut'); s.append(g); ruta(g, 'Temperatur', () => varde(r.temp, '°')); if (r.fukt) ruta(g, 'Luftfuktighet', () => varde(r.fukt, '%')); s.append(knapp('ak-mer', ikon('mdi:chart-line') + 'Historik', () => merInfo(r.temp))); }
        if ((r.lacka || []).length) { const s = sek('Vattenskydd'); r.lacka.forEach((x) => { const { r: e, under } = rad(s, 'mdi:water-check-outline', x.namn, x.entity); patch.push(() => { const q = ent(x.entity), v3 = !!q && q.state === 'on', ok = !!q && q.state === 'off'; e.classList.toggle('fel', v3); e.classList.toggle('ok', ok); text(under, v3 ? 'Läcka upptäckt!' : ok ? 'Torrt' : 'Svarar inte'); }); }); }
        if (r.pump) { const p = r.pump, s = sek(p.namn), g = skapa('div', 'ak-rut'); s.append(g); p.varden.forEach(([e, n, u]) => ruta(g, n, () => varde(e, u))); if (p.larm) ruta(g, 'Larm', () => { const q = ent(p.larm); return !q || q.state === 'unavailable' ? '–' : q.state === 'on' ? 'Larm!' : 'Inga'; }); s.append(knapp('ak-mer', ikon('mdi:information-outline') + 'Mer info', () => merInfo(p.varden[0][0]))); }
        if (!L.length && !U.length && !r.klimat && !r.temp && !r.pump && !(r.lacka || []).length) ark.append(skapa('p', 'ak-not', 'Det finns inga enheter i det här rummet ännu.')); },
      robot: ({ c }) => { const s = () => ent(c.entity); huvud(c.namn, () => { const q = s(), b = q && q.attributes.battery_level; return [c.text, q ? MATT.lage[q.state] || q.state : 'svarar inte', b != null && `batteri ${b} %`].filter(Boolean).join(' · '); }); const u = sek('Styr'), k = skapa('div', 'ak-knr'), a = knapp('prim', '', () => { const q = s(); kanna(); tjanst('vacuum', q && q.state === 'cleaning' ? 'pause' : 'start', { entity_id: c.entity }).catch(() => {}); }); k.append(a, knapp('', ikon('mdi:home-import-outline') + 'Till dockan', () => { kanna(); tjanst('vacuum', 'return_to_base', { entity_id: c.entity }).catch(() => {}); })); u.append(k, knapp('ak-mer', ikon('mdi:information-outline') + 'Rum och scheman', () => merInfo(c.entity))); patch.push(() => { const q = s(), st = !!q && q.state === 'cleaning', n = st ? 'Pausa' : 'Starta'; if (a._n !== n) { a._n = n; a.innerHTML = ikon(st ? 'mdi:pause' : 'mdi:play') + n; } }); },
      visning: () => { huvud('Visning', () => 'Gäller bara den här skärmen'); const v4 = (namn, falt, lista, sen) => { const s = Seg(lista, () => val[falt], (x) => { val[falt] = x; spara(); kanna(); uppdatera(); if (sen) sen(); }, 'bred'); sek(namn).append(s); patch.push(s.nytt); }; v4('Etiketter', 'etik', [['allt', 'Allt'], ['temp', 'Bara grader'], ['av', 'Inga']]); v4('Lampknappar', 'knappar', [[true, 'Visa'], [false, 'Dölj']]); if (!foto) v4('Vrid sakta av sig själv', 'snurr', [[false, 'Av'], [true, 'På']], () => { sist = 0; }); v4('Bildkvalitet', 'kval', [['auto', 'Auto'], ['hog', 'Hög'], ['latt', 'Lätt']], () => { val.autoLatt = false; spara(); omstart(); });
        ark.append(knapp('ak-mer', ikon('mdi:palette-outline') + 'Färger och form i Anpassa Aura', () => ga(LANK.studio)), knapp('ak-mer', ikon('mdi:rename-outline') + 'Byt namn på rum och saker', () => ga(LANK.studio + '#namn')), skapa('p', 'ak-not', 'Kartan följer paletten, knapparna och typsnittet du har valt i Anpassa Aura. Lätt bildkvalitet passar äldre surfplattor.')); },
    };
    const oppna = (vad) => { if (blad && blad.typ === vad.typ && blad.id === vad.id && blad.c === vad.c) return stang(); if (vad.typ !== 'rum') slackRum(); blad = vad; patch = []; iHand = null; ark.textContent = ''; BLAD[vad.typ](vad); rot.classList.add('bladpa'); ark.classList.add('oppen'); ark.scrollTop = 0; ark.style.removeProperty('--dy'); uppdatera(); requestAnimationFrame(() => { uppdatera(); if (!rord) rama(); }); };
    const stang = () => { if (!blad && !valt) return; blad = null; patch = []; rot.classList.remove('bladpa'); ark.classList.remove('oppen'); slackRum(); if (!rord) rama(); uppdatera(); };
    const slackRum = () => { valt = null; if (S) { S.uteMal = [1]; S.rumFMal = [0, 0, 0]; if (tillbaka && !rord && tillbaka.rord) { S.mal = tillbaka.kam; rord = true; S.tag = 6; S.vack(); } } tillbaka = null; };
    const valjRum = (id) => { const r = rumAv(id); if (!r) return; if (blad && blad.typ === 'rum' && blad.id === id) return stang(); kanna(); if (r.plan && val.plan && r.plan !== val.plan) bytPlan(r.plan); if (r.yta) { if (S && !tillbaka) tillbaka = { kam: { ...S.mal, m: [...S.mal.m] }, rord }; rord = false; valt = id; if (S) { S.rum.fill(0); r.yta.slice(0, 3).forEach((q, i) => S.rum.set(q, i * 4)); S.rumPlan = S.planer[r.plan]; S.uteMal = [K.mork ? 0.42 : 0.55]; S.rumFMal = K.mork ? [0.055, 0.05, 0.045] : [0.07, 0.06, 0.045]; S.vack(); } } else slackRum(); oppna({ typ: 'rum', id }); };
    // Telefon: dra ner bladet för att stänga
    { let y0 = null, dy = 0; ark.addEventListener('pointerdown', (e) => { if (rot.classList.contains('smal') && ark.scrollTop <= 0 && !e.target.closest('button, input') && e.clientY - ark.getBoundingClientRect().top < 84) { y0 = e.clientY; dy = 0; ark.setPointerCapture(e.pointerId); ark.classList.add('drar'); } }); ark.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); ark.style.setProperty('--dy', dy + 'px'); }); const slut = () => { if (y0 == null) return; y0 = null; ark.classList.remove('drar'); ark.style.removeProperty('--dy'); if (dy > 70) stang(); }; ark.addEventListener('pointerup', slut); ark.addEventListener('pointercancel', slut); }

    // ── Kameran ──
    let fast0 = null, dGrund = 20, bas = null, sist = performance.now(), visat = false, bilder = null, startar = false, latt = false;
    const smal = () => rot.classList.contains('smal'), litet = () => rot.classList.contains('litet'), kopia = (k) => ({ ...k, m: [...k.m] });
    // Den fria ytan mellan knapparna, i andelar av skärmen
    const fria = () => { const u = topp.offsetTop + topp.offsetHeight + 12; let v1 = 18, h = B - 18, n = H - 18; if (smal()) { v1 = 8; h = B - 8; n = (blad ? ark.offsetTop : kam.offsetTop) - 8; } else { n = H - (litet() ? 50 : 70); h = B - (foto ? 18 : 74); if (blad) { h = ark.offsetLeft - 16; n = H - 24; } } return [v1 / B, Math.min(u, H * 0.4) / H, h / B, Math.max(n, H * 0.5) / H]; };
    const stilkam = () => { const q = (C.kamera || {})[val.plan] || STILKAMERA; return { fov: (q[0] * Math.PI) / 180, az: q[1], pol: q[2], d: q[3], m: q.slice(4), sx: 0, sy: 0 }; };
    // Stilbildens plats på skärmen, så stor att hela huset får plats i den fria ytan
    const fotoRuta = () => { const k0 = stilkam(), M = kameraM(k0, k0.fov, 4, 3), [u, o] = lada(null), e = [9, 9, -9, -9]; for (let i = 0; i < 8; i++) { const q = tillSkarm(M, [i & 1 ? o[0] : u[0], i & 2 ? o[1] : u[1], i & 4 ? o[2] : u[2]]), x = (q[0] * 4) / 3; e[0] = Math.min(e[0], x); e[1] = Math.min(e[1], q[1]); e[2] = Math.max(e[2], x); e[3] = Math.max(e[3], q[1]); }
      const f = fria(), b = (f[2] - f[0]) * B, h = (f[3] - f[1]) * H, k = Math.min(b / (e[2] - e[0]), h / (e[3] - e[1])); return [f[0] * B + b / 2 - (k * (e[0] + e[2])) / 2, f[1] * H + h / 2 - (k * (e[1] + e[3])) / 2, (k * 4) / 3, k]; };
    const synfalt = () => (foto ? 2 * Math.atan((Math.tan(stilkam().fov / 2) * H) / fotoRuta()[3]) : 2 * Math.atan(Math.tan(Math.PI / 12) / Math.min(1, B / H)));
    const lada = (r = valt && rumAv(valt)) => { const mal = (nr) => (S && S.planer[nr] ? S.planer[nr].yMal || 0 : 0), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], med = (x1, y1, z1, x2, y2, z2) => { a[0] = Math.min(a[0], x1); a[1] = Math.min(a[1], y1); a[2] = Math.min(a[2], z1); b[0] = Math.max(b[0], x2); b[1] = Math.max(b[1], y2); b[2] = Math.max(b[2], z2); };
      if (r) { r.yta.forEach((q) => med(q[0], mal(r.plan), q[1], q[2], mal(r.plan) + 0.9, q[3])); for (const i of [0, 2]) { const f = Math.max(0.7, 4 - (b[i] - a[i])); a[i] -= f / 2; b[i] += f / 2; } return [a, b]; }
      for (const nr of PLANER) if (syns(nr)) { const P = !foto && S && S.planer[nr]; if (P) med(P.box[0][0], P.box[0][1] + mal(nr), P.box[0][2], P.box[1][0], P.box[1][1] + mal(nr), P.box[1][2]); else RUM.forEach((q) => q.plan === nr && q.yta.forEach((y) => med(y[0] - 0.24, -0.15, y[1] - 0.24, y[2] + 0.24, 1.68, y[3] + 0.24))); } return [a, b]; };
    const rama = (direkt) => { if (!B || !H) return; const nu = S && S.mal, fov = synfalt(), r = valt && rumAv(valt); let m;
      if (foto && (!r || !S)) { const q = fotoRuta(); m = { ...stilkam(), sx: ((q[0] + q[2] / 2) / B) * 2 - 1, sy: 1 - ((q[1] + q[3] / 2) / H) * 2 }; } else { const az = foto ? stilkam().az : vy === 'topp' ? 0 : r && nu ? nu.az : -0.2, pol = foto ? stilkam().pol : vy === 'topp' ? 0.03 : r && nu ? klamp(nu.pol, 0.3, 0.8) : val.plan ? 0.5737 : 0.95; m = ramaIn(lada(), az, pol, fria(), fov, B / H); }
      if (!r) dGrund = m.d; if (!S) { fast0 = { k: m, fov }; bilden(); return lagg(); } if (S.fov !== fov) { S.fov = fov; S.ny(); } m.az = nu.az + Math.atan2(Math.sin(m.az - nu.az), Math.cos(m.az - nu.az)); S.mal = m; bas = kopia(m); S.fart = null; S.tag = 6.5; if (direkt || K.stilla) { S.kam = kopia(m); S.ny(); } S.vack(); };
    const redo = (nr) => !!(S && S.planer[nr] && S.planer[nr].ljus.andel >= 0.74), behovs = () => (val.plan ? [val.plan] : PLANER);
    const sattPlan = () => { if (!S) return; S.visa = behovs(); const P = S.planer[2]; if (P) P.yMal = val.plan ? 0 : 4.8; if (!behovs().every(redo)) { visat = false; S.klar = false; duk.classList.remove('klar'); if (!foto) { lMark.classList.remove('syns'); lEtik.classList.remove('syns'); } } };
    const bytPlan = (nr) => { if (nr === val.plan) return; const fran = val.plan; if (valt && nr && rumAv(valt).plan !== nr) { rord = false; stang(); } val.plan = nr; spara(); rord = false; if (S && S.klar && nr) overtona(); if (S && S.planer[2]) { if (nr) S.planer[2].y = 0; else S.planer[2].y = fran === 2 ? 0 : 11; } sattPlan(); rama(!!nr && !!fran); bilden(); uppdatera(); };
    // Mjuk övertoning: den gamla bilden ligger kvar ovanpå och bleknar
    const overtona = () => { const o = skapa('canvas', 'over'), c = DELAD.canvas; if (!c || !c.width || K.stilla) return; o.width = c.width; o.height = c.height; S.ritaNu(); o.getContext('2d').drawImage(c, 0, 0); duk.append(o); requestAnimationFrame(() => requestAnimationFrame(() => { o.classList.add('bort'); setTimeout(() => o.remove(), 700); })); };

    // ── Fingrar och mus: dra vrider, två fingrar flyttar, nyper och snurrar ──
    const pek = new Map(); let g = null; const plats = (e) => { const r = scen.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const marken = (x, y, k) => { const M = kameraM(k, S.fov, B, H), d = stralen(k, S.fov, B / H, M, x / B, y / H), h = 0.5 + plY(val.plan || 1); if (d[1] > -0.04) return null; const t = (h - M.o[1]) / d[1]; return [M.o[0] + d[0] * t, M.o[2] + d[2] * t]; };
    const hall = () => { const m = S.mal; m.d = klamp(m.d, dGrund * 0.16, dGrund * 1.8); m.pol = klamp(m.pol, 0.03, 1.4); m.m[0] = klamp(m.m[0], -8, 5.5); m.m[2] = klamp(m.m[2], -6, 6); }, dra = (fran, x, y) => { const q = marken(x, y, S.mal); if (fran && q) { S.mal.m[0] += fran[0] - q[0]; S.mal.m[2] += fran[1] - q[1]; } };
    const egenVy = (tag) => { if (!rord) { rord = true; kIso.classList.remove('pa'); kTopp.classList.remove('pa'); } S.tag = tag; hall(); S.vack(); }, luta = (x, y) => { if (!foto || !S || !bas || !visat || K.stilla) return; S.mal = { ...kopia(bas), az: bas.az - x * 0.085, pol: klamp(bas.pol - y * 0.06, 0.1, 1) }; S.tag = 4.5; S.vack(); };
    const nyp = () => { const [a, b] = [...pek.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, v: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    scen.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button > 2) return; const [x, y] = plats(e); pek.set(e.pointerId, [x, y]); sist = performance.now(); if (S) S.fart = null; if (pek.size === 1) g = { typ: 'tryck', x, y, x0: x, y0: y, t: e.timeStamp, kn: e.button, sk: e.shiftKey, vid: e.target.closest('[data-a]'), h: [] }; else if (pek.size === 2 && S && !foto) { const n = nyp(); g = { typ: 'nyp', n, d: S.mal.d, az: S.mal.az, p: marken(n.x, n.y, S.mal) }; } else g = { typ: 'inget' }; });
    scen.addEventListener('pointermove', (e) => { const [x, y] = plats(e); if (!pek.has(e.pointerId)) { if (e.pointerType === 'mouse') luta((x / B) * 2 - 1, (y / H) * 2 - 1); return; } pek.set(e.pointerId, [x, y]); if (!g) return; sist = performance.now();
      if (g.typ === 'tryck' && Math.hypot(x - g.x0, y - g.y0) > (e.pointerType === 'mouse' ? 4 : 9)) { g.typ = !S ? 'inget' : foto ? 'luta' : g.kn || g.sk ? 'flytta' : 'vrid'; g.x = x; g.y = y; if (g.typ === 'flytta') g.p = marken(x, y, S.mal); try { scen.setPointerCapture(e.pointerId); } catch (err) {} scen.classList.add('drar'); }
      if (g.typ === 'vrid') { const dx = x - g.x, dy = y - g.y; g.x = x; g.y = y; S.mal.az -= dx * 0.0062; S.mal.pol -= dy * 0.0052; g.h.push([e.timeStamp, dx, dy]); while (g.h.length && e.timeStamp - g.h[0][0] > 90) g.h.shift(); egenVy(24); } else if (g.typ === 'flytta') { dra(g.p, x, y); egenVy(24); } else if (g.typ === 'luta') luta(((x - g.x0) / B) * 2.4, ((y - g.y0) / H) * 2.4);
      else if (g.typ === 'nyp' && pek.size >= 2) { const n = nyp(); S.mal.d = (g.d * g.n.d) / n.d; const dv = Math.atan2(Math.sin(n.v - g.n.v), Math.cos(n.v - g.n.v)); S.mal.az = g.az + (Math.abs(dv) > 0.09 ? dv - Math.sign(dv) * 0.09 : 0); hall(); dra(g.p, n.x, n.y); egenVy(24); } });
    const slapp = (e) => { if (!pek.has(e.pointerId)) return; const [x, y] = plats(e); pek.delete(e.pointerId); const q = g; scen.classList.remove('drar'); if (q && q.typ === 'nyp' && pek.size === 1) { const [p] = pek.values(); g = { typ: 'vrid', x: p[0], y: p[1], x0: p[0], y0: p[1], h: [] }; return; } if (pek.size) return; g = null; if (!q || e.type === 'pointercancel') { if (foto) luta(0, 0); return; }
      if (q.typ === 'vrid' && q.h.length > 1 && !K.stilla) { const t = Math.max(16, e.timeStamp - q.h[0][0]) / 1000, sx = q.h.reduce((s, h) => s + h[1], 0), sy = q.h.reduce((s, h) => s + h[2], 0); if (Math.hypot(sx, sy) > 6) { S.fart = { az: klamp((-sx * 0.0062) / t, -5, 5), pol: klamp((-sy * 0.0052) / t, -3, 3) }; S.vack(); } } else if (q.typ === 'luta') luta(0, 0); else if (q.typ === 'tryck' && e.timeStamp - q.t < 700 && !q.kn) tryck(x, y, q.vid); };
    scen.addEventListener('pointerup', slapp); scen.addEventListener('pointercancel', slapp); scen.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pek.size) luta(0, 0); });
    scen.addEventListener('wheel', (e) => { e.preventDefault(); if (!S || foto) return; const [x, y] = plats(e), p = marken(x, y, S.mal); sist = performance.now(); S.fart = null; S.mal.d *= Math.exp(klamp(e.deltaY * (e.deltaMode ? 16 : 1), -240, 240) * (e.ctrlKey ? 0.008 : 0.0013)); hall(); dra(p, x, y); egenVy(13); }, { passive: false });
    scen.addEventListener('keydown', (e) => { if (e.key === 'Escape') return stang(); if (!S || foto) return; const m = S.mal, f = { ArrowLeft: () => (m.az += 0.2), ArrowRight: () => (m.az -= 0.2), ArrowUp: () => (m.pol -= 0.1), ArrowDown: () => (m.pol += 0.1), '+': () => (m.d *= 0.85), '-': () => (m.d /= 0.85), 0: () => { rord = false; rama(); } }[e.key]; if (!f) return; e.preventDefault(); f(); if (e.key !== '0') egenVy(9); }); ark.addEventListener('keydown', (e) => { if (e.key === 'Escape') { stang(); scen.focus(); } });
    scen.addEventListener('click', (e) => { const b = e.detail === 0 && e.target.closest('[data-a]'); if (b) gor(b); });
    const gor = (b) => (b.dataset.a === 'rum' ? valjRum(b.dataset.v) : vaxla(b.dataset.v));
    const rumVid = (nr, x, z) => { let b = null, bd = 0.45; for (const r of RUM) if (r.plan === nr) for (const q of r.yta || []) { const d = Math.max(q[0] - x, x - q[2], q[1] - z, z - q[3], 0); if (d < bd) { bd = d; b = r.id; } } return b; };
    const tryck = (x, y, vid) => {
      // Lamporna sitter tätt på en liten skärm: den som är närmast fingret vinner
      if (!vid || vid.dataset.a === 'vaxla') { let nara = null, nd = litet() ? 21 : 17; for (const m of MARK) { if (m.e.hidden || m.s || (valt && m.rum !== valt) || m.x == null) continue; const d = Math.hypot(m.x - x, m.y - y); if (d < nd) { nd = d; nara = m; } } if (nara) return vaxla(nara.entity); }
      if (vid) return gor(vid); let id = null; if (S && visat) { const t = S.traff(x / B, y / H); if (t && t.lampa >= 0) { const l = (C.lampor[t.nr] || [])[t.lampa]; if (l) return vaxla(l.entity); } if (t) id = rumVid(t.nr, t.p[0], t.p[2]); } else if (fast0) { const M = kameraM(fast0.k, fast0.fov, B, H), d = stralen(fast0.k, fast0.fov, B / H, M, x / B, y / H), q = (0.4 - M.o[1]) / d[1]; id = rumVid(val.plan, M.o[0] + d[0] * q, M.o[2] + d[2] * q); } if (id) valjRum(id); else if (blad) stang(); };

    // ── Etiketterna följer huset och väjer för varandra ──
    const lagg = (ror = true) => { if (!B || (!ror && !K.etikNy && !K.etikRor)) return; K.etikNy = false; K.etikRor = false; const M = S ? S.sista || S.matris() : fast0 && kameraM(fast0.k, fast0.fov, B, H); if (!M) return; const pa = (p, nr) => { const q = tillSkarm(M, [p[0], p[1] + plY(nr), p[2]]); return [q[0] * B, q[1] * H]; };
      // Med båda planen framme göms det på plan 1 som ligger bakom plan 2
      const Q = S && !val.plan && S.planer[2], skyms = (p, nr) => { if (!Q || nr === 2) return false; const y = p[1] + plY(nr), t = (Q.y + Q.box[0][1] - y) / (M.o[1] - y); if (t <= 0 || t >= 1) return false; const x = lerp(p[0], M.o[0], t), z = lerp(p[2], M.o[2], t); return x > Q.box[0][0] && x < Q.box[1][0] && z > Q.box[0][2] && z < Q.box[1][2]; };
      const MK = [], mr = litet() ? 7 : 12; for (const m of MARK) if (!m.e.hidden) { const [x, y] = pa(m.p, m.plan), s = skyms(m.p, m.plan); m.x = x; m.y = y; if (m.s !== s) { m.s = s; m.e.classList.toggle('skymd', s); } if (!s) MK.push([x, y]); m.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
      const f = fria(), L = []; for (const e of ETIK) { if (e.e.hidden) continue; if (!e.b) { e.b = e.e.offsetWidth; e.h = e.e.offsetHeight; } const [x, y] = pa(e.r.etikett, e.r.plan), s = skyms(e.r.etikett, e.r.plan); if (e.s !== s) { e.s = s; e.e.classList.toggle('skymd', s); } L.push({ e, x0: x, y0: y, x, y, b: e.b / 2 + 3, h: e.h / 2 + 3, tyst: s || !!valt }); }
      const jamka = () => { for (const p of L) { p.x = p.x0; p.y = p.y0; } for (let n = 0; n < 6; n++) for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.tyst) continue; for (const q of MK) { const ox = p.b + mr - Math.abs(p.x - q[0]), oy = p.h + mr - Math.abs(p.y - q[1]); if (ox <= 0 || oy <= 0) continue; if (ox < oy * 0.8) p.x += p.x < q[0] ? -ox : ox; else p.y += p.y < q[1] - 5 ? -oy : oy; } for (let j = i + 1; j < L.length; j++) { const q = L[j]; if (q.tyst) continue; const ox = p.b + q.b - Math.abs(p.x - q.x), oy = p.h + q.h - Math.abs(p.y - q.y); if (ox <= 0 || oy <= 0) continue; if (ox < oy) { const s = (p.x <= q.x ? -1 : 1) * ox * 0.5; p.x += s; q.x -= s; } else { const s = (p.y <= q.y ? -1 : 1) * oy * 0.5; p.y += s; q.y -= s; } } if (!rord && !valt) { p.x = klamp(p.x, p.b + 4, B - p.b - 4); p.y = klamp(p.y, f[1] * H + p.h - 6, f[3] * H - p.h + 6); } } };
      // Får två inte plats bredvid varandra tonas den minst viktiga bort, som på en vanlig karta. Den kommer tillbaka när det finns rum
      jamka(); const bort = new Set(); for (let n = 0; n < L.length; n++) { let v = null, mest = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j]; if (p.tyst || q.tyst) continue; const latt = p.e.vikt < q.e.vikt ? p : q, o = Math.min(p.b + q.b - Math.abs(p.x - q.x), p.h + q.h - Math.abs(p.y - q.y)) - (latt.e.trang ? 3 : 9); if (o > mest) { mest = o; v = latt; } } if (!v) break; v.tyst = true; bort.add(v.e); jamka(); }
      for (const p of L) { const t = bort.has(p.e); if (p.e.trang !== t) { p.e.trang = t; p.e.e.classList.toggle('trangd', t); } }
      for (const p of L) { const e = p.e, tx = p.x - p.x0, ty = p.y - p.y0, k = e.satt && !K.stilla ? 0.22 : 1; e.satt = true; e.ox += (tx - e.ox) * k; e.oy += (ty - e.oy) * k; if (Math.abs(tx - e.ox) + Math.abs(ty - e.oy) > 0.5) K.etikRor = true; e.e.style.transform = `translate3d(${(p.x0 + e.ox - e.b / 2).toFixed(1)}px,${(p.y0 + e.oy - e.h / 2).toFixed(1)}px,0)`; } if (K.etikRor) { if (S) S.vack(); else requestAnimationFrame(() => lagg()); } };

    // ── Ritmotorn: delas av kartorna, räknar ljuset en gång och släpps en stund efter att man gått härifrån ──
    let synlig = false, omgang = 0, slappT = 0, tappar = 0, klocka = 0; const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => matt());
    const lattNu = () => val.kval === 'latt' || (val.kval === 'auto' && !!(K.lattVal || val.autoLatt)), nyckeln = () => `${modellnamn(v)}|${lattNu() ? 'latt' : 'full'}`;
    const tathet = () => { const l = lattNu(), h = val.kval === 'hog'; return Math.max(0.6, Math.min(W.devicePixelRatio || 1, l ? 1.5 : h ? 3 : 2, Math.sqrt((l ? 1.4e6 : h ? 9e6 : 4e6) / Math.max(1, B * H)))); };
    const sag = (t, andel) => { ladd.classList.remove('klar', 'fel'); text(ladd.lastChild, t); ladd.style.setProperty('--kvar', (100 - 100 * klamp(andel, 0, 1)).toFixed(1)); };
    const visaFel = (e) => { startar = false; if (foto && bilder && bilder[val.plan]) { ladd.classList.add('klar'); return; } ladd.classList.remove('klar'); ladd.classList.add('fel'); const d = ladd.lastChild; d._t = null; d.innerHTML = `<b>Kartan kunde inte visas</b><span>${esc(e instanceof Error ? e.message : e && e.code === 'unauthorized' ? 'Ditt konto får inte läsa dashboarden med 3D-modellen.' : e && e.code === 'config_not_found' ? 'Hittar inte dashboarden med 3D-modellen i Home Assistant.' : 'Huset gick inte att hämta från Home Assistant.')}</span><br>`; d.append(knapp('ak-k ak-gl', 'Försök igen', () => { d.textContent = ''; starta(); })); if (!foto && LANK.foto) d.append(knapp('ak-k ak-gl', 'Öppna Foto-vyn', () => ga(LANK.foto))); };
    const slangMotor = () => { const M = DELAD.S, a = DELAD.agare; DELAD.S = null; DELAD.agare = null; if (a) a.slappt(); if (M) M.bort(); if (DELAD.canvas) DELAD.canvas.remove(); DELAD.canvas = null; };
    K.slappt = () => { S = null; visat = false; duk.classList.remove('klar'); };
    const andas = () => new Promise((r) => setTimeout(r, 0));
    const starta = async () => {
      if (S || startar || dod || !synlig || !K.hass) return; startar = true; const mitt = ++omgang, avbrutet = () => dod || !synlig || mitt !== omgang;
      try {
        if (foto && !bilder) bilderna(K.hass, v).then((b) => { bilder = b; bilden(); if (ladd.classList.contains('fel')) ladd.classList.add('klar'); }).catch(() => {});
        const fanns = DELAD.S && DELAD.nyckel === nyckeln(); if (!fanns) sag('Hämtar huset …', 0.04); const noder = fanns ? null : await modellen(K.hass, v); if (avbrutet()) return;
        if (DELAD.S && DELAD.nyckel === nyckeln()) { if (DELAD.agare && DELAD.agare !== K) DELAD.agare.slappt(); } else {
          slangMotor(); const c = skapa('canvas', 'live'), latt = lattNu(); duk.prepend(c); const M = Scen(c, { latt }); Object.assign(DELAD, { S: M, canvas: c, nyckel: nyckeln(), agare: K, visad: false });
          c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (DELAD.S === M) DELAD.agare.tappad(); });
          const ordning = [...new Set([val.plan || PLANER[0], ...PLANER])]; for (let i = 0; i < ordning.length; i++) { const nr = ordning[i]; sag('Bygger rummen …', 0.1 + i * 0.07); await andas(); if (avbrutet() || DELAD.S !== M) { if (DELAD.S === M) slangMotor(); return; } const P = M.plan(nr, noder.filter((n) => n.namn.startsWith((C.noder || {})[nr] || 'Plan' + nr)), (C.recept || {})[nr] || '', (C.lampor || {})[nr] || []); M.rakna(P.ljus.dagsljus(), nr, 0); for (let q = 0; q * 4 < P.lampor.length; q++) M.rakna(P.ljus.lampljus(q), nr, P.lampor.slice(q * 4, q * 4 + 4).some((l) => lage(l.entity).pa) ? 1 : 2); } }
        anslut();
      } catch (e) { if (!avbrutet()) { if (DELAD.agare === K) slangMotor(); visaFel(e); } } finally { if (mitt === omgang) startar = false; }
    };
    const anslut = () => { S = DELAD.S; DELAD.agare = K; if (DELAD.canvas.parentNode !== duk) duk.prepend(DELAD.canvas); S.fore = fore; S.efterBild = efter; S.fart = null; S.storlek(B, H, tathet()); S.rumPlan = null; S.uteMal = [1]; S.rumFMal = [0, 0, 0]; S.natt = skymning(); if (!DELAD.visad) S.nattNu = S.natt; for (const nr of PLANER) if (S.planer[nr]) S.planer[nr].y = nr === 2 && !val.plan ? 4.8 : 0; nyStil(); uppdatera(); visat = false; sattPlan(); rama(true); if (valt) { const id = valt; valt = null; blad = null; valjRum(id); } S.ny(); };
    const fore = (dt) => { if (S.fart) { const f = S.fart, b = Math.exp(-dt * 3.4); S.mal.az += f.az * dt; S.mal.pol += f.pol * dt; f.az *= b; f.pol *= b; hall(); if (Math.hypot(f.az, f.pol) < 0.015) S.fart = null; return true; } if (val.snurr && !foto && !blad && visat && !K.stilla && !pek.size && performance.now() - sist > 6000) { S.mal.az += dt * 0.06; return true; } return false; };
    // Fotot ligger kvar tills det levande ljuset är helt färdigt. 3D-vyn visas så snart solen och himlen är uträknade
    const fardigt = () => behovs().every((nr) => { const P = S.planer[nr]; return P && (foto ? P.ljus.klart && P.till.every((f, i) => !(f[0] > 0) || P.ljus.bakad.has(i)) : P.ljus.andel >= 0.74); });
    const efter = (ror) => { if (!visat) { if (fardigt()) visa(); else sag(foto && bilder ? 'Tänder ljuset …' : 'Räknar ljuset …', 0.24 + 0.76 * Math.min(1, Math.min(...behovs().map((nr) => (S.planer[nr] ? S.planer[nr].ljus.andel : 0))) / (foto ? 1 : 0.74))); } lagg(ror); };
    const visa = () => { visat = true; S.klar = true; duk.classList.add('klar'); ladd.classList.add('klar'); lMark.classList.add('syns'); lEtik.classList.add('syns'); rot.classList.add('igang'); if (!DELAD.visad && !foto && !K.stilla && !rord && !valt) { S.kam = { ...kopia(S.mal), az: S.mal.az - 0.55, pol: S.mal.pol + 0.12, d: S.mal.d * 1.16 }; S.tag = 2.4; } DELAD.visad = true; S.ny(); setTimeout(bilden, foto ? 950 : 0); tipsa(); };
    const omstart = () => { if (S && DELAD.nyckel === nyckeln()) return S.storlek(B, H, tathet()); omgang++; startar = false; slangMotor(); S = null; visat = false; rama(); bilden(); starta(); };
    // Grafikkortet tog tillbaka minnet: bygg upp igen, och välj lätt kvalitet om det händer flera gånger
    K.tappad = () => { const M = DELAD.S; DELAD.S = null; DELAD.agare = null; if (M) M.bort(); if (DELAD.canvas) DELAD.canvas.remove(); K.slappt(); omgang++; startar = false; bilden(); if (++tappar >= 2 && val.kval === 'auto') { val.autoLatt = true; spara(); } if (tappar > 4) return visaFel(new Error('Grafiken stängdes av. Det brukar bero på för lite minne på enheten.')); sag('Startar om bilden …', 0.02); setTimeout(starta, 900); };
    // Första gången: en rad om hur man gör
    const tipsa = () => { if (foto || val.tips) return; const t = skapa('div', 'ak-tips ak-gl', 'Dra för att vrida · nyp för att zooma · tryck på ett rum'); rot.append(t); const bort = () => { val.tips = true; spara(); t.classList.add('bort'); setTimeout(() => t.remove(), 500); scen.removeEventListener('pointerup', bort); }; scen.addEventListener('pointerup', bort); setTimeout(bort, 9000); };

    // ── Stilbilden i Foto-vyn: visas direkt, och ensam om enheten saknar 3D-grafik ──
    const bilden = () => { if (!foto) return; const src = bilder && bilder[val.plan], vill = !visat && !!src; let b = [...duk.querySelectorAll('.ak-bild')].find((x) => !x.classList.contains('dold')); if (b && (!vill || b._nr !== val.plan)) { const g2 = b; g2.classList.add('dold'); setTimeout(() => g2.remove(), 900); b = null; } if (vill && !b) { b = skapa('img', 'ak-bild'); b.alt = ''; b.src = src; b._nr = val.plan; duk.append(b); } if (b) { const q = fotoRuta(); ['left', 'top', 'width', 'height'].forEach((n, i) => (b.style[n] = q[i].toFixed(1) + 'px')); } rot.classList.toggle('platt', vill); if (vill) { lMark.classList.add('syns'); lEtik.classList.add('syns'); } };
    K.bilden = bilden;

    // ── Storlek och liv: kartan vaknar när den syns och vilar när man går därifrån ──
    const matt = () => { const b = rot.isConnected ? rot.offsetWidth : 0, h = b ? rot.offsetHeight : 0, forut = synlig; synlig = b > 0 && h > 0;
      if (!synlig) { if (!slappT) slappT = setTimeout(slappAllt, lattNu() ? 10e3 : 60e3); if (forut) { omgang++; startar = false; setTimeout(kromen, 0); } return; } clearTimeout(slappT); slappT = 0;
      if (b !== B || h !== H) { B = b; H = h; { const ligg = H < 520 && B > H * 1.2, sm = B < 760 && !ligg; Object.entries({ smal: sm, lag: H < 520, ligg: ligg && B < 1000, litet: sm || (ligg && B < 1000), trang: ligg && B < 760 }).forEach(([k, x]) => rot.classList.toggle(k, x)); } for (const x of ETIK) x.b = 0; segPlan.nytt(); segLjus.nytt(); if (S) { S.storlek(B, H, tathet()); if (rord) { const f = synfalt(); if (f !== S.fov) { S.fov = f; S.ny(); } } } if (!rord) rama(true); bilden(); K.etikNy = true; }
      if (!forut) { kromen(); if (S) S.vack(); } starta(); lagg(); };
    const slappAllt = () => { slappT = 0; if (synlig) return; if (DELAD.agare === K) slangMotor(); KARTOR.delete(K); if (ro) ro.disconnect(); clearInterval(klocka); W.removeEventListener('resize', matt); DOK.removeEventListener('visibilitychange', vaken); K.vilar = true; };
    const vaken = () => { if (DOK.hidden) return; if (S) S.vack(); else starta(); };
    K.fast = (f) => { if (rot.parentNode !== f) { f.textContent = ''; f.append(rot); } if (!KARTOR.has(K)) { KARTOR.add(K); K.vilar = false; if (ro) ro.observe(rot); W.addEventListener('resize', matt); DOK.addEventListener('visibilitychange', vaken); klocka = setInterval(() => { if (synlig && !DOK.hidden && S && val.snurr) S.vack(); }, 2500); } matt(); };
    K.bort = () => { synlig = false; clearTimeout(slappT); slappAllt(); dod = true; rot.remove(); };
    K.prov = { get S() { return S; }, val, get visat() { return visat; }, get valt() { return valt; }, get rord() { return rord; }, valjRum, bytPlan, oppna, stang, rama, lagg, fotoRuta, fria };
    return K;
  };

  // button-card anropar detta vid varje ändring i Home Assistant. Svaret är alltid detsamma, så kortet ritas aldrig om
  const render = (kort, hass, v) => {
    if (!kort || !hass) return ''; senHass = hass; lager.koppla(); let K = kort._ak; if (!K) { const alla = rummen(kort, hass, v || {}, () => { if (kort.isConnected) render(kort, senHass, v); }); if (!alla) return '<div class="ak-fast"></div>'; try { K = kort._ak = Karta(kort, alla); } catch (e) { console.error('Aura 3D-Karta', e); return `<div style="padding:28px;font-family:sans-serif">Kartan kunde inte starta: ${esc(e.message)}</div>`; } }
    K.hass = hass; const fast = () => { const f = kort.shadowRoot && kort.shadowRoot.querySelector('.ak-fast'); if (!f) return false; if (f.firstChild !== K.rot || K.vilar !== false) { K.uppdatera(); K.fast(f); } return true; };
    queueMicrotask(() => { if (fast()) K.uppdatera(); else setTimeout(() => { if (fast()) K.uppdatera(); }, 60); }); return '<div class="ak-fast"></div>';
  };

  return { VERSION: VER, render, Scen, lasGlb, packaUpp, delaUpp, byggPlan, KLASS, MATR, STAMNING, kartor: KARTOR, delad: DELAD };
})();
window.AuraKarta = AURA_KARTA;
return true;
