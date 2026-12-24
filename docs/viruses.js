'use strict';
/* Pretend viruses. Everything here is animation inside this page:
   nothing touches the phone, real files or the network. */
// Our own prankster: a computer laughing so hard that it cries.
const GIGGLES = svg('<path d="M42 76h36l8 16H34z" fill="#c9b8e8" stroke="#24103f" stroke-width="4" stroke-linejoin="round"/><rect x="10" y="8" width="100" height="70" rx="13" fill="#ff7a45" stroke="#24103f" stroke-width="4"/><rect x="20" y="17" width="80" height="51" rx="8" fill="#c8fff0" stroke="#24103f" stroke-width="3"/><path d="m31 27 12 6-12 6M89 27l-12 6 12 6" fill="none" stroke="#24103f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M41 44h38c0 27-38 27-38 0z" fill="#24103f"/><path d="M49 57c5-5 17-5 22 0-6 8-16 8-22 0z" fill="#ff5c8a"/><path d="M29 43c-7 9-2 13 1 13s6-5-1-13zM91 43c7 9 2 13-1 13s-6-5 1-13z" fill="#2f9bff"/>', '0 0 120 96');
const IDIOT_PAGE = `<div class="idi"><div>${GIGGLES}</div><b>HA HA! Gotcha!</b></div>`;
const APE = svg('<ellipse cx="50" cy="86" rx="27" ry="28" fill="#6d3fc0"/><ellipse cx="50" cy="90" rx="16" ry="18" fill="#b79af0"/><path d="M26 70C8 80 8 100 18 108M74 70c18 10 18 30 8 38" stroke="#6d3fc0" stroke-width="11" fill="none" stroke-linecap="round"/><ellipse cx="38" cy="116" rx="12" ry="7" fill="#58309f"/><ellipse cx="62" cy="116" rx="12" ry="7" fill="#58309f"/><circle cx="21" cy="36" r="9" fill="#8a5fd6"/><circle cx="79" cy="36" r="9" fill="#8a5fd6"/><circle cx="50" cy="34" r="29" fill="#6d3fc0"/><path d="M50 22c-14-9-26 6-16 18-4 14 8 20 16 20s20-6 16-20c10-12-2-27-16-18z" fill="#d3bef7"/><circle cx="41" cy="33" r="5" fill="#fff"/><circle cx="59" cy="33" r="5" fill="#fff"/><circle cx="42" cy="34" r="2.500" fill="#111"/><circle cx="58" cy="34" r="2.500" fill="#111"/><path d="M38 47c5 8 19 8 24 0z" fill="#7a2140"/>', '0 0 100 126');

