#!/usr/bin/env node
// Coleta anônima do preço do Motorola Moto Buds Loop (Sound by Bose, verde).
// - Sem cookies: cada requisição é isolada (curl sem cookie jar, navegador em
//   contexto novo e descartado), sem login e sem histórico de navegação.
// - Saída: JSON em stdout, um registro por loja.
// Uso: node track.js            (precisa de curl e do Playwright pré-instalado)

const { execFileSync } = require('node:child_process');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const STORES = {
  motorola: {
    name: 'Motorola (oficial)',
    url: 'https://www.motorola.com.br/fone-de-ouvido-moto-buds-loop/p',
  },
  kabum: {
    name: 'KaBuM!',
    url: 'https://www.kabum.com.br/produto/911198/fone-de-ouvido-sem-fio-moto-buds-loop-by-bose',
  },
  amazon: {
    name: 'Amazon',
    url: 'https://www.amazon.com.br/dp/B0FNS185R2',
  },
};

// curl sem --cookie/--cookie-jar: nenhum cookie é enviado nem guardado.
function get(url) {
  return execFileSync('curl', [
    '-sSL', '--max-time', '40', '--compressed',
    '-A', UA, '-H', 'Accept-Language: pt-BR,pt;q=0.9',
    url,
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

async function motorola() {
  // API pública de catálogo da loja oficial (VTEX).
  const api = 'https://www.motorola.com.br/api/catalog_system/pub/products/search/fone-de-ouvido-moto-buds-loop/p';
  const items = JSON.parse(get(api))[0].items;
  const item = items.find((i) => /verde/i.test(i.name)) || items[0];
  const offer = item.sellers[0].commertialOffer;
  const pix = offer.Installments.find((i) => i.PaymentSystemName === 'Pix' && i.NumberOfInstallments === 1);
  return {
    pix: pix ? pix.Value : offer.Price,
    card: offer.Price,
    list: offer.ListPrice || null,
    available: offer.AvailableQuantity > 0,
    seller: 'Motorola',
  };
}

async function kabum() {
  const html = get(STORES.kabum.url);
  const prices = html.match(/"prices":\{"oldPrice":([\d.]+),"priceWithDiscount":([\d.]+),"price":([\d.]+)/);
  if (!prices) throw new Error('preço não encontrado na página');
  const seller = (html.match(/"sellerName":"([^"]+)"/) || [])[1] || null;
  const available = /"available":true/.test(html);
  return {
    pix: Number(prices[2]),
    card: Number(prices[3]),
    list: Number(prices[1]) || null,
    available,
    seller,
  };
}

async function amazon() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    // Contexto novo = perfil vazio, sem cookies nem storage; descartado no fim.
    const ctx = await browser.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', userAgent: UA });
    const page = await ctx.newPage();
    await page.goto(STORES.amazon.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    const text = async (sel) => {
      const el = await page.$(sel);
      return el ? (await el.innerText()).trim().replace(/\s+/g, ' ') : null;
    };
    const html = await page.content();
    let price = Number((html.match(/"priceAmount":([\d.]+)/) || [])[1]);
    if (!price) price = brl(await text('#corePrice_feature_div .a-offscreen'));
    if (!price) throw new Error('preço não encontrado (possível captcha)');
    const list = brl(await text('#corePriceDisplay_desktop_feature_div .basisPrice .a-offscreen'));
    const availability = (await text('#availability')) || '';
    const seller = await text('#sellerProfileTriggerId') || await text('#merchantInfoFeature_feature_div');
    await ctx.close();
    return {
      pix: price,
      card: price,
      list: list || null,
      available: /em estoque/i.test(availability),
      seller: seller ? seller.replace(/\.$/, '') : null,
    };
  } finally {
    await browser.close();
  }
}

function brl(s) {
  if (!s) return null;
  const m = s.replace(/\s/g, '').match(/R\$([\d.]+,\d{2})/);
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null;
}

(async () => {
  const now = new Date();
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
  const fns = { motorola, kabum, amazon };
  const out = [];
  for (const [id, fn] of Object.entries(fns)) {
    const base = { id: `${date}_${id}`, date, store: id, store_name: STORES[id].name, url: STORES[id].url, checked_at: now.toISOString() };
    try {
      out.push({ ...base, ok: true, ...(await fn()) });
    } catch (e) {
      out.push({ ...base, ok: false, error: String(e.message || e).slice(0, 200), pix: null, card: null, list: null, available: null, seller: null });
    }
  }
  console.log(JSON.stringify(out, null, 2));
})();
