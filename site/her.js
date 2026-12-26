// Her private page. The key sits after # in the link, so it is never sent in page requests or logs.
const key = location.hash.slice(1); let h = null;
const show = n => { $$('.step').forEach((s, i) => s.hidden = i !== n); scrollTo(0, 0); };
const reply = async (answer, pub, photo) => {
  try { const r = await rpc('her_reply', { p_key: key, p_answer: answer, p_public: pub, p_photo: photo }); if (r.error) throw 0; Object.assign(h, { answer, public: pub, photo_ok: photo }); return true; }
  catch { toast('That did not go through. Please tap again.'); return false; }
};
function yes() {
  $('#photoBox').hidden = !h.her_photo; if (h.her_photo) $('#myPhoto').src = h.her_photo; $('#photoOk').checked = !!h.public && h.photo_ok;
  $('#tell').textContent = h.public ? 'Update what is shown' : 'Tell everyone 🎉'; $('#quiet').textContent = h.public ? 'Take it off the site' : 'Keep it between us';
  $('#shareBox h3').textContent = h.public ? 'Everyone can see your yes 🎉' : 'Tell everyone on the site?'; show(4);
}
(async () => {
  try { h = await rpc('her_open', { p_key: key }); } catch { $('#load').textContent = 'No connection. Please open the link again.'; return; }
  if (h.error) { $('#load').textContent = 'This link is not active any more.'; return; }
  $$('[data-name]').forEach(e => e.textContent = h.name);
  $('#hello').textContent = h.her_name ? `${h.her_name}, this is for you` : 'This one is only for you'; $('#question').textContent = h.question;
  rpc('get_state').then(s => player.set(s.cfg.songs || [], new Date(s.now) - Date.now())).catch(() => {});
  if (h.answer === 'yes') yes(); else if (h.answer === 'no') show(5); else show(1);
})();
$('#openIt').onclick = async e => {
  if (!h) return; const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
  try { player.play(); await openEnvelope(); } catch { /* reading must still work without audio/animation */ }
  b.disabled = false;
  if (!h.letter) return show(3);
  show(2); const box = $('#letter'), words = (h.letter + `\n\n${h.name}`).split(/(\s+)/);
  box.replaceChildren(...words.map(w => el('span', calm ? 'on' : '', w)));
  for (const s of calm ? [] : $$('span', box)) { if (box.hidden || $('#s2').hidden) break; s.classList.add('on'); if (s.textContent.trim()) await wait(90); }
};
$('#letter').onclick = () => $$('#letter span').forEach(s => s.classList.add('on'));
$('#next1').onclick = () => show(3);
$$('[data-a]').forEach(b => b.onclick = async () => {
  if (b.disabled) return;
  const a = b.dataset.a; $$('[data-a]').forEach(x => x.disabled = true);
  if (await reply(a, false, false)) { if (a === 'yes') { yes(); sky.party(); } else show(5); }
  $$('[data-a]').forEach(x => x.disabled = false);
});
$('#tell').onclick = async e => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; try { if (await reply('yes', true, $('#photoOk').checked)) { yes(); sky.party(); toast('It is live on the site 🎉'); } } finally { b.disabled = false; } };
$('#quiet').onclick = async e => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; const was = h.public; try { if (await reply('yes', false, false)) { yes(); toast(was ? 'Taken off the site ✓' : `Just between you and ${h.name} ✓`); } } finally { b.disabled = false; } };
$$('[data-change]').forEach(b => b.onclick = () => show(3));
