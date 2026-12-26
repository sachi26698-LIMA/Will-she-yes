// Public connection details. The key is a publishable key and is safe in the browser.
// Name, date, photos, UPI and the answer are changed from /admin, not here.
window.SB = {
  url: 'https://jyadicppfrxmilozpsoo.supabase.co',
  key: 'sb_publishable_RUH0YKg5bmr8ETlMrrAoyA_wpDj7lBP',
};

// Older browsers and non-secure previews may not have randomUUID(). Keep the
// voter/storage IDs valid UUIDs everywhere instead of letting the whole page fail.
window.uid = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(b);
  else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

window.rpc = async (fn, args = {}, token) => {
  // A dead network request should not leave a form permanently disabled.
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
  try {
    const r = await fetch(SB.url + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: SB.key, 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      body: JSON.stringify(args), ...(controller && { signal: controller.signal }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(fn + ' ' + r.status), { status: r.status });
    return d;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(fn + ' timeout');
    throw e;
  } finally { if (timer) clearTimeout(timer); }
};
window.songUrl = path => SB.url + '/storage/v1/object/public/songs/' + String(path).split('/').map(encodeURIComponent).join('/');
// Crop to the target ratio, resize and return a JPEG data URL.
window.shrink = async (file, w, h, q = 0.82) => {
  if (!file || file.size > 20e6) throw new Error('photo too large');
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), c = document.createElement('canvas');
    c.width = w; c.height = h;
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s, x = c.getContext('2d');
    x.fillStyle = '#310920'; x.fillRect(0, 0, w, h);
    x.drawImage(img, (w - dw) / 2, (h - dh) * 0.35, dw, dh);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
};
