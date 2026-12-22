// 3D-Karten: Die Ansicht selbst steckt im Kartenpaket (privat, nur auf dem Handy).
// Das Paket ist eine ZIP-Datei (krisiu-3d-acw.zip …). Die App legt die Dateien in den Gerätespeicher
// (Cache "krisiu-3d"), der Service Worker liefert sie unter karte3d/<see>/ aus. Im öffentlichen Repo liegt nur three.js.

const CACHE = 'krisiu-3d';
const basis = see => new URL('karte3d/' + see.toLowerCase() + '/', document.baseURI).href;

/** Ist die 3D-Karte für diesen See (Kürzel, z. B. "ACW") schon auf dem Handy? */
export async function hat3d(see) {
  if (!see || !('caches' in window)) return false;
  try { const c = await caches.open(CACHE); return !!(await c.match(basis(see) + 'index.html')); } catch (e) { return false; }
}

/** Adresse der 3D-Ansicht für einen See. */
export const adresse3d = see => basis(see);

/** Beginnt die Datei wie eine ZIP-Datei? */
export async function istPaket(f) {
  if (!f) return false;
  const k = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  return k[0] === 0x50 && k[1] === 0x4b && k[2] === 3 && k[3] === 4;
}

/** ZIP lesen (gespeichert oder gepackt). Liefert { name: Uint8Array }. */
async function entpacken(f) {
  const b = new Uint8Array(await f.arrayBuffer()), v = new DataView(b.buffer);
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Das Kartenpaket ist beschädigt.');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const td = new TextDecoder(), aus = {};
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Das Kartenpaket ist beschädigt.');
    const art = v.getUint16(p + 10, true), gross = v.getUint32(p + 20, true), klein = v.getUint32(p + 24, true);
    const ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lk = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = td.decode(b.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + lx + lk;
    if (name.endsWith('/')) continue;
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), roh = b.subarray(start, start + gross);
    if (art === 0) aus[name] = roh;
    else if (art === 8) aus[name] = new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else throw new Error('Das Kartenpaket ist in einer unbekannten Form gepackt.');
    if (aus[name].length !== klein) throw new Error('Das Kartenpaket ist beschädigt.');
  }
  return aus;
}

const TYP = { html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', js: 'text/javascript' };

/** Kartenpaket einlesen. Liefert { see, titel, dateien, mb }. */
export async function paketEinlesen(f) {
  const z = await entpacken(f);
  let info = null; try { info = JSON.parse(new TextDecoder().decode(z['krisiu-3d.json'])); } catch (e) { /* unten */ }
  if (!info || info.art !== 'krisiu-3d' || !/^[A-Z0-9]{2,8}$/.test(info.see || '') || !z['index.html'] || !z['see.json'])
    throw new Error('Das ist kein Krisiu-Kartenpaket.');
  const c = await caches.open(CACHE), b = basis(info.see);
  for (const k of await c.keys()) if (k.url.startsWith(b)) await c.delete(k);     // alte Fassung weg
  for (const [name, daten] of Object.entries(z)) {
    if (name === 'krisiu-3d.json' || name.includes('..') || name.includes('/')) continue;
    const typ = TYP[name.split('.').pop()] || 'application/octet-stream';
    await c.put(b + name, new Response(daten, { headers: { 'content-type': typ, 'content-length': String(daten.length) } }));
  }
  await c.put(b + 'krisiu-3d.json', new Response(JSON.stringify(info), { headers: { 'content-type': 'application/json' } }));
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* egal */ }
  return { see: info.see, titel: info.titel, dateien: Object.keys(z).length - 1, mb: Math.round(f.size / 1e5) / 10 };
}

/** Kurzinfo aus dem Paket (Unterzeile der 3D-Seite, z. B. „Deeper an 14 Tagen, 26.02. bis 19.12.2026“). */
export async function info3d(see) {
  try {
    const c = await caches.open(CACHE), r = await c.match(basis(see) + 'index.html');
    if (!r) return '';
    const m = (await r.text()).match(/<div id="top"><h1>[^<]*<span>([^<]*)<\/span>/);
    return m ? m[1] : '';
  } catch (e) { return ''; }
}
