'use strict';
/* State, versions, battery, files, sound and icons. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mk(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

/* fam selects the visual theme and the Start menu behaviour. Oldest is last. */
const VERSIONS = [
  { id: '11', name: 'Windows 11', year: 2021, fam: 'fluent', build: '10.0.26100', wall: 'bloom', note: 'Centred taskbar, rounded corners, Snap.' },
  { id: '10', name: 'Windows 10', year: 2015, fam: 'ten', build: '10.0.19045', wall: 'beam', note: 'The Start menu returns, with live tiles.' },
  { id: '8.1', name: 'Windows 8.1', year: 2013, fam: 'metro', build: '6.3.9600', wall: 'orange', note: 'Full-screen Start. The Start button is back.' },
  { id: '8', name: 'Windows 8', year: 2012, fam: 'metro', build: '6.2.9200', wall: 'daisy', note: 'No Start button! Tap the bottom-left corner.' },
  { id: '7', name: 'Windows 7', year: 2009, fam: 'aero', build: '6.1.7601', wall: 'seven', note: 'Aero glass and the Start orb.' },
  { id: 'vista', name: 'Windows Vista', year: 2007, fam: 'aero', build: '6.0.6002', wall: 'aurora', note: 'Glass, gadgets, and a lot of permission prompts.' },
  { id: 'xp', name: 'Windows XP', year: 2001, fam: 'luna', build: '5.1.2600', wall: 'hills', note: 'Green Start button and green hills.' },
  { id: '2000', name: 'Windows 2000', year: 2000, fam: 'classic', build: '5.0.2195', wall: 'steel', note: 'Serious business grey.' },
  { id: '98', name: 'Windows 98', year: 1998, fam: 'classic', build: '4.10.2222', wall: 'teal', note: 'Gradient title bars. Plug and pray.' },
  { id: '95', name: 'Windows 95', year: 1995, fam: 'classic', build: '4.00.950', wall: 'teal', note: 'The very first Start button.' },
  { id: '3.1', name: 'Windows 3.1', year: 1992, fam: 'win3', build: '3.10.103', wall: 'white', note: 'Program Manager. No taskbar at all.' },
  { id: '1.0', name: 'Windows 1.0', year: 1985, fam: 'win1', build: '1.01', wall: 'dos', note: 'Where it all began.' }
];
const DEFAULT_FILES = () => {
  const now = Date.now(), f = (id, parent, name, type, data = '') => ({ id, parent, name, type, data, t: now });
  return [
    f('c', '', 'Local Disk (C:)', 'dir'), f('desktop', 'c', 'Desktop', 'dir'), f('documents', 'c', 'Documents', 'dir'),
    f('downloads', 'c', 'Downloads', 'dir'), f('pictures', 'c', 'Pictures', 'dir'), f('windows', 'c', 'Windows', 'dir'),
    f('sys32', 'windows', 'System32', 'dir'), f('k32', 'sys32', 'kernel32.dll', 'dll'), f('nt', 'sys32', 'ntoskrnl.exe', 'dll'),
    f('hal', 'sys32', 'hal.dll', 'dll'), f('bin', '', 'Recycle Bin', 'dir'),
    f('lab', 'desktop', 'Virus Lab', 'dir'),
    f('readme', 'desktop', 'READ ME.txt', 'txt', 'WELCOME TO POCKET PC 11\n\n- Tap an icon to select it, tap again to open it.\n- Hold your finger on something to right-click it.\n- Hold the Start button for Task Manager and Terminal.\n- Settings > Windows Update changes your Windows version, all the way back to 1.0.\n- The Virus Lab folder is full of viruses. They are pretend and only affect this pretend PC.\n\nGot a virus? End it in Task Manager, or scan with Windows Security.'),
    f('todo', 'documents', 'todo.txt', 'txt', '1. Do not delete System32\n2. Do NOT delete System32\n3. ok maybe just once'),
    ...['idiot', 'memz', 'cry', 'love', 'bonzi', 'blaster', 'cascade', 'popups'].map(v => f('v_' + v, 'lab', { idiot: 'YouAreAnIdiot.exe', memz: 'MEMZ.exe', cry: 'WannaCry.exe', love: 'LOVE-LETTER-FOR-YOU.TXT.vbs', bonzi: 'BonziBuddy.exe', blaster: 'msblast.exe', cascade: 'Cascade.com', popups: 'FREE_RAM_2026.exe' }[v], 'exe', v))
  ];
};
const KEY = 'pocketpc11';
const FRESH = () => ({ ver: '11', user: 'Player', wall: {}, dark: false, accent: '#0067c0', vol: 60, bright: 100, night: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, files: DEFAULT_FILES(), ach: {}, seen: { '11': 1 }, brick: '', tip: 0 });
let S;
try { S = Object.assign(FRESH(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = FRESH(); }
if (!VERSIONS.some(v => v.id === S.ver)) S.ver = '11';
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
  path(id) { const p = []; let f = this.get(id); while (f) { p.unshift(f.id === 'c' ? 'C:' : f.name); f = this.get(f.parent); } return p.join('\\'); },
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
      start: () => olderThan('2000') ? seq([262, 392, 523, 659, 784], .16, .9, 'triangle', .12) : seq([330, 494, 659, 988], .14, 1.1, 'sine', .13),
      bye: () => seq([659, 494, 392, 330], .13, .5, 'sine', .12),
      ding: () => seq([880, 1175], .07, .35, 'sine', .14),
      error: () => olderThan('xp') ? seq([196], .1, .45, 'square', .07) : seq([392, 311], .09, .35, 'triangle', .18),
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
  say(text, pitch = 1, rate = 1) {
    try { if (!S.vol || !window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(text); u.pitch = pitch; u.rate = rate; u.volume = S.vol / 100; u.lang = 'en-US'; speechSynthesis.speak(u); } catch {}
  },
  hush() { try { speechSynthesis.cancel(); } catch {} }
};
addEventListener('pointerup', () => Snd.wake(), true);

/* ---------- Icons ---------- */
const svg = (b, vb = '0 0 48 48') => `<svg viewBox="${vb}" aria-hidden="true">${b}</svg>`;
const page = '<path d="M11 4h19l9 9v29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#f7f9fb" stroke="#9aa7b4"/><path d="M30 4v9h9z" fill="#c8d3de"/>';
const ICON = {
  folder: svg('<path d="M4 11a3 3 0 0 1 3-3h11l5 5h18a3 3 0 0 1 3 3v6H4z" fill="#e8a317"/><rect x="4" y="16" width="40" height="25" rx="3" fill="#ffd25e"/><path d="M4 36h40v2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#f3b93a"/>'),
  explorer: svg('<path d="M4 11a3 3 0 0 1 3-3h11l5 5h18a3 3 0 0 1 3 3v6H4z" fill="#e8a317"/><rect x="4" y="16" width="40" height="25" rx="3" fill="#ffd25e"/><path d="M12 41v-7a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v7h-6v-5H18v5z" fill="#1a86d9"/>'),
  pc: svg('<rect x="4" y="7" width="40" height="27" rx="3" fill="#4a5a6a"/><rect x="7" y="10" width="34" height="21" rx="1" fill="#2aa5ea"/><path d="M7 31V20L28 10h13v3z" fill="#7fd0fa" opacity=".6"/><path d="M20 34h8l2 6H18z" fill="#8c9aa8"/><rect x="13" y="39" width="22" height="3" rx="1.5" fill="#667584"/>'),
  bin: svg('<path d="M10 12h28l-4 31a2 2 0 0 1-2 1H16a2 2 0 0 1-2-1z" fill="#dcebf5" stroke="#8aa5b8" stroke-width="1.5"/><path d="M8 8h32v5H8z" fill="#bcd3e2" stroke="#8aa5b8" stroke-width="1.5"/><path d="m24 19 5 8h-3v0h-4v0h-3zM18 30l3 6h-6zM30 30l3 6h-6z" fill="#1a86d9"/>'),
  edge: svg('<circle cx="24" cy="24" r="20" fill="#0c59a4"/><path d="M4 24C5 12 14 4 25 4c12 0 19 8 19 17 0 7-5 11-11 11-5 0-6-2-5-4 2-4-1-9-7-9-8 0-13 7-13 14 0 0-4-4-4-9z" fill="#35c1e8"/><path d="M4 24C5 12 14 4 25 4c12 0 19 8 19 17l-1 4C41 14 31 9 22 12 12 14 6 20 4 24z" fill="#5fd38d"/><path d="M8 33c0-7 5-14 13-14-6 3-7 11-2 17 5 5 14 5 21 0-4 6-9 8-15 8-8 0-15-5-17-11z" fill="#1b7fd4"/>'),
  ie: svg('<path d="M41 27H17c0 5 4 8 8 8 3 0 6-1 7-4h8c-2 7-8 11-15 11C15 42 8 35 8 25S15 8 25 8s17 8 16 19zM17 21h16c0-4-4-7-8-7s-8 3-8 7z" fill="#2a8fe0"/><path d="M42 7C35 1 12 13 6 31c-3 8 0 13 7 10-5 0-5-5-2-11C17 18 32 7 42 7z" fill="#f5b915"/>'),
  notepad: svg('<rect x="8" y="6" width="32" height="38" rx="3" fill="#eaf5fc" stroke="#6fa9cc"/><path d="M8 9a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v5H8z" fill="#3c9bd6"/><path d="M14 21h20M14 27h20M14 33h13" stroke="#7a94a6" stroke-width="2"/><path d="M15 3v7M24 3v7M33 3v7" stroke="#54616c" stroke-width="2.4" stroke-linecap="round"/>'),
  calc: svg('<rect x="8" y="4" width="32" height="40" rx="4" fill="#44505c"/><rect x="12" y="8" width="24" height="9" rx="1.5" fill="#bfe6fb"/><g fill="#dfe5ea"><rect x="12" y="21" width="6" height="5" rx="1"/><rect x="21" y="21" width="6" height="5" rx="1"/><rect x="12" y="28" width="6" height="5" rx="1"/><rect x="21" y="28" width="6" height="5" rx="1"/><rect x="12" y="35" width="6" height="5" rx="1"/><rect x="21" y="35" width="6" height="5" rx="1"/></g><path d="M30 21h6v5h-6zM30 28h6v12h-6z" fill="#2094e4"/>'),
  paint: svg('<path d="M24 6C12 6 4 14 4 24s8 17 17 17c4 0 4-3 3-5-2-4 0-7 4-7h7c6 0 9-4 9-9C44 12 35 6 24 6z" fill="#f6e3c5" stroke="#c49a5c"/><circle cx="14" cy="19" r="3.5" fill="#e5484d"/><circle cx="23" cy="13" r="3.5" fill="#f5b915"/><circle cx="33" cy="16" r="3.5" fill="#35a853"/><circle cx="12" cy="29" r="3.5" fill="#1a86d9"/>'),
  term: svg('<rect x="4" y="8" width="40" height="32" rx="4" fill="#1d2126"/><path d="M4 12a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v3H4z" fill="#59626c"/><path d="m11 21 6 5-6 5M21 32h11" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
  task: svg('<rect x="4" y="7" width="40" height="34" rx="4" fill="#eef4f8" stroke="#7d92a3"/><path d="M8 28h7l4-13 6 20 5-11 3 4h7" stroke="#0f8a83" stroke-width="3" fill="none" stroke-linejoin="round"/>'),
  settings: svg('<path d="m21 4-1 5-4 2-5-2-4 6 4 4v5l-4 4 4 6 5-2 4 2 1 5h7l1-5 4-2 5 2 4-6-4-4v-5l4-4-4-6-5 2-4-2-1-5z" fill="#5d6f80"/><circle cx="24.5" cy="21.500" r="7" fill="#e8eef3"/>'),
  update: svg('<circle cx="24" cy="24" r="20" fill="#1177d1"/><path d="M13 23a11 11 0 0 1 20-5l2-3v10H25l4-4a7 7 0 0 0-12 2zM35 27a11 11 0 0 1-20 4l-2 3V25h10l-4 4a7 7 0 0 0 12-2z" fill="#fff"/>'),
  shield: svg('<path d="M24 4c6 4 11 5 17 5v13c0 11-7 18-17 22C14 40 7 33 7 22V9c6 0 11-1 17-5z" fill="#1177d1"/><path d="M24 4c6 4 11 5 17 5v13H24zM24 22v22C14 40 7 33 7 22z" fill="#4db3f5"/>'),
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
function logo(ver = S.ver) {
  const f = VERSIONS.find(v => v.id === ver).fam;
  if (f === 'fluent') return svg('<path d="M3 3h20v20H3zM25 3h20v20H25zM3 25h20v20H3zM25 25h20v20H25z" fill="var(--flag,#0a84d8)"/>');
  if (f === 'ten' || f === 'metro') return svg('<path d="M3 9.500 21 7v16H3zM23.500 6.700 45 3.500V23H23.500zM3 25h18v16L3 38.500zM23.500 25H45v19.500l-21.500-3.200z" fill="var(--flag,#fff)"/>');
  if (f === 'win1') return svg('<path d="M3 3h12v18H3zM18 3h27v18H18zM3 24h12v21H3zM18 24h27v21H18z" fill="var(--flag,#5bb8f0)"/>');
  return svg('<path d="M6 11c6-4 11-3 16 0l-3 12c-5-3-10-4-16 0z" fill="#ef5b2b"/><path d="M25 12c6 3 11 3 17 0l-3 12c-6 3-11 3-17 0z" fill="#7dbb2f"/><path d="M3 26c5-4 10-3 15 0l-3 12c-5-3-9-4-15 0z" fill="#23a0e2"/><path d="M21 27c6 3 11 3 17 0l-3 12c-6 3-11 3-17 0z" fill="#fcc419"/>');
}

/* ---------- Wallpapers ---------- */
const uri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const petals = (() => {
  let p = ''; const cols = ['#0b3fc4', '#1a63ea', '#2f86ff', '#57a6ff', '#1450d6', '#0a34ad'];
  for (let i = 0; i < 18; i++) p += `<path transform="rotate(${i * 20 + (i % 3) * 5} 400 430)" d="M400 430C${300 + (i % 4) * 14} 330 ${318 + i % 5 * 9} 160 ${420 + (i % 3) * 22} 128 ${540 - i % 4 * 12} 190 505 340 400 430z" fill="url(#g${i % 6})" opacity=".88"/>`;
  return '<defs>' + cols.map((c, i) => `<linearGradient id="g${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9d8ff"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="#04185e"/></linearGradient>`).join('') + '</defs>' + p;
})();
const SVGW = (body, vb = '0 0 800 800') => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid slice">${body}</svg>`);
const FLAG = '<g transform="translate(400 400) scale(3.200) translate(-23 -25)"><path d="M6 11c6-4 11-3 16 0l-3 12c-5-3-10-4-16 0z" fill="#f26a35"/><path d="M25 12c6 3 11 3 17 0l-3 12c-6 3-11 3-17 0z" fill="#8cc83c"/><path d="M3 26c5-4 10-3 15 0l-3 12c-5-3-9-4-15 0z" fill="#3bb0ee"/><path d="M21 27c6 3 11 3 17 0l-3 12c-6 3-11 3-17 0z" fill="#ffd03b"/></g>';
const WALLS = {
  bloom: ['Bloom', SVGW(petals) + ' center/cover, linear-gradient(160deg,#dcebfa,#a9c9ec)'],
  night: ['Bloom (dark)', SVGW(petals) + ' center/cover, linear-gradient(160deg,#050a18,#0c1c3c)'],
  beam: ['Light beam', SVGW('<defs><radialGradient id="a" cx=".68" cy=".48" r=".75"><stop offset="0" stop-color="#7fdcff"/><stop offset=".25" stop-color="#1684cf"/><stop offset=".65" stop-color="#063c78"/><stop offset="1" stop-color="#020f26"/></radialGradient><linearGradient id="b" x1="1" x2="0"><stop offset="0" stop-color="#c9f3ff" stop-opacity=".75"/><stop offset="1" stop-color="#4bb8ee" stop-opacity="0"/></linearGradient></defs><rect width="800" height="800" fill="url(#a)"/><path d="M470 320 0 90v240l470 60zM470 400H0v210l470-130z" fill="url(#b)"/><path d="m440 312 78-11v88h-78zM526 300l104-15v104H526zM440 397h78v88l-78-11zM526 397h104v104l-104-15z" fill="#d9f7ff"/>') + ' center/cover'],
  orange: ['Waves', SVGW('<rect width="800" height="800" fill="#f08a24"/><path d="M0 300C200 180 400 480 800 260V800H0z" fill="#e4651d"/><path d="M0 450C260 330 460 640 800 420V800H0z" fill="#c8431b"/><path d="M0 620C260 500 520 760 800 600V800H0z" fill="#8f2a1c"/>') + ' center/cover'],
  daisy: ['Violet', SVGW('<rect width="800" height="800" fill="#3a1569"/><circle cx="620" cy="200" r="330" fill="#53218f"/><circle cx="640" cy="180" r="220" fill="#7434bd"/><circle cx="650" cy="170" r="110" fill="#a45ee6"/>') + ' center/cover'],
  seven: ['Harmony', SVGW('<defs><radialGradient id="a" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#8fe0fb"/><stop offset=".3" stop-color="#2f9bd6"/><stop offset=".7" stop-color="#0e5796"/><stop offset="1" stop-color="#07305f"/></radialGradient></defs><rect width="800" height="800" fill="url(#a)"/><path d="M0 640C260 420 560 700 800 380M0 700C300 480 560 760 800 470" stroke="#c9f4ff" stroke-width="4" fill="none" opacity=".35"/>' + FLAG) + ' center/cover'],
  aurora: ['Aurora', SVGW('<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#02130f"/><stop offset=".45" stop-color="#0c6a55"/><stop offset=".7" stop-color="#7ec850"/><stop offset="1" stop-color="#052b36"/></linearGradient></defs><rect width="800" height="800" fill="url(#a)"/><path d="M0 560C250 200 500 660 800 160V330C520 700 260 380 0 700z" fill="#d7ff9e" opacity=".28"/><path d="M0 430C250 160 540 520 800 60V160C540 600 260 260 0 560z" fill="#7ff0e0" opacity=".25"/>') + ' center/cover'],
  hills: ['Green hills', SVGW('<defs><linearGradient id="s" y2="1" x2="0"><stop offset="0" stop-color="#2f6fd6"/><stop offset=".62" stop-color="#a9d1f7"/></linearGradient><linearGradient id="g" y2="1" x2="0"><stop offset="0" stop-color="#8ccb3f"/><stop offset="1" stop-color="#2f7d1c"/></linearGradient></defs><rect width="800" height="800" fill="url(#s)"/><g fill="#fff" opacity=".88"><ellipse cx="190" cy="190" rx="130" ry="30"/><ellipse cx="240" cy="165" rx="70" ry="32"/><ellipse cx="590" cy="280" rx="150" ry="28"/><ellipse cx="560" cy="255" rx="80" ry="30"/><ellipse cx="400" cy="90" rx="90" ry="16"/></g><path d="M0 560C200 470 360 480 800 600V800H0z" fill="#5a9e35"/><path d="M0 660C260 480 560 440 800 520V800H0z" fill="url(#g)"/>') + ' center/cover'],
  steel: ['Steel blue', '#3a6ea5'], teal: ['Teal', '#008080'], white: ['Plain', '#c0c0c0'], dos: ['1985 blue', '#0a5fb4'],
  black: ['Black', '#000']
};
const wallCss = k => (WALLS[k] || WALLS.bloom)[1];

/* ---------- Achievements ---------- */
const ACH = {
  idiot: ['Certified idiot', 'Ran You Are An Idiot'], down: ['Downgrade enjoyer', 'Installed an older Windows'], up: ['Up to date', 'Installed a newer Windows'],
  origin: ['1985', 'Reached Windows 1.0'], all: ['Time traveller', 'Used every version of Windows'], bsod: ['Blue Monday', 'Saw a blue screen'],
  clean: ['Doctor', 'Removed a virus'], memz: ['Meow', 'Let MEMZ finish the job'], abort: ['Shutdown aborted', 'Beat Blaster with shutdown -a'],
  decrypt: ['Code breaker', 'Cracked the WannaCry key'], sys32: ['You were warned', 'Deleted System32'], mines: ['Minesweeper', 'Cleared the board'], charge: ['Plugged in', 'Charged your real phone while playing']
};
function unlock(id) { if (S.ach[id]) return; S.ach[id] = Date.now(); save(); toast('Achievement unlocked', ACH[id][0] + ': ' + ACH[id][1], 'trophy'); Snd.play('ok'); }
