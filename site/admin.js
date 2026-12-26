const $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let d = null, tt, me = null;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); };
const ERR = { invalid_credentials: 'Wrong email or password.', rate: 'Too many tries. Wait a few minutes.', weak_password: 'That password is too easy. Try a longer one.', same_password: 'That is your old password. Choose a new one.', mfa_verification_failed: 'That code is not right. Try the newest one.', mfa_challenge_expired: 'That took too long. Try again.', insufficient_aal: 'Log in again with your code first.', story: 'Check that moment. Something is too long.',
  name: 'Name must be 1 to 30 letters', long: 'That text is too long', upi: 'That UPI ID does not look right (name@bank)',
  pay_link: 'Use a razorpay.me, rzp.io or pages.razorpay.com link', photo: 'That photo did not work', bad: 'Something is not right there', ways: 'Fill 2 to 5 options, up to 45 letters each', songs: 'You have 6 songs. Delete one first.', goal: 'The goal must be a number, like 5000', gifts: 'Give each gift a name (up to 24 letters) and an amount' };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const btn = (cls, text, fn, label) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; if (label) b.setAttribute('aria-label', label); return b; };
const ico = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
const when = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), num = n => (+n).toLocaleString('en-IN'), many = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`;
const mmss = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const say = e => toast(ERR[e.code] || (e.code ? 'That did not work. Try again.' : 'No connection. Try again.'));
const views = ['wait', 'login', 'codeForm', 'newPass', 'panel'], view = v => { views.forEach(x => $('#' + x).hidden = x !== v); $('#door').hidden = v === 'panel'; };
const signOut = m => { auth.drop(); $('#ask').close(); $$('.dirty').forEach(clean); d = me = null; view('login'); if (m) toast(m); };
// a question before anything that can't be undone
const ask = (text, yes = 'Delete') => new Promise(ok => { const a = $('#ask'); $('#askT').textContent = text; $('#askYes').textContent = yes; a.returnValue = ''; a.onclose = () => ok(a.returnValue === 'yes'); a.showModal(); });
$('#askYes').onclick = () => $('#ask').close('yes'); $('#askNo').onclick = () => $('#ask').close(''); $('#ask').onclick = e => { if (e.target === e.currentTarget) e.target.close(''); };
let jobs = 0; const busy = n => { jobs += n; document.body.classList.toggle('working', jobs > 0); };
document.addEventListener('submit', e => { if (jobs) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // no double sends
async function call(fn, args = {}) {
  const write = !['admin_get', 'song_request_admin_get'].includes(fn); if (write) busy(1);
  try {
    const t = await auth.token(); if (!t) { signOut('Please log in again'); return null; }
    const r = await rpc(fn, args, t);
    if (r.error === 'auth') { signOut('Please log in again'); return null; }
    if (r.error) { toast(ERR[r.error] || 'Something went wrong'); return null; }
    return r;
  } catch (e) { if (/ 401$/.test(e.message)) signOut('Please log in again'); else toast('No connection. Try again.'); return null; } finally { if (write) busy(-1); }
}
const act = (what, more = {}) => call('admin_do', { p_do: what, ...more });
async function save(p, msg = 'Saved ✓', form) { const ok = await call('admin_save', { p }); if (ok) { if (form) clean(form); toast(msg); await load(false); } return ok; }

/* ---------- moving around: side menu on a computer, bottom bar and Menu page on a phone ---------- */
const GROUPS = [['', ['Home']], ['People', ['Tips', 'Gift fund', 'Her']], ['Your page', ['Basics', 'Photos', 'Story', 'Songs', 'Song requests', 'Updates', 'Poll']], ['Settings', ['Samples', 'Bad words', 'Security']]];
const ICON = { Home: 'home', Tips: 'tips', 'Gift fund': 'gift', Her: 'her', Basics: 'basics', Photos: 'photos', Story: 'story', Songs: 'songs', 'Song requests': 'songs', Updates: 'news', Poll: 'poll', Samples: 'samples', 'Bad words': 'words', Security: 'lock', Menu: 'menu' };
const DOCK = ['Home', 'Tips', 'Gift fund', 'Her', 'Menu'], wide = matchMedia('(min-width:900px)'); let at = 'Home';
const link = n => { const b = el('button', 'nav'); b.type = 'button'; b.dataset.go = n; b.append(ico(ICON[n]), el('span', '', n)); return b; };
$('#side').append(...GROUPS.flatMap(([t, l]) => [...(t ? [el('p', 'nav-h', t)] : []), ...l.map(link)])); $('#dock').append(...DOCK.map(link)); $('#dock [data-go="Gift fund"] span').textContent = 'Gifts';
function tab(n) {
  if (!ICON[n] || (n === 'Menu' && wide.matches)) n = 'Home'; at = n; sessionStorage.setItem('tab', n); $('#panel').dataset.at = n;
  $$('[data-tab]').forEach(t => t.hidden = t.dataset.tab !== n); $('#title').textContent = n === 'Home' && d ? `Hi, ${d.name}` : n; $('#back').hidden = DOCK.includes(n);
  $$('.nav[data-go]').forEach(b => { const on = b.dataset.go === n || (b.dataset.go === 'Menu' && !DOCK.includes(n)); b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
}
const seg = (sec, k) => { $$('[data-seg]', sec).forEach(b => { b.classList.toggle('on', b.dataset.seg === k); b.setAttribute('aria-pressed', b.dataset.seg === k); }); $$('[data-part]', sec).forEach(p => p.hidden = p.dataset.part !== k); };
function go(n, part) { // every move is a step the phone's back button can undo
  if (n !== at) { history.pushState({ n }, ''); tab(n); $('#title').focus({ preventScroll: true }); } if (part) seg($(`[data-tab="${n}"]`), part); scrollTo({ top: 0, behavior: 'instant' });
}
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'), s = e.target.closest('[data-seg]'); if (g) go(g.dataset.go, g.dataset.sec); if (s) seg(s.closest('[data-tab]'), s.dataset.seg); });
$('#back').onclick = () => go('Menu'); addEventListener('popstate', e => { $('#ask').close(); tab(e.state?.n || 'Home'); }); wide.addEventListener('change', () => tab(at));
tab(sessionStorage.getItem('tab')); history.replaceState({ n: at }, ''); $$('.segs').forEach(x => seg(x.closest('[data-tab]'), x.firstElementChild.dataset.seg));

/* what was typed but not saved yet: the button stays in view and the menu gets a dot */
const marks = () => $$('.nav[data-go]').forEach(b => b.classList.toggle('unsaved', !!$(`[data-tab="${b.dataset.go}"] .dirty`))), clean = f => { f.classList.remove('dirty'); marks(); };
const slide = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min || 1) * 100 + '%');
document.addEventListener('input', e => { if (e.target.type === 'range') slide(e.target); const f = e.target.closest('[data-watch]'); if (f && e.target.type !== 'checkbox') { f.classList.add('dirty'); marks(); } });
addEventListener('beforeunload', e => { if (d && $('.dirty')) e.preventDefault(); });

function thumbs(box, list, max, onSet, size = [640, 800]) {
  box.replaceChildren(...list.map((src, i) => {
    const w = el('div', 'th'), im = el('img'); im.src = src; im.alt = 'Photo ' + (i + 1);
    w.append(im, btn('x', '✕', async () => { if (box.id === 'stP' || await ask('Remove this photo?', 'Remove')) onSet(list.filter((_, k) => k !== i)); }, 'Remove photo')); return w;
  }));
  if (list.length < max) {
    const l = el('label', 'th add', '+'), f = el('input'); l.append(el('small', '', 'Add a photo')); f.type = 'file'; f.accept = 'image/*'; f.hidden = true; l.append(f);
    f.setAttribute('aria-label', 'Add a photo'); f.onchange = async () => { if (!f.files[0]) return; toast('Uploading...'); try { onSet([...list, await shrink(f.files[0], ...size)]); } catch { toast(ERR.photo); } };
    box.append(l);
  }
}

async function load(fill = true, full = true) {
  const r = await call('admin_get', { p_full: full }); if (!r) return;
  const previousSongRequests = d?.song_requests;
  const sr = await call('song_request_admin_get');
  d = full ? r : { ...d, ...r };
  if (sr && Array.isArray(sr.requests)) d.song_requests = sr.requests;
  else if (full) d.song_requests = Array.isArray(previousSongRequests) ? previousSongRequests : [];
  view('panel'); extras(fill);
  if (fill) {
    for (const k of ['name', 'tagline', 'contact', 'upi1', 'upi2', 'pay_link', 'her_name', 'letter', 'question']) $('#' + k).value = d[k] || '';
    $('#letterN').textContent = letterLen(); $('#event_at').value = new Date(+new Date(d.event_at) + 19800000).toISOString().slice(0, 16);
    $('#wayInputs').replaceChildren(...[0, 1, 2, 3, 4].map(i => { const w = el('div'), l = el('label', '', 'Option ' + (i + 1)), f = el('input'); f.maxLength = 45; f.id = 'way' + i; l.htmlFor = f.id; f.value = d.ways[i] || ''; w.append(l, f); return w; }));
  }
  if (full) { thumbs($('#photos'), d.photos, 4, photos => save({ photos })); if (!d.photos.length) $('#photos').append(...[1, 2, 3].map(i => { const g = el('div', 'th ghost'), im = el('img'); im.src = `/img/boy${i}.jpg`; im.alt = ''; g.append(im, el('small', '', 'Showing now')); return g; }));
  thumbs($('#her'), d.her_photo ? [d.her_photo] : [], 1, l => save({ her_photo: l[0] || '' })); }
  $$('[data-a]').forEach(b => b.classList.toggle('on', b.dataset.a === d.answer));
  $('#newsList').replaceChildren(...(d.updates.length ? d.updates.map(u => card([el('p', 'say', u.body), el('small', '', when(u.at))], [btn('del soft', 'Delete', async () => { if (await ask('Delete this update from the site?') && await act('update_del', { p_id: u.id })) { toast('Deleted ✓'); load(false); } })])) : [el('p', 'empty', 'No updates yet. Post one and visitors see it right away.')]));
  $('#songs').replaceChildren(...d.songs.map((s, i) => {
    const p = btn('pl', '▶', () => listen(s, p), 'Play ' + s.title);
    return card([el('p', 'who', s.title), el('small', '', mmss(s.secs) + (i ? '' : ' · first in the loop'))], [...(i ? [btn('del', 'Move to the top', async () => { if (await act('song_first', { p_id: s.id })) { toast('It is first now ✓'); load(false); } })] : []), btn('del soft', 'Delete', () => dropSong(s))], p, 'song');
  })); $('#pickSong').hidden = d.songs.length >= 6;
  const url = `${location.origin}/her#${d.her_key}`, st = $('#herStatus'), hn = $('#herNote'), t = d.her_at && new Date(d.her_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  $('#herSee').href = url; $('#herWa').href = 'https://wa.me/?text=' + encodeURIComponent('Yeh sirf tumhare liye hai 💌 ' + url);
  st.replaceChildren(); st.append(...(d.her_answer === 'yes' ? [el('b', '', 'She said YES! 💍 '), `${t}. ${d.her_public ? 'She chose to tell everyone, so it is on the site.' : 'She asked to keep it between you two. Please check with her before you announce it.'}`]
    : d.her_answer === 'no' ? [el('b', '', 'She said no. '), `${t}. Only you can see this. Be kind to her, and to yourself.`] : [el('b', '', 'No answer yet. '), 'It will show here when she replies.']));
  hn.hidden = !d.her_answer; hn.replaceChildren(...[...st.childNodes].map(n => n.cloneNode(true)));
  drawTips(); drawSongRequests(); drawGiven(); drawWords(); drawHome(); tab(at);
  if (fill) {
    $('#gift_goal').value = d.gift_goal; $('#gift_for').value = d.gift_for;
    $('#giftRows').replaceChildren(...d.gifts.map((g, i) => { const w = el('div', 'grow'), im = el('img'), n = el('input'), a = el('input'); im.src = `/img/gift${i}.jpg`; im.alt = ''; n.value = g.n; n.maxLength = 24; n.setAttribute('aria-label', `Gift ${i + 1} name`); a.value = g.a; a.inputMode = 'numeric'; a.maxLength = 6; a.setAttribute('aria-label', `Gift ${i + 1} amount in rupees`); const m = el('span', 'rs'); m.append(a); w.append(im, n, m); return w; }));
  }
}

