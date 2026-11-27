import React from 'react';
import { X, Award, Zap, CheckCircle2, ChevronRight, Sparkles } from 'lucide-react';
import { RESELLER_TIERS, calculateResellerTier } from '../../utils/resellerTiers';

export const ResellerTiersModal = ({ isOpen, onClose, orderCount = 0 }) => {
  if (!isOpen) return null;

  const currentProgression = calculateResellerTier(orderCount);
  const tiersList = Object.values(RESELLER_TIERS);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl rounded-3xl bg-[var(--card-bg)] border border-[var(--border-color)] shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-6">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X size={20} />
        </button>

        {/* Modal Header */}
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500 border border-amber-500/30 uppercase tracking-widest mb-2">
            <Sparkles size={14} /> Carreira & Benefícios do Revendedor
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-main)] font-['Outfit']">
            Sistema de Níveis & Gamificação
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Quanto mais pedidos você vender pelo Mercado Livre, Shopee ou Loja Própria, mais vantagens exclusivas e descontos diretos de fábrica você desbloqueia.
          </p>
        </div>

        {/* Current Status Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-amber-950/60 border border-amber-500/30 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
              Seu Nível Atual
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xl sm:text-2xl font-black font-['Outfit']">
                {currentProgression.current.badge}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {orderCount} {orderCount === 1 ? 'pedido despachado' : 'pedidos despachados'}
              </span>
            </div>
          </div>

          {!currentProgression.isMaxTier && currentProgression.next && (
            <div className="sm:text-right">
              <span className="text-[11px] text-slate-300">
                Próximo Nível: <strong className="text-amber-400">{currentProgression.next.badge}</strong>
              </span>
              <p className="text-xs font-bold text-emerald-400">
                Faltam {currentProgression.ordersNeeded} {currentProgression.ordersNeeded === 1 ? 'pedido' : 'pedidos'} para subir de patente!
              </p>
            </div>
          )}
        </div>

        {/* Tiers Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {tiersList.map((tier) => {
            const isCurrent = currentProgression.current.id === tier.id;
            const isUnlocked = orderCount >= tier.minOrders;

            return (
              <div
                key={tier.id}
                className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                  isCurrent
                    ? 'border-amber-500 bg-amber-500/5 shadow-lg ring-1 ring-amber-500/50'
                    : isUnlocked
                    ? 'border-[var(--border-color)] bg-[var(--card-bg)] opacity-90'
                    : 'border-dashed border-[var(--border-color)] bg-slate-900/30 opacity-70'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-black font-['Outfit'] flex items-center gap-1.5 text-[var(--text-main)]">
                      {tier.badge}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {tier.maxOrders === Infinity ? '50+ pedidos' : `${tier.minOrders} a ${tier.maxOrders} pedidos`}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-[var(--text-muted)] mb-3">
                    {tier.label}
                  </p>

                  <ul className="space-y-1.5 text-xs text-[var(--text-main)]">
                    {tier.perks.map((perk, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] font-bold">
                  {isCurrent ? (
                    <span className="text-amber-500 flex items-center gap-1">
                      <Zap size={13} /> Nível Ativo no Momento
                    </span>
                  ) : isUnlocked ? (
                    <span className="text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 size={13} /> Desbloqueado
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      🔒 Bloqueado (Necessário {tier.minOrders} pedidos)
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer info */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400 text-center">
          💡 Os pedidos são contabilizados automaticamente pela esteira da fábrica SMD Drop assim que são confirmados e despachados.
        </div>
      </div>
    </div>
  );
};
