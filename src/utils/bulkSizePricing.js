/**
 * Precificação em massa por tamanho detectado no nome da variação (ex: "Rosa Bebê - 50cm", "80cm - Branco").
 * Permite corrigir dezenas de anúncios com 60-96 variações cor x tamanho de uma vez mantendo em rascunho.
 */

export const DEFAULT_NAME_SIZE_TABLE = [
  { sizeCm: 30, wholesalePrice: 29.49, suggestedPrice: 65.99 },
  { sizeCm: 40, wholesalePrice: 34.49, suggestedPrice: 77.99 },
  { sizeCm: 50, wholesalePrice: 39.49, suggestedPrice: 89.99 },
  { sizeCm: 60, wholesalePrice: 44.49, suggestedPrice: 95.99 },
  { sizeCm: 70, wholesalePrice: 49.49, suggestedPrice: 113.99 },
  { sizeCm: 80, wholesalePrice: 54.49, suggestedPrice: 119.99 },
  { sizeCm: 100, wholesalePrice: 64.49, suggestedPrice: 143.99 },
  { sizeCm: 120, wholesalePrice: 74.49, suggestedPrice: 167.99 }
];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Extrai medida linear em centímetros do nome da variação (ex.: "Azul - 60cm", "80cm Composto - Marrom").
 * Ignora medidas 2D (30x10cm) e contagens ("30 unidades", "16 letras").
 * @param {string} nameStr
 * @returns {number | null}
 */
export function extractSizeCmFromVariationName(nameStr) {
  if (!nameStr || typeof nameStr !== 'string') return null;

  // Evita confundir dimensões 2D (ex: 30x10cm) com largura linear simples
  if (/\d+\s*[x×]\s*\d+\s*cm/i.test(nameStr)) {
    return null;
  }

  const match = nameStr.match(/(?:^|[^\d.])(\d{2,3})\s*cm(?=$|[^a-z0-9])/i);
  if (!match) return null;

  const size = parseInt(match[1], 10);
  return Number.isFinite(size) && size > 0 ? size : null;
}

/**
 * Aplica a tabela de preços por tamanho e estoque fixo opcional às variações de um produto.
 * Mantém status original (rascunho / pending_approval) quando preserveStatus=true.
 */
export function applySizeTableToProduct(
  product,
  { sizeTable = DEFAULT_NAME_SIZE_TABLE, fixedStock = 100, preserveStatus = true } = {}
) {
  if (!product) {
    return { updatedProduct: product, matchedCount: 0, unmatchedCount: 0, totalVariations: 0 };
  }

  const tableMap = new Map();
  (Array.isArray(sizeTable) ? sizeTable : []).forEach((row) => {
    const cm = parseInt(row?.sizeCm, 10);
    const w = round2(row?.wholesalePrice);
    const s = round2(row?.suggestedPrice);
    if (Number.isFinite(cm) && cm > 0 && w >= 0 && s >= 0) {
      tableMap.set(cm, { wholesalePrice: w, suggestedPrice: s });
    }
  });

  const applyStock = fixedStock !== null && fixedStock !== undefined && fixedStock !== '';
  const stockNum = applyStock ? Math.max(0, parseInt(fixedStock, 10) || 0) : null;

  const vars = Array.isArray(product.variations) ? product.variations : [];
  let matchedCount = 0;
  let unmatchedCount = 0;

  const nextVars = vars.map((v) => {
    const detectedCm = extractSizeCmFromVariationName(v?.name || v?.rawName || '');
    const entry = detectedCm ? tableMap.get(detectedCm) : null;

    if (entry) {
      matchedCount += 1;
      return {
        ...v,
        wholesalePrice: entry.wholesalePrice,
        price: entry.suggestedPrice,
        stock: applyStock ? stockNum : (Number(v.stock) || 0),
        detectedDim: `${detectedCm}cm`,
        pricingFormula: `Tabela Fábrica (${detectedCm}cm)`
      };
    }

    unmatchedCount += 1;
    return applyStock ? { ...v, stock: stockNum } : v;
  });

  const validWholesales = nextVars.map((v) => Number(v.wholesalePrice) || 0).filter((w) => w > 0);
  const validRetails = nextVars.map((v) => Number(v.price) || 0).filter((r) => r > 0);

  const nextWholesale = validWholesales.length > 0 ? Math.min(...validWholesales) : (Number(product.wholesalePrice) || 0);
  const nextRetail = validRetails.length > 0 ? Math.min(...validRetails) : (Number(product.suggestedRetailPrice) || 0);

  const updatedProduct = {
    ...product,
    variations: nextVars,
    wholesalePrice: nextWholesale,
    suggestedRetailPrice: nextRetail,
    factoryStock: applyStock ? stockNum : (Number(product.factoryStock) || 0),
    needsPriceReview: !(nextRetail > 0),
    needsFactoryPricing: !(nextWholesale > 0),
    status: preserveStatus ? (product.status || 'rascunho') : product.status
  };

  return {
    updatedProduct,
    matchedCount,
    unmatchedCount,
    totalVariations: vars.length
  };
}

