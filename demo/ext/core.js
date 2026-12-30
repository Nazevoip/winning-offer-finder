/* Winning Offer Finder — core logic shared by the content script, the background worker and the tests.
 * Same scoring as the Apify Actor (apify-winning-offer-finder/src/offers.py and landing.py).
 * No browser APIs here: plain functions on plain data. */
(function (root) {
  'use strict';

  const DAY = 86400000;

  // ------------------------------------------------------------------ checkout detection
  // [platform, category, host regex, product-id regex (runs on host+path+?query, last group wins), affiliate redirect?]
  const CHECKOUTS = [
    ['ClickBank', 'digital', /(^|\.)hop\.clickbank\.net$/i, null, true],
    ['ClickBank', 'digital', /(^|\.)(pay|orders)\.clickbank\.net$/i, /[?&](?:vvvv|vendor)=([\w-]+)/i, false],
    ['Digistore24', 'digital', /(^|\.)digistore24\.com$/i, /\/(?:redir|product|socialproof|buy)\/(\d+)/i, false],
    ['Digistore24', 'digital', /(^|\.)checkout-ds24\.com$/i, /\/product\/(\d+)/i, false],
    ['Hotmart', 'digital', /^pay\.hotmart\.com$/i, /^[^/]+\/([A-Z]\d{6,}[A-Z]?)/i, false],
    ['Hotmart', 'digital', /^go\.hotmart\.com$/i, /^[^/]+\/([A-Z]\d{6,}[A-Z]?)/i, true],
    ['Kiwify', 'digital', /^pay\.kiwify\.com(\.br)?$/i, /^[^/]+\/([\w-]{5,})/i, false],
    ['Eduzz', 'digital', /^(sun|chk)\.eduzz\.com$/i, /^[^/]+\/(\d+)/i, false],
    ['Monetizze', 'digital', /(^|\.)monetizze\.com\.br$/i, /\/(?:checkout|r)\/([A-Z0-9]+)/i, false],
    ['Braip', 'digital', /^ev\.braip\.com$/i, /\/(?:checkout|ref|pay)\/(\w+)/i, false],
    ['Ticto', 'digital', /^checkout\.ticto\.app$/i, /^[^/]+\/(\w+)/i, false],
    ['Perfect Pay', 'digital', /^(checkout|go)\.perfectpay\.com\.br$/i, /\/(?:pay\/)?([A-Z0-9]{6,})/i, false],
    ['Cakto', 'digital', /^pay\.cakto\.com\.br$/i, /^[^/]+\/(\w+)/i, false],
    ['Greenn', 'digital', /(^|\.)greenn\.com\.br$/i, /^[^\/]+\/(\d{3,})/i, false],
    ['Hubla', 'digital', /^pay\.hub\.la$/i, /^[^\/]+\/([\w-]{4,})/i, false],
    ['Kirvano', 'digital', /^pay\.kirvano\.com$/i, /^[^\/]+\/([\w-]{6,})/i, false],
    ['Lastlink', 'digital', /(^|\.)lastlink\.com$/i, /\/p\/([\w-]+)/i, false],
    ['Payt', 'digital', /^(checkout\.payt\.com\.br|payt\.site)$/i, /^[^\/]+\/([\w-]{4,})/i, false],
    ['Wiapy', 'digital', /^pay\.wiapy\.com$/i, /^[^\/]+\/([\w-]{4,})/i, false],
    ['Mercado Pago', 'payments', /^(mpago\.la|mpago\.li|link\.mercadopago\.com\.br)$/i, /^[^\/]+\/([\w-]{3,})/i, false],
    ['Mercado Pago', 'payments', /(^|\.)mercadopago\.com(\.[a-z]{2})?$/i, /[?&]pref_id=([\w-]+)/i, false],
    ['PagSeguro', 'payments', /^pag\.ae$/i, /^pag\.ae\/([\w-]{3,})/i, false],
    ['JVZoo', 'digital', /(^|\.)jvzoo\.com$/i, /\/[bc]\/(\d+\/\d+)/i, false],
    ['WarriorPlus', 'digital', /(^|\.)warriorplus\.com$/i, /\/o2\/(?:buy|a)\/(\w+\/\w+)/i, false],
    ['BuyGoods', 'digital', /(^|\.)buygoods\.com$/i, /[?&]product=(\d+)/i, false],
    ['Gumroad', 'digital', /(^|\.)gumroad\.com$/i, /^([\w-]+\.gumroad\.com\/l\/[\w-]+|gumroad\.com\/l\/[\w-]+)/i, false],
    ['Gumroad', 'digital', /^gum\.co$/i, /^gum\.co\/([\w-]+)/i, false],
    ['Payhip', 'digital', /(^|\.)payhip\.com$/i, /\/b\/(\w+)/i, false],
    ['Lemon Squeezy', 'digital', /\.lemonsqueezy\.com$/i, /^([\w-]+\.lemonsqueezy\.com\/(?:checkout\/)?buy\/[\w-]+)/i, false],
    ['Stan', 'digital', /^stan\.store$/i, /^stan\.store\/([\w.-]+(?:\/p\/[\w-]+)?)/i, false],
    ['Whop', 'digital', /^whop\.com$/i, /^whop\.com\/(?!discover|login|signup|blog)([\w-]+)/i, false],
    ['Skool', 'course', /^(www\.)?skool\.com$/i, /^(?:www\.)?skool\.com\/(?!discovery|signup|login|pricing)([\w-]+)/i, false],
    ['Kajabi', 'course', /\.mykajabi\.com$/i, /\/offers\/(\w+)/i, false],
    ['Teachable', 'course', /\.teachable\.com$/i, /^([\w-]+\.teachable\.com\/p\/[\w-]+)/i, false],
    ['Thinkific', 'course', /\.thinkific\.com$/i, /^([\w-]+\.thinkific\.com\/(?:courses|enroll|bundles)\/[\w-]+)/i, false],
    ['Podia', 'course', /\.podia\.com$/i, /^([\w-]+\.podia\.com\/[\w-]+)/i, false],
    ['Udemy', 'course', /(^|\.)udemy\.com$/i, /\/course\/([\w-]+)/i, false],
    ['ThriveCart', 'funnel', /\.thrivecart\.com$/i, /^([\w-]+\.thrivecart\.com\/[\w-]+)/i, false],
    ['SamCart', 'funnel', /\.samcart\.com$/i, /^([\w-]+\.samcart\.com\/(?:products|checkout)\/[\w-]+)/i, false],
    ['ClickFunnels', 'funnel', /\.(my)?clickfunnels\.com$/i, null, false],
    ['Systeme.io', 'funnel', /(^|\.)systeme\.io$/i, null, false],
    ['Stripe', 'payments', /^buy\.stripe\.com$/i, /^buy\.stripe\.com\/(\w+)/i, false],
    ['Stripe', 'payments', /^checkout\.stripe\.com$/i, null, false],
    ['PayPal', 'payments', /(^|\.)paypal\.(com|me)$/i, null, false],
    ['Shopify', 'ecommerce', /\.myshopify\.com$/i, /^([\w-]+\.myshopify\.com\/products\/[\w-]+)/i, false],
    ['Amazon', 'ecommerce', /(^|\.)amazon\.[a-z.]+$/i, /\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i, false],
    ['Etsy', 'ecommerce', /(^|\.)etsy\.com$/i, /\/listing\/(\d+)/i, false],
    ['AliExpress', 'ecommerce', /(^|\.)aliexpress\.[a-z.]+$/i, /\/item\/(\d+)/i, false],
    ['TikTok Shop', 'ecommerce', /^shop\.tiktok\.com$/i, /(\d{12,})/i, false],
    ['Mercado Livre', 'ecommerce', /(^|\.)mercadoli[vb]re\.com(\.[a-z]{2})?$/i, /(ML[A-Z]-?\d+)/i, false],
    ['Shopee', 'ecommerce', /(^|\.)shopee\.[a-z.]+$/i, /-i\.(\d+\.\d+)/i, false],
    ['Calendly', 'lead', /^calendly\.com$/i, /^calendly\.com\/([\w-]+)/i, false],
    ['Typeform', 'lead', /\.typeform\.com$/i, /\/to\/(\w+)/i, false],
    ['Google Forms', 'lead', /^(forms\.gle|docs\.google\.com)$/i, /(?:forms\.gle\/|\/forms\/d\/e?\/?)([\w-]+)/i, false],
  ];
  const OFFER_TYPES = {
    digital: 'digital', course: 'digital', funnel: 'digital', payments: 'checkout', ecommerce: 'ecommerce', lead: 'lead',
  };
  const PAGE_LEVEL = new Set(['ClickFunnels', 'Systeme.io', 'ClickBank', 'Stripe']);

  function parseUrl(u) {
    try { return new URL(/^[a-z]+:\/\//i.test(u) ? u : 'https://' + u); } catch (e) { return null; }
  }

  function detectCheckout(url) {
    if (!url || typeof url !== 'string') return null;
    const p = parseUrl(url);
    if (!p || !p.hostname) return null;
    const host = p.hostname.toLowerCase();
    const bare = host.replace(/^www\./, '');
    const target = bare + p.pathname + (p.search || '');
    for (const [platform, category, hrx, prx, aff] of CHECKOUTS) {
      if (!hrx.test(host)) continue;
      let pid = null;
      if (platform === 'ClickBank' && aff) {
        const labels = host === 'hop.clickbank.net' ? [] : host.split('.hop.clickbank.net')[0].split('.');
        pid = p.searchParams.get('vendor') || p.searchParams.get('v') || (labels.length ? labels[labels.length - 1] : null) || null;
      } else if (prx) {
        const m = target.match(prx);
        if (m) {
          const groups = m.slice(1).filter(Boolean);
          pid = groups.length ? groups[groups.length - 1] : null;
        }
      }
      return { platform, category, productId: pid, url, affiliateLink: aff };
    }
    if (p.searchParams.has('hop') || p.searchParams.has('hopId') || p.searchParams.has('cbfid')) {
      return { platform: 'ClickBank', category: 'digital', productId: null, url, affiliateLink: false };
    }
    return null;
  }

  function isAffiliateRedirect(url) {
    const co = detectCheckout(url);
    return !!(co && co.affiliateLink);
  }

  // ------------------------------------------------------------------ sales page analysis
  const TECH = {
    'Shopify': /cdn\.shopify\.com|Shopify\.theme|\.myshopify\.com/i,
    'WooCommerce': /plugins\/woocommerce\/|class=["'][^"']*\bwoocommerce\b|wc-ajax=/i,
    'WordPress': /\/wp-content\/|\/wp-includes\//i,
    'Elementor': /elementor/i,
    'ClickFunnels': /clickfunnels\.com|cfAddPolyfill/i,
    'Systeme.io': /systeme\.io/i,
    'Kajabi': /kajabi/i,
    'GoHighLevel': /leadconnectorhq|msgsndr\.com|gohighlevel/i,
    'Webflow': /webflow\.(com|io)|data-wf-page/i,
    'Wix': /wixstatic\.com|static\.parastorage\.com/i,
    'Framer': /framerusercontent\.com|framer\.com\//i,
    'VTurb': /vturb|converteai\.net/i,
    'Vidalytics': /vidalytics/i,
    'Inlead quiz': /inlead\.digital/i,
    'UTMify': /utmify/i,
    'Bunny Stream': /vz-[\w-]+\.b-cdn\.net|mediadelivery\.net/i,
    'Lovable': /lovable\.(app|dev)/i,
    'Wistia': /wistia\.(com|net)/i,
    'Vimeo': /player\.vimeo\.com/i,
    'YouTube embed': /youtube(-nocookie)?\.com\/embed/i,
    'Meta Pixel': /connect\.facebook\.net\/[^"']*fbevents|fbq\(\s*['"]init/i,
    'TikTok Pixel': /analytics\.tiktok\.com|ttq\.load/i,
    'Google Ads tag': /googleadservices\.com|gtag\/js\?id=AW-/i,
  };
  const VSL_PLAYERS = new Set(['VTurb', 'Vidalytics', 'Wistia', 'Bunny Stream']);
  const VIDEO = new Set([...VSL_PLAYERS, 'Vimeo', 'YouTube embed']);
  // Prices the way sales pages write them: "US$ 47", "$ 97.000 COP", "12x de R$ 9,70", "29,90 €". "$10k" and "$5 million" are claims, not prices.
  const NUM = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`, CODES = 'USD|EUR|GBP|BRL|MXN|COP|CLP|ARS|PEN|CAD|AUD|INR', END = '(?![a-z0-9À-ÿ])';
  const PRICE = new RegExp(String.raw`(?<![A-Za-z0-9_$])(?:(\d{1,2}) ?(?:x|vezes|parcelas|cuotas|pagos|payments|installments) ?(?:de |of )?)?` +
    String.raw`(US\$|U\$[SD]?|R\$|MX\$|AU?\$|CA?\$|S/\.?|\$|€|£|₹|(?:${CODES})(?: ?\$)?) ?(${NUM})` +
    String.raw`(?![\d%]|[.,]\d| ?(?:k|mil|mm?|bn?|millions?|millones|milh[õÕo]es|thousand|billions?)${END})(?: ?(${CODES})(?! ?\$? ?\d)${END})?`, 'gi');
  const PRICE_AFTER = new RegExp(String.raw`(?<![0-9.,$€£₹])(${NUM}) ?(?:(€|EUR)|(${CODES})(?! ?\$? ?\d))${END}`, 'gi');
  const CURRENCY = { USD: 'US$', U$: 'US$', U$S: 'US$', U$D: 'US$', EUR: '€', GBP: '£', BRL: 'R$', MXN: 'MX$', INR: '₹', PEN: 'S/', 'S/.': 'S/', CAD: 'C$', CA$: 'C$', AUD: 'A$', AU$: 'A$' };
  const DOLLARS = new Set(['US$', 'MX$', 'C$', 'A$', 'COP', 'CLP', 'ARS']);     // all of them can be written as a plain "$"
  const BLOCK_MARKERS = /cf-chl|challenge-platform|just a moment\.\.\.|attention required|captcha|access denied|px-captcha|perimeterx|datadome/i;

  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  function unescapeHtml(s) {
    return String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    });
  }

  function visibleText(html) {
    return unescapeHtml(html
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  }

  function metaContent(html, name) {
    const n = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pats = [
      new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]*content=["']([^"']*)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${n}["']`, 'i'),
    ];
    for (const re of pats) {
      const m = html.match(re);
      if (m && m[1].trim()) return unescapeHtml(m[1].trim()).slice(0, 300);
    }
    return null;
  }

  function toFloat(num) {
    let s = num.replace(/ /g, '');
    s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    const v = parseFloat(s);
    return Number.isFinite(v) ? v : null;
  }

  function currencyOf(raw) {
    if (!raw) return null;
    if (/^(?:BRL|MXN|COP|CLP|ARS|PEN|CAD|AUD|INR|S\/)/i.test(raw) && raw !== raw.toUpperCase()) return null;     // "pen 12" and "s/ 2" are words
    const k = raw.toUpperCase().replace(/^([A-Z]{3}) ?\$$/, '$1');
    return CURRENCY[k] || k;
  }

  /** Amounts in the order of the page. A plain "$47" gives way to "US$ 47" when the page says which dollar it is. */
  function pricesInText(text, limit = 8) {
    const found = [], out = [], plain = new Map(), named = new Set(), seen = new Set();
    for (const m of text.matchAll(PRICE)) {
      const code = currencyOf(m[4]), cur = currencyOf(m[2]);
      if (cur) found.push([m.index, m[1], cur === '$' && code ? code : cur, m[3], false]);
    }
    for (const m of text.matchAll(PRICE_AFTER)) {
      const cur = currencyOf(m[2] || m[3]);
      if (cur) found.push([m.index, null, cur, m[1], cur === '€']);
    }
    for (const [, times, cur, num, after] of found.sort((x, y) => x[0] - y[0])) {
      const val = toFloat(num);
      if (val === null || val <= 0 || val > 100000) continue;
      const x = times ? Number(times) + 'x ' : '', id = x + val;
      const s = x + (after ? num + ' €' : '$€£'.includes(cur) ? cur + num : cur + ' ' + num);
      if (seen.has(cur + id) || (cur === '$' && named.has(id))) continue;     // "R$ 67,00" and "R$ 67" are one price
      seen.add(cur + id);
      if (DOLLARS.has(cur)) named.add(id);
      if (DOLLARS.has(cur) && plain.has(id)) { out[plain.get(id)] = s; plain.delete(id); continue; }
      if (cur === '$') plain.set(id, out.length);
      out.push(s);
    }
    return out.slice(0, limit);
  }

  function jsonLdPrice(html) {
    const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].slice(0, 10);
    for (const b of blocks) {
      let data;
      try { data = JSON.parse(b[1].trim()); } catch (e) { continue; }
      const stack = [data];
      while (stack.length) {
        const node = stack.pop();
        if (Array.isArray(node)) { stack.push(...node.slice(0, 50)); continue; }
        if (!node || typeof node !== 'object') continue;
        if (node.offers) {
          for (const off of [].concat(node.offers).slice(0, 5)) {
            if (!off || typeof off !== 'object') continue;
            const amount = parseFloat(String(off.price ?? off.lowPrice ?? '').replace(/,/g, ''));
            if (amount > 0) return { amount, currency: off.priceCurrency || null, source: 'structured data' };
          }
        }
        for (const v of Object.values(node)) if (v && typeof v === 'object') stack.push(v);
      }
    }
    return null;
  }

  /** Known checkouts among the links of a page: links with a product ID first, then the most repeated. */
  function rankCheckouts(urls, baseUrl) {
    const found = new Map(), counts = new Map();
    for (let u of urls.slice(0, 5000)) {
      u = u.replace(/\\\//g, '/');
      let full;
      try { full = new URL(unescapeHtml(u), baseUrl).href; } catch (e) { continue; }
      const co = detectCheckout(full);
      if (!co || co.category === 'lead' || (!co.productId && !PAGE_LEVEL.has(co.platform))) continue;
      const k = co.platform + '|' + (co.productId || '').toLowerCase();
      if (!found.has(k)) found.set(k, co);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return [...found.keys()].sort((a, b) => {
      const pa = a.split('|')[1] ? 1 : 0, pb = b.split('|')[1] ? 1 : 0;
      return pb - pa || counts.get(b) - counts.get(a);
    }).map(k => found.get(k));
  }

  /** The page names its own checkout link (checkoutUrl: "https://…") but the platform behind it is not known. */
  function namedCheckoutLink(code) {
    const m = code.match(/\bcheckout[_-]?(?:url|link|href)["']?\s*[:=]\s*["'`](https?:\\?\/\\?\/[^"'`\s<>]+)["'`]/i);
    const url = m && m[1].replace(/\\\//g, '/');
    return url && parseUrl(url) && !/\$\{|\{\{/.test(url) ? url : null;
  }

  const LIBRARY_FILES = /\/wp-(?:content|includes)\/|\/cdn-cgi\/|jquery|bootstrap|polyfill|framework|webpack|runtime|vendor|react[.-]|gtm|analytics|pixel|swiper/i;

  /** The page's own script files (same site, no libraries), the most telling names first. */
  function ownScripts(html, baseUrl, limit = 3) {
    const base = parseUrl(baseUrl);
    if (!base) return [];
    const out = new Map();
    for (const m of html.matchAll(/<(?:script\b[^>]*?\bsrc|link\b[^>]*?\brel=["']modulepreload["'][^>]*?\bhref)\s*=\s*["']([^"']+)["']/gi)) {
      let u;
      try { u = new URL(unescapeHtml(m[1]), baseUrl); } catch (e) { continue; }
      if (u.hostname !== base.hostname || !/^https?:$/.test(u.protocol) || !/\.m?js$/i.test(u.pathname) || LIBRARY_FILES.test(u.pathname)) continue;
      out.set(u.pathname, u.href);
    }
    const plain = (u) => (/(?:index|main|app|page|quiz|offer|oferta|checkout|config|funnel)[^/]*$/i.test(u) ? 0 : 1);
    return [...out.values()].sort((a, b) => plain(a) - plain(b)).slice(0, limit);
  }

  /** Adds what the page's own scripts say. App-style pages (React, Vue, Lovable) and quizzes keep the buy link there,
   *  not in the HTML. The files are read as text and never run. */
  function addScripts(page, texts, baseUrl) {
    const code = texts.join('\n').replace(/\\u002[fF]/g, '/').replace(/\\x2[fF]/g, '/').replace(/\\\//g, '/');
    if (!code || page.checkout) return page;
    const links = [...code.matchAll(/https?:\/\/[^\s"'`<>)\\]+/g)];
    const cos = rankCheckouts(links.map(m => m[0]), baseUrl).filter(c => c.productId);
    if (cos.length && cos.length <= 4) {     // more than that is a catalog: no single product to name
      page.checkout = cos[0];
      page.otherCheckouts = cos.slice(1, 4).map(c => ({ platform: c.platform, productId: c.productId }));
      page.checkoutLink = null;
    } else if (!page.checkoutLink) {
      page.checkoutLink = namedCheckoutLink(code);
    }
    for (const k of VSL_PLAYERS) if (!page.tech.includes(k) && TECH[k].test(code)) page.tech.push(k);
    page.vslPlayer = page.vslPlayer || page.tech.find(t => VSL_PLAYERS.has(t)) || null;
    page.hasVideo = page.hasVideo || !!page.vslPlayer;
    if (page.checkout && !page.price && !page.pricesSeen.length) {
      // Only prices written next to a checkout link: the rest of the script is sales talk ("it costs $1,000 a month").
      const near = links.filter(m => { const c = detectCheckout(m[0]); return c && c.productId && c.category !== 'lead'; }).slice(0, 12)
        .map(m => code.slice(Math.max(0, m.index - 1000), m.index + 1000)).join(' | ').replace(/\\u00a0|\\xa0|\u00a0|&nbsp;/gi, ' ');
      // "$1" in code is a text placeholder, not a price: a bare $ needs cents
      page.pricesSeen = pricesInText(near, 40).filter(s => !/^\$\d+$/.test(s)).slice(0, 8);
    }
    return page;
  }

  /** Worth reading the scripts: nothing found yet and it is not a store with its own cart. */
  function wantsScripts(page) {
    return !page.checkout && !isStore(page);
  }

  /** Shopify, or WooCommerce on a normal product page. On a video sales page the plugin alone proves nothing. */
  function isStore(land) {
    const tech = land.tech || [];
    return tech.includes('Shopify') ? 'Shopify' : tech.includes('WooCommerce') && !land.vslPlayer ? 'WooCommerce' : null;
  }

  function analyzeHtml(html, baseUrl) {
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const lang = html.match(/<html[^>]+lang=["']?([\w-]+)/i);
    const raw = [...html.matchAll(/(?:href|src|action|data-href|data-url|data-link)\s*=\s*["']([^"'#][^"']{3,})["']/gi)].map(m => m[1]);
    for (const m of html.matchAll(/https?:\\?\/\\?\/[^\s"'<>)]+/g)) raw.push(m[0]);
    const checkouts = rankCheckouts(raw, baseUrl);
    const tech = Object.entries(TECH).filter(([, re]) => re.test(html)).map(([k]) => k);
    const text = visibleText(html);
    const real = (s) => (s && !/\{\{|\}\}|\[\[|\]\]|\$\{/.test(s) ? s : null); // skip unrendered templates
    const pageTitle = real(title ? unescapeHtml(title[1].replace(/\s+/g, ' ')).trim().slice(0, 200) : null);
    return {
      pageTitle,
      headline: real(h1 ? visibleText(h1[1]).slice(0, 200) : null),
      description: metaContent(html, 'description') || metaContent(html, 'og:description'),
      siteName: metaContent(html, 'og:site_name'),
      language: lang ? lang[1] : null,
      checkout: checkouts[0] || null,
      otherCheckouts: checkouts.slice(1, 4).map(c => ({ platform: c.platform, productId: c.productId })),
      checkoutLink: checkouts.length ? null : namedCheckoutLink(html),
      quiz: tech.includes('Inlead quiz') || /\bquiz/i.test(baseUrl + ' ' + (pageTitle || '')),
      tech,
      hasVideo: tech.some(t => VIDEO.has(t)) || /<video\b/i.test(html),
      vslPlayer: tech.find(t => VSL_PLAYERS.has(t)) || null,
      price: jsonLdPrice(html),
      pricesSeen: pricesInText(text),
      words: text ? text.split(' ').length : 0,
    };
  }

  function looksBlocked(status, text) {
    return [401, 403, 429, 503].includes(status) || (text.length < 20000 && BLOCK_MARKERS.test(text.slice(0, 20000)));
  }

  // ------------------------------------------------------------------ Meta Ad Library data
  const LIBRARY_HOSTS = ['facebook.com/ads/library', 'ads.tiktok.com', 'library.tiktok.com', 'adstransparency.google.com', 'linkedin.com/ad-library'];
  const NOT_LANDING = ['fbcdn.net', 'tiktokcdn', 'ibyteimg.com', 'googlesyndication.com', 'googleusercontent.com', 'licdn.com', 'akamaized.net'];
  const MESSAGE_HOSTS = ['facebook.com', 'fb.com', 'instagram.com', 'm.me', 'wa.me', 'api.whatsapp.com', 'whatsapp.com', 't.me', 'messenger.com', 'fb.me'];
  const TRACKING = /^(utm_|fbclid|gclid|ttclid|gbraid|wbraid|msclkid|mc_|_hs|ref$|src$|campaign|adset|ad_id|adid|placement|pixel|cid$|sub\d|subid|clickid|click_id|aff_sub|fbc|fbp)/i;
  const KEEP_TWO = new Set(['products', 'product', 'p', 'item', 'dp', 'l', 'b', 'c', 'courses', 'course', 'offers', 'offer', 'collections', 'app', 'apps', 'store', 's']);

  /** Find every Meta ad object (has ad_archive_id + snapshot) inside any parsed JSON. */
  function findAds(json, out = []) {
    const stack = [json];
    while (stack.length) {
      const n = stack.pop();
      if (!n || typeof n !== 'object') continue;
      if (Array.isArray(n)) { for (let i = n.length - 1; i >= 0; i--) stack.push(n[i]); continue; }
      if (n.ad_archive_id && (n.snapshot || n.start_date)) { out.push(n); continue; }
      for (const k in n) { const v = n[k]; if (v && typeof v === 'object') stack.push(v); }
    }
    return out;
  }

  /** Parse a GraphQL / embedded response body (may hold several JSON documents, one per line). */
  function adsFromText(text) {
    if (typeof text !== 'string' || text.indexOf('ad_archive_id') < 0) return [];
    const body = text.replace(/^for \(;;\);/, '');
    const out = [];
    let parsedAll = false;
    try { findAds(JSON.parse(body), out); parsedAll = true; } catch (e) { /* several documents */ }
    if (!parsedAll) {
      for (const line of body.split('\n')) {
        const t = line.trim();
        if (!t || t.indexOf('ad_archive_id') < 0) continue;
        try { findAds(JSON.parse(t), out); } catch (e) { /* skip */ }
      }
    }
    return out;
  }

  /** A results page of the Ad Library, read as text: how many active ads it has in total, and the first ones. */
  function pageResults(html) {
    const m = String(html || '').match(/"search_results_connection":\{"count":(\d+)/);
    const ads = new Map();
    for (const s of String(html || '').matchAll(/<script[^>]+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      for (const a of adsFromText(s[1])) ads.set(String(a.ad_archive_id), a);
    }
    return { count: m ? Number(m[1]) : null, ads: [...ads.values()] };
  }

  /** Reach and audience from the "See ad details" window (Meta shows them for ads delivered in Brazil, the EU and the UK). */
  function detailsFromText(text) {
    if (typeof text !== 'string' || !/"(eu_)?total_reach"/.test(text)) return null;
    for (const line of text.replace(/^for \(;;\);/, '').split('\n')) {
      let json;
      try { json = JSON.parse(line); } catch (e) { continue; }
      const stack = [json];
      while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== 'object') continue;
        const reach = Number(n.total_reach || n.eu_total_reach);
        if (reach > 0) {
          let men = 0, women = 0;
          const ages = new Map(), countries = [];
          for (const c of n.age_country_gender_reach_breakdown || []) {
            if (c && c.country) countries.push(c.country);
            for (const a of (c && c.age_gender_breakdowns) || []) {
              const m = Number(a.male) || 0, w = Number(a.female) || 0, sum = m + w + (Number(a.unknown) || 0);
              men += m; women += w;
              if (a.age_range) ages.set(a.age_range, (ages.get(a.age_range) || 0) + sum);
            }
          }
          return { reach, women: men + women ? Math.round(women / (men + women) * 100) : null, countries,
            ages: [...ages.entries()].filter((x) => x[1] > 0).sort((a, b) => parseInt(a[0], 10) - parseInt(b[0], 10)) };
        }
        for (const k in n) if (n[k] && typeof n[k] === 'object') stack.push(n[k]);
      }
    }
    return null;
  }

  /** Every video and image of an ad, best quality first, without repeats. */
  function adMedia(raw) {
    const sn = (raw && raw.snapshot) || {}, out = [], seen = new Set();
    const ok = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);
    for (const list of [sn.videos, sn.images, sn.cards, sn.extra_videos, sn.extra_images]) {
      for (const x of Array.isArray(list) ? list : []) {
        if (!x) continue;
        const video = ok(x.video_hd_url) || ok(x.video_sd_url), image = ok(x.original_image_url) || ok(x.resized_image_url);
        const url = video || image;
        if (!url || seen.has(url.split('?')[0])) continue;
        seen.add(url.split('?')[0]);
        out.push(video ? { kind: 'video', url, small: ok(x.video_sd_url) || url, thumb: ok(x.video_preview_image_url) }
          : { kind: 'image', url, small: ok(x.resized_image_url) || url, thumb: ok(x.resized_image_url) || url });
      }
    }
    return out;
  }

  /** The whole copy of an ad: main text, the text of each card, then the headline. */
  function adText(raw) {
    const sn = (raw && raw.snapshot) || {};
    const clean = (x) => String(x || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
    const cards = Array.isArray(sn.cards) ? sn.cards.filter(Boolean) : [];
    const all = [sn.body && (sn.body.text || (sn.body.markup && sn.body.markup.__html))].concat(cards.map((c) => c.body), sn.title, cards.map((c) => c.title)).map(clean);
    return [...new Set(all.filter((x) => x && !/\{\{/.test(x)))].join('\n\n');
  }

  // Sites that many different sellers share: an ad count for the whole site would say nothing about one offer.
  const SHARED_HOST = /(^|\.)(google\.[a-z.]+|amzn\.(to|eu|com)|telegram\.me|linktr\.ee|bit\.ly|tinyurl\.com|encurtador\.com\.br|hotm\.art|beacons\.ai|linkin\.bio|bio\.link|lnk\.bio|taplink\.cc|forms\.gle|youtube\.com|youtu\.be|tiktok\.com|linkedin\.com|x\.com|twitter\.com|pinterest\.com|spotify\.com|sympla\.com\.br|eventbrite\.[a-z.]+|notion\.so|canva\.com|canva\.site|medium\.com|substack\.com|zoom\.us|sendflow\.com\.br|sndflw\.com|apps\.apple\.com|itunes\.apple\.com|onelink\.me|app\.link|page\.link|ebay\.[a-z.]+|walmart\.com|temu\.com|shein\.com|magazineluiza\.com\.br|magazinevoce\.com\.br|americanas\.com\.br|olx\.com\.br|enjoei\.com\.br|instacart\.com|mikmak\.ai|amazon\.[a-z.]+|etsy\.com|kickstarter\.com|indiegogo\.com|gofundme\.com|vakinha\.com\.br|udemy\.com|coursera\.org|skool\.com|meetup\.com|airbnb\.[a-z.]+|booking\.com|viator\.com|getyourguide\.com|shopee\.[a-z.]+|mercadoli[vb]re\.[a-z.]+|aliexpress\.com|target\.com|bestbuy\.com|ticketmaster\.[a-z.]+|ingresse\.com|eventim\.[a-z.]+|ifood\.com\.br|ubereats\.com|doordash\.com|airtable\.com|github\.com|reddit\.com|discord\.(gg|com)|threads\.(net|com)|chatgpt\.com)$/i;

  // On these a seller has a subdomain; on the bare domain the pages of everyone are mixed.
  const SHARED_ROOT = /^(inlead\.(digital|cloud)|typeform\.com|wixsite\.com|hotmart\.com|kiwify\.com(\.br)?|eduzz\.com|monetizze\.com\.br|cakto\.com\.br|kirvano\.com|ticto\.(app|com\.br)|hub\.la|lovable\.app|vercel\.app|netlify\.app|github\.io|web\.app|pages\.dev|carrd\.co|webflow\.io|framer\.website|wordpress\.com|blogspot\.com|kpages\.online|greatpages\.com\.br)$/i;

  /** How to count one offer in the whole library: by its site, or by its advertiser when the site is shared (checkouts, apps, messages). */
  function footprint(o, country) {
    const cc = country || 'ALL', host = o.landingDomain;
    if (o.kind === 'page' && host && /\./.test(host) && !SHARED_HOST.test(host) && !SHARED_ROOT.test(host) && !(o.landingUrl && detectCheckout(o.landingUrl))) {
      return { key: 'd:' + host + '|' + cc, mode: 'site', q: host, country: cc };
    }
    const page = (o.pages || [])[0];
    return page ? { key: 'p:' + page.id + '|' + cc, mode: 'page', pageId: page.id, name: page.name, country: cc } : null;
  }

  /** Path of an Ad Library search. q + exact: words or a site; pageId: one advertiser; before: only ads already running on that day. */
  function libraryPath(o) {
    const p = new URLSearchParams({ active_status: 'active', ad_type: 'all', country: o.country || 'ALL', media_type: o.media || 'all' });
    if (o.pageId) { p.set('search_type', 'page'); p.set('view_all_page_id', o.pageId); }
    else { p.set('search_type', o.exact ? 'keyword_exact_phrase' : 'keyword_unordered'); p.set('q', o.exact ? '"' + o.q + '"' : o.q || ''); }
    if (o.before) { p.set('start_date[min]', ''); p.set('start_date[max]', o.before); }
    return '/ads/library/?' + p;
  }
  const libraryUrl = (o) => 'https://www.facebook.com' + libraryPath(o);

  // Click counters of ad servers: the address says nothing about the page behind it, and opening it would count as a click.
  const AD_TRACKER = /(^|\.)(doubleclick\.net|dartsearch\.net|adform\.net|flashtalking\.com|serving-sys\.com|adsrvr\.org|atdmt\.com|sitescout\.com|everesttech\.net|xg4ken\.com|mookie1\.com)$/i;

  function cleanUrl(u) {
    if (typeof u !== 'string') return null;
    u = u.trim();
    if (!u || /\s/.test(u)) return null;
    if (u.startsWith('//')) u = 'https:' + u;
    if (!/^https?:\/\//i.test(u)) {
      if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u)) u = 'https://' + u; else return null;
    }
    const p = parseUrl(u);
    if (!p) return null;
    const host = p.hostname.toLowerCase();
    if (['l.facebook.com', 'lm.facebook.com', 'l.instagram.com'].includes(host) && p.searchParams.get('u')) {
      return cleanUrl(p.searchParams.get('u'));
    }
    if (AD_TRACKER.test(host)) {        // keep only the page it leads to, when the address says it
      const m = /https?(?::|%3A)(?:\/|%2F){2}\S+/i.exec(u.slice(8));
      if (!m) return null;
      if (!/%3A/i.test(m[0].slice(0, 9))) return cleanUrl(m[0]);
      try { return cleanUrl(decodeURIComponent(m[0].split(/[&;]/)[0])); } catch (e) { return null; }
    }
    return u;
  }

  function hostOf(u) {
    const p = parseUrl(u);
    return p ? p.hostname.toLowerCase().replace(/^www\./, '') : '';
  }

  function isLanding(u) {
    if (!u) return false;
    const low = u.toLowerCase();
    return !LIBRARY_HOSTS.concat(NOT_LANDING).some(h => low.includes(h));
  }

  function stripTracking(u) {
    const p = parseUrl(u);
    if (!p) return u;
    const q = p.search.replace(/^\?/, '').split('&').filter(x => x && !TRACKING.test(x.split('=')[0]) && !/\{\{|%7b%7b/i.test(x));
    return 'https://' + hostOf(u) + p.pathname.replace(/\/+$/, '') + (q.length ? '?' + q.join('&') : '');
  }

  const LOCALE = /^(?:(?:pt|br|en|us|es|mx|ar|cl|pe|co|uy|py|ec|bo|fr|de|it|uk|gb|ca|au|nz|ie|nl|be|ch|at|se|no|dk|fi|pl|cz|hu|ro|gr|tr|in|sg|ph|jp|kr|za)(?:[-_](?:pt|br|en|us|es|mx|ar|cl|pe|co|uy|py|ec|bo|fr|de|it|uk|gb|ca|au|nz|ie|nl|be|ch|at|se|no|dk|fi|pl|cz|hu|ro|gr|tr|in|sg|ph|jp|kr|za))?|eu|lat|latam|int|intl|global)$/;
  const OPAQUE = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{13,}|[0-9a-f]{16,}|[a-z]{0,4}-?\d{5,}(?:-.*)?|(?=(?:.*?[a-z]\d){3})[a-z0-9]{14,})$/;          // a code, not a name: /social/67bcad58..., /evento/123456
  /** How many parts of the path tell one offer from another. Versions of one page (/lp/a, /lp/b) stay together. */
  function pathDepth(host, segs) {
    let n = segs.length > 1 && LOCALE.test(segs[0]) ? 2 : 1;
    if (KEEP_TWO.has(segs[n - 1])) n++;
    if (SHARED_HOST.test(host)) n = Math.max(n, host === 'docs.google.com' ? 4 : host === 'sites.google.com' ? 2 : 3);
    else if (SHARED_ROOT.test(host)) n = Math.max(n, 2);
    const id = segs.slice(0, 5).findIndex((s, i) => i > 0 && OPAQUE.test(s));
    return Math.max(n, id + 1);
  }

  function offerKeyForUrl(u) {
    const co = detectCheckout(u);
    if (co && co.productId) return [co.platform.toLowerCase() + ':' + co.productId.toLowerCase(), 'checkout'];
    const host = hostOf(u);
    const p = parseUrl(u);
    if (!p) return [host, 'page'];
    if (host === 'apps.apple.com' || host === 'itunes.apple.com') {
      const m = p.pathname.match(/\/id(\d+)/);
      return [m ? 'appstore:' + m[1] : host + p.pathname, 'app'];
    }
    if (host === 'play.google.com') {
      const id = p.searchParams.get('id');
      return [id ? 'googleplay:' + id : host + p.pathname, 'app'];
    }
    if (MESSAGE_HOSTS.some(h => host === h || host.endsWith('.' + h))) return ['', 'messages'];
    let segs = p.pathname.split('/').filter(Boolean).map(s => s.toLowerCase().replace(/\.(html?|php|aspx?)$/, ''));
    segs = segs.slice(0, pathDepth(host, segs));
    const v = host === 'youtube.com' && p.searchParams.get('v');
    return [host + (segs.length ? '/' + segs.join('/') : '') + (v ? '?v=' + v.toLowerCase() : ''), 'page'];
  }

  function toDate(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    let x = typeof v === 'number' ? v : (/^\d{9,13}$/.test(String(v)) ? Number(v) : NaN);
    if (Number.isFinite(x)) {
      if (x < 1e12) x *= 1000;
      return x > 1e11 ? new Date(x) : null;
    }
    const d = new Date(String(v).replace(' ', 'T'));
    return isNaN(d) ? null : d;
  }

  function firstUrl(list) {
    for (const x of list) { if (typeof x === 'string' && /^https?:\/\//.test(x)) return x; }
    return null;
  }

  /** One Meta Ad Library ad (snake_case, as the page and most scrapers return it) -> common shape. */
  function normalizeMetaAd(raw) {
    if (!raw || !raw.ad_archive_id) return null;
    const sn = raw.snapshot || {};
    const cards = Array.isArray(sn.cards) ? sn.cards : [];
    const links = [sn.link_url, ...cards.map(c => c && c.link_url)].map(cleanUrl).filter(Boolean);
    const landing = links.find(isLanding) || null;
    let display = null;
    const cap = String(sn.caption || '').toLowerCase().trim();
    if (/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/.test(cap) && !/(fb\.com|facebook\.com|instagram\.com)/.test(cap)) display = cap;
    const c0 = cards[0] || {};
    const body = (sn.body && (sn.body.text || sn.body.markup && sn.body.markup.__html)) || c0.body || '';
    const vids = Array.isArray(sn.videos) ? sn.videos : [];
    const imgs = Array.isArray(sn.images) ? sn.images : [];
    const media = firstUrl([c0.video_preview_image_url, c0.original_image_url, c0.resized_image_url,
      vids[0] && vids[0].video_preview_image_url, imgs[0] && imgs[0].original_image_url, imgs[0] && imgs[0].resized_image_url]);
    const reach = Number(raw.reach_estimate) || Number(raw.eu_total_reach) || (raw.audience && raw.audience.reach) || null;
    const files = adMedia(raw);
    const advertiser = raw.page_name || sn.page_name || null;
    let title = sn.title || c0.title || null;
    if (title && (/\{\{/.test(title) || (advertiser && String(title).trim() === String(advertiser).trim()))) title = null;
    let text = String(body || '').replace(/<[^>]+>/g, '').trim();
    if (/\{\{product\./.test(text)) text = '';
    return {
      platform: 'meta',
      adId: String(raw.ad_archive_id),
      advertiser,
      advertiserId: raw.page_id ? String(raw.page_id) : (sn.page_id ? String(sn.page_id) : null),
      landingUrl: landing,
      displayDomain: display,
      start: toDate(raw.start_date),
      end: toDate(raw.end_date),
      active: typeof raw.is_active === 'boolean' ? raw.is_active : null,
      days: null,
      text: (text || title || '').slice(0, 500) || null,
      title,
      cta: sn.cta_text || c0.cta_text || null,
      media,
      thumb: (files.find((f) => f.thumb) || {}).thumb || media,
      format: files.some((f) => f.kind === 'video') ? 'video' : files.length || media ? 'image' : null,
      files: files.length,
      audience: raw.audience || null,
      libraryUrl: 'https://www.facebook.com/ads/library/?id=' + raw.ad_archive_id,
      platforms: Array.isArray(raw.publisher_platform) ? raw.publisher_platform : [],
      reach,
      variations: Number(raw.collation_count) || null,
      collationId: raw.collation_id ? String(raw.collation_id) : null,
    };
  }

  function groupKey(ad) {
    if (ad.landingUrl) {
      const [key, kind] = offerKeyForUrl(ad.landingUrl);
      if (kind !== 'messages') return [key, kind];
      return ['messages:' + String(ad.advertiser || ad.advertiserId || 'unknown').trim().toLowerCase(), 'messages'];
    }
    if (ad.displayDomain) {
      return [ad.displayDomain.replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, ''), 'page'];
    }
    const who = ad.advertiser || ad.advertiserId;
    if (who) return ['advertiser:' + String(who).trim().toLowerCase(), 'advertiser'];
    return ['ad:' + ad.platform + ':' + ad.adId, 'advertiser'];
  }

  /** Borrow a link for ads that came without one (same collation, or the advertiser's single landing page). */
  function fillMissingLinks(ads) {
    const byColl = new Map(), byAdv = new Map(), firstUrlFor = new Map();
    for (const a of ads) {
      if (!a.landingUrl) continue;
      if (a.collationId && !byColl.has(a.collationId)) byColl.set(a.collationId, a.landingUrl);
      const who = a.advertiserId || a.advertiser;
      if (!who) continue;
      const key = groupKey(a)[0];
      const m = byAdv.get(who) || new Map();
      m.set(key, (m.get(key) || 0) + 1);
      byAdv.set(who, m);
      if (!firstUrlFor.has(who + '|' + key)) firstUrlFor.set(who + '|' + key, a.landingUrl);
    }
    let filled = 0;
    for (const a of ads) {
      if (a.landingUrl || a.displayDomain) continue;
      let url = a.collationId ? byColl.get(a.collationId) : null;
      if (!url) {
        const who = a.advertiserId || a.advertiser;
        const m = who && byAdv.get(who);
        if (m) {
          const total = [...m.values()].reduce((s, n) => s + n, 0);
          const [key, n] = [...m.entries()].sort((x, y) => y[1] - x[1])[0];
          if (n / total >= 0.7) url = firstUrlFor.get(who + '|' + key);
        }
      }
      if (url) { a.landingUrl = url; a.linkBorrowed = true; filled++; }
    }
    return filled;
  }

  /** Days running / active, measured at the data's own latest date (old data is not judged as of today). */
  function applyTimeline(ads, now) {
    const nowMs = +now;
    const ends = ads.map(a => a.end && +a.end).filter(e => e && e <= nowMs);
    let asOf = nowMs;
    if (ends.length && Math.max(...ends) < nowMs - 2 * DAY) asOf = Math.max(...ends);
    for (const a of ads) {
      const s = a.start && +a.start, e = a.end && +a.end;
      if (a.active === null && e) a.active = (asOf - e) / DAY <= 2;
      if (s) {
        let last;
        if (a.active || (a.active === null && !e)) last = e && e < asOf ? e : asOf;
        else last = Math.min(e || asOf, asOf);
        a.days = Math.max(0, Math.floor((last - s) / DAY));
      }
    }
    return new Date(asOf);
  }

  // ------------------------------------------------------------------ offers and scores
  function curve(x, pts) {
    if (x === null || x === undefined) return null;
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  }
  const LONGEVITY = [[0, 0], [3, 0.1], [7, 0.3], [14, 0.5], [30, 0.75], [60, 0.95], [90, 1]];
  const SCALE = [[0, 0], [1, 0.1], [3, 0.4], [5, 0.6], [10, 0.85], [20, 1]];
  const COPIES = [[1, 0], [2, 0.55], [3, 0.75], [5, 0.9], [8, 1]];
  const MOMENTUM = [[0, 0], [1, 0.5], [3, 0.8], [5, 1]];
  const REACH = [[0, 0], [1e3, 0.1], [1e4, 0.3], [1e5, 0.6], [1e6, 0.9], [1e7, 1]];
  const WEIGHTS = { longevity: 35, scale: 30, copies: 15, momentum: 10, reach: 10 };

  /** "Validated" asks for both: a high score and at least 30 days running. */
  function verdictFor(score, days) {
    if (score >= 70) return days === null || days === undefined || days >= 30 ? 'validated' : 'promising';
    if (score >= 50) return 'promising';
    if (score >= 25) return 'testing';
    return 'weak';
  }

  function day(d) { return d ? new Date(d).toISOString().slice(0, 10) : null; }

  function summarize(key, kind, members, asOf) {
    const seen = new Set();
    members = members.filter(a => { const k = a.platform + a.adId; if (seen.has(k)) return false; seen.add(k); return true; });
    const active = members.filter(a => a.active !== false);
    const days = members.map(a => a.days).filter(d => d !== null && d !== undefined);
    const activeDays = active.map(a => a.days).filter(d => d !== null && d !== undefined);
    const pool = activeDays.length ? activeDays : days;
    const starts = members.map(a => a.start).filter(Boolean).map(Number);
    const ends = members.map(a => a.end ? +a.end : (a.active ? +asOf : null)).filter(Boolean);
    const new7 = members.filter(a => { if (!a.start) return false; const d = Math.floor((asOf - a.start) / DAY); return d >= 0 && d <= 7; }).length;
    const adv = new Map();
    for (const a of members) { const n = String(a.advertiser || a.advertiserId || '').trim(); if (n) adv.set(n, (adv.get(n) || 0) + 1); }
    const landings = new Map();
    for (const a of members) if (a.landingUrl) { const u = stripTracking(a.landingUrl); landings.set(u, (landings.get(u) || 0) + 1); }
    const landing = [...landings.entries()].sort((x, y) => y[1] - x[1])[0];
    const pages = new Map();
    for (const a of members) if (a.advertiserId) { const p = pages.get(a.advertiserId) || { id: a.advertiserId, name: a.advertiser, n: 0 }; p.n++; pages.set(a.advertiserId, p); }
    const texts = new Map();
    for (const a of members) { const t = String(a.text || a.title || '').trim(); if (t) texts.set(t, (texts.get(t) || 0) + 1); }
    const ranked = members.slice().sort((x, y) => (y.days || 0) - (x.days || 0) || (y.reach || 0) - (x.reach || 0));
    return {
      offerKey: key,
      kind,
      landingUrl: landing ? landing[0] : null,
      landingDomain: landing ? hostOf(landing[0]) : (kind === 'page' ? key : null),
      platforms: [...new Set(members.map(a => a.platform))].sort(),
      advertisers: adv.size || (members.length ? 1 : 0),
      advertiserNames: [...adv.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5).map(x => x[0]),
      pages: [...pages.values()].sort((x, y) => y.n - x.n).slice(0, 12),
      totalAds: members.length,
      activeAds: active.length,
      variations: active.reduce((s, a) => s + (a.variations || 1), 0),
      longestRunningDays: pool.length ? Math.max(...pool) : null,
      firstSeen: starts.length ? day(Math.min(...starts)) : null,
      lastSeen: ends.length ? day(Math.max(...ends)) : null,
      newAdsLast7Days: starts.length ? new7 : null,
      maxReach: Math.max(0, ...members.map(a => a.reach || 0)) || null,
      topAdTexts: [...texts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0].slice(0, 300)),
      adIds: ranked.map(a => a.adId),
      formats: { video: members.filter(a => a.format === 'video').length, image: members.filter(a => a.format === 'image').length },
      creatives: ranked.filter(a => a.thumb).slice(0, 12).map(a => ({ adId: a.adId, thumb: a.thumb, format: a.format, files: a.files, days: a.days, advertiser: a.advertiser })),
      audience: (members.filter(a => a.audience).sort((x, y) => y.audience.reach - x.audience.reach)[0] || {}).audience || null,
      sampleAds: ranked.slice(0, 3).map(a => ({ adId: a.adId, advertiser: a.advertiser, daysRunning: a.days, active: a.active,
        startDate: day(a.start), libraryUrl: a.libraryUrl, mediaUrl: a.media, text: (a.text || '').slice(0, 300) || null })),
    };
  }

  function scoreOffer(o) {
    // The X-ray can prove an age the ads read so far do not show: some ads of this offer were already running 30 days ago.
    const lib = o.library;
    o.daysAtLeast = !!(lib && lib.share >= 0.5 && Math.round((lib.old30 || 0) * lib.share) >= 1 && !(o.longestRunningDays >= 30));
    if (o.daysAtLeast) o.longestRunningDays = 30;
    const parts = {
      longevity: curve(o.longestRunningDays, LONGEVITY),
      scale: curve(Math.max(o.variations || o.activeAds || 0, o.library ? o.library.own : 0), SCALE),
      copies: curve(o.advertisers, COPIES),
      momentum: curve(o.library && o.library.new7 !== null ? freshOf(o) : o.newAdsLast7Days, MOMENTUM),
      reach: curve(o.maxReach, REACH),
    };
    const w = Object.assign({}, WEIGHTS);
    if (parts.longevity === null && parts.reach !== null) w.reach = WEIGHTS.longevity;
    let total = 0, sum = 0;
    for (const k in parts) if (parts[k] !== null) { total += w[k]; sum += w[k] * parts[k]; }
    let raw = total ? sum / total : 0;
    if (o.platforms.length > 1) raw = Math.min(1, raw + 0.05 * (o.platforms.length - 1));
    if (o.totalAds === 1 && parts.longevity === null && parts.reach === null) raw *= 0.5;
    o.score = Math.round(raw * 100);
    o.verdict = verdictFor(o.score, o.longestRunningDays);
    const why = [];
    if (o.longestRunningDays !== null) why.push({ k: o.daysAtLeast ? 'runningPlus' : o.activeAds ? 'running' : 'ranStopped', n: o.longestRunningDays });
    if (o.library) why.push({ k: 'libraryAds', n: o.library.total });
    else if (o.activeAds) why.push({ k: 'activeAds', n: o.activeAds, v: o.variations > o.activeAds ? o.variations : null });
    if (o.advertisers > 1) why.push({ k: 'advertisers', n: o.advertisers });
    const fresh = !lib || lib.new7 === null ? o.newAdsLast7Days : lib.share >= 0.95 ? lib.new7 : 0;      // never two different counts side by side
    if (fresh) why.push({ k: 'newAds', n: fresh });
    if (o.maxReach) why.push({ k: 'reach', s: human(o.maxReach) });
    o.why = why;
    return o;
  }

  function human(n) {
    for (const [div, suf] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) {
      if (n >= div) return (n / div).toFixed(1).replace(/\.0$/, '') + suf;
    }
    return String(Math.round(n));
  }

  /** landing: Map offerKey -> sales-page result. Offers selling the same checkout product are merged. */
  function buildOffers(ads, asOf, landing, counts) {
    landing = landing || new Map();
    counts = counts || new Map();
    const initial = new Map(), kinds = new Map();
    for (const a of ads) {
      const [key, kind] = groupKey(a);
      if (!initial.has(key)) initial.set(key, []);
      initial.get(key).push(a);
      kinds.set(key, kind);
    }
    const target = new Map();
    for (const key of initial.keys()) {
      const res = landing.get(key);
      const co = res && res.checkout;
      if (co && co.productId && co.category !== 'lead') target.set(key, co.platform.toLowerCase() + ':' + co.productId.toLowerCase());
      else if (res && res.status === 'ok' && res.finalUrl) {
        const [k2, kind2] = offerKeyForUrl(res.finalUrl);
        if ((kind2 === 'page' || kind2 === 'checkout') && k2 && k2 !== key) target.set(key, k2);
      }
    }
    const merged = new Map();
    for (const [key, members] of initial) {
      const t = target.get(key) || key;
      if (!merged.has(t)) merged.set(t, { members: [], from: [] });
      merged.get(t).members.push(...members);
      merged.get(t).from.push(key);
    }
    const offers = [];
    for (const [t, { members, from }] of merged) {
      const mainKey = from.slice().sort((a, b) => initial.get(b).length - initial.get(a).length)[0];
      const kind = from.length > 1 && t.includes(':') ? 'checkout' : kinds.get(mainKey);
      const o = summarize(t, kind, members, asOf);
      const res = landing.get(mainKey) || from.map(k => landing.get(k)).find(Boolean) || null;
      if (from.length > 1) {
        o.mergedFrom = from.sort();
        const main = summarize(mainKey, kinds.get(mainKey), initial.get(mainKey), asOf);
        o.landingUrl = main.landingUrl; o.landingDomain = main.landingDomain;
      }
      o.landing = res;
      o.landingKey = mainKey;
      const cnt = counts.get(mainKey) || from.map(k => counts.get(k)).find(Boolean) || null;
      if (cnt) {
        // The count is for the whole site or advertiser; this offer's part of it is the part seen in the sample.
        const mine = from.concat(t).reduce((s, k, i, all) => s + (all.indexOf(k) === i ? cnt.keys[k] || 0 : 0), 0);
        const share = cnt.sample ? Math.min(1, mine / cnt.sample) : 1;
        o.library = Object.assign({}, cnt, { share, own: Math.round(cnt.total * share) });
      }
      scoreOffer(o);
      o.offerType = offerType(o);
      o.label = labelFor(o);
      offers.push(o);
    }
    offers.sort((a, b) => b.score - a.score || b.activeAds - a.activeAds || (b.longestRunningDays || 0) - (a.longestRunningDays || 0) || b.totalAds - a.totalAds);
    offers.forEach((o, i) => { o.rank = i + 1; });
    return offers;
  }

  function offerType(o) {
    const land = o.landing || {};
    const co = land.checkout || (o.landingUrl ? detectCheckout(o.landingUrl) : null);
    if (co) return OFFER_TYPES[co.category] || 'other';
    const final = String(land.finalUrl || '').toLowerCase();
    if (o.kind === 'app' || /\/\/(apps|itunes)\.apple\.com\/|\/\/play\.google\.com\/store\/apps/.test(final)) return 'app';
    if (o.kind === 'messages') return 'lead';
    const tech = new Set(land.tech || []);
    if (isStore(land)) return 'ecommerce';
    if (['ClickFunnels', 'Systeme.io', 'Kajabi', 'VTurb', 'Vidalytics', 'Wistia', 'Bunny Stream', 'Inlead quiz', 'UTMify'].some(t => tech.has(t))) return 'digital';
    if (o.kind === 'page' && /\/(products?|collections)\//.test(o.offerKey)) return 'ecommerce';
    return 'unknown';
  }

  const GENERIC_SITE = /^(app store|google play|shopify|wordpress|wix|home|homepage|website|my site|my blog|loja|store)$/i;

  function labelFor(o) {
    const land = o.landing || {};
    const who = o.advertiserNames[0] || null;
    if (o.kind === 'messages') return who || 'Messages';
    if (o.kind === 'app') {
      const store = o.offerKey.startsWith('googleplay:') ? 'Google Play' : 'App Store';
      return (land.siteName || who || 'App') + ' · ' + store;
    }
    const site = land.siteName && !GENERIC_SITE.test(land.siteName.trim()) ? land.siteName : null;
    return site || land.pageTitle || (o.kind === 'page' ? o.offerKey : o.landingDomain) || who || o.offerKey;
  }

  /** Whole pipeline: raw Meta ad objects -> ranked offers. */
  function analyze(rawAds, now, landing, counts) {
    const ads = [];
    const seen = new Set();
    for (const r of rawAds) {
      const a = normalizeMetaAd(r);
      if (!a || seen.has(a.adId)) continue;
      seen.add(a.adId);
      ads.push(a);
    }
    fillMissingLinks(ads);
    const asOf = applyTimeline(ads, now || new Date());
    return { ads, asOf, offers: buildOffers(ads, asOf, landing, counts) };
  }

  /** Three counts of the same search -> what the X-ray shows. all: everything active; before7 / before30: already running 7 and 30 days ago. */
  function xray(fp, all, before7, before30, now) {
    if (!all || all.count === null) return null;
    const total = all.count, cap = (r) => (r && r.count !== null ? Math.min(total, r.count) : null);
    const c30 = cap(before30), c7 = c30 === null ? cap(before7) : cap(before7) === null ? null : Math.max(c30, cap(before7));
    const ads = all.ads.map(normalizeMetaAd).filter(Boolean), keys = {}, pages = new Map();
    let sample = 0;
    for (const a of ads) {
      const [k, kind] = groupKey(a);
      if (kind !== 'advertiser') { keys[k] = (keys[k] || 0) + 1; sample++; }
      if (a.advertiserId) { const p = pages.get(a.advertiserId) || { id: a.advertiserId, name: a.advertiser, n: 0 }; p.n++; pages.set(a.advertiserId, p); }
    }
    return { key: fp.key, mode: fp.mode, q: fp.q || null, name: fp.name || null, country: fp.country, total, old30: c30, new7: c7 === null ? null : total - c7,
      sample, keys, pages: [...pages.values()].sort((a, b) => b.n - a.n), at: +(now || Date.now()) };
  }

  /** One plain reading of the ages of an offer's ads. */
  function pace(x) {
    if (!x || x.new7 === null || x.old30 === null || x.total < 5) return null;
    if (x.new7 >= 5 && x.new7 / x.total >= 0.25) return 'growing';
    if (x.old30 / x.total >= 0.5) return 'steady';
    return x.old30 === 0 ? 'fresh' : 'mixed';
  }

  /** Adds today's count to a history of [yyyymmdd, total] points (one per day, the last 90). */
  function addPoint(points, total, now) {
    const d = new Date(now || Date.now());
    const day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    return (points || []).filter((p) => p[0] !== day).concat([[day, total]]).sort((a, b) => a[0] - b[0]).slice(-90);
  }

  /** Does an offer pass the panel's filters? f: {days, format, type, text} */
  function offerPasses(o, f) {
    if (!f) return true;
    if (f.days && !(o.longestRunningDays >= f.days)) return false;
    if (f.format && !(o.formats && o.formats[f.format])) return false;
    if (f.type && o.offerType !== f.type) return false;
    if (f.text) {
      const hay = [o.label, o.landingUrl, (o.advertiserNames || []).join(' '), (o.topAdTexts || []).join(' ')].join(' ').toLowerCase();
      if (!String(f.text).toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
    }
    return true;
  }
  /** The same filters for one ad on the page. */
  function adPasses(a, f) {
    return !f || ((!f.days || a.days >= f.days) && (!f.format || a.format === f.format));
  }
  const adsOf = (o) => (o.library ? o.library.own : o.activeAds) || 0;
  const freshOf = (o) => Math.max(o.newAdsLast7Days || 0, o.library && o.library.new7 ? Math.round(o.library.new7 * o.library.share) : 0);
  const SORTS = { score: (a, b) => a.rank - b.rank, days: (a, b) => (b.longestRunningDays || 0) - (a.longestRunningDays || 0) || a.rank - b.rank,
    ads: (a, b) => adsOf(b) - adsOf(a) || a.rank - b.rank, fresh: (a, b) => freshOf(b) - freshOf(a) || a.rank - b.rank };
  function sortOffers(list, by) { return list.slice().sort(SORTS[by] || SORTS.score); }

  /** Saved offers from a backup file: only the fields the extension writes, with the right types. Anything else is dropped. */
  function cleanBackup(data) {
    if (!data || data.app !== 'winning-offer-finder' || typeof data.saved !== 'object' || !data.saved) return null;
    const str = (v, n) => (typeof v === 'string' ? v.slice(0, n || 300) : null), int = (v) => (Number.isFinite(v) ? v : null), web = (v) => (/^https?:\/\//i.test(v || '') ? str(v, 2000) : null);
    const list = (v, f, n) => (Array.isArray(v) ? v.slice(0, n || 10).map(f).filter((x) => x !== null) : []);
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
    const checkout = (c) => (obj(c) && str(c.platform, 40) ? { platform: str(c.platform, 40), productId: str(c.productId, 120), category: str(c.category, 20), url: web(c.url), affiliateLink: !!c.affiliateLink } : null);
    const print = (f) => (obj(f) && str(f.key) && /^[A-Z]{2,3}$/.test(f.country) && (str(f.q) || /^\d+$/.test(f.pageId)) ? { key: str(f.key), mode: f.mode === 'page' ? 'page' : 'site', q: str(f.q), pageId: str(f.pageId, 30), name: str(f.name), country: f.country } : null);
    const saved = {}, xr = {};
    for (const s of Object.values(data.saved).slice(0, 5000)) {
      if (!obj(s) || !str(s.offerKey) || s.offerKey === '__proto__' || !str(s.label)) continue;
      const L = obj(s.landing);
      const fp = print(s.fp);
      saved[str(s.offerKey)] = {
        offerKey: str(s.offerKey), label: str(s.label), verdict: verdictFor(int(s.score) || 0, int(s.longestRunningDays)), score: int(s.score) || 0, offerType: str(s.offerType, 20), kind: str(s.kind, 20),
        why: list(s.why, (w) => (obj(w) && /^\w+$/.test(w.k) ? { k: w.k, n: int(w.n), v: int(w.v), s: str(w.s, 20) } : null)),
        landingUrl: web(s.landingUrl), landingDomain: str(s.landingDomain), pages: list(s.pages, (p) => (obj(p) && /^\d+$/.test(p.id) ? { id: p.id, name: str(p.name), n: int(p.n) } : null), 1),
        landing: L && L.status === 'ok' ? { status: 'ok', checkout: checkout(L.checkout), otherCheckouts: list(L.otherCheckouts, checkout, 3), checkoutLink: web(L.checkoutLink), quiz: !!L.quiz, tech: list(L.tech, (x) => str(x, 40), 30),
          vslPlayer: str(L.vslPlayer, 40), hasVideo: !!L.hasVideo, price: obj(L.price) && int(L.price.amount) ? { amount: L.price.amount, currency: str(L.price.currency, 8) } : null, pricesSeen: list(L.pricesSeen, (x) => str(x, 30)) } : null,
        totalAds: int(s.totalAds), longestRunningDays: int(s.longestRunningDays), daysAtLeast: !!s.daysAtLeast, activeAds: int(s.activeAds), variations: int(s.variations), advertisers: int(s.advertisers), advertiserNames: list(s.advertiserNames, (x) => str(x, 200)), newAdsLast7Days: int(s.newAdsLast7Days),
        firstSeen: /^\d{4}-\d\d-\d\d$/.test(s.firstSeen) ? s.firstSeen : null, maxReach: int(s.maxReach), topAdTexts: list(s.topAdTexts, (x) => str(x, 600), 3), sampleAds: list(s.sampleAds, (a) => (obj(a) && web(a.libraryUrl) ? { libraryUrl: web(a.libraryUrl) } : null), 1),
        format: s.format === 'video' || s.format === 'image' ? s.format : null, fp, rank: int(s.rank), search: str(s.search), savedAt: isNaN(Date.parse(s.savedAt)) ? new Date().toISOString() : s.savedAt,
        tags: list(s.tags, (x) => str(x, 60), 8), note: str(s.note, 5000) || '', thumb: /^data:image\/jpeg;base64,[\w+/=]+$/.test(s.thumb || '') && s.thumb.length < 60000 ? s.thumb : null,
      };
      const h = fp && obj(data.xr) && obj(data.xr[fp.key]), x = h && obj(h.x);
      if (x && int(x.total) !== null) {
        const pts = list(h.pts, (p) => (Array.isArray(p) && p[0] > 20200101 && p[0] < 21000101 && int(p[1]) !== null ? [p[0], p[1]] : null), 90);
        xr[fp.key] = { pts: pts.length ? pts : addPoint([], x.total, x.at), x: { key: fp.key, mode: fp.mode, q: fp.q, name: fp.name, country: fp.country, total: x.total, old30: int(x.old30), new7: int(x.new7), sample: 0, keys: {}, at: int(x.at) || Date.now(),
          pages: list(x.pages, (p) => (obj(p) && /^\d+$/.test(p.id) ? { id: p.id, name: str(p.name), n: int(p.n) || 1 } : null), 40) } };
      }
    }
    return { saved, xr };
  }

  /** Safe file name for a downloaded creative: advertiser, days running, ad ID. */
  function fileName(a, ext, n) {
    const who = String(a.advertiser || 'ad').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'ad';
    return [who, a.days !== null && a.days !== undefined ? a.days + 'd' : null, a.adId, n ? n : null].filter(Boolean).join('_') + '.' + ext;
  }

  function csvCell(v) {
    if (v === null || v === undefined) return '';
    let s = Array.isArray(v) ? v.join(' | ') : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;   // ad text must not run as a formula in Excel or Sheets
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCsv(offers, whyText) {
    const head = ['rank', 'verdict', 'score', 'offer', 'why', 'offer_type', 'landing_url', 'checkout', 'product_id', 'checkout_url', 'price',
      'prices_seen', 'longest_running_days', 'active_ads', 'library_ads', 'library_ads_30d', 'library_new_7d', 'advertisers', 'advertiser_names', 'new_ads_7d', 'first_seen',
      'reach', 'tags', 'note', 'top_ad_text', 'ad_library_url'];
    const rows = [head.join(',')];
    for (const o of offers) {
      const land = o.landing || {};
      const co = land.checkout || (o.landingUrl ? detectCheckout(o.landingUrl) : null);
      const price = land.price ? `${land.price.currency || ''} ${land.price.amount}`.trim() : '';
      rows.push([o.rank, o.verdict, o.score, o.label, whyText ? whyText(o) : '', o.offerType, o.landingUrl,
        co && co.platform, co && co.productId, (co && co.url) || land.checkoutLink, price, land.pricesSeen || [], o.longestRunningDays, o.activeAds,
        o.library && o.library.total, o.library && o.library.old30, o.library && o.library.new7,
        o.advertisers, o.advertiserNames, o.newAdsLast7Days, o.firstSeen, o.maxReach, o.tags || [], o.note || '', (o.topAdTexts || [])[0] || '',
        o.sampleAds && o.sampleAds[0] && o.sampleAds[0].libraryUrl].map(csvCell).join(','));
    }
    return '﻿' + rows.join('\r\n');
  }

  const api = {
    detectCheckout, isAffiliateRedirect, analyzeHtml, ownScripts, addScripts, wantsScripts, isStore, pricesInText, looksBlocked, visibleText,
    findAds, adsFromText, normalizeMetaAd, cleanUrl, offerKeyForUrl, groupKey, fillMissingLinks, applyTimeline,
    summarize, scoreOffer, buildOffers, analyze, verdictFor, toCsv, human, hostOf,
    pageResults, detailsFromText, adMedia, adText, footprint, libraryPath, libraryUrl, xray, pace, addPoint, offerPasses, adPasses, sortOffers, fileName, cleanBackup,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WOFCore = api;
})(typeof self !== 'undefined' ? self : globalThis);
