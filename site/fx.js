// Shared by the main page and her page: helpers, floating sky, bursts and the music player.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m || 'Something went wrong. Try again.'; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); };

const sky = (() => {
  const cv = $('#sky'), fx = $('#fx'), x = cv.getContext('2d'), y = fx.getContext('2d');
  const emoji = ['💖', '💕', '💞', '💘', '❤️', '🌹', '💍', '🥰', '😍', '💗'], cols = ['#ff136c', '#ffc622', '#fff2f5', '#ff6c9d'];
  let W, H, D, bits = [], burst = [], dirty = false, last = 0;
  const art = (w, f) => { const c = document.createElement('canvas'); c.width = c.height = w; f(c.getContext('2d')); return c; };
  const glyph = (e, glow = 26) => art(128, g => { g.font = '72px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff136c'; g.shadowBlur = glow; g.fillText(e, 64, 68); });
  const sprites = emoji.map(e => glyph(e)), flyers = {};
  const note = ['♪', '♫'].map(e => art(64, g => { g.font = '700 44px Poppins,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffc622'; g.shadowColor = '#ffc622'; g.shadowBlur = 10; g.fillText(e, 32, 34); }));
  const petals = ['#ff3f7f', '#d80f55', '#ff86ac'].map(c => art(64, g => {
    const l = g.createLinearGradient(10, 6, 50, 60); l.addColorStop(0, c); l.addColorStop(1, '#7a0a35'); g.fillStyle = l;
    g.beginPath(); g.moveTo(32, 60); g.bezierCurveTo(2, 42, 6, 8, 28, 10); g.quadraticCurveTo(32, 16, 36, 9); g.bezierCurveTo(60, 8, 60, 42, 32, 60); g.fill();
  }));
  const size = () => { D = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = fx.width = W * D; cv.height = fx.height = H * D; };
  const make = at => {
    const r = Math.random(), kind = r < .24 ? 'petal' : r < .5 ? 'bubble' : 'heart';
    const b = { kind, x: Math.random() * W, p: Math.random() * 7, sw: 8 + Math.random() * 18, r: (Math.random() - .5) * .5 };
    if (kind === 'petal') return Object.assign(b, { s: 13 + Math.random() * 13, y: at ?? -30, v: -(22 + Math.random() * 26), a: .5 + Math.random() * .4, sw: 26 + Math.random() * 34, i: Math.random() * 3 | 0 });
    return Object.assign(b, { s: kind === 'bubble' ? 10 + Math.random() * 42 : 38 + Math.random() * 40, y: at ?? H + 60, v: 14 + Math.random() * 26, a: .32 + Math.random() * .38, i: Math.random() * sprites.length | 0 });
  };
  const draw = t => {
    const dt = Math.min((t - last) / 1000, .05); last = t;
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    bits.forEach((b, i) => {
      b.y -= b.v * dt; if (b.y < -70 || b.y > H + 70) bits[i] = b = make();
      const px = b.x + Math.sin(t / 1600 + b.p) * b.sw;
      x.globalAlpha = b.kind === 'petal' ? b.a : b.a * Math.min(1, Math.max(0, (b.y + 70) / 160));
      if (b.kind === 'bubble') {
        const r = b.s / 2, g = x.createRadialGradient(px - r * .3, b.y - r * .3, 0, px, b.y, r);
        g.addColorStop(0, '#ffb3cd55'); g.addColorStop(1, '#ff6c9d10');
        x.fillStyle = g; x.strokeStyle = '#ff9dbd66'; x.lineWidth = 1.2; x.beginPath(); x.arc(px, b.y, r, 0, 7); x.fill(); x.stroke();
      } else {
        x.save(); x.translate(px, b.y);
        if (b.kind === 'petal') { x.rotate(t / 1400 + b.p); x.scale(1, .45 + .55 * Math.abs(Math.sin(t / 900 + b.p))); x.drawImage(petals[b.i], -b.s / 2, -b.s / 2, b.s, b.s); }
        else { x.rotate(b.r + Math.sin(t / 2100 + b.p) * .16); x.drawImage(sprites[b.i], -b.s / 2, -b.s / 2, b.s, b.s); }
        x.restore();
      }
    });
    if (burst.length || dirty) { // taps, confetti and fireworks draw above the page
      y.setTransform(D, 0, 0, D, 0, 0); y.clearRect(0, 0, W, H); dirty = burst.length > 0;
      burst = burst.filter(b => (b.life -= dt) > 0);
      for (const b of burst) {
        b.vy += (b.g ?? 420) * dt; if (b.drag) { b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt; }
        b.x += b.vx * dt; b.y += b.vy * dt; b.r += (b.vr || 0) * dt; y.globalAlpha = Math.min(1, b.life * 1.6);
        if (b.spark) { y.strokeStyle = b.spark; y.lineWidth = 2.4; y.lineCap = 'round'; y.beginPath(); y.moveTo(b.x, b.y); y.lineTo(b.x - b.vx * .05, b.y - b.vy * .05); y.stroke(); continue; }
        y.save(); y.translate(b.x, b.y); y.rotate(b.r);
        if (b.c) { y.fillStyle = b.c; y.fillRect(-4, -7, 8, 14); } else y.drawImage(b.img, -b.s / 2, -b.s / 2, b.s, b.s);
        y.restore();
      }
    }
    if (!calm) requestAnimationFrame(draw);
  };
  size(); addEventListener('resize', () => { size(); if (calm) draw(0); });
  const n = Math.max(16, Math.min(32, innerWidth / 25));
  for (let i = 0; i < n; i++) bits.push(make(Math.random() * H));
  requestAnimationFrame(draw);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const api = {
    pop(px, py, n = 16, power = 1) {
      if (calm) return;
      for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), v = rnd(140, 400) * power; burst.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * power, r: 0, vr: rnd(-3, 3), s: rnd(26, 52) * Math.min(1, power + .15), img: sprites[[0, 1, 2, 4][i % 4]], life: rnd(1, 1.6) * Math.max(.6, power) }); }
      if (burst.length > 700) burst.splice(0, burst.length - 700);
    },
    from(node, n, power) { const r = node.getBoundingClientRect(); api.pop(r.x + r.width / 2, r.y + r.height / 2, n, power); },
    fly(e, px, py) { if (!calm) burst.push({ x: px, y: py, vx: rnd(-30, 30), vy: rnd(-300, -210), g: 26, drag: .3, r: rnd(-.2, .2), vr: rnd(-.5, .5), s: rnd(40, 58), img: flyers[e] ||= glyph(e, 0), life: rnd(1.9, 2.7) }); },
    note(px, py) { if (!calm) burst.push({ x: px, y: py, vx: rnd(-34, 6), vy: rnd(-70, -46), g: 0, r: rnd(-.3, .3), vr: rnd(-.5, .5), s: rnd(18, 28), img: note[Math.random() * 2 | 0], life: 1.7 }); },
    firework(px = rnd(W * .15, W * .85), py = rnd(H * .12, H * .5)) {
      if (calm) return; const c = cols[Math.random() * 4 | 0], c2 = cols[Math.random() * 4 | 0];
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, v = (i % 2 ? 330 : 210) + rnd(-25, 25); burst.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, drag: 1.7, r: 0, spark: i % 2 ? c : c2, life: rnd(.9, 1.4) }); }
    },
    party() {
      if (calm) return;
      for (let k = 0; k < 9; k++) setTimeout(() => {
        api.firework(); for (let i = 0; i < 24; i++) burst.push({ x: Math.random() * W, y: -20, vx: rnd(-80, 80), vy: rnd(0, 140), r: Math.random() * 6, vr: rnd(-4.5, 4.5), s: 34, img: sprites[i % 5], c: i % 3 ? cols[i % 4] : null, life: rnd(2.6, 3.6) });
      }, k * 480);
    },
  };
  return api;
})();

