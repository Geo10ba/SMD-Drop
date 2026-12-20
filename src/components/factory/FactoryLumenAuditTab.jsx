import React, { useState, useEffect, useMemo } from 'react';
import {
  Bot,
  RefreshCw,
  MessageSquare,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Users,
  TrendingUp,
  Save,
  ExternalLink
} from 'lucide-react';
import { getAuthHeaders } from '../../lib/supabase';
import { buildFactoryLumenAdminInsights } from '../../utils/lumenAgentEngine';
import { formatBRL } from '../../utils/formatters';

export const FactoryLumenAuditTab = ({
  orders = [],
  products = [],
  users = [],
  companySettings,
  updateCompanySettings,
  updateProduct,
  showNotification
}) => {
  const [auditPayload, setAuditPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dailyLimitInput, setDailyLimitInput] = useState(
    String(companySettings?.lumenDailyLimit ?? 30)
  );
  const [approvedIds, setApprovedIds] = useState(() => new Set());

  useEffect(() => {
    setDailyLimitInput(String(companySettings?.lumenDailyLimit ?? 30));
  }, [companySettings?.lumenDailyLimit]);

  const fetchAudit = async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/lumen', { method: 'GET', headers });
      if (res.ok) {
        const data = await res.json();
        setAuditPayload(data);
        if (data?.dailyLimit) setDailyLimitInput(String(data.dailyLimit));
      }
    } catch {
      // Fallback para dados locais já carregados
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudit();
  }, []);

  const localFallbackInsights = useMemo(() => {
    return buildFactoryLumenAdminInsights({ orders, products, users, conversations: [] });
  }, [orders, products, users]);

  const insights = auditPayload || { ...localFallbackInsights, recentConversations: [] };
  const dailySummary = insights.dailySummary || localFallbackInsights.dailySummary;
  const audit = insights.audit || localFallbackInsights.audit;
  const priceSuggestions = insights.priceSuggestions || localFallbackInsights.priceSuggestions || [];
  const churnRiskResellers = insights.churnRiskResellers || localFallbackInsights.churnRiskResellers || [];
  const recentConversations = insights.recentConversations || [];

  const handleSaveDailyLimit = (e) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(500, parseInt(dailyLimitInput, 10) || 30));
    updateCompanySettings({ lumenDailyLimit: parsed }, false);
    if (showNotification) {
      showNotification(`Limite diário do Lumen atualizado para ${parsed} mensagens/dia.`, 'success');
    }
  };

  const handleApprovePriceSuggestion = (sug) => {
    if (!sug?.productId) return;
    const isRetailAdj = sug.adjustmentType === 'retail';
    const confirmMsg = isRetailAdj
      ? `Aprovar aumento do preço sugerido de "${sug.title}" para ${formatBRL(sug.suggestedRetail)}?`
      : `Aprovar redução de atacado para "${sug.title}" de ${formatBRL(sug.currentWholesale)} para ${formatBRL(sug.suggestedWholesale)}?`;
    if (!window.confirm(confirmMsg)) {
      return;
    }
    updateProduct(
      sug.productId,
      isRetailAdj
        ? { suggestedRetailPrice: sug.suggestedRetail }
        : { wholesalePrice: sug.suggestedWholesale }
    );
    setApprovedIds((prev) => {
      const next = new Set(prev);
      next.add(sug.productId);
      return next;
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Daily Limit Control */}
      <div className="glass-panel p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-purple-600/20 text-purple-400 border border-purple-500/30 flex items-center justify-center shrink-0">
            <Bot size={22} />
          </div>
          <div>
            <span className="badge-gold uppercase tracking-wider text-[10px] mb-1 inline-block">
              FASE 5 • LUMEN INTERNO DA FÁBRICA & AUDITORIA IA
            </span>
            <h3 className="text-xl font-bold text-[var(--text-main)] font-['Outfit']">
              Painel de Auditoria, Custos de IA & Insights da Fábrica
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              O Lumen apenas lê e prepara os cálculos — toda alteração de preço ou contato humano depende da sua aprovação explícita.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveDailyLimit} className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase">
            Limite/afiliado/dia:
          </label>
          <input
            type="number"
            min="1"
            max="500"
            value={dailyLimitInput}
            onChange={(e) => setDailyLimitInput(e.target.value)}
            className="input-field py-1.5 w-20 font-mono font-bold text-xs"
          />
          <button type="submit" className="btn-gold text-xs font-bold py-1.5 px-3 flex items-center gap-1">
            <Save size={14} /> Salvar
          </button>
          <button
            type="button"
            onClick={fetchAudit}
            disabled={loading}
            className="btn-secondary text-xs font-bold py-1.5 px-3 flex items-center gap-1"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Atualizar
          </button>
        </form>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="glass-panel p-4">
          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Pedidos Hoje / Total</span>
          <strong className="text-xl font-extrabold font-mono text-[var(--text-main)]">
            {dailySummary.ordersToday} <span className="text-xs text-[var(--text-muted)]">/ {dailySummary.totalOrders}</span>
          </strong>
        </div>
        <div className="glass-panel p-4">
          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Afiliados Ativos (14d)</span>
          <strong className="text-xl font-extrabold font-mono text-emerald-500">
            {dailySummary.activeResellersCount}
          </strong>
        </div>
        <div className="glass-panel p-4">
          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Produtos Parados</span>
          <strong className="text-xl font-extrabold font-mono text-amber-500">
            {dailySummary.stalledProductsCount} <span className="text-xs text-[var(--text-muted)]">/ {dailySummary.publishedProductsCount}</span>
          </strong>
        </div>
        <div className="glass-panel p-4">
          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Conversas / Sem Resposta</span>
          <strong className="text-xl font-extrabold font-mono text-purple-400">
            {audit.totalConversations} <span className="text-xs text-rose-400">/ {audit.unansweredCount}</span>
          </strong>
        </div>
        <div className="glass-panel p-4">
          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Cache Grátis vs Custo IA</span>
          <strong className="text-xl font-extrabold font-mono text-emerald-400">
            {audit.freeCacheCallsCount} grátis
          </strong>
          <span className="text-[10px] text-[var(--text-muted)] block font-mono">
            {audit.llmCallsCount} LLM (~{formatBRL(audit.estimatedAiCostBrl)})
          </span>
        </div>
      </div>

      {/* Price Adjustment Suggestions (Require Human Approval) & Churn Risk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2.5">
            <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
              <TrendingUp size={16} className="text-amber-500" /> Sugestões de Preço p/ Aprovação ({priceSuggestions.length})
            </h4>
            <span className="text-[10px] font-bold text-[var(--text-muted)]">Nunca aplica sozinho</span>
          </div>

          {priceSuggestions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              Nenhum produto parado precisa de ajuste de margem agora.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {priceSuggestions.map((sug) => {
                const isApproved = approvedIds.has(sug.productId);
                return (
                  <div
                    key={sug.productId}
                    className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <strong className="text-[var(--text-main)]">{sug.title}</strong>
                      {isApproved ? (
                        <span className="badge-emerald text-[10px] flex items-center gap-1 shrink-0">
                          <CheckCircle2 size={12} /> Aprovado
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleApprovePriceSuggestion(sug)}
                          className="btn-gold text-[10px] font-extrabold py-1 px-2.5 shrink-0"
                        >
                          Aprovar Ajuste
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[var(--text-main)]">
                      Atacado: <span className="text-rose-400">{formatBRL(sug.currentWholesale)}</span> →{' '}
                      <span className="text-emerald-400 font-bold">{formatBRL(sug.suggestedWholesale)}</span> | Varejo:{' '}
                      {formatBRL(sug.suggestedRetail)}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">{sug.reason}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Churn Risk Affiliates */}
        <div className="glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2.5">
            <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
              <Users size={16} className="text-rose-500" /> Afiliados em Risco de Desistência ({churnRiskResellers.length})
            </h4>
            <span className="text-[10px] font-bold text-[var(--text-muted)]">Contato humano sugerido</span>
          </div>

          {churnRiskResellers.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              Nenhum afiliado inativo em alerta no momento.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {churnRiskResellers.map((u) => (
                <div
                  key={u.id}
                  className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <strong className="text-[var(--text-main)] block truncate">{u.name}</strong>
                    <span className="text-[10px] text-[var(--text-muted)] block truncate">{u.email}</span>
                    <span className="text-[10px] text-amber-500 font-semibold block mt-0.5">{u.reason}</span>
                  </div>
                  {u.whatsappUrl && (
                    <a
                      href={u.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-emerald bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold py-1.5 px-2.5 rounded-lg inline-flex items-center gap-1 shrink-0"
                    >
                      WhatsApp <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Questions & Conversation Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="glass-panel p-5 space-y-3">
          <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2">
            <Sparkles size={15} className="text-purple-400" /> Perguntas Mais Feitas ao Lumen
          </h4>
          {audit.topQuestions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">Sem histórico de perguntas registrado ainda.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {audit.topQuestions.map((tq, idx) => (
                <li key={idx} className="flex items-start justify-between gap-2 bg-[var(--bg-surface-hover)] p-2 rounded-lg">
                  <span className="text-[var(--text-main)] line-clamp-2">{tq.question}</span>
                  <span className="font-mono font-bold text-purple-400 shrink-0">{tq.count}x</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-2 glass-panel p-5 space-y-3">
          <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2">
            <MessageSquare size={15} className="text-emerald-400" /> Auditoria de Conversas Recentes ({recentConversations.length})
          </h4>
          {recentConversations.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              Nenhuma conversa gravada na tabela <code>lumen_conversations</code> ainda.
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1 text-xs">
              {recentConversations.map((c) => (
                <div key={c.id} className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <span className="font-mono font-bold text-purple-400">
                      {c.user_email || 'Visitante'} • {c.intent} ({c.answer_source})
                    </span>
                    <span className="text-[var(--text-muted)] font-mono">
                      {c.created_at ? new Date(c.created_at).toLocaleString('pt-BR') : ''}
                    </span>
                  </div>
                  <p className="font-bold text-[var(--text-main)]">P: {c.question}</p>
                  <p className="text-[var(--text-muted)] line-clamp-2">R: {c.answer}</p>
                  {c.handoff_triggered && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500">
                      <AlertTriangle size={11} /> Encaminhado para atendimento humano da fábrica
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
