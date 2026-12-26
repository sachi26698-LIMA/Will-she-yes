const fmt = n => Number(n || 0).toLocaleString('en-IN');
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const savedVoter = store.get('voter');
const voter = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedVoter || '') ? savedVoter : uid();
store.set('voter', voter);
const gated = () => document.body.classList.contains('gated');

let cfg = null, tips = [], polls = null, mine = {}, ways = [], way = null, likes = {}, liked = new Set(), skew = 0;
let ideas = [], cheers = null, story = [], replies = {}, repSig = '', giftSig = '', wall = { list: [], by: {} };
let songReq = [], songReqVotes = new Set(), songReqBusy = false, songReqSig = '';
let filter = '', kind = 'tip', avatar = null, photosV = -1, celebrated = false, newest = 0;
const canWrite = () => !!cfg && !cfg.paused;
// Keep a button disabled while its own request is running, even if a sync arrives.
const setBusy = (b, on) => { b.dataset.busy = on ? '1' : ''; b.disabled = on || !canWrite(); };

/* ---------- small helpers ---------- */
const copy = async (text, msg) => {
  try { await navigator.clipboard.writeText(text); }
  catch { const a = el('textarea'); a.value = text; a.style.position = 'fixed'; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast(msg);
};
const roll = (node, to) => { // count-up number
  const from = +node.dataset.n || 0; node.dataset.n = to;
  if (calm || from === to || document.hidden) { node.textContent = fmt(to); return; }
  const t0 = performance.now(), step = t => {
    if (+node.dataset.n !== to) return;
    const k = Math.min((t - t0) / 800, 1); node.textContent = fmt(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  }; requestAnimationFrame(step);
};
const face = t => {
  const a = el('span', 'ava');
  if (t.avatar && t.avatar.startsWith('data:image/')) { const i = el('img'); i.src = t.avatar; i.alt = ''; a.append(i); }
  else a.textContent = ([...(t.name || '?')][0] || '?').toUpperCase();
  return a;
};
const when = iso => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/am|pm/i, m => m.toLowerCase());
const ago = iso => { const m = (Date.now() + skew - new Date(iso)) / 6e4; return m < 1 ? 'just now' : m < 60 ? `${m | 0} min ago` : m < 1440 ? `${m / 60 | 0} h ago` : when(iso).split(',')[0]; };
const press = (list, on) => list.forEach(b => b.setAttribute('aria-pressed', on(b)));
const waiting = () => cfg?.answer === 'waiting', open = () => waiting() && !cfg.paused;
const rupees = n => '₹' + fmt(n);

/* ---------- render ---------- */
function renderPolls() {
  const [y, n] = polls.accept, all = y + n, [g, r] = polls.propose, tot = g + r;
  $('#pct').textContent = all ? Math.round(y / all * 100) + '%' : '?';
  $('#pctLabel').textContent = all ? "say she'll accept" : 'vote first!';
  $('#acceptBar i').style.width = (all ? y / all * 100 : 0) + '%';
  roll($('#nYes'), y); roll($('#nNo'), n);
  $('#nAll').textContent = fmt(all) + (all === 1 ? ' vote' : ' votes');
  roll($('#gN'), g); roll($('#rN'), r);
  const gp = tot ? Math.round(g / tot * 100) : 0;
  $('#gP').textContent = gp + '%'; $('#rP').textContent = (tot ? 100 - gp : 0) + '%';
  const bars = $$('.opt .bar i'); bars[0].style.width = gp + '%'; bars[1].style.width = (tot ? 100 - gp : 0) + '%'; crowd.set(y, n, mine.accept);
  $$('[data-poll]').forEach(p => $$('[data-choice]', p).forEach(b => {
    b.setAttribute('aria-pressed', mine[p.dataset.poll] === (b.dataset.choice === '1'));
    b.disabled = !open();
  }));
}

function renderWays() {
  const box = $('#ways'), sum = ways.reduce((a, w) => a + w[1], 0), max = Math.max(...ways.map(w => w[1]));
  if (box.childElementCount !== ways.length || $$('.wt', box).some((e, i) => e.textContent !== ways[i][0]))
    box.replaceChildren(...ways.map(([t], i) => {
      const b = el('button', 'way'); b.dataset.way = i; b.append(el('i', 'fill'), el('span', 'wt', t), el('b', 'wp'));
      b.onclick = () => pickWay(i, b); return b;
    }));
  $$('.way', box).forEach((b, i) => {
    const p = sum ? Math.round(ways[i][1] / sum * 100) : 0;
    $('.fill', b).style.width = p + '%'; $('.wp', b).textContent = p + '%';
    b.setAttribute('aria-pressed', way === i); b.disabled = !open(); b.classList.toggle('ahead', sum > 0 && ways[i][1] === max);
  });
}

let hearts = 0, unsent = 0, heartBusy = false, heartFails = 0, sendT = null;
function renderHearts(bump) {
  const n = hearts + unsent, steps = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000], goal = steps.find(s => s > n) || Math.ceil((n + 1) / 1e5) * 1e5, prev = steps.filter(s => s <= n).pop() || 0;
  if (bump) { $('#hN').dataset.n = n; $('#hN').textContent = fmt(n); } else roll($('#hN'), n);
  const pending = unsent ? ` ${fmt(unsent)} waiting to send.` : '';
  $('#hGoal').textContent = `hearts${cfg?.demo ? ` (${fmt(cfg.demo * 2)} are samples)` : ''}. ${fmt(goal - n)} more to reach ${fmt(goal)}.${pending}`;
  $('#heartBtn').disabled = !cfg || !!cfg.paused;
  $$('#cheers .cheer').forEach(b => { b.disabled = !cfg || !!cfg.paused; });
  $('#heartFill').style.transform = `translateY(${88 - (n - prev) / (goal - prev) * 84}px)`;
  if (bump && n === prev && n) { toast(`${fmt(n)} hearts! ${cfg.name} can feel it 💖`); sky.party(); }
}

function renderNews(list) {
  $('#newsCard').hidden = !list.length; $('#askGrid').classList.toggle('one', !list.length);
  const key = JSON.stringify(list); if ($('#news').dataset.k === key) return; $('#news').dataset.k = key;
  $('#news').replaceChildren(...list.map(u => { const li = el('li'); li.append(el('p', '', u.body), el('small', '', when(u.at))); return li; }));
}

function renderTicker() {
  const track = $('#ticker'), items = tips.slice(0, 14);
  if (items.length < 4) items.push({ name: cfg.name, body: items.length ? 'needs more proposal tips. What is yours?' : 'needs your best proposal tip. Be the first to send one!', kind: 'tip' });
  const one = () => items.map(t => { const d = el('span', 'tick'); d.append(face(t), el('b', '', t.name)); d.append((t.kind === 'gift' ? '🎁 ' : '💌 ') + (t.body.length > 90 ? t.body.slice(0, 88) + '…' : t.body)); return d; });
  track.replaceChildren(...one());
  const w = track.scrollWidth || 1, reps = Math.max(1, Math.ceil(innerWidth * 1.1 / w));
  for (let i = 1; i < reps * 2; i++) track.append(...one());
  $$('.tick', track).slice(items.length).forEach(e => e.setAttribute('aria-hidden', 'true'));
  track.style.setProperty('--dur', Math.max(12, w * reps / 55) + 's');
}

