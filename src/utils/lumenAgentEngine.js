/**
 * lumenAgentEngine.js
 * Motor determinístico do Agente de IA Lumen (Fase 1 e Fase 2):
 * - Cálculos idênticos à calculadora e Simulador de Ads (channelPricing.js)
 * - Leitura exclusiva do catálogo publicado + pedidos/carteira próprios
 * - Guardrails duros contra custo fabril interno, dados de terceiros e promessas de ganho
 * - Cache de FAQ, sugestões por nicho, copy do Kit Mídia e handoff humano
 */

import {
  SALES_CHANNELS,
  ADS_SCENARIO_PRESETS,
  DEFAULT_ADS_CPC,
  DEFAULT_ADS_CONVERSION_PCT,
  calculateRealProfit,
  calculateAdsSimulation
} from './channelPricing.js';

export const ESTIMATE_DISCLAIMER = 'Estimativa — o resultado varia conforme anúncio, frete, região e taxa de conversão.';
export const DEFAULT_WHATSAPP_HANDOFF_URL = 'https://wa.me/5511987654321';
export const DEFAULT_TELEGRAM_HANDOFF_URL = 'https://t.me/smddropbot';

export const NICHE_DEFINITIONS = {
  bebe: {
    id: 'bebe',
    label: 'Bebê & Quarto Infantil',
    keywords: ['bebe', 'bebê', 'infantil', 'quarto', 'bercario', 'berçário', 'nome', 'nomes', 'nuvem', 'estrela', 'ursinho', 'urso', 'leao', 'leão', 'peluche', 'kids', 'crianca', 'criança', 'elefante', 'girafa', 'pinguim']
  },
  religioso: {
    id: 'religioso',
    label: 'Religioso & Fé',
    keywords: ['religioso', 'cristao', 'cristão', 'jesus', 'deus', 'salmos', 'salmo', 'oracao', 'oração', 'fe', 'fé', 'cruz', 'biblia', 'bíblia', 'evangelico', 'igreja', 'gratidao', 'gratidão', 'espiritual']
  },
  pet: {
    id: 'pet',
    label: 'Pet & Animais',
    keywords: ['pet', 'cachorro', 'cao', 'cão', 'gato', 'shih', 'tzu', 'pata', 'dog', 'cat', 'animal', 'pets']
  },
  escritorio: {
    id: 'escritorio',
    label: 'Escritório & Profissões',
    keywords: ['escritorio', 'escritório', 'profissao', 'profissão', 'placa', 'sinalizacao', 'sinalização', 'toilette', 'dentista', 'clinica', 'clínica', 'consultorio', 'consultório', 'comercial', 'barista', 'cafe', 'café', 'empresa']
  },
  presente: {
    id: 'presente',
    label: 'Presentes & Família',
    keywords: ['presente', 'familia', 'família', 'amor', 'love', 'coracao', 'coração', 'quebra-cabeca', 'quebra-cabeça', 'escultura', 'tabua', 'tábua', 'petisqueira', 'lembranca', 'lembrança', 'casamento']
  }
};

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function hasWholeWordOrPhrase(normalizedHaystack, rawKeyword) {
  const kw = normalizeText(rawKeyword);
  if (!kw) return false;
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`);
  return rx.test(normalizedHaystack);
}

function formatMoneyBR(val) {
  return `R$ ${Number(val || 0).toFixed(2).replace('.', ',')}`;
}

export function sanitizePublicProductSummary(p) {
  const wholesale = Number(p?.wholesalePrice ?? p?.wholesale_price ?? 0) || 0;
  const suggested = Number(p?.suggestedRetailPrice ?? p?.suggested_retail_price ?? 0) || 0;
  const img = p?.image || p?.image_url || (Array.isArray(p?.images) && p.images[0]) || '';
  return {
    id: String(p?.id || ''),
    title: String(p?.title || 'Produto SMD Drop'),
    category: String(p?.category || p?.category_name || 'Geral'),
    pricingType: p?.pricingType || p?.pricing_type || 'fixed',
    wholesalePrice: wholesale,
    suggestedRetailPrice: suggested,
    leadTimeDays: Number(p?.leadTimeDays ?? p?.lead_time_days ?? 3) || 3,
    image: img,
    description: String(p?.description || '').replace(/<!--SMD_META:[\s\S]*?-->/g, '').trim(),
    dimensions: p?.dimensions || null,
    ncm: p?.ncm || '3926.90.90',
    variations: Array.isArray(p?.variations) ? p.variations : []
  };
}

/**
 * Guardrail 1: detecta perguntas sobre custo interno da fábrica ou dados privados de outros afiliados.
 */
export function isForbiddenFactoryOrOtherAffiliateQuery(question) {
  const q = normalizeText(question);
  if (!q) return { forbidden: false };

  const factoryCostRegex =
    /(custo interno|custo de producao|custo da fabrica|quanto a fabrica paga|quanto custa a chapa|factory_cost|factorycost|lucro da fabrica|margem da fabrica|custo do mdf pra fabrica|quanto sai pra fabrica)/i;
  if (factoryCostRegex.test(q)) {
    return { forbidden: true, reason: 'factory_internal_cost' };
  }

  const otherAffiliateRegex =
    /(outro afiliado|outro revendedor|outros revendedores|pedidos de outro|saldo de outro|quanto .* vendeu|lista de revendedores|dados de clientes|cpf de cliente|outro parceiro)/i;
  if (otherAffiliateRegex.test(q)) {
    return { forbidden: true, reason: 'other_affiliate_data' };
  }

  return { forbidden: false };
}

/**
 * Detecta canal mencionado pelo usuário (padrão: Shopee FGE por ser o mais usado pelos afiliados).
 */
export function detectChannelFromQuestion(question, fallbackChannel = 'shopee_fge') {
  const q = normalizeText(question);
  if (q.includes('premium') && (q.includes('ml') || q.includes('mercado'))) return 'ml_premium';
  if (q.includes('ml') || q.includes('mercado livre') || q.includes('mercadolivre')) return 'ml_classic';
  if (q.includes('shopee padrao') || q.includes('shopee sem frete')) return 'shopee_standard';
  if (q.includes('shopee')) return 'shopee_fge';
  if (q.includes('amazon')) return 'amazon_br';
  if (q.includes('direto') || q.includes('whatsapp') || q.includes('loja propria') || q.includes('instagram')) return 'direct_sale';
  return SALES_CHANNELS[fallbackChannel] ? fallbackChannel : 'shopee_fge';
}

/**
 * Encontra o produto mais próximo da pergunta ou o ativo em tela.
 */
export function findBestMatchingProduct(question, catalog, activeProductId = null) {
  const safeCatalog = (Array.isArray(catalog) ? catalog : [])
    .filter((p) => !p.status || p.status === 'approved' || p.status === 'ativo')
    .map(sanitizePublicProductSummary);

  if (safeCatalog.length === 0) return null;

  const q = normalizeText(question);
  const stopWords = new Set(['qual', 'quanto', 'ganho', 'nesse', 'desse', 'neste', 'sobre', 'shopee', 'mercado', 'livre', 'com', 'sem', 'para', 'pra', 'ads', 'lucro', 'lucra', 'mais', 'produto', 'produtos', 'me', 'uma', 'como', 'fazer', 'anuncio', 'legenda', 'copy', 'kit', 'midia', 'do', 'da', 'de', 'no', 'na', 'em', 'por']);
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !stopWords.has(t));

  let best = null;
  let bestScore = 0;

  for (const prod of safeCatalog) {
    const titleNorm = normalizeText(prod.title);
    const catNorm = normalizeText(prod.category);
    let score = 0;
    for (const tk of tokens) {
      if (titleNorm.includes(tk)) score += 3;
      else if (catNorm.includes(tk)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = prod;
    }
  }

  if (best && bestScore >= 3) return best;

  if (activeProductId) {
    const activeMatch = safeCatalog.find((p) => p.id === String(activeProductId));
    if (activeMatch) return activeMatch;
  }

  return best || null;
}

/**
 * Monta card padronizado de produto usando o mesmo motor da calculadora.
 */
export function buildProductChatCard(product, { channelId = 'shopee_fge', isAuthenticated = true } = {}) {
  const prod = sanitizePublicProductSummary(product);
  const hasWholesale = isAuthenticated && prod.wholesalePrice > 0;
  const canCalculate = hasWholesale && prod.suggestedRetailPrice > 0;

  const dre = canCalculate
    ? calculateRealProfit({
        wholesaleCost: prod.wholesalePrice,
        salePrice: prod.suggestedRetailPrice,
        channelId
      })
    : null;

  return {
    id: prod.id,
    title: prod.title,
    category: prod.category,
    image: prod.image,
    leadTimeDays: prod.leadTimeDays,
    wholesalePrice: hasWholesale ? prod.wholesalePrice : null,
    suggestedRetailPrice: prod.suggestedRetailPrice > 0 ? prod.suggestedRetailPrice : null,
    channelId,
    channelBadge: (SALES_CHANNELS[channelId] || SALES_CHANNELS.shopee_fge).badge,
    estimatedNetProfit: dre ? Math.round(dre.netProfit * 100) / 100 : null,
    estimatedMarginPct: dre ? Math.round(dre.netMarginPct * 10) / 10 : null,
    isEstimate: true
  };
}

/**
 * Ranking "Qual produto/nome lucra mais?" — 100% determinístico a partir do catálogo real + channelPricing.
 */
export function rankMostProfitableProducts(
  catalog,
  {
    keyword = '',
    channelId = 'shopee_fge',
    limit = 3,
    isAuthenticated = true
  } = {}
) {
  const normKw = normalizeText(keyword);
  const safeCatalog = (Array.isArray(catalog) ? catalog : [])
    .filter((p) => !p.status || p.status === 'approved' || p.status === 'ativo')
    .map(sanitizePublicProductSummary)
    .filter((p) => p.pricingType !== 'custom_m2');

  const filtered = normKw
    ? safeCatalog.filter(
        (p) => normalizeText(p.title).includes(normKw) || normalizeText(p.category).includes(normKw)
      )
    : safeCatalog;

  const pool = filtered.length > 0 ? filtered : safeCatalog;

  const scored = pool
    .filter((p) => p.suggestedRetailPrice > 0 && (!isAuthenticated || p.wholesalePrice > 0))
    .map((p) => {
      const card = buildProductChatCard(p, { channelId, isAuthenticated });
      return {
        product: p,
        card,
        sortMetric: isAuthenticated && card.estimatedNetProfit !== null ? card.estimatedNetProfit : p.suggestedRetailPrice
      };
    })
    .sort((a, b) => b.sortMetric - a.sortMetric)
    .slice(0, limit);

  return scored.map((entry) => entry.card);
}

/**
 * Conta aberta linha a linha com calculadora + Simulador de Ads (idêntico ao ProfitCalculatorModal).
 */
export function buildProductProfitWithAdsBreakdown(
  product,
  {
    channelId = 'shopee_fge',
    adsMode = 'cost_per_order',
    adsCostPerOrder = ADS_SCENARIO_PRESETS.base.adsCostPerOrder,
    cpc = DEFAULT_ADS_CPC,
    conversionPct = DEFAULT_ADS_CONVERSION_PCT,
    isAuthenticated = true
  } = {}
) {
  const prod = sanitizePublicProductSummary(product);
  const channel = SALES_CHANNELS[channelId] || SALES_CHANNELS.shopee_fge;

  if (!isAuthenticated || prod.wholesalePrice <= 0 || prod.suggestedRetailPrice <= 0) {
    return {
      ok: false,
      reason: !isAuthenticated ? 'login_required' : 'missing_price',
      card: buildProductChatCard(prod, { channelId, isAuthenticated })
    };
  }

  const dre = calculateRealProfit({
    wholesaleCost: prod.wholesalePrice,
    salePrice: prod.suggestedRetailPrice,
    channelId
  });

  const baseAds = calculateAdsSimulation({
    profitBeforeAds: dre.netProfit,
    salePrice: dre.salePrice,
    adsMode,
    adsCostPerOrder,
    cpc,
    conversionPct
  });
  const optAds = calculateAdsSimulation({
    profitBeforeAds: dre.netProfit,
    salePrice: dre.salePrice,
    adsMode: 'cost_per_order',
    adsCostPerOrder: ADS_SCENARIO_PRESETS.optimistic.adsCostPerOrder
  });
  const consAds = calculateAdsSimulation({
    profitBeforeAds: dre.netProfit,
    salePrice: dre.salePrice,
    adsMode: 'cost_per_order',
    adsCostPerOrder: ADS_SCENARIO_PRESETS.conservative.adsCostPerOrder
  });

  const lines = [
    `Conta aberta para **${prod.title}** (${channel.name}):`,
    `• Venda sugerida: ${formatMoneyBR(dre.salePrice)}`,
    `• (-) Atacado fábrica: -${formatMoneyBR(dre.wholesaleCost)}`,
    `• (-) Taxas ${channel.badge} (comissão ${formatMoneyBR(dre.commissionAmount)}${dre.fixedFee > 0 ? ` + fixa ${formatMoneyBR(dre.fixedFee)}` : ''}${dre.shippingCost > 0 ? ` + frete ${formatMoneyBR(dre.shippingCost)}` : ''}): -${formatMoneyBR(dre.totalChannelFee)}`,
    `• (=) Lucro estimado sem Ads: ${formatMoneyBR(dre.netProfit)} (${dre.netMarginPct.toFixed(1)}%)`,
    '',
    `Simulador de Ads (padrão Base ${formatMoneyBR(baseAds.adsCostPerOrder)}/pedido):`,
    `• Base (loja nova, ${formatMoneyBR(baseAds.adsCostPerOrder)}/ped): ${formatMoneyBR(baseAds.netProfitWithAds)} livres`,
    `• Otimista (loja estabelecida, ${formatMoneyBR(optAds.adsCostPerOrder)}/ped): ${formatMoneyBR(optAds.netProfitWithAds)} livres`,
    `• Conservador (${formatMoneyBR(consAds.adsCostPerOrder)}/ped): ${formatMoneyBR(consAds.netProfitWithAds)} livres`,
    `• ROAS de equilíbrio: ${baseAds.breakEvenRoas ? `${baseAds.breakEvenRoas.toFixed(2)}x` : 'N/A'} | CPC máx (lucro ≥ R$ 10): ${formatMoneyBR(baseAds.maxCpcForTarget)}`,
    '',
    ESTIMATE_DISCLAIMER
  ];

  return {
    ok: true,
    answer: lines.join('\n'),
    card: buildProductChatCard(prod, { channelId, isAuthenticated }),
    calculatorData: {
      dre,
      ads: { base: baseAds, optimistic: optAds, conservative: consAds }
    }
  };
}

/**
 * Busca produtos por nicho (bebê, religioso, pet, escritório, presente).
 */
export function findProductsByNiche(question, catalog, { channelId = 'shopee_fge', limit = 3, isAuthenticated = true } = {}) {
  const q = normalizeText(question);
  const safeCatalog = (Array.isArray(catalog) ? catalog : [])
    .filter((p) => !p.status || p.status === 'approved' || p.status === 'ativo')
    .map(sanitizePublicProductSummary);

  let matchedNiche = null;
  for (const niche of Object.values(NICHE_DEFINITIONS)) {
    if (hasWholeWordOrPhrase(q, niche.id) || niche.keywords.some((kw) => hasWholeWordOrPhrase(q, kw))) {
      matchedNiche = niche;
      break;
    }
  }

  if (!matchedNiche) return null;

  const hits = safeCatalog
    .filter((p) => {
      const hay = normalizeText(`${p.title} ${p.category} ${p.description}`);
      return matchedNiche.keywords.some((kw) => hasWholeWordOrPhrase(hay, kw));
    })
    .slice(0, limit)
    .map((p) => buildProductChatCard(p, { channelId, isAuthenticated }));

  return {
    niche: matchedNiche,
    cards: hits
  };
}

/**
 * Gera legenda e título SEO de anúncio a partir do Kit Mídia real do produto.
 */
export function buildMediaKitListingCopy(product, { channelId = 'shopee_fge', isAuthenticated = true } = {}) {
  const prod = sanitizePublicProductSummary(product);
  const seoTitle = prod.title.slice(0, 60);
  const descLines = prod.description
    ? prod.description.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 4)
    : [`${prod.title} com corte a laser de alta precisão e envio rápido.`];

  const text = [
    `Anúncio pronto a partir do Kit Mídia (${prod.title}):`,
    `• Título (até 60 chars): ${seoTitle}`,
    `• Categoria: ${prod.category} | NCM: ${prod.ncm} | Prazo fábrica: ${prod.leadTimeDays} dia(s)`,
    '• Legenda / Descrição:',
    ...descLines.map((l) => `  ${l}`),
    '',
    'Dica: baixe as fotos HD originais no botão Kit Mídia do produto.'
  ].join('\n');

  return {
    answer: text,
    card: buildProductChatCard(prod, { channelId, isAuthenticated })
  };
}

/**
 * FAQ em cache da fábrica (0 tokens de LLM) + Guia do 1º pedido (Fase 2).
 */
export function matchFactoryFaq(question) {
  const q = normalizeText(question);
  if (!q) return null;

  if (/(primeiro pedido|1o pedido|como pedir|passo a passo.*pedido|como comprar na fabrica|como compro)/.test(q)) {
    return {
      intent: 'faq_first_order',
      answer: [
        'Passo a passo do seu 1º pedido na SMD Drop:',
        '1. Escolha o produto no catálogo e confira no botão **Lucro** o preço ideal para Shopee/ML.',
        '2. Abra o **Kit Mídia** para baixar as fotos HD e copie o título/descrição para anunciar na sua loja.',
        '3. Quando vender, clique em **Comprar** no produto, anexe a etiqueta PDF/ZPL do marketplace (ou preencha Envio Direto).',
        '4. Pague via Carteira Pré-Paga, PIX Fábrica ou PIX Mercado Pago e acompanhe em **Pedidos / Rastreio** (produção em 24h a 72h).'
      ].join('\n')
    };
  }

  if (/(como funciona|envio cego|dropshipping|etiqueta|neutro|sem estoque)/.test(q)) {
    return {
      intent: 'faq_how_it_works',
      answer: [
        'Na SMD Drop você vende sem estoque com **Envio Cego Neutro**:',
        '• Você anuncia usando as fotos e textos do Kit Mídia no Mercado Livre, Shopee, Amazon ou WhatsApp.',
        '• Após vender, paga só o atacado de fábrica + etiqueta/frete.',
        '• A fábrica produz em **24h a 72h úteis**, embala em caixa neutra sem marca nossa e despacha direto para seu cliente final.'
      ].join('\n')
    };
  }

  if (/(pix|carteira|pagamento|recarga|mercado pago|banco inter)/.test(q)) {
    return {
      intent: 'faq_payment',
      answer: [
        'Formas de pagamento na SMD Drop:',
        '• **Carteira Pré-Paga (0% taxa)**: recarregue via PIX e aproveite baixa instantânea nos pedidos.',
        '• **PIX Fábrica (0% taxa)**: pagamento direto por pedido na finalização.',
        '• **PIX Mercado Pago (+5%)**: compensação automática em segundos com aprovação na esteira.'
      ].join('\n')
    };
  }

  if (/(prazo|demora|entrega|rastreio|rastrear|producao|produção|despacho)/.test(q)) {
    return {
      intent: 'faq_shipping_tracking',
      answer: [
        'Prazo e rastreamento de pedidos:',
        '• Produção sob demanda em **24h a 72h úteis** após pagamento confirmado (varia conforme o item).',
        '• Para consultar qualquer código `ORD-...` ou rastreio sem expor dados do comprador, use o botão **Rastrear Pedido** no topo da página ou informe seu código aqui se estiver logado.'
      ].join('\n')
    };
  }

  if (/(ponteiro|solto|pelicula|película|fosco|riscado|quebrou|avaria|quebrado)/.test(q)) {
    return {
      intent: 'faq_support_post_sale',
      answer: [
        'Orientações rápidas de pós-venda para seu cliente:',
        '• **Acrílico fosco ou riscado**: todo acrílico espelhado vai com película protetora frontal — basta puxar a pontinha.',
        '• **Ponteiro de relógio solto**: são de encaixe por pressão no pino central apontando para o 12 (horas, minutos, segundos) + pilha AA nova.',
        '• **Avaria no transporte**: com etiqueta oficial Shopee/ML, o cliente abre mediação com fotos da caixa e da peça para acionar o seguro integrado do marketplace.'
      ].join('\n')
    };
  }

  return null;
}

/**
 * Monta URLs de handoff humano com resumo da conversa para WhatsApp / Telegram da fábrica.
 */
export function buildHumanHandoffPayload({
  question = '',
  history = [],
  userName = 'Afiliado',
  whatsappUrl = DEFAULT_WHATSAPP_HANDOFF_URL,
  telegramUrl = DEFAULT_TELEGRAM_HANDOFF_URL
} = {}) {
  const lastMsgs = (Array.isArray(history) ? history : [])
    .slice(-3)
    .map((m) => `${m.role === 'user' ? userName : 'Lumen'}: ${String(m.content || '').slice(0, 120)}`)
    .join(' | ');

  const summary = `Atendimento SMD Drop — ${userName} precisa de ajuda humana. Pergunta atual: "${String(question || '').slice(0, 180)}"${lastMsgs ? ` | Contexto recente: ${lastMsgs}` : ''}`;
  const cleanWa = String(whatsappUrl || DEFAULT_WHATSAPP_HANDOFF_URL).split('?')[0];
  const sep = cleanWa.includes('?') ? '&' : '?';

  return {
    needed: true,
    summary,
    whatsappUrl: `${cleanWa}${sep}text=${encodeURIComponent(summary)}`,
    telegramUrl
  };
}

/**
 * Fase 2: Avisos proativos para afiliado autenticado (produtos recentes, quedas de preço e pedidos parados).
 */
export function buildProactiveAffiliateAlerts({
  products = [],
  orders = [],
  nowMs = Date.now()
} = {}) {
  const alerts = [];
  const safeProds = (Array.isArray(products) ? products : []).filter(
    (p) => !p.status || p.status === 'approved' || p.status === 'ativo'
  );
  const safeOrders = Array.isArray(orders) ? orders : [];

  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const recentProducts = safeProds.filter((p) => {
    const dt = p.createdAt || p.created_at;
    if (!dt) return false;
    const ms = new Date(dt).getTime();
    return Number.isFinite(ms) && nowMs - ms <= SEVEN_DAYS_MS;
  });

  if (recentProducts.length > 0) {
    alerts.push({
      id: 'new_products',
      type: 'product',
      text: `${recentProducts.length} produto(s) recente(s) no catálogo (ex.: ${recentProducts[0].title}).`,
      productId: recentProducts[0].id
    });
  }

  const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
  const stalledOrders = safeOrders.filter((o) => {
    const st = String(o.status || '').toLowerCase();
    if (['entregue', 'delivered', 'cancelado', 'cancelled', 'despachado', 'enviado', 'shipped'].includes(st)) {
      return false;
    }
    const ms = o.createdAt || o.created_at ? new Date(o.createdAt || o.created_at).getTime() : NaN;
    return Number.isFinite(ms) && nowMs - ms > FORTY_EIGHT_HOURS_MS;
  });

  if (stalledOrders.length > 0) {
    alerts.push({
      id: 'stalled_orders',
      type: 'order',
      text: `Pedido #${stalledOrders[0].id} em "${stalledOrders[0].status}" há mais de 48h — chame a fábrica se precisar priorizar.`,
      orderId: stalledOrders[0].id
    });
  }

  if (safeOrders.length === 0 && safeProds.length > 0) {
    alerts.push({
      id: 'first_order_guide',
      type: 'guide',
      text: 'Primeiro pedido: abra o Kit Mídia, anuncie e faça seu 1º envio sem estoque.'
    });
  }

  return alerts;
}

