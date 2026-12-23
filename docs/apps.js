'use strict';
/* ---------- File Explorer ---------- */
APPS.explorer = {
  name: () => olderThan('8') ? (olderThan('95') ? 'File Manager' : 'Windows Explorer') : 'File Explorer', icon: 'explorer', w: 620, h: 430,
  open(W, at = 'root') {
    let cur = at; const back = [];
    W.body.innerHTML = `<div class="tools"><button class="btn" data-a="back" aria-label="Back">←</button><button class="btn" data-a="up" aria-label="Up">↑</button><div class="path inp"></div><button class="btn" data-a="new">New ▾</button></div><div class="ex"><nav></nav><div class="files"></div></div><div class="stat"></div>`;
    const files = $('.files', W.body);
    const draw = () => {
      if (cur !== 'root' && !FS.get(cur)) cur = 'root';
      const list = cur === 'root' ? ['desktop', 'documents', 'downloads', 'pictures', 'c'].map(FS.get).filter(Boolean) : FS.kids(cur);
      $('.path', W.body).textContent = cur === 'root' ? 'This PC' : FS.path(cur);
      $('nav', W.body).innerHTML = [['root', 'This PC', 'pc'], ['desktop', 'Desktop', 'folder'], ['documents', 'Documents', 'folder'], ['downloads', 'Downloads', 'folder'], ['pictures', 'Pictures', 'img'], ['lab', 'Virus Lab', 'folder'], ['bin', 'Recycle Bin', 'bin']].filter(n => n[0] === 'root' || FS.get(n[0])).map(n => `<button data-go="${n[0]}" class="${n[0] === cur ? 'on' : ''}">${ICON[n[2]]}<span>${n[1]}</span></button>`).join('');
      files.innerHTML = list.map(f => `<button class="fi" data-file="${f.id}"><span>${fileIcon(f)}</span><b>${esc(Virus.locked(f) ? f.name + '.WNCRY' : f.name)}</b></button>`).join('') || '<p class="none">This folder is empty.</p>';
      $('.stat', W.body).textContent = `${list.length} item${list.length === 1 ? '' : 's'}`; W.title(cur === 'root' ? 'This PC' : FS.get(cur).name);
    };
    const go = id => { back.push(cur); cur = id; draw(); }; W.nav = go;
    tapOpen(files, '.fi', el => { const f = FS.get(el.dataset.file); if (f.type === 'dir' && f.parent !== 'bin') go(f.id); else openFile(f.id); });
    const here = () => ['root', 'c', 'bin', 'windows', 'sys32'].includes(cur) ? (err('You can only create items in your own folders.'), null) : cur;
    const make = t => { const h = here(); if (h) newItem(h, t); };
    hold(files, null, (_, x, y) => { const el = document.elementFromPoint(x, y)?.closest('.fi'); el ? fileMenu(el.dataset.file, x, y) : menu(x, y, cur === 'bin' ? [['Empty Recycle Bin', emptyBin]] : [['New folder', () => make('dir')], ['New text document', () => make('txt')], ['Refresh', draw]]); });
    W.body.addEventListener('click', e => {
      const g = e.target.closest('[data-go]'), a = e.target.closest('[data-a]')?.dataset.a; if (g) go(g.dataset.go);
      if (a === 'back' && back.length) { cur = back.pop(); draw(); }
      if (a === 'up' && cur !== 'root') go(FS.get(cur).parent || 'root');
      if (a === 'new') { e.stopPropagation(); const r = e.target.getBoundingClientRect(); menu(r.left - 60, r.bottom, cur === 'bin' ? [['Empty Recycle Bin', emptyBin]] : [['Folder', () => make('dir')], ['Text document', () => make('txt')]]); }
    });
    W.on('files', draw); draw();
  }
};

