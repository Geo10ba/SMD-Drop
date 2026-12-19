import * as XLSX from 'xlsx';
import { normalizeCategoryName } from './categoryTranslations';
import { sanitizePhysicalProductDescription } from '../utils/productDescriptionSanitizer';

/**
 * Clean Shopee category strings and translate automatically to Portuguese
 */
export function cleanCategory(catStr) {
  if (!catStr || typeof catStr !== 'string') return 'Quadros & Decoração';
  let clean = catStr.replace(/^\d+\s*-\s*/, '').trim();
  if (clean.includes('/')) {
    const parts = clean.split('/').map(p => p.trim());
    clean = parts[parts.length - 1] || parts[0];
  }
  return normalizeCategoryName(clean);
}

/**
 * Clean and format variation names (e.g. "Vermelho,80cm" -> "Vermelho - 80cm")
 */
export function formatVariationName(nameStr) {
  if (!nameStr || typeof nameStr !== 'string') return 'Padrão';
  const trimmed = nameStr.trim();
  if (trimmed.includes(',')) {
    return trimmed.split(',').map(s => s.trim()).join(' - ');
  }
  return trimmed;
}

/**
 * Parse Shopee Excel files with 100% precision and produce an audit report.
 * Does NOT invent fallback prices, wholesale multipliers (0.45), Unsplash URLs, or inflated stocks.
 * @param {Array<{ name: string, data: ArrayBuffer | Uint8Array }>} files
 * @returns {{ products: Array<Object>, report: Object }}
 */