function renderList(force) {
  if (!force && replyForm.contains(document.activeElement)) { renderList.late = true; return renderLikes(); } // never pull the box away while someone types
  renderList.late = false;
  const box = $('#list'), top = filter === 'top';
  const show = top ? tips.filter(t => likes[t.id]).sort((a, b) => likes[b.id] - likes[a.id]) : tips.filter(t => !filter || t.kind === filter);
  if (!show.length) {
    const e = el('div', 'empty'); e.append(el('b', '', top ? 'No hearts on tips yet' : filter === 'gift' ? 'No gift ideas yet' : 'No tips yet'), top ? 'Tap ♡ on a tip you like.' : `Be the first to help ${cfg.name}.`);
    return box.replaceChildren(e);
  }
  const act = (cls, text, data, label) => { const b = el('button', cls, text); Object.assign(b.dataset, data); b.setAttribute('aria-label', label); return b; };
  box.replaceChildren(...show.map(t => {
    const c = el('article', 'tip' + (t.id > newest ? ' new' : '')), d = el('div'), w = el('p', 'who', t.name), foot = el('div', 'foot'), acts = el('span', 'acts'), rs = replies[t.id] || [], open = replyTo === t.id;
    c.dataset.tip = t.id; w.append(el('span', 'tag ' + (t.kind === 'gift' ? 'gift' : ''), t.kind === 'gift' ? 'Gift idea' : 'Tip'));
    const rb = act('ract', '💬 ' + (rs.length || 'Reply'), { reply: t.id }, `Reply to ${t.name}`); rb.setAttribute('aria-expanded', open); rb.disabled = !!cfg?.paused;
    acts.append(act('ract flag', '⚑', { report: 't', id: t.id }, 'Report this tip'), rb, act('like', '', { like: t.id }, 'Like this tip from ' + t.name));
    foot.append(el('small', '', ago(t.at)), acts); d.append(w, el('p', '', t.body), foot);
    if (rs.length || open) {
      const box = el('div', 'reps'), shown = open ? rs : rs.slice(-2);
      if (shown.length < rs.length) { const m = act('ract all', `See all ${rs.length} replies`, { reply: t.id }, `See all ${rs.length} replies`); box.append(m); }
      box.append(...shown.map(r => {
        const o = el('div', 'rep' + (r.owner ? ' him' : '') + (r.wait ? ' wait' : '') + (r.id > newRep ? ' new' : '')), h = el('p', 'who', r.name); if (r.owner) h.append(el('span', 'tag gift', '💍 Him'));
        const f = el('div', 'foot'), a = el('span', 'acts'); f.append(el('small', '', r.wait ? `Shows once ${cfg.name} approves it` : ago(r.at)), a);
        if (!r.wait) { if (!r.owner) a.append(act('ract flag', '⚑', { report: 'r', id: r.id }, 'Report this reply')); a.append(act('ract', 'Reply', { reply: t.id, to: r.name }, 'Reply to ' + r.name)); }
        o.append(h, el('p', '', r.body), f); return o;
      }));
      if (open) box.append(replyForm); d.append(box);
    }
    c.append(face(t), d); return c;
  }));
  newest = Math.max(newest, tips[0]?.id || 0); renderLikes();
}

/* ---------- visitor song requests ---------- */
function renderSongRequests(force = false) {
  const box = $('#srList'); if (!box) return;
  const list = Array.isArray(songReq) ? songReq : [];
  const signature = JSON.stringify([list, [...songReqVotes], songReqBusy, canWrite()]);
  if (!force && signature === songReqSig) return;
  songReqSig = signature;
  const empty = () => { const e = el('div', 'empty'); e.append(el('b', '', 'No requests yet'), 'Be the first to suggest a song.'); return e; };
  const items = list.length ? list.map(r => {
    const id = +r.id, voted = songReqVotes.has(id), item = el('article', 'tip song-request'), main = el('div'), who = el('p', 'who', r.title || 'Song'), foot = el('div', 'foot'), acts = el('span', 'acts');
    item.dataset.songOpen = id; item.title = 'Tap to start a new song request';
    if (r.artist) who.append(el('span', 'tag', r.artist));
    const b = el('button', 'ract', `${voted ? '♥' : '♡'} ${fmt(r.votes)}`);
    b.type = 'button'; b.dataset.songVote = id; b.setAttribute('aria-label', `${voted ? 'Remove upvote from' : 'Upvote'} ${r.title || 'song'}`); b.setAttribute('aria-pressed', voted); b.disabled = !canWrite() || songReqBusy;
    const open = el('button', 'ract', 'New request');
    open.type = 'button'; open.dataset.songOpen = id; open.setAttribute('aria-label', `Start a new song request like ${r.title || 'this song'}`);
    acts.append(b, open); foot.append(el('small', '', `${r.name || 'A friend'}${r.at ? ` · ${when(r.at)}` : ''}`), acts);
    main.append(who, ...(r.note ? [el('p', 'say', r.note)] : []), foot); item.append(main); return item;
  }) : [empty()];
  box.replaceChildren(...items);
}

$('#songRequestForm').onsubmit = async e => {
  e.preventDefault(); const btn = $('#srSend'); if (btn.dataset.busy === '1') return;
  const err = $('#srErr'), title = $('#srTitle').value.trim(), artist = $('#srArtist').value.trim(), name = $('#srName').value.trim(), note = $('#srNote').value.trim(); err.textContent = '';
  if (!canWrite()) { err.textContent = ERR.paused; return; }
  if (title.length < 2 || name.length < 2) { err.textContent = 'Please add a song title and your name.'; (title.length < 2 ? $('#srTitle') : $('#srName')).focus(); return; }
  setBusy(btn, true); btn.textContent = 'Sending...';
  try {
    const s = await rpc('song_request_add', { p_title: title, p_artist: artist, p_name: name, p_note: note, p_voter: voter });
    if (s.error) err.textContent = s.error === 'bad' ? 'Please check the song title, artist, name and note.' : errText(s.error);
    else {
      store.set('name', name); $('#srTitle').value = ''; $('#srArtist').value = ''; $('#srNote').value = '';
      toast(s.pending ? 'Request sent! It will appear after approval 🎵' : 'Request is on the wall 🎵');
      await sync();
    }
  } catch { err.textContent = 'No connection. Your request is still here, try again.'; }
  finally { setBusy(btn, false); btn.textContent = 'Send request 🎵'; }
};
$('#srName').value = store.get('name') || '';
const newRequestButton = $('#srNew'), closeRequestButton = $('#srClose'), newRequestCard = $('#srNewCard'), songRequestForm = $('#songRequestForm');
if (newRequestButton && closeRequestButton && newRequestCard && songRequestForm) {
  newRequestCard.hidden = false;
  songRequestForm.hidden = true;
}
const openSongRequestForm = () => {
  if (newRequestCard) newRequestCard.hidden = true;
  songRequestForm.hidden = false;
  if (newRequestButton) newRequestButton.setAttribute('aria-expanded', 'true');
  songRequestForm.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  $('#srTitle').focus({ preventScroll: true });
};
const closeSongRequestForm = () => {
  songRequestForm.hidden = true;
  if (newRequestCard) newRequestCard.hidden = false;
  if (newRequestButton) { newRequestButton.setAttribute('aria-expanded', 'false'); newRequestButton.focus({ preventScroll: true }); }
};
if (newRequestButton) newRequestButton.onclick = openSongRequestForm;
if (closeRequestButton) closeRequestButton.onclick = closeSongRequestForm;
$('#srList').addEventListener('click', async e => {
  const b = e.target.closest('[data-song-vote]');
  if (!b) {
    if (e.target.closest('[data-song-open]')) openSongRequestForm();
    return;
  }
  if (!canWrite()) return toast(ERR.paused); if (songReqBusy) return;
  const id = +b.dataset.songVote; songReqBusy = true; renderSongRequests(true);
  try {
    const s = await rpc('song_request_vote', { p_id: id, p_voter: voter });
    if (s.error) toast(s.error === 'bad' ? 'This request is no longer available.' : errText(s.error));
    else {
      if (s.on) songReqVotes.add(id); else songReqVotes.delete(id);
      songReq = songReq.map(r => +r.id === id ? { ...r, votes: Number(s.votes) || 0 } : r)
        .sort((a, b) => (Number(b.pos) || 0) - (Number(a.pos) || 0) || (Number(b.votes) || 0) - (Number(a.votes) || 0) || Number(b.id) - Number(a.id));
    }
  } catch { toast('No connection. Try again.'); }
  finally { songReqBusy = false; renderSongRequests(true); }
});

