'use strict';
/* State, versions, battery, files, sound and icons. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mk(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

/* An original pretend system. fam selects the look. Oldest is last. */
const OS = 'Lumen OS';
const VERSIONS = [
  { id: '26', name: 'Lumen OS 26 Lagoon', year: 2025, fam: 'glass', build: '26A412', wall: 'lagoon', note: 'Liquid glass that bends the wallpaper behind it.' },
  { id: '15', name: 'Lumen OS 15 Canyon', year: 2020, fam: 'flat', build: '15C88', wall: 'canyon', note: 'Frosted panels and round corners.' },
  { id: '12', name: 'Lumen OS 12 Orchard', year: 2014, fam: 'thin', build: '12F30', wall: 'orchard', note: 'Flat, bright and very thin.' },
  { id: '10', name: 'Lumen OS 10 Glacier', year: 2009, fam: 'metal', build: '10K549', wall: 'glacier', note: 'Brushed metal and a shelf for a dock.' },
  { id: '7', name: 'Lumen OS 7 Bubble', year: 2001, fam: 'gel', build: '7B21', wall: 'bubble', note: 'Shiny gel buttons and pinstripes.' },
  { id: '4', name: 'Lumen OS 4 Pewter', year: 1997, fam: 'plat', build: '4.0', wall: 'weave', note: 'Grey ridges everywhere.' },
  { id: '1', name: 'Lumen OS 1', year: 1984, fam: 'pixel', build: '1.0', wall: 'dither', note: 'Black, white and nothing else.' }
];
const DEFAULT_FILES = () => {
  const now = Date.now(), f = (id, parent, name, type, data = '') => ({ id, parent, name, type, data, t: now });
  return [
    f('c', '', 'Pocket Disk', 'dir'), f('desktop', 'c', 'Desktop', 'dir'), f('documents', 'c', 'Documents', 'dir'),
    f('downloads', 'c', 'Downloads', 'dir'), f('pictures', 'c', 'Pictures', 'dir'), f('windows', 'c', 'System', 'dir'),
    f('sys32', 'windows', 'Core', 'dir'), f('k32', 'sys32', 'kernel', 'dll'), f('nt', 'sys32', 'launcher', 'dll'),
    f('hal', 'sys32', 'drivers', 'dll'), f('bin', '', 'Bin', 'dir'),
    f('lab', 'desktop', 'Virus Lab', 'dir'),
    f('readme', 'desktop', 'READ ME.txt', 'txt', 'WELCOME TO POCKET BOOK\n\n- Tap an icon to select it, tap again to open it.\n- Hold your finger on something to right-click it.\n- Slide along the dock to magnify it.\n- The drop in the top corner has Activity, Software Update and Shut Down.\n- Software Update changes your Lumen OS version, all the way back to 1.\n- The Virus Lab folder is full of viruses. They are pretend and only affect this pretend computer.\n\nGot a virus? End it in Activity, or scan with Guardian.'),
    f('todo', 'documents', 'todo.txt', 'txt', '1. Do not delete the Core folder\n2. Do NOT delete the Core folder\n3. ok maybe just once'),
    ...['idiot', 'memz', 'cry', 'love', 'bonzi', 'blaster', 'cascade', 'popups'].map(v => f('v_' + v, 'lab', { idiot: 'YouAreAnIdiot.app', memz: 'MEMZ.app', cry: 'WannaCry.app', love: 'Love Letter.app', bonzi: 'PesterPal.app', blaster: 'Countdown.app', cascade: 'Gravity.app', popups: 'Free RAM.app' }[v], 'exe', v))
  ];
};
const KEY = 'pocketbook';
const FRESH = () => ({ ver: '26', user: 'Player', wall: {}, dark: false, accent: '#0a7aff', vol: 60, bright: 100, night: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, files: DEFAULT_FILES(), ach: {}, seen: { '26': 1 }, brick: '', tip: 0 });
let S;
try {
  const kept = localStorage.getItem(KEY); S = Object.assign(FRESH(), JSON.parse(kept || '{}'));
  const old = !kept && JSON.parse(localStorage.getItem('pocketpc11') || 'null');   // bring notes and drawings over from the earlier game
  if (old) { ['user', 'vol', 'bright', 'calm', 'dark'].forEach(k => { if (k in old) S[k] = old[k]; }); S.files.push(...(old.files || []).filter(f => /^f/.test(f.id) && f.type !== 'exe')); }
} catch { S = FRESH(); }
if (!VERSIONS.some(v => v.id === S.ver)) S.ver = '26';
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
const V = () => VERSIONS.find(v => v.id === S.ver);
const age = id => VERSIONS.findIndex(v => v.id === id);          // 0 = newest
const olderThan = id => age(S.ver) > age(id);

