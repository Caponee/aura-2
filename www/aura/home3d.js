/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · 3D-Karta (generisk arkitekturmotor)
   Mount: custom:button-card → window.Aura3D.render(el, hass, vars)
   All geometry from variables._hus3d (generic demo if omitted).
   ═══════════════════════════════════════════════════════════════════════════ */
const VER = '1.0.1';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
const ORBIT_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js/+esm';

if (!document.getElementById('h3-font')) {
  const l = document.createElement('link');
  l.id = 'h3-font';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&display=swap';
  document.head.appendChild(l);
}

if (!window.Aura3D || window.Aura3D.v !== VER) {
  if (window.Aura3D && window.Aura3D._cleanup) window.Aura3D._cleanup();
  const H3 = (window.Aura3D = {
    v: VER,
    kort: new Set(),
    hass: null,
    vars: {},
    _three: null,
    _threeT: null,
  });

  const minne = (n, v) => {
    try {
      if (v === undefined) return localStorage.getItem('h3.' + n);
      localStorage.setItem('h3.' + n, v);
    } catch (e) {}
    return null;
  };
  const SHARED_THEME_KEY = 'aura_shared_theme_v1';
  H3.sharedThemeRead = () => {
    try {
      const x = JSON.parse(localStorage.getItem(SHARED_THEME_KEY) || 'null');
      return x && typeof x === 'object' ? x : null;
    } catch (e) {
      return null;
    }
  };
  H3.sharedThemeWrite = (mode, accent) => {
    try {
      const cur = H3.sharedThemeRead() || {};
      localStorage.setItem(
        SHARED_THEME_KEY,
        JSON.stringify({ mode: mode != null ? mode : cur.mode, accent: accent != null ? accent : cur.accent, t: Date.now() }),
      );
    } catch (e) {}
  };

  const sh = H3.sharedThemeRead();
  H3.tema = minne('tema') || (sh?.mode === 'mork' || /mork|noir|glas|aurora/.test(sh?.mode || '') ? 'mork' : 'ljus');
  H3.accent = minne('accent') || sh?.accent || 'salvia';
  H3.plan = minne('plan') || 'plan1';
  H3.ljusLage = minne('ljus') || 'auto';
  H3.etiketter = minne('etik') !== '0';

  const ACCENTS = {
    salvia: { acc: '#6B9E78' },
    guld: { acc: '#D4A03C' },
    skiffer: { acc: '#5A7DA8' },
    lavendel: { acc: '#9B86C9' },
  };

  const esc = (t) =>
    String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  H3.demoConfig = () => ({
    titel: '3D-Karta',
    våningar: [
      {
        id: 'plan1',
        namn: 'Plan 1',
        elevation: 0,
        wallHeight: 2.5,
        rum: [
          {
            id: 'demo_vardagsrum',
            namn: 'Vardagsrum',
            x: 0,
            z: 0,
            w: 4.2,
            d: 5.2,
            golv: 'ek',
            lampor: [{ e: 'light.demo_vardagsrum', x: 2.1, z: 2.6, typ: 'tak' }],
            mobler: [
              { typ: 'soffa', x: 1.2, z: 3.8, w: 2.2, d: 0.9, rot: 0 },
              { typ: 'bord', x: 2.5, z: 2, w: 1.2, d: 0.8 },
            ],
          },
          {
            id: 'demo_kok',
            namn: 'Kök',
            x: 4.4,
            z: 0,
            w: 3.4,
            d: 4,
            golv: 'klinker',
            lampor: [{ e: 'light.demo_kok', x: 1.7, z: 2, typ: 'tak' }],
            mobler: [{ typ: 'kok', x: 0.3, z: 0.5, w: 2.8, d: 0.65 }],
          },
        ],
        vaggar: [
          { x1: 4.2, z1: 0, x2: 4.2, z2: 5.2, typ: 'inner' },
          { x1: 0, z1: 0, x2: 4.2, z2: 0, typ: 'ytter' },
          { x1: 0, z1: 5.2, x2: 4.2, z2: 5.2, typ: 'ytter' },
          { x1: 0, z1: 0, x2: 0, z2: 5.2, typ: 'ytter' },
          { x1: 4.2, z1: 0, x2: 7.8, z2: 0, typ: 'ytter' },
          { x1: 7.8, z1: 0, x2: 7.8, z2: 4, typ: 'fonster' },
          { x1: 4.2, z1: 4, x2: 7.8, z2: 4, typ: 'ytter' },
        ],
      },
      {
        id: 'plan2',
        namn: 'Plan 2',
        elevation: 3,
        wallHeight: 2.4,
        rum: [
          {
            id: 'demo_sov',
            namn: 'Sovrum',
            x: 0,
            z: 0,
            w: 4,
            d: 4.2,
            golv: 'matt',
            lampor: [{ e: 'light.demo_sovrum', x: 2, z: 2, typ: 'tak' }],
            mobler: [{ typ: 'sang', x: 1.2, z: 2.5, w: 2, d: 1.6 }],
          },
        ],
        vaggar: [
          { x1: 0, z1: 0, x2: 4, z2: 0, typ: 'ytter' },
          { x1: 4, z1: 0, x2: 4, z2: 4.2, typ: 'fonster' },
          { x1: 0, z1: 4.2, x2: 4, z2: 4.2, typ: 'ytter' },
          { x1: 0, z1: 0, x2: 0, z2: 4.2, typ: 'ytter' },
        ],
      },
    ],
  });

  H3.normConfig = (raw) => {
    const o = raw && typeof raw === 'object' ? raw : H3.demoConfig();
    const van = o.våningar || o.vaningar || o.floors;
    if (!Array.isArray(van) || !van.length) return H3.demoConfig();
    return {
      titel: o.titel || o.title || '3D-Karta',
      våningar: van.map((v, i) => ({
        id: v.id || `plan${i + 1}`,
        namn: v.namn || v.name || `Plan ${i + 1}`,
        elevation: v.elevation != null ? +v.elevation : i * 3,
        wallHeight: v.wallHeight != null ? +v.wallHeight : 2.5,
        rum: (v.rum || v.rooms || []).map((r) => ({
          id: r.id || r.namn,
          namn: r.namn || r.name || 'Rum',
          x: +r.x || 0,
          z: +r.z || 0,
          w: +r.w || 3,
          d: +r.d || 3,
          golv: r.golv || r.floor || 'matt',
          temp: r.temp || r.climate || '',
          lampor: (r.lampor || r.lights || []).map((l) => ({
            e: l.e || l.entity || l.entity_id,
            x: +l.x || 0,
            z: +l.z || 0,
            typ: l.typ || l.type || 'tak',
          })),
          sensorer: (r.sensorer || r.sensors || []).map((s) => ({
            e: s.e || s.entity,
            typ: s.typ || s.type || 'sensor',
            x: +s.x || 0,
            z: +s.z || 0,
            namn: s.namn || s.name || '',
          })),
          mobler: (r.mobler || r.furniture || []).map((m) => ({
            typ: m.typ || m.type || 'bord',
            x: +m.x || 0,
            z: +m.z || 0,
            w: m.w != null ? +m.w : 1,
            d: m.d != null ? +m.d : 1,
            rot: m.rot != null ? +m.rot : 0,
          })),
        })),
        vaggar: (v.vaggar || v.walls || []).map((w) => ({
          x1: +w.x1,
          z1: +w.z1,
          x2: +w.x2,
          z2: +w.z2,
          typ: w.typ || w.type || 'inner',
        })),
      })),
    };
  };

  H3.configKey = (cfg) => JSON.stringify(cfg);

  H3.rot = (el) => el && el.shadowRoot && el.shadowRoot.querySelector('.h3-app');

  H3.css = () => {
    const acc = (ACCENTS[H3.accent] || ACCENTS.salvia).acc;
    const mork = H3.tema === 'mork';
    return `
:root {
  --acc: ${acc};
  --tx: ${mork ? '#EEF0F5' : '#1E1A15'};
  --dim: ${mork ? 'rgba(238,240,245,.62)' : 'rgba(30,26,21,.58)'};
  --bg: ${mork ? '#0E1118' : '#F7F4EF'};
  --card: ${mork ? '#171B24' : '#FFFDF9'};
  --yta2: ${mork ? '#1F2430' : '#F0EBE3'};
  --kant: ${mork ? 'rgba(238,240,245,.1)' : 'rgba(30,26,21,.08)'};
  --glass: ${mork ? 'rgba(23,27,36,.82)' : 'rgba(255,253,249,.78)'};
  --kort: ${mork ? 'rgba(28,31,36,0.96)' : 'rgba(255,255,255,0.96)'};
}
* { box-sizing: border-box; }
.h3-app { font-family: Manrope, system-ui, sans-serif; color: var(--tx); background: var(--bg); min-height: 100dvh; }
.h3-app.ha-chrome-off { padding-top: 0; }
.h3-main { padding-top: calc(env(safe-area-inset-top, 0px) + 2px); display: flex; flex-direction: column; min-height: 100dvh; }
.h3-hdr { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 10px 14px 8px; border-bottom: 1px solid var(--kant); backdrop-filter: blur(12px); background: color-mix(in srgb, var(--bg) 88%, transparent); position: relative; z-index: 20; }
.h3-meny { width: 42px; height: 42px; border-radius: 14px; border: 1px solid var(--kant); background: var(--card); font-size: 20px; cursor: pointer; color: inherit; }
.h3-tit { flex: 1; font-weight: 800; font-size: 17px; letter-spacing: -.02em; min-width: 120px; }
.h3-pills { display: flex; flex-wrap: wrap; gap: 6px; width: 100%; }
.h3-pills button, .h3-toolbar button { padding: 7px 12px; border-radius: 999px; border: 1px solid var(--kant); background: var(--yta2); font-size: 12px; font-weight: 800; color: var(--dim); cursor: pointer; font-family: inherit; }
.h3-pills button.på, .h3-toolbar button.på { background: color-mix(in srgb, var(--acc) 18%, var(--yta2)); color: var(--acc); border-color: color-mix(in srgb, var(--acc) 35%, transparent); }
.h3-toolbar { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 14px 10px; }
.h3-stage { position: relative; flex: 1; min-height: max(480px, calc(100dvh - 120px)); margin: 0 10px 10px; border-radius: 22px; overflow: hidden; border: 1px solid var(--kant); background: linear-gradient(165deg, color-mix(in srgb, var(--acc) 6%, var(--yta2)), var(--bg)); }
.h3-canvas { display: block; width: 100%; height: 100%; touch-action: none; }
.h3-load, .h3-fel { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; text-align: center; background: color-mix(in srgb, var(--bg) 90%, transparent); z-index: 5; }
.h3-load.spinner::after { content: ''; width: 36px; height: 36px; border-radius: 50%; border: 3px solid var(--kant); border-top-color: var(--acc); animation: h3s .8s linear infinite; }
@keyframes h3s { to { transform: rotate(360deg); } }
.h3-fel { color: #E5484D; font-weight: 700; }
.h3-labels { position: absolute; inset: 0; pointer-events: none; z-index: 12; }
.h3-pill { position: absolute; transform: translate(-50%, -100%); pointer-events: auto; padding: 6px 10px; border-radius: 12px; background: var(--glass); backdrop-filter: blur(10px); border: 1px solid var(--kant); font-size: 11px; font-weight: 800; white-space: nowrap; cursor: pointer; box-shadow: 0 8px 24px rgba(0,0,0,.12); }
.h3-pill .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #C8C2B8; margin-left: 6px; vertical-align: middle; }
.h3-pill .dot.on { background: #FFB86C; box-shadow: 0 0 8px #FFB86C; }
.h3-drawer { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; max-height: min(70dvh, 520px); background: var(--kort, rgba(255,255,255,0.96)); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border-radius: 24px 24px 0 0; box-shadow: 0 -20px 60px rgba(0,0,0,.22); transform: translateY(110%); transition: transform .35s cubic-bezier(.2,.8,.2,1); padding: 16px 18px calc(18px + env(safe-area-inset-bottom)); overflow: auto; }
.h3-drawer.syns { transform: translateY(0); }
.h3-drawer h2 { margin: 0 0 12px; font-size: 20px; }
.h3-drawer .rad { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--kant); }
.h3-drawer input[type=range] { flex: 1; accent-color: var(--acc); }
.h3-drawer .btn { padding: 10px 14px; border-radius: 12px; border: 0; background: var(--acc); color: #fff; font-weight: 800; cursor: pointer; font-family: inherit; }
.h3-drawer .btn-sec { background: var(--yta2); color: var(--tx); }
.h3-back { position: fixed; inset: 0; background: rgba(0,0,0,.38); z-index: 70; opacity: 0; pointer-events: none; transition: opacity .3s; }
.h3-back.syns { opacity: 1; pointer-events: auto; }
.h3-tpop { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,.35); display: none; }
.h3-tpop.syns { display: block; }
.h3-tpanel { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); background: var(--card); border-radius: 20px; padding: 18px; width: min(360px, 92vw); z-index: 51; display: none; }
.h3-tpanel.syns { display: block; }
`;
  };

  H3.skal = (cfg) => {
    const plans = cfg.våningar.map((p) => `<button type="button" data-a="plan" data-v="${esc(p.id)}">${esc(p.namn)}</button>`).join('');
    return `<div class="h3-app ${H3.tema === 'mork' ? 'mork' : 'ljus'} ha-chrome-off">
      <main class="h3-main">
        <header class="h3-hdr">
          <button type="button" class="h3-meny" data-a="meny" aria-label="Meny">≡</button>
          <span class="h3-tit">${esc(cfg.titel)} <small style="opacity:.5;font-weight:700">v${VER}</small></span>
          <button type="button" data-a="tema-pop" aria-label="Inställningar" style="width:42px;height:42px;border-radius:14px;border:1px solid var(--kant);background:var(--card);cursor:pointer">⚙</button>
          <div class="h3-pills">${plans}<button type="button" data-a="plan" data-v="bada">Båda</button></div>
        </header>
        <div class="h3-toolbar">
          <button type="button" data-a="ljus" data-v="dag" class="${H3.ljusLage === 'dag' ? 'på' : ''}">Dag</button>
          <button type="button" data-a="ljus" data-v="kvall" class="${H3.ljusLage === 'kvall' ? 'på' : ''}">Kväll</button>
          <button type="button" data-a="ljus" data-v="auto" class="${H3.ljusLage === 'auto' ? 'på' : ''}">Auto</button>
          <button type="button" data-a="etik" class="${H3.etiketter ? 'på' : ''}">Etiketter</button>
        </div>
        <div class="h3-stage" data-h3="stage">
          <div class="h3-load spinner" data-h3="load">Laddar 3D …</div>
          <canvas class="h3-canvas" data-h3="canvas"></canvas>
          <div class="h3-labels" data-h3="labels"></div>
        </div>
      </main>
      <div class="h3-back" data-h3="back"></div>
      <div class="h3-drawer" data-h3="drawer"></div>
      <div class="h3-tpop" id="h3-tpop"></div>
      <div class="h3-tpanel" id="h3-tpanel"></div>
    </div>`;
  };

  H3.loadThree = () => {
    if (H3._three) return Promise.resolve(H3._three);
    if (H3._threeT) return H3._threeT;
    H3._threeT = Promise.all([import(THREE_URL), import(ORBIT_URL)])
      .then(([threeMod, ocMod]) => {
        const THREE = threeMod.Scene ? threeMod : threeMod.default;
        const OrbitControls = ocMod.OrbitControls;
        if (!THREE?.Scene || !OrbitControls) throw new Error('Three.js laddning misslyckades');
        H3._three = { THREE, OrbitControls };
        return H3._three;
      })
      .catch((e) => {
        H3._threeT = null;
        throw e;
      });
    return H3._threeT;
  };

  H3.vibb = (ms = 8) => {
    try {
      navigator.vibrate && navigator.vibrate(ms);
    } catch (e) {}
  };

  H3.hameny = (el) => {
    const host = el && el.host ? el.host : el;
    [host, host && host.closest && host.closest('hui-root'), document.querySelector('home-assistant-main'), document.querySelector('home-assistant')].filter(Boolean).forEach((t) => {
      try {
        t.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
      } catch (e) {}
    });
  };

  H3.haChrome = {
    header: null,
    _host: null,
    _view: null,
    _klar: false,
    init() {
      if (H3.haChrome._klar) return;
      H3.haChrome._klar = true;
      const synk = () => H3.haChrome.sync();
      window.addEventListener('location-changed', synk);
      window.addEventListener('popstate', synk);
    },
    llRoot() {
      const ha = document.querySelector('home-assistant');
      const stega = (root, d) => {
        if (!root || d > 14) return null;
        const hr = root.querySelector && root.querySelector('hui-root');
        if (hr && hr.shadowRoot) return hr.shadowRoot;
        const barn = root.querySelectorAll ? root.querySelectorAll('*') : [];
        for (let i = 0; i < barn.length; i++) {
          if (barn[i].shadowRoot) {
            const r = stega(barn[i].shadowRoot, d + 1);
            if (r) return r;
          }
        }
        return null;
      };
      return ha && ha.shadowRoot ? stega(ha.shadowRoot, 0) : null;
    },
    redigera() {
      return /[?&]edit(?:=1|=true)?(?:&|$)/i.test(location.search);
    },
    auraSynlig(ll) {
      if (!ll || !ll.host) return false;
      const hr = ll.host;
      for (const el of H3.kort) {
        if (!el.isConnected) continue;
        const r = el.getBoundingClientRect();
        if (r.height <= 0 || r.width <= 0) continue;
        let n = el;
        for (let d = 0; d < 48 && n; d++) {
          if (n === hr) return true;
          const root = n.getRootNode && n.getRootNode();
          n = root && root.host ? root.host : n.parentElement || n.parentNode;
        }
      }
      return false;
    },
    dolj(ll) {
      if (!ll || !ll.host) return;
      const h = ll.querySelector('.header') || ll.querySelector('app-header');
      if (h) {
        h.dataset.auraHdrGomd = '1';
        h.style.setProperty('display', 'none', 'important');
        H3.haChrome.header = h;
      }
      const host = ll.host;
      H3.haChrome._host = host;
      host.dataset.auraLlGap = '1';
      host.style.setProperty('--header-height', '0px');
      const view = ll.querySelector('#view');
      H3.haChrome._view = view;
      if (view) {
        view.style.setProperty('padding-top', '0px', 'important');
        view.style.setProperty('min-height', '100vh');
      }
    },
    aterstall() {
      const h = H3.haChrome.header;
      if (h && h.isConnected) {
        h.style.removeProperty('display');
        delete h.dataset.auraHdrGomd;
      }
      H3.haChrome.header = null;
    },
    sync() {
      const ll = H3.haChrome.llRoot();
      const synlig = H3.haChrome.auraSynlig(ll);
      const edit = H3.haChrome.redigera();
      if (synlig && ll && !edit) H3.haChrome.dolj(ll);
      else H3.haChrome.aterstall();
      H3.kort.forEach((el) => {
        const r = H3.rot(el);
        if (r) r.classList.toggle('ha-chrome-off', synlig && !edit);
      });
    },
  };

  H3.makeFloorTex = (THREE, typ, mork) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const base = { ek: '#C4A574', klinker: '#D8D4CC', glas: '#B8C4CE', matt: '#E0DDD6' }[typ] || '#DDD8D0';
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    if (typ === 'ek') {
      for (let i = 0; i < 12; i++) {
        g.strokeStyle = `rgba(80,55,30,${0.08 + (i % 3) * 0.03})`;
        g.beginPath();
        g.moveTo(0, i * 22 + 4);
        g.lineTo(256, i * 22 + 10);
        g.stroke();
      }
    } else if (typ === 'klinker') {
      g.strokeStyle = 'rgba(0,0,0,.06)';
      for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) g.strokeRect(x + 1, y + 1, 30, 30);
    }
    if (mork) {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  };

  H3.ljusMode = (hass) => {
    if (H3.ljusLage === 'dag') return 'dag';
    if (H3.ljusLage === 'kvall') return 'kvall';
    const sun = hass && hass.states && hass.states['sun.sun'];
    return sun && sun.state === 'below_horizon' ? 'kvall' : 'dag';
  };

  H3.applySceneLight = (scene, mode, THREE) => {
    if (!scene.userData.lights) return;
    const { amb, sun, hemi } = scene.userData.lights;
    if (mode === 'kvall') {
      amb.intensity = 0.35;
      amb.color.setHex(0x4a5568);
      sun.intensity = 0.15;
      sun.color.setHex(0xffb86c);
      hemi.intensity = 0.25;
    } else {
      amb.intensity = 0.55;
      amb.color.setHex(0xf5f0e8);
      sun.intensity = 0.85;
      sun.color.setHex(0xfff5e6);
      hemi.intensity = 0.4;
    }
  };

  H3.addWall = (group, THREE, mats, w, h) => {
    const dx = w.x2 - w.x1;
    const dz = w.z2 - w.z1;
    const len = Math.hypot(dx, dz) || 0.01;
    const thick = w.typ === 'ytter' ? 0.18 : 0.1;
    const geo = new THREE.BoxGeometry(len, h, thick);
    const mat =
      w.typ === 'glas' || w.typ === 'fonster'
        ? mats.glass
        : w.typ === 'dorr'
          ? mats.door
          : w.typ === 'ytter'
            ? mats.wallOuter
            : mats.wallInner;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((w.x1 + w.x2) / 2, h / 2, (w.z1 + w.z2) / 2);
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  H3.addMobel = (group, THREE, mats, m, y) => {
    const g = new THREE.Group();
    g.position.set(m.x, y, m.z);
    if (m.rot) g.rotation.y = (m.rot * Math.PI) / 180;
    const add = (geo, mat, px, py, pz, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(px, py, pz);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    };
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const typ = m.typ;
    if (typ === 'soffa') {
      add(box(1, 1, 1), mats.fabric, 0, 0.35, 0, m.w || 2, 0.35, m.d || 0.85);
      add(box(1, 1, 1), mats.fabric, -(m.w || 2) * 0.35, 0.35, 0, (m.w || 2) * 0.35, 0.35, m.d || 0.85);
    } else if (typ === 'bord') {
      add(box(1, 1, 1), mats.wood, 0, 0.4, 0, m.w || 1.2, 0.06, m.d || 0.8);
      [[-0.4, -0.35], [0.4, -0.35], [-0.4, 0.35], [0.4, 0.35]].forEach(([x, z]) => add(box(1, 1, 1), mats.wood, x * (m.w || 1), 0.2, z * (m.d || 0.8), 0.06, 0.4, 0.06));
    } else if (typ === 'kok') {
      add(box(1, 1, 1), mats.cabinet, 0, 0.45, 0, m.w || 2.5, 0.9, m.d || 0.65);
      add(box(1, 1, 1), mats.metal, 0.3, 0.92, 0, 0.5, 0.04, 0.4);
    } else if (typ === 'sang') {
      add(box(1, 1, 1), mats.fabric, 0, 0.25, 0, m.w || 2, 0.2, m.d || 1.6);
      add(box(1, 1, 1), mats.fabric, 0, 0.45, -(m.d || 1.6) * 0.35, m.w || 2, 0.35, (m.d || 1.6) * 0.25);
    } else if (typ === 'nibe') {
      add(box(1, 1, 1), mats.appliance, 0, 0.55, 0, m.w || 0.6, 1.1, m.d || 0.5);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), mats.led);
      led.position.set(0.2, 0.85, 0.26);
      g.add(led);
      g.userData.nibeLed = led;
    } else if (typ === 'trappa') {
      for (let i = 0; i < 5; i++) add(box(1, 1, 1), mats.wood, 0, i * 0.22 + 0.11, i * 0.28, m.w || 1, 0.22, 0.28);
    } else {
      add(box(1, 1, 1), mats.wood, 0, 0.3, 0, m.w || 1, 0.3, m.d || 1);
    }
    group.add(g);
    return g;
  };

  H3.buildWorld = (THREE, cfg, mork) => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(mork ? 0x0e1118 : 0xe8e4dc);
    scene.fog = new THREE.Fog(scene.background, 18, 42);

    const amb = new THREE.AmbientLight(0xf5f0e8, 0.55);
    const sun = new THREE.DirectionalLight(0xfff5e6, 0.85);
    sun.position.set(6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.camera.left = sun.shadow.camera.bottom = -15;
    sun.shadow.camera.right = sun.shadow.camera.top = 15;
    const hemi = new THREE.HemisphereLight(0xdde8ff, 0x3d352c, 0.4);
    scene.add(amb, sun, hemi);
    scene.userData.lights = { amb, sun, hemi };

    const mats = {
      wallInner: new THREE.MeshStandardMaterial({ color: mork ? 0x2a2f36 : 0xf2efe9, roughness: 0.92, metalness: 0 }),
      wallOuter: new THREE.MeshStandardMaterial({ color: mork ? 0x232830 : 0xeae6df, roughness: 0.88 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0xa8c4e0,
        transparent: true,
        opacity: 0.28,
        roughness: 0.05,
        metalness: 0.1,
        transmission: 0.35,
      }),
      door: new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.7 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8b6f4e, roughness: 0.75 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.95 }),
      cabinet: new THREE.MeshStandardMaterial({ color: 0xf0eeea, roughness: 0.6 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.6, roughness: 0.35 }),
      appliance: new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 }),
      led: new THREE.MeshBasicMaterial({ color: 0x2fa36b }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xfff8f0, emissive: 0xffb86c, emissiveIntensity: 0 }),
      pool: new THREE.MeshBasicMaterial({ color: 0xffb86c, transparent: true, opacity: 0.35 }),
    };

    scene.userData.mats = mats;
    scene.userData.rooms = [];
    scene.userData.lamps = [];
    scene.userData.floors = [];

    cfg.våningar.forEach((plan) => {
      const fg = new THREE.Group();
      fg.name = plan.id;
      fg.userData.plan = plan;
      const elev = plan.elevation || 0;
      const wh = plan.wallHeight || 2.5;

      (plan.rum || []).forEach((rum) => {
        const tex = H3.makeFloorTex(THREE, rum.golv, mork);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(rum.w, rum.d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(rum.x + rum.w / 2, elev + 0.01, rum.z + rum.d / 2);
        floor.receiveShadow = true;
        floor.userData = { type: 'room', room: rum, planId: plan.id };
        fg.add(floor);

        const rim = new THREE.Mesh(
          new THREE.BoxGeometry(rum.w, 0.06, rum.d),
          new THREE.MeshStandardMaterial({ color: mork ? 0x1a1e26 : 0xffffff, transparent: true, opacity: 0.03 }),
        );
        rim.position.set(rum.x + rum.w / 2, elev + 0.03, rum.z + rum.d / 2);
        fg.add(rim);

        scene.userData.rooms.push({ rum, plan, floor, cx: rum.x + rum.w / 2, cy: elev + wh * 0.6, cz: rum.z + rum.d / 2 });

        (rum.mobler || []).forEach((m) => H3.addMobel(fg, THREE, mats, m, elev));

        (rum.lampor || []).forEach((l) => {
          const ly = elev + (l.typ === 'golv' ? 0.35 : l.typ === 'fonster' ? 1.2 : 2.35);
          const lampG = new THREE.Group();
          lampG.position.set(rum.x + l.x, ly, rum.z + l.z);
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), mats.lamp.clone());
          const pool = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), mats.pool);
          pool.rotation.x = -Math.PI / 2;
          pool.position.y = -(ly - elev) + 0.02;
          const pl = new THREE.PointLight(0xffb86c, 0, 4, 2);
          lampG.add(orb, pool, pl);
          lampG.userData = { type: 'lamp', entity: l.e, orb, pool, pl, mat: orb.material };
          fg.add(lampG);
          scene.userData.lamps.push(lampG);
        });

        (rum.sensorer || []).forEach((s) => {
          const sm = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16),
            new THREE.MeshStandardMaterial({ color: 0x6b9e78 }),
          );
          sm.position.set(rum.x + s.x, elev + 0.1, rum.z + s.z);
          sm.userData = { type: 'sensor', entity: s.e, sensorTyp: s.typ, namn: s.namn };
          fg.add(sm);
        });
      });

      (plan.vaggar || []).forEach((w) => H3.addWall(fg, THREE, mats, w, wh));

      fg.position.y = 0;
      scene.add(fg);
      scene.userData.floors.push(fg);
    });

    return scene;
  };

  H3.updateLamps = (scene, hass) => {
    scene.userData.lamps.forEach((g) => {
      const id = g.userData.entity;
      const st = hass && hass.states && hass.states[id];
      const on = st && (st.state === 'on' || st.state === 'playing');
      let bri = on ? 1 : 0;
      if (st && st.attributes && st.attributes.brightness != null) bri = Math.max(0, Math.min(1, st.attributes.brightness / 255));
      const i = on ? 0.3 + bri * 1.4 : 0;
      g.userData.pl.intensity = i;
      g.userData.pl.distance = 3 + bri * 4;
      g.userData.mat.emissiveIntensity = on ? 0.4 + bri * 1.2 : 0;
      g.userData.pool.visible = on;
      g.userData.pool.material.opacity = on ? 0.15 + bri * 0.35 : 0;
      const sc = 0.85 + bri * 0.35;
      g.userData.orb.scale.setScalar(on ? sc : 0.85);
    });
  };

  H3.roomTemp = (hass, rum) => {
    if (!rum.temp || !hass || !hass.states[rum.temp]) return null;
    const t = parseFloat(hass.states[rum.temp].attributes.current_temperature || hass.states[rum.temp].state);
    return isNaN(t) ? null : t;
  };

  H3.roomLightsOn = (hass, rum) => (rum.lampor || []).some((l) => hass.states[l.e] && hass.states[l.e].state === 'on');

  H3.houseBounds = (cfg) => {
    let maxX = 0;
    let maxZ = 0;
    (cfg.våningar || []).forEach((p) => {
      (p.rum || []).forEach((r) => {
        maxX = Math.max(maxX, r.x + r.w);
        maxZ = Math.max(maxZ, r.z + r.d);
      });
    });
    const span = Math.max(maxX, maxZ, 6);
    return { cx: maxX / 2, cz: maxZ / 2, span };
  };

  H3.portraitFraming = (aspect) => {
    if (aspect >= 0.85) return 1;
    return 1 / Math.min(1, aspect * 1.15);
  };

  H3.applyCameraFraming = (camera, controls, cfg, vw, vh) => {
    const { cx, cz, span } = H3.houseBounds(cfg);
    const aspect = vw / Math.max(vh, 1);
    const scale = H3.portraitFraming(aspect) * (1 + span / 22);
    controls.target.set(cx, 1.2, cz);
    const base = Math.max(span * 1.35, 9);
    camera.position.set(cx + base * 0.75 * scale, base * 0.58 * scale, cz + base * 0.95 * scale);
    controls.minDistance = 3.5 * scale;
    controls.maxDistance = 32 * scale;
    controls.update();
  };

  H3.meshVisible = (obj) => {
    let o = obj;
    while (o) {
      if (o.visible === false) return false;
      o = o.parent;
    }
    return true;
  };

  H3.raycastRoots = (scene) => scene.children.filter((c) => c.visible);

  H3.setPlanVisibility = (scene, mode, THREE) => {
    const floors = scene.userData.floors || [];
    floors.forEach((fg, i) => {
      const id = fg.userData.plan.id;
      if (mode === 'bada') {
        fg.visible = true;
        fg.position.y = i * 0.15;
        fg.traverse((o) => {
          if (o.material && o.material.opacity != null && o.userData?.type !== 'lamp') o.material.transparent = true;
        });
        if (fg.children[0] && fg.children[0].material) fg.children[0].material.opacity = i === 0 ? 0.92 : 0.78;
      } else {
        fg.position.y = 0;
        fg.visible = mode === id;
        fg.traverse((o) => {
          if (o.isMesh && o.material && 'opacity' in o.material && o.material.userData?.glass) return;
        });
      }
    });
  };

  H3.initEngine = (el, cfg) => {
    const rot = H3.rot(el);
    const canvas = rot.querySelector('[data-h3="canvas"]');
    const loadEl = rot.querySelector('[data-h3="load"]');
    const stage = rot.querySelector('[data-h3="stage"]');

    return H3.loadThree()
      .then(({ THREE, OrbitControls }) => {
        if (loadEl) loadEl.style.display = 'none';
        const mork = H3.tema === 'mork';
        const w = stage.clientWidth || 800;
        const h = stage.clientHeight || 600;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = H3.buildWorld(THREE, cfg, mork);
        const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 80);

        const controls = new OrbitControls(camera, canvas);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.maxPolarAngle = Math.PI / 2 - 0.08;
        H3.applyCameraFraming(camera, controls, cfg, w, h);

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        let needsRender = true;
        let raf = 0;
        let idleTimer = 0;

        const mark = () => {
          needsRender = true;
          schedule();
        };
        controls.addEventListener('change', mark);

        H3.applySceneLight(scene, H3.ljusMode(H3.hass), THREE);
        H3.setPlanVisibility(scene, H3.plan, THREE);
        H3.updateLamps(scene, H3.hass);

        const resize = () => {
          const nw = stage.clientWidth;
          const nh = stage.clientHeight;
          if (!nw || !nh) return;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh, false);
          mark();
        };
        const ro = new ResizeObserver(resize);
        ro.observe(stage);

        const frame = () => {
          controls.update();
          renderer.render(scene, camera);
          H3.positionLabels(el, camera, canvas, scene);
          needsRender = false;
          schedule();
        };
        const schedule = () => {
          cancelAnimationFrame(raf);
          clearTimeout(idleTimer);
          if (needsRender) raf = requestAnimationFrame(frame);
          else idleTimer = setTimeout(() => { needsRender = true; schedule(); }, 400);
        };
        schedule();

        const pick = (ev) => {
          const rect = canvas.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(H3.raycastRoots(scene), true);
          for (const hit of hits) {
            if (!H3.meshVisible(hit.object)) continue;
            let o = hit.object;
            while (o) {
              if (o.userData?.type === 'lamp') {
                H3.toggleEntity(o.userData.entity);
                H3.vibb(10);
                mark();
                return;
              }
              if (o.userData?.type === 'room') {
                H3.openDrawer(el, o.userData.room);
                mark();
                return;
              }
              o = o.parent;
            }
          }
        };
        canvas.addEventListener('pointerdown', pick);

        el._h3 = {
          THREE,
          renderer,
          scene,
          camera,
          controls,
          cfgKey: H3.configKey(cfg),
          ro,
          mark,
          stop: () => {
            cancelAnimationFrame(raf);
            clearTimeout(idleTimer);
            ro.disconnect();
            renderer.dispose();
          },
        };
        mark();
      })
      .catch((e) => {
        if (loadEl) {
          loadEl.classList.remove('spinner');
          loadEl.classList.add('h3-fel');
          loadEl.textContent = 'Kunde inte ladda 3D: ' + (e.message || 'nätverk');
        }
      });
  };

  H3.positionLabels = (el, camera, canvas, scene) => {
    const rot = H3.rot(el);
    const box = rot && rot.querySelector('[data-h3="labels"]');
    const THREE = el._h3 && el._h3.THREE;
    if (!box || !H3.etiketter || !THREE) {
      if (box) box.innerHTML = '';
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const stageRect = rot.querySelector('[data-h3="stage"]').getBoundingClientRect();
    let html = '';
    (scene.userData.rooms || []).forEach((r) => {
      const vis = H3.plan === 'bada' || H3.plan === r.plan.id;
      if (!vis) return;
      const v = new THREE.Vector3(r.cx, r.cy, r.cz);
      v.project(camera);
      if (v.z > 1) return;
      const x = ((v.x + 1) / 2) * rect.width + (rect.left - stageRect.left);
      const y = ((-v.y + 1) / 2) * rect.height + (rect.top - stageRect.top);
      const temp = H3.roomTemp(H3.hass, r.rum);
      const on = H3.roomLightsOn(H3.hass, r.rum);
      html += `<button type="button" class="h3-pill" data-a="rum" data-id="${esc(r.rum.id)}" style="left:${x}px;top:${y}px">${esc(r.rum.namn)}${temp != null ? ` ${temp.toFixed(1).replace('.', ',')}°` : ''}<span class="dot ${on ? 'on' : ''}"></span></button>`;
    });
    if (box.innerHTML !== html) box.innerHTML = html;
  };

  H3.toggleEntity = (entity_id) => {
    if (!H3.hass || !entity_id) return;
    H3.hass.callService('homeassistant', 'toggle', { entity_id });
    H3.kort.forEach((el) => {
      if (el._h3) el._h3.mark();
    });
  };

  H3.openDrawer = (el, rum) => {
    const rot = H3.rot(el);
    const dr = rot.querySelector('[data-h3="drawer"]');
    const back = rot.querySelector('[data-h3="back"]');
    if (!dr) return;
    const hass = H3.hass;
    let body = '';
    (rum.lampor || []).forEach((l) => {
      const st = hass.states[l.e];
      const bri = st && st.attributes.brightness != null ? st.attributes.brightness : 255;
      const on = st && st.state === 'on';
      body += `<div class="rad"><span>${esc(st ? st.attributes.friendly_name || l.e : l.e)}</span>
        <input type="range" min="0" max="255" step="5" value="${on ? bri : 0}" data-a="dim" data-e="${esc(l.e)}"></div>`;
    });
    if (rum.temp && hass.states[rum.temp]) {
      const c = hass.states[rum.temp];
      const t = c.attributes.temperature || c.attributes.target_temp_high || 21;
      body += `<div class="rad"><span>Temperatur</span>
        <button type="button" data-a="temp" data-e="${esc(rum.temp)}" data-d="-0.5">−</button>
        <b>${esc(String(t))}°</b>
        <button type="button" data-a="temp" data-e="${esc(rum.temp)}" data-d="0.5">+</button></div>`;
    }
    (rum.sensorer || []).forEach((s) => {
      const st = hass.states[s.e];
      if (!st) return;
      body += `<div class="rad"><span>${esc(s.namn || st.attributes.friendly_name || s.e)}</span><b>${esc(st.state)}</b>
        <button type="button" class="btn btn-sec" data-a="info" data-e="${esc(s.e)}">Mer info</button></div>`;
    });
    dr.innerHTML = `<h2>${esc(rum.namn)}</h2>${body || '<p class="dim">Inga enheter i detta rum</p>'}
      <button type="button" class="btn btn-sec" style="margin-top:12px;width:100%" data-a="stang">Stäng</button>`;
    dr.classList.add('syns');
    back.classList.add('syns');
    H3._openRoom = rum.id;
  };

  H3.closeDrawer = (el) => {
    const rot = H3.rot(el);
    rot.querySelector('[data-h3="drawer"]')?.classList.remove('syns');
    rot.querySelector('[data-h3="back"]')?.classList.remove('syns');
    H3._openRoom = '';
  };

  H3.temaPanel = (rot) => {
    const pop = rot.querySelector('#h3-tpop');
    const pan = rot.querySelector('#h3-tpanel');
    const stang = () => {
      pop.classList.remove('syns');
      pan.classList.remove('syns');
    };
    pop.onclick = stang;
    pan.innerHTML = `<h2 style="margin:0 0 12px">Utseende</h2>
      <button type="button" data-a="tema" data-v="ljus" style="width:100%;padding:12px;margin-bottom:8px;border-radius:12px;border:1px solid var(--kant)">Ljust</button>
      <button type="button" data-a="tema" data-v="mork" style="width:100%;padding:12px;margin-bottom:12px;border-radius:12px;border:1px solid var(--kant);background:#12141A;color:#fff">Mörkt</button>
      <button type="button" style="width:100%;padding:12px;border-radius:12px;border:1px solid var(--kant);background:transparent;font-weight:800;cursor:pointer" data-a="hem-link">Tillbaka till Hem →</button>`;
    pan.querySelectorAll('[data-a]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (btn.dataset.a === 'tema') {
          H3.tema = btn.dataset.v;
          minne('tema', H3.tema);
          H3.sharedThemeWrite(H3.tema, H3.accent);
          H3.kort.forEach((el) => H3.patch(el));
        }
        if (btn.dataset.a === 'hem-link') {
          const url = H3.vars._hem_url || '/hem-aura2';
          history.pushState(null, '', url);
          window.dispatchEvent(new Event('location-changed'));
        }
        stang();
      };
    });
    pan.onclick = (ev) => ev.stopPropagation();
    pop.classList.add('syns');
    pan.classList.add('syns');
  };

  H3.mount = (el, cfg) => {
    const sr = el.shadowRoot;
    if (!sr) return;
    if (el._h3Ver !== VER) {
      el._h3Ver = VER;
      sr.innerHTML = `<style>${H3.css()}</style>${H3.skal(cfg)}`;
      const rot = H3.rot(el);
      if (rot && !rot._h3Bound) {
        rot._h3Bound = true;
        rot.addEventListener('click', (ev) => H3.klick(ev, el));
        rot.addEventListener('input', (ev) => H3.input(ev, el));
      }
      if (el._h3) {
        el._h3.stop();
        delete el._h3;
      }
      H3.initEngine(el, cfg);
    }
  };

  H3.patch = (el) => {
    const cfg = H3.normConfig(H3.vars._hus3d);
    const key = H3.configKey(cfg);
    H3.mount(el, cfg);
    const rot = H3.rot(el);
    if (!rot) return;
    rot.classList.toggle('mork', H3.tema === 'mork');
    rot.classList.toggle('ljus', H3.tema !== 'mork');
    const sty = el.shadowRoot.querySelector('style');
    if (sty) sty.textContent = H3.css();
    const titEl = rot.querySelector('.h3-tit');
    if (titEl) titEl.childNodes[0].textContent = cfg.titel + ' ';

    rot.querySelectorAll('[data-a="plan"]').forEach((b) => {
      const v = b.dataset.v;
      b.classList.toggle('på', (v === H3.plan) || (v === 'bada' && H3.plan === 'bada'));
    });
    rot.querySelectorAll('[data-a="ljus"]').forEach((b) => b.classList.toggle('på', b.dataset.v === H3.ljusLage));
    rot.querySelector('[data-a="etik"]')?.classList.toggle('på', H3.etiketter);

    const eng = el._h3;
    if (!eng) return;
    if (eng.cfgKey !== key) {
      eng.stop();
      delete el._h3;
      H3.initEngine(el, cfg);
      return;
    }
    H3.applySceneLight(eng.scene, H3.ljusMode(H3.hass), eng.THREE);
    H3.setPlanVisibility(eng.scene, H3.plan, eng.THREE);
    H3.updateLamps(eng.scene, H3.hass);
    eng.mark();
  };

  H3.klick = (ev, el) => {
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    if (a === 'meny') {
      ev.stopPropagation();
      H3.hameny(el);
      return;
    }
    if (a === 'tema-pop') return H3.temaPanel(H3.rot(el));
    if (a === 'plan') {
      H3.plan = t.dataset.v;
      minne('plan', H3.plan);
      H3.patch(el);
      return;
    }
    if (a === 'ljus') {
      H3.ljusLage = t.dataset.v;
      minne('ljus', H3.ljusLage);
      H3.patch(el);
      return;
    }
    if (a === 'etik') {
      H3.etiketter = !H3.etiketter;
      minne('etik', H3.etiketter ? '1' : '0');
      H3.patch(el);
      return;
    }
    if (a === 'rum') {
      const cfg = H3.normConfig(H3.vars._hus3d);
      for (const p of cfg.våningar) {
        const rum = (p.rum || []).find((r) => r.id === t.dataset.id);
        if (rum) {
          H3.openDrawer(el, rum);
          return;
        }
      }
    }
    if (a === 'stang' || ev.target.matches('[data-h3="back"]')) return H3.closeDrawer(el);
    if (a === 'info') {
      const e = t.dataset.e;
      el.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: e }, bubbles: true, composed: true }));
    }
    if (a === 'temp') {
      const id = t.dataset.e;
      const d = parseFloat(t.dataset.d);
      const st = H3.hass.states[id];
      if (!st) return;
      const cur = parseFloat(st.attributes.temperature || 20);
      H3.hass.callService('climate', 'set_temperature', { entity_id: id, temperature: cur + d });
      H3.vibb(6);
    }
  };

  H3.input = (ev, el) => {
    const t = ev.target;
    if (t.dataset?.a !== 'dim') return;
    const id = t.dataset.e;
    const v = +t.value;
    if (v <= 0) H3.hass.callService('light', 'turn_off', { entity_id: id });
    else H3.hass.callService('light', 'turn_on', { entity_id: id, brightness: v });
    el._h3?.mark();
  };

  H3._cleanup = () => {
    H3.kort.forEach((el) => {
      if (el._h3) el._h3.stop();
    });
  };

  H3.render = function (el, hass, vars) {
    H3.hass = hass;
    H3.vars = vars || {};
    H3.kort.add(el);
    H3.haChrome.init();
    clearTimeout(el._h3T);
    el._h3T = setTimeout(() => {
      H3.patch(el);
      H3.haChrome.sync();
    }, 0);
  };
}