/* ---------- Notepad ---------- */
APPS.notepad = {
  name: 'Notepad', icon: 'notepad', w: 460, h: 400,
  open(W, id) {
    let f = id && FS.get(id), dirty = false; if (f) id = f.id;
    W.body.innerHTML = '<div class="mb"><button data-a="new">New</button><button data-a="save">Save</button><button data-a="as">Save as</button></div><textarea class="note" spellcheck="false" aria-label="Text"></textarea>';
    const t = $('textarea', W.body), name = () => W.title((dirty ? '*' : '') + (f ? f.name : 'Untitled') + ' - Notepad');
    if (f) t.value = f.data; t.oninput = () => { if (!dirty) { dirty = true; name(); } };
    const saveAs = async () => { let n = await ask({ title: 'Save as', text: 'Saves to Documents. File name:', input: f ? f.name : 'note.txt', buttons: [['Save', true], ['Cancel', false]] }); if (!n) return; n = n.replace(/[\\/:*?"<>|]/g, '_'); if (!/\.\w+$/.test(n)) n += '.txt'; f = FS.add('documents', n, 'txt', t.value); if (!f) return err('There is no space left on this pretend PC.'); dirty = false; name(); };
    $('.mb', W.body).onclick = e => {
      const a = e.target.dataset.a; if (a === 'new') run('notepad'); if (a === 'as') saveAs();
      if (a === 'save') { if (!f || !FS.get(f.id)) return saveAs(); f = FS.get(f.id); f.data = t.value; f.t = Date.now(); if (!save()) return err('There is no space left on this pretend PC.'); dirty = false; name(); }
    };
    name();
  }
};

/* ---------- Calculator ---------- */
APPS.calc = {
  name: 'Calculator', icon: 'calc', w: 300, h: 420,
  open(W) {
    W.body.innerHTML = `<div class="cd"><small></small><output>0</output></div><div class="ck">${['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='].map(k => `<button class="btn ${/[÷×−+]/.test(k) ? 'op' : k === '=' ? 'pri' : ''}">${k}</button>`).join('')}</div>`;
    let a = null, op = '', cur = '0', fresh = true; const out = $('output', W.body), sm = $('small', W.body);
    const fmt = n => !Number.isFinite(n) ? 'Cannot divide by zero' : String(+n.toPrecision(12));
    const eq = () => { const b = +cur; return op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : op === '÷' ? a / b : b; };
    $('.ck', W.body).onclick = e => {
      const k = e.target.closest('button')?.textContent; if (!k) return; Snd.play('tick');
      if (/Cannot/.test(cur)) { cur = '0'; a = null; op = ''; fresh = true; }
      if (/\d/.test(k)) { cur = fresh || cur === '0' ? k : cur.length < 15 ? cur + k : cur; fresh = false; }
      else if (k === '.') { if (fresh) cur = '0.'; else if (!cur.includes('.')) cur += '.'; fresh = false; }
      else if (k === 'C') { a = null; op = ''; cur = '0'; fresh = true; } else if (k === '⌫') { if (!fresh) cur = cur.length > 1 && !/^-\d$/.test(cur) ? cur.slice(0, -1) : '0'; }
      else if (k === '±') { if (+cur) cur = cur[0] === '-' ? cur.slice(1) : '-' + cur; } else if (k === '%') { cur = fmt(+cur / 100); }
      else if (k === '=') { if (op) { cur = fmt(eq()); a = null; op = ''; fresh = true; } }
      else { if (op && !fresh) cur = fmt(eq()); if (!/Cannot/.test(cur)) { a = +cur; op = k; } fresh = true; }
      out.textContent = cur; sm.textContent = op ? `${fmt(a)} ${op}` : '';
    };
  }
};

/* ---------- Paint and Photos ---------- */
APPS.paint = {
  name: () => olderThan('95') ? 'Paintbrush' : 'Paint', icon: 'paint', w: 560, h: 440,
  open(W) {
    const cols = ['#000000', '#7f7f7f', '#ffffff', '#e5484d', '#f58220', '#ffd400', '#35a853', '#0a84d8', '#3f48cc', '#a349a4', '#ffaec9', '#8b5a2b'];
    W.body.innerHTML = `<div class="tools pt"><button class="btn" data-a="save">Save</button><button class="btn" data-a="clear">Clear</button><button class="btn" data-a="undo">Undo</button><input type="range" min="1" max="40" value="5" aria-label="Brush size"></div><div class="pal">${cols.map((c, i) => `<button style="background:${c}" data-c="${c}" class="${i ? '' : 'on'}" aria-label="Colour ${c}"></button>`).join('')}</div><div class="cv"><canvas width="900" height="700"></canvas></div>`;
    const c = $('canvas', W.body), g = c.getContext('2d'); let col = cols[0], last = null, undo = [];
    g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 700); g.lineCap = g.lineJoin = 'round';
    const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 700 / r.height]; };
    const line = (a, b) => { g.strokeStyle = col; g.lineWidth = $('input', W.body).value * 900 / c.getBoundingClientRect().width; g.beginPath(); g.moveTo(...a); g.lineTo(b[0] + .01, b[1]); g.stroke(); };
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); undo.push(g.getImageData(0, 0, 900, 700)); if (undo.length > 6) undo.shift(); last = at(e); line(last, last); };
    c.onpointermove = e => { if (last) { const p = at(e); line(last, p); last = p; } }; c.onpointerup = c.onpointercancel = () => last = null;
    W.body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
      if (b.dataset.c) { col = b.dataset.c; $$('.pal button', W.body).forEach(x => x.classList.toggle('on', x === b)); }
      if (a === 'undo' && undo.length) g.putImageData(undo.pop(), 0, 0); if (a === 'clear') { undo.push(g.getImageData(0, 0, 900, 700)); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 700); }
      if (a === 'save') { const f = FS.add('pictures', 'Drawing.jpg', 'img', c.toDataURL('image/jpeg', .7)); f ? toast('Picture saved', f.name + ' is in Pictures', 'img', ['Open', () => openFile(f.id)]) : err('There is no space left on this pretend PC. Delete some pictures first.'); }
    });
  }
};
APPS.photos = {
  name: 'Photos', icon: 'img', w: 480, h: 420, hidden: true,
  open(W, id) { const f = FS.get(id); W.title(f.name); W.body.innerHTML = '<div class="ph"><img alt=""></div>'; $('img', W.body).src = f.data; $('img', W.body).alt = f.name; }
};