/* ---------- tips with their replies, gifts, bad words ---------- */
const talk = async (what, more, msg) => { const r = await call('admin_talk', { p_do: what, ...more }); if (r && msg) { toast(msg); await load(false, false); } return r; };
const flagged = n => n ? [el('p', 'bad', `⚑ Reported by ${n} ${n === 1 ? 'person' : 'people'}`)] : [];
// one look for everything in a list: picture, text, then the actions under it
const card = (text, acts = [], pic, cls = '') => { const a = el('article', 'tip ' + cls), m = el('div'), f = el('div', 'acth'); if (pic) a.append(pic); f.append(...acts); m.append(...text); if (acts.length) m.append(f); a.append(m); return a; };
const face = t => { const i = el('span', 'ava'); if (t.avatar) { const im = el('img'); im.src = t.avatar; im.alt = ''; i.append(im); } else i.textContent = [...(t.name || '?')][0].toUpperCase(); i.setAttribute('aria-hidden', 'true'); return i; };
const TF = { All: () => true, Waiting: (t, rs) => !t.ok || rs.some(r => !r.ok), Reported: (t, rs) => t.rep || rs.some(r => r.rep), 'Gift ideas': t => t.kind === 'gift' }; let tf = 'All';
function drawTips() {
  const of = t => d.replies.filter(r => r.tip === t.id), left = k => d.tips.filter(t => TF[k](t, of(t)));
  $('#tipF').replaceChildren(...Object.keys(TF).map(k => [k, left(k).length]).filter(([k, n]) => n || k === tf || k === 'All').map(([k, n]) => { const c = btn('chip' + (k === tf ? ' on' : ''), `${k} ${num(n)}`, () => { tf = k; drawTips(); }); c.setAttribute('aria-pressed', k === tf); return c; }));
  if ($('#tips').contains(document.activeElement) && document.activeElement.value) return; // a reply is being typed
  const list = left(tf); $('#tips').replaceChildren(...(list.length ? list.map(t => {
    const rs = of(t).reverse(), who = el('p', 'who', t.name), acts = []; if (t.kind === 'gift') who.append(el('span', 'tag gift', 'Gift idea')); if (!t.ok) who.append(el('span', 'tag wait', 'Waiting'));
    if (!t.ok) acts.push(btn('btn gold', 'Show on the site', async () => { if (await act('tip_ok', { p_id: t.id })) { toast('It is live ✓'); load(false, false); } }));
    if (t.ok) acts.push(btn('del', 'Reply', e => { const f = el('form'), i = el('input'), b = el('button', 'btn pink', 'Send'); i.maxLength = 200; i.placeholder = `Reply as ${d.name}`; i.setAttribute('aria-label', 'Your reply'); f.append(i, b); f.onsubmit = async ev => { ev.preventDefault(); if (i.value.trim() && await call('admin_talk', { p_do: 'reply_add', p_id: t.id, p_text: i.value })) { i.value = ''; i.blur(); toast('Reply is live ✓'); load(false, false); } }; e.target.closest('.acth').after(f); e.target.hidden = true; i.focus(); }));
    acts.push(btn('del soft', 'Delete', async () => { if (await ask(`Delete this tip from ${t.name}${rs.length ? ' and its replies' : ''}?`) && await act('tip_del', { p_id: t.id })) { toast('Deleted ✓'); load(false); } }));
    const a = card([who, el('small', '', when(t.at) + (t.likes ? ` · ${many(t.likes, 'like')}` : '')), el('p', 'say', t.body), ...flagged(t.rep)], acts, face(t), t.ok ? '' : 'wait-ok');
    if (rs.length) { const box = el('div', 'reps'); box.append(...rs.map(r => {
      const o = el('div', 'rep' + (r.owner ? ' him' : '') + (r.ok ? '' : ' wait-ok')), c = el('div', 'acth'); if (!r.ok) c.append(btn('del', 'Show on the site', () => talk('reply_ok', { p_id: r.id }, 'It is live ✓')));
      c.append(btn('del soft', 'Delete', async () => { if (await ask(`Delete this reply from ${r.owner ? 'you' : r.name}?`)) talk('reply_del', { p_id: r.id }, 'Deleted ✓'); })); o.append(el('p', 'who', r.owner ? 'You' : r.name), el('p', '', r.body), ...flagged(r.rep), c); return o; })); a.lastChild.append(box); }
    return a;
  }) : [el('p', 'empty', { Waiting: 'Nothing is waiting. All caught up.', Reported: 'No reports.' }[tf] || 'No tips yet. They show up here as people send them.')]));
}
/* ---------- visitor song request moderation ---------- */
function drawSongRequests() {
  const box = $('#adminSongRequests'); if (!box) return;
  const list = Array.isArray(d.song_requests) ? d.song_requests : [];
  const moderate = async (r, action, message) => {
    const result = await call('song_request_admin', { p_do: action, p_id: r.id });
    if (result?.ok) { toast(message); await load(false, false); }
  };
  box.replaceChildren(...(list.length ? list.map(r => {
    const who = el('p', 'who', r.title || 'Untitled song');
    if (r.artist) who.append(el('span', 'tag', r.artist));
    if (!r.ok) who.append(el('span', 'tag wait', 'Waiting'));
    const acts = [
      btn(r.ok ? 'del soft' : 'btn gold', r.ok ? 'Hide from wall' : 'Approve request', () => moderate(r, 'ok', r.ok ? 'Hidden from the wall ✓' : 'Request approved ✓')),
      btn('del soft', r.pos > 0 ? 'Unpin' : 'Pin to top', () => moderate(r, 'pin', r.pos > 0 ? 'Unpinned ✓' : 'Pinned to the top ✓')),
      btn('del soft', 'Delete', async () => { if (await ask(`Delete the request for "${r.title || 'this song'}" from ${r.name || 'this visitor'}?`)) await moderate(r, 'del', 'Request deleted ✓'); })
    ];
    return card([who, el('small', '', `${r.name || 'A friend'} · ${when(r.at)} · ${many(r.votes || 0, 'upvote')}${r.pos > 0 ? ' · pinned' : ''}`), ...(r.note ? [el('p', 'say', r.note)] : [])], acts, null, r.ok ? '' : 'wait-ok');
  }) : [el('p', 'empty', 'No song requests yet. New visitor requests will appear here.')]));
}

