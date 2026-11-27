import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Wand2, X, Check, CheckCheck, AlertTriangle, Sparkles, Search, ArrowRight, ShieldCheck, RefreshCw, Filter } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { auditAndProposeProductTitles, cleanProductTitle } from '../../utils/productTitleOptimizer';

export const BatchTitleOptimizerModal = ({ isOpen, onClose }) => {
  const { products, updateProduct, showNotification } = useStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'marketplace' | 'length'
  const [editedTitles, setEditedTitles] = useState({});
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isApplying, setIsApplying] = useState(false);
  const [appliedCount, setAppliedCount] = useState(0);

  // Analisa todos os produtos e identifica os irregulares
  const proposals = useMemo(() => {
    return auditAndProposeProductTitles(products || []);
  }, [products]);

  // Inicializa seleções quando as propostas mudam
  React.useEffect(() => {
    if (proposals.length > 0) {
      setSelectedIds(new Set(proposals.map((p) => p.productId)));
    }
  }, [proposals]);

  if (!isOpen) return null;

  const filteredProposals = proposals.filter((item) => {
    const matchesSearch =
      item.currentTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.suggestedTitle.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (filterType === 'marketplace') {
      return item.reasons.some((r) => r.toLowerCase().includes('marketplace') || r.toLowerCase().includes('etsy') || r.toLowerCase().includes('shopee'));
    }
    if (filterType === 'length') {
      return item.reasons.some((r) => r.toLowerCase().includes('longo') || r.toLowerCase().includes('caracteres'));
    }
    return true;
  });

  const handleTitleChange = (productId, newTitle) => {
    setEditedTitles((prev) => ({
      ...prev,
      [productId]: newTitle
    }));
  };

  const toggleSelectOne = (productId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredProposals.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredProposals.map((p) => p.productId)));
    }
  };

  // Aplica uma única correção
  const handleApplySingle = async (item) => {
    const finalTitle = editedTitles[item.productId] ?? item.suggestedTitle;
    try {
      updateProduct(item.productId, { title: finalTitle });
      showNotification(`Título atualizado para: "${finalTitle}"!`, 'success');
    } catch (e) {
      showNotification('Erro ao atualizar produto.', 'error');
    }
  };

  // Aplica correções em lote nos produtos selecionados
  const handleApplySelected = async () => {
    const targets = proposals.filter((p) => selectedIds.has(p.productId));
    if (targets.length === 0) {
      showNotification('Nenhum produto selecionado.', 'warning');
      return;
    }

    setIsApplying(true);
    let count = 0;

    try {
      for (const item of targets) {
        const finalTitle = editedTitles[item.productId] ?? item.suggestedTitle;
        updateProduct(item.productId, { title: finalTitle });
        count += 1;
      }
      setAppliedCount(count);
      showNotification(`✨ ${count} títulos irregulares foram corrigidos com sucesso!`, 'success');
      setTimeout(() => {
        setIsApplying(false);
        onClose();
      }, 1200);
    } catch (err) {
      console.error(err);
      showNotification('Erro ao aplicar correções em massa.', 'error');
      setIsApplying(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-3 md:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-4xl h-[90vh] bg-slate-900 border border-purple-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white animate-in zoom-in-95 duration-200">
        {/* Header do Modal */}
        <div className="p-4 bg-gradient-to-r from-purple-950 via-indigo-950 to-slate-900 border-b border-purple-500/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-purple-600/30 border border-purple-500/50 flex items-center justify-center text-purple-300 shadow-md">
              <Wand2 className="size-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                Otimizador de Títulos com IA (Correção em Massa)
                <span className="text-xs bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-full font-mono font-semibold">
                  {proposals.length} irregulares detectados
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Remove sufixos de plataformas externas (- Etsy Brasil, Shopee), repetições de tags e erros de acentuação
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="size-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Toolbar de Filtro e Busca */}
        <div className="p-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1">
              <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar por nome do produto..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => setFilterType('all')}
                className={`px-2.5 py-1 rounded-md transition ${filterType === 'all' ? 'bg-purple-600 text-white font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                Todos ({proposals.length})
              </button>
              <button
                onClick={() => setFilterType('marketplace')}
                className={`px-2.5 py-1 rounded-md transition ${filterType === 'marketplace' ? 'bg-purple-600 text-white font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                Sufixo Marketplace
              </button>
              <button
                onClick={() => setFilterType('length')}
                className={`px-2.5 py-1 rounded-md transition ${filterType === 'length' ? 'bg-purple-600 text-white font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                Muito Longos (+70 chars)
              </button>
            </div>

            <button
              onClick={toggleSelectAll}
              className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-700 font-semibold transition"
            >
              {selectedIds.size === filteredProposals.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
            </button>
          </div>
        </div>

        {/* Lista de Produtos com Títulos Irregulares */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin scrollbar-thumb-slate-800">
          {filteredProposals.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
              <div className="size-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
                <CheckCheck className="size-8" />
              </div>
              <h3 className="text-base font-bold text-white mb-1">Nenhum título irregular encontrado!</h3>
              <p className="text-xs max-w-md text-slate-400">
                Todos os produtos cadastrados estão com títulos comerciais limpos, padronizados e livres de sufixos de plataformas externas.
              </p>
            </div>
          ) : (
            filteredProposals.map((item) => {
              const isSelected = selectedIds.has(item.productId);
              const currentEditedTitle = editedTitles[item.productId] ?? item.suggestedTitle;

              return (
                <div
                  key={item.productId}
                  className={`p-3.5 rounded-xl border transition-all flex flex-col md:flex-row items-start md:items-center gap-3.5 ${
                    isSelected
                      ? 'bg-slate-900/90 border-purple-500/50 shadow-md ring-1 ring-purple-500/20'
                      : 'bg-slate-950/60 border-slate-800/80 opacity-70'
                  }`}
                >
                  {/* Checkbox de seleção */}
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelectOne(item.productId)}
                    className="size-4 rounded accent-purple-600 cursor-pointer mt-1 md:mt-0"
                  />

                  {/* Thumbnail do Produto */}
                  <div className="size-12 rounded-lg bg-slate-800 border border-slate-700 overflow-hidden shrink-0">
                    {item.image ? (
                      <img src={item.image} alt={item.currentTitle} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500 font-mono">
                        SEM FOTO
                      </div>
                    )}
                  </div>

                  {/* Comparativo de Títulos */}
                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Título Atual Irregular */}
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-[10px] uppercase font-bold text-rose-400 flex items-center gap-1">
                          <AlertTriangle className="size-3" /> Título Atual Irregular:
                        </span>
                        {item.reasons.map((r, rIdx) => (
                          <span
                            key={rIdx}
                            className="text-[9px] bg-rose-500/20 border border-rose-500/30 text-rose-300 px-1.5 py-0.2 rounded"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-slate-300 line-through decoration-rose-500/60 leading-snug">
                        {item.currentTitle}
                      </p>
                    </div>

                    {/* Título Otimizado Sugerido pela IA */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] uppercase font-bold text-emerald-400 flex items-center gap-1">
                          <Sparkles className="size-3" /> Sugestão da IA (Editável):
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {currentEditedTitle.length} caracteres
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={currentEditedTitle}
                          onChange={(e) => handleTitleChange(item.productId, e.target.value)}
                          className="flex-1 bg-slate-950 border border-emerald-500/40 rounded-lg px-2.5 py-1 text-xs text-emerald-200 font-semibold focus:outline-none focus:border-emerald-400"
                        />
                        <button
                          onClick={() => handleApplySingle(item)}
                          className="px-3 py-1 bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded-lg text-xs font-bold transition flex items-center gap-1 active:scale-95"
                          title="Aplicar apenas este título"
                        >
                          <Check className="size-3.5" /> Aplicar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer com Ações em Massa */}
        {filteredProposals.length > 0 && (
          <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-slate-400">
              <span className="text-white font-bold">{selectedIds.size}</span> de {filteredProposals.length} produtos selecionados para correção imediata.
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-semibold transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleApplySelected}
                disabled={isApplying || selectedIds.size === 0}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-lg flex items-center gap-2 transition active:scale-95"
              >
                <Wand2 className={`size-4 ${isApplying ? 'animate-spin' : ''}`} />
                {isApplying ? 'Aplicando Correções com IA...' : `Corrigir ${selectedIds.size} Títulos com IA (1 Clique)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
