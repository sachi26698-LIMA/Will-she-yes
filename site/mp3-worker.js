// Turns a decoded song into a small MP3 without freezing the page.
importScripts('/lame.js');
onmessage = ({ data: { l, r, rate, kbps } }) => {
  const enc = new lamejs.Mp3Encoder(2, rate, kbps), out = [], N = 1152 * 40;
  const pcm = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); o[i] = v < 0 ? v * 32768 : v * 32767; } return o; };
  for (let i = 0; i < l.length; i += N) {
    const b = enc.encodeBuffer(pcm(l.subarray(i, i + N)), pcm(r.subarray(i, i + N))); if (b.length) out.push(new Uint8Array(b));
    postMessage({ p: Math.min(1, (i + N) / l.length) });
  }
  const b = enc.flush(); if (b.length) out.push(new Uint8Array(b));
  postMessage({ blob: new Blob(out, { type: 'audio/mpeg' }) });
};