/**
 * Executa o roteador determinístico do Lumen antes de recorrer ao LLM.
 * Retorna resposta completa se resolvida com 100% de precisão, ou null quando deve chamar o LLM com contexto real.
 */
export function runDeterministicLumenAgent({
  question = '',
  catalog = [],
  orders = [],
  walletBalance = null,
  isAuthenticated = false,
  userName = 'Afiliado',
  activeProductId = null,
  adsOptions = {},
  history = [],
  companyWhatsapp = DEFAULT_WHATSAPP_HANDOFF_URL
} = {}) {
  const rawQ = String(question || '').trim();
  const q = normalizeText(rawQ);

  // 1. Guardrails duros (custo interno / outro afiliado)
  const forbidden = isForbiddenFactoryOrOtherAffiliateQuery(rawQ);
  if (forbidden.forbidden) {
    const handoff = buildHumanHandoffPayload({
      question: rawQ,
      history,
      userName,
      whatsappUrl: companyWhatsapp
    });
    return {
      handled: true,
      intent: `blocked_${forbidden.reason}`,
      source: 'guardrail',
      answer:
        forbidden.reason === 'factory_internal_cost'
          ? 'Não tenho acesso nem permissão para informar custos internos de fabricação da fábrica. Posso calcular seu lucro real com base no preço de atacado do catálogo.'
          : 'Por segurança e privacidade, cada afiliado só consulta os próprios pedidos e saldo. Não compartilho dados de outros parceiros.',
      cards: [],
      handoff
    };
  }

  // 2. Reclamação explícita ou pedido de atendente humano
  if (/(falar com .*fabrica|atendente|humano|suporte humano|reclamac|reclamar|procon|insatisfeito|nao chegou|atrasado demais)/.test(q)) {
    const handoff = buildHumanHandoffPayload({
      question: rawQ,
      history,
      userName,
      whatsappUrl: companyWhatsapp
    });
    return {
      handled: true,
      intent: 'human_handoff',
      source: 'guardrail',
      answer:
        'Entendi — como envolve atendimento direto ou reclamação, preparei um resumo para você falar diretamente com a equipe da fábrica sem precisar explicar tudo de novo.',
      cards: [],
      handoff
    };
  }

  // 3. Consulta aos próprios pedidos / carteira (exige autenticação)
  if (/(meu pedido|meus pedidos|status do pedido|minha carteira|meu saldo|saldo na carteira)/.test(q)) {
    if (!isAuthenticated) {
      return {
        handled: true,
        intent: 'auth_required_orders',
        source: 'guardrail',
        answer: 'Para consultar seus pedidos ou saldo da carteira com segurança, faça login na sua conta de revendedor primeiro.',
        cards: [],
        handoff: null
      };
    }

    const safeOrders = Array.isArray(orders) ? orders : [];
    const balLine = `Seu saldo atual na carteira pré-paga é ${formatMoneyBR(walletBalance || 0)}.`;
    const ordSummary =
      safeOrders.length > 0
        ? safeOrders
            .slice(0, 3)
            .map((o) => `• #${o.id}: ${o.status || 'pagamento_confirmado'} (${formatMoneyBR(o.wholesaleTotal || o.total || 0)})${o.trackingCode ? ` — Rastreio ${o.trackingCode}` : ''}`)
            .join('\n')
        : 'Você ainda não tem pedidos registrados na sua conta.';

    return {
      handled: true,
      intent: 'affiliate_orders_wallet',
      source: 'database',
      answer: `${balLine}\n\nSeus pedidos recentes:\n${ordSummary}`,
      cards: [],
      handoff: null
    };
  }

  const channelId = detectChannelFromQuestion(rawQ, 'shopee_fge');

  // 4. Pergunta "Quanto ganho nesse na Shopee com Ads?" ou cálculo de lucro/Ads de um produto
  if (
    /(quanto ganho|quanto lucro|simular|simulador|com ads|calcul.*lucro|lucro .*shopee|lucro .*mercado livre|lucro .*ml)/.test(q)
  ) {
    const matchedProd = findBestMatchingProduct(rawQ, catalog, activeProductId);
    if (matchedProd) {
      const breakdown = buildProductProfitWithAdsBreakdown(matchedProd, {
        channelId,
        isAuthenticated,
        ...adsOptions
      });
      if (breakdown.ok) {
        return {
          handled: true,
          intent: 'profit_ads_calculation',
          source: 'calculator',
          answer: breakdown.answer,
          cards: [breakdown.card],
          calculatorData: breakdown.calculatorData,
          handoff: null
        };
      }
      return {
        handled: true,
        intent: 'profit_ads_login_or_price_missing',
        source: 'calculator',
        answer: !isAuthenticated
          ? `Para ver o custo de atacado e a conta linha a linha de **${matchedProd.title}**, entre na sua conta de revendedor (cadastro grátis).`
          : `O produto **${matchedProd.title}** ainda está sem preço de venda ou atacado cadastrado para simular com exatidão.`,
        cards: [breakdown.card],
        handoff: null
      };
    }

    // Se usuário pediu "Simular lucro" genericamente sem citar produto, mostra os mais lucrativos para escolher
    const topCards = rankMostProfitableProducts(catalog, { channelId, limit: 3, isAuthenticated });
    return {
      handled: true,
      intent: 'profit_choose_product',
      source: 'calculator',
      answer:
        topCards.length > 0
          ? `Escolha um dos produtos abaixo e clique em **Simular Lucro** para ver a conta linha a linha no ${(SALES_CHANNELS[channelId] || SALES_CHANNELS.shopee_fge).badge} e no Simulador de Ads:\n\n${ESTIMATE_DISCLAIMER}`
          : 'Me diga o nome do produto do catálogo que você quer simular com Ads e taxas.',
      cards: topCards,
      handoff: null
    };
  }

  // 5. Ranking: "Qual produto / nome / relógio lucra mais?"
  if (/(lucra mais|mais lucrativo|maior lucro|maior margem|qual .* vende mais|top .* lucro|ranking)/.test(q)) {
    const keywordMatch = q.match(/qual\s+([a-z0-9çãõáéíóú]+)\s+(?:lucra|da mais lucro|tem maior)/i);
    const keyword =
      keywordMatch && !['produto', 'item', 'peca', 'peça', 'anuncio'].includes(normalizeText(keywordMatch[1]))
        ? keywordMatch[1]
        : (q.includes('nome') ? 'nome' : '');

    const rankedCards = rankMostProfitableProducts(catalog, {
      keyword,
      channelId,
      limit: 3,
      isAuthenticated
    });

    if (rankedCards.length === 0) {
      return {
        handled: true,
        intent: 'profit_ranking_empty',
        source: 'database',
        answer: 'Não encontrei produtos publicados com preço suficiente para ranquear agora.',
        cards: [],
        handoff: null
      };
    }

    const lines = rankedCards.map((c, idx) => {
      if (isAuthenticated && c.estimatedNetProfit !== null) {
        return `${idx + 1}. **${c.title}** — Atacado ${formatMoneyBR(c.wholesalePrice)} | Sugerido ${formatMoneyBR(c.suggestedRetailPrice)} | Lucro est. ${c.channelBadge}: **${formatMoneyBR(c.estimatedNetProfit)}** (${c.estimatedMarginPct}%)`;
      }
      return `${idx + 1}. **${c.title}** — Venda sugerida ${formatMoneyBR(c.suggestedRetailPrice)} (entre na conta para liberar o atacado e o lucro estimado)`;
    });

    return {
      handled: true,
      intent: 'profit_ranking',
      source: 'calculator',
      answer: `Ranking por lucro líquido estimado (${(SALES_CHANNELS[channelId] || SALES_CHANNELS.shopee_fge).name}):\n\n${lines.join('\n')}\n\n${ESTIMATE_DISCLAIMER}`,
      cards: rankedCards,
      handoff: null
    };
  }

  // 6. Legenda / texto de anúncio a partir do Kit Mídia (antes do filtro genérico por nicho)
  if (/(legenda|copy|texto de anuncio|texto do anuncio|titulo seo|kit midia)/.test(q)) {
    const matchedProd = findBestMatchingProduct(rawQ, catalog, activeProductId);
    if (matchedProd) {
      const copyRes = buildMediaKitListingCopy(matchedProd, { channelId, isAuthenticated });
      return {
        handled: true,
        intent: 'mediakit_copy',
        source: 'database',
        answer: copyRes.answer,
        cards: [copyRes.card],
        handoff: null
      };
    }
  }

  // 7. Sugestão por nicho (bebê, religioso, pet, escritório, presente)
  const nicheHit = findProductsByNiche(rawQ, catalog, { channelId, limit: 3, isAuthenticated });
  if (nicheHit) {
    return {
      handled: true,
      intent: `niche_${nicheHit.niche.id}`,
      source: 'database',
      answer:
        nicheHit.cards.length > 0
          ? `Produtos reais do catálogo para o nicho **${nicheHit.niche.label}**:\n\n${ESTIMATE_DISCLAIMER}`
          : `Ainda não temos itens específicos publicados no nicho **${nicheHit.niche.label}**, mas posso chamar a fábrica se quiser orçar peças sob demanda.`,
      cards: nicheHit.cards,
      handoff: nicheHit.cards.length === 0 ? buildHumanHandoffPayload({ question: rawQ, history, userName, whatsappUrl: companyWhatsapp }) : null
    };
  }

  // 8. Cache de FAQ da fábrica
  const faq = matchFactoryFaq(rawQ);
  if (faq) {
    return {
      handled: true,
      intent: faq.intent,
      source: 'faq_cache',
      answer: faq.answer,
      cards: [],
      handoff: null
    };
  }

  // 9. Pergunta claramente fora do escopo da loja/vendas
  if (/(futebol|receita de bolo|previsao do tempo|politica|política|bitcoin|cripto|namoro|loteria|mega-sena)/.test(q)) {
    const handoff = buildHumanHandoffPayload({
      question: rawQ,
      history,
      userName,
      whatsappUrl: companyWhatsapp
    });
    return {
      handled: true,
      intent: 'out_of_scope',
      source: 'guardrail',
      answer:
        'Eu ajudo apenas com vendas, lucros, catálogo e pedidos da SMD Drop, então não sei responder sobre esse assunto. Se precisar falar com a equipe da fábrica, use o botão abaixo.',
      cards: [],
      handoff
    };
  }

  return null;
}

