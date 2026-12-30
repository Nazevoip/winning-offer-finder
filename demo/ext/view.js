/* What the panel shows: plain functions from the state (S) to HTML. No events, no network and no storage here. */
(function (root) {
  'use strict';
  const C = root.WOFCore, T = root.WOFi18n, D = root.WOFDiscover, CFG = root.WOF_CONFIG;
  const t = T.t;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);
  const safeImg = (u) => (typeof u === 'string' && /^(https:\/\/|data:image\/jpeg;base64,)/i.test(u) ? u : null);
  const known = (v) => v !== null && v !== undefined;
  const EXT = 'target="_blank" rel="noopener noreferrer"';

  const icon = (d) => `<svg class="i" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    down: icon('M8 2v8M4.6 7L8 10.4 11.4 7M2.5 13.5h11'), copy: icon('M6 5.5h7.5v8H6zM10.5 3.4V2.5h-8v8h1'), save: icon('M4 2.3h8v11.4l-4-3-4 3z'),
    ray: icon('M2.3 5.2V2.3h2.9M10.8 2.3h2.9v2.9M13.7 10.8v2.9h-2.9M5.2 13.7H2.3v-2.9M2.3 8h11.4'), out: icon('M6.5 3.5h-4v10h10v-4M9.5 2.5h4v4M13 3L7.5 8.5'),
    filter: icon('M2 4h12M4.5 8h7M6.5 12h3'), close: icon('M3.5 3.5l9 9M12.5 3.5l-9 9'), wide: icon('M9.5 2.5h4v4M6.5 13.5h-4v-4M13 3L9.3 6.7M3 13l3.7-3.7'),
    small: icon('M13.5 6.5h-4v-4M2.5 9.5h4v4M10 6l3.5-3.5M6 10l-3.5 3.5'), prev: icon('M10 3L5 8l5 5'), next: icon('M6 3l5 5-5 5'), again: icon('M13.3 6.5A5.6 5.6 0 1 0 13.6 9M13.5 2.8v3.7H9.8'),
  };
  const MARK = '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#2438b4"/>' +
    '<g transform="rotate(6 30 32)"><rect x="17" y="12" width="26" height="36" rx="5" fill="#fff" stroke="#141c5c" stroke-width="3"/>' +
    '<rect x="21" y="16" width="18" height="12" rx="2" fill="#141c5c"/><rect x="21" y="33" width="15" height="3" rx="1.5" fill="#141c5c"/>' +
    '<rect x="21" y="39" width="10" height="3" rx="1.5" fill="#9aa6e6"/></g>' +
    '<circle cx="45" cy="45" r="11" fill="#e6fb3c" stroke="#141c5c" stroke-width="3"/>' +
    '<path d="M40 45.5l3.6 3.6L50.5 41.6" fill="none" stroke="#141c5c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PRO = ' <span class="lock">Pro</span>';

  // Envelope security print (inline SVG: no image request, works under any page policy)
  let waveN = 0;
  function waves() {
    const id = 'wv' + (waveN++ % 9);
    return `<svg class="waves" aria-hidden="true"><defs><pattern id="${id}" width="32" height="20" patternUnits="userSpaceOnUse"><path d="M0 10C8 0 8 0 16 10S24 20 32 10M0 10C8 20 8 20 16 10S24 0 32 10" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.3"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;
  }
  const WAVES = [waves(), waves(), waves()];
  const stamp = (o) => `<span class="stamp s-${esc(o.verdict)}">${esc(o.score)}</span>`;
  const btn = (act, label, cls, extra) => `<button class="btn ${cls || ''}" data-act="${act}" ${extra || ''}>${label}</button>`;
  const chip = (act, v, label, on) => `<button class="chip${on ? ' on' : ''}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(label)}</button>`;
  const busyLine = (text) => `<p class="state" role="status"><span class="spin"></span>${esc(text)}</p>`;
  const blk = (title, right, html, cls) => `<section class="blk ${cls || ''}"><h4>${esc(title)}${right || ''}</h4>${html}</section>`;
  const row = (k, html) => `<div><dt>${esc(k)}</dt><dd>${html}</dd></div>`;
  const fact = (k, v, hi) => (!known(v) || v === '' ? '' : row(k, hi ? `<span class="hi">${esc(v)}</span>` : esc(v)));
  const factLink = (k, v, url) => (safeUrl(url) ? row(k, `<a href="${esc(url)}" ${EXT}>${esc(v)}</a>`) : fact(k, v));

  // ------------------------------------------------------------------ launcher, header, tabs
  function launcher(S) {
    if (S.open && S.wide) return '';
    const n = S.offers.filter((o) => o.verdict === 'validated').length;
    return `<button class="launcher" data-act="toggle" aria-expanded="${S.open}">${MARK}<span>${esc(S.offers.length ? t('offersCount', { n: S.offers.length }) : t('launchIdle'))}</span>` +
      (S.hidden ? `<span class="hid">${esc(t('hiddenCount', { n: S.hidden }))}</span>` : n ? `<span class="hl">${esc(t('validatedCount', { n }))}</span>` : '') + '</button>';
  }

  /** The envelope window: the finding, then how the offers split. The split is also the filter. */
  function head(S) {
    const counts = {}, offers = S.offers;
    for (const o of offers) counts[o.verdict] = (counts[o.verdict] || 0) + 1;
    const kinds = ['validated', 'promising', 'testing', 'weak'].filter((f) => counts[f]), cur = S.verdict, n = counts.validated;
    const split = !offers.length ? '' :
      `<div class="dist" aria-hidden="true">${kinds.map((f) => `<button tabindex="-1" class="c-${f}${cur !== 'all' && cur !== f ? ' off' : ''}" style="flex:${counts[f]} 1 0" data-act="verdict" data-v="${f}"></button>`).join('')}</div>` +
      `<div class="keys">${kinds.map((f) => `<button class="key c-${f}${cur === f ? ' on' : ''}" data-act="verdict" data-v="${f}" aria-pressed="${cur === f}"><i></i>${esc(T.verdict(f))} <b>${counts[f]}</b></button>`).join('')}</div>`;
    const L = S.loading;
    const more = !S.adsRead ? '' : L ? btn('loadMore', `<span class="spin"></span>${esc(t('stop'))}`) : btn('loadMore', esc(t('loadMore', { n: CFG.loadBatch })), 'primary');
    return `<div class="env">${WAVES[0]}<div class="head"><span class="name">${esc(t('appName'))}</span>${S.pro ? PRO : ''}` +
      `<button class="x" data-act="wide" aria-label="${esc(t(S.wide ? 'shrinkPanel' : 'expandPanel'))}" title="${esc(t(S.wide ? 'shrinkPanel' : 'expandPanel'))}">${S.wide ? I.small : I.wide}</button>` +
      `<button class="x" data-act="close" aria-label="${esc(t('close'))}" title="${esc(t('close'))}">${I.close}</button></div>` +
      `<div class="window"><h3 class="find">${esc(n ? t('heroValid', { n }) : offers.length ? t('heroNone') : t('heroWait'))}</h3>` +
      `<div class="top"><p class="of">${esc(S.adsRead ? t('adsRead', { n: S.adsRead }) : t('waiting'))}</p>${more}</div>${split}</div></div>`;
  }

  function tabs(S) {
    const tab = (id, label, n) => `<button class="tab${S.tab === id ? ' on' : ''}" data-act="tab" data-v="${id}">${esc(label)}${known(n) ? ' ' + n : ''}</button>`;
    return tab('offers', t('tabOffers'), S.offers.length) + tab('discover', t('tabDiscover')) + tab('saved', t('tabSaved'), Object.keys(S.saved).length);
  }

  // ------------------------------------------------------------------ filters
  const filterCount = (f) => (f.days ? 1 : 0) + (f.format ? 1 : 0) + (f.type ? 1 : 0) + (f.text ? 1 : 0);
  function bar(S) {
    if (S.tab !== 'offers' || !S.offers.length) return '';
    const f = S.filters, n = filterCount(f);
    const sorts = ['score', 'ads', 'days', 'fresh'].map((k) => `<option value="${k}" ${S.sort === k ? 'selected' : ''}>${esc(t('sort_' + k))}</option>`).join('');
    return `<div class="tools">${btn('filters', I.filter + esc(t('filters')) + (n ? ' ' + n : ''), S.filterOpen || n ? 'on' : '', `aria-expanded="${S.filterOpen}"`)}` +
      `<label class="pick">${esc(t('sortLabel'))}<select data-act="sort">${sorts}</select></label></div>`;
  }
  function sheet(S) {
    if (S.tab !== 'offers' || !S.offers.length || !S.filterOpen) return '';
    const f = S.filters, line = (k, html) => `<div><span class="k">${esc(k)}</span><div class="chips">${html}</div></div>`;
    return '<div class="sheet">' +
      line(t('f_time'), [0, 7, 30, 60, 90].map((d) => chip('f-days', d, d ? t('dplus', { n: d }) : t('f_any'), f.days === d)).join('')) +
      line(t('f_format'), ['', 'video', 'image'].map((v) => chip('f-format', v, v ? t('f_' + v) : t('f_any'), f.format === v)).join('')) +
      `<div><label class="k" for="f-type">${esc(t('f_type'))}</label><select id="f-type" data-act="f-type">${['', 'digital', 'ecommerce', 'checkout', 'lead', 'app'].map((v) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${esc(v ? T.typeLabel(v) : t('f_any'))}</option>`).join('')}</select></div>` +
      `<input class="field" data-act="f-text" value="${esc(f.text)}" placeholder="${esc(t('f_word'))}" aria-label="${esc(t('f_word'))}">` +
      `<div style="grid-template-columns:1fr auto;align-items:center"><label class="sw"><input type="checkbox" role="switch" data-act="f-hide" ${f.hide ? 'checked' : ''}>${esc(t('hideOnPage'))}</label>` +
      `<button class="lnk" data-act="f-clear">${esc(t('clear'))}</button></div></div>`;
  }

  // ------------------------------------------------------------------ one offer in the list
  /** Days covered by the timeline: the longest run in the list, never under 30 and never over a year. */
  const timeScale = (list) => Math.min(365, list.reduce((m, o) => Math.max(m, o.longestRunningDays || 0), 30));
  const axis = (scale) => ({ key: 'axis', cls: 'axis', html: `<span>${esc(t('daysAgo', { n: scale }))}</span><span>${esc(t('today'))}</span>` });

  const dayText = (o) => t(o.daysAtLeast ? 'daysPlus' : 'days', { n: o.longestRunningDays });
  function line(o, scale, name, pic, end, attrs) {
    const d = o.longestRunningDays;
    const run = known(d) ? `<div class="run${o.activeAds ? '' : ' stopped'}${d > scale ? ' cut' : ''}" style="width:${Math.min(100, d / scale * 100).toFixed(1)}%"></div>` : '';
    const meta = [];
    if (known(d)) meta.push(`<b>${esc(dayText(o))}</b>`);
    if (o.library) meta.push(`<span class="lib">${esc(t('inLibrary', { n: T.num(o.library.total) }))}</span>`);
    else if (o.activeAds) meta.push(`<span>${esc(t('activeAds', { n: o.activeAds }))}</span>`);
    if (o.advertisers > 1) meta.push(`<span>${esc(t('advertisers', { n: o.advertisers }))}</span>`);
    return `<div class="line"><button class="hit" ${attrs}></button><span class="pic">${pic}</span><div>${name}<div class="track">${run}</div><div class="meta">${meta.join('')}</div></div>` +
      `<div class="end">${stamp(o)}${end}</div></div>`;
  }
  const picture = (thumb, format, name) => (safeImg(thumb) ? `<img src="${esc(thumb)}" alt="" loading="lazy">` : `<span class="ini" aria-hidden="true">${esc((String(name || '').match(/[\p{L}\p{N}]/u) || [''])[0].toUpperCase())}</span>`) + (format === 'video' ? '<span class="pl"></span>' : '');
  function star(on, act) {
    const tip = esc(t(on ? 'unsave' : 'save'));
    return `<button class="star${on ? ' on' : ''}" data-act="${act}" aria-pressed="${on}" aria-label="${tip}" title="${tip}">${I.save}</button>`;
  }
  const isLocked = (S, o) => !S.pro && o.rank > CFG.freeOffers && !S.unlocked.has(o.landingKey);

  function offerItem(S, o, scale) {
    if (isLocked(S, o)) {
      const w = 90 + (o.label || '').length * 37 % 130;
      return { key: o.offerKey, cls: 'offer locked', html: line(Object.assign({}, o, { library: null }), scale, `<div class="bar0" style="width:${w}px"></div>`, '', '<span class="lock">Pro</span>', `data-act="locked" aria-label="${esc(t('proOnly'))}"`) };
    }
    const focus = S.focus === o.offerKey, c = (o.creatives || [])[0];
    const html = line(o, scale, `<div class="label">${esc(o.label)}</div>`, picture(c && c.thumb, c && c.format, o.label), star(!!S.saved[o.offerKey], 'save'),
      `data-act="expand" aria-expanded="${focus}" aria-label="${esc(o.label)}"`);
    return { key: o.offerKey, cls: 'offer' + (focus ? (S.wide ? ' sel' : ' open') : ''), html: html + (focus && !S.wide ? `<div class="body">${offerBody(S, o)}</div>` : '') };
  }

  // ------------------------------------------------------------------ blocks of an open offer
  function creatives(S, o) {
    const list = o.creatives || [];
    if (!list.length) return '';
    const z = S.zip && S.zip.key === o.offerKey ? S.zip : null;
    const all = z ? `<span class="r pitch" role="status">${esc(t('ofN', z))}</span>` : `<button class="lnk r" data-act="zip">${I.down}${esc(t('dlAll'))}${S.pro ? '' : PRO}</button>`;
    return blk(t('creatives'), all, `<div class="strip">${list.map((c) => `<button class="cr" data-act="view" data-ad="${esc(c.adId)}" aria-label="${esc(c.advertiser || '')}">${picture(c.thumb, c.format, c.advertiser)}` +
      (known(c.days) ? `<span class="dy">${esc(t('days', { n: c.days }))}</span>` : '') + '</button>').join('')}</div>`, 'full');
  }

  const taste = (S) => (S.pro ? '' : `<span>${esc(S.taste > 0 ? t('tasteLeft', { n: S.taste }) : t('tasteOver'))}</span>`);

  /** Small line of counts over time. One series, so no legend; the last value is written next to it. */
  function sparkline(pts) {
    const v = pts.map((p) => p[1]), lo = Math.min(...v), hi = Math.max(...v), W = 116, H = 34, n = pts.length;
    const xy = v.map((y, i) => [6 + i * (W - 12) / (n - 1), hi === lo ? H / 2 : H - 6 - (y - lo) / (hi - lo) * (H - 12)].map((z) => +z.toFixed(1)));
    const last = xy[n - 1], title = pts.map((p) => T.dayShort(p[0]) + ': ' + T.num(p[1])).join('\n');
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><polyline points="${xy.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#2438b4" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="4" fill="#2438b4" stroke="#fff" stroke-width="2"/></svg>`;
  }
  function trend(pts) {
    if (!pts || pts.length < 2) return `<p class="trend">${esc(t('historyStart'))}</p>`;
    const first = pts[0], diff = pts[pts.length - 1][1] - first[1], d = T.dayShort(first[0]);
    const text = diff ? `<b>${esc((diff > 0 ? '+' : '−') + T.num(Math.abs(diff)))}</b> ${esc(t('sinceDay', { s: '', d }).trim())}` : esc(t('sameSince', { d }));
    return `<div class="trend">${sparkline(pts)}<span>${text}</span></div>`;
  }

  /** The three counts of the X-ray, the people behind it and the history. */
  function countBlock(S, x, pts, busy, pages) {
    pages = pages && pages.length ? pages : x.pages;
    const mid = known(x.new7) && known(x.old30) ? x.total - x.new7 - x.old30 : null;
    const parts = mid === null ? [] : [['a3', x.old30, t('ageOld')], ['a2', mid, t('ageMid')], ['a1', x.new7, t('ageNew')]];
    const pace = C.pace(x), link = (p) => C.libraryUrl({ pageId: p.id, country: x.country });
    const who = pages.slice(0, 5).map((p) => `<a href="${esc(link(p))}" ${EXT}>${esc(p.name || p.id)}</a> (${p.n})`).join(', ') + (pages.length > 5 ? ' ' + esc(t('andMore', { n: pages.length - 5 })) : '');
    const right = busy ? '<span class="r spin"></span>' : `<button class="lnk r" data-act="xray" title="${esc(t('countedOn', { s: T.date(new Date(x.at).toISOString()) }))}">${I.again}${esc(t('refresh'))}</button>`;
    return blk(t('xrayTitle'), (pace && pace !== 'mixed' ? `<span class="pace ${pace}">${esc(t('pace_' + pace))}</span>` : '') + right,
      `<div class="big"><b>${T.num(x.total)}</b><span>${esc(t(x.mode === 'site' ? 'libSite' : 'libPage', { s: x.q || x.name || '' }))}<small>${esc(T.country(x.country))}${x.share < 0.95 ? '. ' + esc(t('shareNote', { p: Math.max(1, Math.round(x.share * 100)) })) : ''}</small></span></div>` +
      (x.total && parts.length ? `<div class="ages">${parts.filter((p) => p[1]).map((p) => `<i class="${p[0]}" style="flex:${p[1]} 1 0" title="${esc(T.num(p[1]) + ' · ' + p[2])}"></i>`).join('')}</div>` +
        `<div class="agk">${parts.map((p) => `<span><b><i class="${p[0]}"></i>${T.num(p[1])}</b>${esc(p[2])}</span>`).join('')}</div>` : '') +
      (pages.length ? `<p class="who">${esc(t('whoRuns'))}: ${who}, ${esc(t('sampleNote', { n: pages.reduce((s, p) => s + p.n, 0) }))}.</p>` : '') + trend(pts));
  }

  const scanning = () => `<div class="scan" role="status"><i></i><i></i><i></i></div><p class="pitch">${esc(t('xrayBusy'))}</p>`;
  function xrayBlock(S, o) {
    const busy = S.xbusy.has(o.landingKey), err = S.xerr.get(o.landingKey);
    if (o.library) return countBlock(S, o.library, (S.xr[o.library.key] || {}).pts, busy, o.pages);
    if (busy) return blk(t('xrayTitle'), '', scanning());
    if (!C.footprint(o, S.country)) return '';
    return blk(t('xrayTitle'), '', (err ? `<p class="state warn">${esc(t('xrayFail'))}</p>` : '') + `<p class="pitch">${esc(t('xrayPitch'))}</p><div class="go">${btn('xray', I.ray + esc(t('xrayRun')), 'primary')}${taste(S)}</div>`);
  }

  const shortUrl = (u) => { const x = String(u).replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, ''); return x.length > 44 ? x.slice(0, 43) + '…' : x; };
  function pageFacts(o) {
    const res = o.landing && o.landing.status === 'ok' ? o.landing : {};
    const co = res.checkout || (o.landingUrl ? C.detectCheckout(o.landingUrl) : null), store = C.isStore(res);
    const name = (c) => c.platform + (c.productId ? ' ' + c.productId : ''), read = res.status === 'ok';
    const exact = res.price && res.price.amount;
    const price = exact ? T.money(res.price.amount, res.price.currency) : (res.pricesSeen || []).slice(0, 3).join(', ');
    const tech = (res.tech || []).filter((x) => !/Pixel|tag$|YouTube|Vimeo|Wistia|VTurb|Vidalytics|Bunny|^Shopify$|^WooCommerce$/.test(x)).slice(0, 3);
    // an affiliate link is shown but not made clickable: a click would count for someone's campaign
    return (co ? factLink('Checkout', name(co), co.affiliateLink ? null : co.url)
      : !read || o.offerType === 'app' ? ''
        : res.checkoutLink ? factLink('Checkout', shortUrl(res.checkoutLink), res.checkoutLink)
          : fact('Checkout', store ? t('ownStore', { s: store }) : t(res.vslPlayer ? 'noCheckoutVideo' : res.quiz ? 'noCheckoutQuiz' : 'noCheckout'))) +
      (res.otherCheckouts || []).slice(0, 2).map((c) => fact('Checkout', name(c))).join('') +
      fact(t(exact ? 'price' : 'pricesSeen'), price, true) + fact('VSL', res.vslPlayer || (res.hasVideo ? t('f_video') : '')) + fact(t('tools'), tech.join(', '));
  }

  function pageBlock(S, o) {
    const url = safeUrl(o.landingUrl), res = o.landing, facts = pageFacts(o);
    const open = url && !C.isAffiliateRedirect(url) ? `<a class="lnk r" href="${esc(url)}" ${EXT}>${I.out}${esc(t('openLink'))}</a>` : '';
    if (!url) return '';
    if (S.checking.has(o.landingKey)) return blk(t('salesPage'), open, busyLine(t('checking')));
    const warn = res && res.status !== 'ok' ? `<p class="state warn">${esc(t('st_' + res.status))}${res.httpStatus ? ' (' + esc(res.httpStatus) + ')' : ''}</p>` : '';
    const list = facts ? `<dl class="facts">${facts}</dl>` : '';
    if ((res && res.status === 'ok') || (o.kind !== 'page' && o.kind !== 'checkout')) return list ? blk(t('salesPage'), open, list) : '';
    return blk(t('salesPage'), open, warn + list + (list ? '' : `<p class="pitch">${esc(t('pagePitch'))}</p>`) + `<div class="go">${btn('check', esc(t('checkPage')), 'primary')}${taste(S)}</div>`);
  }

  // Countries where Meta shows the reach of every ad
  const REACH = /^(BR|GB|AT|BE|BG|HR|CY|CZ|DK|EE|FI|FR|DE|GR|HU|IE|IT|LV|LT|LU|MT|NL|PL|PT|RO|SK|SI|ES|SE)$/;
  function reachBlock(S, o) {
    const a = o.audience;
    if (!a) return REACH.test(S.country) ? blk(t('reachTitle'), '', `<p class="pitch">${esc(t('reachHint'))}</p>`) : '';
    const total = a.ages.reduce((s, x) => s + x[1], 0) || 1, max = Math.max(1, ...a.ages.map((x) => x[1]));
    const pct = (n) => (n && n / total < 0.005 ? '<1%' : Math.round(n / total * 100) + '%');
    const ages = a.ages.filter((x) => /^\d/.test(x[0]) || x[1] / total >= 0.01).map((x) => [/^\d/.test(x[0]) ? x[0] : t('ageUnknown'), x[1]]);
    return blk(t('reachTitle'), '', `<div class="big"><b>${esc(T.short(a.reach))}</b><span>${esc(t('accounts'))}${known(a.women) ? `<small>${esc(t('women', { n: a.women }))}</small>` : ''}</span></div>` +
      (ages.length ? `<div class="aud" style="grid-template-columns:repeat(${ages.length},1fr)">${ages.map((x) => `<i style="height:${Math.max(4, x[1] / max * 100).toFixed(0)}%" title="${esc(x[0] + ': ' + pct(x[1]))}"></i>`).join('')}</div>` +
        `<div class="audk" style="grid-template-columns:repeat(${ages.length},1fr)">${ages.map((x) => `<span>${esc(x[0])}<br>${esc(pct(x[1]))}</span>`).join('')}</div>` : ''));
  }

  function textBlock(S, o) {
    const text = (o.topAdTexts || [])[0];
    if (!text) return '';
    // the button copies, whole, the ad whose text is shown here
    const from = (o.adIds || []).find((id) => { const a = S.norm.get(id); return a && String(a.text || a.title || '').trim().slice(0, 300) === text; });
    return blk(t('adText'), `<button class="lnk r" data-act="copy" data-ad="${esc(from || o.adIds[0])}">${I.copy}${esc(t('copyShort'))}</button>`, `<p class="quote">${esc(text)}</p>`);
  }

  function linksBlock(S, o, saved) {
    const fp = C.footprint(o, S.country) || o.fp;
    const all = fp ? C.libraryUrl(fp.mode === 'site' ? { q: fp.q, exact: true, country: fp.country } : { pageId: fp.pageId, country: fp.country }) : safeUrl(o.sampleAds && o.sampleAds[0] && o.sampleAds[0].libraryUrl);
    return '<section class="blk"><div class="acts">' + (saved ? (safeUrl(o.landingUrl) && !C.isAffiliateRedirect(o.landingUrl) ? `<a class="btn" href="${esc(o.landingUrl)}" ${EXT}>${I.out}${esc(t('salesPage'))}</a>` : '') : btn('see', esc(t('seeAds')))) + (all ? `<a class="btn" href="${esc(all)}" ${EXT}>${I.out}${esc(t('allAds'))}</a>` : '') + '</div></section>';
  }

  function offerBody(S, o) {
    const f = o.formats || {}, mix = [f.video ? t('videosN', { n: f.video }) : '', f.image ? t('imagesN', { n: f.image }) : ''].filter(Boolean).join(', ');
    const facts = fact(t('firstAd'), o.firstSeen ? T.date(o.firstSeen) : '') + fact(t('newLabel'), o.library ? '' : o.newAdsLast7Days || '') + fact(t('versionsLabel'), o.variations > o.activeAds ? o.variations : '') +
      fact(t('f_format'), mix) + fact(t('advertisersLabel'), o.library ? '' : o.advertiserNames.join(', ')) + fact(t('typeLabel'), T.typeLabel(o.offerType));
    const first = xrayBlock(S, o) + pageBlock(S, o), art = creatives(S, o);
    return (S.wide ? art + first : first + art) + reachBlock(S, o) + textBlock(S, o) + `<section class="blk"><dl class="facts">${facts}</dl></section>` + linksBlock(S, o);
  }

  // ------------------------------------------------------------------ saved offers
  function savedItem(S, s, scale) {
    const focus = S.focus === s.offerKey, h = s.fp && S.xr[s.fp.key];
    const o = Object.assign({}, s, { library: h && h.x ? { total: h.pts[h.pts.length - 1][1] } : s.library });
    const html = line(o, scale, `<div class="label">${esc(s.label)}</div>`, picture(s.thumb, s.format, s.label), star(true, 'unsave'), `data-act="expand" aria-expanded="${focus}" aria-label="${esc(s.label)}"`);
    return { key: s.offerKey, cls: 'offer' + (focus ? (S.wide ? ' sel' : ' open') : ''), html: html + (focus && !S.wide ? `<div class="body">${savedBody(S, s)}</div>` : '') };
  }
  function savedBody(S, s) {
    const h = s.fp && S.xr[s.fp.key], facts = pageFacts(s), url = safeUrl(s.landingUrl);
    return `<section class="blk note2"><textarea class="field" data-act="note" placeholder="${esc(t('notePh'))}" aria-label="${esc(t('notePh'))}">${esc(s.note || '')}</textarea>` +
      `<input class="field" data-act="tags" value="${esc((s.tags || []).join(', '))}" placeholder="${esc(t('tagsPh'))}" aria-label="${esc(t('tagsPh'))}"></section>` +
      (h && h.x ? countBlock(S, Object.assign({ share: 1 }, h.x), h.pts, S.xbusy.has(s.offerKey)) : !s.fp ? ''
        : blk(t('xrayTitle'), '', S.xbusy.has(s.offerKey) ? scanning() : `<p class="pitch">${esc(t('xrayPitch'))}</p><div class="go">${btn('xray', I.ray + esc(t('xrayRun')), 'primary')}${taste(S)}</div>`)) +
      (facts ? blk(t('salesPage'), '', `<dl class="facts">${facts}</dl>`) : '') +
      `<section class="blk"><dl class="facts">${fact(t('savedOn'), T.date(s.savedAt))}${fact(t('searchLabel'), s.search)}</dl></section>` + linksBlock(S, s, true);
  }

  // ------------------------------------------------------------------ discover
  const isoDaysAgo = (n) => { const d = new Date(Date.now() - n * 86400000); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  function discover(S) {
    const d = S.disc, m = D.market(d.country);
    const link = (q, exact) => C.libraryUrl({ q, exact, country: d.country, media: d.format || 'all', before: d.days ? isoDaysAgo(d.days) : null });
    const links = (list, exact) => `<div class="chips">${list.map((q) => { const [label, query] = Array.isArray(q) ? q : [q, q]; return `<a class="chip" href="${esc(link(query, exact))}">${esc(label)}</a>`; }).join('')}</div>`;
    const opt = (cc) => `<option value="${cc}" ${d.country === cc ? 'selected' : ''}>${esc(T.country(cc))}</option>`;
    return `<div class="disc"><h3>${esc(t('discTitle'))}</h3><div class="set"><div><span class="k">${esc(t('discCountry'))}</span><select data-act="d-country" aria-label="${esc(t('discCountry'))}">${D.COUNTRIES.map(opt).join('')}</select></div>` +
      `<div><span class="k">${esc(t('f_time'))}</span><div class="chips">${[0, 7, 30, 60, 90].map((n) => chip('d-days', n, n ? t('dplus', { n }) : t('f_any'), d.days === n)).join('')}</div></div>` +
      `<div><span class="k">${esc(t('f_format'))}</span><div class="chips">${['', 'video', 'image'].map((v) => chip('d-format', v, v ? t('f_' + v) : t('f_any'), d.format === v)).join('')}</div></div>` +
      `<div class="own" style="grid-template-columns:1fr auto"><input class="field" data-act="d-own" value="${esc(d.own)}" placeholder="${esc(t('discOwn'))}" aria-label="${esc(t('discOwn'))}">${btn('d-go', esc(t('discGo')), 'primary')}</div></div>` +
      `<div><h4>${esc(t('discPhrases'))}</h4>${links(m.phrases, true)}</div><div><h4>${esc(t('discNiches'))}</h4>${links(m.niches, false)}</div><div><h4>${esc(t('discCheckouts'))}</h4>${links(m.checkouts, true)}</div></div>`;
  }

  // ------------------------------------------------------------------ upsell, list, footer, full view
  function upsell(S) {
    return `<div class="up${S.flash ? ' flash' : ''}">${WAVES[1]}<div class="card"><h4>${esc(t('lockedTitle', { n: S.offers.length }))}</h4><p>${esc(t('lockedText', { n: CFG.freeOffers }))}</p>` +
      `<a class="btn primary" href="${esc(CFG.buyUrl)}" ${EXT}>${esc(t('getPro', { p: CFG.proPrice }))}</a> ${btn('settings', esc(t('haveKey')), 'ghost')}<p class="bill">${esc(t('billing'))}</p></div></div>`;
  }

  function visible(S) {
    return C.sortOffers(S.offers.filter((o) => (S.verdict === 'all' || o.verdict === S.verdict) && C.offerPasses(o, S.filters)), S.sort);
  }
  const savedList = (S) => Object.values(S.saved).filter((s) => !S.tag || (s.tags || []).includes(S.tag)).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));

  /** {items} for a keyed list, or {html} */
  function main(S) {
    if (S.tab === 'discover') return { html: discover(S) };
    if (S.tab === 'saved') {
      const all = Object.values(S.saved), list = savedList(S), tags = [...new Set(all.flatMap((s) => s.tags || []))].sort();
      if (!all.length) return { html: `<div class="empty">${esc(t('savedEmpty'))}</div>` + (S.pro ? '' : upsell(S)) };
      const scale = timeScale(list), items = [];
      if (tags.length) items.push({ key: 'tags', cls: '', html: `<div class="tools"><div class="chips">${tags.map((x) => chip('tag', x, x, S.tag === x)).join('')}</div></div>` });
      items.push(axis(scale), ...list.map((s) => savedItem(S, s, scale)));
      if (!S.pro) items.push({ key: 'used', cls: 'tail', html: esc(t('savesUsed', { n: all.length, m: CFG.freeSaves })) }, { key: 'up', cls: '', html: upsell(S) });
      return { items };
    }
    if (!S.offers.length) return { html: discover(S) };
    const list = visible(S), scale = timeScale(list), items = list.length ? [axis(scale)] : [];
    let sold = S.pro;
    for (const o of list) {
      if (!sold && isLocked(S, o)) { items.push({ key: 'up', cls: '', html: upsell(S) }); sold = true; }
      items.push(offerItem(S, o, scale));
    }
    if (!list.length) items.push({ key: 'none', cls: 'empty', html: `${esc(t('noneMatch'))}<br>${btn('f-clear', esc(t('clearFilters')), 'primary')}` });
    if (!sold && S.offers.length > CFG.freeOffers) items.push({ key: 'up', cls: '', html: upsell(S) });
    items.push({ key: 'tail', cls: 'tail', html: (list.length < S.offers.length ? esc(t('showing', { n: list.length, m: S.offers.length })) + '. ' : '') + esc(t('dataNote')) });
    return { items };
  }

  /** What the two group buttons do next: the first offers of the list without an X-ray, and without their page read. */
  function next(S) {
    const list = visible(S);
    return { rays: list.filter((o) => !o.library && C.footprint(o, S.country)).slice(0, CFG.xrayBatch),
      pages: list.filter((o) => o.landingUrl && !o.landing && !S.checking.has(o.landingKey) && (o.kind === 'page' || o.kind === 'checkout')).slice(0, CFG.checkBatch) };
  }
  const progress = (b) => `<span class="spin"></span>${esc(t('ofN', b))} · ${esc(t('stop'))}`;
  function foot(S) {
    const lock = S.pro ? '' : PRO;
    if (S.tab === 'offers' && S.offers.length) {
      const b = S.batch, todo = next(S), rays = todo.rays.length, pages = todo.pages.length;
      return (b ? btn('xrayTop', progress(b), 'grow') : rays ? btn('xrayTop', I.ray + esc(t('xrayTop', { n: rays })) + lock, 'primary') : '') +
        (S.pro && pages ? btn('checkTop', esc(t('checkTop', { n: pages })), rays || b ? '' : 'primary') : '') + btn('csv', 'CSV' + lock, '', `title="${esc(t('exportCsv'))}"`);
    }
    if (S.tab === 'saved' && Object.keys(S.saved).length) {
      const b = S.batch;
      return btn('refreshSaved', b ? progress(b) : I.again + esc(t('refreshAll')) + lock, b ? 'grow' : 'primary') + btn('csvSaved', 'CSV', '', `title="${esc(t('exportCsv'))}"`);
    }
    return '';
  }

  function side(S) {
    if (!S.wide || S.tab === 'discover') return '';
    const saved = S.tab === 'saved' && S.saved[S.focus], o = saved || S.offers.find((x) => x.offerKey === S.focus);
    if (!o || (!saved && isLocked(S, o))) return `<div class="empty">${esc(t('pickOffer'))}</div>`;
    return `<div class="open1 offer" data-key="${esc(o.offerKey)}"><div class="ttl">${stamp(o)}<div><h2>${esc(o.label)}</h2><p>${esc(T.verdict(o.verdict))}: ${esc(T.why(o))}</p></div></div><div class="body">${saved ? savedBody(S, o) : offerBody(S, o)}</div></div>`;
  }

  /** One ad, large: the video or image, its text and the buttons. */
  function viewer(S) {
    const v = S.view;
    if (!v) return '';
    const a = v.ad, m = v.files[v.f] || v.files[0], turn = v.ids.length > 1 || v.files.length > 1;
    const media = !m ? '' : m.kind === 'video' ? `<video src="${esc(m.small)}" ${m.thumb ? `poster="${esc(m.thumb)}"` : ''} controls autoplay playsinline></video>` : `<img src="${esc(m.url)}" alt="">`;
    const nav = (act, i, label) => `<button class="x" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}">${i}</button>`;
    return `<div class="viewer" data-act="v-close"><div class="sheet2" role="dialog" aria-label="${esc(a.advertiser || '')}" data-act="stay"><div class="media">${media}</div><div class="txt">` +
      `<div class="hd">${turn ? nav('v-prev', I.prev, t('prev')) + nav('v-next', I.next, t('next')) + `<span class="pitch">${esc(t('ofN', { n: v.i + 1, m: v.ids.length }))}</span>` : ''}${nav('v-close', I.close, t('close'))}</div>` +
      `<h3>${esc(a.advertiser || '')}</h3><p style="margin:0" class="pitch">${[known(a.days) ? t(a.active === false ? 'ranStopped' : 'running', { n: a.days }) : '', a.reach ? t('reach', { s: T.short(a.reach) }) : ''].filter(Boolean).map(esc).join(', ')}</p>` +
      `<div class="say">${esc(v.text || t('noText'))}</div><div class="acts">${btn('v-dl', I.down + esc(t(v.busy ? 'dlBusy' : 'dl')), 'primary', v.busy ? 'disabled' : '')}${v.text ? btn('v-copy', I.copy + esc(t('copyShort'))) : ''}` +
      `<a class="btn" href="${esc(a.libraryUrl)}" ${EXT}>${I.out}${esc(t('openInLibrary'))}</a></div></div></div></div>`;
  }

  /** The ticket on an ad card. */
  function ticket(S, o, id) {
    const parts = [];
    if (known(o.longestRunningDays)) parts.push(esc(dayText(o)));
    parts.push(o.library ? `<b class="lib">${esc(t('inLibrary', { n: T.num(o.library.total) }))}</b>` : esc(t('ads', { n: o.totalAds })));
    const mine = S.norm.get(id);
    if (mine && mine.reach) parts.push(`<b class="lib">${esc(t('reach', { s: T.short(mine.reach) }))}</b>`);
    else if (o.advertisers > 1 && !o.library) parts.push(esc(t('advertisers', { n: o.advertisers })));
    const saved = !!S.saved[o.offerKey], busy = S.dl.has(id), ray = S.xbusy.has(o.landingKey);
    const b = (act, i, label, cls, dis, tip) => `<button type="button" data-act="${act}" class="${cls || ''}" ${dis ? 'disabled' : ''} ${tip ? `title="${esc(tip)}"` : ''}>${i}${esc(label)}</button>`;
    return `<div class="tk"><button type="button" class="tp" data-act="open" title="${esc(T.why(o))}">${stamp(o)}<span class="tx"><b>${esc(T.verdict(o.verdict))}</b><span>${parts.join(', ')}</span></span></button>` +
      `<div class="ac">${b('dl', I.down, t(busy ? 'dlBusy' : 'dl'), '', busy)}${b('copy', I.copy, t('copyTiny'), '', false, t('copyShort'))}${b('save', I.save, t(saved ? 'savedShort' : 'save'), saved ? 'on' : '')}${b('xray', I.ray, t('xrayShort'), '', ray, t('xrayPitch'))}</div></div>`;
  }

  root.WOFView = { next, launcher, head, tabs, bar, sheet, main, foot, side, viewer, ticket, visible, savedList, filterCount, isLocked, isoDaysAgo, esc, safeUrl };
})(self);