/* ---------- replies: people talk under a tip ---------- */
let replyTo = 0, newRep = 0; const myPend = {};
const myTips = () => { try { const v = JSON.parse(store.get('mytips')); return Array.isArray(v) ? v : []; } catch { return []; } };
const replyForm = (() => {
  const f = el('form', 'rform'), n = el('input'), t = el('input'), b = el('button', 'btn pink', 'Send'), e = el('p', 'err'); f.noValidate = true;
  n.placeholder = 'Your name'; n.maxLength = 40; n.autocomplete = 'given-name'; n.setAttribute('aria-label', 'Your name'); t.placeholder = 'Write a reply'; t.maxLength = 200; t.autocomplete = 'off'; t.setAttribute('aria-label', 'Your reply'); e.setAttribute('role', 'alert');
  const row = el('div', 'rrow'); row.append(t, b); f.append(n, row, e); f.parts = { n, t, b, e };
  f.onsubmit = async ev => {
    ev.preventDefault(); if (b.dataset.busy === '1') return; const name = n.value.trim(), body = t.value.trim(), tip = replyTo; e.textContent = '';
    if (!canWrite()) { e.textContent = ERR.paused; return; }
    if (name.length < 2) { e.textContent = ERR.name; return n.focus(); } if (!body) return t.focus();
    setBusy(b, true);
    try {
      const s = await rpc('add_reply', { p_tip: tip, p_name: name, p_body: body, p_voter: voter });
      if (s.error) e.textContent = errText(s.error);
      else {
        store.set('name', name); n.hidden = true; t.value = ''; sky.from(b, 6, .6);
        if (s.id) { sentReps.add(s.id); repSig = ''; toast('Reply sent 💬'); await sync(); } else { (myPend[tip] ||= []).push({ name, body, wait: true, at: new Date() }); groupReplies(); toast(`Sent! It shows once ${cfg.name} approves it`); }
        renderList(true);
      }
    } catch { e.textContent = 'No connection. Your text is still here, try again.'; }
    finally { setBusy(b, false); }
  };
  f.addEventListener('focusout', () => setTimeout(() => { if (renderList.late && !f.contains(document.activeElement)) renderList(); }, 250));
  return f;
})();
const sentReps = new Set(); let allReps = [];
function groupReplies() {
  replies = {}; for (const r of allReps) (replies[r.tip] ||= []).push(r);
  for (const [tip, l] of Object.entries(myPend)) { myPend[tip] = l.filter(p => !allReps.some(r => r.tip == tip && r.name === p.name && r.body === p.body)); if (myPend[tip].length) (replies[tip] ||= []).push(...myPend[tip]); }
}
function openReply(id, to) {
  if (!canWrite()) return toast(ERR.paused);
  const same = replyTo === id && !to; replyTo = same ? 0 : id; const { n, t, e } = replyForm.parts; e.textContent = ''; n.value ||= store.get('name') || ''; n.hidden = !!store.get('name');
  if (to && !t.value.startsWith('@')) t.value = `@${to} ` + t.value; renderList(true);
  if (replyTo) { (n.hidden ? t : n).focus({ preventScroll: true }); replyForm.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }
}
async function loadReplies() {
  const before = newRep; allReps = await rpc('get_replies'); const top = allReps.at(-1)?.id || 0, mineIds = new Set(myTips()), seen = +store.get('seenrep') || 0;
  const forMe = allReps.filter(r => mineIds.has(r.tip) && r.id > seen && !sentReps.has(r.id)); groupReplies(); newRep = before || top; renderList(); newRep = top;
  if (forMe.length && !gated()) { const r = forMe.at(-1); store.set('seenrep', top); popTip({ name: r.name, body: 'replied to you: ' + r.body }, () => { filter = ''; $('[data-f=""]').click(); if (replyTo !== r.tip) openReply(r.tip); $(`[data-tip="${r.tip}"]`)?.scrollIntoView({ block: 'center' }); }); }
  else if (forMe.length) repSig = ''; // tell them once they are inside
}
const renderLikes = () => $$('[data-like]').forEach(b => { const on = liked.has(+b.dataset.like), n = likes[b.dataset.like] || 0; b.textContent = (on ? '❤️' : '♡') + (n ? ' ' + fmt(n) : ''); b.setAttribute('aria-pressed', on); });

let popT;
function popTip(t, go) { // a fresh tip slides in for a few seconds
  const p = $('#tipPop'), d = el('div'); p.classList.toggle('tap', !!go); p.onclick = go ? () => { p.classList.remove('show'); go(); } : null; d.append(el('b', '', t.name), el('span', '', t.body));
  p.replaceChildren(face(t), d); p.classList.add('show'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('show'), go ? 9000 : 5000);
}

function renderInteraction() {
  if (!cfg) return;
  const blocked = !!cfg.paused;
  document.body.classList.toggle('paused', blocked);
  for (const [id, text] of [['pauseNote', 'Site is paused for a while. You can look around; votes, tips and hearts will open again soon.'], ['tipState', 'Sending is paused for a while. Your draft is safe here; come back soon.'], ['srState', 'Song requests are paused for a while. Your draft is safe here; come back soon.']]) {
    const n = $('#' + id); if (!n) continue; n.hidden = !blocked; n.textContent = blocked ? text : '';
  }
  const disable = selector => $$(selector).forEach(b => { b.disabled = blocked || b.dataset.busy === '1'; });
  disable('#tSend, #srSend, #ideaBtn, #addPic, #paidBtn, #heartBtn, #cheers .cheer, [data-reply], #shelf .gcard');
  if (blocked) { $('#gNext').disabled = true; $('#gDone').disabled = true; }
  else { $('#gNext').disabled = $('#gNext').dataset.busy === '1'; $('#gDone').disabled = $('#gDone').dataset.busy === '1'; }
  replyForm.parts.b.disabled = blocked || replyForm.parts.b.dataset.busy === '1';
}

function renderCfg() {
  if (renderCfg.was && renderCfg.was !== cfg.answer && cfg.answer === 'waiting') return location.reload();
  renderCfg.was = cfg.answer;
  $$('[data-name]').forEach(e => e.textContent = cfg.name);
  $('#tagline').textContent = cfg.tagline; player.set(cfg.songs || [], skew);
  const d = new Date(cfg.event_at), z = { timeZone: 'Asia/Kolkata' };
  // #when is gone once the answer has replaced the intro text
  if ($('#when')) $('#when').textContent = `${d.toLocaleDateString('en-GB', { ...z, weekday: 'long' })} ${d.toLocaleDateString('en-GB', { ...z, day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-US', { ...z, hour: 'numeric', minute: '2-digit' }).toLowerCase()} IST`;

  const a = cfg.answer;
  document.body.classList.toggle('yes', a === 'yes');
  if (a !== 'waiting') {
    $('#headline').textContent = a === 'yes' ? 'She said YES! 💍' : 'She said no.'; $('#headline').classList.toggle('shimmer', a === 'yes');
    $('#lead').textContent = a === 'yes' ? `${cfg.name} asked, and she said haan. Thank you for every vote, tip and gift.` : `${cfg.name} was brave enough to ask, and she was honest. Please be kind to both of them.`;
    $('#count').hidden = $('#nowLine').hidden = $('#remind').hidden = true;
    $('.pill').textContent = a === 'no' ? '🔒 Staying private' : '';
    if (a === 'no') $('.locked small').textContent = 'Her photo will not be shown.';
    $('#voteSub').textContent = 'Voting is closed. This is what the internet said.';
    $('#herName').textContent = cfg.her_name || 'The girl';
    if (a === 'yes' && !celebrated && !gated()) { celebrated = true; sky.party(); }
  }
  else $('#voteSub').textContent = cfg.paused ? 'Voting is paused for a while. Come back soon.' : 'The internet decides. One vote per person.';
  const mix = cfg.demo ? `Includes ${fmt(cfg.demo)} sample votes.` : ''; // visitors are always told when samples are counted
  $('#mixLine').hidden = !mix; $('#mixLine').textContent = mix; if (mix) $('#voteSub').textContent += ' ' + mix;
  $('#waySub').textContent = 'Pick one. He will read this before the big day.' + (mix && ' ' + mix);
  tick();

  const start = d.toISOString().replace(/[-:]|\.\d+/g, ''), end = new Date(+d + 36e5).toISOString().replace(/[-:]|\.\d+/g, ''), what = `${cfg.name}'s proposal 💍 Will she say yes?`;
  $('#remind').href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(what)}&dates=${start}/${end}&details=${encodeURIComponent('See her answer live: ' + link)}`;
  $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(`${cfg.name} apne crush ko propose karne wala hai 💍 Will she say yes? Vote karo aur apni best tip bhejo: ${link}`);

  const upis = [cfg.upi1, cfg.upi2].filter(Boolean), pays = !!(upis.length || cfg.pay_link);
  $('#rzp').hidden = !cfg.pay_link; if (cfg.pay_link) $('#rzpBtn').href = cfg.pay_link;
  $('#fundSub').textContent = a === 'no' || !pays ? "Help him buy something she'll love." : 'Pick a gift for the big day. Each one helps him buy something she\'ll love.';
  $('#upiHead').textContent = cfg.pay_link ? 'Or pay directly by UPI' : 'Pay any amount by UPI';
  $('#upiBox').hidden = !upis.length; $('#soon').hidden = pays; $('#paidBtn').hidden = $('#wallBox').hidden = !pays; $('#shelf').hidden = !pays || a === 'no'; $('#fundGrid').classList.toggle('one', !pays);
  if (upis.length) upiPick($('#upiTabs'), id => { const pay = payUri(id); $('#qr').innerHTML = qrSvg(pay); $('#upiId').textContent = id; $('#upiPay').href = pay; });
  renderShelf(); renderWall();
}
const payUri = (id, amt, note) => `upi://pay?pa=${encodeURIComponent(id).replace('%40', '@')}&pn=${encodeURIComponent(cfg.name)}${amt ? `&am=${amt}.00` : ''}&tn=${encodeURIComponent(note || 'Gift for the proposal')}&cu=INR`;
const qrSvg = text => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true, title: 'UPI QR code' }); };
function upiPick(tabs, use) { // one chip per UPI ID, the first is chosen
  const upis = [cfg.upi1, cfg.upi2].filter(Boolean), pick = id => { use(id); $$('.chip', tabs).forEach(c => c.classList.toggle('on', c.dataset.id === id)); press($$('.chip', tabs), c => c.dataset.id === id); };
  tabs.hidden = upis.length < 2; tabs.replaceChildren(...upis.map((id, i) => { const c = el('button', 'chip', `UPI ${i + 1} · @${id.split('@')[1]}`); c.type = 'button'; c.dataset.id = id; c.onclick = () => pick(id); return c; })); pick(upis[0]);
}

