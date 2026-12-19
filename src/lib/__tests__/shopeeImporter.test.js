import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseShopeeFilesWithReport } from '../shopeeImporter';

function buildXlsxBuffer(rows) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Produtos');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

describe('shopeeImporter - Importador Shopee Auditável', () => {
  it('não multiplica por 0.45, não usa Unsplash e não soma estoque de variações', () => {
    const data = buildXlsxBuffer([
      [
        'et_title_product_id',
        'et_title_product_name',
        'et_title_variation_id',
        'et_title_variation_name',
        'et_title_variation_price',
        'et_title_variation_stock',
        'et_title_product_cover_image'
      ],
      ['1001', 'Relógio MDF Vazado 40cm', 'v1', 'Preto', '89.90', '999', 'https://cdn.example.com/relogio.jpg'],
      ['1001', 'Relógio MDF Vazado 40cm', 'v2', 'Dourado', '99.90', '999', 'https://cdn.example.com/relogio.jpg']
    ]);

    const { products, report } = parseShopeeFilesWithReport([{ name: 'teste.xlsx', data }]);

    expect(products).toHaveLength(1);
    const p = products[0];
    expect(p.shopeeId).toBe('1001');
    expect(p.status).toBe('pending_approval');
    expect(p.suggestedRetailPrice).toBe(89.90);
    // Nunca inventa 0.45 automático: exige definição fabril explícita
    expect(p.wholesalePrice).toBe(0);
    expect(p.needsFactoryPricing).toBe(true);
    // Nunca soma estoques das variações para inflar estoque físico
    expect(p.factoryStock).toBe(0);
    expect(p.variations).toHaveLength(2);
    expect(p.variations[0].wholesalePrice).toBe(0);
    expect(report.missingPrices).toHaveLength(0);
    expect(report.missingImages).toHaveLength(0);
  });

  it('não inventa preços R$ 54,99 / 24,90 nem fotos Unsplash quando ausentes e preenche relatório', () => {
    const data = buildXlsxBuffer([
      ['et_title_product_id', 'et_title_product_name'],
      ['2002', 'Quadro Sem Foto Sem Preço']
    ]);

    const { products, report } = parseShopeeFilesWithReport([{ name: 'sem-dados.xlsx', data }]);

    expect(products).toHaveLength(1);
    const p = products[0];
    expect(p.suggestedRetailPrice).toBe(0);
    expect(p.wholesalePrice).toBe(0);
    expect(p.needsPriceReview).toBe(true);
    expect(p.needsMediaReview).toBe(true);
    expect(p.image).toBe('');
    expect(p.images).toEqual([]);
    expect(report.missingPrices).toHaveLength(1);
    expect(report.missingImages).toHaveLength(1);
    expect(report.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('aceita planilha sales_info (informações de venda) com variação e SKU simples sem variation_id', () => {
    const salesVarData = buildXlsxBuffer([
      [
        'et_title_product_id',
        'et_title_variation_id',
        'et_title_variation_name',
        'et_title_variation_price',
        'et_title_variation_stock',
        'ps_gtin_code'
      ],
      ['3003', 'v31', 'Azul', '64.90', '20', '7890000000011']
    ]);

    const salesSimpleData = buildXlsxBuffer([
      ['et_title_product_id', 'et_title_variation_price', 'et_title_variation_stock', 'et_title_parent_sku'],
      ['4004', '79,90', '15', 'SKU-SIMPLE-4004']
    ]);

    const basicData = buildXlsxBuffer([
      ['et_title_product_id', 'et_title_product_name', 'et_title_product_description'],
      ['3003', 'Placa Decorativa Neon LED', 'Placa acrílico corte a laser'],
      ['4004', 'Relógio MDF Geométrico 35cm', 'Relógio silencioso']
    ]);

    const { products } = parseShopeeFilesWithReport([
      { name: 'mass_update_basic_info.xlsx', data: basicData },
      { name: 'mass_update_sales_info.xlsx', data: salesVarData },
      { name: 'mass_update_sales_info_simple.xlsx', data: salesSimpleData }
    ]);

    expect(products).toHaveLength(2);
    const pVar = products.find((p) => p.shopeeId === '3003');
    expect(pVar.title).toBe('Placa Decorativa Neon LED');
    expect(pVar.suggestedRetailPrice).toBe(64.90);
    expect(pVar.variations).toHaveLength(1);
    expect(pVar.id.length).toBeLessThanOrEqual(64);

    const pSimple = products.find((p) => p.shopeeId === '4004');
    expect(pSimple.title).toBe('Relógio MDF Geométrico 35cm');
    expect(pSimple.suggestedRetailPrice).toBe(79.90);
    expect(pSimple.parentSku).toBe('SKU-SIMPLE-4004');
  });
});
