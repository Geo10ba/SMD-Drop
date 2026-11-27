import React, { useState } from 'react';
import { Search, Sparkles, Copy, Check, AlertTriangle, ArrowLeft, Trophy, ExternalLink, Zap } from 'lucide-react';
import { auditListingTitle, CHANNEL_SEO_RULES } from '../../utils/seoAuditor';
import { useStore } from '../../context/StoreContext';

export function LumenSeoAuditor({ onClose, onSendToChat }) {
  const { showNotification, products } = useStore();
  const [channel, setChannel] = useState('mercadolivre'); // 'mercadolivre' | 'shopee'
  const [titleInput, setTitleInput] = useState(
    products?.[0]?.title || 'Luminária de Mesa Acrílico Personalizada com Led'
  );
  const [copiedTitle, setCopiedTitle] = useState(false);

  // Executa a auditoria em tempo real
  const auditResult = auditListingTitle(titleInput, channel);

  const handleCopyChampion = () => {
    if (!auditResult.championTitle) return;
    navigator.clipboard.writeText(auditResult.championTitle);
    setCopiedTitle(true);
    setTimeout(() => setCopiedTitle(false), 2500);
    if (showNotification) {
      showNotification('🏆 Título Campeão copiado para a área de transferência!', 'success');
    }
  };

  const handleDeepAnalysisWithAi = () => {
    if (onSendToChat && titleInput.trim()) {
      onSendToChat(
        `Audite este anúncio para ${CHANNEL_SEO_RULES[channel].name}:\nTítulo: "${titleInput}"\nQuero a análise aprofundada de SEO, palavras-chave que faltam e sugestões de ficha técnica.`
      );
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 text-white rounded-xl overflow-hidden animate-in fade-in duration-200">
      {/* Header do Auditor */}
      <div className="p-3 bg-gradient-to-r from-purple-950/60 to-slate-900 border-b border-purple-500/30 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
            <Trophy className="size-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              Auditor de Anúncio SEO
              <span className="text-[10px] bg-purple-500/20 text-purple-300 px-1.5 py-0.2 rounded font-mono">0 a 100</span>
            </h3>
            <p className="text-[10px] text-slate-400">Otimize títulos para o topo das buscas do ML e Shopee</p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
            title="Voltar ao Chat"
          >
            <ArrowLeft className="size-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3.5 scrollbar-thin scrollbar-thumb-slate-800">
        {/* Seletor de Canal */}
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-400 mb-1.5 block">
            Selecione o Marketplace:
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'mercadolivre', label: 'Mercado Livre', max: 'Máx 60 caracteres' },
              { id: 'shopee', label: 'Shopee', max: 'Máx 120 caracteres' }
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setChannel(c.id)}
                className={`p-2 rounded-lg text-left border transition-all ${
                  channel === c.id
                    ? 'bg-purple-900/40 border-purple-500 text-purple-200 ring-1 ring-purple-500/30 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-xs">{c.label}</div>
                <div className="text-[10px] text-slate-400 font-mono">{c.max}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Campo para colar ou editar o título */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-bold text-slate-300">Título do Anúncio:</label>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                auditResult.length > auditResult.maxLength
                  ? 'bg-rose-500/20 text-rose-300 font-bold'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {auditResult.length}/{auditResult.maxLength} caracteres
            </span>
          </div>
          <textarea
            rows={2}
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Cole ou digite o título atual do seu produto..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
          />
        </div>

        {/* Card de Pontuação */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex items-center justify-between shadow-md">
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Pontuação de Relevância SEO</div>
            <div className="text-xs font-semibold text-slate-200 mt-0.5">{auditResult.badgeLabel}</div>
          </div>
          <div
            className={`text-2xl font-black px-3 py-1.5 rounded-xl border flex items-center gap-1 ${
              auditResult.score >= 85
                ? 'bg-emerald-950/60 border-emerald-500 text-emerald-400'
                : auditResult.score >= 65
                ? 'bg-amber-950/60 border-amber-500 text-amber-400'
                : 'bg-rose-950/60 border-rose-500 text-rose-400'
            }`}
          >
            {auditResult.score}
            <span className="text-xs font-normal text-slate-400">/100</span>
          </div>
        </div>

        {/* Título Campeão Sugerido */}
        <div className="bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-slate-900 border border-purple-500/40 rounded-xl p-3 shadow-md">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
              <Sparkles className="size-3.5" /> Título Campeão Reescrito:
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {auditResult.championTitle.length}/{auditResult.maxLength} chars
            </span>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 font-medium mb-2.5">
            {auditResult.championTitle}
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleCopyChampion}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                copiedTitle
                  ? 'bg-emerald-600 text-white'
                  : 'bg-purple-600 hover:bg-purple-500 text-white shadow-md active:scale-95'
              }`}
            >
              {copiedTitle ? (
                <>
                  <Check className="size-3.5" /> Copiado com Sucesso!
                </>
              ) : (
                <>
                  <Copy className="size-3.5" /> Copiar Título Campeão
                </>
              )}
            </button>
            <button
              onClick={() => setTitleInput(auditResult.championTitle)}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-semibold transition"
              title="Aplicar título campeão no campo"
            >
              Aplicar
            </button>
          </div>
        </div>

        {/* Diagnóstico detalhado */}
        <div className="space-y-2">
          {auditResult.strengths.length > 0 && (
            <div className="bg-emerald-950/20 border border-emerald-900/40 rounded-lg p-2.5 text-[11px] text-emerald-300 space-y-1">
              <div className="font-bold flex items-center gap-1 text-emerald-400">
                <Check className="size-3.5" /> Pontos Fortes Encontrados:
              </div>
              {auditResult.strengths.map((s, i) => (
                <div key={i}>• {s}</div>
              ))}
            </div>
          )}

          {auditResult.issues.length > 0 && (
            <div className="bg-rose-950/20 border border-rose-900/40 rounded-lg p-2.5 text-[11px] text-rose-300 space-y-1">
              <div className="font-bold flex items-center gap-1 text-rose-400">
                <AlertTriangle className="size-3.5" /> Oportunidades de Melhoria:
              </div>
              {auditResult.issues.map((iss, i) => (
                <div key={i}>• {iss}</div>
              ))}
            </div>
          )}

          {auditResult.missingSuggestions.length > 0 && (
            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5 text-[11px] text-slate-300">
              <div className="font-bold text-amber-300 mb-1">Palavras-chave recomendadas para incluir:</div>
              <div className="flex flex-wrap gap-1">
                {auditResult.missingSuggestions.map((kw, i) => (
                  <span
                    key={i}
                    onClick={() => {
                      if (`${titleInput} ${kw}`.length <= auditResult.maxLength) {
                        setTitleInput((prev) => `${prev} ${kw}`.trim());
                      }
                    }}
                    className="cursor-pointer bg-slate-800 hover:bg-purple-900/40 border border-slate-700 text-slate-300 hover:text-white px-2 py-0.5 rounded text-[10px] transition"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Botão para pedir análise completa no chat */}
        <button
          onClick={handleDeepAnalysisWithAi}
          className="w-full py-2 bg-slate-900 hover:bg-slate-800 border border-purple-500/40 rounded-lg text-xs font-bold text-purple-300 hover:text-white flex items-center justify-center gap-1.5 transition"
        >
          <Sparkles className="size-3.5 text-purple-400" /> Pedir Análise Completa da Lumen IA no Chat
        </button>
      </div>
    </div>
  );
}