/* ---------- invitation or letter that opens on tap ---------- */
async function openEnvelope() {
  const e = $('.landing-page .welcome-env') || (!document.body.classList.contains('landing-page') && $('.env'));
  if (!e) return;
  const landing = e.classList.contains('welcome-env');
  e.classList.add('opening');
  // Match the landing envelope's 2.4s opening while preserving her-page timing.
  await wait(landing ? 1600 : 780);
  sky.from(e, 26); await wait(landing ? 800 : 620);
}

/* ---------- music: the admin's songs as a radio, or the built-in tune ----------
   The radio follows the clock. Everyone who opens the page joins the same song at the same spot, and it never stops.
   Browsers refuse sound until the visitor touches the page, so it tries on load and again on the first tap anywhere. */
const player = (() => {
  const a = $('#song'), fab = $('#music'), pill = $('#now'), live = $('#live'), LOUD = .6, base = [{ title: 'Soft guitar', src: location.origin + '/music.mp3' }];
  const TAPS = ['click', 'touchend', 'keydown'], ms = navigator.mediaSession;
  let list = base, i = 0, sig = '', skew = 0, pillT, noteT, fadeT;
  let on = true, tuned = true, armed = false, want = null, since = 0, fails = 0; // on: music is wanted. tuned: following the radio, not skipped ahead
  const look = () => { const p = !a.paused; $('#next').hidden = list.length < 2; document.body.classList.toggle('multi', list.length > 1 && p); live.hidden = !tuned || list === base; };
  const show = () => { pill.classList.add('show'); clearTimeout(pillT); pillT = setTimeout(() => pill.classList.remove('show'), 5200); };
  const seek = () => { if (want == null || !a.duration) return; const t = want && want + (Date.now() - since) / 1000; want = null; a.currentTime = t < a.duration - 1 ? t : 0; };
  const load = (k, at = 0) => {
    i = k % list.length; want = at; since = Date.now(); a.loop = list.length === 1;
    if (a.src !== list[i].src || a.error) a.src = list[i].src; else if (a.readyState) seek();
    $('#nowTitle').textContent = list[i].title; if (ms) ms.metadata = new MediaMetadata({ title: list[i].title }); look();
  };
  const tune = () => { // what is on air right now?
    if (list === base) return load(0);
    let k = 0, t = (Date.now() + skew) / 1000 % list.reduce((n, s) => n + s.secs, 0);
    while (k < list.length - 1 && t >= list[k].secs) t -= list[k++].secs;
    if (list.length > 1 && list[k].secs - t < 8) load(k + 1); else load(k, t); // about to end: start the next one
    if (a.paused) a.volume = .05; // joining mid-song, so fade in
  };
  const start = () => { try { const p = a.play(); if (p?.catch) p.catch(e => { if (e.name === 'NotAllowedError') arm(); }); } catch { arm(); } };
  const play = () => { on = true; if (!a.paused || document.hidden) return; if (tuned) tune(); start(); };
  const stop = () => { on = false; a.pause(); };
  const skip = () => { on = true; tuned = false; a.volume = LOUD; load(i + 1); start(); };
  const tap = e => { if (on && !e.target.closest?.('#music,#next')) play(); };
  const arm = () => { if (!armed) { armed = true; TAPS.forEach(t => addEventListener(t, tap, true)); } };
  a.addEventListener('loadedmetadata', seek);
  a.addEventListener('playing', () => {
    fails = 0; if (armed) { armed = false; TAPS.forEach(t => removeEventListener(t, tap, true)); }
    clearInterval(fadeT); if (a.volume < LOUD) fadeT = setInterval(() => { a.volume = Math.min(LOUD, a.volume + .05); if (a.volume >= LOUD) clearInterval(fadeT); }, 120);
  });
  a.addEventListener('play', () => {
    look(); fab.setAttribute('aria-pressed', true); fab.setAttribute('aria-label', 'Pause music'); show(); clearInterval(noteT);
    noteT = setInterval(() => { if (!document.hidden) { const r = fab.getBoundingClientRect(); sky.note(r.x + 16, r.y + 4); } }, 1100);
  });
  a.addEventListener('pause', () => {
    if (a.ended) return; look(); fab.setAttribute('aria-pressed', false); fab.setAttribute('aria-label', 'Play music'); clearInterval(noteT); pill.classList.remove('show');
    if (on) arm(); // a call or another app stopped it: the next tap brings it back
  });
  a.addEventListener('ended', () => { load(i + 1); start(); });
  a.addEventListener('error', () => { // a song that will not load is skipped; if none load, the built-in tune plays
    if (++fails > list.length) { if (list === base) return; list = base; }
    load(i + 1); if (on && !document.hidden) start();
  });
  addEventListener('online', () => { fails = 0; sig = ''; }); // the next refresh brings the songs back
  fab.onclick = () => a.paused ? play() : stop();
  $('#next').onclick = skip;
  if (ms) for (const [k, f] of [['play', play], ['pause', stop], ['nexttrack', skip]]) try { ms.setActionHandler(k, f); } catch { /* older browser */ }
  document.addEventListener('visibilitychange', () => { if (document.hidden) a.pause(); else if (on) play(); });
  look(); arm();
  return {
    play,
    set(songs, off = 0) {
      songs = Array.isArray(songs) ? songs : []; skew = off; const s = JSON.stringify(songs); if (s === sig) return; sig = s;
      const cur = list[i].src, seen = new Set();
      list = songs.filter(t => t && typeof t.path === 'string').map(t => ({ title: t.title || 'Song', src: songUrl(t.path), secs: Number(t.secs) > 0 ? Number(t.secs) : 240 })).filter(t => { const k = t.title + t.secs; return !seen.has(k) && seen.add(k); }); // the same song added twice plays once
      if (!list.length) list = base;
      const at = list.findIndex(t => t.src === cur);
      if (at >= 0 && !a.paused) { i = at; a.loop = list.length === 1; look(); return; }
      if (!on) return load(0); tuned = true; tune(); if (!document.hidden) start();
    },
  };
})();
