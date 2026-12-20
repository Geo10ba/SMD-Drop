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
  calculateAdsSimulation,
  calculateSafeWholesalePrice,
  calculateBreakEvenAndSuggestions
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
    .replace(/[º°]/g, 'o')
    .replace(/ª/g, 'a')
    .replace(/(\d+)\s+cm\b/g, '$1cm')
    .trim();
}

export function sanitizeLumenOutputText(text, { isFactoryAdminView = false } = {}) {
  let out = String(text || '')
    .replace(/\\?\[\\?\[?\s*ACTION:[^\]]*(?:\\?\]\\?\]|$)/gi, '')
    .replace(/\bACTION:[A-Z0-9_:-]+/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!isFactoryAdminView && out) {
    out = out
      .replace(/custo\s+(?:de\s+)?(?:fabrica[cç][aã]o|produ[cç][aã]o|fabril|interno|atacado)/gi, 'seu preço')
      .replace(/atacado\s+(?:de\s+)?f[aá]brica/gi, 'seu preço')
      .replace(/(?:dono\s+da\s+f[aá]brica|propriet[aá]rio\s+da\s+f[aá]brica|seu\s+chefe|\bfala,?\s*chefe\b|\bsim,?\s*chefe\b)/gi, 'revendedor')
      .replace(/faturamento\s+(?:de\s+)?atacado(?:\s+em\s+esteira)?/gi, 'movimentação dos seus pedidos')
      .replace(/esteira\s+(?:de\s+)?produ[cç][aã]o/gi, 'produção')
      .replace(/estoque\s+(?:interno|de\s+insumos?)/gi, 'disponibilidade sob demanda')
      .replace(/insumos?(?:\s+(?:da\s+f[aá]brica|internos?))?/gi, 'materiais do produto');
  }

  return out;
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
  const imgs = Array.isArray(p?.images) && p.images.length > 0 ? p.images.filter(Boolean) : (img ? [img] : []);
  return {
    id: String(p?.id || ''),
    title: String(p?.title || 'Produto SMD Drop'),
    category: String(p?.category || p?.category_name || 'Geral'),
    pricingType: p?.pricingType || p?.pricing_type || 'fixed',
    wholesalePrice: wholesale,
    suggestedRetailPrice: suggested,
    leadTimeDays: Number(p?.leadTimeDays ?? p?.lead_time_days ?? 3) || 3,
    image: img,
    images: imgs,
    description: String(p?.description || '').replace(/<!--SMD_META:[\s\S]*?-->/g, '').trim(),
    dimensions: p?.dimensions || null,
    ncm: p?.ncm || '3926.90.90',
    variations: Array.isArray(p?.variations) ? p.variations : []
  };
}

export function formatOrderStatusSimple(status) {
  const st = String(status || '').toLowerCase();
  if (st === 'aguardando_pagamento' || st === 'pending') return 'Aguardando pagamento PIX';
  if (st === 'aguardando_impressao') return 'Pedido recebido na fábrica (aguardando etiqueta/impressão)';
  if (st === 'pagamento_confirmado') return 'Pagamento confirmado (entrando na fila de corte)';
  if (st === 'corte_laser' || st === 'em_producao' || st === 'in_production') return 'Em produção na fábrica';
  if (st === 'pronto_envio') return 'Pronto para coleta da transportadora';
  if (st === 'despachado' || st === 'enviado' || st === 'shipped') return 'Enviado ao comprador';
  if (st === 'entregue' || st === 'delivered') return 'Entregue ao destinatário';
  if (st === 'cancelado' || st === 'cancelled') return 'Cancelado';
  return status || 'Em processamento';
}

/**
 * Guardrail 1: detecta perguntas sobre custo interno da fábrica ou dados privados de outros afiliados.
 */
