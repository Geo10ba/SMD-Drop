import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Check, Barcode, Package, CheckSquare, Square, Truck, AlertTriangle, Download, QrCode } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const BatchLabelPrintModal = ({ isOpen, onClose }) => {
  const { orders, updateOrderStatus, showNotification } = useStore();

  // Filtra pedidos elegíveis para expedição (com etiqueta ou em esteira de expedição)
  const eligibleOrders = (orders || []).filter(
    (o) => o.status !== 'entregue' && o.status !== 'cancelado' && o.status !== 'draft'
  );

  const [selectedIds, setSelectedIds] = useState(() => new Set(eligibleOrders.map((o) => o.id)));
  const [isPrinting, setIsPrinting] = useState(false);

  if (!isOpen) return null;

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === eligibleOrders.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleOrders.map((o) => o.id)));
    }
  };

  const selectedOrdersList = eligibleOrders.filter((o) => selectedIds.has(o.id));

  const handlePrintBatch = () => {
    if (selectedOrdersList.length === 0) {
      showNotification('Selecione pelo menos um pedido para imprimir.', 'warning');
      return;
    }

    setIsPrinting(true);

    // Cria janela limpa de impressão configurada com tamanho exato 100mm x 150mm
    const printWindow = window.open('', '_blank', 'width=800,height=900');
    if (!printWindow) {
      showNotification('Permita popups no navegador para imprimir as etiquetas.', 'error');
      setIsPrinting(false);
      return;
    }

    const labelsHtml = selectedOrdersList
      .map((ord, idx) => {
        const tracking = ord.trackingCode || `ML-BR${Math.floor(100000 + Math.random() * 900000)}`;
        const customer = ord.customerData || ord.fiscalData?.customer || {};
        const destName = ord.dispatchMode === 'marketplace_label' ? 'Conforme Etiqueta (Marketplace)' : (customer.name || ord.customerName || 'Cliente Final');
        const destCity = ord.dispatchMode === 'marketplace_label' ? 'Destino da Etiqueta' : (customer.city || ord.customerCity || '-');
        const destState = ord.dispatchMode === 'marketplace_label' ? 'BR' : (customer.state || ord.customerState || '-');
        const itemsList = (ord.items || [])
          .map((it) => `${it.qty || 1}x ${it.title || it.name}`)
          .join(', ');

        return `
          <div class="label-page">
            <div class="label-box">
              <!-- Header Etiqueta -->
              <div class="label-header">
                <div class="brand">SMD DROP LOGÍSTICA CEGA</div>
                <div class="tag">${ord.marketplace ? ord.marketplace.toUpperCase() : 'MARKETPLACE'}</div>
              </div>

              <!-- Rastreamento & Código de Barras -->
              <div class="barcode-section">
                <div class="tracking-code">${tracking}</div>
                <div class="mock-barcode">|| | ||| || |||| | ||| || ||| || |||| | ||</div>
                <div class="order-id">PEDIDO: #${ord.id} (${idx + 1} de ${selectedOrdersList.length})</div>
              </div>

              <!-- Destinatário Final -->
              <div class="section-box">
                <div class="sec-title">DESTINATÁRIO (ENTREGA FINAL)</div>
                <div class="dest-name">${destName}</div>
                <div class="dest-addr">${destCity} - ${destState}</div>
                <div class="dest-obs">Envio Cego: remetente do lojista na embalagem</div>
              </div>

              <!-- Conteúdo & Dimensões -->
              <div class="section-box">
                <div class="sec-title">CONTEÚDO DO PACOTE</div>
                <div class="items-text">${itemsList || 'Itens de Comunicação Visual'}</div>
                <div class="dim-text">PESO: 0.5kg | DIMENSÕES: 30x30x10cm | FRÁGIL</div>
              </div>

              <!-- Footer de Homologação -->
              <div class="label-footer">
                <div>FÁBRICA HOMOLOGADA • REMETENTE NEUTRO</div>
                <div class="status-badge">PRONTO P/ COLETA</div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    const fullDoc = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Lote de Etiquetas Térmicas (10x15cm) - SMD Drop</title>
          <style>
            @page {
              size: 100mm 150mm;
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              font-family: Arial, sans-serif;
              background: #fff;
              color: #000;
              -webkit-print-color-adjust: exact;
            }
            .label-page {
              width: 100mm;
              height: 148mm;
              page-break-after: always;
              box-sizing: border-box;
              padding: 3mm;
              display: flex;
              flex-direction: column;
            }
            .label-box {
              border: 2px solid #000;
              height: 100%;
              box-sizing: border-box;
              padding: 3mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
            }
            .label-header {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #000;
              padding-bottom: 2mm;
            }
            .brand {
              font-size: 11px;
              font-weight: 900;
              letter-spacing: 0.5px;
            }
            .tag {
              background: #000;
              color: #fff;
              font-size: 9px;
              font-weight: bold;
              padding: 1mm 2mm;
            }
            .barcode-section {
              text-align: center;
              padding: 3mm 0;
              border-bottom: 2px solid #000;
            }
            .tracking-code {
              font-size: 14px;
              font-weight: 900;
              letter-spacing: 2px;
              margin-bottom: 1mm;
            }
            .mock-barcode {
              font-size: 26px;
              font-weight: 900;
              letter-spacing: 4px;
              line-height: 1;
            }
            .order-id {
              font-size: 9px;
              font-weight: bold;
              margin-top: 1mm;
            }
            .section-box {
              border-bottom: 1.5px solid #000;
              padding: 2.5mm 0;
            }
            .sec-title {
              font-size: 8px;
              font-weight: 900;
              color: #333;
              text-transform: uppercase;
              margin-bottom: 1mm;
            }
            .dest-name {
              font-size: 12px;
              font-weight: 900;
            }
            .dest-addr {
              font-size: 10px;
              font-weight: bold;
              margin-top: 0.5mm;
            }
            .dest-obs {
              font-size: 8px;
              color: #555;
              margin-top: 0.5mm;
            }
            .items-text {
              font-size: 9px;
              line-height: 1.2;
              max-height: 20mm;
              overflow: hidden;
            }
            .dim-text {
              font-size: 8px;
              font-weight: bold;
              margin-top: 1mm;
            }
            .label-footer {
              display: flex;
              justify-content: space-between;
              align-items: center;
              font-size: 8px;
              font-weight: bold;
              padding-top: 2mm;
            }
            .status-badge {
              border: 1px solid #000;
              padding: 0.5mm 1.5mm;
            }
          </style>
        </head>
        <body>
          ${labelsHtml}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(fullDoc);
    printWindow.document.close();

    showNotification(`🖨️ ${selectedOrdersList.length} etiquetas geradas para impressora térmica!`, 'success');
    setIsPrinting(false);
  };

  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-3 md:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white animate-in zoom-in-95 duration-200 max-h-[90vh]">
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-amber-950 via-slate-900 to-amber-950 border-b border-amber-500/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Printer className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                Impressão de Etiquetas em Lote (Térmica 10x15cm)
                <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-mono">
                  {eligibleOrders.length} pedidos
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Gera um fluxo contínuo de etiquetas homologadas para impressoras Zebra, Elgin e Argox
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

        {/* Toolbar de Seleção */}
        <div className="p-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-400">
            Selecionados: <strong className="text-white font-mono">{selectedIds.size}</strong> de {eligibleOrders.length} pedidos
          </span>
          <button
            onClick={toggleAll}
            className="text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1.5 transition"
          >
            {selectedIds.size === eligibleOrders.length ? (
              <>
                <Square className="size-3.5" /> Desmarcar Todos
              </>
            ) : (
              <>
                <CheckSquare className="size-3.5" /> Selecionar Todos
              </>
            )}
          </button>
        </div>

        {/* Lista de Pedidos */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin scrollbar-thumb-slate-800">
          {eligibleOrders.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Package className="size-10 mx-auto text-slate-600 mb-2" />
              <p className="font-bold">Nenhum pedido em fila de expedição no momento.</p>
            </div>
          ) : (
            eligibleOrders.map((ord) => {
              const isSelected = selectedIds.has(ord.id);
              return (
                <div
                  key={ord.id}
                  onClick={() => toggleSelect(ord.id)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-amber-950/30 border-amber-500/50 text-white'
                      : 'bg-slate-950/40 border-slate-800/80 text-slate-400 opacity-60 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="size-4 rounded accent-amber-500"
                    />
                    <div>
                      <div className="font-mono font-bold text-xs text-amber-400 flex items-center gap-2">
                        #{ord.id}
                        <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.2 rounded font-sans">
                          {ord.marketplace || 'Marketplace'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 font-semibold mt-0.5 truncate max-w-sm">
                        {ord.items?.map((i) => i.title).join(', ') || 'Produto sob medida'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right text-[11px] font-mono text-slate-400 shrink-0">
                    <div>{ord.customerCity || 'Destino Etiqueta'} - {ord.customerState || 'BR'}</div>
                    <div className="text-[10px] text-emerald-400 font-bold">Rastreio: {ord.trackingCode || 'Automático'}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer com Botão de Disparo */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-400">
            Formato: <strong>100mm x 150mm</strong> (Térmica Padrão Correios / ML / Shopee)
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-semibold transition"
            >
              Cancelar
            </button>
            <button
              onClick={handlePrintBatch}
              disabled={selectedIds.size === 0 || isPrinting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg flex items-center gap-2 transition active:scale-95"
            >
              <Printer className="size-4" />
              {isPrinting ? 'Preparando Impressão...' : `Imprimir ${selectedIds.size} Etiquetas (PDF Único)`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