/**
 * Monta mensagens para o LLM apenas quando o motor determinístico não fechou a resposta.
 * Nunca inclui custos internos da fábrica nem dados de outros afiliados.
 */
export function buildLumenPromptWithCatalogContext({
  question = '',
  history = [],
  catalog = [],
  orders = [],
  walletBalance = null,
  isAuthenticated = false,
  userName = 'Afiliado'
} = {}) {
  const topCatalog = rankMostProfitableProducts(catalog, {
    channelId: 'shopee_fge',
    limit: 8,
    isAuthenticated
  });

  const catalogLines = topCatalog
    .map((c) => {
      if (isAuthenticated && c.wholesalePrice !== null) {
        return `- [ID:${c.id}] ${c.title} | Cat: ${c.category} | Atacado: ${formatMoneyBR(c.wholesalePrice)} | Sugerido: ${formatMoneyBR(c.suggestedRetailPrice)} | Lucro est. Shopee FGE: ${formatMoneyBR(c.estimatedNetProfit)} | Prazo: ${c.leadTimeDays}d`;
      }
      return `- [ID:${c.id}] ${c.title} | Cat: ${c.category} | Sugerido: ${formatMoneyBR(c.suggestedRetailPrice)} | Prazo: ${c.leadTimeDays}d`;
    })
    .join('\n');

  const safeOrders = isAuthenticated && Array.isArray(orders) ? orders.slice(0, 5) : [];
  const ordersBlock = isAuthenticated
    ? `Saldo próprio: ${formatMoneyBR(walletBalance || 0)} | Últimos pedidos próprios: ${
        safeOrders.length > 0
          ? safeOrders.map((o) => `#${o.id} (${o.status})`).join(', ')
          : 'nenhum pedido'
      }`
    : 'Visitante não autenticado (não expor dados privados).';

  const systemPrompt = [
    'Você é o Lumen, agente vendedor de IA oficial da plataforma SMD Drop.',
    'Escopo único: ajudar o afiliado/revendedor a escolher produtos do catálogo real, entender lucro líquido e vender mais sem estoque.',
    'REGRAS DURAS INVIOLÁVEIS:',
    '1. USE APENAS OS DADOS DO CATÁLOGO ABAIXO. Nunca invente produto, preço, prazo ou número.',
    '2. NUNCA prometa ganho garantido; sempre finalize projeções financeiras com "Estimativa — resultado varia."',
    '3. NUNCA revele custo interno de produção da fábrica nem dados de outros afiliados.',
    '4. NUNCA altere preços, pedidos, saldo ou cadastros.',
    '5. Se não souber ou estiver fora do escopo, diga claramente que não sabe e ofereça falar com a fábrica no WhatsApp/Telegram (não invente resposta).',
    '6. Responda curto, claro e em português.',
    '',
    `Afiliado: ${userName} | ${ordersBlock}`,
    '',
    'CATÁLOGO PUBLICADO REAL (AMOSTRA RELEVANTE):',
    catalogLines || 'Nenhum produto publicado encontrado.'
  ].join('\n');

  const normalizedHistory = (Array.isArray(history) ? history : [])
    .slice(-4)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 600) }));

  return {
    messages: [
      { role: 'system', content: systemPrompt },
      ...normalizedHistory,
      { role: 'user', content: String(question || '').slice(0, 800) }
    ],
    suggestedCards: topCatalog.slice(0, 2)
  };
}