/* ---------- Terminal ---------- */
APPS.term = {
  name: () => olderThan('10') ? (olderThan('95') ? 'MS-DOS Prompt' : 'Command Prompt') : 'Terminal', icon: 'term', w: 540, h: 360,
  open(W) {
    W.body.innerHTML = `<div class="term"><pre></pre><form><span></span><input autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Command"></form></div>`;
    const o = $('pre', W.body), i = $('input', W.body), box = $('.term', W.body); let cwd = 'desktop'; const hist = []; let hp = 0;
    const p = t => { o.textContent += t + '\n'; box.scrollTop = 1e6; }, prompt = () => $('form span', W.body).textContent = FS.path(cwd) + (cwd === 'c' ? '\\' : '') + '>';
    p(`${V().name} [Version ${V().build}]\nType HELP for a list of commands.\n`); prompt();
    const find = n => FS.kids(cwd).find(f => f.name.toLowerCase() === n.toLowerCase());
    const C = {
      help: () => p('BATTERY   Real battery percentage\nCD, DIR   Browse folders\nCLS       Clear the screen\nCOLOR xy  Change colours, e.g. COLOR 0A\nDATE TIME Show the date or time\nDEL       Delete a file\nECHO      Print text\nMKDIR     Make a folder\nSTART     Open a program or file\nSHUTDOWN  -s off, -r restart, -a abort\nTASKLIST  Running programs\nTASKKILL  End a program by name\nTREE      Show all files\nTYPE      Read a text file\nVER       Windows version\nEXIT      Close'),
      battery: () => p(Battery.level === null ? 'Battery level unavailable.\n' + Battery.about() : `Battery: ${Battery.level}%${Battery.charging ? ' (charging)' : ''}\n${Battery.about()}`),
      dir: () => { const k = FS.kids(cwd); p(` Directory of ${FS.path(cwd)}\n`); k.forEach(f => p(`${new Date(f.t).toLocaleDateString()}  ${f.type === 'dir' ? '<DIR>' : '     '}  ${f.name}`)); p(`        ${k.length} item(s)`); },
      cd: a => { if (!a) return p(FS.path(cwd)); if (a === '..') { cwd = FS.get(cwd).parent || cwd; return prompt(); } if (a === '\\') { cwd = 'c'; return prompt(); } const f = find(a); if (f?.type === 'dir') { cwd = f.id; prompt(); } else p('The system cannot find the path specified.'); },
      cls: () => o.textContent = '', echo: a => p(a || 'ECHO is on.'), ver: () => p(`${V().name} [Version ${V().build}]`), date: () => p(new Date().toLocaleDateString()), time: () => p(new Date().toLocaleTimeString()),
      color: a => { const c = ['#0c0c0c', '#0037da', '#13a10e', '#3a96dd', '#c50f1f', '#881798', '#c19c00', '#ccc', '#767676', '#3b78ff', '#16c60c', '#61d6d6', '#e74856', '#b4009e', '#f9f1a5', '#f2f2f2'], m = /^([0-9a-f])([0-9a-f])$/i.exec(a || '07'); if (!m || m[1] === m[2]) return p('Example: COLOR 0A is light green on black.'); box.style.background = c[parseInt(m[1], 16)]; box.style.color = c[parseInt(m[2], 16)]; },
      type: a => { const f = find(a); p(f?.type === 'txt' ? f.data : 'The system cannot find the file specified.'); }, del: a => { const f = find(a); f ? trash(f.id) : p('Could not find ' + a); },
      mkdir: a => ['c', 'windows', 'sys32', 'bin'].includes(cwd) || !a ? p('Access is denied.') : /[\\/:*?"<>|]/.test(a) ? p('The folder name is not valid.') : void FS.add(cwd, a, 'dir'),
      tree: () => { const w = (id, d) => FS.kids(id).forEach(f => { p('  '.repeat(d) + '├─ ' + f.name); w(f.id, d + 1); }); p('C:'); w('c', 0); },
      tasklist: () => procs().forEach(x => p(x.name)), taskkill: a => { const n = a.replace(/\/(im|f)\b/gi, '').trim().toLowerCase(), t = procs().find(x => x.name.toLowerCase() === n || x.name.toLowerCase() === n + '.exe'); if (!t) return p(`ERROR: The process "${n}" not found.`); p(`SUCCESS: ${t.name} has been terminated.`); t.kill(); },
      start: a => { const f = find(a); f ? openFile(f.id) : runCmd(a) || p(`Cannot find '${a}'.`); }, exit: () => W.close()
    }; C.rmdir = C.del; C.rm = C.del; C.ls = C.dir; C.clear = C.cls; C.md = C.mkdir; C.cat = C.type;
    $('form', W.body).onsubmit = e => { e.preventDefault(); const l = i.value.trim(); i.value = ''; p($('form span', W.body).textContent + l); if (!l) return; hist.push(l); hp = hist.length; const [, c, a] = /^(\S+)\s*(.*)$/.exec(l), k = c.toLowerCase(); if (Object.hasOwn(C, k)) C[k](a.replace(/^"|"$/g, '')); else { const f = find(l); if (f) openFile(f.id); else if (!runCmd(l)) p(`'${c}' is not recognized as an internal or external command,\noperable program or batch file.`); } };
    i.onkeydown = e => { if (e.key === 'ArrowUp' && hp > 0) i.value = hist[--hp]; if (e.key === 'ArrowDown') i.value = hist[++hp] || ''; };
    box.onclick = () => { if (!String(getSelection())) i.focus(); };
  }
};

/* ---------- Task Manager ---------- */
function procs() {
  const sys = n => ({ name: n, sys: true, kill: async () => { if (await ask({ title: 'Task Manager', icon: WARNI, text: `${n} is a system process. Ending it will crash Windows.\n\nEnd it anyway?`, buttons: [['Cancel', false], ['End it', true]], tone: 'error' })) Power.bsod('CRITICAL_PROCESS_DIED'); } });
  return [...[...Virus.active.keys()].map(v => ({ name: Virus.defs[v].exe, bad: true, icon: ICON.exe, kill: () => Virus.kill(v) })), ...WM.list.filter(w => !w.app.top).map(w => ({ name: w.id + '.exe', label: w.name, icon: appIcon(w.id), kill: () => WM.close(w) })), sys('csrss.exe'), sys('winlogon.exe'), sys('svchost.exe'), sys('System')];
}
APPS.task = {
  name: 'Task Manager', icon: 'task', w: 420, h: 420, single: true, top: true,
  open(W) {
    W.body.innerHTML = '<div class="tabs"><button class="on">Processes</button><button>Performance</button></div><div class="tl"></div><div class="perf" hidden><h3>CPU <span></span></h3><svg viewBox="0 0 300 120" preserveAspectRatio="none"><polyline fill="none" stroke="var(--accent)" stroke-width="2"/></svg><h3>Battery <em></em></h3><p></p></div><div class="ft"><button class="btn pri" disabled>End task</button></div>';
    let sel = null, list = []; const h = Array(40).fill(4), tl = $('.tl', W.body), end = $('.ft button', W.body), key = x => x.name + (x.label || '');
    const draw = () => {
      list = procs(); const load = clamp(3 + rnd(6) + WM.list.length + Virus.active.size * 28, 0, 100); h.push(load); h.shift();
      if (!list.some(x => key(x) === sel)) sel = null; end.disabled = !sel; const top = tl.scrollTop;
      tl.innerHTML = list.map((x, i) => `<button data-i="${i}" class="${key(x) === sel ? 'on' : ''} ${x.bad ? 'bad' : ''}"><span class="i">${x.icon || ICON.dll}</span><span>${esc(x.label || x.name)}${x.bad ? ' (virus)' : ''}</span><em>${x.bad ? 22 + rnd(20) : rnd(3)}%</em></button>`).join(''); tl.scrollTop = top;
      $('.perf span', W.body).textContent = load + '%'; $('polyline', W.body).setAttribute('points', h.map((v, i) => `${i * 300 / 39},${118 - v * 1.15}`).join(' '));
      $('.perf em', W.body).textContent = Battery.text(); $('.perf p', W.body).textContent = Battery.about();
    };
    tl.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { sel = key(list[b.dataset.i]); $$('button', tl).forEach(x => x.classList.toggle('on', x === b)); end.disabled = false; } };
    end.onclick = () => { const x = list.find(x => key(x) === sel); sel = null; x?.kill(); if ($('#screen').className === '') draw(); };
    $('.tabs', W.body).onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('.tabs button', W.body).forEach(x => x.classList.toggle('on', x === b)); const perf = b.textContent === 'Performance'; tl.hidden = $('.ft', W.body).hidden = perf; $('.perf', W.body).hidden = !perf; };
    W.every(draw, 1200); draw();
  }
};

