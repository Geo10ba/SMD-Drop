import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Ruler, Tag, Plus, Trash2, Sparkles, Loader2, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_NAME_SIZE_TABLE,
  extractSizeCmFromVariationName
} from '../../utils/bulkSizePricing';
import { parseDecimalInput, sanitizeDecimalTyping } from '../../utils/decimalInput';

export const BulkSizePricingModal = ({
  isOpen,
  onClose,
  selectedProducts = [],
  initialMode = 'size_table',
  onApplyBatch
}) => {
  const [mode, setMode] = useState(initialMode); // 'size_table' | 'fixed_price'
  const [rows, setRows] = useState(() =>
    DEFAULT_NAME_SIZE_TABLE.map((item) => ({
      sizeCm: String(item.sizeCm),
      wholesalePrice: item.wholesalePrice.toFixed(2).replace('.', ','),
      suggestedPrice: item.suggestedPrice.toFixed(2).replace('.', ',')
    }))
  );
  const [fixedWholesaleInput, setFixedWholesaleInput] = useState('46,49');
  const [fixedSuggestedInput, setFixedSuggestedInput] = useState('95,99');
  const [applyFixedStock, setApplyFixedStock] = useState(true);
  const [fixedStockValue, setFixedStockValue] = useState('100');
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const parsedTable = useMemo(() => {
    return rows
      .map((r) => ({
        sizeCm: parseInt(r.sizeCm, 10),
        wholesalePrice: parseDecimalInput(r.wholesalePrice, 0),
        suggestedPrice: parseDecimalInput(r.suggestedPrice, 0)
      }))
      .filter((r) => Number.isFinite(r.sizeCm) && r.sizeCm > 0);
  }, [rows]);

  const previewStats = useMemo(() => {
    const allowedSizes = new Set(parsedTable.map((r) => r.sizeCm));
    const perSizeCounts = new Map();
    let totalVariations = 0;
    let matchedVariations = 0;
    let unmatchedVariations = 0;

    selectedProducts.forEach((p) => {
      const vars = Array.isArray(p.variations) ? p.variations : [];
      totalVariations += vars.length;
      vars.forEach((v) => {
        const cm = extractSizeCmFromVariationName(v?.name || v?.rawName || '');
        if (cm && allowedSizes.has(cm)) {
          matchedVariations += 1;
          perSizeCounts.set(cm, (perSizeCounts.get(cm) || 0) + 1);
        } else {
          unmatchedVariations += 1;
        }
      });
    });

    return { totalVariations, matchedVariations, unmatchedVariations, perSizeCounts };
  }, [selectedProducts, parsedTable]);

  if (!isOpen) return null;

  const handleRowChange = (idx, field, val) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'sizeCm') {
          return { ...row, sizeCm: val.replace(/\D/g, '').slice(0, 3) };
        }
        return { ...row, [field]: sanitizeDecimalTyping(val) };
      })
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, { sizeCm: '90', wholesalePrice: '59,49', suggestedPrice: '131,99' }]);
  };

  const handleRemoveRow = (idx) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const parsedFixedWholesale = parseDecimalInput(fixedWholesaleInput, 0);
  const parsedFixedSuggested = parseDecimalInput(fixedSuggestedInput, 0);

  const handleApply = async () => {
    if (selectedProducts.length === 0) return;
    const stockParam = applyFixedStock ? Math.max(0, parseInt(fixedStockValue, 10) || 0) : null;

    if (mode === 'fixed_price') {
      if (parsedFixedWholesale <= 0 || parsedFixedSuggested <= 0) return;
      setIsApplying(true);
      try {
        await onApplyBatch({
          mode: 'fixed_price',
          wholesalePrice: parsedFixedWholesale,
          suggestedPrice: parsedFixedSuggested,
          fixedStock: stockParam,
          preserveStatus: true
        });
        onClose();
      } finally {
        setIsApplying(false);
      }
      return;
    }

    if (parsedTable.length === 0) return;
    setIsApplying(true);
    try {
      await onApplyBatch({
        mode: 'size_table',
        sizeTable: parsedTable,
        fixedStock: stockParam,
        preserveStatus: true
      });
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col p-5 sm:p-6 shadow-2xl relative my-auto">
        <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center font-bold shrink-0">
              {mode === 'fixed_price' ? <Tag size={22} /> : <Ruler size={22} />}
            </div>
            <div>
              <span className="badge-gold uppercase tracking-wider text-[10px] mb-1 inline-block">
                {mode === 'fixed_price'
                  ? 'PREÇO FIXO EM MASSA (TODAS AS VARIAÇÕES)'
                  : 'FERRAMENTA EM MASSA POR TAMANHO (NOMES / COR x CM)'}
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-[var(--text-main)] font-['Outfit']">
                {mode === 'fixed_price'
                  ? `Definir Preço & Estoque Fixo em ${selectedProducts.length} Produto(s)`
                  : `Aplicar Tabela de Fábrica em ${selectedProducts.length} Produto(s)`}
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xl font-bold p-1">
            ✕
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex gap-2 mb-4 shrink-0">
          <button
            type="button"
            onClick={() => setMode('fixed_price')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition ${
              mode === 'fixed_price'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] border-[var(--border-color)]'
            }`}
          >
            <Tag size={14} /> Preço Fixo em Todas as Variações
          </button>
          <button
            type="button"
            onClick={() => setMode('size_table')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition ${
              mode === 'size_table'
                ? 'bg-indigo-600 text-white border-indigo-400 shadow'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] border-[var(--border-color)]'
            }`}
          >
            <Ruler size={14} /> Tabela por Tamanho (cm)
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 space-y-4 text-xs">
          {/* Preview Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Produtos Selecionados</span>
              <strong className="text-lg font-extrabold text-[var(--text-main)] font-mono">
                {selectedProducts.length}
              </strong>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-emerald-500 block">
                {mode === 'fixed_price' ? 'Variações que serão atualizadas' : 'Compatíveis com a Tabela (cm)'}
              </span>
              <strong className="text-lg font-extrabold text-emerald-500 font-mono">
                {mode === 'fixed_price' ? previewStats.totalVariations : previewStats.matchedVariations} variações
              </strong>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-amber-500 block">
                {mode === 'fixed_price' ? 'Total de Campos Gravados' : 'Sem Tamanho da Tabela'}
              </span>
              <strong className="text-lg font-extrabold text-amber-500 font-mono">
                {mode === 'fixed_price' ? previewStats.totalVariations * 3 : `${previewStats.unmatchedVariations} variações`}
              </strong>
            </div>
          </div>

          {mode === 'fixed_price' ? (
            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-4 space-y-3">
              <span className="font-bold text-[11px] uppercase tracking-wider text-[var(--text-main)] block">
                Valores Fixos Aplicados em TODAS as {previewStats.totalVariations} Variações (Substitui Escala/Shopee Antigo)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-amber-500 mb-1">
                    Custo Atacado Fixo (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={fixedWholesaleInput}
                    onChange={(e) => setFixedWholesaleInput(sanitizeDecimalTyping(e.target.value))}
                    placeholder="46,49"
                    className="input-field py-2 font-mono font-extrabold text-amber-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-emerald-500 mb-1">
                    Sugerido Venda Fixo (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={fixedSuggestedInput}
                    onChange={(e) => setFixedSuggestedInput(sanitizeDecimalTyping(e.target.value))}
                    placeholder="95,99"
                    className="input-field py-2 font-mono font-extrabold text-emerald-500 text-sm"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Cada uma das <strong>{previewStats.totalVariations}</strong> variações dos <strong>{selectedProducts.length}</strong> produtos selecionados receberá exatamente <strong>Atacado R$ {parsedFixedWholesale.toFixed(2).replace('.', ',')}</strong> e <strong>Sugerido R$ {parsedFixedSuggested.toFixed(2).replace('.', ',')}</strong>, eliminando escalas proporcionais antigas.
              </p>
            </div>
          ) : (
          <div className="border border-[var(--border-color)] rounded-xl overflow-hidden">
            <div className="bg-[var(--bg-surface-hover)] px-3.5 py-2.5 border-b border-[var(--border-color)] flex items-center justify-between">
              <span className="font-bold text-[11px] uppercase tracking-wider text-[var(--text-main)]">
                Tabela por Tamanho Detectado (Atacado Fábrica &amp; Sugerido Venda)
              </span>
              <button
                type="button"
                onClick={handleAddRow}
                className="text-[11px] font-bold text-amber-500 hover:text-amber-400 flex items-center gap-1"
              >
                <Plus size={13} /> Adicionar Tamanho
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-surface-hover)]/60 text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-color)]">
                  <tr>
                    <th className="p-2.5">Tamanho (cm)</th>
                    <th className="p-2.5">Atacado Fábrica (R$)</th>
                    <th className="p-2.5">Sugerido Venda (R$)</th>
                    <th className="p-2.5">Variações Encontradas</th>
                    <th className="p-2.5 text-right">Remover</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {rows.map((row, idx) => {
                    const cmNum = parseInt(row.sizeCm, 10);
                    const count = previewStats.perSizeCounts.get(cmNum) || 0;
                    return (
                      <tr key={idx} className="hover:bg-[var(--bg-surface-hover)]/40">
                        <td className="p-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={row.sizeCm}
                              onChange={(e) => handleRowChange(idx, 'sizeCm', e.target.value)}
                              className="input-field py-1 w-20 font-mono font-bold text-xs"
                            />
                            <span className="text-[11px] font-bold text-[var(--text-muted)]">cm</span>
                          </div>
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.wholesalePrice}
                            onChange={(e) => handleRowChange(idx, 'wholesalePrice', e.target.value)}
                            className="input-field py-1 font-mono font-extrabold text-amber-500 text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.suggestedPrice}
                            onChange={(e) => handleRowChange(idx, 'suggestedPrice', e.target.value)}
                            className="input-field py-1 font-mono font-extrabold text-emerald-500 text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                            count > 0
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)]'
                          }`}>
                            {count} variação(ões)
                          </span>
                        </td>
                        <td className="p-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(idx)}
                            disabled={rows.length <= 1}
                            className="p-1 text-rose-500 hover:bg-rose-500/10 rounded disabled:opacity-30"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Fixed Stock in Batch + Draft Preservation */}
          <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-[var(--text-main)]">
              <input
                type="checkbox"
                checked={applyFixedStock}
                onChange={(e) => setApplyFixedStock(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
              />
              <span>Aplicar estoque fixo em massa em todas as variações selecionadas:</span>
            </label>
            <input
              type="number"
              min="0"
              disabled={!applyFixedStock}
              value={fixedStockValue}
              onChange={(e) => setFixedStockValue(e.target.value)}
              className="input-field py-1.5 w-28 font-mono font-extrabold text-xs disabled:opacity-50"
            />
          </div>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-start gap-2 text-[11px] text-emerald-600 dark:text-emerald-300">
            <ShieldCheck size={16} className="shrink-0 mt-0.5" />
            <span>
              <strong>Modo Seguro de Rascunho:</strong> os produtos permanecem ocultos no catálogo (status Rascunho) até você revisar e ativar, e todas as variações atualizadas são gravadas diretamente no Supabase.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-[var(--border-color)] shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isApplying}
            className="btn-secondary text-xs font-bold py-2 px-4"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={
              isApplying ||
              selectedProducts.length === 0 ||
              (mode === 'fixed_price' && (parsedFixedWholesale <= 0 || parsedFixedSuggested <= 0)) ||
              (mode === 'size_table' && previewStats.totalVariations === 0)
            }
            className="btn-gold text-xs font-extrabold py-2.5 px-5 flex items-center gap-1.5 shadow-lg disabled:opacity-50"
          >
            {isApplying ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Gravando no Supabase...
              </>
            ) : mode === 'fixed_price' ? (
              <>
                <Sparkles size={15} /> Aplicar Preço Fixo em {previewStats.totalVariations} Variações e Salvar
              </>
            ) : (
              <>
                <Sparkles size={15} /> Aplicar Tabela em {previewStats.matchedVariations} Variações e Salvar
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