const got = () => d.given.filter(g => g.ok).reduce((a, g) => a + g.amount, 0), gotText = () => `₹${num(got())}${d.given.length === 200 ? '+' : ''}`;
function drawGiven() {
  $('#gotSum').textContent = gotText(); $('#gotGoal').hidden = !d.gift_goal; $('#gotBar').style.width = Math.min(100, got() / (d.gift_goal || 1) * 100) + '%'; $('#gotOf').textContent = `of ₹${num(d.gift_goal)} for ${d.gift_for}`;
  $('#given').replaceChildren(...(d.given.length ? d.given.map(g => {
    const pic = el('img', 'gpix'), who = el('p', 'who', g.name), item = g.item != null && d.gifts?.[g.item] ? g.item : 5, giftName = g.item == null ? 'Own amount' : d.gifts?.[g.item]?.n || 'Gift'; pic.alt = ''; pic.src = `/img/gift${item}.jpg`; who.append(el('b', 'cash', '₹' + num(g.amount)));
    return card([who, el('small', '', `${giftName} · ${when(g.at)}${g.ok ? ' · on the wall ✓' : ''}`), ...(g.msg ? [el('p', 'say', g.msg)] : [])],
      [g.ok ? btn('del soft', 'Take off the wall', () => talk('gift_ok', { p_id: g.id }, 'Taken off the wall')) : btn('btn gold', 'Money received ✓', () => talk('gift_ok', { p_id: g.id }, 'On the gift wall now 🎁')),
      btn('del soft', 'Delete', async () => { if (await ask(`Delete this entry from ${g.name}?`)) talk('gift_del', { p_id: g.id }, 'Deleted ✓'); })], pic, g.ok ? '' : 'wait-ok');
  }) : [el('p', 'empty', 'No gifts yet. Share the page to get the first one.')]));
}
function drawWords() {
  const s = d.strikes; $('#wordsN').textContent = num(d.words_n); $('#strikes').replaceChildren(el('b', '', num(s.week)), ` ${s.week === 1 ? 'message' : 'messages'} stopped in the last 7 days, `, el('b', '', num(s.n)), ' in all.');
  $('#ownWords').replaceChildren(...d.words.map(w => { const r = el('span', 'word' + (w.lvl ? '' : ' fine')); r.append(el('b', '', w.w), w.lvl ? ' blocked' : ' allowed', btn('', '✕', () => talk('word_del', { p_text: w.w }, 'Removed ✓'), `Remove ${w.w}`)); return r; }));
  $('#stopped').replaceChildren(...(s.last.length ? s.last.map(x => { const li = el('li', '', x.hit); li.append(el('small', '', when(x.at))); return li; }) : [el('li', '', 'Nothing yet.')]));
}
$('#testForm').onsubmit = async e => {
  e.preventDefault(); const r = await talk('word_test', { p_text: $('#testW').value }), o = $('#testOut'); if (!r) return; o.hidden = false; o.dataset.lvl = r.lvl;
  o.replaceChildren(el('b', '', ['Fine. ', 'Blocked. ', 'Waits for you. '][r.lvl]), r.lvl ? `Because of "${r.hit}".` : 'Nobody will be stopped for this.');
};
$('#wordForm').onsubmit = async e => { e.preventDefault(); const k = e.submitter?.value || 'word_add', w = $('#ownW').value; if (await talk(k, { p_text: w }, k === 'word_add' ? 'Blocked ✓' : 'Allowed ✓')) e.target.reset(); };
$('#giftsForm').onsubmit = e => { e.preventDefault(); save({ gifts: $$('#giftRows .grow').map(w => { const [n, a] = w.querySelectorAll('input'); return { n: n.value.trim(), a: a.value.trim() }; }), gift_goal: $('#gift_goal').value.trim() || '0', gift_for: $('#gift_for').value }, 'Saved ✓', e.currentTarget); };