/* ---------- Settings (with Windows Update) ---------- */
function verList() {
  const now = age(S.ver);
  return `<div class="vers">${VERSIONS.map((v, i) => `<div class="ver ${i === now ? 'cur' : ''}"><span class="lg" style="--flag:#0a84d8">${logo(v.id)}</span><div><b>${v.name}</b><small>${v.year}. ${v.note}</small></div>${i === now ? '<em>Installed</em>' : `<button class="btn ${i < now ? 'pri' : ''}" data-ver="${v.id}">${i < now ? 'Upgrade' : 'Downgrade'}</button>`}</div>`).join('')}</div>`;
}
async function changeVer(id) {
  const v = VERSIONS.find(x => x.id === id), up = age(id) < age(S.ver), low = Battery.level !== null && Battery.level < 20 && !Battery.charging;
  const ok = await ask({ title: 'Windows Setup', icon: 'update', text: `${up ? 'Upgrade' : 'Downgrade'} to ${v.name}?\n\n${v.note}\nYour files will be kept. Open apps will close.` + (low ? `\n\nYour battery is at ${Battery.level}%. Real Windows would ask you to plug in first.` : '') + (id === '11' ? '\n\nTPM 2.0: found. This PC can run Windows 11.' : ''), buttons: [['Install', true], ['Cancel', false]] });
  if (ok) Power.setup(id);
}
APPS.settings = {
  name: () => olderThan('10') ? 'Control Panel' : 'Settings', icon: 'settings', w: 640, h: 470, single: true,
  open(W, tab = 'system') {
    const T = { system: 'System', battery: 'Battery', look: 'Personalisation', update: 'Windows Update', access: 'Accessibility', reset: 'Recovery' };
    W.body.innerHTML = '<div class="set"><nav></nav><main></main></div>'; const m = $('main', W.body);
    const tog = (k, l, d) => `<label class="row"><div><b>${l}</b><small>${d}</small></div><input type="checkbox" class="sw" data-t="${k}" ${S[k] ? 'checked' : ''}></label>`;
    const P = {
      system: () => `<div class="hero"><span style="--flag:#0a84d8">${logo()}</span><div><h2>${V().name}</h2><p>Version ${V().build}, released ${V().year}</p></div></div><div class="row"><div><b>Your name</b><small>${esc(S.user)}</small></div><button class="btn" data-a="name">Change</button></div><div class="row"><div><b>Battery</b><small>${esc(Battery.about())}</small></div><b>${Battery.text()}</b></div>${tog('night', 'Night light', 'Warmer colours')}<label class="row"><div><b>Volume</b></div><input type="range" min="0" max="100" value="${S.vol}" data-r="vol"></label><p class="fine">Pocket PC 11 is a fan-made game. It is not made by or connected with Microsoft. Windows is a trademark of Microsoft.</p>`,
      battery: () => { const l = Battery.level; return `<div class="bigbat"><div class="cell"><i style="width:${l ?? 0}%" class="${l !== null && l <= 20 && !Battery.charging ? 'low' : Battery.charging ? 'chg' : ''}"></i></div><h1>${Battery.text()}</h1></div><p>${Battery.charging ? 'Charging. ' : ''}${esc(Battery.about())}</p>${Battery.source === 'app' ? '<p class="fine">Some iOS versions only tell apps the battery to the nearest 5%, so this can differ slightly from your status bar.</p>' : ''}${['none', 'link'].includes(Battery.source) ? `<h3>Get your real battery in Safari</h3><ol><li>Open the Shortcuts app and tap +.</li><li>Add the action <b>Get Battery Level</b>.</li><li>Add the action <b>Open URLs</b>. Type the address below, then put the Battery Level variable straight after the = sign.</li><li>Run the shortcut to start the game.</li></ol><code>${esc(/^https?:/.test(location.protocol) ? location.origin + location.pathname : 'https://your-game-address/')}?battery=</code><p class="fine">The Shortcut sends the level once, when the game opens. The iPhone app keeps it live.</p>` : ''}`; },
      look: () => `<h3>Background</h3><div class="walls">${Object.keys(WALLS).map(k => `<button data-w="${k}" style="background:${esc(wallCss(k))}" class="${(S.wall[S.ver] || V().wall) === k ? 'on' : ''}" aria-label="${WALLS[k][0]}"></button>`).join('')}</div>${age(S.ver) < 2 ? tog('dark', 'Dark mode', 'For Windows 10 and 11') + `<div class="row"><div><b>Accent colour</b></div><div class="accs">${['#0067c0', '#c4314b', '#107c10', '#744da9', '#ca5010', '#038387'].map(c => `<button data-c="${c}" style="background:${c}" class="${S.accent === c ? 'on' : ''}" aria-label="Accent ${c}"></button>`).join('')}</div></div>` : ''}`,
      update: () => `<h2>Change your Windows</h2><p>Upgrade or downgrade to any version. Your files stay.</p>${verList()}`,
      access: () => tog('calm', 'Reduce flashing and motion', 'Stops viruses flashing the screen and shaking windows') + '<p class="fine">Even with this off, nothing in the game flashes more than about twice a second.</p>',
      reset: () => `<div class="row"><div><b>Reset this PC</b><small>Deletes your files, achievements and settings in the game, and reinstalls Windows 11.</small></div><button class="btn" data-a="reset">Reset</button></div><div class="row"><div><b>Restart now</b><small>Clears most viruses</small></div><button class="btn" data-a="restart">Restart</button></div>`
    };
    const draw = () => { const y = m.scrollTop; $('nav', W.body).innerHTML = Object.keys(T).map(k => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${T[k]}</button>`).join(''); m.innerHTML = P[tab](); m.scrollTop = y; };
    W.nav = t => { tab = t; m.scrollTop = 0; draw(); };
    W.body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.tab) W.nav(d.tab); if (d.ver) changeVer(d.ver); if (d.w) { S.wall[S.ver] = d.w; save(); Shell.theme(); draw(); } if (d.c) { S.accent = d.c; save(); Shell.theme(); draw(); }
      if (d.a === 'name') { const n = await ask({ title: 'Your name', text: 'What should Windows call you?', input: S.user, buttons: [['Save', true], ['Cancel', false]] }); if (n) { S.user = n.slice(0, 24); save(); draw(); } }
      if (d.a === 'restart') Power.restart();
      if (d.a === 'reset' && await ask({ title: 'Reset this PC', icon: WARNI, text: 'This deletes every file, drawing and achievement in the game. It cannot be undone.', buttons: [['Cancel', false], ['Reset', true]] })) { S = FRESH(); S.brick = ''; save(); Power.setup('11', 'Resetting'); }
    });
    W.body.addEventListener('input', e => { const d = e.target.dataset; if (d.r) S[d.r] = +e.target.value; if (d.t) S[d.t] = e.target.checked; save(); Shell.theme(); Shell.tray(); });
    W.on('battery', () => { if (tab === 'battery' || tab === 'system') draw(); }); draw();
  }
};
APPS.update = { name: 'Windows Update', icon: 'update', w: 520, h: 480, single: true, open(W) { W.body.innerHTML = `<div class="pad"><h2>Change your Windows</h2><p>Upgrade or downgrade to any version. Your files stay.</p>${verList()}</div>`; W.body.onclick = e => { const b = e.target.closest('[data-ver]'); if (b) changeVer(b.dataset.ver); }; } };
APPS.winver = { name: 'About Windows', icon: 'pc', w: 340, h: 300, hidden: true, fixed: true, open(W) { W.body.innerHTML = `<div class="pad"><div class="hero"><span style="--flag:#0a84d8">${logo()}</span><h2>${V().name}</h2></div><hr><p>Version ${V().build}</p><p>Licensed to: ${esc(S.user)}</p><p class="fine">A fan-made game. Not made by or connected with Microsoft.</p></div>`; } };

/* ---------- Windows Security ---------- */
APPS.shield = {
  name: () => olderThan('8') ? 'Antivirus' : 'Windows Security', icon: 'shield', w: 420, h: 400, single: true, top: true,
  open(W) {
    const idle = () => { const n = Virus.active.size; W.body.innerHTML = `<div class="pad def ${n ? 'bad' : ''}"><span class="big">${ICON.shield}</span><h2>${n ? `${n} threat${n > 1 ? 's' : ''} running` : 'No active threats'}</h2><p>${n ? 'Scan now to remove them.' : 'Your pretend PC is safe. For now.'}</p><button class="btn pri">Quick scan</button></div>`; $('button', W.body).onclick = scan; };
    let busy = false;
    const scan = () => {
      busy = true; let p = 0; W.body.innerHTML = '<div class="pad def"><span class="big">' + ICON.shield + '</span><h2>Scanning…</h2><div class="pb"><i></i></div><p class="st"></p></div>';
      const names = S.files.map(f => FS.path(f.id)), t = setInterval(() => {
        p += 4; $('.pb i', W.body).style.width = p + '%'; $('.st', W.body).textContent = pick(names); if (p < 100) return; clearInterval(t); busy = false;
        const got = [...Virus.active.keys()], dl = S.files.filter(f => f.parent === 'downloads' && f.type === 'exe'); got.forEach(v => Virus.stop(v)); dl.forEach(f => FS.purge(f.id)); FS.changed();
        if (got.length || dl.length) unlock('clean'); Snd.play('ok');
        W.body.innerHTML = `<div class="pad def"><span class="big">${ICON.shield}</span><h2>${got.length + dl.length ? 'Threats removed' : 'No threats found'}</h2><ul>${[...got.map(v => Virus.defs[v].exe), ...dl.map(f => f.name)].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>The Virus Lab folder is on your allowed list.</p><button class="btn pri">Done</button></div>`; $('button', W.body).onclick = idle;
      }, 90); W.off.push(() => clearInterval(t));
    };
    let n = -1; W.every(() => { if (!busy && n !== Virus.active.size && !$('ul', W.body)) { n = Virus.active.size; idle(); } }, 500); idle();
  }
};

/* ---------- Browser: a tiny pretend internet ---------- */
const SITES = {
  'home.pc': ['New tab', () => `<div class="nt"><h1>Search the pretend web</h1><form data-go><input class="inp" placeholder="Search or type an address" aria-label="Search" autocapitalize="off" autocomplete="off"></form><div class="lk2">${[['free-stuff.pc', 'Free Stuff'], ['youareanidiot.pc', 'You Are An Idiot'], ['history.pc', 'Windows history'], ['cats.pc', 'Cats'], ['snake', 'Snake']].map(l => `<a data-u="${l[0]}">${l[1]}</a>`).join('')}</div></div>`],
  'free-stuff.pc': ['FREE STUFF!!!', () => `<div class="fs"><h1>★ FREE STUFF ★</h1><p>100% safe. No viruses. Trust us.</p>${[['idiot', 'Funny Smiley Video'], ['popups', 'Free More RAM'], ['bonzi', 'Purple Desktop Friend'], ['cry', 'Free File Protector'], ['love', 'A letter from your crush'], ['blaster', 'Internet Speed Booster'], ['cascade', 'Screen Cleaner'], ['memz', 'Free Minecraft (real)']].map(v => `<div class="dl"><b>${v[1]}</b><button class="btn pri" data-dl="${v[0]}">DOWNLOAD</button></div>`).join('')}</div>`],
  'youareanidiot.pc': ['You are an idiot!', () => '<div class="nt"><h1>You are an idiot!</h1><p>Loading…</p></div>'],
  'history.pc': ['A short history of Windows', () => `<article><h1>A short history of Windows</h1>${VERSIONS.slice().reverse().map(v => `<h3>${v.year}: ${v.name}</h3><p>${v.note}</p>`).join('')}</article>`],
  'cats.pc': ['Cats', () => `<div class="nt"><h1>Cats</h1><div class="cats">${'🐈 🐱 😺 🐈‍⬛ 😸 😹 😻 🙀 😼'.split(' ').map(c => `<button>${c}</button>`).join('')}</div><p>Tap a cat.</p></div>`]
};
APPS.edge = {
  name: () => olderThan('10') ? 'Internet Explorer' : 'Microsoft Edge', icon: () => olderThan('10') ? 'ie' : 'edge', w: 680, h: 480, when: () => !olderThan('95'),
  open(W, url = 'home.pc') {
    let hist = [], at = -1; W.body.innerHTML = '<div class="tools"><button class="btn" data-a="b" aria-label="Back">←</button><button class="btn" data-a="r" aria-label="Reload">⟳</button><form class="ub"><input class="inp" aria-label="Address" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></form><button class="btn" data-a="h" aria-label="Home">⌂</button></div><div class="web"></div>';
    const web = $('.web', W.body), u = $('.ub input', W.body);
    const show = () => {
      const k = hist[at], s = SITES[k]; u.value = k === 'home.pc' ? '' : k; web.scrollTop = 0; W.title((s ? s[0] : "Can't reach this page") + ' - ' + appName('edge'));
      web.innerHTML = s ? s[1]() : `<div class="nt"><h1>Can't reach this page</h1><p>${esc(k)} is not part of the pretend internet.</p><div class="lk2"><a data-u="home.pc">Go home</a></div></div>`;
      if (k === 'youareanidiot.pc') setTimeout(() => { if (WM.list.includes(W) && hist[at] === k) Virus.start('idiot'); }, 700);
    };
    const go = x => {
      x = x.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, ''); if (!x) return; if (x === 'snake') return run('snake');
      const hit = SITES[x] ? x : Object.keys(SITES).find(k => k.split('.')[0] === x.split('.')[0]) || (/idiot/.test(x) ? 'youareanidiot.pc' : /free|download|virus|minecraft|ram/.test(x) ? 'free-stuff.pc' : /cat|meow/.test(x) ? 'cats.pc' : /windows|history/.test(x) ? 'history.pc' : x);
      hist = hist.slice(0, at + 1); hist.push(hit); at++; show();
    }; W.nav = go;
    W.body.addEventListener('submit', e => { e.preventDefault(); go($('input', e.target).value); $('input', e.target).blur(); });
    W.body.addEventListener('click', e => {
      const t = e.target, a = t.closest('[data-a]')?.dataset.a; if (a === 'b' && at > 0) { at--; show(); } if (a === 'r') show(); if (a === 'h') go('home.pc');
      const l = t.closest('[data-u]'); if (l) go(l.dataset.u); if (t.closest('.cats button')) { Snd.tone(700, 0, .15, 'triangle', .2); Snd.tone(520, .12, .3, 'triangle', .2); }
      const d = t.closest('[data-dl]'); if (d) { const f = FS.add('downloads', Virus.defs[d.dataset.dl].exe, 'exe', d.dataset.dl); if (f) toast('Download complete', f.name, 'exe', ['Open', () => openFile(f.id)]); }
    }); go(url);
  }
};

/* ---------- Minesweeper ---------- */
APPS.mines = {
  name: 'Minesweeper', icon: 'mine', w: 330, h: 474, fixed: true,
  open(W) {
    const N = 9, M = 10; let g, over, first, flag = false, t0, left;
    W.body.innerHTML = '<div class="ms"><div class="mh"><output>010</output><button class="btn face" aria-label="New game">🙂</button><output>000</output></div><div class="mg"></div><button class="btn mf">🚩 Flag mode: off</button></div>';
    const el = $('.mg', W.body), [oM, oT] = $$('output', W.body), face = $('.face', W.body), pad = n => String(clamp(n, 0, 999)).padStart(3, '0');
    const near = i => { const x = i % N, y = i / N | 0, r = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Y = y + b; if ((a || b) && X >= 0 && Y >= 0 && X < N && Y < N) r.push(Y * N + X); } return r; };
    const draw = () => { [...el.children].forEach((b, i) => { const c = g[i], bad = over && c.m && !c.f; b.className = c.o ? 'o n' + c.n : bad ? 'o m' : ''; b.textContent = c.f ? '🚩' : bad ? '✹' : c.o && c.n ? c.n : ''; }); oM.textContent = pad(M - g.filter(c => c.f).length); };
    const reset = () => { g = Array.from({ length: N * N }, () => ({ m: 0, n: 0, o: 0, f: 0 })); over = false; first = true; t0 = 0; left = N * N - M; face.textContent = '🙂'; oT.textContent = '000'; draw(); };
    const open = i => {
      if (over || g[i].f || g[i].o) return;
      if (first) { first = false; t0 = Date.now(); const safe = [i, ...near(i)]; let k = M; while (k) { const r = rnd(N * N); if (!g[r].m && !safe.includes(r)) { g[r].m = 1; k--; } } g.forEach((c, j) => c.n = near(j).filter(q => g[q].m).length); }
      if (g[i].m) { over = true; face.textContent = '😵'; Snd.play('boom'); return draw(); }
      const st = [i]; while (st.length) { const q = st.pop(), c = g[q]; if (c.o || c.f) continue; c.o = 1; left--; if (!c.n) st.push(...near(q)); }
      if (!left) { over = true; face.textContent = '😎'; g.forEach(c => { if (c.m) c.f = 1; }); unlock('mines'); } draw();
    };
    const mark = i => { if (!over && !g[i].o) { g[i].f ^= 1; Snd.play('tick'); draw(); } };
    el.innerHTML = '<button></button>'.repeat(N * N); el.onclick = e => { const i = [...el.children].indexOf(e.target); if (i >= 0) flag ? mark(i) : open(i); };
    hold(el, 'button', b => mark([...el.children].indexOf(b))); face.onclick = reset;
    $('.mf', W.body).onclick = e => { flag = !flag; e.target.textContent = `🚩 Flag mode: ${flag ? 'on' : 'off'}`; };
    W.every(() => { if (!over && t0) oT.textContent = pad(Math.floor((Date.now() - t0) / 1000)); }, 500); reset();
  }
};

