'use strict';
/* Windows, taskbar, Start, flyouts, dialogs, power, setup. */
const APPS = {};                       // filled by apps.js
const appName = id => { const n = APPS[id].name; return typeof n === 'function' ? n() : n; };
const appIcon = id => tile(id, ICON[APPS[id].icon]);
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
    const y = $('#mb').offsetHeight, b = $('#bar'); return { x: 0, y, w: innerWidth, h: b.offsetTop - y - 4 };
  },
  open(id, args) {
    const A = APPS[id]; if (!A) return;
    if (A.single) { const o = this.list.find(w => w.id === id); if (o) { this.focus(o); if (args !== undefined) o.nav?.(args); return o; } }
    const a = this.area(), i = this.n++ % 5;
    const phone = innerWidth <= 600, w = phone ? a.w - 10 : Math.min(A.w || 520, a.w - 12), h = Math.min(phone ? Math.max((A.h || 400) * 1.18, A.fixed ? 0 : a.h * .82) : A.h || 400, a.h - 12);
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
    if (olderThan('12')) return null;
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
  /* Windows shrink into, and grow out of, their dock icon. */
  fly(W, out, then) {
    const d = $(`#bar [data-id="${W.id}"]`)?.getBoundingClientRect(), r = W.el.getBoundingClientRect(); if (!d || !r.width || S.calm || olderThan('7')) return then?.();
    const dx = d.left + d.width / 2 - r.left - r.width / 2, dy = d.top - r.top - r.height / 2, k = [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .55}px,${dy * .5}px) scale(.62,.8)`, opacity: .95, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.06,.1)`, opacity: .1 }];
    const a = W.el.animate(out ? k : k.reverse().map(({ offset, ...f }) => offset ? { ...f, offset: 1 - offset } : f), { duration: 380, easing: 'cubic-bezier(.4,.1,.3,1)' }); a.onfinish = () => then?.();
  },
  min(W) { if (W.min) return; W.min = true; this.fly(W, true, () => { if (W.min) W.el.classList.add('mini'); }); const n = this.list.filter(w => !w.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; n ? this.focus(n) : this.blur(); },
  focus(W) {
    const back = W.min && W.el.classList.contains('mini'); W.min = false; W.el.classList.remove('mini'); if (back) this.fly(W, false); W.el.style.zIndex = (W.app.top ? 90000 : 0) + ++this.z;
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
  if (f.parent === 'bin') { const r = await ask({ title: f.name, text: 'This item is in the Bin.', buttons: [['Restore', true], ['Close', false]] }); if (r) FS.restore(id); return; }
  if (window.Virus?.locked(f)) return err('This file is locked. The WannaCry window has the details.', f.name + '.locked');
  if (f.type === 'dir') return run('explorer', id);
  if (f.type === 'txt') return run('notepad', id);
  if (f.type === 'img') return run('photos', id);
  if (f.type === 'dll') return err(`${f.name} is a system file and cannot be opened.`, f.name);
  if (f.type === 'exe') return launchExe(f);
}
async function launchExe(f) {
  let ok = true;
  if (!olderThan('12')) ok = await ask({ title: 'Guardian', icon: 'shield', html: `<h2>“${esc(f.name)}” was not opened</h2><p>Guardian could not check this app for viruses. Opening it might put your pretend computer at risk.</p>`, buttons: [["Don't Open", false], ['Open Anyway', true]], tone: 'error', cls: 'guard' });
  else if (!olderThan('7')) ok = await ask({ title: f.name, icon: WARNI, text: `“${f.name}” came from the internet. Are you sure you want to open it?`, buttons: [['Cancel', false], ['Open', true]], tone: 'error', cls: 'guard' });
  if (ok) Virus.start(f.data);
}
async function trash(id) {
  const f = FS.get(id); if (!f) return;
  if (FS.fixed(id) || id === 'lab' && window.Virus?.active.size) return err(`${f.name} is in use and cannot be deleted.`);
  if (['sys32', 'k32', 'nt', 'hal'].includes(id)) {
    const y = await ask({ title: 'Delete ' + f.name, icon: WARNI, text: `Lumen OS needs ${f.name} to work. Deleting it will break this pretend computer.\n\nDelete it anyway?`, buttons: [['No', false], ['Yes, delete it', true]], tone: 'error' });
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
  const f = FS.add(parent, type === 'dir' ? 'New folder' : 'New Text Document.txt', type); if (!f) return err('There is no space left on this pretend computer.');
}
const fileIcon = f => window.Virus?.on('love') ? ICON.heart : f.type === 'exe' ? ICON.exe : f.type === 'dir' ? (f.id === 'c' ? ICON.pc : f.id === 'bin' ? ICON.bin : ICON.folder) : ICON[f.type] || ICON.txt;
const fileMenu = (id, x, y) => {
  const f = FS.get(id), inBin = f.parent === 'bin';
  menu(x, y, [inBin ? ['Restore', () => FS.restore(id)] : ['Open', () => openFile(id)], '-', !inBin && ['Rename', () => rename(id)], ['Delete', () => trash(id)], '-', ['Get Info', () => ask({ title: f.name + ' Info', html: `<span class="pi">${fileIcon(f)}</span><b>${esc(f.name)}</b><p>Location: ${esc(FS.path(f.parent) || 'Pocket Disk')}</p><p>Changed: ${new Date(f.t).toLocaleString()}</p>${f.type === 'exe' ? `<p>${esc(Virus.info(f.data))}</p>` : ''}` })]]);
};

/* ---------- Liquid glass ----------
   iOS web views cannot bend what is behind an element, so we do the optics ourselves:
   around the curved rim each pixel looks up the wallpaper at the spot a thick lens would
   show, with red, green and blue bent by slightly different amounts, plus lit edges.
   The middle stays clear so the live backdrop shows through. */
const Glass = {
  key: '', data: null, k: 2,
  async load() {
    const w = Shell.wall(), key = [w, innerWidth, innerHeight].join(); if (key === this.key) return !!this.data;
    this.key = key; const im = new Image(); im.src = wallUri(w); try { await im.decode(); } catch { return false; } if (key !== this.key) return false;
    const c = document.createElement('canvas'), k = this.k, W = c.width = innerWidth * k, H = c.height = innerHeight * k, g = c.getContext('2d', { willReadFrequently: true }), s = Math.max(W, H);
    g.drawImage(im, (W - s) / 2, (H - s) / 2, s, s); try { this.data = g.getImageData(0, 0, W, H); } catch { this.data = null; } return !!this.data;
  },
  async paint(el) {
    if (!el || V().fam !== 'glass' || !await this.load() || !el.isConnected) return $('.lens', el || document)?.remove();
    const w = el.offsetWidth, h = el.offsetHeight, x0 = el.offsetLeft, y0 = el.offsetTop, id = [this.key, w, h, x0, y0, S.dark].join(); if (el.lens === id && $('.lens', el)) return; el.lens = id;
    let c = $('.lens', el); if (!c) { c = mk('<canvas class="lens" aria-hidden="true"></canvas>'); el.prepend(c); }
    const k = this.k, W = c.width = w * k, H = c.height = h * k, g = c.getContext('2d'), out = g.createImageData(W, H), o = out.data, src = this.data, D = src.data, SW = src.width, SH = src.height;
    const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20, w / 2, h / 2) * k, bz = Math.min(20 * k, Math.min(W, H) * .36);
    const at = (x, y, ch) => D[(clamp(y | 0, 0, SH - 1) * SW + clamp(x | 0, 0, SW - 1)) * 4 + ch];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + .5 - W / 2, py = y + .5 - H / 2, qx = Math.abs(px) - W / 2 + rad, qy = Math.abs(py) - H / 2 + rad;
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), l = Math.hypot(ox, oy), d = rad - l - Math.min(Math.max(qx, qy), 0); if (d < 0 || d > bz) { if (d > bz && qx < 0 && qy < 0) x = Math.max(x, Math.min(W - 1 - x, W - bz - rad | 0)); continue; }
      let nx, ny; if (l) { nx = ox / l * Math.sign(px); ny = oy / l * Math.sign(py); } else if (qx > qy) { nx = Math.sign(px); ny = 0; } else { nx = 0; ny = Math.sign(py); }
      const t = 1 - d / bz, bend = bz * 1.9 * (1 - Math.sqrt(1 - t * t * .98)), i = (y * W + x) * 4, sx = x + x0 * k, sy = y + y0 * k;
      const lit = Math.abs(nx * -.5 + ny * -.86) ** 2.2, edge = d < 2.4 ? (1 - d / 2.4) : 0, glow = t ** 5 * lit * 60 + edge * (60 + lit * 190), dim = S.dark ? .8 : 1;
      for (let ch = 0; ch < 3; ch++) { const b = bend * (1 + ch * .075); o[i + ch] = at(sx - nx * b, sy - ny * b, ch) * dim + 12 + glow; }
      o[i + 3] = 255 * Math.min(1, t * t * 1.7) * Math.min(1, d * 1.2);
    }
    g.putImageData(out, 0, 0);
  }
};