/* ---------- songs ---------- */
const ear = new Audio(); let earBtn = null;
const hush = () => { ear.pause(); if (earBtn) earBtn.textContent = '▶'; earBtn = null; stopTry(); };
const listen = (s, b) => { const same = earBtn === b; hush(); if (same) return; ear.src = songUrl(s.path); ear.play().catch(() => toast('Could not play it')); earBtn = b; b.textContent = '❚❚'; };
ear.onended = () => hush();
async function dropSong(s) {
  if (!await ask(`Delete "${s.title}"? It stops playing for everyone.`)) return; hush();
  const r = await act('song_del', { p_id: s.id }); if (!r) return;
  await fetch(`${SB.url}/storage/v1/object/songs/${r.path}`, { method: 'DELETE', headers: { apikey: SB.key, authorization: 'Bearer ' + await auth.token() } }).catch(() => {});
  toast('Deleted ✓'); load(false);
}
let buf = null, raw = null, len = 120, ctx = null, src = null, working = false;
const start = () => +$('#songStart').value, span = () => len ? Math.min(len, buf.duration - start()) : buf.duration - start();
// A small MP3 or M4A that plays in full needs no conversion, so it uploads as it is.
const asIs = async () => {
  if (!raw || start() > 0 || span() < buf.duration - 1 || raw.size > Math.min(12.5e6, buf.duration * 21000)) return null;
  const h = new Uint8Array(await raw.slice(0, 12).arrayBuffer()), s = String.fromCharCode(...h);
  if (s.startsWith('ID3') || (h[0] === 255 && (h[1] & 0xe6) === 0xe2)) return ['.mp3', new Blob([raw], { type: 'audio/mpeg' })];
  return s.slice(4, 8) === 'ftyp' ? ['.m4a', new Blob([raw], { type: 'audio/mp4' })] : null;
};
const stopTry = () => { if (src) { src.onended = null; try { src.stop(); } catch {} src = null; } $('#tryIt').textContent = '▶ Listen'; };
$('#songFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; hush();
  if (d.songs.length >= 6) return toast(ERR.songs); if (f.size > 60e6) return toast('That file is over 60 MB. Pick a smaller one.');
  toast('Opening the song...'); raw = f; $('#pickSong').style.opacity = .5;
  try {
    const secs = await new Promise(ok => { const t = new Audio(), u = URL.createObjectURL(f), end = v => { URL.revokeObjectURL(u); ok(v); }; t.preload = 'metadata'; t.onloadedmetadata = () => end(t.duration); t.onerror = () => end(0); setTimeout(() => end(0), 6000); t.src = u; });
    if (secs > 900 && secs < Infinity) throw new Error('long'); // checked first: a very long file could freeze the phone
    buf = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await f.arrayBuffer()); if (buf.duration > 900) throw new Error('long');
    $('#songTitle').value = f.name.replace(/\.\w+$/, '').replace(/[_]+/g, ' ').replace(/\s*[\[(].*?(kbps|pagal|mp3|\.com|official|video).*?[\])]/gi, '').trim().slice(0, 60);
    $('#songStart').max = Math.max(0, Math.floor(buf.duration - 5)); $('#songStart').value = 0; slide($('#songStart')); setLen(buf.duration <= 150 ? 0 : 120); $('#editor').hidden = false; $('#toast').classList.remove('show'); $('#editor').scrollIntoView({ block: 'nearest' });
  } catch (er) { buf = null; toast(er.message === 'long' ? 'Pick a song under 15 minutes.' : 'This phone could not read that file. Try an MP3 or M4A.'); }
  $('#pickSong').style.opacity = 1;
};
const setLen = n => { len = n; $$('#lens .chip').forEach(c => c.classList.toggle('on', +c.dataset.len === n)); drawWave(); };
$$('#lens .chip').forEach(c => c.onclick = () => { stopTry(); setLen(+c.dataset.len); });
$('#songStart').oninput = () => { stopTry(); drawWave(); };
let peaks = null, peaksOf = null;
function drawWave() {
  if (!buf) return; const c = $('#wave'), x = c.getContext('2d'), n = 150, W = c.width, H = c.height;
  if (peaksOf !== buf) { const p = buf.getChannelData(0), step = Math.floor(p.length / n); peaks = Array.from({ length: n }, (_, i) => { let m = 0; for (let k = i * step; k < (i + 1) * step; k += 97) m = Math.max(m, Math.abs(p[k])); return m; }); const top = Math.max(...peaks, .01); peaks = peaks.map(v => v / top); peaksOf = buf; }
  const a = start() / buf.duration, b = (start() + span()) / buf.duration; x.clearRect(0, 0, W, H);
  peaks.forEach((v, i) => { const on = i / n >= a && i / n < b, h = Math.max(5, v * (H - 24)); x.fillStyle = on ? '#ff136c' : '#6b2a48'; x.fillRect(i * W / n + 1, (H - h) / 2, W / n - 2, h); });
  $('#startAt').textContent = mmss(start()); $('#sizeNote').textContent = `Plays ${mmss(span())} from ${mmss(start())}. About ${((raw && start() === 0 && span() >= buf.duration - 1 && raw.size <= Math.min(12.5e6, buf.duration * 21000) ? raw.size : span() * 12000) / 1e6).toFixed(1)} MB for each visitor. Shorter loads faster.`;
}
$('#tryIt').onclick = () => {
  if (src) return stopTry(); hush(); ctx ||= new AudioContext(); ctx.resume(); src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.onended = stopTry; src.start(0, start(), span()); $('#tryIt').textContent = '❚❚ Stop';
};
const closeEditor = () => { stopTry(); buf = raw = peaks = peaksOf = null; $('#editor').hidden = true; };
$('#cancelSong').onclick = () => { if (!working) closeEditor(); };
$('#addSong').onclick = async () => {
  if (!buf || working) return; stopTry(); working = true; const b = $('#addSong'), bar = $('#meter'), fill = $('#meter i'), secs = Math.round(span()); b.disabled = true; bar.hidden = false; fill.style.width = '0'; b.textContent = 'Making it smaller, keep this open...';
  try {
    let [ext, blob] = await asIs() || ['.mp3', null]; if (!blob) {
    const from = Math.floor(start() * buf.sampleRate), n = Math.floor(span() * buf.sampleRate), cut = ch => buf.getChannelData(ch).slice(from, from + n);
    const l = cut(0), r = buf.numberOfChannels > 1 ? cut(1) : l.slice(), fade = Math.min(n >> 2, buf.sampleRate * 1.2 | 0);
    const inn = start() > 0, outt = start() + span() < buf.duration - 1; // soft edges where the song was cut
    for (let i = 0; i < fade; i++) { const g = i / fade; if (inn) { l[i] *= g; r[i] *= g; } if (outt) { l[n - 1 - i] *= g; r[n - 1 - i] *= g; } }
    blob = await new Promise((ok, no) => { const w = new Worker('/mp3-worker.js'); w.onerror = no; w.onmessage = e => { if (e.data.blob) { w.terminate(); ok(e.data.blob); } else fill.style.width = e.data.p * 80 + '%'; }; w.postMessage({ l, r, rate: buf.sampleRate, kbps: 96 }, [l.buffer, r.buffer]); }); }
    if (blob.size > 12.5e6) throw new Error('big');
    b.textContent = 'Uploading...'; const s = { path: uid() + ext }, t = await auth.token(); if (!t) { signOut('Please log in again'); throw new Error('said'); }
    const up = await fetch(`${SB.url}/storage/v1/object/songs/${s.path}`, { method: 'POST', headers: { apikey: SB.key, authorization: 'Bearer ' + t, 'content-type': blob.type, 'cache-control': 'max-age=31536000' }, body: blob }); if (!up.ok) throw new Error('upload');
    fill.style.width = '95%'; if (!await act('song_add', { p_text: s.path + '|' + $('#songTitle').value, p_secs: secs })) throw new Error('said');
    fill.style.width = '100%'; closeEditor(); toast('Song added ✓ It is live on the site'); await load(false);
  } catch (er) { if (er.message !== 'said') toast(er.message === 'big' ? 'Too long. Choose 1 or 2 minutes.' : 'Upload did not finish. Tap Add again.'); }
  working = false; b.disabled = false; b.textContent = 'Add this song'; bar.hidden = true;
};

