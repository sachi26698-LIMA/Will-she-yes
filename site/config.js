// Public connection details. The key is a publishable key and is safe in the browser.
// Name, date, photos, UPI and the answer are changed from /admin, not here.
window.SB = {
  url: 'https://jyadicppfrxmilozpsoo.supabase.co',
  key: 'sb_publishable_RUH0YKg5bmr8ETlMrrAoyA_wpDj7lBP',
};
window.rpc = async (fn, args = {}, token) => {
  const r = await fetch(SB.url + '/rest/v1/rpc/' + fn, {
    method: 'POST', headers: { apikey: SB.key, 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(fn + ' ' + r.status);
  return r.json();
};
window.songUrl = path => SB.url + '/storage/v1/object/public/songs/' + path;
// Crop to the target ratio, resize and return a JPEG data URL.
window.shrink = async (file, w, h, q = 0.82) => {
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
