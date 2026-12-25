// Supabase Auth over plain fetch. The access token lives in memory; the refresh token in this tab only.
window.auth = (() => {
  let s = null, going = null; const K = 'sb-r', now = () => Date.now() / 1000;
  const api = async (path, { method = 'POST', body, token } = {}) => {
    const r = await fetch(SB.url + '/auth/v1/' + path, { method, headers: { apikey: SB.key, ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error('auth'), { code: r.status === 429 ? 'rate' : d.error_code || d.code || r.status }); return d;
  };
  const keep = d => { s = { a: d.access_token, r: d.refresh_token, exp: now() + (+d.expires_in || 3600) }; sessionStorage.setItem(K, s.r); return s; };
  const drop = () => { s = null; sessionStorage.removeItem(K); };
  const token = async () => {
    if (s && s.exp - now() > 60) return s.a;
    const r = s?.r || sessionStorage.getItem(K); if (!r) return null;
    going ||= api('token?grant_type=refresh_token', { body: { refresh_token: r } }).then(keep).catch(e => { if (e.code) drop(); throw e; }).finally(() => going = null);
    try { return (await going).a; } catch (e) { if (e.code) return null; throw e; }
  };
  const level = () => { try { return JSON.parse(atob(s.a.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal; } catch { return s?.aal; } };
  const me = async () => api('user', { method: 'GET', token: await token() });
  return {
    token, me, drop, level,
    login: async (email, password) => keep(await api('token?grant_type=password', { body: { email, password } })),
    fromLink: h => keep(h),
    sendLink: email => api('recover?redirect_to=' + encodeURIComponent(location.origin + '/admin'), { body: { email } }),
    setPassword: async password => api('user', { method: 'PUT', body: { password }, token: await token() }),
    logout: async scope => { const t = await token().catch(() => null); if (t) await api('logout?scope=' + scope, { token: t }).catch(e => { if (scope === 'others') throw e; }); if (scope !== 'others') drop(); },
    addFactor: async () => api('factors', { body: { factor_type: 'totp', friendly_name: 'Phone ' + Date.now().toString(36) }, token: await token() }),
    checkCode: async (id, code) => { const t = await token(), c = await api(`factors/${id}/challenge`, { body: {}, token: t }); const d = await api(`factors/${id}/verify`, { body: { challenge_id: c.id, code }, token: t }); keep(d); s.aal = 'aal2'; },
    dropFactor: async id => api('factors/' + id, { method: 'DELETE', token: await token() }),
  };
})();