/* ---------- forms ---------- */
$$('[data-save]').forEach(f => f.onsubmit = e => { e.preventDefault(); const p = Object.fromEntries(new FormData(f)); if (p.event_at) p.event_at += ':00+05:30'; save(p, 'Saved ✓', f); });
const letterLen = () => `${num($('#letter').value.length)} of 1,500 letters`; $('#letter').oninput = () => $('#letterN').textContent = letterLen();
$('#newsForm').onsubmit = async e => { e.preventDefault(); if (await act('update_add', { p_text: $('#newsBody').value })) { $('#newsBody').value = ''; toast('Posted ✓'); load(false); } };
$('#waysForm').onsubmit = async e => { e.preventDefault(); const f = e.currentTarget; const ways = $$('#wayInputs input').map(i => i.value.trim()).filter(Boolean); if (ways.length < 2) return toast(ERR.ways); if (JSON.stringify(ways) === JSON.stringify(d.ways)) { clean(f); return toast('Nothing changed'); } if (!d.ways_state.some(w => w[1]) || await ask('This clears the votes on this poll. Go ahead?', 'Clear and save')) save({ ways }, 'Saved ✓', f); };
$('#answer').onclick = async e => {
  const b = e.target.closest('[data-a]'), a = b?.dataset.a; if (!d || !a || a === d.answer) return;
  const q = { yes: (d.her_answer === 'yes' && !d.her_public ? 'She asked to keep it between you two. Announce anyway? ' : '') + 'Tell everyone she said YES? Her name, and her photo if allowed, become public.', no: 'Tell everyone she said no? Voting will close.', waiting: 'Go back to waiting? Voting opens again.' }[a];
  if (await ask(q, { yes: 'Tell everyone', no: 'Tell everyone', waiting: 'Open voting again' }[a])) save({ answer: a }, 'Site updated ✓');
};
$('#herCopy').onclick = async () => { try { await navigator.clipboard.writeText($('#herSee').href); toast('Her link is copied ✓'); } catch { prompt('Copy her link', $('#herSee').href); } };
$('#herNew').onclick = async () => { if (await ask('Make a new link? The old one stops working and her answer here is cleared.', 'Make a new link') && await act('her_link')) { toast('New link ready ✓'); load(false); } };