/* ---------- gift shelf, wall and goal ---------- */
function renderShelf() {
  const key = JSON.stringify([cfg.gifts, wall.by]); if (renderShelf.k === key) return; renderShelf.k = key;
  $('#shelf').replaceChildren(...cfg.gifts.map((g, i) => {
    const b = el('button', 'gcard'), im = el('img'), pic = el('span', 'gpic'), n = wall.by[i]; b.disabled = !!cfg?.paused; im.src = `/img/gift${i}.jpg`; im.alt = ''; im.loading = 'lazy'; im.width = im.height = 560;
    pic.append(im); b.style.setProperty('--i', i); b.append(pic, el('b', 'gname', g.n), el('span', 'gprice', 'Give ' + rupees(g.a))); if (n) b.append(el('span', 'given', `${fmt(n)} given`));
    b.onclick = () => openGift(i, b); return b;
  }));
}
function renderWall() {
  const none = !wall.list.length; $('#wallSub').textContent = none ? '' : 'Every one of these reached him. Thank you!';
  $('#wall').replaceChildren(...(none ? [el('li', 'empty')] : wall.list.map(g => {
    const li = el('li'), im = el(g.item == null ? 'span' : 'img', 'gthumb', g.item == null ? '🎁' : null), d = el('div'), giftName = g.item == null ? 'a gift' : (cfg.gifts?.[g.item]?.n || 'gift').toLowerCase(); if (g.item != null) { im.src = `/img/gift${g.item}.jpg`; im.alt = ''; }
    d.append(el('p', 'who', g.name), el('small', '', `gave ${giftName} · ${when(g.at).split(',')[0]}`)); if (g.msg) d.append(el('p', '', g.msg)); li.append(im, d); return li;
  })));
  if (none) $('#wall li').append(el('b', '', 'The first gift can be yours'), `Your name shows here once ${cfg.name} sees the payment.`);
}
function renderGoal(sum) {
  const g = cfg.gift_goal; $('#goal').hidden = !g || $('#shelf').hidden; if (!g) return;
  $('#goalNow').textContent = rupees(sum); $('#goalOf').textContent = `of ${rupees(g)} for ${cfg.gift_for}`; $('#goal').style.setProperty('--p', Math.min(100, sum / g * 100) + '%');
  $('#goalNote').textContent = sum >= g ? 'Goal reached. Thank you, everyone! 💖' : `${rupees(g - sum)} to go. Only payments ${cfg.name} has checked are counted.`;
}

const gift = (() => {
  const box = $('#gift'), steps = ['#gForm', '#gPay', '#gThanks'], step = n => { steps.forEach((s, k) => $(s).hidden = k !== n); $('#gArt').classList.toggle('low', n === 1); $('.g-box').scrollTop = 0; };
  let item = null, paid = false, from = null, uri = '';
  const label = () => { const v = +$('#gAmt').value.replace(/\D/g, ''); $('#gNext').textContent = paid ? `Send to ${cfg.name}` : v ? `Next: pay ${rupees(v)}` : 'Next'; return v; };
  const close = () => { box.classList.remove('in'); document.body.classList.remove('lock'); $('#page').inert = false; setTimeout(() => { box.hidden = true; $('#gArt').classList.remove('wrapped'); }, calm ? 0 : 300); from?.focus({ preventScroll: true }); };
  const data = () => ({ p_name: $('#gName').value.trim(), p_msg: $('#gMsg').value.trim(), p_voter: voter });
  async function send(err, btn) { // tell him the money is on its way
    if (btn.dataset.busy === '1') return;
    if (!canWrite()) { err.textContent = ERR.paused; return; }
    setBusy(btn, true); err.textContent = '';
    try {
      const v = label(), s = await rpc('add_gift', { p_item: item, p_amount: v, ...data() }); if (s.error) { err.textContent = s.error === 'bad' ? ERR.amount : errText(s.error); return; }
      store.set('name', $('#gName').value.trim()); $('#gMsg').value = ''; $('#gArt').classList.add('wrapped'); step(2); $('#gThanksHead').focus({ preventScroll: true });
      $('#gThanksText').textContent = `${cfg.name} will look for ${rupees(v)} in his UPI app. When it's there, your name goes on the gift wall.`; $('#gWa').href = 'https://wa.me/?text=' + encodeURIComponent(`Maine ${cfg.name} ke proposal ke liye gift bheja 🎁 Tum bhi vote karo aur tip bhejo: ${link}`);
      setTimeout(() => sky.from($('#gArt'), 26), calm ? 0 : 900);
    } catch { err.textContent = 'No connection. Try again.'; } finally { setBusy(btn, false); }
  }
  $('#gAmt').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); label(); };
  $('#gForm').onsubmit = async e => {
    e.preventDefault(); const err = $('#gErr'), v = label(), who = $('#gName').value.trim(), b = $('#gNext'); if (b.dataset.busy === '1') return; err.textContent = '';
    if (!canWrite()) { err.textContent = ERR.paused; return; }
    if (v < 1 || v > 200000) { err.textContent = ERR.amount; return $('#gAmt').focus(); } if (who.length < 2) { err.textContent = ERR.name; return $('#gName').focus(); }
    if (paid) return send(err, b); setBusy(b, true);
    try { // the text is checked before any money moves
      const s = await rpc('check_gift', data()); if (s.error) { err.textContent = errText(s.error); return; }
      const upis = [cfg.upi1, cfg.upi2].filter(Boolean), direct = upis.length > 0, note = `${cfg.gifts[item].n} from ${who}`.replace(/[^\p{L}\p{M}\p{N} ]/gu, '').slice(0, 50);
      $('#gPayHead').textContent = `Pay ${rupees(v)}`; $('#gPaySub').textContent = `It goes straight to ${cfg.name}. ${direct ? matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Scan this with any UPI app on your phone.' : 'Open your UPI app, or scan the code.' : 'It opens Razorpay in a new tab.'}`;
      $('#gQr').hidden = $('#gIdRow').hidden = $('#gTabs').hidden = !direct; const u = $('#gUpi'); u.textContent = direct ? 'Open my UPI app 📱' : 'Pay with Razorpay 💳'; u.classList.toggle('phone', direct); u.target = direct ? '' : '_blank'; if (!direct) u.href = cfg.pay_link;
      if (direct) upiPick($('#gTabs'), id => { uri = payUri(id, v, note); u.href = uri; $('#gQr').innerHTML = qrSvg(uri); $('#gId').textContent = id; });
      $('#gErr2').textContent = ''; step(1); $('#gPayHead').focus({ preventScroll: true });
    } catch { err.textContent = 'No connection. Try again.'; } finally { setBusy(b, false); }
  };
  $('#gDone').onclick = e => send($('#gErr2'), e.currentTarget); $('#gBack').onclick = () => step(0); $('#gCopy').onclick = () => copy($('#gId').textContent, 'UPI ID copied ✓');
  $('#gClose').onclick = $('#gBye').onclick = close; box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
  document.addEventListener('keydown', e => { // on the document: a button that gets switched off while sending drops the focus
    if (box.hidden) return; if (e.key === 'Escape') return close(); if (e.key !== 'Tab') return;
    const f = $$('button,a[href],input', box).filter(x => x.offsetParent && !x.disabled), a = document.activeElement; if (e.shiftKey && (a === f[0] || !f.includes(a))) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  });
  return (i, opener, already) => {
    if (!canWrite()) return toast(ERR.paused);
    item = i; paid = !!already; from = opener; const g = i == null ? null : cfg.gifts[i];
    $('#gArt').className = 'g-art' + (g ? '' : ' none'); if (g) $('#gImg').src = `/img/gift${i}.jpg`; $('#gTitle').textContent = g ? g.n : 'Add your name'; $('#gSub').textContent = g ? `From you, for ${cfg.name}'s big day.` : `Tell ${cfg.name} what you sent, so he can find it and thank you.`;
    $('#gAmt').value = g ? g.a : ''; $('#gName').value ||= store.get('name') || ''; $('#gErr').textContent = ''; label(); step(0); box.hidden = false; void box.offsetWidth; box.classList.add('in'); document.body.classList.add('lock'); $('#page').inert = true;
    $('#gClose').focus({ preventScroll: true });
  };
})();
const openGift = (i, b) => gift(i, b); $('#paidBtn').onclick = e => gift(null, e.currentTarget, true);

