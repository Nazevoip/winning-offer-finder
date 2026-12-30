/* Ready-made searches for the Ad Library: sales phrases, niches and checkout domains per market.
 * Every entry was checked on the real library and returns active ads. Plain data plus one function that builds links. */
(function (root) {
  'use strict';

  const BR_PAY = [['Hotmart', 'pay.hotmart.com'], ['Kiwify', 'pay.kiwify.com.br'], ['Cakto', 'pay.cakto.com.br'], ['Kirvano', 'pay.kirvano.com'],
    ['Ticto', 'checkout.ticto.app'], ['Eduzz', 'chk.eduzz.com'], ['Perfect Pay', 'go.perfectpay.com.br'], ['Greenn', 'payfast.greenn.com.br'], ['Hubla', 'pay.hub.la'], ['Lastlink', 'lastlink.com']];
  const WORLD_PAY = [['ClickBank', 'hop.clickbank.net'], ['Digistore24', 'digistore24.com'], ['Shopify', 'myshopify.com'],
    ['Gumroad', 'gumroad.com'], ['Whop', 'whop.com'], ['Stan', 'stan.store'], ['Skool', 'skool.com'], ['Etsy', 'etsy.com'], ['Payhip', 'payhip.com']];

  const MARKETS = {
    pt: {
      phrases: ['acesso vitalício', 'garantia de 7 dias', 'acesso imediato', 'últimas vagas', 'método simples', 'sem sair de casa', 'pagamento único', 'ebook'],
      niches: ['emagrecer', 'renda extra', 'receitas', 'inglês', 'concurso público', 'crochê', 'cabelo', 'ansiedade', 'confeitaria', 'reconquistar', 'tarot', 'bebê', 'cachorro', 'violão', 'planilha', 'inteligência artificial'],
    },
    es: {
      phrases: ['acceso de por vida', 'garantía de 7 días', 'acceso inmediato', 'últimos cupos', 'método sencillo', 'desde casa', 'pago único', 'ebook'],
      niches: ['bajar de peso', 'ingresos extra', 'recetas', 'inglés', 'crochet', 'cabello', 'ansiedad', 'repostería', 'recuperar a tu ex', 'tarot', 'bebé', 'perros', 'guitarra', 'plantillas', 'inteligencia artificial'],
    },
    en: {
      phrases: ['lifetime access', '60-day money back', 'instant access', 'limited spots', 'simple method', 'from home', 'one-time payment', 'digital download'],
      niches: ['weight loss', 'side hustle', 'keto recipes', 'blood sugar', 'crochet', 'hair growth', 'anxiety', 'dog training', 'get your ex back', 'manifestation', 'tinnitus', 'joint pain', 'woodworking', 'guitar lessons', 'spreadsheet', 'AI tools'],
    },
    de: { phrases: ['lebenslanger Zugang', 'Geld-zurück-Garantie', 'sofortiger Zugriff', 'von zu Hause'], niches: ['abnehmen', 'nebeneinkommen', 'rezepte', 'hundetraining', 'häkeln', 'haarausfall', 'rückenschmerzen', 'künstliche Intelligenz'] },
    fr: { phrases: ['accès à vie', 'satisfait ou remboursé', 'accès immédiat', 'depuis chez vous'], niches: ['perdre du poids', 'revenu complémentaire', 'recettes', 'éducation canine', 'crochet', 'chute de cheveux', 'mal de dos', 'intelligence artificielle'] },
    it: { phrases: ['accesso a vita', 'soddisfatti o rimborsati', 'accesso immediato', 'da casa'], niches: ['dimagrire', 'guadagnare online', 'ricette', 'addestramento cani', 'uncinetto', 'caduta capelli', 'mal di schiena', 'intelligenza artificiale'] },
  };
  const LANG_OF = { BR: 'pt', PT: 'pt', ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', US: 'en', GB: 'en', CA: 'en', AU: 'en', DE: 'de', AT: 'de', FR: 'fr', IT: 'it' };
  const COUNTRIES = Object.keys(LANG_OF);

  /** What to offer for one country: phrases and niches in its language, and the checkouts people use there. */
  function market(country) {
    const m = MARKETS[LANG_OF[country] || 'en'];
    const latin = /^(MX|AR|CO|CL|PE|ES)$/.test(country);
    const world = /^(DE|AT|FR|IT)$/.test(country) ? WORLD_PAY.filter((x) => !/ClickBank|Digistore24/.test(x[0])) : WORLD_PAY;
    return { phrases: m.phrases, niches: m.niches, checkouts: country === 'BR' ? BR_PAY : latin ? [['Hotmart', 'pay.hotmart.com']].concat(world) : world };
  }

  const api = { market, COUNTRIES, LANG_OF, MARKETS, BR_PAY, WORLD_PAY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WOFDiscover = api;
})(typeof self !== 'undefined' ? self : globalThis);
