/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · Automationer (Lovelace-inbäddad motor)
   Laddas via button-card → window.AuraAuto.render(el, hass, vars)
   ═══════════════════════════════════════════════════════════════════════════ */
const AAParse = {
  parseTimeAt(at) {
    if (!at || typeof at !== 'string') return 0;
    const p = at.trim().split(':').map(Number);
    if (p.length < 2 || p.some((x) => isNaN(x))) return 0;
    const h = p[0] | 0, m = p[1] | 0;
    return Math.max(0, Math.min(23 * 60 + 55, h * 60 + m));
  },
  formatTimeAt(min) {
    const m = Math.round(min / 5) * 5;
    const h = Math.floor(m / 60) % 24;
    const mm = m % 60;
    return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
  },
  parseSunOffset(off) {
    if (off == null || off === '') return 0;
    if (typeof off === 'number' && !isNaN(off)) return Math.round(off);
    const s = String(off).trim();
    const neg = s.startsWith('-');
    const p = s.replace(/^[-+]/, '').split(':').map(Number);
    if (p.length < 2 || p.some((x) => isNaN(x))) return 0;
    const mins = (p[0] | 0) * 60 + (p[1] | 0);
    return neg ? -mins : mins;
  },
  formatSunOffset(min) {
    const neg = min < 0;
    const a = Math.abs(Math.round(min));
    const h = Math.floor(a / 60);
    const m = a % 60;
    return `${neg ? '-' : '+'}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  },
  setNumericThreshold(cfg, triIdx, field, val) {
    if (!cfg || !Array.isArray(cfg.triggers)) return cfg;
    const tri = cfg.triggers[triIdx];
    if (!tri) return cfg;
    const n = JSON.parse(JSON.stringify(cfg));
    if (field === 'below') {
      delete n.triggers[triIdx].above;
      n.triggers[triIdx].below = val;
    } else if (field === 'above') {
      delete n.triggers[triIdx].below;
      n.triggers[triIdx].above = val;
    }
    return n;
  },
  parseDurationToSeconds(val) {
    if (val == null || val === '') return 0;
    if (typeof val === 'number' && !isNaN(val)) return Math.max(0, Math.round(val));
    if (typeof val === 'object' && !Array.isArray(val))
      return Math.max(0, (val.hours || 0) * 3600 + (val.minutes || 0) * 60 + (val.seconds || 0));
    if (typeof val === 'string') {
      const p = val.trim().split(':').map(Number);
      if (p.length >= 3 && !p.some((x) => isNaN(x))) return Math.max(0, (p[0] | 0) * 3600 + (p[1] | 0) * 60 + (p[2] | 0));
      if (p.length === 2 && !p.some((x) => isNaN(x))) return Math.max(0, (p[0] | 0) * 3600 + (p[1] | 0) * 60);
    }
    return 0;
  },
  formatDurationSeconds(sec, orig) {
    const s = Math.max(0, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    if (orig != null && typeof orig === 'object' && !Array.isArray(orig)) {
      const o = {};
      if ('hours' in orig) o.hours = h;
      else if (h) o.hours = h;
      if ('minutes' in orig) o.minutes = m;
      else if (m) o.minutes = m;
      if ('seconds' in orig) o.seconds = ss;
      else if (ss) o.seconds = ss;
      return Object.keys(o).length ? o : { seconds: ss };
    }
    if (typeof orig === 'number') return s;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  },
  durationSliderStep(sec) {
    const s = Math.max(0, Math.round(sec));
    return s <= 120 ? 5 : 30;
  },
};

const VER = '1.2.1';
if (!document.getElementById('aa-font')) {
  const l = document.createElement('link');
  l.id = 'aa-font';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@300..800&display=swap';
  document.head.appendChild(l);
}
if (!window.AuraAuto || window.AuraAuto.v !== VER) {
  if (window.AuraAuto && window.AuraAuto._cleanup) window.AuraAuto._cleanup();
  const AA = (window.AuraAuto = {
    v: VER,
    kort: new Set(),
    hass: null,
    reg: null,
    dev: null,
    cats: null,
    cfgCache: {},
    drag: null,
    runArm: null,
    _regT: 0,
  });

  const minne = (n, v) => {
    try {
      if (v === undefined) return localStorage.getItem('aa.' + n);
      localStorage.setItem('aa.' + n, v);
    } catch (e) {}
    return null;
  };
  const SHARED_THEME_KEY = 'aura_shared_theme_v1';
  AA.sharedThemeRead = () => {
    try {
      const x = JSON.parse(localStorage.getItem(SHARED_THEME_KEY) || 'null');
      return x && typeof x === 'object' ? x : null;
    } catch (e) {
      return null;
    }
  };
  const CSS_COLOR_RE = /^(#[0-9a-f]{3,8}|(rgb|hsl|oklch|oklab|lab|lch)\([^)]+\))$/i;
  AA.packSharedAccent = (raw, ACCENTS) => {
    const s = String(raw || '').trim();
    if (!s) return null;
    const named = ACCENTS[s];
    if (named) return { accent: named.acc, accent2: named.acc2, accentName: s };
    if (CSS_COLOR_RE.test(s)) return { accent: s, accent2: s };
    return null;
  };
  AA.readAccentKey = (sh, ACCENTS, stored) => {
    if (stored && ACCENTS[stored]) return stored;
    if (sh?.accentName && ACCENTS[sh.accentName]) return sh.accentName;
    if (sh?.accent) {
      const hex = String(sh.accent).toLowerCase();
      const hit = Object.entries(ACCENTS).find(([, v]) => v.acc.toLowerCase() === hex);
      if (hit) return hit[0];
      if (CSS_COLOR_RE.test(sh.accent)) return sh.accent;
    }
    return 'salvia';
  };
  AA.sharedThemeWrite = (mode, accent) => {
    try {
      const cur = AA.sharedThemeRead() || {};
      const out = { mode: mode != null ? mode : cur.mode, t: Date.now() };
      if (accent != null) {
        const p = AA.packSharedAccent(accent, ACCENTS);
        if (p) Object.assign(out, p);
        else {
          out.accent = cur.accent;
          if (cur.accentName) out.accentName = cur.accentName;
          if (cur.accent2) out.accent2 = cur.accent2;
        }
      } else {
        out.accent = cur.accent;
        if (cur.accentName) out.accentName = cur.accentName;
        if (cur.accent2) out.accent2 = cur.accent2;
      }
      localStorage.setItem(SHARED_THEME_KEY, JSON.stringify(out));
    } catch (e) {}
  };
  AA.autoTemaFranShared = (mode) => {
    if (!mode) return '';
    const m = String(mode);
    if (m === 'ljus' || m === 'linne') return 'ljus';
    return 'mork';
  };
  const esc = (AA.esc = (t) =>
    String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const ik = (i, px = 20) =>
    `<ha-icon icon="${esc(i)}" style="--mdc-icon-size:${px}px;width:${px}px;height:${px}px;display:inline-flex;flex:none"></ha-icon>`;
  const klamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const shInit = AA.sharedThemeRead();
  AA.tema = minne('tema') || AA.autoTemaFranShared(shInit?.mode) || 'ljus';
  AA.accent = 'salvia';
  AA.flik = minne('flik') || 'auto';
  AA.kat = minne('kat') || 'alla';
  AA.sok = minne('sok') || '';
  try {
    AA.order = JSON.parse(minne('order') || '[]') || [];
  } catch (e) {
    AA.order = [];
  }
  try {
    AA.pins = JSON.parse(minne('pins') || '[]') || [];
  } catch (e) {
    AA.pins = [];
  }
  AA.reorder = minne('reorder') === '1';
  AA.expand = '';
  AA.dygnsOppen = minne('dygns') === '1';
  AA._sched = { items: [], next: null, sig: '', t: 0 };
  AA.wiz = null;

  const ACCENTS = {
    salvia: { n: 'Salvia', acc: '#6B9E78', acc2: '#8BB898', grad: 'linear-gradient(135deg,#6B9E78,#4A7D5A)' },
    smaragd: { n: 'Smaragd', acc: '#2FA87A', acc2: '#4CC99A', grad: 'linear-gradient(135deg,#2FA87A,#1A7A5C)' },
    guld: { n: 'Guld', acc: '#D4A03C', acc2: '#E8C06A', grad: 'linear-gradient(135deg,#D4A03C,#B8842A)' },
    skiffer: { n: 'Skiffer', acc: '#5A7DA8', acc2: '#7A9DC8', grad: 'linear-gradient(135deg,#5A7DA8,#3D5E85)' },
    lavendel: { n: 'Lavendel', acc: '#9B86C9', acc2: '#B8A6E0', grad: 'linear-gradient(135deg,#9B86C9,#7A64A8)' },
  };
  AA.accent = AA.readAccentKey(shInit, ACCENTS, minne('accent'));

  AA.rot = (el) => el && el.shadowRoot && el.shadowRoot.querySelector('.aa-app');
  AA.toast = (txt) => {
    const host = [...AA.kort].find((k) => k.isConnected);
    const rot = host && AA.rot(host);
    let t = rot && rot.querySelector('#aa-toast');
    if (!t && rot) {
      t = document.createElement('div');
      t.id = 'aa-toast';
      rot.querySelector('[data-aa="overlays"]')?.appendChild(t);
    }
    if (!t) return;
    t.textContent = txt;
    t.classList.add('syns');
    clearTimeout(AA._toastT);
    AA._toastT = setTimeout(() => t.classList.remove('syns'), 2800);
  };
  AA.flushLista = (rot) => {
    const box = rot && rot.querySelector('[data-aa="innehall"]');
    if (box) delete box.dataset.sig;
  };
  AA.innehallSig = () => {
    const list = AA.automationer();
    return [
      AA.aktFlik(),
      AA.kat,
      AA.reorder ? 1 : 0,
      AA.sok,
      list.length,
      AA.pins.join(','),
      AA.order.join(','),
      AA.expand || '',
      AA.runArm || '',
      AA.dygnsOppen ? 1 : 0,
      AA._sched.sig || '',
      list.map((a) => `${a.id}:${a.on ? 1 : 0}`).join('|'),
    ].join('§');
  };
  AA.meddela = (text) => {
    const el = [...AA.kort].find((k) => k.isConnected);
    if (el)
      el.dispatchEvent(new CustomEvent('hass-notification', { detail: { message: text }, bubbles: true, composed: true }));
    else AA.toast(text);
  };

  AA.hameny = (el) => {
    const host = el && el.host ? el.host : el;
  const targets = [host, host && host.closest && host.closest('hui-root'), document.querySelector('home-assistant-main'), document.querySelector('home-assistant')].filter(Boolean);
    for (const t of targets) {
      try {
        t.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
        return;
      } catch (e) {}
    }
  };

  AA.haChrome = {
    header: null,
    _host: null,
    _view: null,
    _klar: false,
    init() {
      if (AA.haChrome._klar) return;
      AA.haChrome._klar = true;
      const synk = () => AA.haChrome.sync();
      window.addEventListener('location-changed', synk);
      window.addEventListener('popstate', synk);
      AA.haChrome._mo = new MutationObserver(() => synk());
      AA.haChrome._mo.observe(document.body, { childList: true, subtree: true });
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
    redigera(ll) {
      if (/[?&]edit(?:=1|=true)?(?:&|$)/i.test(location.search)) return true;
      try {
        const host = ll && ll.host;
        if (host && (host.hasAttribute('edit-mode') || host.editMode)) return true;
        const ha = document.querySelector('home-assistant');
        const hr = ha && ha.shadowRoot && ha.shadowRoot.querySelector('hui-root');
        if (hr && (hr.hasAttribute('edit-mode') || hr.editMode)) return true;
      } catch (e) {}
      return false;
    },
    auraSynlig(ll) {
      if (!ll || !ll.host) return false;
      const hr = ll.host;
      for (const el of AA.kort) {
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
      if (h && AA.haChrome.header !== h) {
        AA.haChrome.aterstall();
        h.dataset.auraHdrGomd = '1';
        h.style.setProperty('display', 'none', 'important');
        AA.haChrome.header = h;
      } else if (!h && !AA.haChrome.header) AA.haChrome.aterstall();
      const host = ll.host;
      AA.haChrome._host = host;
      host.dataset.auraLlGap = '1';
      host.style.setProperty('--header-height', '0px');
      const view = ll.querySelector('#view');
      AA.haChrome._view = view;
      if (view) {
        view.dataset.auraLlGap = '1';
        view.style.setProperty('padding-top', '0px', 'important');
        view.style.setProperty('margin-top', '0px', 'important');
        view.style.setProperty('min-height', '100vh');
      }
    },
    aterstall() {
      const h = AA.haChrome.header;
      if (h && h.isConnected) {
        h.style.removeProperty('display');
        delete h.dataset.auraHdrGomd;
      }
      AA.haChrome.header = null;
      const host = AA.haChrome._host;
      if (host && host.isConnected) {
        host.style.removeProperty('--header-height');
        delete host.dataset.auraLlGap;
      }
      AA.haChrome._host = null;
      const view = AA.haChrome._view;
      if (view && view.isConnected) {
        view.style.removeProperty('padding-top');
        view.style.removeProperty('margin-top');
        view.style.removeProperty('min-height');
        delete view.dataset.auraLlGap;
      }
      AA.haChrome._view = null;
    },
    sync() {
      const ll = AA.haChrome.llRoot();
      const synlig = AA.haChrome.auraSynlig(ll);
      const edit = AA.haChrome.redigera(ll);
      if (synlig && ll && !edit) AA.haChrome.dolj(ll);
      else AA.haChrome.aterstall();
      const pa = synlig && !edit;
      AA.kort.forEach((el) => {
        const r = AA.rot(el);
        if (r) r.classList.toggle('ha-chrome-off', pa);
      });
    },
  };

  AA.css = () => {
    const acc = ACCENTS[AA.accent] || ACCENTS.salvia;
    const ljus = AA.tema !== 'mork';
    const bg = ljus ? '#F4F1EC' : '#12141A';
    const card = ljus ? '#FFFFFF' : '#1C1F28';
    const tx = ljus ? '#1A1A1E' : '#F2F2F6';
    const dim = ljus ? 'rgba(26,26,30,.55)' : 'rgba(242,242,246,.55)';
    return `
:host, .aa { --bg:${bg}; --card:${card}; --tx:${tx}; --dim:${dim}; --acc:${acc.acc}; --acc2:${acc.acc2}; --grad:${acc.grad};
  --ok:#3FB27F; --varn:#E0A23B; --fel:#E05A5A; --rad:22px; font-family:Manrope,system-ui,sans-serif; color:var(--tx); }
* { box-sizing:border-box; }
.aa-app { min-height:100dvh; background:var(--bg); overflow-x:hidden; max-width:100vw; position:relative; z-index:1; }
.aa-app.ha-chrome-off > .main { padding-top:calc(env(safe-area-inset-top, 0px) + 2px); }
.hdr { display:flex; align-items:center; gap:12px; padding:0 2px; min-height:48px; flex:none; }
.meny { width:44px;height:44px;border-radius:14px;border:none;background:var(--card);color:var(--tx);font-size:22px;cursor:pointer;
  box-shadow:0 2px 12px rgba(0,0,0,.08); display:flex;align-items:center;justify-content:center; flex:none; }
.hdr-t { flex:1; font-weight:700; font-size:17px; }
.hdr-akt { display:flex; gap:8px; }
.tb { width:44px;height:44px;border-radius:14px;border:none;background:var(--card);cursor:pointer;color:var(--tx); }
.main { padding:0 14px 32px; max-width:480px; margin:0 auto; width:100%; display:flex; flex-direction:column; gap:10px; }
.flikar { margin-bottom:0 !important; }
.hero { border-radius:24px; background:var(--grad); color:#fff; padding:20px 18px; margin:0; box-shadow:0 8px 28px rgba(0,0,0,.12); }
.hero h1 { margin:0 0 4px; font-size:26px; font-weight:800; }
.hero .st { font-size:15px; opacity:.92; margin-bottom:14px; }
.pills { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; }
.pill { font-size:12px; padding:6px 11px; border-radius:999px; background:rgba(255,255,255,.2); backdrop-filter:blur(8px); }
.pill.ok { background:rgba(63,178,127,.35); }
.pill.varn { background:rgba(224,162,59,.45); }
.sokrad { display:flex; flex-wrap:wrap; gap:8px; align-items:stretch; }
.sokf { flex:1 1 180px; min-width:0; display:flex; align-items:center; gap:8px; background:rgba(255,255,255,.22); border-radius:16px; padding:0 12px; min-height:44px; }
.btn-g { flex:0 1 auto; max-width:100%; }
@media (max-width:420px) {
  .sokrad { gap:6px; }
  .btn-g { font-size:12px; padding:10px 11px; }
}
.aa-overlays { position:fixed; inset:0; z-index:9999; pointer-events:none; }
.aa-overlays > * { pointer-events:auto; }
.aa-overlays .modal-bg, .aa-overlays .tpop { pointer-events:none; }
.aa-overlays .modal-bg.syns, .aa-overlays .tpop.syns { pointer-events:auto; }
.hdr-ver { font-size:11px; font-weight:600; opacity:.55; margin-left:6px; }
.plejd-kanal { font-size:13px; font-weight:700; color:var(--dim); margin:10px 0 6px; }
.ikon-sok { width:100%; padding:12px; border-radius:12px; border:1px solid color-mix(in srgb,var(--dim) 35%,transparent); margin-bottom:10px; font-size:15px; }
.mall-hint { font-size:12px; color:var(--varn); margin:8px 0 0; line-height:1.35; }
.sokf input { flex:1; border:none; background:transparent; color:#fff; font-size:15px; outline:none; min-height:40px; }
.sokf input::placeholder { color:rgba(255,255,255,.65); }
.btn-g { border:none; border-radius:14px; padding:10px 14px; font-weight:600; font-size:13px; background:rgba(255,255,255,.25); color:#fff; cursor:pointer; white-space:nowrap; min-height:40px; }
.flikar { display:flex; gap:6px; padding:4px; background:var(--card); border-radius:16px; margin-bottom:14px; overflow-x:auto; }
.flik { flex:1; min-width:max-content; border:none; background:transparent; padding:10px 14px; border-radius:12px; font-weight:600; font-size:13px; color:var(--dim); cursor:pointer; min-height:40px; }
.flik.på { background:var(--acc); color:#fff; }
.chips { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
.chip { border:none; padding:8px 14px; border-radius:999px; font-size:13px; font-weight:600; background:var(--card); color:var(--dim); cursor:pointer; min-height:40px; }
.chip.på { background:color-mix(in srgb, var(--acc) 18%, var(--card)); color:var(--acc); }
.kort { background:var(--card); border-radius:var(--rad); padding:14px; margin-bottom:10px; box-shadow:0 2px 14px rgba(0,0,0,.06); }
.auto-rad { display:flex; gap:12px; align-items:flex-start; }
.ikon-btn { width:48px;height:48px;border-radius:50%;border:none;background:color-mix(in srgb,var(--acc) 15%,var(--card));
  display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none; }
.auto-body { flex:1; min-width:0; }
.auto-namn { font-weight:700; font-size:16px; margin:0 0 4px; }
.auto-meta { font-size:12px; color:var(--dim); display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.kat-pill { font-size:11px; padding:3px 8px; border-radius:8px; background:color-mix(in srgb,var(--acc) 12%,transparent); color:var(--acc); font-weight:600; }
.auto-verk { display:flex; flex-direction:column; align-items:flex-end; gap:8px; flex:none; }
.swich { width:52px;height:32px;border-radius:16px;border:none;background:var(--dim); position:relative; cursor:pointer; transition:.2s; }
.swich.på { background:var(--acc); }
.swich i { position:absolute; top:4px; left:4px; width:24px;height:24px;border-radius:50%;background:#fff; transition:.2s; box-shadow:0 2px 6px rgba(0,0,0,.2); }
.swich.på i { left:24px; }
.pin, .exp { border:none; background:transparent; color:var(--dim); font-size:18px; cursor:pointer; min-width:40px; min-height:40px; }
.pin.på { color:#E0A23B; }
.justera { margin-top:10px; padding-top:10px; border-top:1px solid color-mix(in srgb,var(--dim) 25%,transparent); }
.just-rad { margin-bottom:12px; }
.just-lab { font-size:12px; font-weight:700; color:var(--dim); margin-bottom:6px; }
.just-read { font-size:20px; font-weight:800; margin-bottom:6px; }
input[type=range] { width:100%; accent-color:var(--acc); min-height:36px; }
.steg { display:flex; gap:8px; align-items:center; }
.steg button { width:40px;height:40px;border-radius:12px;border:1px solid color-mix(in srgb,var(--dim) 30%,transparent); background:var(--card); cursor:pointer; font-size:18px; }
.btn-rad { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.btn { border:none; border-radius:14px; padding:12px 16px; font-weight:700; font-size:14px; cursor:pointer; min-height:44px; }
.btn-prim { background:var(--acc); color:#fff; }
.btn-sec { background:color-mix(in srgb,var(--acc) 12%,var(--card)); color:var(--acc); }
.btn-far { background:var(--fel); color:#fff; }
.reorder .handtag { cursor:grab; color:var(--dim); font-size:20px; padding:8px; }
.ord-knappar button { min-width:40px; min-height:40px; }
.modal-bg { position:fixed; inset:0; z-index:9998; background:rgba(0,0,0,.45); display:none; align-items:flex-end; justify-content:center; padding:16px; }
.modal-bg.syns { display:flex; }
.modal { background:var(--card); border-radius:24px 24px 20px 20px; max-width:420px; width:100%; max-height:85vh; overflow:auto; padding:18px; }
.modal h2 { margin:0 0 12px; font-size:18px; }
.ikon-grupp { margin-bottom:14px; }
.ikon-grupp h3 { font-size:12px; color:var(--dim); margin:0 0 8px; text-transform:uppercase; letter-spacing:.04em; }
.ikon-rut { display:grid; grid-template-columns:repeat(6,1fr); gap:8px; }
.ikon-rut button { aspect-ratio:1; border-radius:14px; border:1px solid transparent; background:color-mix(in srgb,var(--acc) 8%,var(--card)); cursor:pointer; }
.ikon-rut button:hover, .ikon-rut button.fok { border-color:var(--acc); }
.tpop { position:fixed; inset:0; z-index:9997; background:rgba(0,0,0,.35); display:none; }
.tpop.syns { display:block; }
.tpanel { position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); background:var(--card); border-radius:20px; padding:18px; width:min(360px,92vw); z-index:9998; display:none; }
.tpanel.syns { display:block; }
.tema-rad { display:flex; gap:8px; margin-bottom:14px; }
.tema-rad button { flex:1; padding:12px; border-radius:14px; border:2px solid transparent; cursor:pointer; font-weight:700; }
.acc-rut { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.acc-rut button { padding:14px; border-radius:14px; border:2px solid transparent; cursor:pointer; font-weight:600; }
.acc-rut button.på { border-color:var(--acc); }
#aa-toast { position:fixed; bottom:calc(16px + env(safe-area-inset-bottom)); left:50%; transform:translateX(-50%) translateY(120%);
  background:#1A1A1E; color:#fff; padding:12px 20px; border-radius:14px; font-weight:600; z-index:10000; transition:.3s; opacity:0; }
#aa-toast.syns { transform:translateX(-50%) translateY(0); opacity:1; }
.tl-rad { display:flex; gap:12px; padding:12px 0; border-bottom:1px solid color-mix(in srgb,var(--dim) 15%,transparent); }
.tl-tid { font-size:12px; color:var(--dim); width:72px; flex:none; }
.plejd-puck { margin-bottom:16px; }
.plejd-namn { font-weight:800; font-size:16px; display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.badge { font-size:11px; padding:4px 8px; border-radius:8px; font-weight:700; }
.badge.ok { background:color-mix(in srgb,var(--ok) 20%,transparent); color:var(--ok); }
.badge.fel { background:color-mix(in srgb,var(--fel) 20%,transparent); color:var(--fel); }
.tom { text-align:center; padding:32px; color:var(--dim); }
.dygns { margin-bottom:14px; border-radius:18px; background:color-mix(in srgb,var(--acc) 6%,var(--card)); border:1px solid color-mix(in srgb,var(--dim) 12%,transparent); overflow:hidden; }
.dygns-topp { display:flex; align-items:center; gap:10px; padding:10px 14px; width:100%; border:0; background:transparent; color:inherit; font:inherit; cursor:pointer; text-align:left; }
.dygns-topp b { flex:1; font-size:13px; font-weight:800; } .dygns-topp small { font-size:12px; color:var(--dim); font-weight:600; }
.dygns-inne { display:none; padding:0 12px 12px; } .dygns.syns .dygns-inne { display:block; }
.dygns-rad { display:flex; flex-wrap:wrap; gap:6px; } .dygns-chip { padding:7px 11px; border-radius:999px; font-size:12px; font-weight:700; border:1px solid color-mix(in srgb,var(--dim) 18%,transparent); background:var(--card); cursor:pointer; color:inherit; font-family:inherit; }
.hero-verk { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; align-items:center; }
#aa-wizard.modal-bg .modal { width:min(520px,96vw); max-height:88dvh; overflow:auto; }
.wiz-steg { display:flex; flex-direction:column; gap:10px; margin:12px 0; }
.wiz-falt label { display:block; font-size:12px; font-weight:700; color:var(--dim); margin-bottom:4px; }
.wiz-falt input, .wiz-falt select { width:100%; padding:11px 12px; border-radius:12px; border:1px solid color-mix(in srgb,var(--dim) 25%,transparent); background:var(--card); color:var(--tx); font:inherit; box-sizing:border-box; }
.wiz-ent { max-height:160px; overflow:auto; border:1px solid color-mix(in srgb,var(--dim) 15%,transparent); border-radius:12px; padding:8px; }
.wiz-ent label { display:flex; gap:8px; align-items:center; padding:6px 4px; font-size:13px; font-weight:600; cursor:pointer; }
.wiz-mall { display:grid; gap:8px; } .wiz-mall button { text-align:left; padding:12px 14px; border-radius:14px; border:2px solid transparent; background:var(--card); cursor:pointer; font:inherit; color:inherit; }
.wiz-mall button.på { border-color:var(--acc); } .wiz-sum { font-size:13px; font-weight:600; color:var(--dim); padding:10px 12px; border-radius:12px; background:color-mix(in srgb,var(--acc) 8%,var(--card)); margin-top:8px; }
.tpanel .hem-rad { margin-top:14px; padding-top:14px; border-top:1px solid color-mix(in srgb,var(--dim) 15%,transparent); width:100%; display:flex; align-items:center; justify-content:space-between; gap:8px; border-radius:12px; border:0; background:transparent; cursor:pointer; font:inherit; color:inherit; font-weight:700; }
`;
  };

  AA.relTid = (iso) => {
    if (!iso) return 'Aldrig';
    const ms = new Date(iso).getTime();
    if (isNaN(ms)) return 'Aldrig';
    const nu = Date.now();
    const diff = nu - ms;
    const dag = new Date();
    dag.setHours(0, 0, 0, 0);
    const dIso = new Date(iso);
    const idag = dIso >= dag;
    if (idag && diff < 86400000)
      return `idag ${dIso.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}`;
    const m = Math.round(diff / 60000);
    if (m < 1) return 'nyss';
    if (m < 60) return `för ${m} min sedan`;
    if (m < 1440) return `för ${Math.round(m / 60)} tim sedan`;
    return dIso.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
  };

  AA.sakerhetNyckel = (namn, id) => {
    const s = `${namn} ${id}`.toLowerCase();
    return /larm|vatten|kritisk|fault|vakt/.test(s);
  };

  AA.erPlejdEnt = (id) => {
    if (!AA.hass || !id) return false;
    const e = AA.reg?.[id];
    const st = AA.hass.states[id];
    const plat = (e && e.platform) || (st && st.attributes.platform) || '';
    if (plat === 'plejd') return true;
    const did = e && e.device_id;
    if (did && AA.dev && AA.dev[did]) {
      const d = AA.dev[did];
      if (String(d.manufacturer || '').toLowerCase().includes('plejd')) return true;
      const ids = d.identifiers || [];
      for (let i = 0; i < ids.length; i++) {
        const row = ids[i];
        if (Array.isArray(row) && String(row[0]).toLowerCase().includes('plejd')) return true;
        if (String(row).toLowerCase().includes('plejd')) return true;
      }
    }
    return false;
  };
  AA.harPlejd = () => {
    const h = AA.hass && AA.hass.states;
    if (!h) return false;
    return Object.keys(h).some((id) => {
      if (id.startsWith('number.') && AA.erPlejdEnt(id) && /brightness|transition_time/i.test(id)) return true;
      if (id.startsWith('binary_sensor.') && id.endsWith('_fault') && AA.erPlejdEnt(id)) return true;
      return false;
    });
  };

  AA.plejdConn = () => {
    const h = AA.hass.states;
    const id = Object.keys(h).find((x) => x.startsWith('sensor.') && /plejd.*connection/i.test(x));
    return id ? h[id] : null;
  };

  AA.faultOn = () => Object.keys(AA.hass.states).filter((id) => id.startsWith('binary_sensor.') && id.endsWith('_fault') && AA.hass.states[id].state === 'on');

  AA.laddaReg = async () => {
    const nu = Date.now();
    if (AA.reg && nu - AA._regT < 60000) return false;
    AA._regT = nu;
    try {
      const [ents, devs, cats] = await Promise.all([
        AA.hass.callWS({ type: 'config/entity_registry/list' }),
        AA.hass.callWS({ type: 'config/device_registry/list' }),
        AA.hass.callWS({ type: 'config/category_registry/list', scope: 'automation' }).catch(() => []),
      ]);
      AA.reg = {};
      (ents || []).forEach((e) => {
        AA.reg[e.entity_id] = e;
      });
      AA.dev = {};
      (devs || []).forEach((d) => {
        AA.dev[d.id] = d;
      });
      AA.cats = cats || [];
      return true;
    } catch (e) {
      console.warn('AuraAuto registry', e);
      return false;
    }
  };

  AA.automationer = () => {
    const h = AA.hass.states;
    const reg = AA.reg || {};
    const list = Object.keys(h)
      .filter((id) => id.startsWith('automation.'))
      .map((id) => {
        const s = h[id];
        const e = reg[id] || {};
        const attrId = s.attributes.id || id.split('.')[1];
        return {
          id,
          attrId,
          namn: s.attributes.friendly_name || attrId,
          on: s.state === 'on',
          last: s.attributes.last_triggered,
          icon: e.icon || s.attributes.icon || 'mdi:robot-outline',
          cat: (e.categories && e.categories.automation) || e.category_id || null,
        };
      });
    const ord = AA.order;
    list.sort((a, b) => {
      const pa = AA.pins.includes(a.id) ? 0 : 1;
      const pb = AA.pins.includes(b.id) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      const ia = ord.indexOf(a.id);
      const ib = ord.indexOf(b.id);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.namn.localeCompare(b.namn, 'sv');
    });
    return list;
  };

  AA.senastKord = (list) => {
    let b = null;
    list.forEach((a) => {
      if (!a.last) return;
      const t = new Date(a.last).getTime();
      if (!b || t > new Date(b.last).getTime()) b = a;
    });
    return b;
  };

  AA.filtrera = (list) => {
    const q = (AA.sok || '').trim().toLowerCase();
    let l = list;
    if (AA.kat === 'fav') l = l.filter((a) => AA.pins.includes(a.id));
    else if (AA.kat === 'ovrig')
      l = l.filter((a) => !a.cat);
    else if (AA.kat && AA.kat !== 'alla') l = l.filter((a) => a.cat === AA.kat);
    if (q) l = l.filter((a) => a.namn.toLowerCase().includes(q) || a.id.includes(q));
    return l;
  };

  AA.idagVardagar = () => {
    const d = new Date().getDay();
    return d >= 1 && d <= 5;
  };
  AA.idagHelg = () => {
    const d = new Date().getDay();
    return d === 0 || d === 6;
  };
  AA.cfgPassarIdag = (cfg) => {
    if (!cfg) return true;
    const cs = cfg.condition ? (Array.isArray(cfg.condition) ? cfg.condition : [cfg.condition]) : [];
    const ws = cfg.conditions ? (Array.isArray(cfg.conditions) ? cfg.conditions : [cfg.conditions]) : [];
    const all = [...cs, ...ws];
    for (const c of all) {
      if (!c || c.condition !== 'time') continue;
      const wd = c.weekday;
      if (!wd) continue;
      const arr = Array.isArray(wd) ? wd : [wd];
      const dag = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
      if (arr.length && !arr.includes(dag)) return false;
    }
    return true;
  };
  AA.chipsFranCfg = (cfg, meta) => {
    const ut = [];
    if (!cfg || !meta?.on) return ut;
    if (!AA.cfgPassarIdag(cfg)) return ut;
    const trs = cfg.triggers ? (Array.isArray(cfg.triggers) ? cfg.triggers : [cfg.triggers]) : [];
    trs.forEach((tri) => {
      const plat = tri.platform || tri.trigger || '';
      if (plat === 'time' && tri.at) {
        const min = AAParse.parseTimeAt(tri.at);
        const lbl = String(tri.at).slice(0, 5);
        ut.push({ sort: min, label: lbl, namn: meta.namn, eid: meta.id });
      }
      if (plat === 'sun' && tri.event) {
        const off = AAParse.parseSunOffset(tri.offset || 0);
        const ev = tri.event === 'sunset' ? 'solnedgång' : 'soluppgång';
        const lbl = off ? `${ev} ${off > 0 ? '+' : ''}${off}m` : ev;
        const base = tri.event === 'sunset' ? 17 * 60 + 30 : 6 * 60;
        ut.push({ sort: base + off, label: lbl, namn: meta.namn, eid: meta.id, sun: true });
      }
    });
    return ut;
  };
  AA.uppdateraDygns = async () => {
    const list = AA.automationer().filter((a) => a.on);
    const sig = list.map((a) => a.id).join(',');
    if (AA._sched.sig === sig && Date.now() - AA._sched.t < 120000) return;
    AA._sched.sig = sig;
    const chips = [];
    await Promise.all(
      list.map(async (meta) => {
        let cfg = AA.cfgCache[meta.attrId];
        if (!cfg) {
          try {
            cfg = await AA.hass.callApi('GET', `config/automation/config/${meta.attrId}`);
            AA.cfgCache[meta.attrId] = cfg;
          } catch (e) {
            return;
          }
        }
        chips.push(...AA.chipsFranCfg(cfg, meta));
      }),
    );
    chips.sort((a, b) => a.sort - b.sort);
    const nuMin = new Date().getHours() * 60 + new Date().getMinutes();
    let next = null;
    chips.forEach((c) => {
      if (c.sun) {
        if (!next) next = c;
        return;
      }
      if (c.sort >= nuMin - 2 && !next) next = c;
    });
    if (!next && chips.length) next = chips.find((c) => c.sun) || chips[0];
    AA._sched = { items: chips, next, sig, t: Date.now() };
    AA._forceLista = true;
    [...AA.kort].forEach((el) => {
      const r = AA.rot(el);
      if (r) AA.flushLista(r);
      AA.patch(el);
    });
  };
  AA.dygnsHtml = () => {
    const { items, next } = AA._sched;
    if (!items.length && Date.now() - AA._sched.t > 3000) AA.uppdateraDygns();
    let nasta = '';
    if (next) {
      if (next.sun) nasta = `Nästa: ${next.namn} (${next.label})`;
      else {
        const nuMin = new Date().getHours() * 60 + new Date().getMinutes();
        let diff = next.sort - nuMin;
        if (diff < 0) diff += 24 * 60;
        const h = Math.floor(diff / 60);
        const m = diff % 60;
        nasta = h ? `Nästa: ${next.namn} om ${h} h ${m} min` : `Nästa: ${next.namn} om ${m} min`;
      }
    }
    const chips = items
      .map(
        (c) =>
          `<button type="button" class="dygns-chip" data-a="dygns-open" data-e="${esc(c.eid)}"><b>${esc(c.label)}</b> · ${esc(c.namn)}</button>`,
      )
      .join('');
    return `<div class="dygns ${AA.dygnsOppen ? 'syns' : ''}">
      <button type="button" class="dygns-topp" data-a="dygns-toggle"><b>Dygnsöversikt</b><small>${esc(nasta || (items.length ? `${items.length} händelser idag` : 'Hämtar schema …'))}</small><span>${AA.dygnsOppen ? '▲' : '▼'}</span></button>
      <div class="dygns-inne"><div class="dygns-rad">${chips || '<span class="dim">Inga tid-/sol-triggers idag</span>'}</div></div></div>`;
  };
  AA.slugify = (namn) =>
    String(namn || 'automation')
      .toLowerCase()
      .replace(/[åä]/g, 'a')
      .replace(/ö/g, 'o')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48) || 'automation';
  AA.entLista = (prefixRx, q, limit = 80) => {
    const h = AA.hass.states;
    const qq = (q || '').trim().toLowerCase();
    return Object.keys(h)
      .filter((id) => prefixRx.test(id))
      .filter((id) => !qq || id.includes(qq) || (h[id].attributes.friendly_name || '').toLowerCase().includes(qq))
      .sort((a, b) => (h[a].attributes.friendly_name || a).localeCompare(h[b].attributes.friendly_name || b, 'sv'))
      .slice(0, limit);
  };
  AA.notifyServices = () =>
    Object.keys(AA.hass.services?.notify || {}).filter((s) => s.startsWith('mobile_app_') || s.includes('mobile'));
  AA.defaultWiz = () => ({
    mall: 'ljus',
    namn: '',
    kat: '',
    ent: [],
    sensor: '',
    pwr: '',
    event: '',
    scene: '',
    rikt: 'over',
    trsk: 22,
    watt: 500,
    forMin: 5,
    act: 'notis',
    actEnt: '',
    actSvc: '',
    ljusAct: 'toggle',
    startTyp: 'tid',
    startTid: '07:00',
    startSol: 'sunrise',
    startOff: 0,
    slutTyp: 'tid',
    slutTid: '22:00',
    dagar: 'alla',
  });
  AA.wizSammanfattning = (w) => {
    if (!w) return '';
    if (w.mall === 'ljus')
      return `${w.namn || 'Automation'}: tänd ${w.ent.length || '–'} enheter ${w.startTyp === 'sol' ? 'vid sol' : w.startTid}${w.slutTyp === 'ingen' ? '' : ', släck ' + (w.slutTyp === 'sol' ? 'sol' : w.slutTid)} (${w.dagar}).`;
    if (w.mall === 'klimat')
      return `${w.namn}: om ${w.sensor || 'sensor'} ${w.rikt === 'under' ? 'under' : 'över'} ${w.trsk} i ${w.forMin} min → ${w.act === 'notis' ? 'notis' : w.actEnt}.`;
    if (w.mall === 'effekt')
      return `${w.namn}: effekt ${w.rikt === 'under' ? 'under' : 'över'} ${w.watt} W i ${w.forMin} min → ${w.act === 'notis' ? 'notis' : w.actEnt}.`;
    if (w.mall === 'knapp')
      return `${w.namn}: vid ${w.event || w.scene || 'trigger'} → ${w.ljusAct} ${w.ent.length || 0} enheter.`;
    return w.namn;
  };
  AA.byggWizCfg = (w) => {
    const id = AA.slugify(w.namn) + '_' + Date.now().toString(36).slice(-4);
    const dagCond =
      w.dagar === 'vardagar'
        ? [{ condition: 'time', weekday: ['mon', 'tue', 'wed', 'thu', 'fri'] }]
        : w.dagar === 'helger'
          ? [{ condition: 'time', weekday: ['sat', 'sun'] }]
          : [];
    const forDur = { minutes: Math.max(1, +w.forMin || 1) };
    if (w.mall === 'ljus') {
      const tr = [];
      const targets = w.ent.filter(Boolean);
      if (w.startTyp === 'sol')
        tr.push({ platform: 'sun', event: w.startSol || 'sunrise', offset: AAParse.formatSunOffset(+w.startOff || 0) });
      else tr.push({ platform: 'time', at: AAParse.formatTimeAt(AAParse.parseTimeAt(w.startTid + ':00')) });
      const onAct = targets.map((e) => ({ service: e.startsWith('switch.') ? 'switch.turn_on' : 'light.turn_on', target: { entity_id: e } }));
      const offAct =
        w.slutTyp === 'ingen'
          ? []
          : targets.map((e) => ({ service: e.startsWith('switch.') ? 'switch.turn_off' : 'light.turn_off', target: { entity_id: e } }));
      const cfg = {
        id,
        alias: w.namn || 'Belysningsschema',
        description: 'Skapad i Aura Automationer',
        mode: 'single',
        triggers: tr,
        conditions: dagCond,
        actions: onAct,
      };
      if (offAct.length) {
        const tr2 =
          w.slutTyp === 'sol'
            ? [{ platform: 'sun', event: 'sunset', offset: AAParse.formatSunOffset(+w.startOff || 0) }]
            : [{ platform: 'time', at: AAParse.formatTimeAt(AAParse.parseTimeAt(w.slutTid + ':00')) }];
        return [
          cfg,
          {
            id: id + '_sl',
            alias: (w.namn || 'Schema') + ' · släck',
            mode: 'single',
            triggers: tr2,
            conditions: dagCond,
            actions: offAct,
          },
        ];
      }
      return [cfg];
    }
    if (w.mall === 'klimat') {
      const field = w.rikt === 'under' ? 'below' : 'above';
      const tri = {
        platform: 'numeric_state',
        entity_id: w.sensor,
        [field]: +w.trsk,
        for: forDur,
      };
      const acts =
        w.act === 'notis'
          ? [
              {
                service: w.actSvc ? `notify.${w.actSvc}` : 'notify.notify',
                data: { message: `{{ trigger.to_state.state }} — tröskel ${w.trsk}` },
              },
            ]
          : [
              {
                service: w.actEnt?.startsWith('switch.') ? (w.ljusAct === 'off' ? 'switch.turn_off' : 'switch.turn_on') : 'homeassistant.toggle',
                target: { entity_id: w.actEnt },
              },
            ];
      return [
        {
          id,
          alias: w.namn || 'Temp / fukt-vakt',
          mode: 'single',
          triggers: [tri],
          actions: acts,
        },
      ];
    }
    if (w.mall === 'effekt') {
      const field = w.rikt === 'under' ? 'below' : 'above';
      return [
        {
          id,
          alias: w.namn || 'Effektvakt',
          mode: 'single',
          triggers: [{ platform: 'numeric_state', entity_id: w.pwr, [field]: +w.watt, for: forDur }],
          actions:
            w.act === 'notis'
              ? [{ service: w.actSvc ? `notify.${w.actSvc}` : 'notify.notify', data: { message: 'Effektvakt utlöst i {{ trigger.to_state.state }} W' } }]
              : [{ service: 'switch.turn_off', target: { entity_id: w.actEnt } }],
        },
      ];
    }
    const tr = w.event
      ? [{ platform: 'state', entity_id: w.event }]
      : [{ platform: 'event', event_type: 'call_service', event_data: { domain: 'scene', service: 'turn_on', service_data: { entity_id: w.scene } } }];
    const svc = w.ljusAct === 'on' ? 'turn_on' : w.ljusAct === 'off' ? 'turn_off' : 'toggle';
    const acts = w.ent.map((e) => ({
      service: (e.startsWith('switch.') ? 'switch' : 'light') + '.' + svc,
      target: { entity_id: e },
    }));
    return [{ id, alias: w.namn || 'Knapp / scenario', mode: 'single', triggers: tr, actions: acts }];
  };
  AA.wizRita = (rot) => {
    const bg = rot?.querySelector('#aa-wizard');
    const box = bg?.querySelector('[data-aa="wiz-inne"]');
    if (!bg || !box) return;
    const w = AA.wiz || AA.defaultWiz();
    AA.wiz = w;
    const ntf = AA.notifyServices();
    if (!w.actSvc && ntf[0]) w.actSvc = ntf[0];
    const mallRad = (id, tit, sub) =>
      `<button type="button" class="${w.mall === id ? 'på' : ''}" data-a="wiz-mall" data-v="${id}"><b>${tit}</b><br><small>${sub}</small></button>`;
    const chk = (ids, key) =>
      ids
        .map(
          (id) =>
            `<label><input type="checkbox" data-a="wiz-chk" data-e="${esc(id)}" ${(w.ent || []).includes(id) ? 'checked' : ''}> ${esc(AA.hass.states[id]?.attributes?.friendly_name || id)}</label>`,
        )
        .join('');
    let body = '';
    if (w.mall === 'ljus') {
      body = `<div class="wiz-falt"><label>Namn</label><input data-aa="wiz" data-k="namn" value="${esc(w.namn)}" placeholder="Kvällsljus kök"></div>
        <div class="wiz-falt"><label>Sök enheter</label><input data-aa="wiz-sok" value="${esc(w._sok || '')}" placeholder="light / switch"></div>
        <div class="wiz-ent">${chk(AA.entLista(/^(light|switch)\./, w._sok), 'ent')}</div>
        <div class="wiz-falt"><label>Start</label><select data-aa="wiz" data-k="startTyp"><option value="tid" ${w.startTyp === 'tid' ? 'selected' : ''}>Tid</option><option value="sol" ${w.startTyp === 'sol' ? 'selected' : ''}>Sol</option></select></div>
        ${w.startTyp === 'tid' ? `<p class="wiz-falt"><input type="time" data-aa="wiz" data-k="startTid" value="${esc(w.startTid)}"></p>` : `<p class="wiz-falt"><select data-aa="wiz" data-k="startSol"><option value="sunrise">Soluppgång</option><option value="sunset">Solnedgång</option></select><input type="number" data-aa="wiz" data-k="startOff" value="${w.startOff}" placeholder="Offset min"></p>`}
        <div class="wiz-falt"><label>Slut</label><select data-aa="wiz" data-k="slutTyp"><option value="tid" ${w.slutTyp === 'tid' ? 'selected' : ''}>Tid</option><option value="sol" ${w.slutTyp === 'sol' ? 'selected' : ''}>Sol</option><option value="ingen" ${w.slutTyp === 'ingen' ? 'selected' : ''}>Ingen</option></select></div>
        ${w.slutTyp === 'tid' ? `<input type="time" data-aa="wiz" data-k="slutTid" value="${esc(w.slutTid)}">` : ''}
        <div class="wiz-falt"><label>Dagar</label><select data-aa="wiz" data-k="dagar"><option value="alla">Alla dagar</option><option value="vardagar">Vardagar</option><option value="helger">Helger</option></select></div>`;
    } else if (w.mall === 'klimat') {
      body = `<div class="wiz-falt"><label>Namn</label><input data-aa="wiz" data-k="namn" value="${esc(w.namn)}"></div>
        <div class="wiz-falt"><label>Sensor</label><select data-aa="wiz" data-k="sensor">${AA.entLista(/^sensor\./, w._sok, 120).map((id) => `<option value="${esc(id)}" ${w.sensor === id ? 'selected' : ''}>${esc(AA.hass.states[id]?.attributes?.friendly_name || id)}</option>`).join('')}</select></div>
        <div class="wiz-falt"><label>Villkor</label><select data-aa="wiz" data-k="rikt"><option value="over" ${w.rikt === 'over' ? 'selected' : ''}>Över</option><option value="under" ${w.rikt === 'under' ? 'selected' : ''}>Under</option></select>
        <input type="number" step="0.1" data-aa="wiz" data-k="trsk" value="${w.trsk}"> i <input type="number" data-aa="wiz" data-k="forMin" value="${w.forMin}" min="1" style="width:72px"> min</div>
        <div class="wiz-falt"><label>Åtgärd</label><select data-aa="wiz" data-k="act"><option value="notis">Skicka notis</option><option value="brytare">Styr brytare/plugg</option></select></div>
        ${w.act === 'notis' ? `<select data-aa="wiz" data-k="actSvc">${ntf.map((s) => `<option value="${esc(s)}" ${w.actSvc === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>` : `<select data-aa="wiz" data-k="actEnt">${AA.entLista(/^(switch|light)\./, '', 80).map((id) => `<option value="${esc(id)}">${esc(id)}</option>`).join('')}</select>`}`;
    } else if (w.mall === 'effekt') {
      body = `<div class="wiz-falt"><label>Namn</label><input data-aa="wiz" data-k="namn" value="${esc(w.namn)}"></div>
        <div class="wiz-falt"><label>Effektsensor (W)</label><select data-aa="wiz" data-k="pwr">${AA.entLista(/^sensor\./, 'power', 80).map((id) => `<option value="${esc(id)}" ${w.pwr === id ? 'selected' : ''}>${esc(id)}</option>`).join('')}</select></div>
        <div class="wiz-falt"><select data-aa="wiz" data-k="rikt"><option value="over">Över</option><option value="under">Under</option></select> <input type="number" data-aa="wiz" data-k="watt" value="${w.watt}"> W · <input type="number" data-aa="wiz" data-k="forMin" value="${w.forMin}" min="1" style="width:64px"> min</div>
        <h4>Åtgärd</h4><select data-aa="wiz" data-k="act"><option value="notis">Notis</option><option value="brytare">Slå av brytare</option></select>
        ${w.act === 'brytare' ? `<select data-aa="wiz" data-k="actEnt">${AA.entLista(/^switch\./, '', 60).map((id) => `<option value="${esc(id)}">${esc(id)}</option>`).join('')}</select>` : ''}`;
    } else {
      body = `<div class="wiz-falt"><label>Namn</label><input data-aa="wiz" data-k="namn" value="${esc(w.namn)}"></div>
        <div class="wiz-falt"><label>Event</label><select data-aa="wiz" data-k="event"><option value="">—</option>${AA.entLista(/^event\./, '', 40).map((id) => `<option value="${esc(id)}" ${w.event === id ? 'selected' : ''}>${esc(id)}</option>`).join('')}</select></div>
        <div class="wiz-falt"><label>Scene (alternativ)</label><select data-aa="wiz" data-k="scene"><option value="">—</option>${AA.entLista(/^scene\./, '', 40).map((id) => `<option value="${esc(id)}" ${w.scene === id ? 'selected' : ''}>${esc(id)}</option>`).join('')}</select></div>
        <div class="wiz-ent">${chk(AA.entLista(/^(light|switch)\./, w._sok2), 'ent')}</div>
        <select data-aa="wiz" data-k="ljusAct"><option value="toggle">Växla</option><option value="on">Slå på</option><option value="off">Slå av</option></select>`;
    }
    box.innerHTML = `<h2>Skapa ny automation</h2>
      <div class="wiz-mall">${mallRad('ljus', 'Belysningsschema', 'Tänd/släck på schema')} ${mallRad('klimat', 'Temp / fukt-vakt', 'Tröskel + notis/brytare')} ${mallRad('effekt', 'Plugg / effektvakt', 'Wattvakt')} ${mallRad('knapp', 'Knapp / scenario', 'Event → lampor')}</div>
      <div class="wiz-steg">${body}</div>
      <div class="wiz-falt"><label>Kategori</label><select data-aa="wiz" data-k="kat"><option value="">—</option>${(AA.cats || []).map((c) => `<option value="${esc(c.category_id)}" ${w.kat === c.category_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="wiz-sum">${esc(AA.wizSammanfattning(w))}</div>
      <div class="btn-rad" style="margin-top:14px"><button type="button" class="btn btn-sec" data-a="wiz-stang">Avbryt</button>
      <button type="button" class="btn btn-prim" data-a="wiz-skapa">Skapa automation</button></div>`;
    bg.classList.add('syns');
    bg.setAttribute('aria-hidden', 'false');
  };
  AA.wizStang = (rot) => {
    const bg = rot?.querySelector('#aa-wizard');
    if (bg) {
      bg.classList.remove('syns');
      bg.setAttribute('aria-hidden', 'true');
    }
    AA.wiz = null;
  };
  AA.skapaFranWiz = async (cardEl) => {
    const w = AA.wiz;
    if (!w || !w.namn?.trim()) return AA.meddela('Ange ett namn');
    const configs = AA.byggWizCfg(w);
    const kat = w.kat;
    try {
      for (const cfg of configs) {
        await AA.hass.callApi('POST', `config/automation/config/${cfg.id}`, cfg);
        if (kat) {
          await AA.hass.callWS({
            type: 'config/entity_registry/update',
            entity_id: `automation.${cfg.id}`,
            categories: { automation: kat },
          });
        }
      }
      await AA.hass.callService('automation', 'reload');
      AA.cfgCache = {};
      AA._regT = 0;
      AA._sched.t = 0;
      AA.wizStang(AA.rot(cardEl));
      AA.toast('Automation skapad ✓');
      AA._forceLista = true;
      AA.patch(cardEl);
    } catch (e) {
      AA.meddela((e && e.message) || 'Kunde inte skapa');
    }
  };

  AA.parseTriggersUI = (cfg) => {
    const out = [];
    if (!cfg || !cfg.triggers) return out;
    const trs = Array.isArray(cfg.triggers) ? cfg.triggers : [cfg.triggers];
    trs.forEach((tri, idx) => {
      const plat = tri.platform || tri.trigger || '';
      if (plat === 'time' && tri.at) {
        out.push({ typ: 'time', idx, min: AAParse.parseTimeAt(tri.at), modified: false });
      } else if (plat === 'sun' && tri.event) {
        out.push({ typ: 'sun', idx, event: tri.event, min: AAParse.parseSunOffset(tri.offset || 0), modified: false });
      } else if (plat === 'numeric_state') {
        const field = tri.below != null ? 'below' : 'above';
        const val = tri[field] != null ? Number(tri[field]) : 0;
        out.push({ typ: 'numeric', idx, field, val, entity: tri.entity_id, modified: false });
      }
      if (tri.for != null && tri.for !== '') {
        out.push({
          typ: 'for',
          idx,
          sec: AAParse.parseDurationToSeconds(tri.for),
          forOrig: JSON.parse(JSON.stringify(tri.for)),
          modified: false,
        });
      }
    });
    return out;
  };

  AA.applyTriggerUI = (cfg, ui) => {
    const n = JSON.parse(JSON.stringify(cfg));
    const trs = Array.isArray(n.triggers) ? n.triggers : [n.triggers];
    ui.forEach((u) => {
      if (!u.modified) return;
      const tri = trs[u.idx];
      if (!tri) return;
      if (u.typ === 'time') tri.at = AAParse.formatTimeAt(u.min);
      if (u.typ === 'sun') tri.offset = AAParse.formatSunOffset(u.min);
      if (u.typ === 'numeric') {
        if (u.field === 'below') {
          delete tri.above;
          tri.below = u.val;
        } else {
          delete tri.below;
          tri.above = u.val;
        }
      }
      if (u.typ === 'for') tri.for = AAParse.formatDurationSeconds(u.sec, u.forOrig);
    });
    if (!Array.isArray(cfg.triggers)) n.triggers = trs[0];
    return n;
  };

  AA.walkCfgNoder = (node, fn) => {
    if (!node) return;
    if (Array.isArray(node)) node.forEach((x) => AA.walkCfgNoder(x, fn));
    else if (typeof node === 'object') {
      fn(node);
      Object.keys(node).forEach((k) => AA.walkCfgNoder(node[k], fn));
    }
  };

  AA.harMallTroskel = (cfg) => {
    let har = false;
    AA.walkCfgNoder(cfg && cfg.actions, (o) => {
      if (o.value_template && /\|\s*float\s*[<>]/i.test(String(o.value_template))) har = true;
    });
    return har;
  };

  AA.syncMallTrosklar = (cfg, entityId, field, val) => {
    if (!entityId || !cfg) return cfg;
    const n = JSON.parse(JSON.stringify(cfg));
    const ent = String(entityId).replace(/^state\./, '');
    const re = field === 'below' ? /\|\s*float\s*<\s*([\d.]+)/gi : /\|\s*float\s*>\s*([\d.]+)/gi;
    AA.walkCfgNoder(n.actions, (o) => {
      if (!o.value_template) return;
      const tpl = String(o.value_template);
      if (!tpl.includes(ent.split('.').pop()) && !tpl.includes(ent)) return;
      o.value_template = tpl.replace(re, (m, num) => m.replace(num, String(val)));
    });
    return n;
  };

  AA.sunText = (ev, min) => {
    const evN = ev === 'sunrise' ? 'soluppgång' : 'solnedgång';
    if (!min) return `Vid ${evN}`;
    const a = Math.abs(min);
    return min < 0 ? `${a} min före ${evN}` : `${a} min efter ${evN}`;
  };

  const IKON_GRUPPER = [
    ['Belysning', ['mdi:lightbulb', 'mdi:lightbulb-outline', 'mdi:floor-lamp', 'mdi:lamps', 'mdi:track-light']],
    ['Klimat & Värme', ['mdi:thermometer', 'mdi:radiator', 'mdi:fire', 'mdi:snowflake', 'mdi:fan']],
    ['Säkerhet & Larm', ['mdi:shield-home', 'mdi:alarm-light', 'mdi:lock', 'mdi:cctv', 'mdi:door']],
    ['Notiser', ['mdi:bell', 'mdi:bell-ring', 'mdi:message-alert', 'mdi:cellphone-message']],
    ['Energi', ['mdi:flash', 'mdi:solar-power', 'mdi:battery-charging', 'mdi:transmission-tower']],
    ['Städ & Hem', ['mdi:broom', 'mdi:washing-machine', 'mdi:robot-vacuum', 'mdi:flower']],
    ['Automatik', ['mdi:robot', 'mdi:gesture-tap', 'mdi:toggle-switch', 'mdi:timer', 'mdi:calendar-clock']],
  ];

  AA.uiSnap = (rot) => {
    const ae = document.activeElement;
    const snap = {
      sok: '',
      sSel: null,
      sSelEnd: null,
      expand: AA.expand || '',
      reorder: AA.reorder,
      flik: AA.flik,
      kat: AA.kat,
      modalOpen: !!rot.querySelector('#aa-ikon-modal')?.classList.contains('syns'),
      modalEid: rot.dataset.modalEid || '',
      dragEid: AA.drag?.eid || '',
      adjDraft: {},
    };
    const inp = rot.querySelector('[data-aa="sok"]');
    if (inp) {
      snap.sok = inp.value;
      if (ae === inp) {
        snap.sSel = inp.selectionStart;
        snap.sSelEnd = inp.selectionEnd;
      }
    }
    rot.querySelectorAll('[data-adj]').forEach((n) => {
      const k = n.dataset.adj;
      if (n.type === 'range') snap.adjDraft[k] = n.value;
    });
    return snap;
  };

  AA.uiRestore = (rot, snap) => {
    const inp = rot.querySelector('[data-aa="sok"]');
    if (inp && inp.value !== snap.sok) inp.value = snap.sok;
    if (snap.sSel != null && inp) {
      try {
        inp.focus();
        inp.setSelectionRange(snap.sSel, snap.sSelEnd);
      } catch (e) {}
    }
    if (snap.expand) AA.expand = snap.expand;
  };

  AA.flikarButtonsHtml = () => {
    const showPlejd = AA.harPlejd();
    return [
      ['auto', 'Automationer'],
      ...(showPlejd ? [['plejd', 'Plejd-labb']] : []),
      ['tl', 'Tidslinje'],
    ]
      .map(
        ([id, t]) =>
          `<button type="button" class="flik ${AA.aktFlik() === id ? 'på' : ''}" data-a="flik" data-v="${id}">${t}</button>`,
      )
      .join('');
  };

  AA.rittaFlikar = (rot) => {
    const nav = rot && rot.querySelector('nav.flikar');
    if (!nav) return false;
    const sig = AA.harPlejd() ? '1' : '0';
    if (nav.dataset.plejdSig === sig) return false;
    nav.dataset.plejdSig = sig;
    nav.innerHTML = AA.flikarButtonsHtml();
    return true;
  };

  AA.skal = () => {
    const flikHtml = AA.flikarButtonsHtml();
    return `<div class="aa-app aa ${AA.tema === 'mork' ? 'mork' : 'ljus'} ha-chrome-off">
      <main class="main" data-aa-main>
        <header class="hdr">
          <button type="button" class="meny" data-a="meny" aria-label="Meny">≡</button>
          <span class="hdr-t">Automationer<span class="hdr-ver">v${VER}</span></span>
          <div class="hdr-akt">
            <button type="button" class="tb" data-a="tema-pop" aria-label="Tema">${ik('mdi:palette-outline', 22)}</button>
          </div>
        </header>
        <div data-aa="hero"></div>
        <nav class="flikar">${flikHtml}</nav>
        <div data-aa="innehall"></div>
      </main>
      <div class="aa-overlays" data-aa="overlays">
        <div id="aa-toast"></div>
        <div id="aa-ikon-modal" class="modal-bg" aria-hidden="true">
          <div class="modal" role="dialog">
            <h2>Välj ikon</h2>
            <input type="search" class="ikon-sok" data-aa="ikon-sok" placeholder="Filtrera ikoner…" enterkeyhint="search">
            <div data-aa="ikon-inne"></div>
            <label style="display:block;margin-top:12px">Egen MDI<br><input type="text" data-aa="ikon-custom" placeholder="mdi:robot" style="width:100%;padding:12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--dim) 35%,transparent);background:var(--card);color:var(--tx)"></label>
            <button type="button" class="btn btn-sec" style="margin-top:12px;width:100%" data-a="modal-stang">Stäng</button>
          </div>
        </div>
        <div id="aa-tpop" class="tpop"></div>
        <div id="aa-tpanel" class="tpanel"></div>
        <div id="aa-wizard" class="modal-bg" aria-hidden="true">
          <div class="modal" role="dialog" data-aa="wiz-inne"></div>
        </div>
      </div>
    </div>`;
  };

  AA.aktFlik = () => {
    if (AA.flik === 'plejd' || AA.flik === 'tl') return AA.flik;
    return 'auto';
  };

  AA.mount = (el) => {
    const sr = el.shadowRoot;
    if (!sr) return;
    if (el._aaVer === VER && sr.querySelector('.aa-app')) return;
    el._aaVer = VER;
    sr.innerHTML = `<style>${AA.css()}</style>${AA.skal()}`;
    const rot = AA.rot(el);
    if (!rot) return;
    if (!rot._aaBound) {
      rot._aaBound = true;
      rot.addEventListener('click', (ev) => AA.klick(ev, el));
      rot.addEventListener('input', (ev) => AA.input(ev, el));
      rot.addEventListener('change', (ev) => AA.change(ev, el));
      rot.addEventListener(
        'pointerdown',
        (ev) => {
          const h = ev.target.closest('[data-a="dstart"]');
          if (!h) return;
          ev.preventDefault();
          AA.drag = { eid: h.dataset.e, y: ev.clientY, el: h.closest('[data-eid]') };
        },
        { passive: false },
      );
      window.addEventListener('pointermove', (ev) => {
        if (!AA.drag) return;
        const dy = ev.clientY - AA.drag.y;
        if (Math.abs(dy) < 36) return;
        AA.flyttaOrd(AA.drag.eid, dy > 0 ? 1 : -1);
        AA.drag.y = ev.clientY;
      });
      window.addEventListener('pointerup', () => {
        AA.drag = null;
      });
    }
  };

  AA.heroHtml = (list) => {
    const akt = list.filter((a) => a.on).length;
    const sen = AA.senastKord(list);
    const faults = AA.faultOn();
    const pc = AA.plejdConn();
    let halsa = faults.length ? `Varning: ${faults.length} fel` : 'Allt OK';
    let hklass = faults.length ? 'varn' : 'ok';
    if (pc && ['unavailable', 'unknown', 'off'].includes(pc.state)) {
      halsa = `Plejd: ${pc.state}`;
      hklass = 'varn';
    }
    return `<h1>Automationer</h1>
      <div class="st"><strong>${akt}</strong> av <strong>${list.length}</strong> aktiva</div>
      <div class="pills">
        <span class="pill">${sen ? `Senast körd: ${esc(sen.namn)} · ${AA.relTid(sen.last)}` : 'Senast körd: –'}</span>
        <span class="pill ${hklass}">Systemhälsa: ${esc(halsa)}</span>
      </div>
      <div class="hero-verk"><button type="button" class="btn btn-prim" data-a="wiz-open">+ Ny</button></div>
      <div class="sokrad">
        <label class="sokf">${ik('mdi:magnify', 20)}<input type="search" data-aa="sok" enterkeyhint="search" placeholder="Sök automation…" value="${esc(AA.sok)}"></label>
        <button type="button" class="btn-g ${AA.reorder ? 'på' : ''}" data-a="reorder">${AA.reorder ? 'Klar' : 'Redigera ordning'}</button>
      </div>`;
  };

  AA.kategorier = () => {
    const chips = [{ id: 'alla', n: 'Alla' }, { id: 'fav', n: 'Favoriter ★' }];
    (AA.cats || []).forEach((c) => chips.push({ id: c.category_id, n: c.name }));
    const harOvr = AA.automationer().some((a) => !a.cat);
    if (harOvr) chips.push({ id: 'ovrig', n: 'Övriga' });
    return chips;
  };

  AA.autoKort = (a) => {
    const exp = AA.expand === a.id;
    const ro = AA.reorder
      ? `<span class="handtag" data-a="dstart" data-e="${esc(a.id)}">⋮⋮</span><span class="ord-knappar"><button type="button" data-a="upp" data-e="${esc(a.id)}">▲</button><button type="button" data-a="ned" data-e="${esc(a.id)}">▼</button></span>`
      : '';
    const pinOn = AA.pins.includes(a.id);
    const katNamn =
      (AA.cats || []).find((c) => c.category_id === a.cat)?.name || (a.cat ? a.cat : 'Övrigt');
    return `<article class="kort auto ${AA.reorder ? 'reorder' : ''}" data-eid="${esc(a.id)}">
      <div class="auto-rad">${ro}
        <button type="button" class="ikon-btn" data-a="ikon" data-e="${esc(a.id)}" aria-label="Byt ikon">${ik(a.icon, 24)}</button>
        <div class="auto-body">
          <p class="auto-namn">${esc(a.namn)}</p>
          <div class="auto-meta"><span class="kat-pill">${esc(katNamn)}</span><span>Senast: ${AA.relTid(a.last)}</span></div>
        </div>
        <div class="auto-verk">
          <button type="button" class="pin ${pinOn ? 'på' : ''}" data-a="pin" data-e="${esc(a.id)}" aria-label="Favorit">★</button>
          <button type="button" class="swich ${a.on ? 'på' : ''}" data-a="toggle" data-e="${esc(a.id)}"><i></i></button>
        </div>
      </div>
      <button type="button" class="exp" data-a="expand" data-e="${esc(a.id)}">${exp ? '▲ Dölj justering' : '▼ Justera'}</button>
      <div class="justera" data-aa="adj" data-e="${esc(a.id)}" style="display:${exp ? 'block' : 'none'}">${exp ? '<span class="dim">Hämtar …</span>' : ''}</div>
    </article>`;
  };

  AA.listaHtml = () => {
    const chips = AA.kategorier()
      .map(
        (c) =>
          `<button type="button" class="chip ${AA.kat === c.id ? 'på' : ''}" data-a="kat" data-v="${esc(c.id)}">${esc(c.n)}</button>`,
      )
      .join('');
    const list = AA.filtrera(AA.automationer());
    return `${AA.dygnsHtml()}<div class="chips">${chips}</div>${list.map((a) => AA.autoKort(a)).join('') || '<div class="tom">Inga automationer matchar</div>'}`;
  };

  AA.tidslinjeHtml = () => {
    const list = [...AA.automationer()].sort((a, b) => {
      const ta = a.last ? new Date(a.last).getTime() : 0;
      const tb = b.last ? new Date(b.last).getTime() : 0;
      return tb - ta;
    });
    return list
      .map((a) => {
        const d = a.last ? new Date(a.last) : null;
        const tid = d ? d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }) : '–';
        return `<button type="button" class="kort tl-rad" data-a="tl-open" data-e="${esc(a.id)}">
          <span class="tl-tid">${tid}<br>${AA.relTid(a.last)}</span>
          ${ik(a.icon, 22)}
          <span style="flex:1;text-align:left"><strong>${esc(a.namn)}</strong><br><span class="kat-pill">${a.on ? 'Aktiv' : 'Av'}</span></span>
        </button>`;
      })
      .join('');
  };

  AA.plejdParamTyp = (id) => {
    const oid = (id.split('.')[1] || '').toLowerCase();
    if (/start_brightness/.test(oid)) return 'start';
    if (/minimum_brightness/.test(oid)) return 'min';
    if (/maximum_brightness/.test(oid)) return 'max';
    if (/transition_time/.test(oid)) return 'trans';
    return oid;
  };

  AA.plejdKanalIndex = (id, e, deviceEnts) => {
    const oid = (id.split('.')[1] || '').toLowerCase();
    const uk = String((e && e.unique_id) || '').toLowerCase();
    const fn = (AA.hass.states[id]?.attributes?.friendly_name || '').toLowerCase();
    const src = `${oid} ${uk} ${fn}`;
    let m = oid.match(/_(\d+)_(?:start_brightness|minimum_brightness|maximum_brightness|transition_time)/);
    if (m) return Math.max(1, parseInt(m[1], 10));
    m = oid.match(/(?:start_brightness|minimum_brightness|maximum_brightness|transition_time)_(\d+)$/);
    if (m) return Math.max(1, parseInt(m[1], 10));
    m = oid.match(/_(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 2 && n <= 9) return n;
    }
    if (/\bkanal\s*(\d+)|\bch\s*(\d+)|channel\s*(\d+)/i.test(src)) {
      const km = src.match(/\bkanal\s*(\d+)|\bch\s*(\d+)|channel\s*(\d+)/i);
      const n = +(km[1] || km[2] || km[3]);
      if (n > 0) return n;
    }
    const typ = AA.plejdParamTyp(id);
    const peers = deviceEnts
      .filter((x) => x.startsWith('number.') && AA.plejdParamTyp(x) === typ)
      .sort((a, b) => a.localeCompare(b, 'sv'));
    if (peers.length > 1) {
      const ix = peers.indexOf(id);
      if (ix >= 0) return ix + 1;
    }
    return 1;
  };

  AA.plejdGrupp = () => {
    const h = AA.hass.states;
    const reg = AA.reg || {};
    const dev = AA.dev || {};
    const byDev = {};
    const entNamn = (id) => h[id]?.attributes?.friendly_name || id;
    const perDevice = {};
    Object.keys(h).forEach((id) => {
      if (!AA.erPlejdEnt(id)) return;
      const e = reg[id] || {};
      const did = e.device_id || id;
      (perDevice[did] = perDevice[did] || []).push(id);
    });
    const ensure = (did, kanalIdx) => {
      const kanalKey = `ch${kanalIdx}`;
      if (!byDev[did]) {
        byDev[did] = { id: did, namn: dev[did]?.name_by_user || dev[did]?.name || 'Plejd-enhet', kanaler: {} };
      }
      if (!byDev[did].kanaler[kanalKey])
        byDev[did].kanaler[kanalKey] = { label: `Kanal ${kanalIdx}`, nums: [], faults: [] };
      return byDev[did].kanaler[kanalKey];
    };
    Object.keys(h).forEach((id) => {
      if (!AA.erPlejdEnt(id)) return;
      const e = reg[id] || {};
      const did = e.device_id || id;
      const devIds = perDevice[did] || [id];
      const ch = AA.plejdKanalIndex(id, e, devIds);
      if (id.startsWith('number.') && /brightness|transition_time/i.test(id)) {
        ensure(did, ch).nums.push(id);
        if (!byDev[did].namn || byDev[did].namn === 'Plejd-enhet') byDev[did].namn = dev[did]?.name_by_user || dev[did]?.name || entNamn(id);
      }
      if (id.startsWith('binary_sensor.') && id.endsWith('_fault')) {
        ensure(did, ch).faults.push(id);
      }
    });
    return Object.values(byDev)
      .filter((d) => Object.keys(d.kanaler).length)
      .map((d) => {
        d.kanaler = Object.fromEntries(
          Object.entries(d.kanaler).sort(([a], [b]) => parseInt(a.replace('ch', ''), 10) - parseInt(b.replace('ch', ''), 10)),
        );
        return d;
      });
  };

  AA.plejdLabel = (id) => {
    const n = (AA.hass.states[id]?.attributes?.friendly_name || id).toLowerCase();
    const oid = (id.split('.')[1] || '').toLowerCase();
    if (/start_brightness/.test(oid) || /\bstart\b/.test(n)) return 'Startljusstyrka';
    if (/minimum_brightness/.test(oid) || /\bminimum\b/i.test(n) || /\bmin\b|minimum/i.test(n)) return 'Min-ljusstyrka';
    if (/maximum_brightness/.test(oid) || /\bmaximum\b/i.test(n) || /\bmax\b/.test(oid)) return 'Max-ljusstyrka';
    if (/transition_time/.test(oid) || /transition|dimhast/i.test(n)) return 'Dimhastighet';
    return AA.hass.states[id]?.attributes?.friendly_name || id;
  };

  AA.plejdHtml = () => {
    const gr = AA.plejdGrupp();
    if (!gr.length) return '<div class="tom">Inga Plejd-enheter hittades</div>';
    return gr
      .map((g) => {
        const kanaler = Object.keys(g.kanaler || {})
          .sort((a, b) => parseInt(a.replace('ch', ''), 10) - parseInt(b.replace('ch', ''), 10))
          .map((k) => g.kanaler[k]);
        const kanalHtml = kanaler
          .map((ch) => {
            const faultOn = (ch.faults || []).some((fid) => AA.hass.states[fid]?.state === 'on');
            const sliders = (ch.nums || [])
              .map((nid) => {
                const v = parseFloat(AA.hass.states[nid]?.state);
                const min = AA.hass.states[nid]?.attributes?.min ?? 0;
                const max = AA.hass.states[nid]?.attributes?.max ?? 100;
                const step = AA.hass.states[nid]?.attributes?.step ?? 1;
                return `<div class="just-rad"><div class="just-lab">${esc(AA.plejdLabel(nid))}</div>
            <span class="just-read" data-aa="pval" data-e="${esc(nid)}">${isNaN(v) ? '–' : v}</span>
            <input type="range" data-a="plejd" data-e="${esc(nid)}" min="${min}" max="${max}" step="${step}" value="${isNaN(v) ? min : v}"></div>`;
              })
              .join('');
            return `<div class="plejd-kanal">${esc(ch.label)}${
              faultOn ? ' <span class="badge fel">FAULT</span>' : ' <span class="badge ok">OK</span>'
            }</div>${sliders}`;
          })
          .join('');
        const anyFault = kanaler.some((ch) => (ch.faults || []).some((fid) => AA.hass.states[fid]?.state === 'on'));
        return `<div class="kort plejd-puck"><div class="plejd-namn">${esc(g.namn)}
          <span class="badge ${anyFault ? 'fel' : 'ok'}">${anyFault ? 'FAULT' : 'OK'}</span></div>${kanalHtml}</div>`;
      })
      .join('');
  };

  AA.patchInnehall = (rot, snap) => {
    const fl = AA.aktFlik();
    const box = rot.querySelector('[data-aa="innehall"]');
    if (!box) return;
    const busy =
      snap.modalOpen ||
      (snap.expand && rot.querySelector('[data-aa="adj"] input[type=range]:active') && !AA._forceLista);
    const sig = AA.innehallSig();
    if ((!busy || AA._forceLista) && box.dataset.sig !== sig) {
      AA._forceLista = false;
      box.dataset.sig = sig;
      if (fl === 'plejd') box.innerHTML = AA.plejdHtml();
      else if (fl === 'tl') box.innerHTML = AA.tidslinjeHtml();
      else box.innerHTML = AA.listaHtml();
      if (fl === 'auto' && AA.expand) {
        const card = rot.querySelector(`[data-eid="${AA.expand.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`);
        const adj = card?.querySelector('[data-aa="adj"]');
        if (adj) {
          adj.style.display = 'block';
          if (!adj.dataset.loaded) AA.laddaAdj(adj, AA.expand);
        }
      }
    }
    rot.querySelectorAll('[data-eid]').forEach((card) => {
      const id = card.dataset.eid;
      const s = AA.hass.states[id];
      if (!s) return;
      const on = s.state === 'on';
      card.querySelectorAll('.swich').forEach((b) => b.classList.toggle('på', on));
      const meta = card.querySelector('.auto-meta span:last-child');
      if (meta) meta.textContent = `Senast: ${AA.relTid(s.attributes.last_triggered)}`;
    });
    rot.querySelectorAll('[data-aa="pval"]').forEach((n) => {
      const id = n.dataset.e;
      const v = parseFloat(AA.hass.states[id]?.state);
      if (!isNaN(v) && document.activeElement !== n.parentElement?.querySelector('input')) n.textContent = String(v);
    });
  };

  AA.patchHero = (rot, snap) => {
    const hero = rot.querySelector('[data-aa="hero"]');
    if (!hero) return;
    const list = AA.automationer();
    const sen = AA.senastKord(list);
    const akt = list.filter((a) => a.on).length;
  const hSig = akt + '|' + list.length + '|' + (sen?.last || '') + '|' + AA.reorder + '|' + AA.sok;
    if (document.activeElement?.dataset?.aa === 'sok' && hero.dataset.hSig === hSig) return;
    if (hero.dataset.hSig !== hSig) {
      hero.dataset.hSig = hSig;
      hero.className = 'hero';
      hero.innerHTML = AA.heroHtml(list);
    }
  };

  AA.patch = async (el) => {
    const rot = AA.rot(el);
    if (!rot || !AA.hass) return;
    const snap = AA.uiSnap(rot);
    const plejdFore = AA.harPlejd();
    await AA.laddaReg();
    const plejdEfter = AA.harPlejd();
    const flikarNy = AA.rittaFlikar(rot);
    if (flikarNy || plejdFore !== plejdEfter) {
      if (plejdEfter && !plejdFore) delete rot.querySelector('[data-aa="innehall"]')?.dataset.sig;
    }
    const sty = el.shadowRoot?.querySelector('style');
    if (sty) sty.textContent = AA.css();
    rot.classList.toggle('mork', AA.tema === 'mork');
    rot.classList.toggle('ljus', AA.tema !== 'mork');
    if (!snap.modalOpen && document.activeElement?.dataset?.aa !== 'sok') {
      AA.patchHero(rot, snap);
    }
    AA.patchInnehall(rot, snap);
    rot.querySelectorAll('.flik').forEach((b) => b.classList.toggle('på', b.dataset.v === AA.aktFlik()));
    if (snap.expand) {
      const adj = rot.querySelector(`[data-aa="adj"][data-e="${snap.expand}"]`);
      if (adj && !adj.dataset.loaded) AA.laddaAdj(adj, snap.expand);
    }
    AA.uiRestore(rot, snap);
    if (snap.modalOpen && snap.modalEid) AA.ikonModal(rot, snap.modalEid, true);
  };

  AA.laddaAdj = async (adj, eid) => {
    const s = AA.hass.states[eid];
    if (!s) return;
    const attrId = s.attributes.id;
    if (!attrId) {
      adj.innerHTML = '<p class="tom">Ingen konfigurations-id</p>';
      return;
    }
    adj.dataset.loaded = '1';
    let cfg = AA.cfgCache[attrId];
    if (!cfg) {
      try {
        cfg = await AA.hass.callApi('GET', `config/automation/config/${attrId}`);
        AA.cfgCache[attrId] = cfg;
      } catch (e) {
        adj.innerHTML = `<p class="tom">Kunde inte läsa config</p>`;
        return;
      }
    }
    const ui = AA.parseTriggersUI(cfg);
    const rows = ui
      .map((u, i) => {
        const key = `${eid}:${u.idx}:${u.typ}`;
        if (u.typ === 'time') {
          const hh = String(Math.floor(u.min / 60)).padStart(2, '0');
          const mm = String(u.min % 60).padStart(2, '0');
          return `<div class="just-rad"><div class="just-lab">Tidutlösare</div><div class="just-read">${hh}:${mm}</div>
            <div class="steg"><button type="button" data-a="t-m" data-k="${key}" data-d="-5">−5m</button>
            <input type="range" data-adj="${key}" data-a="adj" data-k="${key}" data-typ="time" min="0" max="1435" step="5" value="${u.min}">
            <button type="button" data-a="t-m" data-k="${key}" data-d="5">+5m</button></div></div>`;
        }
        if (u.typ === 'sun') {
          return `<div class="just-rad"><div class="just-lab">Sol (${u.event})</div><div class="just-read">${AA.sunText(u.event, u.min)}</div>
            <input type="range" data-adj="${key}" data-a="adj" data-k="${key}" data-typ="sun" data-ev="${u.event}" min="-120" max="120" step="5" value="${u.min}"></div>`;
        }
        if (u.typ === 'numeric') {
          const vmin = u.val - 50;
          const vmax = u.val + 50;
          return `<div class="just-rad"><div class="just-lab">Tröskel (${u.field})</div><div class="just-read">${u.val}</div>
            <input type="range" data-adj="${key}" data-a="adj" data-k="${key}" data-typ="numeric" data-field="${u.field}" data-ti="${u.idx}" min="${vmin}" max="${vmax}" step="1" value="${u.val}"></div>`;
        }
        if (u.typ === 'for') {
          const steg = AAParse.durationSliderStep(u.sec);
          return `<div class="just-rad"><div class="just-lab">Varaktighet (for)</div><div class="just-read">${u.sec}s</div>
            <input type="range" data-adj="${key}" data-a="adj" data-k="${key}" data-typ="for" data-ti="${u.idx}" min="0" max="3600" step="${steg}" value="${u.sec}"></div>`;
        }
        return '';
      })
      .join('');
    const arm = AA.runArm === eid;
    const mallHint =
      ui.some((u) => u.typ === 'numeric') && AA.harMallTroskel(cfg)
        ? '<p class="mall-hint">Obs: kontrollera även ev. mallvillkor i åtgärder</p>'
        : '';
    adj.innerHTML = `${rows || '<p class="dim">Inga enkla parametrar att justera här</p>'}${mallHint}
      <div class="btn-rad">
        <button type="button" class="btn btn-prim" data-a="spara" data-e="${esc(eid)}">Spara ändringar</button>
        <button type="button" class="btn ${arm ? 'btn-far' : 'btn-sec'}" data-a="run" data-e="${esc(eid)}">${arm ? 'Bekräfta körning?' : 'Kör nu'}</button>
        <button type="button" class="btn btn-sec" data-a="ha-link" data-v="/config/automation/edit/${esc(attrId)}">Öppna i HA</button>
      </div>`;
    adj._cfg = cfg;
    adj._ui = ui;
  };

  AA.sparaAdj = async (eid, adj) => {
    const s = AA.hass.states[eid];
    const attrId = s?.attributes?.id;
    if (!attrId || !adj._cfg) return;
    let cfg = AA.applyTriggerUI(adj._cfg, adj._ui || []);
    (adj._ui || [])
      .filter((u) => u.modified && u.typ === 'numeric' && u.entity)
      .forEach((u) => {
        cfg = AA.syncMallTrosklar(cfg, u.entity, u.field, u.val);
      });
    try {
      await AA.hass.callApi('POST', `config/automation/config/${attrId}`, cfg);
      await AA.hass.callService('automation', 'reload');
      AA.cfgCache[attrId] = cfg;
      adj._cfg = cfg;
      AA.toast('Sparat i Home Assistant ✓');
    } catch (e) {
      AA.meddela((e && e.message) || 'Kunde inte spara');
    }
  };

  AA.ikonModal = (rot, eid, onlyShow) => {
    const bg = rot.querySelector('#aa-ikon-modal');
    if (!bg) return;
    rot.dataset.modalEid = eid;
    const reg = AA.reg?.[eid] || {};
    const filt = (rot._ikonFilt || '').toLowerCase();
    const inne = bg.querySelector('[data-aa="ikon-inne"]');
    inne.innerHTML = IKON_GRUPPER.map(([tit, ikoner]) => {
      const vis = ikoner.filter((ic) => !filt || ic.toLowerCase().includes(filt));
      if (!vis.length) return '';
      return `<div class="ikon-grupp"><h3>${tit}</h3><div class="ikon-rut">${vis
        .map(
          (ic) =>
            `<button type="button" data-a="ikon-val" data-e="${esc(eid)}" data-i="${esc(ic)}">${ik(ic, 22)}</button>`,
        )
        .join('')}</div></div>`;
    }).join('');
    const cust = bg.querySelector('[data-aa="ikon-custom"]');
    if (cust && document.activeElement !== cust) cust.value = reg.icon || '';
    bg.classList.toggle('syns', !!(eid || onlyShow));
    bg.setAttribute('aria-hidden', bg.classList.contains('syns') ? 'false' : 'true');
  };

  AA.stangIkonModal = (rot) => {
    const bg = rot?.querySelector('#aa-ikon-modal');
    if (bg) {
      bg.classList.remove('syns');
      bg.setAttribute('aria-hidden', 'true');
    }
    if (rot) rot.dataset.modalEid = '';
  };

  AA.navTillAutomation = async (cardEl, id) => {
    const rot = AA.rot(cardEl);
    if (!rot || !id) return;
    AA.flik = 'auto';
    minne('flik', 'auto');
    rot.querySelectorAll('[data-aa="adj"]').forEach((adj) => {
      adj.style.display = 'none';
      delete adj.dataset.loaded;
    });
    AA.expand = id;
    AA._forceLista = true;
    AA.flushLista(rot);
    await AA.patch(cardEl);
    requestAnimationFrame(() => {
      rot.querySelectorAll('.flik').forEach((b) => b.classList.toggle('på', b.dataset.v === 'auto'));
      const card = rot.querySelector(`[data-eid="${id}"]`);
      const adj = card?.querySelector('[data-aa="adj"]');
      if (adj) {
        adj.style.display = 'block';
        delete adj.dataset.loaded;
        AA.laddaAdj(adj, id);
      }
      card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  AA.flyttaOrd = (eid, dir) => {
    const list = AA.automationer().map((a) => a.id);
    const i = list.indexOf(eid);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const o = [...list];
    const t = o[i];
    o[i] = o[j];
    o[j] = t;
    AA.order = o;
    minne('order', JSON.stringify(o));
    AA._forceLista = true;
    [...AA.kort].forEach((el) => {
      const r = AA.rot(el);
      if (r) AA.flushLista(r);
      AA.patch(el);
    });
  };

  AA.klick = (ev, cardEl) => {
    const rot = AA.rot(cardEl);
    if (ev.target.id === 'aa-ikon-modal') {
      AA.stangIkonModal(rot);
      return;
    }
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    if (a === 'meny') {
      ev.stopPropagation();
      AA.hameny(cardEl.shadowRoot || cardEl);
      return;
    }
    if (a === 'tema-pop') {
      AA.temaPanel(rot);
      return;
    }
    if (a === 'hem-link') {
      const url = AA.vars._hem_url || '/hem-aura2';
      history.pushState(null, '', url);
      window.dispatchEvent(new Event('location-changed'));
      return;
    }
    if (a === 'ha-link') {
      const url = t.dataset.v || t.getAttribute('href');
      if (url) {
        history.pushState(null, '', url);
        window.dispatchEvent(new Event('location-changed'));
      }
      return;
    }
    if (a === 'wiz-open') {
      AA.laddaReg().then(() => {
        AA.wiz = AA.defaultWiz();
        AA.wizRita(rot);
      });
      return;
    }
    if (a === 'wiz-stang') {
      AA.wizStang(rot);
      return;
    }
    if (ev.target.id === 'aa-wizard') {
      AA.wizStang(rot);
      return;
    }
    if (a === 'wiz-mall') {
      if (AA.wiz) AA.wiz.mall = t.dataset.v;
      AA.wizRita(rot);
      return;
    }
    if (a === 'wiz-skapa') {
      AA.skapaFranWiz(cardEl);
      return;
    }
    if (a === 'wiz-chk') {
      const id = t.dataset.e;
      if (!AA.wiz) AA.wiz = AA.defaultWiz();
      const set = new Set(AA.wiz.ent || []);
      if (t.checked) set.add(id);
      else set.delete(id);
      AA.wiz.ent = [...set];
      const sum = rot.querySelector('.wiz-sum');
      if (sum) sum.textContent = AA.wizSammanfattning(AA.wiz);
      return;
    }
    if (a === 'dygns-toggle') {
      AA.dygnsOppen = !AA.dygnsOppen;
      minne('dygns', AA.dygnsOppen ? '1' : '0');
      AA._forceLista = true;
      AA.flushLista(rot);
      AA.patch(cardEl);
      return;
    }
    if (a === 'dygns-open') {
      AA.navTillAutomation(cardEl, t.dataset.e);
      return;
    }
    if (a === 'modal-stang') {
      AA.stangIkonModal(rot);
      return;
    }
    if (a === 'flik') {
      AA.flik = t.dataset.v;
      minne('flik', AA.flik);
      const box = rot.querySelector('[data-aa="innehall"]');
      if (box) box.dataset.sig = '';
      AA.patch(cardEl);
      return;
    }
    if (a === 'kat') {
      AA.kat = t.dataset.v;
      minne('kat', AA.kat);
      rot.querySelector('[data-aa="innehall"]').dataset.sig = '';
      AA.patch(cardEl);
      return;
    }
    if (a === 'reorder') {
      AA.reorder = !AA.reorder;
      minne('reorder', AA.reorder ? '1' : '0');
      rot.querySelector('[data-aa="innehall"]').dataset.sig = '';
      AA.patch(cardEl);
      return;
    }
    if (a === 'toggle') {
      ev.stopPropagation();
      const id = t.dataset.e;
      const on = AA.hass.states[id]?.state === 'on';
      AA.hass.callService('automation', on ? 'turn_off' : 'turn_on', { entity_id: id });
      return;
    }
    if (a === 'pin') {
      const id = t.dataset.e;
      const i = AA.pins.indexOf(id);
      if (i >= 0) AA.pins.splice(i, 1);
      else AA.pins.push(id);
      minne('pins', JSON.stringify(AA.pins));
      AA._forceLista = true;
      AA.flushLista(rot);
      AA.patch(cardEl);
      return;
    }
    if (a === 'tl-open') {
      ev.preventDefault();
      AA.navTillAutomation(cardEl, t.dataset.e);
      return;
    }
    if (a === 'expand') {
      const id = t.dataset.e;
      AA.expand = AA.expand === id ? '' : id;
      AA._forceLista = true;
      AA.flushLista(rot);
      const card = rot.querySelector(`[data-eid="${id}"]`);
      const adj = card?.querySelector('[data-aa="adj"]');
      if (adj) {
        adj.style.display = AA.expand === id ? 'block' : 'none';
        if (AA.expand === id) {
          delete adj.dataset.loaded;
          AA.laddaAdj(adj, id);
        }
      }
      AA.patch(cardEl);
      return;
    }
    if (a === 'ikon') {
      AA.ikonModal(rot, t.dataset.e);
      return;
    }
    if (a === 'ikon-val') {
      const icon = t.dataset.i;
      AA.hass
        .callWS({ type: 'config/entity_registry/update', entity_id: t.dataset.e, icon })
        .then(() => {
          AA._regT = 0;
          AA.toast('Ikon uppdaterad ✓');
          AA.stangIkonModal(rot);
          AA.patch(cardEl);
        })
        .catch((e) => AA.meddela(e.message));
      return;
    }
    if (a === 'spara') {
      const adj = rot.querySelector(`[data-aa="adj"][data-e="${t.dataset.e}"]`);
      AA.sparaAdj(t.dataset.e, adj);
      return;
    }
    if (a === 'run') {
      const id = t.dataset.e;
      const auto = AA.automationer().find((x) => x.id === id);
      if (AA.sakerhetNyckel(auto?.namn || '', id)) {
        if (AA.runArm !== id) {
          AA.runArm = id;
          AA._forceLista = true;
          AA.flushLista(rot);
          const adj = rot.querySelector(`[data-aa="adj"][data-e="${id}"]`);
          if (adj) {
            delete adj.dataset.loaded;
            AA.laddaAdj(adj, id);
          } else AA.patch(cardEl);
          return;
        }
        AA.runArm = null;
      }
      AA.hass.callService('automation', 'trigger', { entity_id: id, skip_condition: false });
      AA.toast('Automation körd');
      return;
    }
    if (a === 'upp') AA.flyttaOrd(t.dataset.e, -1);
    if (a === 'ned') AA.flyttaOrd(t.dataset.e, 1);
    if (a === 't-m') {
      const adj = t.closest('.justera');
      const inp = adj?.querySelector(`[data-k="${t.dataset.k}"]`);
      if (inp) {
        inp.value = klamp(+inp.value + +t.dataset.d, +inp.min, +inp.max);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  };

  AA.input = (ev, cardEl) => {
    const t = ev.target;
    const rot = AA.rot(cardEl);
    if (t.dataset?.aa === 'sok') {
      AA.sok = t.value;
      minne('sok', AA.sok);
      clearTimeout(AA._sokT);
      AA._sokT = setTimeout(() => {
        rot.querySelector('[data-aa="innehall"]').dataset.sig = '';
        AA.patch(cardEl);
      }, 280);
      return;
    }
    if (t.dataset?.a === 'adj') {
      const adj = t.closest('[data-aa="adj"]');
      if (!adj || !adj._ui) return;
      const val = +t.value;
      const k = t.dataset.k;
      const part = adj._ui.find((u, i) => `${adj.dataset.e}:${u.idx}:${u.typ}` === k);
      if (!part) return;
      if (part.typ === 'time') {
        part.min = val;
        part.modified = true;
      }
      if (part.typ === 'sun') {
        part.min = val;
        part.modified = true;
      }
      if (part.typ === 'numeric') {
        part.val = val;
        part.modified = true;
      }
      if (part.typ === 'for') {
        part.sec = val;
        part.modified = true;
        t.step = String(AAParse.durationSliderStep(val));
      }
      const read = t.closest('.just-rad')?.querySelector('.just-read');
      if (read) {
        if (part.typ === 'time') read.textContent = `${String(Math.floor(val / 60)).padStart(2, '0')}:${String(val % 60).padStart(2, '0')}`;
        if (part.typ === 'sun') read.textContent = AA.sunText(t.dataset.ev || part.event, val);
        if (part.typ === 'numeric') read.textContent = String(val);
        if (part.typ === 'for') read.textContent = `${val}s`;
      }
    }
    if (t.dataset?.a === 'plejd') {
      const pv = rot.querySelector(`[data-aa="pval"][data-e="${t.dataset.e}"]`);
      if (pv) pv.textContent = t.value;
    }
    if (t.dataset?.aa === 'wiz' && AA.wiz) {
      AA.wiz[t.dataset.k] = t.value;
      const sum = rot?.querySelector('.wiz-sum');
      if (sum) sum.textContent = AA.wizSammanfattning(AA.wiz);
    }
    if (t.dataset?.aa === 'wiz-sok' && AA.wiz) {
      AA.wiz._sok = t.value;
      clearTimeout(AA._wizSokT);
      AA._wizSokT = setTimeout(() => AA.wizRita(rot), 200);
    }
  };

  AA.change = (ev, cardEl) => {
    const t = ev.target;
    const rot = AA.rot(cardEl);
    if (t.dataset?.aa === 'wiz' && AA.wiz) {
      AA.wiz[t.dataset.k] = t.value;
      const sum = rot?.querySelector('.wiz-sum');
      if (sum) sum.textContent = AA.wizSammanfattning(AA.wiz);
      if (['startTyp', 'slutTyp', 'act', 'mall'].includes(t.dataset.k)) AA.wizRita(rot);
      return;
    }
    if (t.dataset?.aa === 'wiz-sok' && AA.wiz) {
      AA.wiz._sok = t.value;
      AA.wizRita(rot);
      return;
    }
    if (t.dataset?.a === 'plejd') {
      AA.hass.callService('number', 'set_value', { entity_id: t.dataset.e, value: +t.value });
      AA.toast('Sparat ✓');
    }
    if (t.dataset?.aa === 'ikon-sok') {
      const rot = AA.rot(cardEl);
      if (rot) {
        rot._ikonFilt = t.value;
        const eid = rot.dataset.modalEid;
        if (eid) AA.ikonModal(rot, eid, true);
      }
      return;
    }
    if (t.dataset?.aa === 'ikon-custom') {
      const rot = AA.rot(cardEl);
      const eid = rot?.dataset.modalEid;
      if (eid && t.value.trim().startsWith('mdi:')) {
        AA.hass
          .callWS({ type: 'config/entity_registry/update', entity_id: eid, icon: t.value.trim() })
          .then(() => {
            AA.toast('Ikon uppdaterad ✓');
            AA._regT = 0;
            AA.patch(cardEl);
          });
      }
    }
  };

  AA.temaPanel = (rot) => {
    if (!rot) return;
    const pop = rot.querySelector('#aa-tpop');
    const pan = rot.querySelector('#aa-tpanel');
    if (!pop || !pan) return;
    const stang = () => {
      pop.classList.remove('syns');
      pan.classList.remove('syns');
    };
    pop.onclick = stang;
    pan.innerHTML = `<h2 style="margin:0 0 12px">Utseende</h2>
      <div class="tema-rad">
        <button type="button" data-a="tema" data-v="ljus" style="background:var(--card)">Ljust</button>
        <button type="button" data-a="tema" data-v="mork" style="background:#12141A;color:#fff">Mörkt</button>
      </div>
      <p style="font-size:12px;color:var(--dim);margin:0 0 8px">Accent</p>
      <div class="acc-rut">${Object.entries(ACCENTS)
        .map(
          ([k, v]) =>
            `<button type="button" data-a="accent" data-v="${k}" style="background:${v.acc};color:#fff" class="${AA.accent === k ? 'på' : ''}">${v.n}</button>`,
        )
        .join('')}</div>
      <button type="button" class="hem-rad" data-a="hem-link">Tillbaka till Hem <span>→</span></button>`;
    pan.querySelectorAll('[data-a]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (btn.dataset.a === 'tema') AA.tema = btn.dataset.v;
        if (btn.dataset.a === 'accent') AA.accent = btn.dataset.v;
        minne('tema', AA.tema);
        minne('accent', AA.accent);
        AA.sharedThemeWrite(AA.tema, AA.accent);
        stang();
        [...AA.kort].forEach((el) => AA.patch(el));
      };
    });
    pan.onclick = (ev) => ev.stopPropagation();
    pop.classList.add('syns');
    pan.classList.add('syns');
  };

  AA._cleanup = () => {
    try {
      AA.haChrome._mo?.disconnect();
    } catch (e) {}
  };

  AA.render = function (el, hass, vars) {
    AA.hass = hass;
    AA.vars = vars || {};
    AA.kort.add(el);
    AA.haChrome.init();
    AA.mount(el);
    clearTimeout(el._aaT);
    el._aaT = setTimeout(() => {
      AA.patch(el);
      AA.haChrome.sync();
    }, 0);
  };
}
