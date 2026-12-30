/* Makes the page the extension runs on: a small library of made-up ads, and stand-ins for the few browser functions it needs.
 * Nothing here talks to Facebook. The extension's own files are loaded after this one. */
(() => {
  'use strict';
  const P = new URLSearchParams(location.search), l = ['en', 'pt', 'es'].includes(P.get('l')) ? P.get('l') : 'en', n = { en: 0, pt: 1, es: 2 }[l];
  const $ = (v) => (Array.isArray(v) ? v[n] : v), CC = P.get('country') || ['US', 'BR', 'MX'][n], DAY = 86400, NOW = Math.floor(Date.now() / 1000);
  const W = {
    lib: ['Demo ad library: every ad here is made up', 'Biblioteca de demonstração: todos os anúncios são inventados', 'Biblioteca de demostración: todos los anuncios son inventados'],
    id: ['Library ID', 'Identificação da biblioteca', 'Identificador de la biblioteca'], st: ['Started running on', 'Veiculação iniciada em', 'En circulación desde el'],
    fic: ['This ad is made up, so there is no page behind the link.', 'Este anúncio é inventado, então não há página atrás do link.', 'Este anuncio es inventado, así que no hay página detrás del enlace.'],
    set: ['In the installed extension, this opens the settings.', 'Na extensão instalada, aqui abrem as configurações.', 'En la extensión instalada, aquí se abre la configuración.'],
  };
  document.documentElement.lang = l;
  let h = 0;
  const box = document.getElementById('say');
  const say = (text) => { box.textContent = text; box.className = 'on'; clearTimeout(h); h = setTimeout(() => { box.className = ''; }, 4200); };

  // ---------------------------------------------------------------- the ads
  const VIDEO = /^(s1|s4|s5|w1|d1|g1|l1|c2)$/, O = self.DEMO_OFERTAS, art = (k, e) => new URL(`img/${k}-${l}.${e}`, location.href).href;
  let id = 0;
  const mk = (o, k) => {
    const who = [0, 0, 1, 0, 2, 1, 0, 0, 2][k] % o[3].length, a = o[8][k % o[8].length], video = VIDEO.test(a), key = 990000000000 + ++id;
    return { ad_archive_id: String(key), collation_id: 'c' + key, collation_count: o[10], is_active: true, page_id: String(700 + O.indexOf(o) * 10 + who), page_name: $(o[3][who]), start_date: NOW - o[4][k] * DAY, end_date: null, publisher_platform: ['FACEBOOK', 'INSTAGRAM'],
      snapshot: { body: { text: $(o[2]) }, page_name: $(o[3][who]), title: $(o[1]), cards: [], link_url: `https://${o[0]}.example/start?utm_source=fb`,
        videos: video ? [{ video_hd_url: art(a, 'mp4'), video_sd_url: art(a, 'mp4'), video_preview_image_url: art(a, 'webp') }] : [], images: video ? [] : [{ original_image_url: art(a, 'webp'), resized_image_url: art(a, 'webp') }] } };
  };
  const ads = [];
  for (let k = 0; k < 9; k++) for (const o of O) if (k < o[4].length) ads.push(mk(o, k));
  const date = new Intl.DateTimeFormat({ en: 'en-US', pt: 'pt-BR', es: 'es-MX' }[l], { day: 'numeric', month: 'short', year: 'numeric' });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const card = (a) => {
    const s = a.snapshot, c = el('div', 'c'), i = el('div', 'in'), who = el('div', 'ad', a.page_name), u = el('u', '', a.page_name[0]), img = el('img');
    u.style.background = `hsl(${Number(a.page_id) * 47 % 360} 42% 38%)`; who.prepend(u);
    i.append(el('div', 'id', `${$(W.id)}: ${a.ad_archive_id}`), el('div', 'st', `${$(W.st)} ${date.format(new Date(a.start_date * 1000))}`), who, el('div', 'tx', s.body.text));
    img.src = (s.images[0] || {}).resized_image_url || s.videos[0].video_preview_image_url; img.alt = ''; img.loading = 'lazy'; img.width = 480; img.height = 600;
    c.append(i, img); return c;
  };
  const grid = document.getElementById('g'), first = ads.slice(0, 18), rest = ads.slice(18);
  document.getElementById('lib').textContent = $(W.lib); document.getElementById('term').textContent = P.get('q') || '';
  grid.append(...first.map(card));
  const data = el('script'); data.type = 'application/json'; data.textContent = JSON.stringify({ ads: first }); document.body.append(data);
  addEventListener('scroll', () => {
    if (!rest.length || innerHeight + scrollY < document.documentElement.scrollHeight - 500) return;
    const more = rest.splice(0);
    setTimeout(() => { grid.append(...more.map(card)); postMessage({ __wof: 1, text: JSON.stringify({ ads: more }) }, location.origin); }, 600);
  }, { passive: true });

  // ---------------------------------------------------------------- answers the extension would get from the library and from the sales pages
  const realFetch = self.fetch;
  self.fetch = async (u, opt) => {
    const url = new URL(typeof u === 'string' ? u : u.url, location.href);
    if (!url.pathname.startsWith('/ads/library/')) return realFetch(u, opt);
    await new Promise((r) => setTimeout(r, 700 + Math.random() * 700));
    const q = (url.searchParams.get('q') || '').replace(/"/g, ''), o = O.find((x) => q.startsWith(x[0] + '.')) || O[Math.floor((Number(url.searchParams.get('view_all_page_id')) - 700) / 10)], max = url.searchParams.get('start_date[max]');
    const [total, old, fresh] = o ? o[5] : [0, 0, 0], ago = max ? Math.round((Date.now() - Date.parse(max)) / 864e5) : 0;
    return new Response(`<html>"search_results_connection":{"count":${!max ? total : ago > 20 ? old : total - fresh}}<script type="application/json">${max || !o ? '{}' : JSON.stringify({ ads: ads.filter((a) => a.snapshot.link_url.includes(o[0] + '.')) }).replace(/</g, '\\u003c')}</scr` + 'ipt></html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  };
  const sale = (url) => {
    const o = O.find((x) => new URL(url).hostname === x[0] + '.example');
    return o && `<html><head><title>${$(o[1])}</title></head><body><h1>${$(o[1])}</h1><p>${$(o[7])}</p><script src="https://scripts.converteai.net/x/players/1/player.js"></scr` + `ipt><a href="${o[6]}">ok</a></body></html>`;
  };

  // ---------------------------------------------------------------- the browser functions of an extension
  const day = (x) => { const d = new Date((NOW - x * DAY) * 1000); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }, xr = {}, subs = [];
  for (const o of O) if (o[9].length) { const key = `d:${o[0]}.example|${CC}`; xr[key] = { x: { key, mode: 'site', q: o[0] + '.example', country: CC, total: o[9].at(-1)[1], old30: null, new7: null, sample: 0, keys: {}, pages: [], at: Date.now() - 6 * 864e5 }, pts: o[9].map(([d, c]) => [day(d), c]) }; }
  const mem = { settings: { lang: l }, xr }, copy = (v) => (v === undefined ? v : structuredClone(v));
  const local = {
    get(keys, cb) { const out = {}; for (const k of [].concat(keys)) if (k in mem) out[k] = copy(mem[k]); if (cb) setTimeout(() => cb(out)); return Promise.resolve(out); },
    set(o) { const ch = {}; for (const k in o) { ch[k] = { oldValue: mem[k], newValue: copy(o[k]) }; mem[k] = copy(o[k]); } setTimeout(() => subs.forEach((f) => f(ch, 'local'))); return Promise.resolve(); },
  };
  const answer = async (m) => {
    if (m.type === 'hasPermission') return { ok: true };
    if (m.type === 'openSettings') { say($(W.set)); return { ok: true }; }
    if (m.type !== 'checkLanding') return { valid: false };
    await new Promise((r) => setTimeout(r, 900 + Math.random() * 900));
    const html = sale(m.url);
    return html ? Object.assign({ status: 'ok', url: m.url, finalUrl: m.url, httpStatus: 200 }, self.WOFCore.analyzeHtml(html, m.url)) : { status: 'error', url: m.url };
  };
  Object.defineProperty(self, 'chrome', { configurable: true, writable: true, value: { runtime: { sendMessage: answer }, storage: { local, onChanged: { addListener: (f) => subs.push(f) } }, i18n: { getUILanguage: () => l } } });

  // Links of made-up ads lead nowhere: say so instead of opening an empty page.
  const fake = (u) => /\.example(\/|$|\?)|99000000\d{4}|view_all_page_id=7\d\d(&|$)|example%22/.test(String(u)) || /pay\.(hotmart|kiwify)/.test(String(u));
  addEventListener('click', (e) => { const a = e.composedPath().find((x) => x.tagName === 'A'); if (a && !a.download && fake(a.href)) { e.preventDefault(); say($(W.fic)); } else if (a && !a.download) { a.target = '_blank'; a.rel = 'noopener'; } }, true);
  const open = self.open;
  self.open = (u, ...x) => (fake(u) ? (say($(W.fic)), null) : open.call(self, u, ...x));

  // The page around the demo can switch between the free plan and Pro.
  addEventListener('message', (e) => { if (e.origin === location.origin && e.data && typeof e.data.demoPro === 'boolean') local.set({ license: { key: 'demo', valid: e.data.demoPro, checkedAt: Date.now() } }); });
  self.WOF_DEMO = { say };
})();