/* ---------- Battery ----------
   level is null until something real reports it: we never invent a number.
   1. iPhone app: Swift calls NativeBattery(level, charging).
   2. Browsers with the Battery Status API (Android and desktop Chrome).
   3. iPhone Safari has no such API: a Shortcut can open ?battery=NN. */
const Battery = {
  level: null, charging: false, source: 'none', at: 0,
  set(level, charging, source) {
    level = Number(level);
    if (!Number.isFinite(level) || level < 0) return;
    const was = { l: this.level, c: this.charging, s: this.source };
    this.level = Math.round(clamp(level, 0, 100)); this.charging = !!charging; this.source = source; this.at = Date.now();
    dispatchEvent(new CustomEvent('battery', { detail: was }));
  },
  text() { return this.level === null ? '--%' : this.level + '%'; },
  about() {
    if (this.source === 'app') return 'Live from this iPhone';
    if (this.source === 'web') return 'Live from this device';
    if (this.source === 'link') return 'Sent by your Shortcut at ' + new Date(this.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return 'Safari does not let web pages read the battery. Use the iPhone app or the Shortcut.';
  },
  icon() {
    const l = this.level, w = l === null ? 0 : 15 * l / 100, col = this.charging ? '#3fb950' : l !== null && l <= 20 ? '#e5484d' : 'currentColor';
    return `<svg class="bat" viewBox="0 0 24 14" aria-hidden="true"><rect x=".7" y="1.7" width="19" height="10.6" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M21.2 5v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="2.7" y="3.7" width="${w}" height="6.6" rx="1" fill="${col}"/>${this.charging ? '<path d="M11.5 0 7 7.6h3.2L9 14l5-8h-3.4z" fill="currentColor" stroke="var(--batbg,#fff)" stroke-width=".7"/>' : ''}${l === null ? '<text x="10.2" y="10.4" font-size="9" text-anchor="middle" fill="currentColor">?</text>' : ''}</svg>`;
  },
  init() {
    window.NativeBattery = (l, c) => this.set(l, c, 'app');
    const native = window.webkit?.messageHandlers?.battery;
    if (native) { native.postMessage('ready'); return; }
    if (navigator.getBattery) {
      navigator.getBattery().then(b => {
        const up = () => this.set(b.level * 100, b.charging, 'web');
        b.addEventListener('levelchange', up); b.addEventListener('chargingchange', up); up();
      }).catch(() => {});
    }
    const q = new URLSearchParams(location.search);
    if (q.has('battery')) {
      let n = parseFloat(q.get('battery'));
      const c = /^(1|true|yes|charging)$/i.test(q.get('charging') || '');
      this.set(n, c, 'link');
    }
  }
};

/* ---------- Files ---------- */
const FS = {
  get: id => S.files.find(f => f.id === id),
  kids: id => S.files.filter(f => f.parent === id).sort((a, b) => (b.type === 'dir') - (a.type === 'dir') || a.name.localeCompare(b.name)),
  path(id) { const p = []; let f = this.get(id); while (f) { p.unshift(f.id === 'c' ? '' : f.name); f = this.get(f.parent); } return p.join('/') || '/'; },
  uniq(parent, name) {
    const has = n => S.files.some(f => f.parent === parent && f.name.toLowerCase() === n.toLowerCase());
    if (!has(name)) return name;
    const dot = name.lastIndexOf('.'), a = dot > 0 ? name.slice(0, dot) : name, b = dot > 0 ? name.slice(dot) : '';
    let i = 2; while (has(`${a} (${i})${b}`)) i++; return `${a} (${i})${b}`;
  },
  add(parent, name, type, data = '') {
    const f = { id: 'f' + Date.now().toString(36) + rnd(1e6).toString(36), parent, name: this.uniq(parent, name), type, data, t: Date.now() };
    S.files.push(f);
    if (!save()) { S.files.pop(); save(); return null; }
    this.changed(); return f;
  },
  fixed: id => ['c', 'desktop', 'documents', 'downloads', 'pictures', 'windows', 'bin'].includes(id),
  trash(id) { const f = this.get(id); if (!f || this.fixed(id)) return false; f.from = f.parent; f.name = this.uniq('bin', f.name); f.parent = 'bin'; save(); this.changed(); return true; },
  restore(id) { const f = this.get(id); const to = this.get(f.from) ? f.from : 'desktop'; f.name = this.uniq(to, f.name); f.parent = to; save(); this.changed(); },
  purge(id) { this.kids(id).forEach(k => this.purge(k.id)); if (id !== 'bin') S.files = S.files.filter(f => f.id !== id); save(); },
  changed() { dispatchEvent(new Event('files')); }
};

/* ---------- Sound: every tune is synthesised here ---------- */
const Snd = {
  ctx: null,
  wake() { try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state !== 'running') this.ctx.resume(); } catch {} },
  tone(f, at = 0, len = .2, type = 'sine', g = .2) {
    if (!this.ctx || this.ctx.state !== 'running' || !S.vol) return;
    const c = this.ctx, o = c.createOscillator(), v = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * S.vol / 100, t + .015); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(v).connect(c.destination); o.start(t); o.stop(t + len + .05);
  },
  play(n) {
    const seq = (a, step, len, type, g) => a.forEach((f, i) => f && this.tone(f, i * step, len, type, g));
    ({
      
      bye: () => seq([659, 494, 392, 330], .13, .5, 'sine', .12),
      ding: () => seq([880, 1175], .07, .35, 'sine', .14),
      error: () => olderThan('7') ? seq([233], .1, .3, 'square', .06) : seq([392, 311], .09, .35, 'triangle', .18),
      ok: () => seq([660, 880, 1320], .08, .3, 'sine', .12),
      plug: () => seq([523, 784], .1, .4, 'sine', .15),
      tick: () => this.tone(1200, 0, .03, 'square', .03),
      boom: () => { this.tone(90, 0, .6, 'sawtooth', .25); this.tone(60, .05, .8, 'square', .15); }
    }[n] || (() => {}))();
  },
  /* Looping instrumental: lead, harmony, bass, drums and a "laughing" synth. No voice.
     Notes are queued on the audio clock, so the beat stays steady when the game is busy.
     Returns { stop, step } and calls onBeat on every beat, with or without sound. */
  song(onBeat) {
    const STEP = .15, LOOP = 64, hz = m => 440 * 2 ** ((m - 69) / 12);
    const A = [72, 72, 74, 76, 72, 0, 79, 77, 76, 74, 76, 74, 72, 0, 0, 0], B = [76, 76, 77, 79, 76, 0, 84, 81, 79, 77, 76, 74, 72, 0, 79, 0];
    const lead = [...A, ...B, ...A], bass = [48, 55, 45, 52, 41, 48, 43, 55];
    let out = null, noise = null, next = 0, i = 0, beat = 0, from = 0;
    const note = (f, t, len, type, g, to) => {
      const o = this.ctx.createOscillator(), v = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .008); v.gain.setValueAtTime(g * .8, t + len * .6); v.gain.linearRampToValueAtTime(0, t + len); o.connect(v).connect(out); o.start(t); o.stop(t + len + .02);
    };
    const hit = (t, len, g, freq) => { const n = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), v = this.ctx.createGain(); n.buffer = noise; f.type = 'highpass'; f.frequency.value = freq; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + len); n.connect(f).connect(v).connect(out); n.start(t); n.stop(t + len); };
    const play = (n, t) => {
      const m = lead[n];
      if (m) { note(hz(m), t, STEP * .9, 'square', .13); note(hz(m) * 1.006, t, STEP * .9, 'square', .06); note(hz(m - 12), t, STEP * .85, 'triangle', .12); }
      if (n >= 48 && n < 60 && n % 6 < 5) { const f = hz(84 - (n - 48) * 1.5); note(f, t, STEP * .7, 'sawtooth', .13, f * .72); }
      if (n % 2 === 0) note(hz(bass[(n >> 3) % 8] + (n % 4 ? 12 : 0)), t, STEP * 1.5, 'triangle', .26);
      if (n % 4 === 0) note(150, t, .13, 'sine', .42, 45);
      if (n % 8 === 4) hit(t, .13, .2, 1400);
      hit(t, .035, n % 2 ? .035 : .06, 7000);
    };
    const tick = () => {
      const c = this.ctx, on = c && c.state === 'running';
      if (on && !out) {
        out = c.createGain(); const lim = c.createDynamicsCompressor(); out.connect(lim).connect(c.destination); out.lim = lim;
        noise = c.createBuffer(1, c.sampleRate / 4, c.sampleRate); const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
        next = from = c.currentTime + .05; beat = 0;
      }
      if (on) {
        out.gain.value = S.vol / 100 * .8;
        if (next < c.currentTime) { next = c.currentTime + .02; }
        while (next < c.currentTime + .25) { play(i % LOOP, next); i++; next += STEP; }
      }
      const now = Math.floor((on ? c.currentTime - from : performance.now() / 1000) / (STEP * 4));
      if (now !== beat) { beat = now; onBeat?.(beat); }
    };
    tick(); const t = setInterval(tick, 40);
    return { stop() { clearInterval(t); if (out) { out.gain.value = 0; out.disconnect(); out.lim.disconnect(); } } };
  },
  /* Our own startup chime: a deep swell, a warm rolled chord, then bells and a room echo. */
  due: false,
  chime() {
    this.wake(); setTimeout(() => {
      const c = this.ctx; if (!c || c.state !== 'running') { this.due = true; return; } this.due = false; if (!S.vol) return;
      const t = c.currentTime + .03, out = c.createGain(), lim = c.createDynamicsCompressor(), room = c.createConvolver(), wet = c.createGain(), ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
      room.buffer = ir; out.gain.value = S.vol / 100 * 2.4; wet.gain.value = .3; out.connect(lim); out.connect(room).connect(wet).connect(lim); lim.connect(c.destination);
      const old = olderThan('7'), v = (f, at, len, g, type, atk) => [-1, 1].forEach(k => {
        const o = c.createOscillator(), e = c.createGain(), lp = c.createBiquadFilter(), pan = c.createStereoPanner(); o.type = type; o.frequency.value = f; o.detune.value = k * 5; pan.pan.value = k * .5;
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, t + at); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + at + len);
        e.gain.setValueAtTime(.0001, t + at); e.gain.exponentialRampToValueAtTime(g, t + at + atk); e.gain.exponentialRampToValueAtTime(.0001, t + at + len); o.connect(lp).connect(e).connect(pan).connect(out); o.start(t + at); o.stop(t + at + len + .1);
      });
      if (old) return [294, 440, 587].forEach((f, i) => v(f, i * .09, .7, .07, 'square', .01));
      v(73.4, 0, 3.4, .2, 'sine', .09);                                                              // low D
      [146.8, 220, 329.6, 370, 440, 659.3].forEach((f, i) => v(f, .05 + i * .045, 3.2, .085, 'sawtooth', .05));   // rolled D add 9
      [1174.7, 1760, 1318.5].forEach((f, i) => v(f, .5 + i * .17, 1.8, .022, 'sine', .01));           // bells
    }, 90);
  },
  say(text, pitch = 1, rate = 1) {
    try { if (!S.vol || !window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(text); u.pitch = pitch; u.rate = rate; u.volume = S.vol / 100; u.lang = 'en-US'; speechSynthesis.speak(u); } catch {}
  },
  hush() { try { speechSynthesis.cancel(); } catch {} }
};
addEventListener('pointerup', () => { Snd.wake(); if (Snd.due) Snd.chime(); }, true);

