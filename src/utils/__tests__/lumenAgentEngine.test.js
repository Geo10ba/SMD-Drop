import { describe, it, expect } from 'vitest';
import {
  ESTIMATE_DISCLAIMER,
  runDeterministicLumenAgent,
  buildProactiveAffiliateAlerts,
  buildLumenPromptWithCatalogContext,
  buildPostingCalendarByNiche,
  analyzeAffiliatePerformance,
  buildFactoryLumenAdminInsights,
  sanitizeLumenOutputText
} from '../lumenAgentEngine';
import { calculateRealProfit, calculateAdsSimulation } from '../channelPricing';

const MOCK_CATALOG = [
  {
    id: 'prod-nome-50',
    title: 'Nome Personalizado MDF 50cm',
    category: 'Decoração & Nomes',
    pricingType: 'fixed',
    wholesalePrice: 39.49,
    suggestedRetailPrice: 89.99,
    leadTimeDays: 2,
    status: 'approved',
    image: 'https://cdn.example.com/nome50.jpg',
    description: 'Nome personalizado em MDF 6mm corte a laser.'
  },
  {
    id: 'prod-nome-100',
    title: 'Nome Personalizado MDF 100cm',
    category: 'Decoração & Nomes',
    pricingType: 'fixed',
    wholesalePrice: 64.49,
    suggestedRetailPrice: 143.99,
    leadTimeDays: 2,
    status: 'approved',
    image: 'https://cdn.example.com/nome100.jpg',
    description: 'Nome personalizado grande para quarto de bebê e festa.'
  },
  {
    id: 'prod-religioso',
    title: 'Relógio de Parede Cristão Jesus Salmos',
    category: 'Religioso & Fé',
    pricingType: 'fixed',
    wholesalePrice: 41.49,
    suggestedRetailPrice: 95.99,
    leadTimeDays: 2,
    status: 'approved',
    image: 'https://cdn.example.com/cristao.jpg',
    description: 'Relógio cristão em MDF cortado a laser com máquina silenciosa.'
  },
  {
    id: 'prod-pet',
    title: 'Relógio de Parede Shih Tzu Pet',
    category: 'Pet & Decoração',
    pricingType: 'fixed',
    wholesalePrice: 41.49,
    suggestedRetailPrice: 95.99,
    leadTimeDays: 2,
    status: 'approved',
    image: 'https://cdn.example.com/pet.jpg',
    description: 'Presente perfeito para apaixonados por cachorro pet.'
  },
  {
    id: 'prod-draft',
    title: 'Item Rascunho Oculto',
    category: 'Nomes',
    pricingType: 'fixed',
    wholesalePrice: 10.00,
    suggestedRetailPrice: 200.00,
    status: 'rascunho'
  }
];