export function parseShopeeFilesWithReport(files) {
  const productsMap = new Map();
  const report = {
    totalFiles: Array.isArray(files) ? files.length : 0,
    parsedProducts: 0,
    missingPrices: [],
    missingImages: [],
    warnings: [],
    errors: []
  };

  for (const fileObj of files) {
    try {
      const workbook = XLSX.read(fileObj.data, { type: 'array' });
      if (!workbook.SheetNames || workbook.SheetNames.length === 0) continue;

      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

      if (!rows || rows.length < 2) continue;

      let techHeaderRow = -1;
      let humanHeaderRow = -1;

      for (let r = 0; r < Math.min(10, rows.length); r++) {
        const row = rows[r];
        if (!Array.isArray(row)) continue;
        const rowStr = row.join(' ').toLowerCase();

        if (rowStr.includes('et_title_product_id')) {
          techHeaderRow = r;
        }
        if (rowStr.includes('id do produto')) {
          humanHeaderRow = r;
        }
      }

      const headerIndex = humanHeaderRow !== -1 ? humanHeaderRow : (techHeaderRow !== -1 ? techHeaderRow : 0);
      const headers = rows[headerIndex].map(h => String(h || '').trim());
      const techHeaders = techHeaderRow !== -1 ? rows[techHeaderRow].map(h => String(h || '').trim()) : headers;

      // Coluna flexível aceitando cabeçalhos técnicos ou humanos (basic_info, sales_info, media_info, shipping_info, tax_info)
      const getCol = (techKws, humanKws) => {
        const techList = (Array.isArray(techKws) ? techKws : [techKws]).filter(Boolean).map((k) => k.toLowerCase());
        const humanList = (Array.isArray(humanKws) ? humanKws : [humanKws]).filter(Boolean).map((k) => k.toLowerCase());
        return headers.findIndex((h, idx) => {
          const tL = (techHeaders[idx] || '').toLowerCase();
          const hL = (h || '').toLowerCase();
          if (techList.some((kw) => tL.includes(kw))) return true;
          if (humanList.some((kw) => hL === kw)) return true;
          return false;
        });
      };

      const idCol = getCol(['et_title_product_id'], ['id do produto', 'product id']);
      const nameCol = getCol(['et_title_product_name'], ['nome do produto', 'product name']);
      const descCol = getCol(['et_title_product_description'], ['descrição do produto', 'descricao do produto']);
      const catCol = getCol(['et_title_category'], ['categoria']);
      const parentSkuCol = getCol(['et_title_parent_sku'], ['sku de referência', 'sku de referencia', 'sku principal']);
      const varIdCol = getCol(['et_title_variation_id'], ['variante identificador', 'id da variação', 'id da variacao', 'código da variação']);
      const varNameCol = getCol(['et_title_variation_name'], ['nome da variação', 'nome da variacao', 'nome', 'variação']);
      const varSkuCol = getCol(['et_title_variation_sku'], ['sku', 'sku da variação', 'sku da variacao']);
      const priceCol = getCol(['et_title_variation_price', 'et_title_product_price'], ['preço', 'preço (r$)', 'preco', 'preço de venda']);
      const stockCol = getCol(['et_title_variation_stock', 'et_title_product_stock'], ['estoque', 'estoque atual']);
      const gtinCol = getCol(['ps_gtin_code'], ['gtin (ean)', 'gtin', 'ean']);
      
      const ncmCol = getCol('ps_invoice_ncm', 'ncm');
      const cestCol = getCol('ps_invoice_cest', 'cest');
      const unitCol = getCol('ps_invoice_measure_unit', 'unidade de medida');
      const cfopSameCol = getCol('ps_invoice_cfop_same', 'cfop (mesmo estado)');
      const cfopDiffCol = getCol('ps_invoice_cfop_diff', 'cfop (outro estado)');
      const csosnCol = getCol('ps_invoice_csosn', 'csosn');
      const originCol = getCol('ps_invoice_origin', 'origem');
      const weightCol = getCol('et_title_product_weight', 'peso do produto/kg');
      const lengthCol = getCol('et_title_product_length', 'comprimento');
      const widthCol = getCol('et_title_product_width', 'largura');
      const heightCol = getCol('et_title_product_height', 'altura');

      // Find image columns
      const imageCols = [];
      headers.forEach((h, idx) => {
        const hLower = h.toLowerCase();
        const techLower = (techHeaders[idx] || '').toLowerCase();
        if (
          hLower.includes('imagem') || 
          hLower.includes('image') || 
          hLower.includes('foto') ||
          techLower.includes('image') || 
          techLower.includes('cover')
        ) {
          imageCols.push(idx);
        }
      });

      for (let r = headerIndex + 1; r < rows.length; r++) {
        const row = rows[r];
        if (!Array.isArray(row) || row.every(cell => cell === '' || cell === undefined)) continue;

        const firstCell = String(row[0] || '').trim();
        if (firstCell === 'sales_info' || firstCell === 'basic_info' || firstCell === 'shipping_info' || firstCell === 'tax_info' || firstCell === 'media_info') continue;
        if (firstCell.startsWith('{"search_condition') || firstCell.includes('Obrigatório') || firstCell.includes('É possível')) continue;

        const prodId = idCol !== -1 && row[idCol] ? String(row[idCol]).trim() : '';
        const name = nameCol !== -1 && row[nameCol] ? String(row[nameCol]).trim() : '';

        if (!prodId && !name) continue;

        const key = prodId || name.toLowerCase();

        if (!productsMap.has(key)) {
          const rawId = 'prod-shopee-' + (prodId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
          productsMap.set(key, {
            id: rawId.slice(0, 64),
            shopeeId: prodId,
            title: name || 'Produto Shopee',
            hasExplicitTitle: Boolean(name),
            description: '',
            hasExplicitDescription: false,
            category: 'Quadros & Decoração',
            hasExplicitCategory: false,
            parentSku: '',
            pricingType: 'fixed',
            wholesalePrice: 0,
            suggestedRetailPrice: 0,
            pricePerM2: 0,
            suggestedPricePerM2: 0,
            factoryStock: 0,
            needsPriceReview: false,
            needsFactoryPricing: true,
            needsMediaReview: false,
            variationsMap: new Map(),
            weightKg: 0.5,
            dimensions: { length: 30, width: 30, height: 10 },
            ncm: '3926.90.90',
            cest: '',
            measureUnit: 'UN (UNIDADE)',
            cfopSame: '5101',
            cfopDiff: '6101',
            csosn: '102 - Tributada pelo Simples Nacional sem permissão de crédito',
            origin: '0 - Nacional',
            image: '',
            images: [],
            status: 'pending_approval',
            source: 'Shopee Planilha',
            importedAt: new Date().toISOString()
          });
        }

        const product = productsMap.get(key);

        if (name && (!product.hasExplicitTitle || product.title === 'Produto Shopee')) {
          product.title = name;
          product.hasExplicitTitle = true;
        }
        if (descCol !== -1 && row[descCol]) {
          product.description = String(row[descCol]).trim();
          product.hasExplicitDescription = Boolean(product.description);
        }
        if (catCol !== -1 && row[catCol]) {
          product.category = cleanCategory(String(row[catCol]).trim());
          product.hasExplicitCategory = true;
        }
        if (parentSkuCol !== -1 && row[parentSkuCol]) product.parentSku = String(row[parentSkuCol]).trim();
        
        if (ncmCol !== -1 && row[ncmCol]) {
          const ncm = String(row[ncmCol]).trim();
          if (ncm.length >= 4) product.ncm = ncm;
        }
        if (cestCol !== -1 && row[cestCol]) product.cest = String(row[cestCol]).trim();
        if (unitCol !== -1 && row[unitCol]) product.measureUnit = String(row[unitCol]).trim();
        if (cfopSameCol !== -1 && row[cfopSameCol]) product.cfopSame = String(row[cfopSameCol]).trim();
        if (cfopDiffCol !== -1 && row[cfopDiffCol]) product.cfopDiff = String(row[cfopDiffCol]).trim();
        if (csosnCol !== -1 && row[csosnCol]) product.csosn = String(row[csosnCol]).trim();
        if (originCol !== -1 && row[originCol]) product.origin = String(row[originCol]).trim();

        if (weightCol !== -1 && row[weightCol]) {
          const w = parseFloat(String(row[weightCol]).replace(',', '.'));
          if (!isNaN(w) && w > 0) product.weightKg = w;
        }
        if (lengthCol !== -1 && row[lengthCol]) {
          const pL = parseFloat(String(row[lengthCol]).replace(',', '.'));
          if (!isNaN(pL) && pL > 0) product.dimensions.length = pL;
        }
        if (widthCol !== -1 && row[widthCol]) {
          const pW = parseFloat(String(row[widthCol]).replace(',', '.'));
          if (!isNaN(pW) && pW > 0) product.dimensions.width = pW;
        }
        if (heightCol !== -1 && row[heightCol]) {
          const pH = parseFloat(String(row[heightCol]).replace(',', '.'));
          if (!isNaN(pH) && pH > 0) product.dimensions.height = pH;
        }

        // Variations Extraction
        const vId = varIdCol !== -1 ? String(row[varIdCol] || '').trim() : '';
        let vName = varNameCol !== -1 ? String(row[varNameCol] || '').trim() : '';
        const vSku = varSkuCol !== -1 ? String(row[varSkuCol] || '').trim() : '';
        const vPriceStr = priceCol !== -1 ? String(row[priceCol] || '').trim() : '';
        const cleanedPriceStr = vPriceStr.replace(/R\$/gi, '').replace(/\s+/g, '');
        const vPrice = cleanedPriceStr.includes(',') && cleanedPriceStr.includes('.')
          ? parseFloat(cleanedPriceStr.replace(/\./g, '').replace(',', '.'))
          : parseFloat(cleanedPriceStr.replace(',', '.'));
        const vStock = stockCol !== -1 ? parseInt(String(row[stockCol] || '0'), 10) : 0;
        const vGtin = gtinCol !== -1 ? String(row[gtinCol] || '').trim() : '';

        // If variation name equals product name, ignore as variation name
        if (vName && name && vName.toLowerCase() === name.toLowerCase()) {
          vName = '';
        }

        // Suporte a produto simples na planilha sales_info (tem preço na linha sem variation_id/variation_name)
        if (!vId && !vName) {
          if (!isNaN(vPrice) && vPrice > 0) {
            product.suggestedRetailPrice = product.suggestedRetailPrice > 0
              ? Math.min(product.suggestedRetailPrice, vPrice)
              : vPrice;
          }
          if (vSku && !product.parentSku) product.parentSku = vSku;
          if (vGtin && !product.ean) product.ean = vGtin;
        }

        if (vId || vName) {
          const varKey = vId || vName;
          const formattedName = formatVariationName(vName || (vId ? `Opção ${vId}` : `Modelo ${product.variationsMap.size + 1}`));

          if (!product.variationsMap.has(varKey)) {
            const priceVal = !isNaN(vPrice) && vPrice > 0 ? vPrice : 0;
            product.variationsMap.set(varKey, {
              id: vId || varKey,
              name: formattedName,
              rawName: vName,
              sku: vSku,
              price: priceVal,
              wholesalePrice: 0,
              stock: !isNaN(vStock) && vStock >= 0 ? vStock : 0,
              gtin: vGtin
            });
          } else {
            const existingVar = product.variationsMap.get(varKey);
            if (vName && existingVar.name.startsWith('Opção')) {
              existingVar.name = formattedName;
              existingVar.rawName = vName;
            }
            if (vSku && !existingVar.sku) existingVar.sku = vSku;
            if (!isNaN(vPrice) && vPrice > 0) {
              existingVar.price = vPrice;
              existingVar.wholesalePrice = 0;
            }
            if (!isNaN(vStock) && vStock >= 0) existingVar.stock = vStock;
            if (vGtin && !existingVar.gtin) existingVar.gtin = vGtin;
          }
        }

        // Image Extraction
        const extractedImages = [];
        for (const cIdx of imageCols) {
          const val = String(row[cIdx] || '').trim();
          if (val.startsWith('http://') || val.startsWith('https://')) {
            extractedImages.push(val);
          }
        }
        row.forEach(cell => {
          const str = String(cell || '').trim();
          if ((str.startsWith('http://') || str.startsWith('https://')) && !extractedImages.includes(str)) {
            if (str.includes('shopee') || str.includes('image') || str.includes('.jpg') || str.includes('.png') || str.includes('.webp') || str.includes('/file/')) {
              extractedImages.push(str);
            }
          }
        });

        if (extractedImages.length > 0) {
          const existingSet = new Set(product.images);
          extractedImages.forEach(img => existingSet.add(img));
          product.images = Array.from(existingSet);
          if (!product.image && product.images.length > 0) {
            product.image = product.images[0];
          }
        }
      }
    } catch (err) {
      report.errors.push(`Erro ao ler arquivo ${fileObj?.name || 'desconhecido'}: ${err.message}`);
      console.error(`Error parsing Shopee spreadsheet file ${fileObj?.name}:`, err);
    }
  }

  // Finalize product values without inventing prices, stocks, or fallback images
  const result = Array.from(productsMap.values()).map(p => {
    const varsArray = Array.from(p.variationsMap.values());
    delete p.variationsMap;

    p.variations = varsArray;

    if (varsArray.length > 0) {
      const validPrices = varsArray.map(v => v.price).filter(pr => pr > 0);
      if (validPrices.length > 0) {
        p.suggestedRetailPrice = Math.min(...validPrices);
      }
      // Produção sob demanda: não infla factoryStock somando estoques fictícios de variações
      p.factoryStock = 0;
    }

    if (!p.image) {
      p.needsMediaReview = true;
      p.images = p.images.filter(Boolean);
      report.missingImages.push({ id: p.id, shopeeId: p.shopeeId, title: p.title });
    } else if (p.images.length === 0) {
      p.images = [p.image];
    }

    if (!p.description) {
      p.description = p.hasExplicitTitle
        ? `Produto ${p.title} fabricado sob demanda com corte a laser de alta precisão.`
        : '';
    } else {
      p.description = sanitizePhysicalProductDescription(p.description, p.title);
    }

    if (p.suggestedRetailPrice <= 0) {
      p.needsPriceReview = true;
      p.suggestedRetailPrice = 0;
      p.wholesalePrice = 0;
      report.missingPrices.push({ id: p.id, shopeeId: p.shopeeId, title: p.title });
    } else {
      // Atacado deve ser revisado/definido pela fábrica usando custo real (não 0.45 automático)
      p.wholesalePrice = 0;
      p.needsFactoryPricing = true;
    }

    return p;
  });

  report.parsedProducts = result.length;
  if (report.missingPrices.length > 0) {
    report.warnings.push(`${report.missingPrices.length} produto(s) importado(s) sem preço de varejo definido.`);
  }
  if (report.missingImages.length > 0) {
    report.warnings.push(`${report.missingImages.length} produto(s) importado(s) sem foto na planilha.`);
  }

  return { products: result, report };
}

/**
 * Backward-compatible array wrapper for parseShopeeFilesWithReport.
 */
export function parseShopeeFiles(files) {
  return parseShopeeFilesWithReport(files).products;
}