/* ---------- Icons ---------- */
const svg = (b, vb = '0 0 48 48') => `<svg viewBox="${vb}" aria-hidden="true">${b}</svg>`;
const page = '<path d="M11 4h19l9 9v29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#f7f9fb" stroke="#9aa7b4"/><path d="M30 4v9h9z" fill="#c8d3de"/>';
const ICON = {
  folder: svg('<path d="M4 11a3 3 0 0 1 3-3h11l5 5h18a3 3 0 0 1 3 3v6H4z" fill="#e8a317"/><rect x="4" y="16" width="40" height="25" rx="3" fill="#ffd25e"/><path d="M4 36h40v2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#f3b93a"/>'),
  explorer: svg('<path d="M4 11a3 3 0 0 1 3-3h11l5 5h18a3 3 0 0 1 3 3v6H4z" fill="#e8a317"/><rect x="4" y="16" width="40" height="25" rx="3" fill="#ffd25e"/><path d="M12 41v-7a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v7h-6v-5H18v5z" fill="#1a86d9"/>'),
  pc: svg('<rect x="4" y="7" width="40" height="27" rx="3" fill="#4a5a6a"/><rect x="7" y="10" width="34" height="21" rx="1" fill="#2aa5ea"/><path d="M7 31V20L28 10h13v3z" fill="#7fd0fa" opacity=".6"/><path d="M20 34h8l2 6H18z" fill="#8c9aa8"/><rect x="13" y="39" width="22" height="3" rx="1.5" fill="#667584"/>'),
  bin: svg('<path d="M10 12h28l-4 31a2 2 0 0 1-2 1H16a2 2 0 0 1-2-1z" fill="#dcebf5" stroke="#8aa5b8" stroke-width="1.5"/><path d="M8 8h32v5H8z" fill="#bcd3e2" stroke="#8aa5b8" stroke-width="1.5"/><path d="m24 19 5 8h-3v0h-4v0h-3zM18 30l3 6h-6zM30 30l3 6h-6z" fill="#1a86d9"/>'),
  edge: svg('<circle cx="24" cy="24" r="13" fill="#ffd27a"/><path d="M12 21c8 3 16 2 24-3M14 30c7 2 14 1 20-3" stroke="#f08a4b" stroke-width="3" fill="none"/><path d="M12 29C2 36 2 41 10 39c9-2 22-11 29-20 5-7 3-10-5-7" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>'),
  notepad: svg('<rect x="8" y="6" width="32" height="38" rx="3" fill="#eaf5fc" stroke="#6fa9cc"/><path d="M8 9a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v5H8z" fill="#3c9bd6"/><path d="M14 21h20M14 27h20M14 33h13" stroke="#7a94a6" stroke-width="2"/><path d="M15 3v7M24 3v7M33 3v7" stroke="#54616c" stroke-width="2.4" stroke-linecap="round"/>'),
  calc: svg('<rect x="8" y="4" width="32" height="40" rx="4" fill="#44505c"/><rect x="12" y="8" width="24" height="9" rx="1.5" fill="#bfe6fb"/><g fill="#dfe5ea"><rect x="12" y="21" width="6" height="5" rx="1"/><rect x="21" y="21" width="6" height="5" rx="1"/><rect x="12" y="28" width="6" height="5" rx="1"/><rect x="21" y="28" width="6" height="5" rx="1"/><rect x="12" y="35" width="6" height="5" rx="1"/><rect x="21" y="35" width="6" height="5" rx="1"/></g><path d="M30 21h6v5h-6zM30 28h6v12h-6z" fill="#2094e4"/>'),
  paint: svg('<path d="M24 6C12 6 4 14 4 24s8 17 17 17c4 0 4-3 3-5-2-4 0-7 4-7h7c6 0 9-4 9-9C44 12 35 6 24 6z" fill="#f6e3c5" stroke="#c49a5c"/><circle cx="14" cy="19" r="3.5" fill="#e5484d"/><circle cx="23" cy="13" r="3.5" fill="#f5b915"/><circle cx="33" cy="16" r="3.5" fill="#35a853"/><circle cx="12" cy="29" r="3.5" fill="#1a86d9"/>'),
  term: svg('<rect x="4" y="8" width="40" height="32" rx="4" fill="#1d2126"/><path d="M4 12a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v3H4z" fill="#59626c"/><path d="m11 21 6 5-6 5M21 32h11" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
  task: svg('<rect x="4" y="7" width="40" height="34" rx="4" fill="#eef4f8" stroke="#7d92a3"/><path d="M8 28h7l4-13 6 20 5-11 3 4h7" stroke="#0f8a83" stroke-width="3" fill="none" stroke-linejoin="round"/>'),
  settings: svg('<path d="m21 4-1 5-4 2-5-2-4 6 4 4v5l-4 4 4 6 5-2 4 2 1 5h7l1-5 4-2 5 2 4-6-4-4v-5l4-4-4-6-5 2-4-2-1-5z" fill="#5d6f80"/><circle cx="24.5" cy="21.500" r="7" fill="#e8eef3"/>'),
  update: svg('<circle cx="24" cy="24" r="20" fill="#1177d1"/><path d="M13 23a11 11 0 0 1 20-5l2-3v10H25l4-4a7 7 0 0 0-12 2zM35 27a11 11 0 0 1-20 4l-2 3V25h10l-4 4a7 7 0 0 0 12-2z" fill="#fff"/>'),
  shield: svg('<path d="M24 5 40 11v12c0 11-7 17-16 21C15 40 8 34 8 23V11z" fill="#eafff4"/><path d="m16 24 6 6 11-12" fill="none" stroke="#0f9d6b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
  mine: svg('<rect x="4" y="4" width="40" height="40" rx="3" fill="#c6ccd2"/><path d="M24 9v30M9 24h30M13.500 13.500l21 21M34.500 13.500l-21 21" stroke="#1c2126" stroke-width="3"/><circle cx="24" cy="24" r="10" fill="#1c2126"/><circle cx="20.500" cy="20.500" r="2.600" fill="#fff"/>'),
  snake: svg('<rect x="4" y="4" width="40" height="40" rx="6" fill="#174a32"/><path d="M11 35h14V24H15V13h17" stroke="#62d66c" stroke-width="6" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="33" cy="12" r="1.500" fill="#123"/><circle cx="35" cy="32" r="4" fill="#e5484d"/>'),
  trophy: svg('<path d="M14 6h20v14a10 10 0 0 1-20 0z" fill="#f5b915"/><path d="M14 10H6c0 8 3 12 9 13M34 10h8c0 8-3 12-9 13" stroke="#d9990a" stroke-width="3" fill="none"/><path d="M21 29h6v7h-6z" fill="#d9990a"/><rect x="14" y="36" width="20" height="6" rx="1.500" fill="#6b4a2b"/>'),
  txt: svg(page + '<path d="M15 20h18M15 26h18M15 32h12" stroke="#8294a5" stroke-width="2"/>'),
  img: svg('<rect x="5" y="8" width="38" height="32" rx="3" fill="#fff" stroke="#8aa0b2"/><rect x="8" y="11" width="32" height="26" fill="#8fd3f7"/><path d="m8 37 11-13 8 8 5-5 8 10z" fill="#3a9b57"/><circle cx="32" cy="18" r="3.500" fill="#ffd84d"/>'),
  exe: svg('<rect x="6" y="8" width="36" height="32" rx="2" fill="#fff" stroke="#6e8294"/><rect x="6" y="8" width="36" height="8" fill="#1a86d9"/><path d="M24 20c-5 0-8 3-8 7 0 3 1 4 3 5v3h10v-3c2-1 3-2 3-5 0-4-3-7-8-7z" fill="#39434d"/><circle cx="21" cy="27" r="2" fill="#fff"/><circle cx="27" cy="27" r="2" fill="#fff"/>'),
  dll: svg(page + '<circle cx="21" cy="25" r="6" fill="none" stroke="#7b8d9d" stroke-width="4"/><circle cx="29" cy="34" r="4" fill="none" stroke="#a9b8c5" stroke-width="3"/>'),
  heart: svg('<path d="M24 42C8 30 4 22 4 16 4 6 18 4 24 14 30 4 44 6 44 16c0 6-4 14-20 26z" fill="#e5386d"/>'),
  user: svg('<circle cx="24" cy="24" r="22" fill="#d5dfe8"/><circle cx="24" cy="18" r="8" fill="#6d8193"/><path d="M8 39c2-9 9-11 16-11s14 2 16 11a22 22 0 0 1-32 0z" fill="#6d8193"/>'),
  wifi: svg('<path d="M3 9a13 13 0 0 1 18 0M6 12.500a8.500 8.500 0 0 1 12 0M9 16a4.300 4.300 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><circle cx="12" cy="19" r="1.500" fill="currentColor"/>', '0 0 24 24'),
  vol: svg('<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M15 9a4 4 0 0 1 0 6M17.500 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/>', '0 0 24 24'),
  mute: svg('<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m15 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/>', '0 0 24 24'),
  power: svg('<path d="M12 3v9M7 6a8 8 0 1 0 10 0" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>', '0 0 24 24'),
  search: svg('<circle cx="10.500" cy="10.500" r="6.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.500 15.500 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', '0 0 24 24')
};
const DROP = '<path d="M24 3c9 10 15 17 15 26a15 15 0 0 1-30 0C9 20 15 13 24 3z" fill="var(--flag,currentColor)"/><path d="M16 29a8.500 8.500 0 0 0 8 9" fill="none" stroke="var(--shine,#fff)" stroke-width="3.400" stroke-linecap="round"/>';
const logo = () => svg(DROP);
/* App icons sit on a rounded coloured tile. */
const TILE = { explorer: ['#5ad1ff', '#1769e0'], notepad: ['#fff4c2', '#ffc93c'], calc: ['#6d7683', '#2c323b'], paint: ['#ffb3d1', '#e8447f'], term: ['#4a5160', '#14171d'], task: ['#b9f4e4', '#1fa98c'], settings: ['#eef1f5', '#a9b4c2'], update: ['#a9b8ff', '#4a45d8'], shield: ['#5fe0a5', '#0f9d6b'], edge: ['#7a6cf0', '#2a1f8f'], mines: ['#ffd9a0', '#ee8b2d'], snake: ['#c7f59a', '#4aa92f'], trophy: ['#fff', '#cfd8e6'], bin: ['#f4f8fc', '#b5c6d6'], library: ['#ff9d7a', '#c23fd0'] };
function tile(id, inner) {
  const [a, b] = TILE[id] || ['#dfe7f1', '#9fb0c4'];
  return `<svg class="tl8" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="15" fill="${b}"/><rect x="2" y="2" width="60" height="34" rx="15" fill="${a}" opacity=".55"/><g transform="translate(12 12) scale(.833)">${inner.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g><rect x="2.700" y="2.700" width="58.600" height="58.600" rx="14.300" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.400"/></svg>`;
}

/* ---------- Wallpapers (all drawn here) ---------- */
function ribbons(bg, cols, seed = 1) {
  let p = '', d = ''; const n = cols.length;
  for (let i = 0; i < n * 3; i++) {
    const y = -120 + i * 940 / (n * 3), k = Math.sin(i * 1.7 + seed) * 130, c = cols[i % n];
    d += `<linearGradient id="r${i}" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`;
    p += `<path d="M-60 ${y + 190}C160 ${y - 60 + k} 330 ${y + 390 - k} 500 ${y + 170}S760 ${y - 90 + k} 880 ${y + 120}V900H-60z" fill="url(#r${i})"/><path d="M-60 ${y + 190}C160 ${y - 60 + k} 330 ${y + 390 - k} 500 ${y + 170}S760 ${y - 90 + k} 880 ${y + 120}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.500"/>`;
  }
  return `<defs>${d}</defs><rect width="800" height="800" fill="${bg}"/>${p}`;
}
const WALLS = {
  lagoon: ['Lagoon', ribbons('#bdf3f0', [['#8ff0e4', '#22b8cf', '#1e5fd8'], ['#ffd6a5', '#ff8f70', '#d6409f'], ['#2f7bff', '#3b2fc9', '#160f5c']])],
  dusk: ['Lagoon at night', ribbons('#0a1030', [['#164e63', '#0e3a6b', '#0a1238'], ['#7a2f6b', '#4a1d74', '#1a0f3f'], ['#0c2a5c', '#120c3b', '#05061a']])],
  canyon: ['Canyon', ribbons('#ffe3b8', [['#ffc27a', '#f2764b', '#a33a4f'], ['#f9a13f', '#d5523f', '#5f2348']], 3)],
  orchard: ['Orchard', ribbons('#dff5ff', [['#c7f07a', '#5fbf4a', '#1e7d4f'], ['#ffe17a', '#9ed14b', '#2f8f5a']], 5)],
  glacier: ['Glacier', '<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#0b1b4a"/><stop offset=".6" stop-color="#5b74c9"/><stop offset="1" stop-color="#d7c1ea"/></linearGradient></defs><rect width="800" height="800" fill="url(#a)"/><path d="M0 560 150 350l90 110 170-260 150 230 80-90 160 220v280H0z" fill="#dfe9fb"/><path d="m410 200 150 230 80-90 160 220v280H330l70-300z" fill="#8ea5dc"/><path d="M0 660c220-60 480 40 800-30v170H0z" fill="#33508f"/>'],
  bubble: ['Bubble', '<defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#0c3f9e"/><stop offset=".5" stop-color="#3f93e8"/><stop offset="1" stop-color="#bfe6ff"/></linearGradient><radialGradient id="b" cx=".35" cy=".3"><stop stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".4"/></radialGradient></defs><rect width="800" height="800" fill="url(#a)"/><g fill="url(#b)"><circle cx="210" cy="560" r="150"/><circle cx="540" cy="300" r="190"/><circle cx="650" cy="650" r="90"/><circle cx="270" cy="210" r="70"/><circle cx="420" cy="690" r="50"/></g>'],
  weave: ['Weave', '<defs><pattern id="p" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#6f7fa8"/><path d="M0 8h8V0M8 16V8h8" stroke="#8c9bc2" stroke-width="2" fill="none"/></pattern></defs><rect width="800" height="800" fill="url(#p)"/>'],
  dither: ['Dither', '<defs><pattern id="p" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#fff"/><path d="M0 0h2v2H0zM2 2h2v2H2z"/></pattern></defs><rect width="800" height="800" fill="url(#p)"/>'],
  slate: ['Slate', '<rect width="800" height="800" fill="#39424e"/>']
};
const wallUri = k => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">${(WALLS[k] || WALLS.lagoon)[1]}</svg>`);
const wallCss = k => `url("${wallUri(k)}") center/cover`;

/* ---------- Achievements ---------- */
const ACH = {
  idiot: ['Certified idiot', 'Ran You Are An Idiot'], down: ['Downgrade enjoyer', 'Installed an older Lumen OS'], up: ['Up to date', 'Installed a newer Lumen OS'],
  origin: ['Back to 1984', 'Reached Lumen OS 1'], all: ['Time traveller', 'Used every version of Lumen OS'], bsod: ['Panic!', 'Crashed the whole system'],
  clean: ['Doctor', 'Removed a virus'], memz: ['Trashed', 'Let MEMZ finish the job'], abort: ['Shutdown aborted', 'Beat Countdown with shutdown -a'],
  decrypt: ['Code breaker', 'Cracked the WannaCry key'], sys32: ['You were warned', 'Deleted the Core folder'], mines: ['Minesweeper', 'Cleared the board'], charge: ['Plugged in', 'Charged your real phone while playing']
};
function unlock(id) { if (S.ach[id]) return; S.ach[id] = Date.now(); save(); toast('Achievement unlocked', ACH[id][0] + ': ' + ACH[id][1], 'trophy'); Snd.play('ok'); }