/**
 * Aplica a tabela em lote para múltiplos produtos selecionados.
 */
export function applySizeTableToProductsBatch(selectedProducts, options = {}) {
  const list = Array.isArray(selectedProducts) ? selectedProducts : [];
  const updatedProducts = [];
  let productsUpdated = 0;
  let totalVariationsUpdated = 0;
  let totalVariationsUnmatched = 0;

  for (const prod of list) {
    const res = applySizeTableToProduct(prod, options);
    updatedProducts.push(res.updatedProduct);
    if (res.matchedCount > 0 || (options.fixedStock !== null && options.fixedStock !== undefined && options.fixedStock !== '')) {
      productsUpdated += 1;
    }
    totalVariationsUpdated += res.matchedCount;
    totalVariationsUnmatched += res.unmatchedCount;
  }

  return {
    updatedProducts,
    summary: {
      productsProcessed: list.length,
      productsUpdated,
      totalVariationsUpdated,
      totalVariationsUnmatched
    }
  };
}

/**
 * Aplica preço de atacado fixo, preço sugerido fixo e estoque fixo em TODAS as variações de um produto,
 * sobrescrevendo escalas proporcionais ou preços antigos da Shopee e mantendo em rascunho.
 */
export function applyFixedPriceToProduct(
  product,
  { wholesalePrice, suggestedPrice, fixedStock = 100, preserveStatus = true } = {}
) {
  if (!product) {
    return { updatedProduct: product, totalVariations: 0 };
  }

  const nextW = round2(wholesalePrice);
  const nextS = round2(suggestedPrice);
  const applyStock = fixedStock !== null && fixedStock !== undefined && fixedStock !== '';
  const stockNum = applyStock ? Math.max(0, parseInt(fixedStock, 10) || 0) : null;

  const vars = Array.isArray(product.variations) ? product.variations : [];
  const nextVars = vars.map((v) => ({
    ...v,
    wholesalePrice: nextW,
    price: nextS,
    stock: applyStock ? stockNum : (Number(v.stock) || 0),
    pricingFormula: 'Preço Fixo em Massa'
  }));

  const updatedProduct = {
    ...product,
    variations: nextVars,
    wholesalePrice: nextW,
    suggestedRetailPrice: nextS,
    factoryStock: applyStock ? stockNum : (Number(product.factoryStock) || 0),
    needsPriceReview: !(nextS > 0),
    needsFactoryPricing: !(nextW > 0),
    status: preserveStatus ? (product.status || 'rascunho') : product.status
  };

  return {
    updatedProduct,
    totalVariations: vars.length
  };
}

/**
 * Aplica preço fixo + estoque fixo em lote para todos os produtos e variações selecionadas.
 */
export function applyFixedPriceToProductsBatch(selectedProducts, options = {}) {
  const list = Array.isArray(selectedProducts) ? selectedProducts : [];
  const updatedProducts = [];
  let totalVariationsUpdated = 0;

  for (const prod of list) {
    const res = applyFixedPriceToProduct(prod, options);
    updatedProducts.push(res.updatedProduct);
    totalVariationsUpdated += res.totalVariations;
  }

  return {
    updatedProducts,
    summary: {
      productsProcessed: list.length,
      productsUpdated: list.length,
      totalVariationsUpdated
    }
  };
}
