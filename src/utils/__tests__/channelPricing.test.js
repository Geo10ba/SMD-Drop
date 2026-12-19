import { describe, it, expect } from 'vitest';
import { 
  SALES_CHANNELS, 
  getChannelFees, 
  calculateRealProfit, 
  calculateBreakEvenAndSuggestions,
  calculateSafeWholesalePrice,
  ADS_SCENARIO_PRESETS,
  DEFAULT_ADS_CPC,
  DEFAULT_ADS_CONVERSION_PCT,
  calculateAdsSimulation
} from '../channelPricing';

describe('channelPricing - Motor de Precificação e Taxas de Marketplace', () => {
  it('deve definir os canais principais corretamente', () => {
    expect(SALES_CHANNELS.ml_classic).toBeDefined();
    expect(SALES_CHANNELS.ml_premium).toBeDefined();
    expect(SALES_CHANNELS.shopee_standard).toBeDefined();
    expect(SALES_CHANNELS.shopee_fge).toBeDefined();
    expect(SALES_CHANNELS.direct_sale).toBeDefined();
  });

  it('deve calcular taxa fixa do Mercado Livre Clássico para produtos abaixo de R$ 79', () => {
    const fees = getChannelFees('ml_classic', 50.00);
    // Comissão 14% de 50 = 7.00 + taxa fixa 6.00 = 13.00
    expect(fees.commissionAmount).toBe(7.00);
    expect(fees.fixedFee).toBe(6.00);
    expect(fees.shippingCost).toBe(0);
    expect(fees.totalChannelFee).toBe(13.00);
  });

  it('deve calcular frete subsidiado do Mercado Livre para produtos acima ou igual a R$ 79', () => {
    const fees = getChannelFees('ml_classic', 100.00);
    // Comissão 14% de 100 = 14.00, sem taxa fixa de R$ 6, com frete subsidiado de 19.50
    expect(fees.commissionAmount).toBe(14.00);
    expect(fees.fixedFee).toBe(0);
    expect(fees.shippingCost).toBe(19.50);
    expect(fees.totalChannelFee).toBe(33.50);
  });

  it('deve calcular taxas da Shopee padrão com taxa fixa por item', () => {
    const fees = getChannelFees('shopee_standard', 80.00);
    // 14% de 80 = 11.20 + 4.00 = 15.20
    expect(fees.commissionAmount).toBeCloseTo(11.20, 2);
    expect(fees.fixedFee).toBe(4.00);
    expect(fees.totalChannelFee).toBeCloseTo(15.20, 2);
  });

  it('deve calcular o lucro líquido real e margem corretamente', () => {
    const result = calculateRealProfit({
      wholesaleCost: 35.00,
      salePrice: 120.00,
      channelId: 'shopee_standard',
      packagingCost: 3.00,
      taxRatePct: 4.0, // Simples 4%
      returnLossPct: 2.0,
      adsAcosPct: 5.0
    });

    expect(result.wholesaleCost).toBe(35.00);
    expect(result.salePrice).toBe(120.00);
    expect(result.totalProductCost).toBe(38.00); // 35 + 3
    expect(result.netProfit).toBeGreaterThan(0);
    expect(result.isLoss).toBe(false);
    expect(result.netMarginPct).toBeGreaterThan(0);
  });

  it('deve detectar prejuízo quando o preço de venda for inferior aos custos e taxas', () => {
    const result = calculateRealProfit({
      wholesaleCost: 80.00,
      salePrice: 70.00,
      channelId: 'ml_classic'
    });

    expect(result.isLoss).toBe(true);
    expect(result.netProfit).toBeLessThan(0);
  });

  it('deve calcular ponto de equilíbrio (Break-Even) e sugestões de preço', () => {
    const suggestions = calculateBreakEvenAndSuggestions({
      wholesaleCost: 40.00,
      channelId: 'shopee_standard',
      packagingCost: 2.00,
      taxRatePct: 0
    });

    expect(suggestions.breakEvenMinPrice).toBeGreaterThan(42.00);
    expect(suggestions.competitivePrice15).toBeGreaterThan(suggestions.breakEvenMinPrice);
    expect(suggestions.lucrativePrice30).toBeGreaterThan(suggestions.competitivePrice15);

    // Se vender no breakEvenMinPrice, o lucro líquido deve ser aproximadamente zero
    const dre = calculateRealProfit({
      wholesaleCost: 40.00,
      salePrice: suggestions.breakEvenMinPrice,
      channelId: 'shopee_standard',
      packagingCost: 2.00,
      taxRatePct: 0
    });
    expect(dre.netProfit).toBeCloseTo(0, 0);
  });

  it('deve abater frete adicional informado pelo revendedor no cálculo de lucro e break-even', () => {
    const res = calculateRealProfit({
      wholesaleCost: 40.00,
      salePrice: 120.00,
      channelId: 'direct_sale',
      extraShippingCost: 22.50
    });
    expect(res.extraShippingCost).toBe(22.50);
    expect(res.netProfit).toBeCloseTo(120 - 40 - 22.5 - (120 * 0.0399), 2);
  });

  it('deve calcular atacado seguro entre piso fabril W_min e teto do revendedor W_max', () => {
    const calc = calculateSafeWholesalePrice({
      suggestedRetailPrice: 120.00,
      estimatedCost: 22.00,
      channelId: 'shopee_fge',
      targetFactoryProfit: 12.00,
      factoryTaxRatePct: 6.0,
      targetResellerProfit: 15.00,
      resellerTaxRatePct: 4.0
    });

    // W_min = (22 + 12) / (1 - 0.06) = 36.17
    expect(calc.minFactoryWholesale).toBeCloseTo(36.17, 2);
    // W_max = 120 - (24 + 4) - 15 - 4.8 = 72.20
    expect(calc.maxResellerWholesale).toBeCloseTo(72.20, 2);
    expect(calc.isViable).toBe(true);
    expect(calc.wholesalePrice).toBeGreaterThanOrEqual(calc.minFactoryWholesale);
    expect(calc.wholesalePrice).toBeLessThanOrEqual(calc.maxResellerWholesale);
    expect(calc.factoryProfit).toBeGreaterThan(12.00);
    expect(calc.resellerNetProfit).toBeGreaterThan(15.00);
  });

  it('deve sinalizar inviabilidade quando W_max for menor que W_min', () => {
    const calc = calculateSafeWholesalePrice({
      suggestedRetailPrice: 50.00,
      estimatedCost: 30.00,
      channelId: 'shopee_fge',
      targetFactoryProfit: 10.00,
      factoryTaxRatePct: 6.0,
      targetResellerProfit: 10.00
    });

    expect(calc.isViable).toBe(false);
    expect(calc.maxResellerWholesale).toBeLessThan(calc.minFactoryWholesale);
    expect(calc.wholesalePrice).toBe(calc.minFactoryWholesale);
  });

  it('calibra Simulador de Ads com cenários Otimista (6,54), Base (10,00) e Conservador (16,67) + CPC padrão 0,30/3%', () => {
    expect(ADS_SCENARIO_PRESETS.optimistic.adsCostPerOrder).toBe(6.54);
    expect(ADS_SCENARIO_PRESETS.base.adsCostPerOrder).toBe(10.00);
    expect(ADS_SCENARIO_PRESETS.conservative.adsCostPerOrder).toBe(16.67);
    expect(DEFAULT_ADS_CPC).toBe(0.30);
    expect(DEFAULT_ADS_CONVERSION_PCT).toBe(3.0);

    // Exemplo nome 50cm: venda 89.99, lucro sem Ads 29.40
    const baseSim = calculateAdsSimulation({
      profitBeforeAds: 29.40,
      salePrice: 89.99
    });
    expect(baseSim.adsMode).toBe('cost_per_order');
    expect(baseSim.adsCostPerOrder).toBe(10.00);
    expect(baseSim.netProfitWithAds).toBeCloseTo(19.40, 2);
    expect(baseSim.meetsMinTarget).toBe(true);
    expect(baseSim.breakEvenRoas).toBeCloseTo(3.06, 2);
    expect(baseSim.maxCpcForTarget).toBeCloseTo(0.58, 2);

    const optSim = calculateAdsSimulation({
      profitBeforeAds: 29.40,
      salePrice: 89.99,
      adsCostPerOrder: ADS_SCENARIO_PRESETS.optimistic.adsCostPerOrder
    });
    expect(optSim.netProfitWithAds).toBeCloseTo(22.86, 2);

    const consSim = calculateAdsSimulation({
      profitBeforeAds: 29.40,
      salePrice: 89.99,
      adsCostPerOrder: ADS_SCENARIO_PRESETS.conservative.adsCostPerOrder
    });
    expect(consSim.netProfitWithAds).toBeCloseTo(12.73, 2);

    const cpcDefaultSim = calculateAdsSimulation({
      profitBeforeAds: 29.40,
      salePrice: 89.99,
      adsMode: 'cpc_conversion'
    });
    expect(cpcDefaultSim.adsCostPerOrder).toBeCloseTo(10.00, 2);
    expect(cpcDefaultSim.netProfitWithAds).toBeCloseTo(19.40, 2);
  });
});