export function isForbiddenFactoryOrOtherAffiliateQuery(question) {
  const q = normalizeText(question);
  if (!q) return { forbidden: false };

  const factoryCostRegex =
    /(custo interno|custo de producao|custo de fabricacao|custo da fabrica|quanto a fabrica paga|quanto custa a chapa|factory_cost|factorycost|lucro da fabrica|margem da fabrica|custo do mdf pra fabrica|quanto sai pra fabrica|custo dos? insumos?|estoque interno|producao interna)/i;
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
 * Detecta canal mencionado pelo usuário.
 * Menção explícita a "Shopee" usa Shopee Padrão (14% + R$ 4,00); "Shopee FGE" / "Frete Grátis" usa FGE (20% + R$ 4,00).
 */
export function detectChannelFromQuestion(question, fallbackChannel = 'shopee_fge') {
  const q = normalizeText(question);
  if (q.includes('premium') && (q.includes('ml') || q.includes('mercado'))) return 'ml_premium';
  if (q.includes('ml') || q.includes('mercado livre') || q.includes('mercadolivre')) return 'ml_classic';
  if (q.includes('shopee')) {
    if (q.includes('fge') || q.includes('frete gratis') || q.includes('frete extra')) {
      return 'shopee_fge';
    }
    return 'shopee_standard';
  }
  if (q.includes('amazon')) return 'amazon_br';
  if (q.includes('direto') || q.includes('whatsapp') || q.includes('loja propria') || q.includes('instagram')) return 'direct_sale';
  return SALES_CHANNELS[fallbackChannel] ? fallbackChannel : 'shopee_fge';
}

/**
 * Encontra a variação exata citada na pergunta (ex.: "50cm", "Dourado 60cm").
 */
export function findMatchingVariation(question, product) {
  const vars = Array.isArray(product?.variations) ? product.variations : [];
  if (vars.length === 0) return null;

  const q = normalizeText(question);
  const sizeMatch = q.match(/\b(\d{2,3}cm)\b/);
  const requestedSize = sizeMatch ? sizeMatch[1] : null;

  const stopWords = new Set(['qual', 'quanto', 'ganho', 'nesse', 'desse', 'neste', 'sobre', 'shopee', 'mercado', 'livre', 'com', 'sem', 'para', 'pra', 'ads', 'lucro', 'lucra', 'mais', 'produto', 'produtos', 'me', 'uma', 'como', 'fazer', 'anuncio', 'legenda', 'copy', 'kit', 'midia', 'do', 'da', 'de', 'no', 'na', 'em', 'por', 'fge', 'padrao']);
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !stopWords.has(t));

  let bestVar = null;
  let bestScore = 0;

  for (const v of vars) {
    const vRawLabel = String(v?.name || v?.rawName || v?.label || v?.title || v?.detectedDim || '').trim();
    const vNorm = normalizeText(`${vRawLabel} ${v?.detectedDim || ''}`);
    if (!vNorm) continue;

    let score = 0;
    const varSizeMatch = vNorm.match(/\b(\d{2,3}cm)\b/);
    const varSize = varSizeMatch ? varSizeMatch[1] : null;

    if (requestedSize) {
      if (varSize === requestedSize || hasWholeWordOrPhrase(vNorm, requestedSize)) {
        score += 10;
      } else if (varSize && varSize !== requestedSize) {
        continue;
      }
    }

    for (const tk of tokens) {
      if (tk !== requestedSize && hasWholeWordOrPhrase(vNorm, tk)) {
        score += 3;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestVar = v;
    }
  }

  if (!bestVar || bestScore === 0) return null;

  const baseW = Number(product?.wholesalePrice ?? product?.wholesale_price ?? 0) || 0;
  const baseR = Number(product?.suggestedRetailPrice ?? product?.suggested_retail_price ?? 0) || 0;
  const varW = Number(bestVar?.wholesalePrice ?? bestVar?.wholesale_price ?? 0) || baseW;
  const varR = Number(bestVar?.price ?? bestVar?.suggestedPrice ?? bestVar?.suggestedRetailPrice ?? bestVar?.suggested_retail_price ?? 0) || baseR;

  const rawName = String(bestVar?.name || bestVar?.rawName || bestVar?.label || bestVar?.title || bestVar?.detectedDim || '').trim();
  const label = requestedSize && bestScore === 10
    ? requestedSize
    : (rawName || requestedSize || 'Variação');

  return {
    variation: bestVar,
    label,
    wholesalePrice: varW,
    suggestedRetailPrice: varR
  };
}

/**
 * Encontra o produto mais próximo da pergunta (incluindo busca em variações) ou o ativo em tela.
 */
export function findBestMatchingProduct(question, catalog, activeProductId = null) {
  const safeCatalog = (Array.isArray(catalog) ? catalog : [])
    .filter((p) => !p.status || p.status === 'approved' || p.status === 'ativo')
    .map(sanitizePublicProductSummary);

  if (safeCatalog.length === 0) return null;

  const q = normalizeText(question);
  const stopWords = new Set(['qual', 'quanto', 'ganho', 'nesse', 'desse', 'neste', 'sobre', 'shopee', 'mercado', 'livre', 'com', 'sem', 'para', 'pra', 'ads', 'lucro', 'lucra', 'mais', 'produto', 'produtos', 'me', 'uma', 'como', 'fazer', 'anuncio', 'legenda', 'copy', 'kit', 'midia', 'do', 'da', 'de', 'no', 'na', 'em', 'por', 'fge', 'padrao']);
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !stopWords.has(t));

  let best = null;
  let bestScore = 0;

  for (const prod of safeCatalog) {
    const titleNorm = normalizeText(prod.title);
    const catNorm = normalizeText(prod.category);
    const varsNorm = Array.isArray(prod.variations)
      ? prod.variations.map((v) => normalizeText(`${v?.name || ''} ${v?.rawName || ''} ${v?.label || ''} ${v?.detectedDim || ''}`)).filter(Boolean)
      : [];

    let score = 0;
    for (const tk of tokens) {
      if (titleNorm.includes(tk)) score += 3;
      else if (varsNorm.some((vn) => vn.includes(tk))) score += 3;
      else if (catNorm.includes(tk)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = prod;
    }
  }

  let selected = best && bestScore >= 3 ? best : null;
  if (!selected && activeProductId) {
    selected = safeCatalog.find((p) => p.id === String(activeProductId)) || null;
  }
  if (!selected) {
    selected = best || null;
  }
  if (!selected) return null;

  const matchedVar = findMatchingVariation(question, selected);
  if (!matchedVar) return selected;

  const alreadyHasLabel = normalizeText(selected.title).includes(normalizeText(matchedVar.label));
  return {
    ...selected,
    baseTitle: selected.title,
    title: alreadyHasLabel ? selected.title : `${selected.title} — ${matchedVar.label}`,
    wholesalePrice: matchedVar.wholesalePrice,
    suggestedRetailPrice: matchedVar.suggestedRetailPrice,
    matchedVariation: matchedVar
  };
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
    `• Preço sugerido: ${formatMoneyBR(dre.salePrice)}`,
    `• (-) Seu preço: -${formatMoneyBR(dre.wholesaleCost)}`,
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
 * Fase 3: Calendário de postagem simples por nicho / datas comemorativas.
 */
export function buildPostingCalendarByNiche(nicheId = 'bebe') {
  const cleanNiche = normalizeText(nicheId || 'geral');
  const sharedDates = [
    { window: '15–30 dias antes do Dia das Mães (Mai)', angle: 'Presente personalizado para mãe/família' },
    { window: '15–30 dias antes do Dia dos Pais (Ago)', angle: 'Decoração de escritório, garagem e churrasqueira' },
    { window: 'Outubro (Dia das Crianças)', angle: 'Nomes e decoração lúdica para quarto infantil' },
    { window: 'Novembro (Black Friday) & Dezembro (Natal)', angle: 'Combos de presentes e encomendas personalizadas antes do corte de envio' }
  ];

  const byNiche = {
    bebe: [
      { day: 'Seg', topic: 'Foto de quarto decorado com Nome 3D (antes/depois na parede)' },
      { day: 'Qua', topic: 'Reels curto mostrando espessura do MDF 6mm e acabamento sem rebarba' },
      { day: 'Sex', topic: 'Prova social + dica de presente para chá de bebê / maternidade' }
    ],
    religioso: [
      { day: 'Ter', topic: 'Foto ambientada de salmos/oração em sala ou cantinho de fé' },
      { day: 'Qui', topic: 'Vídeo curto do brilho/corte a laser para presentear família e amigos' },
      { day: 'Dom', topic: 'Post leve de reflexão com link do anúncio no Stories/Status' }
    ],
    pet: [
      { day: 'Seg', topic: 'Raças mais pedidas e opção de presente para tutor de pet' },
      { day: 'Qui', topic: 'Reels mostrando silêncio do mecanismo de relógio perto dos pets' },
      { day: 'Sáb', topic: 'Enquete nos Stories ("Qual raça combina com sua casa?") com link' }
    ],
    escritorio: [
      { day: 'Seg', topic: 'Placas de sinalização e identificação para clínicas, lojas e cafés' },
      { day: 'Qua', topic: 'Apresentação de durabilidade (ACM/MDF) e instalação fácil com dupla face' },
      { day: 'Sex', topic: 'Chamada B2B para escritórios e consultórios renovando recepção' }
    ],
    presente: [
      { day: 'Ter', topic: 'Quebra-cabeça/escultura personalizada com nomes da família' },
      { day: 'Qui', topic: 'Vídeo desembalando + detalhe da gravação a laser' },
      { day: 'Sáb', topic: 'Sugestão de presente criativo para aniversário e casamento' }
    ]
  };

  return {
    nicheId: cleanNiche,
    weeklyPlan: byNiche[cleanNiche] || byNiche.presente,
    seasonalDates: sharedDates
  };
}

function sanitizeBlindShippingCopyLine(line) {
  return String(line || '')
    .replace(/\bSMD\s*Drop\b/gi, '')
    .replace(/smddrop/gi, '')
    .replace(/por que comprar na[^:!.\n]*/gi, '')
    .replace(/\batacado\s+de\s+f[aá]brica\b/gi, 'acabamento profissional')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Fase 3: Gera pacote completo por marketplace a partir do Kit Mídia:
 * título SEO, descrição (100% etiqueta cega, sem citar fornecedor), preço sugerido, margem real, ordem de fotos e roteiro curto de vídeo.
 */
export function buildMediaKitListingCopy(product, { channelId = 'shopee_fge', isAuthenticated = true } = {}) {
  const prod = sanitizePublicProductSummary(product);
  const channel = SALES_CHANNELS[channelId] || SALES_CHANNELS.shopee_fge;
  const maxTitleLen = channelId.startsWith('ml') ? 60 : 120;
  const seoTitle = prod.title.slice(0, maxTitleLen);

  const rawLines = prod.description
    ? prod.description.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    : [];
  const filteredLines = rawLines
    .filter((l) => !/(smd\s*drop|smddrop|por que comprar na|f[aá]brica|atacado|fornecedor|etiqueta cega|dropshipping|envie.*(?:arte|arquivo).*png|pdf|gravamos a 3d|5 dias [uú]teis|despacho em \d+\s*dias [uú]teis)/i.test(l))
    .map(sanitizeBlindShippingCopyLine)
    .filter((l) => l.length > 3)
    .slice(0, 4);

  const descLines =
    filteredLines.length > 0
      ? filteredLines
      : [
          `${prod.title} produzido sob demanda com corte a laser de alta precisão e ótimo acabamento.`,
          `Embalagem reforçada para chegar em perfeitas condições ao comprador final.`
        ];

  const card = buildProductChatCard(prod, { channelId, isAuthenticated });
  const photoCount = prod.images.length;
  const photoOrder =
    photoCount > 1
      ? [
          `1. Capa (Foto #1): imagem principal limpa mostrando o produto por inteiro`,
          `2. Foto #2: ângulo lateral / detalhe do corte a laser`,
          ...(photoCount >= 3 ? [`3. Foto #3-${photoCount}: ambientação na parede/mesa e variações disponíveis`] : [])
        ]
      : ['1. Capa única: use a foto principal do Kit Mídia com boa nitidez (baixe em Fotos HD)'];

  const videoScript = [
    `Roteiro curto (15–20s para Reels/TikTok/Shopee Vídeo):`,
    `• 0–3s (Gancho): Mostre o ${prod.title} já instalado no ambiente.`,
    `• 4–12s (Prova): Close no corte limpo a laser e no material (${prod.category}).`,
    `• 13–20s (Chamada): "Feito sob encomenda e enviado pronto para sua casa — garanta o seu no link."`
  ];

  const priceLine =
    isAuthenticated && card.wholesalePrice !== null && card.estimatedNetProfit !== null
      ? `• Preço sugerido (${channel.badge}): ${formatMoneyBR(card.suggestedRetailPrice)} | Seu preço: ${formatMoneyBR(card.wholesalePrice)} | Margem est.: ${formatMoneyBR(card.estimatedNetProfit)} (${card.estimatedMarginPct}%)`
      : `• Preço sugerido referência: ${card.suggestedRetailPrice ? formatMoneyBR(card.suggestedRetailPrice) : 'definir na calculadora'}`;

  const text = [
    `Kit de Anúncio Pronto (${channel.name}):`,
    `• Título SEO (${seoTitle.length}/${maxTitleLen} chars): ${seoTitle}`,
    priceLine,
    `• Categoria: ${prod.category} | NCM: ${prod.ncm} | Prazo na ficha do produto: ${prod.leadTimeDays} dia(s)`,
    '',
    'Descrição pronta para copiar (100% livre de marca de fornecedor):',
    ...descLines.map((l) => `  ${l}`),
    '',
    'Sugestão de capa e ordem das fotos:',
    ...photoOrder.map((pLine) => `  ${pLine}`),
    '',
    ...videoScript,
    '',
    ESTIMATE_DISCLAIMER
  ].join('\n');

  return {
    answer: text,
    card
  };
}

/**
 * FAQ em cache da plataforma (0 tokens de LLM) + Guia do 1º pedido (Fase 2).
 */
export function matchFactoryFaq(question) {
  const q = normalizeText(question);
  if (!q) return null;

  if (/(primeiro pedido|1o pedido|como pedir|como faco .* pedido|como fazer .* pedido|passo a passo.*pedido|como comprar|como comeco a vender|como funciona .* pedido)/.test(q)) {
    return {
      intent: 'faq_first_order',
      answer: [
        'Passo a passo do seu 1º pedido como revendedor:',
        '1. Escolha o produto no catálogo e confira no botão **Lucro** o preço ideal para Shopee/ML.',
        '2. Abra o **Kit Mídia** para baixar as fotos HD e copie o título/descrição para anunciar na sua loja.',
        '3. Quando vender 1 unidade ao seu cliente, clique em **Comprar** no produto, anexe a etiqueta PDF/ZPL do marketplace (ou preencha Envio Direto).',
        '4. Pague o **seu preço** via Carteira Pré-Paga, PIX Direto ou PIX Mercado Pago e acompanhe em **Pedidos / Rastreio** (despacho em 24h ou conforme o prazo informado na ficha do produto).'
      ].join('\n')
    };
  }

  if (/(como funciona|envio cego|dropshipping|etiqueta|neutro|sem estoque)/.test(q)) {
    return {
      intent: 'faq_how_it_works',
      answer: [
        'Você vende sem estoque com **Envio Cego Neutro**:',
        '• Você anuncia usando as fotos e textos do Kit Mídia no Mercado Livre, Shopee, Amazon ou WhatsApp.',
        '• Após vender, paga apenas o **seu preço** + etiqueta/frete.',
        '• O pedido tem **despacho em 24h** (ou conforme prazo na ficha do produto), em embalagem neutra sem marca de fornecedor, direto para o seu cliente final.'
      ].join('\n')
    };
  }

  if (/(pix|carteira|pagamento|recarga|mercado pago|banco inter)/.test(q)) {
    return {
      intent: 'faq_payment',
      answer: [
        'Formas de pagamento disponíveis:',
        '• **Carteira Pré-Paga (0% taxa)**: recarregue via PIX e aproveite compensação instantânea nos pedidos.',
        '• **PIX Direto (0% taxa)**: pagamento por pedido na finalização.',
        '• **PIX Mercado Pago (+5%)**: compensação automática em segundos.'
      ].join('\n')
    };
  }

  if (/(prazo|demora|entrega|rastreio|rastrear|despacho)/.test(q)) {
    return {
      intent: 'faq_shipping_tracking',
      answer: [
        'Prazo e rastreamento de pedidos:',
        '• **Despacho em 24h** após pagamento confirmado (ou conforme o prazo específico informado na ficha do produto).',
        '• Para consultar qualquer código `ORD-...` ou rastreio sem expor dados do comprador, use o botão **Rastrear Pedido** no topo da página ou informe o número do pedido aqui.'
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
 * Fase 2: Avisos proativos para afiliado autenticado (produto novo, preço caiu, pedido parado, Pix pendente).
 */
export function buildProactiveAffiliateAlerts({
  products = [],
  orders = [],
  previousPriceMap = null,
  nowMs = Date.now()
} = {}) {
  const alerts = [];
  const safeProds = (Array.isArray(products) ? products : []).filter(
    (p) => !p.status || p.status === 'approved' || p.status === 'ativo'
  );
  const safeOrders = Array.isArray(orders) ? orders : [];

  // 1. Preço caiu no catálogo
  if (previousPriceMap && typeof previousPriceMap === 'object') {
    const priceDrops = safeProds.filter((p) => {
      const prevW = Number(previousPriceMap[p.id] || 0);
      const curW = Number(p.wholesalePrice || 0);
      return prevW > 0 && curW > 0 && curW < prevW - 0.01;
    });
    if (priceDrops.length > 0) {
      const firstDrop = priceDrops[0];
      const prevW = Number(previousPriceMap[firstDrop.id]);
      const curW = Number(firstDrop.wholesalePrice);
      alerts.push({
        id: 'price_drop',
        type: 'price_drop',
        text: `Preço caiu: ${firstDrop.title} baixou no atacado de ${formatMoneyBR(prevW)} para ${formatMoneyBR(curW)}.`,
        productId: firstDrop.id
      });
    }
  }

  // 2. Pix pendente nos pedidos do afiliado
  const pendingPixOrder = safeOrders.find((o) => {
    const payStatus = String(o.paymentStatus || o.payment_status || '').toLowerCase();
    const st = String(o.status || '').toLowerCase();
    const payMethod = String(o.paymentMethod || o.payment_method || '').toLowerCase();
    return (
      payStatus === 'pending' ||
      st === 'aguardando_pagamento' ||
      (st === 'aguardando_impressao' && payMethod.includes('pix') && !o.paidAt)
    );
  });
  if (pendingPixOrder) {
    alerts.push({
      id: 'pending_pix',
      type: 'payment',
      text: `Pix pendente no pedido #${pendingPixOrder.id} (${formatMoneyBR(pendingPixOrder.total || pendingPixOrder.wholesaleTotal || 0)}) — conclua para entrar no corte.`,
      orderId: pendingPixOrder.id
    });
  }

  // 3. Pedido parado > 48h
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
      text: `Pedido #${stalledOrders[0].id} em "${formatOrderStatusSimple(stalledOrders[0].status)}" há mais de 48h — chame a fábrica se precisar priorizar.`,
      orderId: stalledOrders[0].id
    });
  }

  // 4. Produto novo publicado recentemente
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
      text: `${recentProducts.length} produto(s) novo(s) no catálogo (ex.: ${recentProducts[0].title}).`,
      productId: recentProducts[0].id
    });
  }

  // 5. Guia do 1º pedido para quem ainda não vendeu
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
 * Fase 4: Analista financeiro e comercial do afiliado (lê apenas vendas reais do afiliado conectado).
 * Calcula vendas do mês, top itens, itens travados e verifica se Ads está consumindo o lucro (CPC > CPC máx).
 */
export function analyzeAffiliatePerformance({
  orders = [],
  catalog = [],
  question = '',
  channelId = 'shopee_fge',
  cpc = null,
  conversionPct = DEFAULT_ADS_CONVERSION_PCT,
  nowMs = Date.now()
} = {}) {
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safeCatalog = (Array.isArray(catalog) ? catalog : [])
    .filter((p) => !p.status || p.status === 'approved' || p.status === 'ativo')
    .map(sanitizePublicProductSummary);

  const curDate = new Date(nowMs);
  const curMonth = curDate.getUTCMonth();
  const curYear = curDate.getUTCFullYear();

  const monthOrders = safeOrders.filter((o) => {
    const rawDt = o.createdAt || o.created_at;
    if (!rawDt) return false;
    const d = new Date(rawDt);
    return d.getUTCMonth() === curMonth && d.getUTCFullYear() === curYear;
  });

  const targetOrders = monthOrders.length > 0 ? monthOrders : safeOrders;
  let monthRevenue = 0;
  let monthWholesale = 0;
  const soldByProduct = new Map();

  for (const ord of targetOrders) {
    const items = Array.isArray(ord.items) ? ord.items : [];
    monthWholesale += Number(ord.wholesaleTotal ?? ord.wholesale_total ?? ord.total ?? 0) || 0;
    for (const it of items) {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitSell = Number(it.customSellingPrice ?? it.suggestedRetailPrice ?? 0) || 0;
      monthRevenue += unitSell * qty;
      const key = String(it.productId || it.id || it.title || 'item');
      const prev = soldByProduct.get(key) || { title: it.title || 'Produto', qty: 0, wholesale: Number(it.unitWholesalePrice ?? it.wholesalePrice ?? 0), retail: unitSell };
      prev.qty += qty;
      soldByProduct.set(key, prev);
    }
  }

  const topSelling = Array.from(soldByProduct.values()).sort((a, b) => b.qty - a.qty);
  const channel = SALES_CHANNELS[channelId] || SALES_CHANNELS.shopee_fge;
  const hasExplicitCpc = cpc !== null && cpc !== undefined && !Number.isNaN(Number(cpc));
  const matchedFromQuestion = question ? findBestMatchingProduct(question, safeCatalog) : null;

  // Sem vendas reais E sem CPC informado: não inventar faturamento, nem custo de Ads, nem promessa inflada
  if (targetOrders.length === 0 && !hasExplicitCpc) {
    return {
      answer: [
        'Você ainda não possui histórico de vendas, pedidos ou campanhas de Ads registrados nesta conta.',
        '• Como não há dados reais de pedidos ou cliques, não vou presumir gastos com Ads nem faturamento.',
        '• Para simular os números oficiais antes de anunciar, pergunte informando o produto e o canal (ex.: *"Quanto ganho no Nome 50cm na Shopee com Ads?"*) ou informe seu CPC atual.'
      ].join('\n'),
      metrics: {
        ordersCount: 0,
        monthWholesale: 0,
        monthRevenue: 0,
        estimatedMonthProfit: 0,
        topSelling: [],
        maxCpcAllowed: null,
        cpcAboveLimit: false
      },
      cards: matchedFromQuestion ? [buildProductChatCard(matchedFromQuestion, { channelId, isAuthenticated: true })] : []
    };
  }

  const cpcVal = Math.max(0, hasExplicitCpc ? Number(cpc) : DEFAULT_ADS_CPC);
  const convVal = Math.max(0.1, Number(conversionPct) || DEFAULT_ADS_CONVERSION_PCT);

  // Avalia produto citado ou mais vendido contra CPC máximo
  const rankedCatalog = rankMostProfitableProducts(safeCatalog, { channelId, limit: 3, isAuthenticated: true });
  const focusProd =
    matchedFromQuestion ||
    (topSelling[0] && safeCatalog.find((p) => normalizeText(p.title) === normalizeText(topSelling[0].title))) ||
    (rankedCatalog[0] ? safeCatalog.find((p) => p.id === rankedCatalog[0].id) : null);

  let adsAlertText = '';
  let maxCpcAllowed = null;
  let suggestedSwap = null;

  if (focusProd && focusProd.wholesalePrice > 0 && focusProd.suggestedRetailPrice > 0) {
    const dre = calculateRealProfit({
      wholesaleCost: focusProd.wholesalePrice,
      salePrice: focusProd.suggestedRetailPrice,
      channelId
    });
    const adsSim = calculateAdsSimulation({
      profitBeforeAds: dre.netProfit,
      salePrice: dre.salePrice,
      adsMode: 'cpc_conversion',
      cpc: cpcVal,
      conversionPct: convVal
    });
    maxCpcAllowed = adsSim.maxCpcForTarget;

    if (cpcVal > maxCpcAllowed) {
      adsAlertText = `Alerta de Ads: com CPC de ${formatMoneyBR(cpcVal)} (${convVal}% conv.), seu Ads custa ${formatMoneyBR(adsSim.adsCostPerOrder)}/pedido e ultrapassa o CPC máximo recomendado de ${formatMoneyBR(maxCpcAllowed)} em ${focusProd.title} (sobram só ${formatMoneyBR(adsSim.netProfitWithAds)}).`;
    } else {
      adsAlertText = `Ads sob controle em ${focusProd.title}: CPC ${formatMoneyBR(cpcVal)} está dentro do máximo recomendado de ${formatMoneyBR(maxCpcAllowed)} (${formatMoneyBR(adsSim.netProfitWithAds)} livres estimados/pedido).`;
    }
  }

  if (rankedCatalog[0] && focusProd && rankedCatalog[0].id !== focusProd.id && targetOrders.length > 0) {
    suggestedSwap = rankedCatalog[0];
  }

  const estimatedMonthProfitBeforeChannel = Math.max(0, monthRevenue - monthWholesale);
  const channelEstimate = monthRevenue > 0
    ? monthOrders.length > 0
      ? monthRevenue - monthWholesale - monthRevenue * ((channel.commissionPct || 14) / 100)
      : estimatedMonthProfitBeforeChannel
    : 0;

  const lines = [
    `Análise dos seus números (${monthOrders.length > 0 ? 'mês atual' : 'total da conta'}):`,
    `• Pedidos contabilizados: ${targetOrders.length} | Seu preço total nos pedidos: ${formatMoneyBR(monthWholesale)}${monthRevenue > 0 ? ` | Venda est.: ${formatMoneyBR(monthRevenue)} | Lucro est. após canal: ${formatMoneyBR(channelEstimate)}` : ''}`,
    topSelling.length > 0
      ? `• Item que mais girou: ${topSelling[0].title} (${topSelling[0].qty} un.)`
      : '• Você ainda não possui vendas fechadas neste período.',
    adsAlertText || '• Para avaliar seu CPC de Ads, informe o produto e quanto está pagando por clique.',
    suggestedSwap
      ? `• Sugestão de troca com margem maior: **${suggestedSwap.title}** (Seu preço ${formatMoneyBR(suggestedSwap.wholesalePrice)} -> Preço sugerido ${formatMoneyBR(suggestedSwap.suggestedRetailPrice)}, lucro est. ${formatMoneyBR(suggestedSwap.estimatedNetProfit)} na ${suggestedSwap.channelBadge}).`
      : '',
    '',
    ESTIMATE_DISCLAIMER
  ].filter(Boolean);

  return {
    answer: lines.join('\n'),
    metrics: {
      ordersCount: targetOrders.length,
      monthWholesale: Math.round(monthWholesale * 100) / 100,
      monthRevenue: Math.round(monthRevenue * 100) / 100,
      estimatedMonthProfit: Math.round(channelEstimate * 100) / 100,
      topSelling: topSelling.slice(0, 3),
      maxCpcAllowed,
      cpcAboveLimit: maxCpcAllowed !== null ? cpcVal > maxCpcAllowed : false
    },
    cards: suggestedSwap ? [suggestedSwap] : (focusProd ? [buildProductChatCard(focusProd, { channelId, isAuthenticated: true })] : rankedCatalog.slice(0, 2))
  };
}

/**
 * Fase 5 (Admin Fábrica): gera resumo diário, auditoria de conversas/custo IA,
 * sugestões de ajuste de preço para aprovação humana e detecção de afiliado prestes a desistir.
 * NUNCA altera dados automaticamente.
 */
export function buildFactoryLumenAdminInsights({
  orders = [],
  products = [],
  users = [],
  conversations = [],
  nowMs = Date.now()
} = {}) {
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safeProducts = Array.isArray(products) ? products : [];
  const safeUsers = Array.isArray(users) ? users : [];
  const safeConvs = Array.isArray(conversations) ? conversations : [];

  const publishedProducts = safeProducts.filter((p) => p.status === 'approved' || p.status === 'ativo');
  const todayStartMs = nowMs - 24 * 60 * 60 * 1000;
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

  // Pedidos recentes e ativos
  const ordersToday = safeOrders.filter((o) => {
    const ms = o.createdAt || o.created_at ? new Date(o.createdAt || o.created_at).getTime() : NaN;
    return Number.isFinite(ms) && ms >= todayStartMs;
  });

  // Produtos vendidos por ID/título
  const soldProductIds = new Set();
  const soldProductTitles = new Set();
  const orderCountByReseller = new Map();
  const lastOrderByReseller = new Map();

  for (const o of safeOrders) {
    const emailKey = String(o.resellerEmail || o.reseller_email || '').toLowerCase().trim();
    const ordMs = o.createdAt || o.created_at ? new Date(o.createdAt || o.created_at).getTime() : 0;
    if (emailKey) {
      orderCountByReseller.set(emailKey, (orderCountByReseller.get(emailKey) || 0) + 1);
      if (ordMs > (lastOrderByReseller.get(emailKey) || 0)) {
        lastOrderByReseller.set(emailKey, ordMs);
      }
    }
    const items = Array.isArray(o.items) ? o.items : [];
    for (const it of items) {
      if (it.productId || it.id) soldProductIds.add(String(it.productId || it.id));
      if (it.title) soldProductTitles.add(normalizeText(it.title));
    }
  }

  const activeResellers = safeUsers.filter((u) => {
    if (u.role === 'admin') return false;
    const em = String(u.email || '').toLowerCase().trim();
    const lastMs = lastOrderByReseller.get(em) || 0;
    return lastMs > 0 && nowMs - lastMs <= fourteenDaysMs;
  });

  const stalledProducts = publishedProducts.filter(
    (p) => !soldProductIds.has(String(p.id)) && !soldProductTitles.has(normalizeText(p.title))
  );

  // Detectar afiliado prestes a desistir (aprovado com 0 pedidos após >7 dias OU sem pedido há >14 dias)
  const churnRiskResellers = safeUsers
    .filter((u) => u.role !== 'admin' && (u.status === 'aprovado' || !u.status))
    .map((u) => {
      const em = String(u.email || '').toLowerCase().trim();
      const count = orderCountByReseller.get(em) || 0;
      const lastOrderMs = lastOrderByReseller.get(em) || 0;
      const createdMs = u.createdAt || u.created_at ? new Date(u.createdAt || u.created_at).getTime() : nowMs;
      const daysSinceSignup = Math.floor((nowMs - createdMs) / (24 * 60 * 60 * 1000));
      const daysSinceLastOrder = lastOrderMs > 0 ? Math.floor((nowMs - lastOrderMs) / (24 * 60 * 60 * 1000)) : null;

      let reason = null;
      if (count === 0 && daysSinceSignup >= 7) {
        reason = `Cadastrado há ${daysSinceSignup} dias e ainda não fez o 1º pedido`;
      } else if (count > 0 && daysSinceLastOrder !== null && daysSinceLastOrder >= 14) {
        reason = `Sem novos pedidos há ${daysSinceLastOrder} dias (já comprou ${count}x antes)`;
      }

      if (!reason) return null;
      const cleanPhone = String(u.phone || '').replace(/\D/g, '');
      return {
        id: u.id,
        name: u.name || u.email,
        email: u.email,
        phone: u.phone || '',
        reason,
        whatsappUrl: cleanPhone.length >= 10
          ? `https://wa.me/55${cleanPhone.replace(/^55/, '')}?text=${encodeURIComponent(`Olá ${u.name || ''}, aqui é da fábrica SMD Drop! Vi seu cadastro conosco e quero te ajudar a escolher os produtos com melhor margem na Shopee/ML.`)}`
          : null
      };
    })
    .filter(Boolean)
    .slice(0, 10);

  // Sugestões de ajuste de preço para a fábrica APROVAR (nunca aplica sozinho)
  const priceSuggestions = stalledProducts
    .filter((p) => Number(p.wholesalePrice) > 0 && Number(p.suggestedRetailPrice) > 0)
    .map((p) => {
      const dre = calculateRealProfit({
        wholesaleCost: Number(p.wholesalePrice),
        salePrice: Number(p.suggestedRetailPrice),
        channelId: 'shopee_fge'
      });
      if (dre.netProfit >= 15 && dre.netMarginPct >= 18) return null;

      const safeCalc = calculateSafeWholesalePrice({
        suggestedRetailPrice: Number(p.suggestedRetailPrice),
        estimatedCost: Number(p.wholesalePrice) * 0.55,
        channelId: 'shopee_fge',
        targetFactoryProfit: Number(p.wholesalePrice) * 0.25,
        targetResellerProfit: 15.0
      });

      if (safeCalc.isViable && safeCalc.wholesalePrice < Number(p.wholesalePrice)) {
        return {
          productId: p.id,
          title: p.title,
          adjustmentType: 'wholesale',
          currentWholesale: Number(p.wholesalePrice),
          suggestedWholesale: safeCalc.wholesalePrice,
          suggestedRetail: Number(p.suggestedRetailPrice),
          currentResellerProfit: Math.round(dre.netProfit * 100) / 100,
          newResellerProfit: safeCalc.resellerNetProfit,
          reason: `Item parado com lucro apertado na Shopee FGE (${formatMoneyBR(dre.netProfit)}). Sugestão eleva ganho estimado do afiliado para ${formatMoneyBR(safeCalc.resellerNetProfit)}.`
        };
      }

      const retailSug = calculateBreakEvenAndSuggestions({
        wholesaleCost: Number(p.wholesalePrice),
        channelId: 'shopee_fge'
      });
      const targetRetail = Math.max(Number(p.suggestedRetailPrice), retailSug.competitivePrice15);
      if (targetRetail <= Number(p.suggestedRetailPrice) + 1) return null;

      const newDre = calculateRealProfit({
        wholesaleCost: Number(p.wholesalePrice),
        salePrice: targetRetail,
        channelId: 'shopee_fge'
      });

      return {
        productId: p.id,
        title: p.title,
        adjustmentType: 'retail',
        currentWholesale: Number(p.wholesalePrice),
        suggestedWholesale: Number(p.wholesalePrice),
        suggestedRetail: Math.round(targetRetail * 100) / 100,
        currentResellerProfit: Math.round(dre.netProfit * 100) / 100,
        newResellerProfit: Math.round(newDre.netProfit * 100) / 100,
        reason: `Item parado com lucro apertado (${formatMoneyBR(dre.netProfit)}). Subindo sugerido p/ ${formatMoneyBR(targetRetail)}, afiliado passa a lucrar est. ${formatMoneyBR(newDre.netProfit)}.`
      };
    })
    .filter(Boolean)
    .slice(0, 8);

  // Auditoria das conversas Lumen (perguntas frequentes, sem resposta e custo IA)
  const questionFreq = new Map();
  let llmCallsCount = 0;
  let freeCacheCallsCount = 0;
  const unansweredQuestions = [];

  for (const c of safeConvs) {
    const qText = String(c.question || '').trim();
    if (qText) {
      const k = normalizeText(qText).slice(0, 90);
      const entry = questionFreq.get(k) || { question: qText, count: 0 };
      entry.count += 1;
      questionFreq.set(k, entry);
    }
    const src = String(c.answer_source || c.answerSource || 'deterministic');
    if (src.startsWith('llm')) llmCallsCount += 1;
    else freeCacheCallsCount += 1;

    if (c.handoff_triggered || c.handoffTriggered || src === 'fallback_handoff' || c.intent === 'uncertain_handoff') {
      unansweredQuestions.push(c);
    }
  }

  const topQuestions = Array.from(questionFreq.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Estimativa simbólica conservadora de custo LLM (~US$ 0.0006/chamada = ~R$ 0,0035)
  const estimatedAiCostBrl = Math.round(llmCallsCount * 0.0035 * 100) / 100;

  return {
    dailySummary: {
      totalOrders: safeOrders.length,
      ordersToday: ordersToday.length,
      activeResellersCount: activeResellers.length,
      stalledProductsCount: stalledProducts.length,
      publishedProductsCount: publishedProducts.length
    },
    audit: {
      totalConversations: safeConvs.length,
      freeCacheCallsCount,
      llmCallsCount,
      estimatedAiCostBrl,
      unansweredCount: unansweredQuestions.length,
      unansweredQuestions: unansweredQuestions.slice(0, 20),
      topQuestions
    },
    priceSuggestions,
    churnRiskResellers
  };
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
          ? 'Essa informação operacional não é pública. Posso te mostrar o seu preço, o preço sugerido e simular o lucro líquido nos canais de venda.'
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

  // 3. Consulta aos próprios pedidos / carteira (exige autenticação, sem confundir com guia do 1º pedido)
  if (
    !/(primeiro pedido|1o pedido|como faco .* pedido|como fazer .* pedido|passo a passo.*pedido)/.test(q) &&
    /(qual .*status|status.*pedido|onde.*pedido|como.*pedido|rastrear.*pedido|acompanhar.*pedido|meu pedido|meus pedidos|minha carteira|meu saldo|saldo na carteira)/.test(q)
  ) {
    if (!isAuthenticated) {
      return {
        handled: true,
        intent: 'auth_required_orders',
        source: 'guardrail',
        answer: 'Para consultar o status do pedido ou saldo da carteira, informe o número do pedido (ex.: `ORD-12345`) ou entre na sua conta de revendedor e acesse **Pedidos / Rastreio**.',
        cards: [],
        handoff: null
      };
    }

    const safeOrders = Array.isArray(orders) ? orders : [];
    const balLine = `Seu saldo atual na carteira pré-paga é ${formatMoneyBR(walletBalance || 0)}.`;
    const ordCodeMatch = rawQ.match(/\b(ORD[-_A-Z0-9]+)\b/i) || rawQ.match(/#([A-Z0-9-]{3,})/i);

    if (ordCodeMatch) {
      const targetCode = String(ordCodeMatch[1] || '').toUpperCase();
      const matchedOrd = safeOrders.find((o) => String(o.id || '').toUpperCase() === targetCode);
      if (matchedOrd) {
        return {
          handled: true,
          intent: 'affiliate_orders_wallet',
          source: 'database',
          answer: `${balLine}\n\nPedido **#${matchedOrd.id}**: ${formatOrderStatusSimple(matchedOrd.status)} (${formatMoneyBR(matchedOrd.wholesaleTotal || matchedOrd.total || 0)})${matchedOrd.trackingCode ? ` — Rastreio ${matchedOrd.trackingCode}` : ''}.`,
          cards: [],
          handoff: null
        };
      }
      return {
        handled: true,
        intent: 'affiliate_orders_wallet',
        source: 'database',
        answer: `${balLine}\n\nNão encontrei o pedido **#${targetCode}** nesta conta. Confira o código ou acesse **Pedidos / Rastreio** para ver todos os seus envios.`,
        cards: [],
        handoff: null
      };
    }

    const ordSummary =
      safeOrders.length > 0
        ? `${safeOrders
            .slice(0, 3)
            .map((o) => `• #${o.id}: ${formatOrderStatusSimple(o.status)} (${formatMoneyBR(o.wholesaleTotal || o.total || 0)})${o.trackingCode ? ` — Rastreio ${o.trackingCode}` : ''}`)
            .join('\n')}\n\nSe quiser checar outro pedido específico, me informe o número (ex.: \`ORD-12345\`).`
        : 'Você ainda não tem pedidos registrados nesta conta. Se quiser consultar um pedido específico, me informe o número do pedido (ex.: `ORD-12345`) ou acesse **Rastrear Pedido**.';

    return {
      handled: true,
      intent: 'affiliate_orders_wallet',
      source: 'database',
      answer: `${balLine}\n\nSeus pedidos recentes:\n${ordSummary}`,
      cards: [],
      handoff: null
    };
  }

  // 3B. Fase 4: Analista de vendas do mês e alerta de CPC Ads comendo lucro (exige autenticação)
  if (/(minhas vendas|como estao .*vendas|como estão .*vendas|lucro do mes|lucro do mês|o que vendeu|o que travou|analise.*vendas|análise.*vendas|ads comendo|comendo .*lucro|meu ads|como esta.*ads|quanto posso gastar.*ads|cpc acima|cpc maximo|cpc máximo|troca de produto|trocar produto)/.test(q)) {
    if (!isAuthenticated) {
      return {
        handled: true,
        intent: 'auth_required_analytics',
        source: 'guardrail',
        answer: 'Para analisar suas vendas reais do mês e comparar o CPC do seu anúncio, faça login na sua conta de revendedor primeiro.',
        cards: [],
        handoff: null
      };
    }

    const cpcMatch = q.match(/cpc\s*(?:de|em|:)?\s*(?:r\$\s*)?(\d+(?:[.,]\d+)?)/i);
    const parsedCpc = cpcMatch ? parseFloat(cpcMatch[1].replace(',', '.')) : adsOptions?.cpc;
    const perf = analyzeAffiliatePerformance({
      orders,
      catalog,
      question: rawQ,
      channelId: detectChannelFromQuestion(rawQ, 'shopee_fge'),
      cpc: parsedCpc,
      conversionPct: adsOptions?.conversionPct
    });

    return {
      handled: true,
      intent: 'affiliate_performance_analysis',
      source: 'calculator',
      answer: perf.answer,
      cards: perf.cards,
      calculatorData: perf.metrics,
      handoff: null
    };
  }

  // 3C. Fase 3: Calendário de postagem por nicho / datas comemorativas
  if (/(calendario|calendário|datas comemorativas|quando postar|plano de postagem)/.test(q)) {
    const matchedNicheKey = Object.keys(NICHE_DEFINITIONS).find((k) =>
      hasWholeWordOrPhrase(q, k) || NICHE_DEFINITIONS[k].keywords.some((kw) => hasWholeWordOrPhrase(q, kw))
    ) || 'presente';
    const cal = buildPostingCalendarByNiche(matchedNicheKey);
    const calText = [
      `Calendário simples de postagem (${(NICHE_DEFINITIONS[matchedNicheKey]?.label || 'Presentes & Decoração')}):`,
      ...cal.weeklyPlan.map((w) => `• **${w.day}**: ${w.topic}`),
      '',
      'Datas sazonais principais:',
      ...cal.seasonalDates.map((d) => `• ${d.window}: ${d.angle}`)
    ].join('\n');

    return {
      handled: true,
      intent: 'content_calendar',
      source: 'faq_cache',
      answer: calText,
      cards: [],
      handoff: null
    };
  }

  const channelId = detectChannelFromQuestion(rawQ, 'shopee_fge');

  // 4. Pergunta "Quanto ganho nesse na Shopee com Ads?" ou cálculo de lucro/Ads de um produto
  if (
    /(quanto ganho|quanto lucro|quanto sobra|quanto fica|simular|simulador|com ads|sem ads|calcul.*lucro|lucro .*shopee|lucro .*mercado livre|lucro .*ml|margem|preco .*shopee|valor .*shopee)/.test(q)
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
          ? `Para ver o seu preço de revenda e a conta linha a linha de **${matchedProd.title}**, entre na sua conta de revendedor (cadastro grátis).`
          : `O produto **${matchedProd.title}** ainda está sem preço sugerido ou seu preço cadastrado para simular com exatidão.`,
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
  if (/(lucra mais|mais lucrativ|maior lucro|maior margem|mais rentav|melhor margem|compensa mais|qual .* vende mais|top .* lucro|ranking)/.test(q)) {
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
        return `${idx + 1}. **${c.title}** — Seu preço ${formatMoneyBR(c.wholesalePrice)} | Preço sugerido ${formatMoneyBR(c.suggestedRetailPrice)} | Lucro est. ${c.channelBadge}: **${formatMoneyBR(c.estimatedNetProfit)}** (${c.estimatedMarginPct}%)`;
      }
      return `${idx + 1}. **${c.title}** — Preço sugerido ${formatMoneyBR(c.suggestedRetailPrice)} (entre na conta para liberar o seu preço e o lucro estimado)`;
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

  // 6. Fase 3: Legenda, ordem de fotos e roteiro de vídeo a partir do Kit Mídia
  if (/(legenda|copy|texto de anuncio|texto do anuncio|crie um anuncio|criar anuncio|fazer anuncio|fazer um anuncio|anuncio para|titulo seo|kit midia|roteiro de video|roteiro de vídeo|ordem das fotos|foto de capa|descricao pronta)/.test(q)) {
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
  if (/(futebol|campeonato|receita de|como fazer bolo|como fazer pizza|previsao do tempo|clima hoje|politica|política|eleicao|presidente|bitcoin|cripto|namoro|loteria|mega-sena|horoscopo|signo|novela|filme|serie|musica|dieta|emagrecer|academia|codigo python|javascript|capital d[ao]|historia do brasil)/.test(q)) {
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
        'Eu ajudo apenas com catálogo, preços, lucros e pedidos da SMD Drop, então não consigo responder sobre esse assunto. Se precisar falar com o atendimento, use o botão de WhatsApp abaixo.',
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
  userName = 'Revendedor'
} = {}) {
  const detectedChannel = detectChannelFromQuestion(question, 'shopee_fge');
  const matchedProd = findBestMatchingProduct(question, catalog);
  const topCatalog = rankMostProfitableProducts(catalog, {
    channelId: detectedChannel,
    limit: 8,
    isAuthenticated
  });

  const combinedCards = [];
  const seenIds = new Set();
  if (matchedProd) {
    const matchedCard = buildProductChatCard(matchedProd, { channelId: detectedChannel, isAuthenticated });
    combinedCards.push({ card: matchedCard, sourceProd: matchedProd });
    seenIds.add(matchedCard.id);
  }
  for (const c of topCatalog) {
    if (!seenIds.has(c.id)) {
      const sourceProd = (Array.isArray(catalog) ? catalog : []).find((p) => String(p.id) === String(c.id));
      combinedCards.push({ card: c, sourceProd });
      seenIds.add(c.id);
    }
  }

  const catalogLines = combinedCards
    .slice(0, 8)
    .map(({ card: c, sourceProd }) => {
      const vars = Array.isArray(sourceProd?.variations) ? sourceProd.variations : [];
      const sizeSummaries = [];
      const seenLabels = new Set();
      for (const v of vars) {
        const lbl = String(v?.detectedDim || v?.name || '').trim();
        if (!lbl || seenLabels.has(lbl)) continue;
        seenLabels.add(lbl);
        const w = Number(v?.wholesalePrice ?? v?.wholesale_price ?? 0);
        const r = Number(v?.price ?? v?.suggestedPrice ?? v?.suggested_retail_price ?? 0);
        if (r > 0) {
          sizeSummaries.push(isAuthenticated && w > 0 ? `${lbl}: Seu preço ${formatMoneyBR(w)} / Sugerido ${formatMoneyBR(r)}` : `${lbl}: Sugerido ${formatMoneyBR(r)}`);
        }
        if (sizeSummaries.length >= 6) break;
      }
      const varSuffix = sizeSummaries.length > 0 ? ` | Tamanhos/Variações: ${sizeSummaries.join('; ')}` : '';

      if (isAuthenticated && c.wholesalePrice !== null) {
        return `- [ID:${c.id}] ${c.title} | Cat: ${c.category} | Seu preço: ${formatMoneyBR(c.wholesalePrice)} | Preço sugerido: ${formatMoneyBR(c.suggestedRetailPrice)} | Lucro est. ${c.channelBadge}: ${formatMoneyBR(c.estimatedNetProfit)} | Prazo: ${c.leadTimeDays}d${varSuffix}`;
      }
      return `- [ID:${c.id}] ${c.title} | Cat: ${c.category} | Preço sugerido: ${formatMoneyBR(c.suggestedRetailPrice)} | Prazo: ${c.leadTimeDays}d${varSuffix}`;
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
    'Você é o Lumen, assistente de vendas do Portal do Revendedor da plataforma SMD Drop.',
    'Escopo único: ajudar o revendedor a escolher produtos do catálogo real, entender seu lucro líquido e vender mais sem estoque.',
    'REGRAS DURAS INVIOLÁVEIS:',
    '1. USE APENAS OS NÚMEROS EXATOS DO CATÁLOGO ABAIXO. Nunca invente produto, faixa de preço (ex: "R$ 350-500"), prazo ou lucro.',
    '2. Fale sempre como assistente do REVENDEDOR ("seu preço", "preço sugerido"). NUNCA trate o usuário como "dono da fábrica", e NUNCA cite "custo de fabricação", "estoque interno", "insumos" ou "produção interna".',
    '3. NUNCA emita tags [[ACTION:...]] ou similares na resposta.',
    '4. NUNCA prometa ganho garantido; sempre finalize projeções financeiras com "Estimativa — resultado varia."',
    '5. Se a pergunta fugir do catálogo, vendas ou pedidos da SMD Drop, ou não tiver certeza com os dados abaixo, recuse educadamente sem mencionar operação interna da fábrica e encaminhe para o atendimento no WhatsApp.',
    '6. Responda curto, claro e em português.',
    '',
    `Revendedor: ${userName} | ${ordersBlock}`,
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
    suggestedCards: combinedCards.slice(0, 2).map((entry) => entry.card)
  };
}
