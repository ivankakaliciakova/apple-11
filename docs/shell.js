'use strict';
/* Windows, taskbar, Start, flyouts, dialogs, power, setup. */
const APPS = {};                       // filled by apps.js
const appName = id => { const n = APPS[id].name; return typeof n === 'function' ? n() : n; };
const appIcon = id => { const i = APPS[id].icon; return ICON[typeof i === 'function' ? i() : i]; };
const appList = () => Object.keys(APPS).filter(a => !APPS[a].hidden && (!APPS[a].when || APPS[a].when()));

/* ---------- Press helpers: tap, and hold = right-click ---------- */
function hold(el, sel, fn) {
  let t, x, y, fired = false;
  const hit = e => sel ? e.target.closest(sel) : el;
  el.addEventListener('pointerdown', e => {
    fired = false; const target = hit(e); if (!target || !el.contains(target) || e.button) return;
    x = e.clientX; y = e.clientY;
    t = setTimeout(() => { fired = true; fn(target, x, y); }, 480);
  });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 9) clearTimeout(t); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, () => clearTimeout(t)));
  el.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(t); if (fired) return; const target = hit(e); if (target) { fired = true; fn(target, e.clientX, e.clientY); } });
  el.addEventListener('click', e => { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
}
/* First tap selects, second tap opens. */
function tapOpen(root, sel, open) {
  root.addEventListener('click', e => {
    const it = e.target.closest(sel);
    const on = it && it.classList.contains('sel');
    $$(sel + '.sel', root).forEach(x => x.classList.remove('sel'));
    if (!it) return;
    if (on) open(it); else it.classList.add('sel');
  });
  root.addEventListener('keydown', e => { const it = e.target.closest(sel); if (it && e.key === 'Enter') open(it); });
}

/* ---------- Toasts, menus, dialogs ---------- */
function toast(title, text, icon = 'pc', act) {
  const el = mk(`<div class="toast"><span class="i">${ICON[icon] || ''}</span><div><b>${esc(title)}</b><p>${esc(text)}</p></div>${act ? `<button class="btn pri">${esc(act[0])}</button>` : ''}</div>`);
  const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.onclick = e => { if (act && e.target.closest('button')) act[1](); bye(); };
  $('#toasts').append(el); if ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(bye, act ? 7000 : 4600);
}
function menu(x, y, items) {
  const c = $('#ctx'); c.innerHTML = '';
  const m = mk('<div class="menu" role="menu"></div>');
  items.filter(Boolean).forEach(i => {
    if (i === '-') return m.append(mk('<hr>'));
    const b = mk(`<button role="menuitem" ${i[2] ? 'disabled' : ''}>${esc(i[0])}</button>`);
    b.onclick = e => { e.stopPropagation(); c.innerHTML = ''; i[1](); }; m.append(b);
  });
  c.append(m);
  m.style.left = clamp(x, 6, innerWidth - m.offsetWidth - 6) + 'px';
  m.style.top = clamp(y, 6, innerHeight - m.offsetHeight - 6) + 'px';
}
function ask({ title = V().name, icon, html, text = '', buttons = [['OK', true]], input, tone = 'ding', cls = '' }) {
  return new Promise(res => {
    const d = mk(`<div class="veil ${cls}"><div class="win dlg on" role="dialog" aria-label="${esc(title)}"><div class="tb"><span class="tt">${esc(title)}</span></div><div class="wb"><div class="dbody">${icon ? `<span class="i">${ICON[icon] || icon}</span>` : ''}<div class="dt">${html || esc(text).replace(/\n/g, '<br>')}</div></div>${input !== undefined ? `<input class="inp" aria-label="${esc(title)}" autocomplete="off" autocapitalize="off" spellcheck="false">` : ''}<div class="db"></div></div></div></div>`);
    const f = $('input', d), done = v => { d.remove(); res(input !== undefined && v === true ? f.value.trim() : v); };
    buttons.forEach(([l, v], i) => { const b = mk(`<button class="btn ${i ? '' : 'pri'}">${esc(l)}</button>`); b.onclick = () => done(v); $('.db', d).append(b); });
    if (f) { f.value = input; f.onkeydown = e => { if (e.key === 'Enter') done(true); }; }
    $('#modal').append(d); if (f) f.focus(); Snd.play(tone);
  });
}
const err = (text, title) => ask({ title, text, icon: ERRI, tone: 'error' });
const ERRI = svg('<circle cx="24" cy="24" r="20" fill="#d8322e"/><path d="m16 16 16 16m0-16L16 32" stroke="#fff" stroke-width="5" stroke-linecap="round"/>');
const WARNI = svg('<path d="M24 5 45 42H3z" fill="#fcc419" stroke="#9c7300" stroke-width="2" stroke-linejoin="round"/><path d="M24 18v12" stroke="#222" stroke-width="4.500" stroke-linecap="round"/><circle cx="24" cy="36" r="2.600" fill="#222"/>');

/* ---------- Window manager ---------- */
const WM = {
  list: [], z: 10, n: 0,
  area() {
    const cs = getComputedStyle(document.documentElement), px = k => parseFloat(cs.getPropertyValue(k)) || 0;
    const probe = $('#os').getBoundingClientRect(), b = $('#bar').getBoundingClientRect();
    const top = V().fam === 'win3';
    return { x: 0, y: top ? b.bottom : this.inset(), w: probe.width, h: (top ? probe.height : b.top) - (top ? b.bottom : this.inset()) };
  },
  inset() { return parseFloat(getComputedStyle($('#icons')).getPropertyValue('padding-top')) - 8 || 0; },
  open(id, args) {
    const A = APPS[id]; if (!A) return;
    if (A.single) { const o = this.list.find(w => w.id === id); if (o) { this.focus(o); if (args !== undefined) o.nav?.(args); return o; } }
    const a = this.area(), i = this.n++ % 5;
    const w = Math.min(A.w || 520, a.w - 12), h = Math.min(A.h || 400, a.h - 12);
    const W = { id, key: 'w' + this.n, app: A, off: [], min: false, max: false };
    W.el = mk(`<section class="win app-${id}" aria-label="${esc(appName(id))}"><div class="tb"><span class="ti">${appIcon(id)}</span><span class="tt"></span><div class="tc"><button data-a="min" aria-label="Minimise"><i></i></button><button data-a="max" aria-label="Maximise"><i></i></button><button data-a="x" aria-label="Close"><i></i></button></div></div><div class="wb"></div><div class="rs"></div></section>`);
    W.body = $('.wb', W.el);
    W.title = t => { W.name = t; $('.tt', W.el).textContent = t; this.bar(); };
    W.every = (f, ms) => { const t = setInterval(f, ms); W.off.push(() => clearInterval(t)); };
    W.on = (ev, f) => { addEventListener(ev, f); W.off.push(() => removeEventListener(ev, f)); };
    W.close = () => this.close(W);
    if (A.fixed) W.el.classList.add('fixed');
    if (A.top) W.el.classList.add('top');
    this.place(W, (a.w - w) / 2 + (a.w > 700 ? (i - 2) * 24 : 0), a.y + Math.max(6, (a.h - h) / 2.6 + (i - 2) * 12), w, h);
    $('#wins').append(W.el); this.list.push(W); W.name = appName(id); $('.tt', W.el).textContent = W.name;
    W.el.addEventListener('pointerdown', () => this.focus(W), true);
    $('.tc', W.el).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      ({ min: () => this.min(W), max: () => this.max(W), x: () => this.close(W) })[b.dataset.a]();
    });
    this.drag(W); A.open(W, args);
    this.focus(W); return W;
  },
  place(W, x, y, w, h) {
    const a = this.area();
    w = clamp(w, Math.min(200, a.w), a.w); h = clamp(h, 120, a.h);
    x = clamp(x, 60 - w, a.w - 60); y = clamp(y, a.y, a.y + a.h - 34);
    Object.assign(W, { x, y, w, h }); Object.assign(W.el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  },
  drag(W) {
    const tb = $('.tb', W.el), rs = $('.rs', W.el); let s = null, last = 0;
    const down = (kind, el) => e => {
      if (e.target.closest('.tc')) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      if (kind === 'm') { const now = Date.now(); if (now - last < 320) { last = 0; return this.max(W); } last = now; }
      s = { kind, px: e.clientX, py: e.clientY, x: W.x, y: W.y, w: W.w, h: W.h, moved: false };
    };
    const move = e => {
      if (!s) return; const dx = e.clientX - s.px, dy = e.clientY - s.py;
      if (!s.moved && Math.hypot(dx, dy) < 5) return; s.moved = true;
      if (s.kind === 'r') return this.place(W, s.x, s.y, s.w + dx, s.h + dy);
      if (W.max) { const w = W.old.w; this.max(W); s.x = e.clientX - w / 2; s.y = W.y = this.area().y; s.px = e.clientX; s.py = e.clientY; return; }
      this.place(W, s.x + dx, s.y + dy, s.w, s.h);
      const z = this.snapZone(e.clientX, e.clientY); this.ghost(z);
    };
    const up = e => { if (s?.kind === 'm' && s.moved) this.snap(W, this.snapZone(e.clientX, e.clientY)); this.ghost(null); s = null; };
    [[tb, 'm'], [rs, 'r']].forEach(([el, k]) => { el.addEventListener('pointerdown', down(k, el)); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { s = null; this.ghost(null); }); });
  },
  snapZone(x, y) {
    if (olderThan('7')) return null;
    const a = this.area(); if (y < a.y + 6) return 'top';
    if (a.w > 560) { if (x < 14) return 'left'; if (x > a.w - 14) return 'right'; } return null;
  },
  rect(z) { const a = this.area(); return z === 'top' ? [0, a.y, a.w, a.h] : [z === 'left' ? 0 : a.w / 2, a.y, a.w / 2, a.h]; },
  ghost(z) {
    let g = $('#ghost'); if (!z) return g?.remove(); if (!g) { g = mk('<div id="ghost"></div>'); $('#wins').append(g); }
    const r = this.rect(z); Object.assign(g.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px', zIndex: this.z - 0 });
  },
  snap(W, z) { if (!z || W.app.fixed) return; if (z === 'top') return this.max(W); this.place(W, ...this.rect(z)); },
  max(W) {
    if (W.app.fixed) return;
    if (W.max) { W.max = false; W.el.classList.remove('max'); const o = W.old; this.place(W, o.x, o.y, o.w, o.h); }
    else { W.old = { x: W.x, y: W.y, w: W.w, h: W.h }; W.max = true; W.el.classList.add('max'); this.place(W, ...this.rect('top')); }
  },
  min(W) { W.min = true; W.el.classList.add('mini'); const n = this.list.filter(w => !w.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; n ? this.focus(n) : this.blur(); },
  focus(W) {
    W.min = false; W.el.classList.remove('mini'); W.el.style.zIndex = (W.app.top ? 90000 : 0) + ++this.z;
    this.list.forEach(w => w.el.classList.toggle('on', w === W)); this.cur = W; this.bar(); Shell.shut();
  },
  blur() { this.cur = null; this.list.forEach(w => w.el.classList.remove('on')); this.bar(); },
  close(W) {
    if (!this.list.includes(W)) return; W.off.forEach(f => f()); W.onclose?.(); this.list = this.list.filter(w => w !== W);
    W.el.classList.add('bye'); setTimeout(() => W.el.remove(), 130); if (this.cur === W) this.cur = null; this.bar();
  },
  closeAll() { [...this.list].forEach(w => { this.close(w); w.el.remove(); }); },
  bar() { Shell.tasks(); },
  refit() { this.list.forEach(W => W.max ? this.place(W, ...this.rect('top')) : this.place(W, clamp(W.x, 0, Math.max(0, innerWidth - W.w)), W.y, W.w, W.h)); }
};
const run = (id, args) => WM.open(id, args);

/* ---------- Opening files ---------- */
async function openFile(id) {
  const f = FS.get(id); if (!f) return;
  if (f.parent === 'bin') { const r = await ask({ title: f.name, text: 'This item is in the Recycle Bin.', buttons: [['Restore', true], ['Close', false]] }); if (r) FS.restore(id); return; }
  if (window.Virus?.locked(f)) return err('This file is encrypted. The WannaCry window has the details.', f.name + '.WNCRY');
  if (f.type === 'dir') return run('explorer', id);
  if (f.type === 'txt') return run('notepad', id);
  if (f.type === 'img') return run('photos', id);
  if (f.type === 'dll') return err(`${f.name} is a system file and cannot be opened.`, f.name);
  if (f.type === 'exe') return launchExe(f);
}
async function launchExe(f) {
  const a = age(S.ver); let ok = true;
  if (a <= age('8')) ok = await ask({ title: 'SmartScreen', html: `<h2>Windows protected your PC</h2><p>SmartScreen stopped an unrecognised app from starting. Running it might put your pretend PC at risk.</p><p>App: ${esc(f.name)}</p>`, buttons: [["Don't run", false], ['Run anyway', true]], cls: 'smart', tone: 'error' });
  else if (a <= age('vista')) ok = await ask({ title: 'User Account Control', icon: 'shield', text: `An unidentified program wants access to your computer.\n\n${f.name}` + (S.ver === 'vista' ? '\n\nCancel or allow?' : ''), buttons: [['Allow', true], ['Cancel', false]], cls: 'uac', tone: 'error' });
  if (ok) Virus.start(f.data);
}
async function trash(id) {
  const f = FS.get(id); if (!f) return;
  if (FS.fixed(id) || id === 'lab' && window.Virus?.active.size) return err(`${f.name} is in use and cannot be deleted.`);
  if (['sys32', 'k32', 'nt', 'hal'].includes(id)) {
    const y = await ask({ title: 'Delete ' + f.name, icon: WARNI, text: `Windows needs ${f.name} to work. Deleting it will break this pretend PC.\n\nDelete it anyway?`, buttons: [['No', false], ['Yes, delete it', true]], tone: 'error' });
    if (!y) return; unlock('sys32'); return Power.bsod('CRITICAL_PROCESS_DIED', 'sys32');
  }
  if (f.parent === 'bin') { if (await ask({ title: 'Delete file', icon: 'bin', text: `Permanently delete ${f.name}?`, buttons: [['Yes', true], ['No', false]] })) { FS.purge(id); FS.changed(); } return; }
  FS.trash(id);
}
async function rename(id) {
  const f = FS.get(id); if (!f || FS.fixed(id) || ['sys32', 'k32', 'nt', 'hal'].includes(id)) return err('This item cannot be renamed.');
  const n = await ask({ title: 'Rename', text: 'New name:', input: f.name, buttons: [['Rename', true], ['Cancel', false]] });
  if (!n || n === f.name) return; if (/[\\/:*?"<>|]/.test(n)) return err('A file name cannot contain any of these characters:\n\\ / : * ? " < > |');
  f.name = FS.uniq(f.parent, n); save(); FS.changed();
}
async function newItem(parent, type) {
  const f = FS.add(parent, type === 'dir' ? 'New folder' : 'New Text Document.txt', type); if (!f) return err('There is no space left on this pretend PC.');
}
const fileIcon = f => window.Virus?.on('love') ? ICON.heart : f.type === 'exe' ? ICON.exe : f.type === 'dir' ? (f.id === 'c' ? ICON.pc : f.id === 'bin' ? ICON.bin : ICON.folder) : ICON[f.type] || ICON.txt;
const fileMenu = (id, x, y) => {
  const f = FS.get(id), inBin = f.parent === 'bin';
  menu(x, y, [inBin ? ['Restore', () => FS.restore(id)] : ['Open', () => openFile(id)], '-', !inBin && ['Rename', () => rename(id)], ['Delete', () => trash(id)], '-', ['Properties', () => ask({ title: f.name + ' Properties', html: `<span class="pi">${fileIcon(f)}</span><b>${esc(f.name)}</b><p>Location: ${esc(FS.path(f.parent) || 'This PC')}</p><p>Changed: ${new Date(f.t).toLocaleString()}</p>${f.type === 'exe' ? `<p>${esc(Virus.info(f.data))}</p>` : ''}` })]]);
};

/* ---------- Desktop, taskbar, Start ---------- */
const Shell = {
  theme() {
    const v = V(), b = document.body, dark = S.dark && ['fluent', 'ten'].includes(v.fam);
    b.className = `f-${v.fam} v-${v.id.replace('.', '_')}${dark ? ' dark' : ''}${S.calm ? ' calm' : ''}`;
    b.style.setProperty('--accent', S.accent);
    const w = S.wall[v.id] || (dark && v.id === '11' ? 'night' : v.wall);
    $('#wall').style.background = wallCss(w);
    $('#night').style.display = S.night ? 'block' : 'none'; $('#dim').style.opacity = (100 - S.bright) / 100 * .7;
  },
  draw() { this.theme(); this.icons(); this.bar(); this.shut(); },
  icons() {
    const apps = ['pc', 'binapp', ...(APPS.edge.when() ? ['edge'] : []), 'update', 'shield', 'mines', 'snake', 'trophy'];
    $('#icons').innerHTML = apps.map(a => { const id = { pc: 'explorer', binapp: 'explorer' }[a] || a; const nm = a === 'pc' ? (olderThan('8') ? (olderThan('vista') ? 'My Computer' : 'Computer') : 'This PC') : a === 'binapp' ? 'Recycle Bin' : appName(id); return `<button class="ic" data-app="${a}"><span>${window.Virus?.on('love') ? ICON.heart : a === 'pc' ? ICON.pc : a === 'binapp' ? ICON.bin : appIcon(id)}</span><b>${esc(nm)}</b></button>`; }).join('')
      + FS.kids('desktop').map(f => `<button class="ic" data-file="${f.id}"><span>${fileIcon(f)}</span><b>${esc(window.Virus?.locked(f) ? f.name + '.WNCRY' : f.name)}</b></button>`).join('');
  },
  openIcon(el) { const a = el.dataset.app; el.classList.remove('sel'); if (a === 'pc') run('explorer', 'root'); else if (a === 'binapp') run('explorer', 'bin'); else if (a) run(a); else openFile(el.dataset.file); },
  bar() {
    const f = V().fam, lbl = { luna: 'start', classic: 'Start', win3: 'Program Manager ▾', win1: 'Programs ▾' }[f] || '';
    $('#bar').innerHTML = `<div class="mid"><button id="sb" aria-label="Start">${['win3', 'win1'].includes(f) ? '' : logo()}<span>${lbl}</span></button>${['fluent', 'ten'].includes(f) ? `<button class="tk srch" id="sf" aria-label="Search">${ICON.search}</button>` : ''}<div id="tasks"></div></div>
      <div id="tray"><button id="tnet" aria-label="Quick settings">${ICON.wifi}<span id="tvol">${S.vol ? ICON.vol : ICON.mute}</span><span id="tbat"></span></button><button id="tclk" aria-label="Calendar"></button></div>`;
    $('#sb').onclick = e => { e.stopPropagation(); this.toggle('start'); };
    if ($('#sf')) $('#sf').onclick = e => { e.stopPropagation(); this.toggle('start', true); };
    $('#tnet').onclick = e => { e.stopPropagation(); this.toggle('quick'); };
    $('#tclk').onclick = e => { e.stopPropagation(); this.toggle('cal'); };
    hold($('#sb'), null, (_, x, y) => this.winx(x, y));
    this.tray(); this.tasks();
  },
  winx(x, y) {
    menu(x, y - 260, [['Task Manager', () => run('task')], ['Terminal', () => run('term')], ['Settings', () => run('settings')], ['File Explorer', () => run('explorer')], ['Run…', runBox], '-', ['Restart', () => Power.restart()], ['Shut down', () => Power.off()]]);
  },
  tasks() {
    const t = $('#tasks'); if (!t) return;
    const pin = ['fluent', 'ten', 'metro', 'aero'].includes(V().fam) ? ['explorer', ...(APPS.edge.when() ? ['edge'] : []), 'settings'] : [];
    const label = !pin.length, items = [];
    if (!label) { [...new Set([...pin, ...WM.list.map(w => w.id)])].forEach(id => { const ws = WM.list.filter(w => w.id === id); items.push(`<button class="tk ${ws.length ? 'run' : ''} ${ws.includes(WM.cur) ? 'act' : ''}" data-id="${id}" aria-label="${esc(appName(id))}">${appIcon(id)}</button>`); }); }
    else WM.list.forEach(w => items.push(`<button class="tk lab ${w === WM.cur ? 'act' : ''}" data-key="${w.key}">${appIcon(w.id)}<span>${esc(w.name)}</span></button>`));
    const pop = window.Virus?.active.get('idiot')?.count || 0;   // its windows crowd the taskbar too
    if (pop) items.push(...Array(label ? Math.min(pop, 6) : 1).fill(`<button class="tk run ${label ? 'lab' : ''}" aria-label="You are an idiot!">${ICON[olderThan('10') ? 'ie' : 'edge']}${label ? '<span>You are an idiot!</span>' : `<sup>${pop}</sup>`}</button>`));
    t.innerHTML = items.join('');
  },
  tray() {
    const c = $('#tclk'); if (!c) return; const d = new Date();
    c.innerHTML = `<span>${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>` + (['fluent', 'ten', 'metro', 'aero'].includes(V().fam) ? `<span>${d.toLocaleDateString([], { day: 'numeric', month: 'numeric', year: 'numeric' })}</span>` : '');
    $('#tbat').innerHTML = Battery.icon() + `<em>${Battery.text()}</em>`; $('#tbat').setAttribute('aria-label', 'Battery ' + Battery.text());
    $('#tvol').innerHTML = S.vol ? ICON.vol : ICON.mute;
  },
  shut() { $('#fly').innerHTML = ''; $('#fly').className = ''; $('#ctx').innerHTML = ''; this.cur = null; },
  toggle(k, focus) {
    if (this.cur === k) return this.shut(); this.shut(); this.cur = k; $('#fly').className = 'open k-' + k; this[k + 'Panel'](focus); Snd.play('tick');
  },
  startPanel(focus) {
    const f = V().fam, list = appList(), btn = (id, c = 'sa') => `<button class="${c}" data-run="${id}">${appIcon(id)}<span>${esc(appName(id))}</span></button>`;
    const user = `<span class="usr">${ICON.user}<span>${esc(S.user)}</span></span>`, search = `<label class="sbox">${ICON.search}<input placeholder="Search apps" aria-label="Search apps" autocomplete="off"></label>`;
    const power = `<button class="pw" data-pw aria-label="Power">${ICON.power}</button>`;
    const recent = S.files.filter(x => x.type === 'txt' || x.type === 'img').sort((a, b) => b.t - a.t).slice(0, 4);
    const tileCol = ['#0078d4', '#107c10', '#5c2d91', '#b4460b', '#008272', '#a4262c', '#2b579a', '#986f0b'];
    const tiles = list.map((id, i) => `<button class="tile ${i % 5 === 0 ? 'wide' : ''}" style="--c:${tileCol[i % 8]}" data-run="${id}">${appIcon(id)}<span>${esc(appName(id))}</span></button>`).join('');
    const H = {
      fluent: () => `${search}<h3>Pinned</h3><div class="grid res">${list.map(i => btn(i)).join('')}</div><h3 class="rec">Recommended</h3><div class="recs rec">${recent.map(r => `<button data-file="${r.id}">${fileIcon(r)}<span>${esc(r.name)}</span></button>`).join('')}</div><footer>${user}${power}</footer>`,
      ten: () => `<div class="rail">${ICON.user}<i></i><button data-run="settings" aria-label="Settings">${ICON.settings}</button>${power}</div><div class="col">${search}<div class="res">${list.slice().sort((a, b) => appName(a).localeCompare(appName(b))).map(i => btn(i)).join('')}</div></div><div class="tiles">${tiles}</div>`,
      metro: () => `<header><h1>Start</h1>${user}${power}</header><div class="tiles res"><button class="tile wide desk" data-desk><span>Desktop</span></button>${tiles}</div>${search}`,
      aero: () => `<div class="lc"><div class="res">${list.map(i => btn(i)).join('')}</div>${search}</div><div class="rc">${user}<button data-dir="documents">Documents</button><button data-dir="pictures">Pictures</button><button data-dir="root">Computer</button><button data-run="settings">Control Panel</button><button data-runbox>Run…</button><button class="sd" data-pw>Shut down ▸</button></div>`,
      luna: () => `<header>${user}</header><div class="two"><div class="lc res">${list.map(i => btn(i)).join('')}</div><div class="rc"><button data-dir="documents"><b>My Documents</b></button><button data-dir="pictures"><b>My Pictures</b></button><button data-dir="root"><b>My Computer</b></button><hr><button data-run="settings">Control Panel</button><button data-runbox>Run…</button></div></div><footer><button data-pw>${ICON.power} Turn Off Computer</button></footer>`,
      classic: () => `<div class="side"><span>${esc(V().name)}</span></div><div class="lc res">${list.map(i => btn(i)).join('')}<hr><button class="sa" data-runbox>${ICON.exe}<span>Run…</span></button><button class="sa" data-pw>${ICON.pc}<span>Shut Down…</span></button></div>`,
      win3: () => `<div class="lc res">${list.map(i => btn(i)).join('')}<hr><button class="sa" data-runbox><span>Run…</span></button><button class="sa" data-pw><span>Exit Windows…</span></button></div>`
    };
    H.win1 = H.win3;
    const p = mk(`<div class="panel start">${H[f]()}</div>`); $('#fly').append(p);
    const q = $('.sbox input', p);
    if (q) { q.oninput = () => { const s = q.value.toLowerCase(); $$('[data-run]', $('.res', p)).forEach(b => b.style.display = b.textContent.toLowerCase().includes(s) ? '' : 'none'); }; q.onkeydown = e => { if (e.key === 'Enter') $$('[data-run]', $('.res', p)).find(b => b.style.display !== 'none')?.click(); }; if (focus) q.focus(); }
    p.onclick = e => {
      e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('pw' in d) { const r = b.getBoundingClientRect(); return menu(r.left - 60, r.top - 130, [['Lock', () => Power.login()], ['Restart', () => Power.restart()], ['Shut down', () => Power.off()]]); }
      this.shut(); if (d.run) run(d.run); else if (d.file) openFile(d.file); else if (d.dir) run('explorer', d.dir); else if ('runbox' in d) runBox();
    };
  },
  quickPanel() {
    const p = mk(`<div class="panel quick"><div class="qg"><button data-q="wifi" class="on">${ICON.wifi}<span>Wi-Fi</span></button><button data-q="night" class="${S.night ? 'on' : ''}"><u>☾</u><span>Night light</span></button><button data-q="dark" class="${S.dark ? 'on' : ''}"><u>◐</u><span>Dark mode</span></button></div>
      <label><u>☀</u><input type="range" min="20" max="100" value="${S.bright}" data-r="bright" aria-label="Brightness"></label><label>${ICON.vol}<input type="range" min="0" max="100" value="${S.vol}" data-r="vol" aria-label="Volume"></label>
      <button class="qb" data-q="bat"></button></div>`);
    const bat = () => $('.qb', p).innerHTML = `${Battery.icon()}<b>${Battery.text()}</b><span>${Battery.charging ? 'Charging. ' : ''}${esc(Battery.about())}</span>`;
    bat(); this.batPanel = bat;
    p.oninput = e => { const k = e.target.dataset.r; if (!k) return; S[k] = +e.target.value; save(); this.theme(); this.tray(); };
    p.onchange = e => { if (e.target.dataset.r === 'vol') Snd.play('ding'); };
    p.onclick = e => {
      e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const q = b.dataset.q;
      if (q === 'bat') { this.shut(); return run('settings', 'battery'); }
      if (q === 'night' || q === 'dark') { S[q] = !S[q]; save(); this.theme(); }
      b.classList.toggle('on');
    };
    $('#fly').append(p);
  },
  calPanel() {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
    $('#fly').append(mk(`<div class="panel cal"><b>${d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b><div class="cg">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<i>${x}</i>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: n }, (_, i) => `<span class="${i + 1 === d.getDate() ? 'td' : ''}">${i + 1}</span>`).join('')}</div></div>`));
  },
  init() {
    const ic = $('#icons');
    tapOpen(ic, '.ic', el => this.openIcon(el));
    hold(ic, null, (_, x, y) => {
      const el = document.elementFromPoint(x, y)?.closest('.ic');
      if (el?.dataset.file) return fileMenu(el.dataset.file, x, y);
      if (el) return menu(x, y, [['Open', () => this.openIcon(el)], el.dataset.app === 'binapp' && ['Empty Recycle Bin', emptyBin]]);
      menu(x, y, [['Refresh', () => this.icons()], ['New folder', () => newItem('desktop', 'dir')], ['New text document', () => newItem('desktop', 'txt')], '-', ['Personalise', () => run('settings', 'look')], ['Change Windows version', () => run('update')], ['Task Manager', () => run('task')]]);
    });
    $('#tasks'); $('#bar').addEventListener('click', e => {
      const b = e.target.closest('.tk[data-id],.tk[data-key]'); if (!b) return;
      if (b.dataset.key) { const w = WM.list.find(w => w.key === b.dataset.key); return w === WM.cur ? WM.min(w) : WM.focus(w); }
      const ws = WM.list.filter(w => w.id === b.dataset.id); if (!ws.length) return run(b.dataset.id);
      if (ws.length === 1) return ws[0] === WM.cur ? WM.min(ws[0]) : WM.focus(ws[0]);
      const r = b.getBoundingClientRect(); menu(r.left, r.top - 40 * ws.length - 14, ws.map(w => [w.name, () => WM.focus(w)]));
    });
    hold($('#bar'), '.tk[data-id],.tk[data-key]', (b, x, y) => { const ws = WM.list.filter(w => w.key === b.dataset.key || w.id === b.dataset.id); menu(x, y - 100, [b.dataset.id && [appName(b.dataset.id), () => run(b.dataset.id)], ws.length && ['Close', () => ws.forEach(w => WM.close(w))], ['Task Manager', () => run('task')]]); });
    addEventListener('click', e => { if (!e.target.closest('#fly .panel,#bar,#ctx')) this.shut(); else if (!e.target.closest('#ctx')) $('#ctx').innerHTML = ''; });
    $('#wall').onclick = () => WM.blur();
    // Windows 8 had no Start button: its hot corner is the invisible #sb.
    addEventListener('keydown', e => { if (e.key === 'Escape') this.shut(); });
    addEventListener('resize', () => WM.refit());
    addEventListener('files', () => this.icons());
    setInterval(() => this.tray(), 5000);
    addEventListener('battery', e => {
      this.tray(); this.batPanel?.(); const was = e.detail, l = Battery.level;
      if (Battery.charging && !was.c && was.s !== 'none') { Snd.play('plug'); toast('Charging', `Battery at ${l}%`, 'pc'); if (Battery.source !== 'link') unlock('charge'); }
      if (!Battery.charging) for (const t of [5, 20]) if (l <= t && (was.l === null || was.l > t)) { toast('Battery is low', `${l}% remaining. Plug in your ${Battery.source === 'web' ? 'device' : 'iPhone'} soon.`, 'pc'); break; }
    });
    document.addEventListener('gesturestart', e => e.preventDefault());
  }
};
async function emptyBin() { if (!FS.kids('bin').length) return; if (await ask({ title: 'Recycle Bin', icon: 'bin', text: `Permanently delete ${FS.kids('bin').length} item(s)?`, buttons: [['Yes', true], ['No', false]] })) { FS.purge('bin'); FS.changed(); } }
async function runBox() {
  const c = await ask({ title: 'Run', text: 'Type the name of a program, and Windows will open it for you.', input: '', buttons: [['OK', true], ['Cancel', false]] });
  if (c) { if (!runCmd(c)) err(`Windows cannot find '${c}'. Check the name and try again.`, c); }
}
function runCmd(c) {
  c = c.toLowerCase().trim().replace(/\.exe$/, '');
  const m = { cmd: 'term', powershell: 'term', wt: 'term', taskmgr: 'task', mspaint: 'paint', calc: 'calc', notepad: 'notepad', explorer: 'explorer', iexplore: 'edge', msedge: 'edge', winmine: 'mines', control: 'settings', 'ms-settings:': 'settings', winver: 'winver', snake: 'snake' }[c] || (APPS[c] && !APPS[c].hidden ? c : null);
  if (m) { run(m); return true; }
  const v = Virus.byName(c); if (v) { Virus.start(v); return true; }
  if (c === 'shutdown -a' || c === 'shutdown /a') { if (!Virus.abort()) err('There is no shutdown in progress. (1116)'); return true; }
  if (/^shutdown/.test(c)) { /r/.test(c.slice(8)) ? Power.restart() : Power.off(); return true; }
  return false;
}

/* ---------- Full-screen states: boot, login, setup, blue screen, off ---------- */
const Power = {
  run: 0, timers: [],
  show(html, cls) { const s = $('#screen'); s.className = 'open ' + cls; s.innerHTML = html; s.onclick = null; return s; },
  hide() { const s = $('#screen'); s.classList.add('fade'); setTimeout(() => { if (s.classList.contains('fade')) { s.className = ''; s.innerHTML = ''; } }, 300); },
  later(f, ms) { this.timers.push(setTimeout(f, ms)); }, tick(f, ms) { const t = setInterval(f, ms); this.timers.push(t); return t; },
  clear() { this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); this.timers = []; Virus.stopAll(); WM.closeAll(); $('#modal').innerHTML = ''; $('#toasts').innerHTML = ''; Shell.shut(); Snd.hush(); },
  start() { Battery.init(); Shell.init(); this.boot(); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); },
  spinner: '<div class="dots"><i></i><i></i><i></i><i></i><i></i></div>',
  boot() {
    this.clear(); Shell.draw(); if (S.brick) return this.recover();
    const v = V(), f = v.fam, s = this.show({
      fluent: `<div class="bl">${logo()}</div>${this.spinner}`, ten: `<div class="bl">${logo()}</div>${this.spinner}`, metro: `<div class="bl">${logo()}</div>${this.spinner}`,
      aero: `<div class="bl">${logo()}</div><p>Starting ${v.name}</p><div class="xpb"><i></i></div>`, luna: `<div class="bl">${logo()}</div><h1>Windows <sup>xp</sup></h1><div class="xpb"><i></i></div>`,
      classic: `<div class="bl">${logo()}</div><h1>${v.name}</h1><div class="xpb"><i></i></div><p>Starting up…</p>`, win3: `<div class="bl">${logo()}</div><h1>${v.name}</h1><p>Loading Program Manager…</p>`, win1: `<h1>WINDOWS</h1><p>Version 1.01</p><p>Loading…</p>`
    }[f], 'boot b-' + f);
    let done = false; const next = () => { if (done) return; done = true; this.timers.forEach(clearTimeout); this.timers = []; this.login(); };
    this.later(next, 2900); this.later(() => { s.onclick = next; }, 500);
  },
  login() {
    const f = V().fam; Shell.shut();
    if (['classic', 'win3', 'win1'].includes(f)) return this.desktop();
    const d = new Date(), lock = ['fluent', 'ten', 'metro'].includes(f);
    const s = this.show(lock ? `<div class="lk"><h1>${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '')}</h1><p>${d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</p><small>Tap to sign in</small><span class="lb">${Battery.icon()} ${Battery.text()}</span></div>` : '', 'login l-' + f);
    s.style.setProperty('--w', $('#wall').style.background || '#0a5fb4');
    const sign = () => {
      s.classList.add('sign'); s.innerHTML = `<div class="lu">${f === 'luna' ? '<p>To begin, click your user name</p>' : ''}<span class="av">${ICON.user}</span><h2>${esc(S.user)}</h2><button class="btn pri">Sign in</button></div>`;
      const go = () => { Snd.wake(); $('.lu', s).innerHTML = `${this.spinner}<h2>Welcome</h2>`; s.onclick = null; setTimeout(() => this.desktop(), 800); };
      s.onclick = go;
    };
    if (lock) s.onclick = sign; else sign();
  },
  desktop() {
    this.hide(); Shell.draw(); setTimeout(() => Snd.play('start'), 150);
    S.seen[S.ver] = 1; save(); if (S.ver === '1.0') unlock('origin'); if (VERSIONS.every(v => S.seen[v.id])) unlock('all');
    if (!S.tip) { S.tip = 1; save(); toast('Welcome to Pocket PC 11', 'Tap an icon twice to open it. Hold to right-click.', 'pc', ['Read me', () => openFile('readme')]); }
    else if (S.ver === '8') toast('Where is Start?', 'Windows 8 removed it. Tap the bottom-left corner.', 'pc');
  },
  off() {
    this.clear(); Snd.play('bye'); const old = olderThan('2000');
    this.show(`<div class="lu">${this.spinner}<h2>Shutting down</h2></div>`, 'work');
    this.later(() => { this.show(old ? `<h1 class="safe">It's now safe to turn off<br>your computer.</h1><small>Tap to turn it back on</small>` : '<small>Tap to turn on</small>', 'off').onclick = () => { Snd.wake(); this.boot(); }; }, 1700);
  },
  restart() { this.clear(); Snd.play('bye'); this.show(`<div class="lu">${this.spinner}<h2>Restarting</h2></div>`, 'work'); this.later(() => this.boot(), 1500); },
  bsod(code, brick = '') {
    this.clear(); S.brick = brick; save(); Snd.play('boom'); unlockLater('bsod');
    const f = V().fam, modern = ['fluent', 'ten', 'metro'].includes(f);
    if (modern) {
      this.show(`<div class="bs"><h1>:(</h1><h2>Your ${f === 'metro' ? 'PC' : 'device'} ran into a problem and needs to restart. We're just collecting some error info, and then we'll restart for you.</h2><h2><span id="pc">0</span>% complete</h2><p>Stop code: ${code}</p><p>This is part of the game. Your real phone is fine.</p></div>`, 'bsod new');
      let p = 0; const t = this.tick(() => { p = Math.min(100, p + 4 + rnd(12)); const e = $('#pc'); if (e) e.textContent = p; if (p >= 100) { clearInterval(t); this.later(() => this.boot(), 700); } }, 330);
    } else {
      const s = this.show(olderThan('2000') ? `<div class="bs mid"><b>&nbsp;Windows&nbsp;</b><p>A fatal exception 0E has occurred at 0028:C0011E36 in VXD VMM(01) + 00010E36. The current application will be terminated.</p><p>*&nbsp; Tap anywhere to restart your computer.<br>*&nbsp; This is part of the game. Your real phone is fine.</p><p class="c">Tap to continue _</p></div>`
        : `<div class="bs"><p>A problem has been detected and Windows has been shut down to prevent damage to your computer.</p><p>${code}</p><p>If this is the first time you've seen this Stop error screen, restart your computer. If this screen appears again, stop running viruses.</p><p>Technical information:</p><p>*** STOP: 0x000000EF (0xFFFFFA80, 0x00000000, 0x00000000, 0x00000000)</p><p>This is part of the game. Your real phone is fine.</p><p>Tap to restart _</p></div>`, 'bsod old');
      this.later(() => { s.onclick = () => this.boot(); }, 700);
    }
  },
  recover() {
    if (S.brick === 'memz') {
      const s = this.show(`<div class="cat"><div class="rb"></div><span>🐱</span></div><h2>Your computer has been trashed by MEMZ.</h2><p>Enjoy the cat.</p><button class="btn pri">Repair this PC</button>`, 'nyan');
      let i = 0; const notes = [523, 659, 784, 659, 587, 740, 880, 740]; this.tick(() => Snd.tone(notes[i++ % 8] * (i % 16 < 8 ? 1 : .89), 0, .16, 'square', .05), 190);
      unlockLater('memz'); $('button', s).onclick = () => this.repair();
    } else {
      const s = this.show(`<div class="bs"><h2>Recovery</h2><p>Your PC couldn't start because an operating system file is missing.</p><p>File: \\Windows\\System32\\kernel32.dll</p><button class="btn pri">Repair this PC</button></div>`, 'bsod new'); $('button', s).onclick = () => this.repair();
    }
  },
  repair() {
    S.brick = ''; for (const f of DEFAULT_FILES()) if (['windows', 'sys32', 'k32', 'nt', 'hal'].includes(f.id) && !FS.get(f.id)) S.files.push(f); save();
    this.setup(S.ver, 'Repairing');
  },
  /* Upgrade or downgrade. Each era gets its own installer. Files are kept. */
  setup(to, verb = 'Installing') {
    const from = S.ver, v = VERSIONS.find(x => x.id === to), f = v.fam; this.clear();
    const steps = ['Copying Windows files', 'Getting files ready', 'Installing features', 'Installing updates', 'Finishing up'];
    const li = '<ul>' + steps.map(s => `<li>${s}</li>`).join('') + '</ul>';
    const kind = ['fluent', 'ten', 'metro'].includes(f) ? 'new' : f === 'aero' ? 'aero' : f === 'luna' ? 'xp' : f === 'classic' ? 'classic' : 'text';
    this.show({
      new: `<div class="lu">${this.spinner}<h2>${verb} ${v.name}</h2><h2><span class="p">0</span>% complete</h2><p>Don't turn off your computer. Your files will be kept.</p></div>`,
      aero: `<div class="win on"><div class="tb"><span class="tt">Install Windows</span></div><div class="wb"><h2>${verb} ${v.name}…</h2><p>Your computer will restart when this is done.</p>${li}<div class="pb"><i></i></div></div></div>`,
      xp: `<div class="xl">${li}<p>Setup will complete in approximately:<br><b class="mins">39 minutes</b></p></div><div class="xr"><h2>${verb} ${v.name}</h2><p>Sit back and relax. ${v.note}</p><p>Your files will be kept.</p><div class="pb"><i></i></div></div>`,
      classic: `<h1>${v.name} Setup</h1><div class="win on"><div class="tb"><span class="tt">${v.name} Setup</span></div><div class="wb"><p class="st"></p><div class="pb"><i></i></div><p><span class="p">0</span>%</p></div></div>`,
      text: `<div class="tx"><p>${v.name} Setup</p><hr><p>Please wait while Setup copies files to your hard disk.</p><p class="st"></p><div class="pb"><i></i></div><p><span class="p">0</span>%</p></div>`
    }[kind], 'setup s-' + kind);
    let p = 0; const t = this.tick(() => {
      p = Math.min(100, p + rnd(4) + (Math.random() < .12 ? 5 : 0)); const i = Math.min(4, Math.floor(p / 20)), s = $('#screen');
      $$('.p', s).forEach(e => e.textContent = p); $$('.pb i', s).forEach(e => e.style.width = p + '%'); $$('.st', s).forEach(e => e.textContent = steps[i] + '…');
      $$('li', s).forEach((e, n) => e.className = n < i || p === 100 ? 'ok' : n === i ? 'now' : ''); if ($('.mins', s)) $('.mins', s).textContent = Math.max(1, Math.round(39 * (1 - p / 100))) + ' minutes';
      if (p >= 100) { clearInterval(t); this.later(() => { S.ver = to; S.brick = ''; save(); this.boot(); if (from !== to) unlockLater(age(to) > age(from) ? 'down' : 'up'); }, 700); }
    }, 130);
  }
};
/* Unlock once the desktop is visible, so the toast is seen. */
function unlockLater(id) { const t = setInterval(() => { if (!$('#screen').classList.contains('open')) { clearInterval(t); setTimeout(() => unlock(id), 900); } }, 500); }