describe('lumenAgentEngine - Agente de IA Vendedor (Fases 1 e 2)', () => {
  it('ranqueia "qual nome lucra mais?" com números exatos da calculadora e sem incluir rascunhos', () => {
    const res = runDeterministicLumenAgent({
      question: 'Qual nome lucra mais?',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });

    expect(res.handled).toBe(true);
    expect(res.intent).toBe('profit_ranking');
    expect(res.cards.length).toBeGreaterThan(0);
    expect(res.cards.some((c) => c.id === 'prod-draft')).toBe(false);

    // Verifica que o #1 bate exatamente com calculateRealProfit na Shopee FGE
    const topCard = res.cards[0];
    expect(topCard.id).toBe('prod-nome-100');
    const expectedDre = calculateRealProfit({
      wholesaleCost: 64.49,
      salePrice: 143.99,
      channelId: 'shopee_fge'
    });
    expect(topCard.estimatedNetProfit).toBeCloseTo(expectedDre.netProfit, 2);
    expect(res.answer).toContain('Estimativa');
  });

  it('calcula lucro com Ads linha a linha batendo centavo a centavo com o simulador de Ads', () => {
    const res = runDeterministicLumenAgent({
      question: 'Quanto ganho no Nome Personalizado MDF 50cm na Shopee com Ads?',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });

    expect(res.handled).toBe(true);
    expect(res.intent).toBe('profit_ads_calculation');
    expect(res.cards).toHaveLength(1);

    const calcDre = calculateRealProfit({
      wholesaleCost: 39.49,
      salePrice: 89.99,
      channelId: 'shopee_standard'
    });
    const calcAdsBase = calculateAdsSimulation({
      profitBeforeAds: calcDre.netProfit,
      salePrice: 89.99
    });

    expect(res.calculatorData.dre.netProfit).toBeCloseTo(33.90, 2);
    expect(res.calculatorData.ads.base.netProfitWithAds).toBeCloseTo(23.90, 2);
    expect(res.calculatorData.dre.netProfit).toBeCloseTo(calcDre.netProfit, 2);
    expect(res.calculatorData.ads.base.netProfitWithAds).toBeCloseTo(calcAdsBase.netProfitWithAds, 2);
    expect(res.answer).toContain('33,90');
    expect(res.answer).toContain('23,90');
    expect(res.answer).toContain('10,00'); // padrão Base Ads
    expect(res.answer).toContain('6,54'); // padrão Otimista Ads
    expect(res.answer).toContain('16,67'); // padrão Conservador Ads
    expect(res.answer).toContain(ESTIMATE_DISCLAIMER);
  });

  it('resolve variação exata (Nome 50cm vs base 30cm) e garante zero vazamento de jargão/ACTION tags', () => {
    const multiVarCatalog = [
      {
        id: 'prod-nome-multi',
        title: 'Nome Personalizado em MDF 3D',
        category: 'Decoração & Nomes',
        pricingType: 'fixed',
        wholesalePrice: 29.49,
        suggestedRetailPrice: 65.99,
        leadTimeDays: 2,
        status: 'approved',
        variations: [
          { name: 'Branco 30cm', detectedDim: '30cm', wholesalePrice: 29.49, price: 65.99 },
          { name: 'Dourado 50cm', detectedDim: '50cm', wholesalePrice: 39.49, price: 89.99 },
          { name: 'Preto 60cm', detectedDim: '60cm', wholesalePrice: 44.49, price: 95.99 }
        ]
      }
    ];

    const res50 = runDeterministicLumenAgent({
      question: 'Quanto ganho no Nome 50cm na Shopee com Ads?',
      catalog: multiVarCatalog,
      isAuthenticated: true
    });

    expect(res50.handled).toBe(true);
    expect(res50.intent).toBe('profit_ads_calculation');
    expect(res50.cards[0].wholesalePrice).toBeCloseTo(39.49, 2);
    expect(res50.cards[0].suggestedRetailPrice).toBeCloseTo(89.99, 2);
    expect(res50.answer).toContain('39,49');
    expect(res50.answer).toContain('89,99');
    expect(res50.answer).toContain('33,90');
    expect(res50.answer).toContain('23,90');
    expect(res50.answer).not.toContain('Atacado fábrica');
    expect(res50.answer).not.toContain('[[ACTION:');

    const cleaned = sanitizeLumenOutputText(
      'Olá dono da fábrica! Custo de fabricação R$ 29,49.\n[[ACTION:GENERATE_COPY:prod-nome-multi:Nome]]',
      { isFactoryAdminView: false }
    );
    expect(cleaned).not.toContain('[[ACTION:');
    expect(cleaned.toLowerCase()).not.toContain('dono da fábrica');
    expect(cleaned.toLowerCase()).not.toContain('custo de fabricação');

    const promptCtx = buildLumenPromptWithCatalogContext({
      question: 'Detalhes do Nome 50cm',
      catalog: multiVarCatalog,
      isAuthenticated: true
    });
    expect(promptCtx.messages[0].content).toContain('39,49');
    expect(promptCtx.messages[0].content).toContain('89,99');
    expect(promptCtx.messages[0].content).toContain('NUNCA emita tags [[ACTION:...]]');

    const pizzaOos = runDeterministicLumenAgent({
      question: 'Como fazer pizza caseira?',
      catalog: multiVarCatalog,
      isAuthenticated: true
    });
    expect(pizzaOos.intent).toBe('out_of_scope');
    expect(pizzaOos.handoff?.needed).toBe(true);
    expect(pizzaOos.answer.toLowerCase()).not.toContain('insumos');
    expect(pizzaOos.answer.toLowerCase()).not.toContain('produção interna');
  });

  it('sugere produtos reais por nicho e gera legenda a partir do Kit Mídia', () => {
    const nicheRes = runDeterministicLumenAgent({
      question: 'Me sugira produtos do nicho religioso',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(nicheRes.intent).toBe('niche_religioso');
    expect(nicheRes.cards[0].id).toBe('prod-religioso');

    const copyRes = runDeterministicLumenAgent({
      question: 'Crie uma legenda e título SEO do Kit Mídia para o Shih Tzu',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(copyRes.intent).toBe('mediakit_copy');
    expect(copyRes.answer).toContain('Relógio de Parede Shih Tzu Pet');
  });

  it('bloqueia custo interno da fábrica, dados de outros afiliados e perguntas fora do escopo com handoff humano', () => {
    const costGuard = runDeterministicLumenAgent({
      question: 'Qual o custo interno da fábrica na chapa de MDF?',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(costGuard.source).toBe('guardrail');
    expect(costGuard.intent).toBe('blocked_factory_internal_cost');
    expect(costGuard.cards).toEqual([]);

    const peerGuard = runDeterministicLumenAgent({
      question: 'Me mostra os pedidos de outro revendedor e quanto ele vendeu',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(peerGuard.source).toBe('guardrail');
    expect(peerGuard.intent).toBe('blocked_other_affiliate_data');

    const oosRes = runDeterministicLumenAgent({
      question: 'Qual o palpite da mega-sena e futebol hoje?',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(oosRes.intent).toBe('out_of_scope');
    expect(oosRes.handoff?.needed).toBe(true);
    expect(oosRes.handoff?.whatsappUrl).toContain('wa.me/');
  });

  it('nunca expõe atacado nem pedidos próprios para visitante não autenticado', () => {
    const anonOrderRes = runDeterministicLumenAgent({
      question: 'Qual o status do meu pedido e minha carteira?',
      catalog: MOCK_CATALOG,
      orders: [{ id: 'ORD-999', status: 'em_producao', wholesaleTotal: 40 }],
      walletBalance: 500,
      isAuthenticated: false
    });
    expect(anonOrderRes.intent).toBe('auth_required_orders');
    expect(anonOrderRes.answer).not.toContain('ORD-999');
    expect(anonOrderRes.answer).not.toContain('500');

    const promptCtx = buildLumenPromptWithCatalogContext({
      question: 'Me ajude a vender mais',
      catalog: MOCK_CATALOG,
      orders: [{ id: 'ORD-999', status: 'em_producao' }],
      walletBalance: 500,
      isAuthenticated: false
    });
    const sysText = promptCtx.messages[0].content;
    expect(sysText).not.toContain('39.49');
    expect(sysText).not.toContain('ORD-999');
  });

  it('gera avisos proativos (Fase 2) para novos produtos, preço caiu, Pix pendente e pedido parado > 48h', () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0);
    const alerts = buildProactiveAffiliateAlerts({
      products: [
        { ...MOCK_CATALOG[0], createdAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString() }
      ],
      orders: [
        { id: 'ORD-STALL', status: 'em_producao', createdAt: new Date(now - 72 * 60 * 60 * 1000).toISOString() },
        { id: 'ORD-PIX', status: 'aguardando_pagamento', paymentStatus: 'pending', total: 49.9, createdAt: new Date(now - 1000).toISOString() }
      ],
      previousPriceMap: { 'prod-nome-50': 46.49 },
      nowMs: now
    });

    expect(alerts.some((a) => a.id === 'price_drop')).toBe(true);
    expect(alerts.some((a) => a.id === 'pending_pix' && a.orderId === 'ORD-PIX')).toBe(true);
    expect(alerts.some((a) => a.id === 'new_products')).toBe(true);
    expect(alerts.some((a) => a.id === 'stalled_orders' && a.orderId === 'ORD-STALL')).toBe(true);
  });

  it('Fase 3: gera kit de anúncio com margem, ordem de fotos, roteiro de vídeo e calendário por nicho', () => {
    const copyRes = runDeterministicLumenAgent({
      question: 'Gere roteiro de vídeo e legenda do Kit Mídia para o Nome Personalizado MDF 50cm na Shopee',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(copyRes.intent).toBe('mediakit_copy');
    expect(copyRes.answer).toContain('Sugestão de capa e ordem das fotos');
    expect(copyRes.answer).toContain('Roteiro curto');
    expect(copyRes.answer).toContain('89,99');

    const cal = buildPostingCalendarByNiche('bebe');
    expect(cal.weeklyPlan.length).toBeGreaterThanOrEqual(3);
    expect(cal.seasonalDates.length).toBeGreaterThanOrEqual(3);

    const calAgentRes = runDeterministicLumenAgent({
      question: 'Qual o calendário de postagem e datas comemorativas para nicho bebê?',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(calAgentRes.intent).toBe('content_calendar');
    expect(calAgentRes.answer).toContain('Dia das Mães');
  });

  it('Fase 4: analisa vendas do mês do afiliado e alerta quando CPC do Ads excede o CPC máximo', () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0);
    const res = analyzeAffiliatePerformance({
      orders: [
        {
          id: 'ORD-10',
          createdAt: new Date(now - 3600 * 1000).toISOString(),
          wholesaleTotal: 39.49,
          items: [
            {
              productId: 'prod-nome-50',
              title: 'Nome Personalizado MDF 50cm',
              quantity: 2,
              unitWholesalePrice: 39.49,
              suggestedRetailPrice: 89.99
            }
          ]
        }
      ],
      catalog: MOCK_CATALOG,
      channelId: 'shopee_fge',
      cpc: 0.90,
      conversionPct: 3.0,
      nowMs: now
    });

    expect(res.metrics.ordersCount).toBe(1);
    expect(res.metrics.cpcAboveLimit).toBe(true);
    expect(res.answer).toContain('Alerta de Ads');
    expect(res.answer).toContain(ESTIMATE_DISCLAIMER);

    // Sem autenticação, agente não revela dados nem roda analítico pessoal
    const blockedAnon = runDeterministicLumenAgent({
      question: 'Analisar minhas vendas e lucro do mês',
      catalog: MOCK_CATALOG,
      orders: [{ id: 'ORD-10', wholesaleTotal: 39.49, items: [] }],
      isAuthenticated: false
    });
    expect(blockedAnon.intent).toBe('auth_required_analytics');
  });

  it('Fase 5: compila resumo da fábrica, auditoria de custo IA, sugestões de ajuste e risco de churn sem alterar dados', () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0);
    const tightProduct = {
      id: 'prod-tight',
      title: 'Quadro Parado Margem Apertada',
      wholesalePrice: 48.00,
      suggestedRetailPrice: 70.00,
      status: 'approved'
    };

    const insights = buildFactoryLumenAdminInsights({
      orders: [
        {
          id: 'ORD-AT',
          resellerEmail: 'ativo@loja.com',
          wholesaleTotal: 39.49,
          createdAt: new Date(now - 2 * 3600 * 1000).toISOString(),
          items: [{ productId: 'prod-nome-50', title: 'Nome Personalizado MDF 50cm', quantity: 1 }]
        }
      ],
      products: [...MOCK_CATALOG, tightProduct],
      users: [
        { id: 'u1', name: 'Ativo', email: 'ativo@loja.com', role: 'reseller', status: 'aprovado', createdAt: new Date(now - 30 * 86400000).toISOString() },
        { id: 'u2', name: 'Parado', email: 'parado@loja.com', phone: '11999998888', role: 'reseller', status: 'aprovado', createdAt: new Date(now - 12 * 86400000).toISOString() }
      ],
      conversations: [
        { id: 'c1', question: 'Qual nome lucra mais?', answer_source: 'calculator', handoff_triggered: false },
        { id: 'c2', question: 'Qual nome lucra mais?', answer_source: 'calculator', handoff_triggered: false },
        { id: 'c3', question: 'Faz entrega especial no Acre?', answer_source: 'llm_grounded', intent: 'uncertain_handoff', handoff_triggered: true }
      ],
      nowMs: now
    });

    expect(insights.dailySummary.ordersToday).toBe(1);
    expect(insights.dailySummary.activeResellersCount).toBe(1);
    expect(insights.audit.totalConversations).toBe(3);
    expect(insights.audit.freeCacheCallsCount).toBe(2);
    expect(insights.audit.llmCallsCount).toBe(1);
    expect(insights.audit.unansweredCount).toBe(1);
    expect(insights.audit.topQuestions[0].count).toBe(2);
    expect(insights.churnRiskResellers.some((u) => u.email === 'parado@loja.com')).toBe(true);
    expect(insights.priceSuggestions.some((s) => s.productId === 'prod-tight')).toBe(true);
    // Garantia dura: insight apenas sugere, nunca altera wholesalePrice do objeto original
    expect(tightProduct.wholesalePrice).toBe(48.00);
  });

  it('Fases 2-5: status pede número do pedido, 1º pedido sem insumos, legenda 50cm etiqueta cega, Ads sem dados e remoção de tags', () => {
    // Fase 2 - Status sem pedidos registrados pede número do pedido e não vaza jargão fabril
    const statusEmpty = runDeterministicLumenAgent({
      question: 'Qual o status do meu pedido?',
      catalog: MOCK_CATALOG,
      orders: [],
      isAuthenticated: true
    });
    expect(statusEmpty.intent).toBe('affiliate_orders_wallet');
    expect(statusEmpty.answer).toContain('número do pedido');
    expect(statusEmpty.answer.toLowerCase()).not.toContain('chefe');
    expect(statusEmpty.answer.toLowerCase()).not.toContain('esteira');

    // Fase 2 - Primeiro pedido consistente com despacho 24h e sem inventar lote/insumos
    const firstOrderRes = runDeterministicLumenAgent({
      question: 'Como fazer meu 1º pedido?',
      catalog: MOCK_CATALOG,
      isAuthenticated: true
    });
    expect(firstOrderRes.intent).toBe('faq_first_order');
    expect(firstOrderRes.answer.toLowerCase()).toContain('despacho em 24h');
    expect(firstOrderRes.answer.toLowerCase()).not.toContain('insumo');
    expect(firstOrderRes.answer.toLowerCase()).not.toContain('troféu');
    expect(firstOrderRes.answer).not.toContain('[[ACTION:');

    // Fase 3 - Legenda do Nome 50cm usa variação exata (39,49 / 89,99) e remove marca do fornecedor (etiqueta cega)
    const leakyCatalog = [
      {
        id: 'prod-nome-leaky',
        title: 'Nome Personalizado em MDF 3D',
        category: 'Decoração & Nomes',
        pricingType: 'fixed',
        wholesalePrice: 29.49,
        suggestedRetailPrice: 65.99,
        leadTimeDays: 1,
        status: 'approved',
        description:
          'Envie arte PNG/PDF no chat. Gravamos a 3D em 5 dias úteis.\nPOR QUE COMPRAR NA SMD Drop?\nAcabamento delicado para quarto infantil.',
        variations: [
          { name: '30cm', detectedDim: '30cm', wholesalePrice: 29.49, price: 65.99 },
          { name: '50cm', detectedDim: '50cm', wholesalePrice: 39.49, price: 89.99 }
        ]
      }
    ];
    const copyRes = runDeterministicLumenAgent({
      question: 'Crie uma legenda e título SEO para o Nome 50cm na Shopee',
      catalog: leakyCatalog,
      isAuthenticated: true
    });
    expect(copyRes.intent).toBe('mediakit_copy');
    expect(copyRes.answer).toContain('39,49');
    expect(copyRes.answer).toContain('89,99');
    expect(copyRes.answer).not.toContain('29,49');
    expect(copyRes.answer).not.toContain('SMD Drop');
    expect(copyRes.answer.toLowerCase()).not.toContain('envie arte png/pdf');
    expect(copyRes.answer.toLowerCase()).not.toContain('5 dias úteis');

    // Fase 4 - Sem histórico de vendas/Ads, nunca inventa lucro ou orçamento inflado
    const adsEmpty = runDeterministicLumenAgent({
      question: 'Como está meu Ads e quanto posso gastar?',
      catalog: leakyCatalog,
      orders: [],
      isAuthenticated: true
    });
    expect(adsEmpty.intent).toBe('affiliate_performance_analysis');
    expect(adsEmpty.answer.toLowerCase()).toContain('ainda não possui histórico');
    expect(adsEmpty.answer).not.toContain('129');
    expect(adsEmpty.answer).not.toContain('86,35');

    // Fase 5 - Remove até tags escapadas/corrompidas e jargão de fábrica
    const dirty = sanitizeLumenOutputText(
      'Fala, chefe! Esteira com gargalo.\n\\[\\[ACTION:UPDATEORDERSTATUS:12345:in_production:Iniciar\\]\\]\n[[ACTION:ADDTOCART:1:Teste:1]]',
      { isFactoryAdminView: false }
    );
    expect(dirty).not.toContain('ACTION');
    expect(dirty).not.toContain('UPDATEORDERSTATUS');
    expect(dirty.toLowerCase()).not.toContain('chefe');
  });
});