let shown = null;
function tick() {
  if (!cfg || !waiting()) return;
  const s = Math.floor((new Date(cfg.event_at) - (Date.now() + skew)) / 1000), over = s <= 0;
  $('#count').hidden = over; $('#nowLine').hidden = !over; $('#remind').hidden = over;
  const f = $('#final'); // the last ten seconds fill the screen
  if (s >= 0 && s <= 10 && !gated() && shown !== s) {
    shown = s; f.textContent = s || "It's time 💍"; f.className = 'show' + (s ? '' : ' end'); void f.offsetWidth; f.classList.add('beat');
    if (!s) { sky.party(); setTimeout(() => f.className = '', 3400); }
  }
  if (over) { $('#nowLine').textContent = `It's time. ${cfg.name} is asking her now... 🤞`; return; }
  $('#count').classList.toggle('soon', s < 3600);
  [['#cd', s / 86400 | 0], ['#ch', s / 3600 % 24 | 0], ['#cm', s / 60 % 60 | 0], ['#cs', s % 60]].forEach(([id, v]) => {
    const n = $(id), t = String(v).padStart(2, '0');
    if (n.textContent !== t) { n.textContent = t; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  });
}
setInterval(tick, 1000);

/* ---------- live cheers: yours fly up from the button, everyone else's from the corner ---------- */
const CHEER = [['👏', 'Clap'], ['🔥', 'Fire'], ['😍', 'Love it'], ['🌹', 'Rose'], ['🤞', 'Fingers crossed'], ['💪', 'Be strong']], cheerOut = CHEER.map(() => 0);
let cheerT = null, cheering = false, cheerFails = 0;
$('#cheers').append(...CHEER.map(([e, name], k) => {
  const b = el('button', 'cheer'); b.setAttribute('aria-label', name); b.append(el('span', '', e), el('small', '', '0'));
  b.onclick = () => {
    if (!canWrite()) return toast(ERR.paused); if (!cheers) return;
    cheerOut[k]++; const r = b.getBoundingClientRect(); sky.fly(e, r.x + r.width / 2, r.y + 8); navigator.vibrate?.(8);
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); renderCheers(); cheerT ||= setTimeout(flushCheers, 900);
  }; return b;
}));
const renderCheers = () => $$('#cheers small').forEach((n, k) => n.textContent = fmt((cheers?.[k] || 0) + cheerOut[k]));
async function flushCheers() {
  cheerT = null; if (cheering || !cheers) return;
  if (!canWrite()) return toast(ERR.paused);
  cheering = true; let retry = true;
  try {
    for (let k = 0; k < 6; k++) {
      const n = Math.min(cheerOut[k], 20); if (!n) continue;
      try {
        const s = await rpc('cheer', { p_k: k, p_n: n });
        if (s.error) {
          if (s.error === 'paused') { toast(ERR.paused); retry = false; break; }
          throw s;
        }
        cheerOut[k] -= n; cheers[k] = Number(s.n) || 0; cheerFails = 0;
      } catch (e) {
        cheerFails++; toast(errText(e.error, 'No connection. Your cheers will retry.'));
        cheerT = setTimeout(flushCheers, Math.min(30000, 1000 * 2 ** cheerFails)); break;
      }
    }
  } finally {
    cheering = false; renderCheers();
    if (retry && !cheerT && cheerOut.some(Boolean) && canWrite()) cheerT = setTimeout(flushCheers, 900);
  }
}
function takeCheers(now) {
  const next = CHEER.map((_, k) => Number(now?.[k]) || 0), prev = cheers || next;
  if (!cheering && !cheerOut.some(Boolean) && !gated()) next.forEach((n, k) => {
    for (let i = Math.min(Math.max(n - (prev[k] || 0), 0), 6); i > 0; i--) setTimeout(() => sky.fly(CHEER[k][0], innerWidth - 45 - Math.random() * 40, innerHeight - 90), Math.random() * 9000);
  });
  cheers = next; renderCheers();
}

/* ---------- the crowd: one dot per vote, together they make a heart ---------- */
const crowd = (() => {
  const cv = $('#crowd'), x = cv.getContext('2d'), pts = [], COL = ['#ff136c', '#ff4588', '#7d5268'];
  let n = 0, noAt = 0, S = 0, D = 1, me, sig = '', t0 = 0, seen = false, raf = 0, finger = null, push = 0;
  // evenly spread points (R2 sequence) kept only when they fall inside a heart curve
  const more = want => { for (let i = more.i || 1; pts.length < want; more.i = ++i) { const a = (i * .7548776662) % 1 * 2.4 - 1.2, b = (i * .5698402910) % 1 * 2.4 - 1.1, q = a * a + b * b - 1; if (q * q * q - a * a * b * b * b <= 0) pts.push([a, b, Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1]); } };
  const size = () => { D = Math.min(devicePixelRatio || 1, 2); S = cv.clientWidth; cv.width = cv.height = S * D; };
  const draw = t => {
    raf = 0; if (!S) return; const T = calm ? 9 : (t - t0) / 1000, k = S / 2.55, m = Math.min(n, 10400), r = Math.max(.8, Math.min(5, S * .30 / Math.sqrt(m || 1)));
    push += ((finger ? 1 : 0) - push) * .16; if (finger) draw.at = finger; const f = draw.at;
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, S, S);
    const ghost = m < 260; if (ghost) { more(260); x.fillStyle = '#5b1a3b'; for (let i = m; i < 260; i++) { const p = pts[i]; x.beginPath(); x.arc(S / 2 + p[0] * k, S * .53 - p[1] * k, 2, 0, 7); x.fill(); } }
    for (let c = 0; c < 3; c++) {
      x.fillStyle = COL[c]; x.beginPath();
      for (let i = 0; i < m; i++) {
        const p = pts[i], no = p[2] < noAt; if ((no ? 2 : i & 1) !== c) continue;
        let u = Math.min(1, Math.max(0, (T - p[2] * .9) / 1.3)); u = 1 - (1 - u) ** 3;
        const a = (1 - u) * 3.4, g = u + (1 - u) * 2.1, ca = Math.cos(a) * g, sa = Math.sin(a) * g;
        let px = S / 2 + (p[0] * ca - p[1] * sa) * k, py = S * .53 - (p[0] * sa + p[1] * ca) * k;
        if (push > .01 && f) { const dx = px - f[0], dy = py - f[1], d2 = dx * dx + dy * dy; if (d2 < 4900) { const d = Math.sqrt(d2) || 1, w = (70 - d) * .55 * push; px += dx / d * w; py += dy / d * w; } }
        if (r < 1.6) x.rect(px - r, py - r, r * 2, r * 2); else { x.moveTo(px + r, py); x.arc(px, py, r, 0, 7); }
      }
      x.fill();
    }
    if (me != null && T > 1.6) { const g = Math.min(1, (T - 1.6) * 2.5); x.shadowColor = x.fillStyle = '#ffc622'; x.shadowBlur = 16; x.beginPath(); x.arc(S / 2, S * .5, 7 * g, 0, 7); x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff2f5'; x.stroke(); x.shadowBlur = 0; }
    if (!calm && (T < 2.6 || finger || push > .01)) go();
  };
  const go = () => { if (!raf && seen) raf = requestAnimationFrame(draw); };
  const move = e => { const b = cv.getBoundingClientRect(); finger = [e.clientX - b.x, e.clientY - b.y]; go(); }, off = () => { finger = null; go(); };
  cv.addEventListener('pointerdown', move); cv.addEventListener('pointermove', move); ['pointerleave', 'pointerup', 'pointercancel'].forEach(e => cv.addEventListener(e, off));
  addEventListener('resize', () => { if (seen) { size(); go(); } });
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting && !gated()) { seen = true; size(); t0 = performance.now(); go(); io.disconnect(); } }, { threshold: .35 }).observe(cv);
  return { set(y, no, mineIs) {
    const key = [y, no, mineIs, cfg.demo].join(); if (key === sig) return; const jump = Math.abs(y + no - n) > 500; sig = key;
    n = y + no; noAt = n ? no / n : 0; me = mineIs; more(Math.min(n, 10400));
    $('#crowdSub').textContent = cfg.demo ? `${fmt(n)} votes, ${fmt(cfg.demo)} of them samples. Touch the heart and it moves.` : n ? `${fmt(n)} ${n === 1 ? 'person has' : 'people have'} voted on her answer. Touch the heart and it moves.` : 'The heart is empty. The first dot can be yours.';
    $('#kMe').hidden = $('#crowdBtn').hidden = me != null; $('#kMe').hidden = me == null; if (jump) t0 = performance.now(); go();
  } };
})();