/* ---------- Snake ---------- */
APPS.snake = {
  name: 'Snake', icon: 'snake', w: 330, h: 440, fixed: true,
  open(W) {
    W.body.innerHTML = '<div class="sn"><p>Swipe to turn. Score: <b>0</b></p><canvas width="340" height="340"></canvas><button class="btn pri">Start</button></div>';
    const c = $('canvas', W.body), g = c.getContext('2d'), b = $('button', W.body), n = 17, z = 20; let s, d, q, f, on = false, p;
    const food = () => { do f = [rnd(n), rnd(n)]; while (s.some(a => a[0] === f[0] && a[1] === f[1])); };
    const draw = () => { g.fillStyle = '#103524'; g.fillRect(0, 0, 340, 340); g.fillStyle = '#e5484d'; g.fillRect(f[0] * z + 3, f[1] * z + 3, z - 6, z - 6); s.forEach((a, i) => { g.fillStyle = i ? '#62d66c' : '#c6ffa8'; g.fillRect(a[0] * z + 1, a[1] * z + 1, z - 2, z - 2); }); };
    const reset = () => { s = [[8, 8], [7, 8], [6, 8]]; d = [1, 0]; q = []; food(); $('b', W.body).textContent = 0; draw(); };
    const turn = v => { const l = q.at(-1) || d; if (v[0] !== -l[0] || v[1] !== -l[1]) if (q.length < 3) q.push(v); };
    W.every(() => {
      if (!on || W.min) return; d = q.shift() || d; const h = [s[0][0] + d[0], s[0][1] + d[1]];
      if (h[0] < 0 || h[1] < 0 || h[0] >= n || h[1] >= n || s.slice(0, -1).some(a => a[0] === h[0] && a[1] === h[1])) { on = false; b.hidden = false; b.textContent = 'Play again'; return Snd.play('error'); }
      s.unshift(h); if (h[0] === f[0] && h[1] === f[1]) { Snd.play('ding'); food(); $('b', W.body).textContent = s.length - 3; } else s.pop(); draw();
    }, 140);
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); p = [e.clientX, e.clientY]; };
    c.onpointermove = e => { if (!p) return; const x = e.clientX - p[0], y = e.clientY - p[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 18) return; turn(Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]); p = [e.clientX, e.clientY]; }; c.onpointerup = () => p = null;
    W.on('keydown', e => { const v = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (v && WM.cur === W) turn(v); });
    b.onclick = () => { reset(); on = true; b.hidden = true; }; reset();
  }
};

/* ---------- Achievements ---------- */
APPS.trophy = { name: 'Achievements', icon: 'trophy', w: 420, h: 440, single: true, open(W) { const k = Object.keys(ACH); W.body.innerHTML = `<div class="pad"><h2>${k.filter(a => S.ach[a]).length} of ${k.length} unlocked</h2>${k.map(a => `<div class="ach ${S.ach[a] ? 'got' : ''}"><span>${ICON.trophy}</span><div><b>${ACH[a][0]}</b><small>${ACH[a][1]}</small></div></div>`).join('')}</div>`; } };