window.Virus = {
  active: new Map(),
  on(id) { return this.active.has(id); },
  locked(f) { return this.on('cry') && ['txt', 'img'].includes(f.type); },
  info: id => Virus.defs[id]?.info || '',
  byName(n) { return Object.keys(this.defs).find(k => k === n || this.defs[k].exe.toLowerCase().split('.')[0] === n) || null; },
  start(id) {
    const d = this.defs[id]; if (!d) return; if (this.on(id)) return d.again?.(this.active.get(id));
    const v = { off: [], every(f, ms) { const t = setInterval(f, ms); this.off.push(() => clearInterval(t)); }, after(f, ms) { const t = setTimeout(f, ms); this.off.push(() => clearTimeout(t)); }, el(html, to = '#fx') { const e = mk(html); $(to).append(e); this.off.push(() => e.remove()); return e; }, frame(f) { let go = true, last = performance.now(); const l = t => { if (!go) return; f(Math.min(50, t - last)); last = t; requestAnimationFrame(l); }; requestAnimationFrame(l); this.off.push(() => go = false); } };
    this.active.set(id, v); Shell.shut(); d.run(v); Shell.icons();
  },
  stop(id) { const v = this.active.get(id); if (!v) return; this.active.delete(id); v.off.forEach(f => f()); Snd.hush(); Shell.icons(); FS.changed(); },
  stopAll() { [...this.active.keys()].forEach(k => this.stop(k)); },
  kill(id) { if (id === 'memz') { this.stop(id); return Power.bsod('MEMZ_WAS_HERE', 'memz'); } this.stop(id); unlock('clean'); toast('Virus stopped', this.defs[id].exe + ' was ended', 'shield'); },
  abort() { if (!this.on('blaster')) return false; this.stop('blaster'); unlock('abort'); unlock('clean'); return true; }
};
/* A small bare window owned by a virus. */
function vwin(v, title, html, x, y, w, onClose, cls = '') {
  const e = v.el(`<div class="win on vw ${cls}" style="left:${x}px;top:${y}px;width:${w}px"><div class="tb"><span class="tt">${esc(title)}</span><div class="tc"><button data-a="x" aria-label="Close"><i></i></button></div></div><div class="wb">${html}</div></div>`);
  $('.tc button', e).onclick = ev => { ev.stopPropagation(); onClose(e); }; return e;
}
Virus.defs = {
  idiot: {
    exe: 'YouAreAnIdiot.exe', info: 'Bouncing windows that laugh at you. Closing one makes more. End it in Task Manager.',
    again(v) { v.spawn(); },
    run(v) {
      const MAX = 16, W = Math.min(236, innerWidth * .57), H = W * .82, all = [], os = $('#os'); unlock('idiot');
      const load = () => { v.count = all.length; os.classList.toggle('hang', all.length >= 8); Shell.tasks(); };
      const speed = o => { const s = S.calm ? 45 : 190 + rnd(170), a = .5 + rnd(4) * 1.571 + Math.random() * .6; o.vx = Math.cos(a) * s; o.vy = Math.sin(a) * s; };
      v.spawn = (x = rnd(Math.max(1, innerWidth - W)), y = rnd(Math.max(1, innerHeight - H - 60))) => {
        if (all.length >= MAX) return;
        const o = { x, y }; speed(o);
        o.e = vwin(v, 'You are an idiot!', IDIOT_PAGE + '<div class="ist"><span>Done</span><span>Internet</span></div>', 0, 0, W, () => {
          all.splice(all.indexOf(o), 1); o.e.remove(); Snd.play('error'); for (let n = 0; n < 3; n++) v.spawn(clamp(o.x + rnd(90) - 45, 0, innerWidth - W), clamp(o.y + rnd(90) - 45, 0, innerHeight - H)); load();
        }, 'idw');
        // Grabbing a window only makes it bolt somewhere else.
        o.e.addEventListener('pointerdown', e => { if (!e.target.closest('button')) { speed(o); $('#fx').append(o.e); } });
        all.push(o); load();
      };
      v.off.push(() => { os.classList.remove('hang', 'idbeat'); setTimeout(() => Shell.tasks()); });
      v.spawn(innerWidth / 2 - W / 2, innerHeight / 3);
      // Left alone, it keeps multiplying.
      v.every(() => { if (all.length < 7) v.spawn(); }, 5000);
      v.frame(dt => all.forEach(o => {
        const w = o.e.offsetWidth, h = o.e.offsetHeight; o.x += o.vx * dt / 1000; o.y += o.vy * dt / 1000;
        if (o.x < 0) o.vx = Math.abs(o.vx); if (o.x > innerWidth - w) o.vx = -Math.abs(o.vx); if (o.y < 0) o.vy = Math.abs(o.vy); if (o.y > innerHeight - h) o.vy = -Math.abs(o.vy);
        o.e.style.transform = `translate3d(${o.x}px,${o.y}px,0)`;
      }));
      // Every window swaps colours together, on the beat (under one full flash a second).
      const song = Snd.song(b => { if (!S.calm) os.classList.toggle('idbeat', b % 2 === 1); }); v.off.push(() => song.stop());
    }
  },
  memz: {
    exe: 'MEMZ.exe', info: 'Slowly takes over the PC, then wrecks Windows. Ending it makes things worse. Only a scan removes it safely.',
    async run(v) {
      const ok = await ask({ title: 'MEMZ', icon: WARNI, text: 'This is pretend malware. It will trash your pretend Windows, and you will have to repair it.\n\nYour real iPhone is not affected.\n\nStill run it?', buttons: [['No', false], ['Yes', true]], tone: 'error' });
      if (!Virus.on('memz')) return; if (!ok) return Virus.stop('memz');
      const f = FS.get('memznote') || { id: 'memznote', parent: 'documents', name: 'note.txt', type: 'txt', t: Date.now(), data: 'YOUR COMPUTER HAS BEEN TRASHED BY THE MEMZ TROJAN.\n\nYour computer will not start properly again.\nEnjoy it while it lasts!\n\n:D\n\n(Hint: a Windows Security scan can still save you. Task Manager cannot.)' };
      if (!FS.get('memznote')) { S.files.push(f); save(); FS.changed(); } run('notepad', 'memznote');
      const urls = ['how to download more ram', 'cats', 'free minecraft', 'is my pc on fire', 'history'], apps = ['calc', 'notepad', 'paint', 'explorer', 'term', 'mines'];
      v.after(() => v.every(() => { if (WM.list.length < 9) Math.random() < .5 && APPS.edge.when() ? run('edge', pick(urls)) : run(pick(apps)); }, 4500), 5000);
      v.after(() => v.every(() => { const x = rnd(innerWidth - 40), y = rnd(innerHeight - 80), e = v.el(`<span class="stamp" style="left:${x}px;top:${y}px">${pick([ERRI, WARNI])}</span>`); Snd.play('error'); setTimeout(() => e.remove(), 9000); }, 700), 11000);
      const os = $('#os'); v.off.push(() => { os.classList.remove('inv', 'tilt'); });
      v.after(() => { if (!S.calm) { os.classList.add('tilt'); v.every(() => os.classList.toggle('inv'), 1600); } }, 19000);
      v.after(() => Power.bsod('MEMZ_WAS_HERE', 'memz'), 36000);
    }
  },
  cry: {
    exe: 'WannaCry.exe', info: 'Locks your pretend files. Crack the key to get them back.',
    run(v) {
      const key = 1 + rnd(100), w = Math.min(430, innerWidth - 16); let left = 300, tries = 0; Snd.play('boom');
      const e = vwin(v, 'Wanna Decrypt0r (pretend)', `<div class="cry"><h2>Oops, your files have been encrypted!</h2><div class="cb"><p>Your notes and drawings are locked. They are only pretend-locked and nothing is lost.</p><p>Time left: <b class="tm">05:00</b></p><p>The key is a number from 1 to 100. Can you crack it?</p><div class="ky"><input class="inp" inputmode="numeric" aria-label="Key" placeholder="1-100"><button class="btn pri">Decrypt</button></div><p class="ms2" role="status">I never pay ransoms, and neither should you.</p></div></div>`, (innerWidth - w) / 2, Math.max(50, innerHeight / 2 - 220), w, () => { msg('Nice try. Crack the key first.'); Snd.play('error'); });
      const msg = t => $('.ms2', e).textContent = t, i = $('input', e);
      $('.ky button', e).onclick = () => { const n = parseInt(i.value, 10); i.value = ''; if (!(n >= 1 && n <= 100)) return msg('Type a number from 1 to 100.'); tries++; if (n === key) { Virus.stop('cry'); unlock('decrypt'); unlock('clean'); return toast('Files decrypted', `You cracked the key in ${tries} ${tries === 1 ? 'try' : 'tries'}`, 'shield'); } msg(`${n} is too ${n < key ? 'low' : 'high'}. Tries: ${tries}`); Snd.play('error'); };
      i.onkeydown = k => { if (k.key === 'Enter') $('.ky button', e).click(); };
      v.every(() => { left--; if (left <= 0) { left = 300; msg('Time is up! Fine, have five more minutes.'); } $('.tm', e).textContent = `0${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`; }, 1000); FS.changed();
      $('#wall').style.background = '#000'; const n = v.el('<div class="crw">Ooops, your important files are encrypted.</div>', '#wall'); v.off.push(() => Shell.theme());
    }
  },
  love: {
    exe: 'LOVE-LETTER-FOR-YOU.TXT.vbs', info: 'A love letter that turns every icon into a heart.',
    run(v) { const w = Math.min(330, innerWidth - 20); const e = vwin(v, 'ILOVEYOU', '<div class="pad"><p><b>Subject: ILOVEYOU</b></p><p>kindly check the attached LOVELETTER coming from me.</p><p>It has already renamed all your icons to hearts. Oops.</p></div>', (innerWidth - w) / 2, innerHeight / 3.5, w, el => el.remove()); v.every(() => { const h = v.el(`<span class="hrt" style="left:${rnd(innerWidth - 20)}px;--s:${16 + rnd(26)}px">${ICON.heart}</span>`); setTimeout(() => h.remove(), 5200); }, 330); FS.changed(); }
  },
  bonzi: {
    exe: 'BonziBuddy.exe', info: 'A purple ape who will not stop talking.',
    run(v) {
      const lines = () => ['Hello! I am Bonzi, and I live here now.', `Your battery is ${Battery.level === null ? 'a mystery to me' : 'at ' + Battery.level + ' percent'}. I checked.`, 'Why did the computer go to the doctor? It had a virus. It was me.', 'Would you like to search the internet? I already did.', 'I counted your files. You have ' + S.files.length + '.', 'What do you call an ape on a computer? A chimp-puter.', 'Task Manager? I have never heard of it. Please do not open it.', `I liked ${pick(VERSIONS).name} better.`, 'Let us be best friends. That was not a question.'];
      const e = v.el(`<div class="ape"><p role="status"></p><button aria-label="Bonzi">${APE}</button></div>`); let n = 0;
      const move = () => { const x = rnd(Math.max(1, innerWidth - 200)), y = 90 + rnd(Math.max(1, innerHeight - 300)); e.style.transform = `translate(${x}px,${y}px)`; };
      const talk = () => { const l = lines(), t = l[n++ % l.length]; $('p', e).textContent = t; Snd.hush(); Snd.say(t, .6, .95); }; $('button', e).onclick = talk; move(); talk(); v.every(() => { move(); talk(); }, 7500);
    }
  },
  blaster: {
    exe: 'msblast.exe', info: 'Restarts your PC in 60 seconds unless you run: shutdown -a',
    run(v) {
      let n = 60; const w = Math.min(340, innerWidth - 16), e = vwin(v, 'System Shutdown', `<div class="pad"><p><span class="bi">${WARNI}</span> This system is shutting down. Please save all work in progress. This shutdown was started by NT AUTHORITY\\SYSTEM.</p><p>Time before shutdown: <b class="tm">00:01:00</b></p><p>Message: Windows must now restart because the Remote Procedure Call (RPC) service ended unexpectedly.</p></div>`, (innerWidth - w) / 2, innerHeight / 3.5, w, () => Snd.play('error'));
      Snd.play('error'); v.after(() => toast('Hint', 'Hold Start, open Terminal, and type: shutdown -a', 'term'), 9000);
      v.every(() => { n--; $('.tm', e).textContent = `00:00:${String(Math.max(0, n)).padStart(2, '0')}`; if (n <= 0) Power.restart(); }, 1000);
    }
  },
  cascade: {
    exe: 'Cascade.com', info: 'A 1980s virus that made everything on screen fall down.',
    run(v) {
      const it = $$('#icons .ic').map(e => ({ e, r: e.getBoundingClientRect(), y: 0, s: 0, d: rnd(2600), a: rnd(140) - 70 })), items = it.map(o => { const c = o.e.cloneNode(true); c.style.cssText = `position:fixed;left:${o.r.left}px;top:${o.r.top}px;width:${o.r.width}px;margin:0`; $('#fx').append(c); v.off.push(() => c.remove()); return { ...o, c }; });
      $('#icons').style.visibility = 'hidden'; v.off.push(() => $('#icons').style.visibility = ''); let t = 0;
      v.frame(dt => { t += dt; items.forEach((o, i) => { if (t < o.d || o.rest) return; o.s += dt * .0021; o.y += o.s * dt; const max = innerHeight - 105 - o.r.top - (i % 5) * 9; if (o.y >= max) { o.y = max; o.s *= -.38; if (Math.abs(o.s) < .06) o.rest = true; else Snd.tone(150 + rnd(120), 0, .08, 'triangle', .12); } o.c.style.transform = `translateY(${o.y}px) rotate(${o.a * Math.min(1, o.y / Math.max(1, max))}deg)`; }); });
    }
  },
  popups: {
    exe: 'FREE_RAM_2026.exe', info: 'Adware. So many adverts.',
    run(v) {
      const ads = [['CONGRATULATIONS!', 'You are visitor number 1,000,000! You win nothing!', '#ffe14d'], ['DOWNLOAD MORE RAM', '64 GB of free RAM! It arrives by email.', '#9df0a8'], ['YOUR PC IS SLOW', 'We know because we made it slow.', '#ffb3b3'], ['HOT SINGLE GPUs', 'in your area. Tap to overheat.', '#ffc7f2'], ['ONE WEIRD TRICK', 'Turn it off and on again.', '#b9dcff'], ['TOOLBAR INSTALLED', 'And another one. And another one.', '#e5d0ff']]; let n = 0;
      const ad = () => { if (n >= 14) return; n++; const a = pick(ads), w = Math.min(240, innerWidth * .62); vwin(v, 'Advert', `<div class="ad" style="background:${a[2]}"><h2>${a[0]}</h2><p>${a[1]}</p></div>`, rnd(Math.max(1, innerWidth - w)), 50 + rnd(Math.max(1, innerHeight - 260)), w, el => { el.remove(); n--; }); Snd.play('ding'); };
      ad(); v.every(ad, 1700);
    }
  }
};