/* ---------- home, story and demo ---------- */
const row = (icon, title, sub, to, part) => { const b = el('button', 'go'), m = el('span'); b.type = 'button'; b.dataset.go = to; if (part) b.dataset.sec = part; m.append(el('b', '', title), ...(sub ? [el('small', '', sub)] : [])); b.append(ico(icon), m, ico('go')); return b; };
const mfaOn = () => (me?.factors || []).some(good), day = t => Math.floor((+new Date(t) + 19800000) / 864e5);
function drawHome() {
  const n = day(d.event_at) - day(Date.now()), closed = d.answer !== 'waiting', date = new Date(d.event_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const [big, rest] = d.answer === 'yes' ? ['She said yes', '💍'] : d.answer === 'no' ? ['She said no', ''] : n > 1 ? [num(n), 'days to go'] : n === 1 ? ['1', 'day to go'] : n === 0 ? ['Today', 'is the day'] : ['Did she', 'answer?'];
  $('#left').textContent = big; $('#leftT').textContent = rest; $('.left').classList.toggle('wordy', closed || n < 1); $('#leftD').textContent = !closed && n < 0 ? 'Open Her and set the answer, so voting closes.' : date;
  const pic = d.photos?.[0] || '/img/boy1.jpg'; if ($('#posterPic').getAttribute('src') !== pic) $('#posterPic').src = pic;
  const st = $('#state'); st.className = 'state' + (d.paused ? ' off' : closed ? ' done' : ''); st.textContent = d.paused ? 'Site is paused' : closed ? 'Voting is closed' : 'Site is live';
  // waiting for him
  const wt = d.tips.filter(t => !t.ok).length, wr = d.replies.filter(r => !r.ok).length, wg = d.given.filter(g => !g.ok).length, ws = (d.song_requests || []).filter(r => !r.ok).length, todo = [];
  if (wt || wr) todo.push(row('tips', [wt && many(wt, 'tip'), wr && many(wr, 'reply', 'replies')].filter(Boolean).join(' and ') + ` ${wt + wr === 1 ? 'needs' : 'need'} your OK`, 'Hidden from the site until then', 'Tips'));
  if (wg) todo.push(row('gift', `${many(wg, 'gift')} to check`, 'Is the money in your UPI app?', 'Gift fund', 'given'));
  if (ws) todo.push(row('songs', `${many(ws, 'song request')} to check`, 'Approve, pin or delete visitor requests', 'Song requests'));
  $('#todo').classList.toggle('has', !!todo.length); $('#todoRows').replaceChildren(...(todo.length ? todo : [el('p', 'sub', 'All clear. New tips, replies, gifts and song requests show up here.')]));
  // real votes
  [['accept', 1], ['propose', 2]].forEach(([k, i]) => { const [a, b] = d.polls[k], p = a + b ? Math.round(a / (a + b) * 100) : 0; $('#s' + i).textContent = a + b ? p + '%' : ''; $('#b' + i).style.width = p + '%'; $('#n' + i).textContent = a + b ? `${num(a)} haan, ${num(b)} naa` : 'No real votes yet'; });
  const top = Math.max(...d.days.map(x => x[1])), all = d.days.reduce((a, x) => a + x[1], 0); $('#days').hidden = $('.days-x').hidden = !all;
  $('#days').replaceChildren(...d.days.map(([t, c], k) => { const i = el('i', c ? '' : 'z'); i.style.setProperty('--h', c / (top || 1) * 100 + '%'); i.title = `${t}: ${c}`; if (c && c === top && !d.days.slice(k + 1).some(x => x[1] === top)) i.dataset.n = num(c); return i; }));
  $('#day0').textContent = new Date(d.days[0][0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); $('#daysNote').textContent = `${all ? many(all, 'real vote') : 'No real votes'} in the last 14 days. ${d.demo ? `Visitors also see ${num(d.demo_n)} sample votes.` : 'Sample votes are off.'}`;
  $('#s3').textContent = num(d.tips.length) + (d.tips.length === 200 ? '+' : ''); $('#s4').textContent = num(d.hearts); $('#s5').textContent = gotText();
  // what the page still lacks
  const need = [['her', d.her_name && d.letter, 'Write your letter to her', 'Only she will see it', 'Her'], ['photos', d.photos?.length, 'Add your photos', 'Drawings show until then', 'Photos'], ['story', d.story?.length, 'Tell your story', 'Off the page until you add a moment', 'Story'], ['songs', d.songs.length, 'Add your songs', 'A soft guitar tune plays until then', 'Songs'],
    ['gift', d.upi1 || d.pay_link, 'Add your UPI ID', 'Nobody can send a gift without it', 'Gift fund', 'upi'], ['basics', d.contact, 'Add a contact', 'It shows on the policy page', 'Basics'], ['lock', mfaOn(), 'Turn on 2-step login', 'So a stolen password is not enough', 'Security']], done = need.filter(x => x[1]).length;
  $('#setup').hidden = done === need.length; $('#steps').setAttribute('aria-label', `${done} of ${need.length} done`); $('#steps').replaceChildren(...need.map((_, i) => { const h = ico('her'); if (i < done) h.classList.add('full-h'); return h; }), el('span', '', `${done} of ${need.length} done`));
  $('#setupRows').replaceChildren(...need.filter(x => !x[1]).map(([i, , ...x]) => row(i, ...x)));
  // Menu page: every section with how it stands right now
  const says = { Basics: `${d.name}, ${date.replace(/^\w+,? /, '')}`, Photos: d.photos?.length ? `${d.photos.length} of 4` : 'None yet, drawings show', Story: d.story?.length ? many(d.story.length, 'moment') : 'Empty, so it is off the page', Songs: d.songs.length ? `${many(d.songs.length, 'song')} on the radio` : 'None yet, a guitar tune plays', 'Song requests': `${num(ws)} waiting · ${num((d.song_requests || []).length)} total`, Updates: d.updates.length ? `${num(d.updates.length)} posted` : 'None yet', Poll: `${d.ways.length} options, ${many(d.ways_state.reduce((a, w) => a + w[1], 0), 'real vote')}`,
    Samples: d.demo ? `On, ${num(d.demo_n)} votes` : 'Off', 'Bad words': `${num(d.words_n)} blocked`, Security: mfaOn() ? '2-step login is on' : '2-step login is off' };
  $('#menu').replaceChildren(...GROUPS.slice(2).flatMap(([t, l]) => { const b = el('div', 'box rows'); b.append(...l.map(n => row(ICON[n], n, says[n], n))); return [el('h2', 'grp', t), b]; }));
  const badge = (t, n) => $$(`.nav[data-go="${t}"]`).forEach(b => { b.dataset.n = n || ''; b.setAttribute('aria-label', b.textContent + (n ? `, ${n} waiting` : '')); }); badge('Tips', wt + wr); badge('Gift fund', wg); badge('Song requests', ws);
}
$('#shareSite').onclick = async () => { const url = location.origin + '/'; if (navigator.share) return navigator.share({ title: 'Will she say yes?', url }).catch(() => {}); try { await navigator.clipboard.writeText(url); toast('Link copied ✓'); } catch { prompt('Copy the link', url); } };
let moment = null, pic = '', dk = 'tip';
function extras(fill) {
  $$('[data-flag]').forEach(f => f.checked = d[f.dataset.flag]);
  if (fill) { $('#demo_n').value = d.demo_n; $('#demo_yes').value = d.demo_yes; slide($('#demo_n')); slide($('#demo_yes')); drawDemo(); drawPic(); }
  $('#demoState').textContent = d.demo ? 'On. Visitors see them now.' : 'Off. Only real numbers show.';
  if (d.demo_tips) $('#demoTips').replaceChildren(...d.demo_tips.map((t, i) => card([el('small', '', t.k === 'gift' ? '🎁 Gift idea' : '💌 Tip'), el('p', 'say', t.b)], [btn('del soft', 'Delete', () => save({ demo_tips: d.demo_tips.filter((_, k) => k !== i) }, 'Deleted ✓'))])));
  if (d.story) $('#storyRows').replaceChildren(...(d.story.length ? d.story.map((c, i) => {
    let im = null; if (c.p) { im = el('img', 'spix'); im.src = c.p; im.alt = ''; }
    return card([...(c.d ? [el('small', '', c.d)] : []), el('p', 'who', c.t), ...(c.x ? [el('p', 'say', c.x)] : [])], [btn('del', 'Edit', () => editMoment(i)), ...(i ? [btn('del', 'Move up', () => { const l = [...d.story]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; save({ story: l }); })] : []), btn('del soft', 'Delete', async () => { if (await ask(`Delete "${c.t}"?`)) save({ story: d.story.filter((_, k) => k !== i) }, 'Deleted ✓'); })], im, 'mo');
  }) : [el('p', 'empty', 'No moments yet. Start with the day you met.')]));
  $('#devices').replaceChildren(...d.devices.map(v => { const r = el('div', 'dev'), m = el('div'), u = v.ua || ''; m.append(el('b', '', `${/iPhone|iPad/.test(u) ? 'iPhone or iPad' : /Android/.test(u) ? 'Android phone' : /Windows/.test(u) ? 'Windows computer' : /Mac/.test(u) ? 'Mac' : 'Other device'}${v.me ? ' (this one)' : ''}`), el('small', '', 'Last used ' + when(v.seen))); r.append(m); return r; }));
  $('#outOthers').hidden = d.devices.length < 2;
  $('#log').replaceChildren(...d.log.map(l => { const li = el('li', '', l.what.replace(/_/g, ' ')); li.append(el('small', '', when(l.at))); return li; }));
}
$$('[data-flag]').forEach(f => f.onchange = async () => {
  const k = f.dataset.flag, on = f.checked, m = { demo: on ? 'Samples are showing ✓' : 'Samples are hidden ✓', approve: on ? 'New tips and replies will wait for you ✓' : 'New tips and replies show right away ✓', paused: on ? 'The site is paused' : 'The site is open again ✓' }[k];
  if (!await call('admin_save', { p: { [k]: on } })) { f.checked = !on; return; } toast(m); load(false, false);
});
function drawDemo() {
  const n = +$('#demo_n').value, y = +$('#demo_yes').value, a = Math.round(n * y / 100), [ry, rn] = d.polls.accept; $('#dnV').textContent = num(n); $('#dyV').textContent = y + '%';
  $('#demoSum').replaceChildren(el('b', '', 'On the site: '), `${num(a + ry)} haan, ${num(n - a + rn)} naa. `, el('b', '', 'Real: '), `${num(ry)} haan, ${num(rn)} naa.`);
}
$('#demo_n').oninput = $('#demo_yes').oninput = drawDemo;
$('#demoSave').onclick = e => save({ demo_n: +$('#demo_n').value, demo_yes: +$('#demo_yes').value }, 'Saved ✓', e.currentTarget.closest('[data-watch]'));
$$('[data-dk]').forEach(b => b.onclick = () => { dk = b.dataset.dk; $$('[data-dk]').forEach(x => x.classList.toggle('on', x === b)); });
$('#demoForm').onsubmit = async e => { e.preventDefault(); if (await save({ demo_tips: [{ k: dk, n: 'Site idea', b: $('#dtB').value.trim() }, ...d.demo_tips].slice(0, 200) }, 'Idea added ✓')) e.target.reset(); };
const drawPic = () => thumbs($('#stP'), pic ? [pic] : [], 1, l => { pic = l[0] || ''; drawPic(); $('#toast').classList.remove('show'); }, [640, 480]);
function editMoment(i) {
  moment = i; const c = i == null ? { t: '', d: '', x: '' } : d.story[i]; $('#stT').value = c.t; $('#stD').value = c.d; $('#stX').value = c.x; pic = c.p || ''; drawPic();
  $('#storyHead').textContent = i == null ? 'Add a moment' : 'Change this moment'; $('#stSave').textContent = i == null ? 'Add to the story' : 'Save changes'; $('#stCancel').hidden = i == null; if (i != null) $('#storyForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('#stCancel').onclick = () => editMoment(null);
$('#storyForm').onsubmit = async e => {
  e.preventDefault(); if (moment == null && d.story.length >= 8) return toast('You have 8 moments. Delete one first.');
  const c = { t: $('#stT').value.trim(), d: $('#stD').value.trim(), x: $('#stX').value.trim(), p: pic }, l = [...d.story]; moment == null ? l.push(c) : l[moment] = c;
  if (await save({ story: l })) editMoment(null);
};

/* ---------- login ---------- */
let after = null; // what to do once the 6-digit code is accepted
const good = f => f.status === 'verified';
async function enter(next) {
  me = await auth.me(); const f = (me.factors || []).find(good);
  if (f && auth.level() !== 'aal2') { after = next; $('#code').value = ''; view('codeForm'); $('#code').focus(); return; }
  next();
}
const inside = fresh => async () => { if (fresh) await call('admin_do', { p_do: 'hello' }); await load(); if (d) drawMfa(); };
const choose = () => { $('#npUser').value = me.email || ''; view('newPass'); $('#np1').focus(); };
$('#login').onsubmit = async e => {
  e.preventDefault(); const b = e.submitter, err = $('#loginErr'); err.textContent = ''; if (b) b.disabled = true;
  try { await auth.login($('#email').value.trim().toLowerCase(), $('#pass').value); $('#pass').value = ''; await enter(inside(true)); } catch (x) { err.textContent = ERR[x.code] || (x.code ? 'Could not log in. Try again.' : 'No connection. Try again.'); }
  if (b) b.disabled = false;
};
$('#sendLink').onclick = async e => {
  const m = $('#email'), n = $('#linkNote'), b = e.currentTarget; if (!m.value.trim() || !m.checkValidity()) { toast('Type your email first'); return m.focus(); } b.disabled = true;
  try { await auth.sendLink(m.value.trim().toLowerCase()); n.textContent = 'If this email is the admin, a link is on its way. Open it on this phone to choose a password. Check spam too. It works for one hour.'; n.hidden = false; }
  catch (x) { toast(x.code === 'rate' || /over_email/.test(x.code) ? 'Only 2 emails an hour. Try again later.' : ERR[x.code] || 'Could not send it. Try again.'); }
  setTimeout(() => b.disabled = false, 60000);
};
$('#codeForm').onsubmit = async e => { e.preventDefault(); try { await auth.checkCode(me.factors.find(good).id, $('#code').value.trim()); me = await auth.me(); after(); } catch (x) { say(x); $('#code').select(); } };
$('#codeBack').onclick = () => { auth.logout('local'); signOut(); };
$('#newPass').onsubmit = async e => {
  e.preventDefault(); if ($('#np1').value !== $('#np2').value) return toast('The two passwords are different');
  try { await auth.setPassword($('#np1').value); e.target.reset(); toast('Password saved ✓'); await inside(true)(); } catch (x) { if (x.code === 'same_password') { await inside(true)(); } else say(x); }
};

/* ---------- security ---------- */
let newF = null;
function drawMfa() {
  const on = (me?.factors || []).some(good); $('#mfaText').textContent = on ? 'On ✓ Login needs your password and a code from your phone.' : 'Off. Turn it on, and a stolen password alone will not open this panel.';
  $('#mfaOn').hidden = on || !!newF; $('#mfaOff').hidden = !on; $('#mfaSetup').hidden = !newF;
}
$('#mfaOn').onclick = async () => {
  try {
    for (const f of me.factors || []) if (!good(f)) await auth.dropFactor(f.id).catch(() => {}); // left over from an unfinished try
    newF = await auth.addFactor(); const q = qrcode(0, 'M'); q.addData(newF.totp.uri); q.make(); $('#mfaQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true, title: 'QR code for your authenticator app' }); $('#mfaKey').textContent = newF.totp.secret; drawMfa();
  } catch (x) { say(x); }
};
$('#mfaKey').onclick = async () => { try { await navigator.clipboard.writeText(newF.totp.secret); toast('Key copied ✓'); } catch { prompt('Copy this key', newF.totp.secret); } };
$('#mfaSetup').onsubmit = async e => { e.preventDefault(); try { await auth.checkCode(newF.id, $('#mfaCode').value.trim()); newF = null; e.target.reset(); $('#mfaQr').replaceChildren(); $('#mfaKey').textContent = ''; me = await auth.me(); drawMfa(); toast('2-step login is on ✓'); load(false, false); } catch (x) { say(x); } };
$('#mfaOff').onclick = async () => { if (!await ask('Turn off 2-step login? Your password alone will open this panel.', 'Turn it off')) return; try { for (const f of me.factors) await auth.dropFactor(f.id); me = await auth.me(); drawMfa(); drawHome(); toast('2-step login is off'); } catch (x) { say(x); } };
$('#pw').onsubmit = async e => { e.preventDefault(); try { await auth.setPassword($('#np').value); e.target.reset(); toast('Password changed ✓'); } catch (x) { say(x); } };
$('#outOthers').onclick = async () => { try { await auth.logout('others'); toast('Other devices are logged out ✓'); load(false, false); } catch (x) { say(x); } };
$$('[data-out]').forEach(b => b.onclick = async () => { await auth.logout('local'); signOut('Logged out ✓'); });
$('#see').onclick = e => { const p = $('#pass'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', on); };

let used = Date.now(); ['pointerdown', 'keydown'].forEach(e => addEventListener(e, () => used = Date.now(), { passive: true }));
setInterval(() => {
  if (!d || working) return; if (Date.now() - used > 30 * 6e4) { auth.logout('local'); return signOut('Logged out after 30 quiet minutes'); }
  if (!document.hidden && !jobs && !$('#ask').open && $('#editor').hidden && !earBtn && !document.activeElement.matches('input:not([type=checkbox]),textarea')) load(false, false);
}, 20000);

(async () => {
  const h = Object.fromEntries(new URLSearchParams(location.hash.slice(1))); if (location.hash) history.replaceState(history.state, '', location.pathname);
  try {
    if (h.access_token && h.refresh_token) { auth.fromLink(h); return await enter(h.type === 'recovery' ? choose : inside(true)); }
    if (h.error || h.error_code) { view('login'); return toast('That link has expired. Ask for a new one.'); }
    if (await auth.token()) return await enter(inside(false)); view('login');
  } catch (x) { view('login'); toast(x.code ? 'Please log in again' : 'No connection. Try again.'); }
})();
