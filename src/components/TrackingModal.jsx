import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Truck, CheckCircle2, Search, PackageSearch, AlertCircle, Loader2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getSupabaseClient } from '../lib/supabase';

export const TrackingModal = ({ isOpen, onClose, initialTrackingCode = '' }) => {
  const { orders } = useStore();
  const [searchCode, setSearchCode] = useState(initialTrackingCode || '');
  const [submittedCode, setSubmittedCode] = useState(initialTrackingCode || '');
  const [remoteOrder, setRemoteOrder] = useState(null);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSearchCode(initialTrackingCode || '');
      setSubmittedCode(initialTrackingCode || '');
      setRemoteOrder(null);
    }
  }, [initialTrackingCode, isOpen]);

  const query = submittedCode.trim().toLowerCase();
  const localMatchedOrder = query
    ? (orders || []).find(
        (o) =>
          o.trackingCode?.toLowerCase() === query ||
          String(o.id || '').toLowerCase() === query ||
          String(o.id || '').toLowerCase() === `ord-${query}`
      )
    : null;

  useEffect(() => {
    if (!isOpen || !query || localMatchedOrder || query.length < 3) {
      setRemoteOrder(null);
      setIsSearchingRemote(false);
      return;
    }

    const client = getSupabaseClient();
    if (!client) return;

    let cancelled = false;
    setIsSearchingRemote(true);

    client
      .rpc('track_order_public', { p_code: submittedCode.trim() })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && Array.isArray(data) && data.length > 0) {
          const row = data[0];
          setRemoteOrder({
            id: row.id,
            status: row.status || 'pagamento_confirmado',
            trackingCode: row.tracking_code || null,
            marketplace: row.marketplace || null,
            dispatchMode: row.dispatch_mode || 'marketplace_label',
            createdAt: row.created_at,
            timeline: Array.isArray(row.timeline) ? row.timeline : []
          });
        } else {
          setRemoteOrder(null);
        }
      })
      .catch(() => {
        if (!cancelled) setRemoteOrder(null);
      })
      .finally(() => {
        if (!cancelled) setIsSearchingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, query, submittedCode, localMatchedOrder]);

  if (!isOpen) return null;

  const matchedOrder = localMatchedOrder || remoteOrder;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSubmittedCode(searchCode.trim());
  };

  const trackingSteps = matchedOrder
    ? [
        {
          title: 'Pedido Recebido na Fábrica',
          description: 'Pagamento confirmado e pedido registrado na esteira fabril.',
          time: matchedOrder.createdAt ? new Date(matchedOrder.createdAt).toLocaleString('pt-BR') : 'Registrado',
          completed: true
        },
        {
          title: 'Etiqueta & Separação de Material',
          description:
            matchedOrder.dispatchMode === 'marketplace_label'
              ? `Etiqueta ${matchedOrder.marketplace || 'Marketplace'} vinculada para despacho neutro.`
              : 'Conferência de embalagem neutra de envio direto.',
          time: matchedOrder.status !== 'aguardando_impressao' ? 'Concluído' : 'Em fila',
          completed: matchedOrder.status !== 'aguardando_impressao'
        },
        {
          title: 'Corte a Laser / Produção Sob Medida',
          description: 'Fabricação, conferência dimensional e embalagem anti-impacto.',
          time: ['despachado', 'enviado', 'entregue'].includes(matchedOrder.status) ? 'Concluído' : 'Em andamento',
          completed: ['corte_laser', 'em_producao', 'pronto_envio', 'despachado', 'enviado', 'entregue'].includes(matchedOrder.status)
        },
        {
          title: 'Despachado na Transportadora / Correios',
          description: 'Pacote coletado e em trânsito para o destino final.',
          time: ['despachado', 'enviado', 'entregue'].includes(matchedOrder.status) ? 'Despachado' : 'Aguardando coleta',
          completed: ['despachado', 'enviado', 'entregue'].includes(matchedOrder.status)
        },
        {
          title: 'Entregue ao Destinatário Final',
          description: 'Entrega final concluída.',
          time: matchedOrder.status === 'entregue' ? 'Entregue' : 'Aguardando entrega',
          completed: matchedOrder.status === 'entregue'
        }
      ]
    : [];

  return createPortal(
    <div className="fixed inset-0 z-[9990] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-xl w-full p-6 shadow-2xl relative my-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <Truck size={22} />
            </div>
            <div>
              <span className="badge-gold uppercase tracking-wider text-[10px] mb-1 inline-block">
                CONSULTA DE RASTREAMENTO
              </span>
              <h3 className="text-xl font-bold text-[var(--text-main)] font-['Outfit']">
                Rastrear Pedido de Fábrica
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xl font-bold p-1">
            ✕
          </button>
        </div>

        {/* Search Bar */}
        <div className="space-y-6">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search size={18} className="absolute left-3.5 top-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Digite o código de rastreio ou nº do pedido (ex: ORD-1234)..."
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              className="input-field pl-10 pr-24 py-2.5 font-mono font-bold text-xs"
            />
            <button type="submit" className="absolute right-2 top-2 btn-gold text-xs font-bold py-1 px-3">
              Buscar
            </button>
          </form>

          {!query ? (
            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-6 text-center space-y-2">
              <PackageSearch size={30} className="mx-auto text-amber-500 opacity-80" />
              <p className="text-xs font-bold text-[var(--text-main)]">
                Informe o número do pedido ou código de rastreamento acima
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Para ver todos os seus pedidos automaticamente, entre na sua conta e clique em <strong>Pedidos</strong> no topo da página.
              </p>
            </div>
          ) : isSearchingRemote ? (
            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-6 text-center space-y-2">
              <Loader2 size={26} className="mx-auto text-amber-500 animate-spin" />
              <p className="text-xs font-bold text-[var(--text-main)]">
                Consultando rastreamento na esteira da fábrica...
              </p>
            </div>
          ) : !matchedOrder ? (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 flex items-start gap-3 text-xs">
              <AlertCircle size={18} className="text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-[var(--text-main)]">
                  Nenhum pedido localizado para "{submittedCode}".
                </p>
                <p className="text-[var(--text-muted)]">
                  Verifique se o código foi digitado corretamente ou faça login na conta do revendedor para consultar seus pedidos protegidos.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Timeline Steps */}
              <div className="space-y-6 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-[var(--border-color)]">
                {trackingSteps.map((step, idx) => (
                  <div key={idx} className="relative flex items-start gap-4 pl-8">
                    <div
                      className={`absolute left-0 top-0.5 w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shadow ${
                        step.completed
                          ? 'bg-amber-500 text-slate-900 border-2 border-amber-400'
                          : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] border border-[var(--border-color)]'
                      }`}
                    >
                      {step.completed ? <CheckCircle2 size={16} /> : idx + 1}
                    </div>

                    <div className="space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className={`text-xs font-bold ${step.completed ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)]'}`}>
                          {step.title}
                        </h4>
                        <span className="text-[10px] text-[var(--text-muted)] font-mono">{step.time}</span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)] text-xs flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Pedido / Rastreamento:</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400 text-sm">
                  {matchedOrder.trackingCode || matchedOrder.id}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
