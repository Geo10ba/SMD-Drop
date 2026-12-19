import { describe, it, expect } from 'vitest';
import {
  DEFAULT_NAME_SIZE_TABLE,
  extractSizeCmFromVariationName,
  applySizeTableToProduct,
  applySizeTableToProductsBatch,
  applyFixedPriceToProductsBatch
} from '../bulkSizePricing';

describe('bulkSizePricing - Ferramenta em massa por tamanho (Nomes)', () => {
  it('detecta tamanhos em cm em variações cor x tamanho sem confundir 2D ou contagens', () => {
    expect(extractSizeCmFromVariationName('Rosa Bebê - 50cm')).toBe(50);
    expect(extractSizeCmFromVariationName('80cm Nome composto - Marrom')).toBe(80);
    expect(extractSizeCmFromVariationName('Vermelho - 100cm')).toBe(100);
    expect(extractSizeCmFromVariationName('Preto - 120 cm')).toBe(120);
    expect(extractSizeCmFromVariationName('Dourado - 30cm')).toBe(30);
    expect(extractSizeCmFromVariationName('30x10cm - 01 unidade')).toBeNull();
    expect(extractSizeCmFromVariationName('30 unidades - Dourado')).toBeNull();
    expect(extractSizeCmFromVariationName('Branco - 16 letras')).toBeNull();
  });

  it('aplica a tabela exata da fábrica e estoque fixo 100 em 16 anúncios de nome com 80 variações cada, mantendo rascunho', () => {
    const colors = ['Preto', 'Branco', 'Dourado', 'Rosé', 'Prata', 'Azul Bebê', 'Rosa Bebê', 'Verde Claro', 'Lilás', 'Amadeirado'];
    const sizes = [30, 40, 50, 60, 70, 80, 100, 120];

    const buildVariations = () => {
      const vars = [];
      let idx = 1;
      for (const color of colors) {
        for (const cm of sizes) {
          vars.push({
            id: `v-${idx++}`,
            name: `${color} - ${cm}cm`,
            price: 199.00,
            wholesalePrice: 0,
            stock: 9999
          });
        }
      }
      return vars; // 10 cores x 8 tamanhos = 80 variações por anúncio
    };

    const sixteenNameAds = Array.from({ length: 16 }).map((_, i) => ({
      id: `prod-nome-${i + 1}`,
      title: `Nome Personalizado Modelo ${i + 1}`,
      status: 'rascunho',
      wholesalePrice: 0,
      suggestedRetailPrice: 0,
      factoryStock: 0,
      variations: buildVariations()
    }));

    const { updatedProducts, summary } = applySizeTableToProductsBatch(sixteenNameAds, {
      sizeTable: DEFAULT_NAME_SIZE_TABLE,
      fixedStock: 100,
      preserveStatus: true
    });

    expect(summary.productsProcessed).toBe(16);
    expect(summary.productsUpdated).toBe(16);
    expect(summary.totalVariationsUpdated).toBe(16 * 80); // 1.280 variações
    expect(summary.totalVariationsUnmatched).toBe(0);

    const expectedByCm = new Map(
      DEFAULT_NAME_SIZE_TABLE.map((row) => [row.sizeCm, { wholesalePrice: row.wholesalePrice, price: row.suggestedPrice }])
    );

    // Conferência variação por variação nos 16 anúncios
    for (const prod of updatedProducts) {
      expect(prod.status).toBe('rascunho');
      expect(prod.factoryStock).toBe(100);
      expect(prod.wholesalePrice).toBe(29.49);
      expect(prod.suggestedRetailPrice).toBe(65.99);

      for (const v of prod.variations) {
        const cm = extractSizeCmFromVariationName(v.name);
        const expected = expectedByCm.get(cm);
        expect(v.wholesalePrice).toBe(expected.wholesalePrice);
        expect(v.price).toBe(expected.price);
        expect(v.stock).toBe(100);
      }
    }
  });

  it('preserva preço de variações sem tamanho correspondente enquanto aplica estoque 100 quando configurado', () => {
    const prod = {
      id: 'prod-mixed',
      title: 'Nome Misto',
      status: 'pending_approval',
      variations: [
        { id: '1', name: 'Preto - 40cm', wholesalePrice: 0, price: 50, stock: 5 },
        { id: '2', name: 'Especial Sem Medida', wholesalePrice: 22, price: 49, stock: 5 }
      ]
    };

    const { updatedProduct, matchedCount, unmatchedCount } = applySizeTableToProduct(prod, {
      sizeTable: DEFAULT_NAME_SIZE_TABLE,
      fixedStock: 100,
      preserveStatus: true
    });

    expect(matchedCount).toBe(1);
    expect(unmatchedCount).toBe(1);
    expect(updatedProduct.status).toBe('pending_approval');
    expect(updatedProduct.variations[0].wholesalePrice).toBe(34.49);
    expect(updatedProduct.variations[0].price).toBe(77.99);
    expect(updatedProduct.variations[0].stock).toBe(100);
    expect(updatedProduct.variations[1].wholesalePrice).toBe(22);
    expect(updatedProduct.variations[1].price).toBe(49);
    expect(updatedProduct.variations[1].stock).toBe(100);
  });

  it('aplica Preço Fixo em Massa em 38 famílias e 109 variações sobrescrevendo escalas proporcionais e mantendo rascunho', () => {
    // 38 produtos com total exato de 109 variações (33 x 3 = 99, + 5 x 2 = 10 => 109)
    const familyProducts = Array.from({ length: 38 }).map((_, idx) => {
      const varCount = idx < 33 ? 3 : 2;
      const vars = Array.from({ length: varCount }).map((__, vIdx) => ({
        id: `fv-${idx}-${vIdx}`,
        name: `${vIdx + 5} integrantes`,
        wholesalePrice: Number((46.49 * (vIdx + 1)).toFixed(2)), // 46.49 até 139.47
        price: 159.98,
        stock: 9999,
        pricingFormula: 'Proporcional'
      }));
      return {
        id: `prod-familia-${idx + 1}`,
        title: `Quebra-cabeça Família Modelo ${idx + 1}`,
        status: 'rascunho',
        wholesalePrice: 46.49,
        suggestedRetailPrice: 159.98,
        factoryStock: 29997,
        variations: vars
      };
    });

    const { updatedProducts, summary } = applyFixedPriceToProductsBatch(familyProducts, {
      wholesalePrice: 46.49,
      suggestedPrice: 95.99,
      fixedStock: 100,
      preserveStatus: true
    });

    expect(summary.productsProcessed).toBe(38);
    expect(summary.productsUpdated).toBe(38);
    expect(summary.totalVariationsUpdated).toBe(109);

    for (const prod of updatedProducts) {
      expect(prod.status).toBe('rascunho');
      expect(prod.wholesalePrice).toBe(46.49);
      expect(prod.suggestedRetailPrice).toBe(95.99);
      expect(prod.factoryStock).toBe(100);
      for (const v of prod.variations) {
        expect(v.wholesalePrice).toBe(46.49);
        expect(v.price).toBe(95.99);
        expect(v.stock).toBe(100);
      }
    }
  });
});
