/* Winning Offer Finder — content script on the Meta Ad Library.
 * Reads the ads the page itself loads (via hook.js and the page's embedded data), ranks offers, puts a ticket on each ad
 * and shows a panel. On the page it only does what the person asks for: hides ads that fail a filter, scrolls to load more. */
(() => {
  'use strict';
  if (window.__wofContent) return;
  window.__wofContent = true;

  const C = self.WOFCore, T = self.WOFi18n, V = self.WOFView, Z = self.WOFZip, D = self.WOFDiscover, CFG = self.WOF_CONFIG;
  const t = T.t;
  const HOUR = 3600000;

  const S = {
    key: null, country: 'ALL', pro: false, license: null, settings: { lang: 'auto' },
    ads: new Map(),          // ad id -> raw ad, as the page loaded it
    extra: new Map(),        // ads that came with an X-ray: they add evidence to offers already on the list
    collations: new Map(),   // collation id -> ad id (versions of one creative count once)
    norm: new Map(), offers: [], byAd: new Map(), adsRead: 0,
    landing: new Map(), checking: new Set(),                  // offer key -> sales-page result
    counts: new Map(), xr: {}, xbusy: new Set(), xerr: new Map(),   // X-rays: this list, saved history, running, failed
    saved: {}, taste: 0, unlocked: new Set(), first: false,
    open: false, wide: false, tab: 'offers', verdict: 'all', filterOpen: false, sort: 'score', tag: null,
    filters: { days: 0, format: '', type: '', text: '', hide: true },
    focus: null, touched: false, flash: false, needPermission: false, hidden: 0,
    loading: null, batch: null, zip: null, dl: new Set(), view: null,
    disc: { country: 'BR', days: 30, format: '', own: '' },
  };

  // ------------------------------------------------------------------ helpers
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const debounce = (fn, ms) => { let h; return () => { clearTimeout(h); h = setTimeout(fn, ms); }; };
  const onReady = (fn) => (document.body ? fn() : document.addEventListener('DOMContentLoaded', fn, { once: true }));
  const today = () => V.isoDaysAgo(0);
  const rawAd = (id) => S.ads.get(id) || S.extra.get(id);
  const normAd = (id) => S.norm.get(id) || C.normalizeMetaAd(rawAd(id));
  const offerByKey = (key) => S.offers.find((o) => o.offerKey === key);
  const local = chrome.storage.local;

  async function send(msg) {
    try { return (await chrome.runtime.sendMessage(msg)) || {}; } catch (e) { return { error: String((e && e.message) || e) }; }
  }
  const params = () => new URLSearchParams(location.search);
  const searchTerm = () => params().get('q') || '';

  function searchKey() {
    const p = params();
    for (const k of [...p.keys()]) if (k.startsWith('sort_data')) p.delete(k);
    p.sort();
    return location.pathname + '?' + p.toString();
  }

  function checkKey() {
    const k = searchKey();
    if (k === S.key) return;
    S.key = k;
    S.country = /^[A-Z]{2}$/.test(params().get('country') || '') ? params().get('country') : 'ALL';
    if (D.COUNTRIES.includes(S.country)) S.disc.country = S.country;
    for (const m of [S.ads, S.extra, S.collations, S.counts, S.xerr, S.byAd, S.norm]) m.clear();
    S.offers = []; S.adsRead = 0; S.focus = null; S.touched = false;
    if (S.loading) S.loading.stop = true;
    if (S.batch) S.batch.stop = true;
    showAll();
    schedule();
  }

  // ------------------------------------------------------------------ settings, license, stored data
  const applyLang = () => T.setLang(S.settings.lang, chrome.i18n.getUILanguage());
  const applyLicense = (v) => { S.license = v || null; S.pro = !!(v && v.valid); };
  const applyTaste = (v) => { S.taste = v && v.d === today() ? Math.max(0, CFG.freeChecks - v.n) : CFG.freeChecks; };

  local.get(['license', 'saved', 'settings', 'xr', 'taste', 'seen'], (v) => {
    applyLicense(v.license); applyTaste(v.taste);
    S.first = !v.seen;
    S.saved = v.saved || {};
    S.xr = v.xr || {};
    S.settings = Object.assign({ lang: 'auto' }, v.settings || {});
    applyLang();
    schedule();
    render();
    send({ type: 'refreshLicense' });
  });

  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    if (ch.license) applyLicense(ch.license.newValue);
    if (ch.saved) S.saved = ch.saved.newValue || {};
    if (ch.xr) S.xr = ch.xr.newValue || {};
    if (ch.taste) applyTaste(ch.taste.newValue);
    if (ch.settings) { S.settings = Object.assign({ lang: 'auto' }, ch.settings.newValue || {}); applyLang(); }
    refresh();
  });

  /** Free plan: a few checks a day. Returns false (and shows the offer) when they are over. */
  function useTaste() {
    if (S.pro) return true;
    if (S.taste <= 0) { nudge(t('tasteOver')); return false; }
    S.taste--;
    local.set({ taste: { d: today(), n: CFG.freeChecks - S.taste } });
    return true;
  }
  function giveBack() {
    if (S.pro) return;
    S.taste = Math.min(CFG.freeChecks, S.taste + 1);
    local.set({ taste: { d: today(), n: CFG.freeChecks - S.taste } });
  }

  // ------------------------------------------------------------------ ads in
  function addAds(list) {
    let added = 0;
    for (const raw of list) {
      const id = raw && raw.ad_archive_id && String(raw.ad_archive_id);
      if (!id || S.ads.has(id)) continue;
      const coll = raw.collation_id ? String(raw.collation_id) : null;
      if (coll && S.collations.has(coll) && S.collations.get(coll) !== id) continue;
      if (coll) S.collations.set(coll, id);
      S.ads.set(id, raw);
      added++;
    }
    if (added) { S.adsRead = S.ads.size; schedule(); }
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.__wof !== 1 || typeof e.data.text !== 'string') return;
    checkKey();
    if (e.data.adId) {      // "See ad details" was opened: the reach of that ad
      const raw = rawAd(String(e.data.adId)), audience = C.detailsFromText(e.data.text);
      if (raw && audience) { raw.audience = audience; toast(t('reachRead', { s: T.short(audience.reach) })); schedule(); }
      return;
    }
    addAds(C.adsFromText(e.data.text));
  });

  let embeddedRead = false;
  function readEmbedded() {
    if (embeddedRead && S.ads.size) return;
    checkKey();
    for (const s of document.querySelectorAll('script[type="application/json"]')) {
      const text = s.textContent;
      if (text && text.indexOf('ad_archive_id') !== -1) addAds(C.adsFromText(text));
    }
    embeddedRead = true;
  }

  // ------------------------------------------------------------------ analysis
  function recompute() {
    const opened = S.focus && offerByKey(S.focus);
    let raws = [...S.ads.values()];
    if (S.extra.size) {
      const keyOf = (r) => { const a = C.normalizeMetaAd(r); return a ? C.groupKey(a)[0] : null; };
      const keys = new Set(raws.map(keyOf));
      raws = raws.concat([...S.extra.values()].filter((r) => !S.ads.has(String(r.ad_archive_id)) && !S.collations.has(String(r.collation_id)) && keys.has(keyOf(r))));
    }
    let r = C.analyze(raws, new Date(), S.landing, S.counts), again = false;
    for (const o of r.offers) {        // X-rays made in the last hours, in this or another search
      if (o.library) continue;
      const fp = C.footprint(o, S.country), h = fp && S.xr[fp.key];
      if (h && h.x && Date.now() - h.x.at < 12 * HOUR) { S.counts.set(o.landingKey, h.x); again = true; }
    }
    if (again) r = C.analyze(raws, new Date(), S.landing, S.counts);
    S.offers = r.offers;
    S.norm = new Map(r.ads.map((a) => [a.adId, a]));
    S.byAd = new Map();
    for (const o of r.offers) for (const id of o.adIds) S.byAd.set(id, o);
    syncSaved();
    // finding the checkout can change an offer's key: keep the same offer open
    if (opened && !offerByKey(opened.offerKey)) {
      const same = opened.adIds.map((id) => S.byAd.get(id)).find(Boolean);
      S.focus = same ? same.offerKey : null;
    }
    if (S.first && S.offers.length) { S.first = false; S.open = true; local.set({ seen: 1 }); }    // first time: show what it does
    scanTickets();
    refresh();
  }
  const schedule = debounce(recompute, 350);

  // ------------------------------------------------------------------ X-ray: the offer in the whole library
  /** Opens a results page of the library in the background, as a person would by clicking "see all ads", and reads its count. */
  async function results(query) {
    const r = await fetch(location.origin + C.libraryPath(query), { credentials: 'same-origin', signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return C.pageResults(await r.text());
  }
  const queryOf = (fp) => Object.assign({ country: fp.country }, fp.mode === 'site' ? { q: fp.q, exact: true } : { pageId: fp.pageId });

  async function remember(key, x) {
    const xr = Object.assign({}, (await local.get('xr')).xr);
    xr[key] = { x, pts: C.addPoint(xr[key] && xr[key].pts, x.total) };
    const keep = new Set(Object.values(S.saved).map((s) => s.fp && s.fp.key));
    const old = Object.keys(xr).filter((k) => !keep.has(k)).sort((a, b) => xr[a].x.at - xr[b].x.at);
    for (const k of old.slice(0, Math.max(0, old.length - 300))) delete xr[k];
    S.xr = xr;
    await local.set({ xr });
  }

  async function xrayOffer(fp, key) {
    S.xbusy.add(key); S.xerr.delete(key); refresh();
    try {
      const q = queryOf(fp);
      const [all, before7, before30] = await Promise.all([results(q), results(Object.assign({ before: V.isoDaysAgo(7) }, q)), results(Object.assign({ before: V.isoDaysAgo(30) }, q))]);
      const x = C.xray(fp, all, before7, before30);
      if (!x) throw new Error('no count in the answer');
      for (const raw of all.ads) S.extra.set(String(raw.ad_archive_id), raw);
      await remember(fp.key, x);
      S.counts.set(key, x);
      return true;
    } catch (e) {
      S.xerr.set(key, true);
      return false;
    } finally {
      S.xbusy.delete(key);
      recompute();
    }
  }

  async function xrayOne(o) {
    const fp = C.footprint(o, S.country);
    if (!fp) { toast(t('xrayNone')); return; }
    if (S.xbusy.has(o.landingKey) || !useTaste()) return;
    S.unlocked.add(o.landingKey);
    const ok = await xrayOffer(fp, o.landingKey);
    if (!ok) { giveBack(); toast(t('xrayFail')); }
    // more ads usually move the offer up the list: keep it in view
    if (offerByKey(S.focus) && offerByKey(S.focus).landingKey === o.landingKey) { S.jump = S.focus; render(); }
  }

  /** Runs a job over a list, one at a time, with the progress on the button. Stops on a second click or after two failures in a row. */
  async function batch(list, job) {
    if (S.batch) { S.batch.stop = true; return; }
    if (!list.length) return;
    const B = S.batch = { n: 0, m: list.length, stop: false };
    let bad = 0;
    for (const it of list) {
      if (B.stop) break;
      B.n++;
      render();
      bad = (await job(it)) ? 0 : bad + 1;
      if (bad > 1) { toast(t('xrayFail')); break; }
      await wait(500);
    }
    S.batch = null;
    render();
  }

  // ------------------------------------------------------------------ files and text of an ad
  const extOf = (blob, kind) => (kind === 'video' ? 'mp4' : /png/.test(blob.type) ? 'png' : /webp/.test(blob.type) ? 'webp' : 'jpg');
  async function getFile(url) {
    const r = await fetch(url, { signal: AbortSignal.timeout(180000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.blob();
  }
  function saveBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.documentElement.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 20000);
  }

  async function downloadAd(id) {
    const raw = rawAd(id), files = C.adMedia(raw), a = normAd(id);
    if (!files.length) { toast(t('dlNone')); return; }
    if (S.dl.has(id)) return;
    S.dl.add(id); refresh();
    try {
      const got = [];
      for (const f of files) got.push({ f, blob: await getFile(f.url) });
      if (got.length === 1) saveBlob(got[0].blob, C.fileName(a, extOf(got[0].blob, got[0].f.kind)));
      else saveBlob(await Z.zip(got.map((g, i) => ({ name: C.fileName(a, extOf(g.blob, g.f.kind), i + 1), blob: g.blob }))), C.fileName(a, 'zip'));
    } catch (e) { toast(t('dlFail')); }
    S.dl.delete(id); refresh();
  }

  /** Every video and image of an offer, plus a text file with each ad's copy and link. */
  async function downloadOffer(o) {
    if (S.zip) return;
    const jobs = [], notes = [];
    for (const id of o.adIds) {
      const raw = rawAd(id), a = raw && normAd(id);
      if (!a) continue;
      const files = C.adMedia(raw);
      files.forEach((f, i) => { if (jobs.length < CFG.zipFiles) jobs.push({ f, a, n: files.length > 1 ? i + 1 : 0 }); });
      notes.push([a.advertiser, a.days === null ? '' : t('running', { n: a.days }), a.libraryUrl, a.landingUrl, '', C.adText(raw)].filter((x) => x !== null && x !== undefined).join('\r\n'));
    }
    if (!jobs.length) { toast(t('dlNone')); return; }
    S.zip = { key: o.offerKey, n: 0, m: jobs.length };
    render();
    const out = new Array(jobs.length);
    let next = 0, size = 0;
    const worker = async () => {
      while (next < jobs.length && size < 600e6) {
        const i = next++, j = jobs[i];
        try {
          const blob = await getFile(j.f.url);
          size += blob.size;
          out[i] = { name: C.fileName(j.a, extOf(blob, j.f.kind), j.n), blob };
        } catch (e) { /* one expired link does not stop the others */ }
        S.zip.n++;
        render();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    const files = out.filter(Boolean);
    if (files.length) {
      files.push({ name: 'ads.txt', blob: new Blob(['\ufeff' + notes.join('\r\n\r\n----------\r\n\r\n')], { type: 'text/plain' }) });
      saveBlob(await Z.zip(files), C.fileName({ advertiser: o.label, adId: today() }, 'zip'));
      toast(t('zipReady', { n: files.length }));
    } else toast(t('dlFail'));
    S.zip = null;
    render();
  }

  async function copyText(text) {
    if (!text) { toast(t('noText')); return; }
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const f = document.createElement('textarea');
      f.value = text;
      f.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.appendChild(f);
      f.select();
      ok = document.execCommand('copy');
      f.remove();
    }
    if (ok) toast(t('copied'));
  }

  function openView(o, id) {
    const ids = o.creatives.map((c) => c.adId), i = Math.max(0, ids.indexOf(id));
    S.view = { ids, i, f: 0 };
    fillView();
  }
  function fillView() {
    const v = S.view, id = v.ids[v.i];
    Object.assign(v, { id, ad: normAd(id), files: C.adMedia(rawAd(id)), text: C.adText(rawAd(id)) });
    render();
  }
  function turnView(step) {
    const v = S.view;
    if (v.files[v.f + step]) v.f += step;
    else { v.i = (v.i + step + v.ids.length) % v.ids.length; v.f = 0; }
    fillView();
  }

  // ------------------------------------------------------------------ sales pages
  // Pages asked for before the permission was on: read them as soon as the person comes back from the settings.
  let waiting = null;
  async function resume() {
    if (document.visibilityState !== 'visible' || !S.needPermission) return;
    if (!(await send({ type: 'hasPermission' })).ok || !S.needPermission) return;
    const again = (waiting || []).map((o) => offerByKey(o.offerKey)).filter(Boolean);
    waiting = null;
    S.needPermission = false;
    if (again.length) checkOffers(again); else render();
  }
  document.addEventListener('visibilitychange', resume);     // back from the settings tab
  window.addEventListener('focus', resume);                  // or from the toolbar window

  async function checkOffers(list) {
    if (!list.length) return;
    if (!(await send({ type: 'hasPermission' })).ok) { S.needPermission = true; waiting = list; render(); return; }
    S.needPermission = false;
    waiting = null;
    if (!S.pro && !useTaste()) return;
    const queue = list.filter((o) => !S.checking.has(o.landingKey));
    for (const o of queue) { S.checking.add(o.landingKey); S.unlocked.add(o.landingKey); }
    render();
    const perHost = new Map();
    const worker = async () => {
      while (queue.length) {
        const i = queue.findIndex((o) => (perHost.get(C.hostOf(o.landingUrl)) || 0) < 2);
        if (i < 0) { await wait(200); continue; }
        const o = queue.splice(i, 1)[0], h = C.hostOf(o.landingUrl);
        perHost.set(h, (perHost.get(h) || 0) + 1);
        const res = await send({ type: 'checkLanding', url: o.landingUrl });
        perHost.set(h, perHost.get(h) - 1);
        S.checking.delete(o.landingKey);
        S.landing.set(o.landingKey, res && res.status ? res : { status: 'error' });
        if (!res || res.status !== 'ok') giveBack();
        schedule();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  // ------------------------------------------------------------------ saved offers
  function snapshot(o) {
    const c = (o.creatives || [])[0] || {}, L = o.landing;
    return {
      offerKey: o.offerKey, label: o.label, verdict: o.verdict, score: o.score, why: o.why, offerType: o.offerType, kind: o.kind,
      landingUrl: o.landingUrl, landingDomain: o.landingDomain, pages: (o.pages || []).slice(0, 1), landing: L && L.status === 'ok'
        ? { status: 'ok', checkout: L.checkout, otherCheckouts: L.otherCheckouts, checkoutLink: L.checkoutLink, quiz: L.quiz, tech: L.tech,
          vslPlayer: L.vslPlayer, hasVideo: L.hasVideo, price: L.price, pricesSeen: L.pricesSeen } : null,
      totalAds: o.totalAds, longestRunningDays: o.longestRunningDays, daysAtLeast: o.daysAtLeast, activeAds: o.activeAds, advertisers: o.advertisers, advertiserNames: o.advertiserNames,
      newAdsLast7Days: o.newAdsLast7Days, firstSeen: o.firstSeen, maxReach: o.maxReach, topAdTexts: (o.topAdTexts || []).slice(0, 1),
      sampleAds: (o.sampleAds || []).slice(0, 1).map((a) => ({ libraryUrl: a.libraryUrl })), format: c.format || null,
      fp: C.footprint(o, S.country), rank: o.rank, search: searchTerm(), savedAt: new Date().toISOString(),
    };
  }
  const KEEP = ['savedAt', 'search', 'tags', 'note', 'thumb', 'fp'];     // what belongs to the person, not to the page

  /** A saved offer seen again with more ads or with its page read gets the better data. It keeps its place when the checkout gives it a new key. */
  function syncSaved() {
    const saved = Object.assign({}, S.saved);
    let changed = false;
    for (const o of S.offers) {
      const old = [...new Set([o.offerKey, o.landingKey].concat(o.mergedFrom || []))].filter((k) => saved[k]);
      if (!old.length) continue;
      const had = saved[old[0]], read = o.landing && o.landing.status === 'ok';
      if (old.length === 1 && old[0] === o.offerKey && !(read && !had.landing) && !(o.totalAds > (had.totalAds || 0)) && !(o.score > had.score)) continue;
      for (const k of old) delete saved[k];
      saved[o.offerKey] = snapshot(o);
      for (const k of KEEP) if (had[k] !== undefined) saved[o.offerKey][k] = had[k];
      if (!read && had.landing) saved[o.offerKey].landing = had.landing;
      changed = true;
    }
    if (changed) { S.saved = saved; local.set({ saved }); }
  }

  async function updateSaved(key, change) {
    const saved = Object.assign({}, S.saved);
    if (!saved[key]) return;
    saved[key] = Object.assign({}, saved[key], change);
    S.saved = saved;
    await local.set({ saved });
  }

  /** A small copy of the creative: the original links expire after some days. */
  async function thumbnail(url) {
    const img = await createImageBitmap(await getFile(url)), W = 108, H = 132, k = Math.max(W / img.width, H / img.height);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    c.getContext('2d').drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
    return c.toDataURL('image/jpeg', 0.74);
  }

  function toggleSave(o) {
    const saved = Object.assign({}, S.saved);
    if (saved[o.offerKey]) delete saved[o.offerKey];
    else {
      if (!S.pro && Object.keys(saved).length >= CFG.freeSaves) { nudge(t('saveLimit', { n: CFG.freeSaves })); return; }
      saved[o.offerKey] = snapshot(o);
      const c = (o.creatives || [])[0], key = o.offerKey;
      if (c && c.thumb) thumbnail(c.thumb).then((thumb) => updateSaved(key, { thumb }), () => {});
      toast(t('savedNow'));
    }
    S.saved = saved;
    local.set({ saved });
    refresh();
  }

  /** Counts each saved offer again (one page per offer) and adds today's point to its history. */
  async function refreshSaved(s) {
    try {
      const r = await results(queryOf(s.fp));
      if (r.count === null) return false;
      const had = S.xr[s.fp.key], x = had && had.x ? Object.assign({}, had.x, { total: r.count, at: Date.now(), new7: null, old30: null })
        : C.xray(s.fp, r, null, null);
      await remember(s.fp.key, x);
      return true;
    } catch (e) { return false; }
  }

  function downloadCsv(list, prefix) {
    const rows = list.map((o) => { const h = o.fp && S.xr[o.fp.key]; return h && h.x && !o.library ? Object.assign({}, o, { library: h.x }) : o; });
    const slug = (searchTerm() || 'ad-library').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    saveBlob(new Blob([C.toCsv(rows, (o) => T.why(o))], { type: 'text/csv;charset=utf-8' }), `${prefix}-${slug}-${today()}.csv`);
  }

  // ------------------------------------------------------------------ load more ads: asked for, visible, with an end and a stop button
  async function loadMore() {
    if (S.loading) { S.loading.stop = true; return; }
    const L = S.loading = { stop: false }, back = window.scrollY, goal = S.ads.size + CFG.loadBatch;
    const halt = () => { L.stop = true; };
    window.addEventListener('wheel', halt, { passive: true, once: true });
    window.addEventListener('touchmove', halt, { passive: true, once: true });
    render();
    let seen = S.ads.size, last = Date.now();
    while (!L.stop && S.ads.size < goal && Date.now() - last < 8000) {
      window.scrollTo(0, document.documentElement.scrollHeight);
      await wait(900 + Math.random() * 500);
      if (S.ads.size > seen) { seen = S.ads.size; last = Date.now(); }
    }
    window.removeEventListener('wheel', halt);
    window.removeEventListener('touchmove', halt);
    S.loading = null;
    if (!L.stop) {
      window.scrollTo(0, back);
      if (S.ads.size < goal) toast(t('loadEnd'));
    }
    refresh();
  }

  // ------------------------------------------------------------------ filters on the page
  let hideSheet = null;
  function hideStyle() {
    if (hideSheet) return;
    hideSheet = new CSSStyleSheet();
    hideSheet.replaceSync('[data-wof-hide]{display:none!important}');
    document.adoptedStyleSheets = document.adoptedStyleSheets.concat(hideSheet);
  }
  function showAll() {
    for (const c of document.querySelectorAll('[data-wof-hide]')) { c.removeAttribute('data-wof-hide'); if (c.parentElement) c.parentElement.style.minHeight = ''; }
    S.hidden = 0;
  }
  /** The grid item that holds one ad. */
  function cardOf(h) {
    for (let el = h; ;) {
      const p = el.parentElement;
      if (!p || p === document.body) return null;
      if (p.querySelectorAll('[data-wof-ad]').length > 1 || (p.clientWidth > 600 && getComputedStyle(p).display === 'grid')) return el;
      el = p;
    }
  }
  function applyFilters() {
    const on = S.filters.hide && (V.filterCount(S.filters) > 0 || S.verdict !== 'all');
    if (!on && !S.hidden) return;
    hideStyle();
    let hidden = 0, grid = null;
    for (const [id, h] of tickets) {
      if (!h.isConnected) continue;
      const card = h.__card && h.__card.isConnected ? h.__card : (h.__card = cardOf(h));
      if (!card) continue;
      const o = S.byAd.get(id), a = S.norm.get(id);
      const ok = !on || !o || ((S.verdict === 'all' || o.verdict === S.verdict) && C.offerPasses(o, S.filters) && (!a || C.adPasses(a, S.filters)));
      card.toggleAttribute('data-wof-hide', !ok);
      if (!ok) hidden++;
      grid = card.parentElement;
    }
    S.hidden = hidden;
    // With most ads hidden the end of the page would come into view and Facebook would load more and more by itself.
    if (grid) grid.style.minHeight = on && hidden ? Math.max(0, Math.round(window.innerHeight * 1.7 - grid.getBoundingClientRect().top)) + 'px' : '';
  }

  // ------------------------------------------------------------------ panel
  const sheets = {};
  function adopt(root, name, css) {
    if (!sheets[name]) { sheets[name] = new CSSStyleSheet(); sheets[name].replaceSync(css); }
    root.adoptedStyleSheets = [sheets[name]];
  }

  let host = null, root = null, el = {}, toastTimer = 0;
  function mount() {
    if (host && host.isConnected) return;
    host = document.createElement('div');
    host.setAttribute('data-wof-host', '');
    root = host.attachShadow({ mode: 'open' });
    adopt(root, 'panel', self.WOFStyle.PANEL);
    root.innerHTML = '<div class="wrap"><div data-p="launcher"></div><div class="panel" role="dialog" hidden><div class="col"><div data-p="head"></div><div class="tabs" data-p="tabs"></div>' +
      '<div class="bar" data-p="bar"></div><div data-p="perm"></div><div class="main" data-p="main"><div data-p="sheet"></div><div data-p="list"></div></div><div class="foot" data-p="foot"></div></div><div class="side" data-p="side"></div></div>' +
      '<div data-p="viewer"></div><div data-p="toast" role="status"></div></div>';
    el = { panel: root.querySelector('.panel') };
    for (const p of root.querySelectorAll('[data-p]')) el[p.dataset.p] = p;
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    root.addEventListener('focusout', () => setTimeout(render, 0));
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.dataset.act === 'd-own') goSearch();
      if (e.key === 'Escape' && !S.view && S.open) { e.stopPropagation(); S.open = false; render(); const b = root.querySelector('.launcher'); if (b) b.focus(); }
    });
    document.documentElement.appendChild(host);
  }

  const typing = (box) => { const a = root.activeElement; return a && box.contains(a) && a.matches('input:not([type=checkbox]),textarea'); };
  /** Redraws one part only when its HTML changed, and never under someone's typing. */
  function put(box, html) {
    if (box.__h === html || typing(box)) return;
    box.innerHTML = html;
    box.__h = html;
  }
  function putList(items) {
    let ul = el.list.firstElementChild;
    if (!ul || !ul.matches('ul.list')) { el.list.innerHTML = '<ul class="list"></ul>'; el.list.__h = null; ul = el.list.firstElementChild; }
    const old = new Map([...ul.children].map((li) => [li.dataset.key, li]));
    let at = ul.firstElementChild;
    for (const it of items) {
      let li = old.get(it.key);
      if (li) old.delete(it.key); else { li = document.createElement('li'); li.dataset.key = it.key; }
      if (li.className !== it.cls) li.className = it.cls;
      if (li.__h !== it.html && !typing(li)) {
        const strip = li.querySelector('.strip'), x = strip ? strip.scrollLeft : 0;
        li.innerHTML = it.html;
        li.__h = it.html;
        if (x && li.querySelector('.strip')) li.querySelector('.strip').scrollLeft = x;
      }
      if (li === at) at = at.nextElementSibling; else ul.insertBefore(li, at);
    }
    for (const li of old.values()) li.remove();
  }

  const idOf = (x) => { const li = x.closest('[data-key]'); return [x.dataset.act, x.dataset.v, x.dataset.ad, li && li.dataset.key].join('|'); };
  function render() {
    if (!document.documentElement) return;
    mount();
    if (!S.touched && !S.focus && S.offers.length && S.tab === 'offers') S.focus = S.offers[0].offerKey;
    const active = root.activeElement, back = active && active.dataset.act ? idOf(active) : null;
    put(el.launcher, V.launcher(S));
    el.panel.hidden = !S.open;
    el.panel.style.display = S.open ? '' : 'none';
    el.panel.classList.toggle('wide', S.wide);
    el.panel.classList.toggle('solo', S.wide && (S.tab === 'discover' || !S.offers.length && S.tab === 'offers'));
    if (S.open) {
      el.panel.setAttribute('aria-label', t('appName'));
      put(el.head, V.head(S));
      put(el.tabs, V.tabs(S));
      put(el.bar, V.bar(S));
      put(el.perm, S.needPermission ? `<div class="perm"><span>${V.esc(t('needPermission'))}</span><button class="btn" data-act="settings">${V.esc(t('openSettings'))}</button></div>` : '');
      put(el.sheet, V.sheet(S));
      const m = V.main(S);
      if (m.items) putList(m.items); else put(el.list, m.html);
      const f = V.foot(S);
      put(el.foot, f);
      el.foot.style.display = f ? '' : 'none';
      put(el.side, V.side(S));
    }
    put(el.viewer, V.viewer(S));
    if (back && root.activeElement !== active) {
      const again = [...root.querySelectorAll('[data-act]')].find((x) => idOf(x) === back);
      if (again) again.focus({ preventScroll: true });
    }
    const jump = S.jump && [...el.main.querySelectorAll('.offer')].find((li) => li.dataset.key === S.jump);
    if (jump) { el.main.scrollTop = jump.offsetTop - el.main.offsetTop - 30; S.jump = null; }
    if (S.flash) {
      const up = el.main.querySelector('.up');
      if (up) up.scrollIntoView({ block: 'nearest' });
      S.flash = false;
    }
  }
  /** Panel, tickets and hidden ads. */
  function refresh() { applyFilters(); for (const [id, h] of tickets) if (h.isConnected) drawTicket(h, id); else tickets.delete(id); render(); }

  function toast(text) {
    mount();
    el.toast.innerHTML = `<div class="toast">${V.esc(text)}</div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.innerHTML = ''; }, 3800);
  }
  function nudge(text) { S.open = true; S.tab = S.tab === 'saved' ? 'saved' : 'offers'; S.flash = true; if (text) toast(text); render(); }

  // ------------------------------------------------------------------ actions
  function seeAds(o) {
    for (const id of o.adIds) {
      const h = tickets.get(id);
      if (!h || !h.isConnected || !h.offsetParent) continue;
      if (S.wide) { S.wide = false; render(); }
      h.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const tk = h.shadowRoot.querySelector('.tk');
      if (tk) { tk.classList.remove('flash'); void tk.offsetWidth; tk.classList.add('flash'); }
      return;
    }
    const lib = o.sampleAds[0] && V.safeUrl(o.sampleAds[0].libraryUrl);
    if (lib) window.open(lib, '_blank', 'noopener');
  }
  function goSearch() {
    const d = S.disc, box = root.querySelector('[data-act="d-own"]'), q = (box ? box.value : d.own).trim();
    if (q) window.open(C.libraryUrl({ q, country: d.country, media: d.format || 'all', before: d.days ? V.isoDaysAgo(d.days) : null }), '_blank', 'noopener');
  }
  const proOnly = (fn) => { if (S.pro) fn(); else nudge(); };

  function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, v = b.dataset.v, li = b.closest('[data-key]'), key = li && li.dataset.key;
    const o = key ? offerByKey(key) : null, s = key && S.tab === 'saved' ? S.saved[key] : null;
    switch (act) {
      case 'toggle': S.open = !S.open; render(); break;
      case 'close': S.open = false; render(); break;
      case 'wide': S.wide = !S.wide; S.jump = S.focus; render(); break;
      case 'tab': S.tab = v; S.touched = false; S.focus = v === 'saved' ? (V.savedList(S)[0] || {}).offerKey || null : null; el.main.scrollTop = 0; render(); break;
      case 'verdict': S.verdict = S.verdict === v ? 'all' : v; S.tab = 'offers'; refresh(); break;
      case 'filters': S.filterOpen = !S.filterOpen; el.main.scrollTop = 0; render(); break;
      case 'f-days': S.filters.days = Number(v); refresh(); break;
      case 'f-format': S.filters.format = v; refresh(); break;
      case 'f-clear':
        Object.assign(S.filters, { days: 0, format: '', type: '', text: '' });
        S.verdict = 'all';
        if (typing(el.sheet)) root.activeElement.blur();
        el.sheet.__h = null;      // the typed word is in the field, not in the HTML: draw it again
        refresh();
        break;
      case 'loadMore': loadMore(); break;
      case 'expand': S.touched = true; if (S.wide) { S.focus = key; el.side.scrollTop = 0; } else S.focus = S.focus === key ? null : key; render(); break;
      case 'locked': nudge(); break;
      case 'settings': send({ type: 'openSettings' }); break;
      case 'see': if (o) seeAds(o); break;
      case 'check': if (o) { if (!S.pro && S.taste <= 0) nudge(t('tasteOver')); else checkOffers([o]); } break;
      case 'checkTop': proOnly(() => checkOffers(V.next(S).pages)); break;
      case 'xray':
        if (s && s.fp) { if (S.pro || useTaste()) xrayOffer(s.fp, s.offerKey); }
        else if (o) xrayOne(o);
        break;
      case 'xrayTop': proOnly(() => batch(V.next(S).rays, (x) => xrayOffer(C.footprint(x, S.country), x.landingKey))); break;
      case 'refreshSaved': proOnly(() => batch(V.savedList(S).filter((x) => x.fp).slice(0, CFG.refreshBatch), refreshSaved)); break;
      case 'csv': proOnly(() => downloadCsv(V.visible(S), 'winning-offers')); break;
      case 'csvSaved': downloadCsv(V.savedList(S), 'saved-offers'); break;
      case 'save': if (o) toggleSave(o); break;
      case 'unsave': { const next = Object.assign({}, S.saved); delete next[key]; S.saved = next; local.set({ saved: next }); refresh(); break; }
      case 'tag': S.tag = S.tag === v ? null : v; render(); break;
      case 'copy': copyText(C.adText(rawAd(b.dataset.ad))); break;
      case 'zip': if (o) proOnly(() => downloadOffer(o)); break;
      case 'view': if (o) openView(o, b.dataset.ad); break;
      case 'v-close': S.view = null; render(); break;
      case 'v-prev': turnView(-1); break;
      case 'v-next': turnView(1); break;
      case 'v-dl': S.view.busy = true; render(); downloadAd(S.view.id).then(() => { if (S.view) { S.view.busy = false; render(); } }); break;
      case 'v-copy': copyText(S.view.text); break;
      case 'd-days': S.disc.days = Number(v); render(); break;
      case 'd-format': S.disc.format = v; render(); break;
      case 'd-go': goSearch(); break;
    }
  }

  function onChange(e) {
    const act = e.target.dataset.act, li = e.target.closest('[data-key]'), key = li && li.dataset.key, val = e.target.value;
    if (act === 'sort') { S.sort = val; el.main.scrollTop = 0; render(); }
    else if (act === 'f-type') { S.filters.type = val; refresh(); }
    else if (act === 'f-hide') { S.filters.hide = e.target.checked; refresh(); }
    else if (act === 'd-country') { S.disc.country = val; render(); }
    else if (act === 'note' && key) updateSaved(key, { note: val.trim() });
    else if (act === 'tags' && key) updateSaved(key, { tags: [...new Set(val.split(',').map((x) => x.trim()).filter(Boolean))].slice(0, 8) });
  }
  const filterSoon = debounce(() => refresh(), 250);
  function onInput(e) {
    if (e.target.dataset.act === 'f-text') { S.filters.text = e.target.value.trim(); filterSoon(); }
    if (e.target.dataset.act === 'd-own') S.disc.own = e.target.value;
  }
  document.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!S.view || (!step && e.key !== 'Escape')) return;
    e.preventDefault();
    e.stopPropagation();
    if (step) turnView(step); else { S.view = null; render(); }
  }, true);

  // ------------------------------------------------------------------ tickets on ad cards
  const tickets = new Map(); // ad id -> host element

  function makeTicket(id) {
    const h = document.createElement('div');
    h.setAttribute('data-wof-host', '');
    h.setAttribute('data-wof-ad', id);
    const r = h.attachShadow({ mode: 'open' });
    adopt(r, 'ticket', self.WOFStyle.TICKET);
    r.appendChild(document.createElement('div'));
    r.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const b = e.target.closest('[data-act]'), o = S.byAd.get(id);
      if (!b || !o) return;
      switch (b.dataset.act) {
        case 'dl': downloadAd(id); return;
        case 'copy': copyText(C.adText(rawAd(id))); return;
        case 'save': toggleSave(o); return;
        case 'xray': if (!o.library) xrayOne(o); break;
      }
      S.open = true; S.tab = 'offers'; S.touched = true;
      if (V.isLocked(S, o)) { if (b.dataset.act === 'open') nudge(); return; }
      S.focus = S.jump = o.offerKey;
      if (!V.visible(S).some((x) => x.offerKey === o.offerKey)) S.verdict = 'all';
      render();
    });
    tickets.set(id, h);
    return h;
  }
  function drawTicket(h, id) {
    const o = S.byAd.get(id), box = h.shadowRoot.lastChild, html = o ? V.ticket(S, o, id) : '';
    if (box.__h !== html) { box.innerHTML = html; box.__h = html; }
  }

  const ID_RE = /\d{10,20}/;
  function scanTickets() {
    if (!document.body || !S.byAd.size) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue.length < 160 && ID_RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
    for (const n of nodes) {
      const id = (n.nodeValue.match(/\d{10,20}/g) || []).find((x) => S.byAd.has(x));
      if (!id || !n.parentElement) continue;
      let line = n.parentElement;
      if (line.closest('[data-wof-host]')) continue;
      // climb to the outermost element that holds only this line ("Library ID: ..."), then add the ticket right below it
      const own = line.textContent.trim();
      while (line.parentElement && line.parentElement !== document.body && line.parentElement.textContent.trim() === own) line = line.parentElement;
      // the page can reuse a card for another ad: the old ticket goes away
      const near = line.nextElementSibling;
      if (near && near.hasAttribute('data-wof-ad') && near.getAttribute('data-wof-ad') !== id) near.remove();
      let h = tickets.get(id);
      if (!h || !h.isConnected) { h = makeTicket(id); line.after(h); }
      drawTicket(h, id);
    }
  }
  const scanSoon = debounce(() => { scanTickets(); refresh(); }, 500);

  // ------------------------------------------------------------------ start
  checkKey();
  setInterval(checkKey, 1000);
  onReady(() => {
    readEmbedded();
    render();
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.hasAttribute('data-wof-host')) { scanSoon(); return; }
    }).observe(document.body, { childList: true, subtree: true });
  });
  window.addEventListener('load', () => setTimeout(readEmbedded, 500));
})();