/* ---------- ring box: opens once you have voted ---------- */
const VERSES = ['Jo dil mein hai, woh keh do. Khamoshi kabhi ring nahi pehnati.', 'Thodi si himmat, ek chhota sawaal, aur poori zindagi ki kahaani.', 'Haan ho ya naa, sach bolne wala kabhi haarta nahi.',
  'Chai thandi ho jaaye toh phir garam ho jaati hai. Mauka nahi.', 'Ring chhoti si hoti hai, par usse pakadne wale haath bahut kaanpte hain.', 'Jiske saath chup rehna bhi achha lage, wahi ghar hai.',
  'Sabse achhi baat woh hai jo rat ke nahi, dil se boli jaaye.', 'Kal ka intezaar mat karo. Kal bhi aaj ka hi intezaar kar raha hai.', 'Uski ek muskaan, aur saari script bhool gaye. Yahi toh pyaar hai.', 'Pyaar poochhne se kam nahi hota. Na poochhne se reh jaata hai.'];
let verseAt = Math.random() * VERSES.length | 0;
const verse = () => {
  const t = VERSES[verseAt = (verseAt + 1) % VERSES.length], p = $('#verseText'); $('#verseWa').href = 'https://wa.me/?text=' + encodeURIComponent(`"${t}" 💍 ${link}`);
  p.replaceChildren(...t.split(' ').map((w, i) => { const s = el('span', '', w + ' '); s.style.animationDelay = i * 70 + 'ms'; return s; }));
};
$('#rbox').onclick = async e => {
  const b = e.currentTarget; if (!polls || b.classList.contains('open')) return;
  if (waiting() && !('accept' in mine)) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return toast('Vote first, then the box opens 💍'); }
  b.classList.add('open'); await wait(700); sky.from(b, 18); verse(); $('#verse').hidden = false; $('#boxSub').textContent = 'This one is for you.';
};
$('#verseNext').onclick = verse;

/* ---------- wish lanterns ---------- */
let wishAt = 0;
const readWish = t => {
  const w = $('#wish'); if (!t) return w.replaceChildren(el('p', '', tips.length ? 'Tap a lantern.' : 'No lanterns yet. Send a tip and light the first one.'));
  const d = el('div'), h = el('p', 'who', t.name); d.append(h, el('p', '', t.body)); w.replaceChildren(face(t), d); w.classList.remove('in'); void w.offsetWidth; w.classList.add('in');
};
function renderSky() {
  const list = tips, key = list.slice(0, 12).map(t => t.id).join(); if (renderSky.k === key) return; renderSky.k = key;
  const n = Math.min(list.length, innerWidth < 760 ? 7 : 12); wishAt = n; $('#lans').classList.toggle('few', n < 6); // a small number stays in view instead of flying off
  $('#lans').replaceChildren(...list.slice(0, n).map((t, i) => {
    const b = el('button', 'lan'), name = el('small'), dur = 24 + (i * 5.3) % 9, put = v => { b.wish = v; name.textContent = v.name; b.setAttribute('aria-label', 'Read the wish from ' + v.name); b.classList.toggle('gift', v.kind === 'gift'); };
    b.append(el('i'), name); put(t); b.style.cssText = `--x:${4 + ((i * .7549 + .1) % 1) * 76}%;--t:${dur}s;--d:${-dur * ((i * .5698 + .3) % 1)}s;--z:${.72 + (i * .37 % 1) * .5};--y:${12 + (i * .43 % 1) * 56}%`;
    b.onclick = () => { $$('.lan').forEach(l => l.classList.toggle('lit', l === b)); readWish(b.wish); const r = b.getBoundingClientRect(); sky.pop(r.x + r.width / 2, r.y + 20, 5, .5); };
    b.addEventListener('animationiteration', e => { if (e.target === b && list.length > n) { b.classList.remove('lit'); put(list[wishAt++ % list.length]); } });
    return b;
  })); readWish(null);
}
if ('IntersectionObserver' in window) new IntersectionObserver(es => $('#night').classList.toggle('run', es[0].isIntersecting)).observe($('#night'));

/* ---------- their story: the thread fills as you scroll ---------- */
function renderStory(list) {
  story = list; $('#story').hidden = !list.length;
  $('#storyList').replaceChildren(...list.map(c => {
    const li = el('li'), box = el('div', 'card'); if (c.p) { const i = el('img'); i.src = c.p; i.alt = ''; i.loading = 'lazy'; box.append(i); }
    if (c.d) box.append(el('small', '', c.d)); box.append(el('h3', '', c.t)); if (c.x) box.append(el('p', 'sub', c.x)); li.append(box); return li;
  })); thread();
}
function thread() {
  thread.on = false; if (!story.length) return; const box = $('.story'), r = box.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return;
  const k = Math.min(1, Math.max(0, (innerHeight * .62 - r.top) / r.height)); box.style.setProperty('--k', k); box.style.setProperty('--ky', k * r.height + 'px');
  $$('li', box).forEach(li => li.classList.toggle('in', li.getBoundingClientRect().top < innerHeight * .74));
}
addEventListener('scroll', () => { if (!thread.on) { thread.on = true; requestAnimationFrame(thread); } }, { passive: true });

/* ---------- photos ---------- */
let slideT;
function slides(srcs) {
  const box = $('#boy .slides'); clearInterval(slideT);
  box.replaceChildren(...srcs.map((s, i) => { const im = el('img', i ? '' : 'on'); im.src = s; im.alt = i ? '' : 'Photo of the boy'; return im; }));
  let i = 0; if (srcs.length > 1) slideT = setInterval(() => { const im = $$('img', box); im[i].classList.remove('on'); i = (i + 1) % im.length; im[i].classList.add('on'); }, 3800);
}
const stock = ['/img/boy1.jpg', '/img/boy2.jpg', '/img/boy3.jpg'];
async function loadPhotos() {
  try {
    const p = await rpc('get_photos'); slides(p.photos.length ? p.photos : stock); renderStory(p.story || []);
    const h = $('#herPhoto'); h.hidden = !p.her_photo; if (p.her_photo) { h.src = p.her_photo; h.alt = cfg.her_name || 'Her photo'; }
  } catch { slides(stock); }
}