/* ---------- Desktop, menu bar, dock ---------- */
const Shell = {
  wall() { const v = V(); return S.wall[v.id] || (S.dark && v.id === '26' ? 'dusk' : v.wall); },
  theme() {
    const v = V(), b = document.body, dark = S.dark && ['glass', 'flat', 'thin'].includes(v.fam);
    b.className = `f-${v.fam}${dark ? ' dark' : ''}${S.calm ? ' calm' : ''}`; b.style.setProperty('--accent', S.accent);
    $('#wall').style.background = wallCss(this.wall()); Glass.paint($('#bar'));
    $('#night').style.display = S.night ? 'block' : 'none'; $('#dim').style.opacity = (100 - S.bright) / 100 * .7;
  },
  draw() { this.theme(); this.icons(); this.bar(); this.shut(); },
  icons() {
    $('#icons').innerHTML = `<button class="ic" data-app="pc"><span>${Virus.on('love') ? ICON.heart : ICON.pc}</span><b>Pocket Disk</b></button>` + FS.kids('desktop').map(f => `<button class="ic" data-file="${f.id}"><span>${fileIcon(f)}</span><b>${esc(Virus.locked(f) ? f.name + '.locked' : f.name)}</b></button>`).join('');
  },
  openIcon(el) { el.classList.remove('sel'); el.dataset.app ? run('explorer', 'root') : openFile(el.dataset.file); },
  bar() {
    $('#mb').innerHTML = `<div class="ml"><button data-m="sys" class="lg0" aria-label="System menu">${logo()}</button><button data-m="app" class="an"></button><button data-m="file">File</button><button data-m="win">Window</button><button data-m="go" class="wide-only">Go</button></div>
      <div class="mr"><button id="tbat" data-m="quick"></button><button data-m="start" aria-label="Search">${ICON.search}</button><button data-m="quick" aria-label="Control panel"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.500" width="18" height="6.500" rx="3.250" fill="none" stroke="currentColor" stroke-width="1.700"/><circle cx="7" cy="7.750" r="1.800" fill="currentColor"/><rect x="3" y="13.500" width="18" height="6.500" rx="3.250" fill="currentColor"/></svg></button><button id="tclk" data-m="cal" aria-label="Calendar"></button></div>`;
    this.tray(); this.tasks();
  },
  menus: {
    sys: () => [['About This Pocket Book', () => run('winver')], ['System Settings…', () => run('settings')], ['Software Update…', () => run('update')], '-', ['Activity', () => run('task')], ['Terminal', () => run('term')], '-', ['Lock Screen', () => Power.login()], ['Restart…', () => Power.restart()], ['Shut Down…', () => Power.off()]],
    app: () => { const w = WM.cur; return w ? [['About ' + appName(w.id), () => run('winver')], ['Quit ' + appName(w.id), () => WM.list.filter(x => x.id === w.id).forEach(x => WM.close(x))]] : [['About Files', () => run('winver')], ['Empty Bin…', emptyBin]]; },
    file: () => { const w = WM.cur; return [['New Files Window', () => run('explorer')], ['New Note', () => run('notepad')], ['New Folder', () => newItem('desktop', 'dir')], '-', ['Close Window', () => w && WM.close(w), !w]]; },
    win: () => { const w = WM.cur; return [['Minimise', () => WM.min(w), !w], ['Zoom', () => WM.max(w), !w || w.app.fixed], WM.list.length && '-', ...WM.list.map(x => [x.name, () => WM.focus(x)])]; },
    go: () => ['documents', 'downloads', 'pictures', 'lab', 'bin'].filter(FS.get).map(i => [FS.get(i).name, () => run('explorer', i)])
  },
  tasks() {
    const t = $('#bar .dk'); if (!t) return; const pin = ['library', 'explorer', ...(APPS.edge.when() ? ['edge'] : []), 'notepad', ...(innerWidth <= 600 ? [] : ['paint']), 'settings'];
    const ids = [...new Set([...pin, ...WM.list.map(w => w.id)])], pop = Virus.active.get('idiot')?.count || 0;
    const item = (id, ic, nm, on) => `<button class="tk ${on ? 'run' : ''}" data-id="${id}" aria-label="${esc(nm)}"><span>${ic}</span></button>`;
    t.innerHTML = ids.map(id => id === 'library' ? item(id, tile(id, svg('<g fill="#fff"><rect x="7" y="7" width="14" height="14" rx="4"/><rect x="27" y="7" width="14" height="14" rx="7"/><rect x="7" y="27" width="14" height="14" rx="7"/><rect x="27" y="27" width="14" height="14" rx="4"/></g>')), 'Library') : item(id, appIcon(id), appName(id), WM.list.some(w => w.id === id))).join('')
      + (pop ? `<button class="tk run" aria-label="You are an idiot!"><span>${tile('trophy', GIGGLES.replace(/^<svg[^>]*>|<\/svg>$/g, m => m[1] === '/' ? '</g></svg>' : '<svg><g transform="scale(.4) translate(0 12)">'))}</span><sup>${pop}</sup></button>` : '') + '<i class="sp"></i>' + item('bin', tile('bin', ICON.bin), 'Bin');
    const n = t.children.length - 1, size = Math.min(innerHeight < 460 ? 46 : 62, (innerWidth - 40) / n - 5); $('#bar').style.setProperty('--dk', size + 'px');
    const an = $('#mb .an'); if (an) an.textContent = WM.cur ? appName(WM.cur.id) : 'Files'; Glass.paint($('#bar'));
  },
  tray() {
    const c = $('#tclk'); if (!c) return; const d = new Date();
    c.textContent = (innerWidth > 560 ? d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' : '') + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('#tbat').innerHTML = `<em>${Battery.text()}</em>` + Battery.icon(); $('#tbat').setAttribute('aria-label', 'Battery ' + Battery.text());
  },
  shut() { $('#fly').innerHTML = ''; $('#fly').className = ''; $('#ctx').innerHTML = ''; this.cur = null; },
  toggle(k) { if (this.cur === k) return this.shut(); this.shut(); this.cur = k; $('#fly').className = 'open k-' + k; this[k + 'Panel'](); Snd.play('tick'); Glass.paint($('#fly .panel')); $$('#fly .gl').forEach(e => e.classList.add('in')); },
  startPanel() {
    const p = mk(`<div class="panel start"><div class="scr"><label class="sbox">${ICON.search}<input placeholder="Search apps" aria-label="Search apps" autocomplete="off"></label><div class="grid">${appList().map(id => `<button class="sa" data-run="${id}">${appIcon(id)}<span>${esc(appName(id))}</span></button>`).join('')}</div></div></div>`); $('#fly').append(p);
    const q = $('input', p), all = $$('[data-run]', p); q.oninput = () => all.forEach(b => b.style.display = b.textContent.toLowerCase().includes(q.value.toLowerCase()) ? '' : 'none');
    q.onkeydown = e => { if (e.key === 'Enter') all.find(b => b.style.display !== 'none')?.click(); };
    p.onclick = e => { const b = e.target.closest('[data-run]'); if (b) { this.shut(); run(b.dataset.run); } };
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
      if (q === 'night' || q === 'dark') { S[q] = !S[q]; save(); this.theme(); $('#fly .panel').lens = ''; Glass.paint($('#fly .panel')); }
      b.classList.toggle('on');
    };
    $('#fly').append(p);
  },
  calPanel() {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
    $('#fly').append(mk(`<div class="panel cal"><b>${d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b><div class="cg">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<i>${x}</i>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: n }, (_, i) => `<span class="${i + 1 === d.getDate() ? 'td' : ''}">${i + 1}</span>`).join('')}</div></div>`));
  },
  init() {
    const ic = $('#icons'), bar = $('#bar'); bar.innerHTML = '<div class="dk"></div>';
    tapOpen(ic, '.ic', el => this.openIcon(el));
    hold(ic, null, (_, x, y) => {
      const el = document.elementFromPoint(x, y)?.closest('.ic');
      if (el?.dataset.file) return fileMenu(el.dataset.file, x, y); if (el) return menu(x, y, [['Open', () => this.openIcon(el)]]);
      menu(x, y, [['New Folder', () => newItem('desktop', 'dir')], ['New Text Document', () => newItem('desktop', 'txt')], '-', ['Change Wallpaper…', () => run('settings', 'look')], ['Change Version…', () => run('update')], ['Activity', () => run('task')]]);
    });
    $('#mb').addEventListener('click', e => {
      const b = e.target.closest('[data-m]'); if (!b) return; e.stopPropagation(); const m = b.dataset.m; if (!this.menus[m]) return this.toggle(m);
      const same = this.cur === 'm' + m; this.shut(); if (same) return; this.cur = 'm' + m; const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4, this.menus[m]());
    });
    /* Dock: slide to magnify, lift to open. */
    let on = false, x0 = 0, held, hot = null; const items = () => $$('.tk', bar);
    const wave = x => items().forEach(b => { const r = b.offsetLeft + bar.offsetLeft + b.offsetWidth / 2, d = r - x, s = x === null || S.calm || olderThan('10') ? 0 : Math.exp(-((d / 52) ** 2)); $('span', b).style.transform = s ? `translateX(${clamp(d / 60, -1, 1) * 9}px) scale(${1 + s * .55})` : ''; b.classList.toggle('hot', b === hot); });
    const under = x => items().find(b => { const l = b.offsetLeft + bar.offsetLeft; return x >= l - 3 && x <= l + b.offsetWidth + 3; });
    bar.addEventListener('pointerdown', e => { if (e.button) return; on = true; held = false; x0 = e.clientX; hot = under(x0); bar.setPointerCapture(e.pointerId); wave(x0);
      bar.t = setTimeout(() => { if (!on || !hot?.dataset.id || hot.dataset.id === 'library') return; held = true; const id = hot.dataset.id, ws = WM.list.filter(w => w.id === id); menu(x0 - 60, bar.offsetTop - 130 - ws.length * 38, id === 'bin' ? [['Open', () => run('explorer', 'bin')], ['Empty Bin…', emptyBin]] : [['New Window', () => run(id)], ...ws.map(w => [w.name, () => WM.focus(w)]), ws.length && '-', ws.length && ['Quit', () => ws.forEach(w => WM.close(w))]]); }, 520); });
    bar.addEventListener('pointermove', e => { if (Math.abs(e.clientX - x0) > 9) clearTimeout(bar.t); if (on || e.pointerType === 'mouse') { hot = on ? under(e.clientX) : null; wave(e.clientX); } });
    const end = open => e => { clearTimeout(bar.t); if (!on && open) return; on = false; const b = hot; hot = null; wave(null); if (open && !held && b && e.clientY > bar.offsetTop - 70) this.tap(b); };
    bar.addEventListener('pointerup', end(true)); bar.addEventListener('pointercancel', end(false)); bar.addEventListener('pointerleave', () => { if (!on) wave(null); });
    bar.addEventListener('contextmenu', e => e.preventDefault()); bar.addEventListener('keydown', e => { if (e.key === 'Enter') this.tap(e.target); });
    addEventListener('click', e => { if (!e.target.closest('#fly .panel,#mb,#ctx,#bar')) this.shut(); else if (!e.target.closest('#ctx,#bar')) $('#ctx').innerHTML = ''; });
    $('#wall').onclick = () => WM.blur();
    addEventListener('keydown', e => { if (e.key === 'Escape') this.shut(); });
    addEventListener('resize', () => { this.tray(); this.tasks(); WM.refit(); });
    addEventListener('files', () => this.icons()); setInterval(() => this.tray(), 5000);
    addEventListener('battery', e => {
      this.tray(); this.batPanel?.(); const was = e.detail, l = Battery.level;
      if (Battery.charging && !was.c && was.s !== 'none') { Snd.play('plug'); toast('Charging', `Battery at ${l}%`, 'pc'); if (Battery.source !== 'link') unlock('charge'); }
      if (!Battery.charging) for (const t of [5, 20]) if (l <= t && (was.l === null || was.l > t)) { toast('Battery is low', `${l}% remaining. Plug in your ${Battery.source === 'web' ? 'device' : 'iPhone'} soon.`, 'pc'); break; }
    });
    document.addEventListener('gesturestart', e => e.preventDefault());
  },
  tap(b) {
    const id = b.dataset.id; if (!id) return; if (id === 'library') return this.toggle('start'); this.shut(); if (id === 'bin') return run('explorer', 'bin');
    const ws = WM.list.filter(w => w.id === id); if (!ws.length) { if (!S.calm) $(`#bar [data-id="${id}"]`)?.animate([{ transform: 'none' }, { transform: 'translateY(-22px)' }, { transform: 'none' }, { transform: 'translateY(-9px)' }, { transform: 'none' }], { duration: 620, easing: 'ease-out' }); return run(id); }
    const w = ws.find(w => w === WM.cur); w ? WM.min(w) : WM.focus(ws.at(-1));
  }
};
async function emptyBin() { if (!FS.kids('bin').length) return; if (await ask({ title: 'Bin', icon: 'bin', text: `Permanently delete ${FS.kids('bin').length} item(s)?`, buttons: [['Yes', true], ['No', false]] })) { FS.purge('bin'); FS.changed(); } }
async function runBox() {
  const c = await ask({ title: 'Run', text: 'Type the name of an app to open.', input: '', buttons: [['OK', true], ['Cancel', false]] });
  if (c) { if (!runCmd(c)) err(`Lumen OS cannot find '${c}'. Check the name and try again.`, c); }
}
function runCmd(c) {
  c = c.toLowerCase().trim().replace(/\.app$/, '');
  const m = { cmd: 'term', powershell: 'term', wt: 'term', taskmgr: 'task', mspaint: 'paint', calc: 'calc', notepad: 'notepad', explorer: 'explorer', iexplore: 'edge', msedge: 'edge', winmine: 'mines', control: 'settings', 'ms-settings:': 'settings', winver: 'winver', snake: 'snake' }[c] || (APPS[c] && !APPS[c].hidden ? c : null);
  if (m) { run(m); return true; }
  const v = Virus.byName(c); if (v) { Virus.start(v); return true; }
  if (c === 'shutdown -a' || c === 'shutdown /a') { if (!Virus.abort()) err('There is no shutdown in progress.'); return true; }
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
    const v = V(), s = this.show(`<div class="bl">${logo()}</div>${v.fam === 'pixel' ? '<h1>Hello again.</h1>' : ''}<div class="pb bp"><i></i></div>`, 'boot b-' + v.fam);
    Snd.chime(); requestAnimationFrame(() => requestAnimationFrame(() => { const i = $('.bp i', s); if (i) i.style.width = '100%'; }));
    let done = false; const next = () => { if (done) return; done = true; this.timers.forEach(clearTimeout); this.timers = []; this.login(); };
    this.later(next, 3300); this.later(() => { s.onclick = next; }, 500);
  },
  login() {
    const f = V().fam; Shell.shut(); if (['plat', 'pixel'].includes(f)) return this.desktop();
    const d = new Date(), lock = ['glass', 'flat'].includes(f);
    const s = this.show(lock ? `<div class="lk"><p>${d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '')}</h1><span class="av">${ICON.user}</span><b>${esc(S.user)}</b><small>Tap to sign in</small><span class="lb">${Battery.icon()} ${Battery.text()}</span></div>` : '', 'login l-' + f);
    s.style.setProperty('--w', wallCss(Shell.wall()));
    if (lock) { s.onclick = () => { s.onclick = null; this.desktop(); }; return; }
    const sign = () => {
      s.classList.add('sign'); s.innerHTML = `<div class="lu"><span class="av">${ICON.user}</span><h2>${esc(S.user)}</h2><button class="btn pri">Sign in</button></div>`;
      const go = () => { Snd.wake(); $('.lu', s).innerHTML = `${this.spinner}<h2>Welcome</h2>`; s.onclick = null; setTimeout(() => this.desktop(), 800); };
      s.onclick = go;
    };
    sign();
  },
  desktop() {
    this.hide(); Shell.draw();
    S.seen[S.ver] = 1; save(); if (S.ver === '1') unlock('origin'); if (VERSIONS.every(v => S.seen[v.id])) unlock('all');
    if (!S.tip) { S.tip = 1; save(); toast('Welcome to Pocket Book', 'Tap an icon twice to open it. Hold to right-click.', 'pc', ['Read me', () => openFile('readme')]); }
  },
  off() {
    this.clear(); Snd.play('bye'); const old = olderThan('7');
    this.show(`<div class="lu">${this.spinner}<h2>Shutting down</h2></div>`, 'work');
    this.later(() => { this.show(old ? `<h1 class="safe">You may now switch off<br>your Pocket Book.</h1><small>Tap to turn it back on</small>` : '<small>Tap to turn on</small>', 'off').onclick = () => { Snd.wake(); this.boot(); }; }, 1700);
  },
  restart() { this.clear(); Snd.play('bye'); this.show(`<div class="lu">${this.spinner}<h2>Restarting</h2></div>`, 'work'); this.later(() => this.boot(), 1500); },
  bsod(code, brick = '') {
    this.clear(); S.brick = brick; save(); Snd.play('boom'); unlockLater('bsod');
    const old = olderThan('7'), s = this.show(`<div class="pn"><span class="i">${ERRI}</span><div><h2>${old ? 'Sorry, a system error has occurred.' : 'Your Pocket Book has crashed.'}</h2><p>${old ? '' : 'Something went very wrong and it has to restart. '}Tap anywhere to restart.</p><p>This is part of the game. Your real phone is fine.</p><small>${code}</small></div></div>`, 'panic'); $('#screen').classList.toggle('po', old);
    this.later(() => { s.onclick = () => this.boot(); }, 700);
  },
  recover() {
    if (S.brick === 'memz') {
      const s = this.show(`<div class="cat"><i></i><i></i><i></i><i></i><span>${PEST}</span></div><h2>Your computer has been trashed by MEMZ.</h2><p>PesterPal is dancing on the wreckage.</p><button class="btn pri">Repair Lumen OS</button>`, 'nyan');
      let i = 0; const notes = [523, 659, 784, 659, 587, 740, 880, 740]; this.tick(() => Snd.tone(notes[i++ % 8] * (i % 16 < 8 ? 1 : .89), 0, .16, 'square', .05), 190);
      unlockLater('memz'); $('button', s).onclick = () => this.repair();
    } else {
      const s = this.show(`<div class="bs"><h2>Recovery</h2><p>Lumen OS couldn't start because a system file is missing.</p><p>File: /System/Core/kernel</p><button class="btn pri">Repair Lumen OS</button></div>`, 'work'); $('button', s).onclick = () => this.repair();
    }
  },
  repair() {
    S.brick = ''; for (const f of DEFAULT_FILES()) if (['windows', 'sys32', 'k32', 'nt', 'hal'].includes(f.id) && !FS.get(f.id)) S.files.push(f); save();
    this.setup(S.ver, 'Repairing');
  },
  /* Upgrade or downgrade. Each era gets its own installer. Files are kept. */
  setup(to, verb = 'Installing') {
    const from = S.ver, v = VERSIONS.find(x => x.id === to), f = v.fam; this.clear();
    const steps = ['Preparing', 'Copying files', 'Moving your documents', 'Polishing the glass', 'Finishing up'];
    this.show(`<div class="bl">${logo()}</div><h2>${verb} ${v.name}</h2><p class="st"></p><div class="pb"><i></i></div><p class="mins"></p><small>Your files will be kept.</small>`, 'setup b-' + f);
    let p = 0; const t = this.tick(() => {
      p = Math.min(100, p + rnd(4) + (Math.random() < .12 ? 5 : 0)); const i = Math.min(4, Math.floor(p / 20)), s = $('#screen');
      $$('.p', s).forEach(e => e.textContent = p); $$('.pb i', s).forEach(e => e.style.width = p + '%'); $$('.st', s).forEach(e => e.textContent = steps[i] + '…');
      $$('li', s).forEach((e, n) => e.className = n < i || p === 100 ? 'ok' : n === i ? 'now' : ''); if ($('.mins', s)) $('.mins', s).textContent = `About ${Math.max(1, Math.round(29 * (1 - p / 100)))} minutes remaining`;
      if (p >= 100) { clearInterval(t); this.later(() => { S.ver = to; S.brick = ''; save(); this.boot(); if (from !== to) unlockLater(age(to) > age(from) ? 'down' : 'up'); }, 700); }
    }, 130);
  }
};
/* Unlock once the desktop is visible, so the toast is seen. */
function unlockLater(id) { const t = setInterval(() => { if (!$('#screen').classList.contains('open')) { clearInterval(t); setTimeout(() => unlock(id), 900); } }, 500); }
