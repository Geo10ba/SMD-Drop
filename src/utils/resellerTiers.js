/**
 * resellerTiers.js - Sistema de Níveis e Gamificação do Revendedor (SMD Drop)
 * Calcula progressão de carreira B2B baseado na quantidade de pedidos concluídos/enviados.
 */

export const RESELLER_TIERS = {
  BRONZE: {
    id: 'Bronze',
    name: 'Bronze',
    label: 'Revendedor Bronze',
    badge: '🥉 Bronze',
    minOrders: 0,
    maxOrders: 4,
    color: 'from-amber-700 to-amber-900',
    textColor: 'text-amber-700 dark:text-amber-500',
    borderColor: 'border-amber-700/40',
    bgColor: 'bg-amber-600/10',
    perks: [
      'Preço de atacado direto de fábrica',
      'Download ilimitado de mídias e fotos',
      'Exportação de planilhas Shopee & Mercado Livre',
      'Envio cego com sua etiqueta'
    ]
  },
  PRATA: {
    id: 'Prata',
    name: 'Prata',
    label: 'Revendedor Prata',
    badge: '🥈 Prata',
    minOrders: 5,
    maxOrders: 19,
    color: 'from-slate-400 to-slate-600',
    textColor: 'text-slate-600 dark:text-slate-300',
    borderColor: 'border-slate-400/40',
    bgColor: 'bg-slate-400/10',
    perks: [
      'Todos os benefícios Bronze',
      'Prioridade na fila de corte a laser',
      'Atendimento mais rápido no suporte',
      'Selo Oficial de Revendedor Ativo'
    ]
  },
  OURO: {
    id: 'Ouro',
    name: 'Ouro',
    label: 'Revendedor Ouro (VIP)',
    badge: '🥇 Ouro',
    minOrders: 20,
    maxOrders: 49,
    color: 'from-amber-400 to-yellow-600',
    textColor: 'text-amber-500 dark:text-yellow-400',
    borderColor: 'border-amber-400/50',
    bgColor: 'bg-amber-400/15',
    perks: [
      'Todos os benefícios Prata',
      'Despacho prioritário em até 12 horas',
      'Suporte direto via WhatsApp VIP',
      '3% de desconto extra automático no atacado',
      'Acesso antecipado a novos lançamentos'
    ]
  },
  DIAMANTE: {
    id: 'Diamante',
    name: 'Diamante',
    label: 'Mestre do Drop (Diamante)',
    badge: '💎 Diamante',
    minOrders: 50,
    maxOrders: Infinity,
    color: 'from-cyan-400 to-blue-600',
    textColor: 'text-cyan-500 dark:text-cyan-400',
    borderColor: 'border-cyan-400/50',
    bgColor: 'bg-cyan-400/15',
    perks: [
      'Todos os benefícios Ouro',
      'Gerente de Contas dedicado na fábrica',
      'Despacho no mesmo dia (Same Day)',
      '5% de desconto vitalício em todos os produtos',
      'Prototipagem sob medida de peças exclusivas'
    ]
  }
};

/**
 * Calcula o nível do revendedor baseado no total de pedidos
 * @param {number} orderCount 
 * @returns {object} Informações completas do nível atual e progresso
 */
export function calculateResellerTier(orderCount = 0) {
  const count = Math.max(0, Number(orderCount) || 0);

  let current = RESELLER_TIERS.BRONZE;
  let next = RESELLER_TIERS.PRATA;

  if (count >= RESELLER_TIERS.DIAMANTE.minOrders) {
    current = RESELLER_TIERS.DIAMANTE;
    next = null;
  } else if (count >= RESELLER_TIERS.OURO.minOrders) {
    current = RESELLER_TIERS.OURO;
    next = RESELLER_TIERS.DIAMANTE;
  } else if (count >= RESELLER_TIERS.PRATA.minOrders) {
    current = RESELLER_TIERS.PRATA;
    next = RESELLER_TIERS.OURO;
  } else {
    current = RESELLER_TIERS.BRONZE;
    next = RESELLER_TIERS.PRATA;
  }

  let progressPct = 100;
  let ordersNeeded = 0;

  if (next) {
    const range = next.minOrders - current.minOrders;
    const progressInCurrent = count - current.minOrders;
    progressPct = Math.min(100, Math.max(0, Math.round((progressInCurrent / range) * 100)));
    ordersNeeded = Math.max(0, next.minOrders - count);
  }

  return {
    current,
    next,
    orderCount: count,
    progressPct,
    ordersNeeded,
    isMaxTier: !next
  };
}