/* ---------- sync ---------- */
const link = location.origin + '/';
let sig = '', busy = false, syncAgain = false;
async function sync() {
  // Coalesce refreshes instead of letting an older response overwrite a newer one.
  if (busy) { syncAgain = true; return; }
  busy = true;
  try {
    const songReqPromise = rpc('song_request_list', { p_voter: voter }).catch(() => null);
    const s = await rpc('get_state', { p_after: tips[0]?.id || 0, p_voter: voter });
    if (!s?.cfg || !s.polls || !Array.isArray(s.tips) || !Array.isArray(s.rv) || !Array.isArray(s.gv)) throw new Error('bad state');
    skew = new Date(s.now) - Date.now(); polls = s.polls; mine = s.mine || {}; ways = s.ways || []; way = s.way; likes = s.likes || {}; liked = new Set(s.liked || []);
    const first = !cfg, changed = JSON.stringify(s.cfg) !== sig, flip = first || (cfg?.demo || 0) !== (s.cfg.demo || 0); cfg = s.cfg;
    if (changed) { sig = JSON.stringify(cfg); renderCfg(); }
    if (cfg.photos_v !== photosV) { photosV = cfg.photos_v; if (photosV) loadPhotos(); else slides(stock); }
    const ids = new Set(s.ids || []), before = tips.length, next = [...s.tips, ...tips].filter(t => ids.has(t.id));
    // Proposal tips and gift ideas update the list without a notification popup.
    if (first) newest = next[0]?.id || 0;
    if (first || changed || s.tips.length || next.length !== before) { tips = next; renderTicker(); renderList(); renderSky(); } else renderLikes();
    const nextHearts = Number(s.hearts) || 0;
    if (hearts !== nextHearts || first || flip) { hearts = unsent && !flip ? Math.max(nextHearts, hearts) : nextHearts; renderHearts(); }
    if (repSig !== s.rv.join()) { repSig = s.rv.join(); await loadReplies().catch(() => { repSig = ''; }); }
    if (giftSig !== s.gv.join()) { const was = giftSig; giftSig = s.gv.join(); try { wall = await rpc('get_gifts'); renderShelf(); renderWall(); if (was && !gated() && wall.list[0]) popTip({ name: wall.list[0].name, body: 'just gave a gift 🎁' }); } catch { giftSig = ''; } }
    const sr = await songReqPromise;
    if (sr && Array.isArray(sr.requests)) { songReq = sr.requests; songReqVotes = new Set(Array.isArray(sr.mine) ? sr.mine.map(Number) : []); }
    renderGoal(s.gv[2] || 0); takeCheers(s.cheers);
    $('#watch').hidden = s.watching < 2; $('#watch span').textContent = `${fmt(s.watching)} people here right now`;
    renderNews(s.updates || []); renderPolls(); renderWays(); renderInteraction(); renderSongRequests();
    if (unsent && canWrite() && !sendT && !heartBusy) sendT = setTimeout(flushHearts, 300);
    if (cheerOut.some(Boolean) && canWrite() && !cheerT && !cheering) cheerT = setTimeout(flushCheers, 300);
  } catch (e) { console.warn('sync', e); if (!cfg) $('#list').replaceChildren(el('div', 'empty', 'Could not connect. Trying again...')); }
  finally {
    busy = false;
    if (syncAgain) { syncAgain = false; setTimeout(sync, 0); }
  }
}
slides(stock.slice(0, 1)); sync();
setInterval(() => { if (!document.hidden) sync(); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

/* ---------- entrance and scroll ---------- */
$('#page').inert = true;
const enterButton = $('#enter'), enterLabel = $('.enter-label', enterButton);
enterButton.onclick = async e => {
  const b = e.currentTarget; if (b.disabled) return;
  b.disabled = true; b.setAttribute('aria-busy', 'true');
  if (enterLabel) enterLabel.textContent = 'Opening your invitation…';
  try { player.play(); await openEnvelope(); }
  catch { /* audio or animation failure must never lock the visitor outside */ }
  finally {
    $('#gate').classList.add('open'); $('#page').inert = false; document.body.classList.remove('gated'); b.disabled = false; b.removeAttribute('aria-busy');
    if (enterLabel) enterLabel.textContent = 'Open the invitation';
    toast(cfg?.name ? `Welcome to ${cfg.name}'s big day! 💍` : 'Welcome to the big day! 💍');
    if (cfg?.answer === 'yes' && !celebrated) { celebrated = true; sky.party(); }
    setTimeout(sync, 2500); // replies that came while they were away
  }
};
if (!calm && typeof matchMedia === 'function' && matchMedia('(hover:hover)').matches) {
  const welcomeGate = $('#gate');
  welcomeGate.addEventListener('pointermove', e => {
    const r = welcomeGate.getBoundingClientRect(); if (!r.width || !r.height) return;
    welcomeGate.style.setProperty('--gate-x', `${(e.clientX - r.left) / r.width * 100}%`);
    welcomeGate.style.setProperty('--gate-y', `${(e.clientY - r.top) / r.height * 100}%`);
  }, { passive: true });
  welcomeGate.addEventListener('pointerleave', () => {
    welcomeGate.style.setProperty('--gate-x', '50%'); welcomeGate.style.setProperty('--gate-y', '35%');
  });
}
if (!calm && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -7% 0px' });
  $$('main > section:not(.hero) > h2, main > section:not(.hero) > .sub, main .grid > *, .courage, .goal').forEach(e => { e.classList.add('rv'); io.observe(e); });
}
if (!calm) { // photo cards lean with the phone or the mouse
  const pair = $('#pair'), lean = (x, y) => { pair.style.setProperty('--ry', Math.max(-1, Math.min(1, x)) * 11 + 'deg'); pair.style.setProperty('--rx', Math.max(-1, Math.min(1, y)) * -8 + 'deg'); };
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => lean(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true });
  else addEventListener('deviceorientation', e => { if (e.gamma != null) lean(e.gamma / 28, (e.beta - 45) / 34); }, { passive: true });
  addEventListener('click', e => { if (e.clientX && !e.target.closest('input,textarea,label,#heartBtn,#cheers,#crowd,#gate')) sky.pop(e.clientX, e.clientY, 4, .45); });
}

/* ---------- actions ---------- */
const ERR = {
  closed: 'Voting is closed. She has answered.', paused: 'This is paused for a while. Come back soon.', slow: 'Thoda ruk ke try karo, too many from this network.', bad: 'Please add your name and a tip (2 to 280 letters).',
  link: "Links, phone numbers and UPI IDs aren't allowed here.", rude: 'No gaali here, in any language. Please say it nicely.', muted: "You used bad words 3 times, so you can't write here for 24 hours.", name: 'Please write your real name, at least 2 letters.', amount: 'Enter an amount from ₹1 to ₹2,00,000.', photo: "That photo didn't work. Try another one.",
};
function errText(code, fallback = 'Something went wrong. Try again.') { return ERR[code] || fallback; }
$$('[data-poll]').forEach(p => p.addEventListener('click', async e => {
  const b = e.target.closest('[data-choice]'); if (!b || !polls || !cfg) return;
  if (!open()) return toast(cfg.paused ? ERR.paused : ERR.closed);
  const poll = p.dataset.poll, choice = b.dataset.choice === '1'; if (mine[poll] === choice) return toast('Your vote is already in ✓');
  const moved = poll in mine;
  $$('[data-choice]', p).forEach(x => x.disabled = true);
  try {
    const s = await rpc('cast_vote', { p_poll: poll, p_choice: choice, p_voter: voter });
    if (s.error) toast(errText(s.error)); else { polls = s.polls; mine[poll] = choice; if (choice) sky.from(b); toast(moved ? 'Vote changed ✓' : 'Vote counted ✓'); }
  } catch { toast('No connection. Try again.'); }
  renderPolls();
}));
async function pickWay(i, b) {
  if (!cfg) return; if (!open()) return toast(cfg.paused ? ERR.paused : ERR.closed);
  if (way === i) return toast('Your pick is already in ✓');
  try { const s = await rpc('pick_way', { p_opt: i, p_voter: voter }); if (s.error) toast(s.error === 'bad' ? 'That option just changed. Try again.' : errText(s.error)); else { ways = s.ways; way = i; sky.from(b, 12); toast(`${cfg.name} will see this ✓`); } }
  catch { toast('No connection. Try again.'); }
  renderWays();
}

async function flushHearts() {
  sendT = null; if (heartBusy) return;
  const n = Math.min(unsent, 40); if (!n || !cfg) return;
  if (!canWrite()) return toast(ERR.paused);
  heartBusy = true;
  try {
    const s = await rpc('send_hearts', { p_n: n });
    if (s.error) {
      if (s.error === 'paused') { toast(ERR.paused); return; }
      heartFails++; toast(errText(s.error, 'Wow, slow down! Your heart needs rest too 😅'));
      sendT = setTimeout(flushHearts, Math.min(30000, 1000 * 2 ** Math.min(heartFails, 5)));
    } else {
      unsent = Math.max(0, unsent - n); hearts = Number(s.hearts) || 0; heartFails = 0;
      if (unsent) sendT = setTimeout(flushHearts, 900);
    }
  } catch {
    heartFails++; toast('No connection. Your hearts will retry while this page is open.');
    sendT = setTimeout(flushHearts, Math.min(30000, 1000 * 2 ** Math.min(heartFails, 5)));
  } finally { heartBusy = false; renderHearts(); }
}
$('#heartBtn').onclick = e => {
  if (!cfg) return; if (!canWrite()) return toast(ERR.paused);
  const b = e.currentTarget; unsent++; renderHearts(true); sky.from(b, 7, .8); navigator.vibrate?.(12);
  b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
  if (!sendT && !heartBusy) sendT = setTimeout(flushHearts, 900);
};

$('#list').addEventListener('click', async e => {
  const rp = e.target.closest('[data-reply]'); if (rp) return openReply(+rp.dataset.reply, rp.dataset.to);
  const fl = e.target.closest('[data-report]'); if (fl) {
    if (!confirm('Report this as rude or fake? Three reports hide it until it is checked.')) return;
    try { const s = await rpc('report', { p_kind: fl.dataset.report, p_id: +fl.dataset.id, p_voter: voter }); if (s.error) toast(errText(s.error)); else { fl.disabled = true; toast('Reported. Thank you.'); } } catch { toast('No connection. Try again.'); } return;
  }
  const b = e.target.closest('[data-like]'); if (!b) return; const id = +b.dataset.like; b.disabled = true;
  try { const s = await rpc('like_tip', { p_tip: id, p_voter: voter }); if (s.error) toast(errText(s.error)); else { likes[id] = s.likes; s.on ? liked.add(id) : liked.delete(id); renderLikes(); if (s.on) b.classList.add('hit'); } }
  catch { toast('No connection. Try again.'); }
  finally { b.disabled = false; }
});

$$('[data-kind]').forEach(b => b.onclick = () => { kind = b.dataset.kind; $$('[data-kind]').forEach(x => x.classList.toggle('hot', x === b)); press($$('[data-kind]'), x => x === b); if (!$('#ideas').hidden) showIdeas(); });
$$('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('[data-f]').forEach(x => x.classList.toggle('on', x === b)); press($$('[data-f]'), x => x === b); renderList(); $('#list').scrollTop = 0; });
/* ideas to borrow: tap one, change it, send it with your own name */
let ideaAt = 0, lastIdea = '';
async function showIdeas() {
  if (!canWrite()) return toast(ERR.paused);
  try {
    if (!ideas.length) { const r = await rpc('get_demo'); ideas = Array.isArray(r) ? r : []; }
    if (!canWrite()) return;
    const l = ideas.filter(t => t && t.k === kind && typeof t.b === 'string'); if (!l.length) return toast('No ideas right now. Write your own 💖');
    const box = $('#ideas'), three = [0, 1, 2].slice(0, l.length).map(i => l[(ideaAt + i) % l.length]); ideaAt += 3; box.hidden = false; $('#ideaBtn').textContent = '💡 More ideas'; $('#ideaBtn').setAttribute('aria-expanded', true);
    box.replaceChildren(...three.map(t => { const b = el('button', '', t.b); b.type = 'button'; b.onclick = () => { const x = $('#tBody'), own = x.value.trim(); x.value = !own || own === lastIdea ? t.b : (own + ' ' + t.b).slice(0, 280); lastIdea = t.b; box.hidden = true; $('#ideaBtn').textContent = '💡 Give me another idea'; $('#ideaBtn').setAttribute('aria-expanded', false); x.focus(); }; return b; }));
  } catch { toast('No connection. Try again for ideas.'); }
}
$('#ideaBtn').onclick = () => { if (!canWrite()) return toast(ERR.paused); if (!ideaAt) ideaAt = Math.random() * 40 | 0; showIdeas(); };
const setAva = d => { avatar = d; const p = $('#avaPrev'); p.replaceChildren(); if (d) { const i = el('img'); i.src = d; i.alt = 'Your photo'; p.append(i); } else p.textContent = '🙂'; $('#addPic').textContent = d ? 'Remove photo' : 'Add your photo'; };
$('#addPic').onclick = () => avatar ? setAva(null) : $('#tPic').click();
$('#tPic').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { setAva(await shrink(f, 96, 96, .72)); } catch { toast(ERR.photo); } };
$('#tName').value = store.get('name') || '';
$('#tipForm').onsubmit = async e => {
  e.preventDefault(); const err = $('#tErr'), btn = $('#tSend'), name = $('#tName').value.trim(), body = $('#tBody').value.trim();
  if (btn.dataset.busy === '1') return;
  err.textContent = '';
  if (!canWrite()) { err.textContent = ERR.paused; return; }
  if (name.length < 2 || body.length < 2) { err.textContent = ERR.bad; (name.length < 2 ? $('#tName') : $('#tBody')).focus(); return; }
  setBusy(btn, true); btn.textContent = 'Sending...';
  try {
    const s = await rpc('add_tip', { p_kind: kind, p_name: name, p_body: body, p_avatar: avatar, p_voter: voter });
    if (s.error) err.textContent = errText(s.error);
    else {
      if (s.tid) store.set('mytips', JSON.stringify([...myTips(), s.tid].slice(-50))); sky.from(btn); $('#tBody').value = ''; store.set('name', name);
      if (filter && filter !== kind) $('[data-f=""]').click();
      await sync(); $('#list').scrollTop = 0;
    }
  } catch { err.textContent = 'No connection. Your text is still here, try again.'; }
  finally { setBusy(btn, false); btn.textContent = 'Send it 💖'; }
};
$('#copyLink').onclick = () => copy(link, 'Link copied ✓');
$('#copyUpi').onclick = () => copy($('#upiId').textContent, 'UPI ID copied ✓');

/* ---------- vote card: a story-size picture to share ---------- */
$('#voteCard').onclick = async e => {
  if (!cfg) return; if (!('accept' in mine)) { toast('Vote first, then make your card'); $('.poll').scrollIntoView({ block: 'start' }); return; }
  const btn = e.currentTarget; btn.disabled = true;
  try {
    await Promise.all(['150px Rozha', '60px Kalam', '600 40px Poppins'].map(f => document.fonts.load(f)));
    const c = el('canvas'), x = c.getContext('2d'), yes = mine.accept, W = c.width = 1080, H = c.height = 1920; x.textAlign = 'center';
    const g = x.createRadialGradient(540, 620, 60, 540, 760, 1250); g.addColorStop(0, '#7d0b48'); g.addColorStop(.5, '#3d0522'); g.addColorStop(1, '#18030c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.font = '90px serif'; [[130, 260, '💕', .5], [930, 215, '💖', .7], [120, 1130, '🌹', .7], [960, 1010, '💞', .5], [180, 1640, '💗', .5], [900, 1610, '💍', .7]].forEach(([a, b, t, o]) => { x.globalAlpha = o; x.fillText(t, a, b); }); x.globalAlpha = 1;
    const line = (t, y, font, color, max = 920) => { let k = +font.match(/(\d+)px/)[1]; do { x.font = font.replace(/\d+px/, k + 'px'); k -= 4; } while (x.measureText(t).width > max && k > 24); x.fillStyle = color; x.fillText(t, 540, y); };
    line(`Will ${cfg.name}'s crush say yes?`, 330, '64px Kalam', '#ff6c9d'); line('My vote', 520, '600 48px Poppins', '#f3b4c9');
    line(yes ? 'HAAN' : 'NAA', 800, '300px Rozha', '#fff2f5'); x.font = '170px serif'; x.fillText(yes ? '💖' : '💔', 540, 1040);
    const all = polls.accept[0] + polls.accept[1], p = Math.round(polls.accept[0] / all * 100);
    x.fillStyle = '#5f4251'; x.beginPath(); x.roundRect(140, 1160, 800, 44, 22); x.fill(); x.save(); x.clip(); x.fillStyle = '#ff136c'; x.fillRect(140, 1160, 8 * p, 44); x.restore();
    line(`${p}% of ${fmt(all)} ${all === 1 ? 'vote' : 'votes'} say she'll accept${cfg.demo ? ' (with samples)' : ''}`, 1290, '40px Poppins', '#f3b4c9');
    x.fillStyle = '#ffc622'; x.beginPath(); x.roundRect(200, 1420, 680, 130, 65); x.fill(); line('Your turn. Vote now', 1503, '600 48px Poppins', '#3b0418'); line(location.host, 1640, '600 40px Poppins', '#fff2f5');
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)), file = new File([blob], 'my-vote.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: link }); } catch (er) { if (er.name !== 'AbortError') throw er; } }
    else { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'my-vote.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Saved. Put it on your status 📸'); }
  } catch { toast('Could not make the card. Try again.'); }
  btn.disabled = false;
};
