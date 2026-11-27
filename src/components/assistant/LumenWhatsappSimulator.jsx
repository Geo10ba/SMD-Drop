import React, { useState } from 'react';
import { MessageSquare, Copy, Check, Sparkles, Send, ShieldCheck, Zap, HeartHandshake, User, ArrowLeft } from 'lucide-react';
import { PRESET_OBJECTIONS, generateObjectionScripts } from '../../utils/whatsappObjectionSimulator';
import { useStore } from '../../context/StoreContext';

export function LumenWhatsappSimulator({ onClose, onSendToChat }) {
  const { showNotification, products } = useStore();
  const [selectedObjectionId, setSelectedObjectionId] = useState('preco');
  const [customInput, setCustomInput] = useState('');
  const [clientName, setClientName] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [copiedIndex, setCopiedIndex] = useState(null);

  // Gera as respostas em tempo real
  const scriptsData = generateObjectionScripts({
    objectionId: selectedObjectionId,
    customText: customInput,
    productName: selectedProduct,
    clientName: clientName.trim()
  });

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2500);
    if (showNotification) {
      showNotification('📋 Resposta copiada para o WhatsApp com sucesso!', 'success');
    }
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    if (onSendToChat) {
      const prodHint = selectedProduct ? ` em relação ao produto "${selectedProduct}"` : '';
      onSendToChat(`O cliente me enviou esta mensagem no WhatsApp: "${customInput}"${prodHint}. Como devo responder a ele de forma acolhedora, empática e resolutiva no WhatsApp?`);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 text-white rounded-xl overflow-hidden animate-in fade-in duration-200">
      {/* Header do Simulador */}
      <div className="p-3 bg-gradient-to-r from-emerald-900/60 to-slate-900 border-b border-emerald-500/30 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <MessageSquare className="size-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              Simulador de WhatsApp
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded font-mono">Alta Conversão</span>
            </h3>
            <p className="text-[10px] text-slate-400">Quebre objeções difíceis e feche pedidos em segundos</p>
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
        {/* Seletor de Objeções Prontas */}
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-400 mb-1.5 block">
            Selecione a objeção do cliente:
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_OBJECTIONS.map((obj) => (
              <button
                key={obj.id}
                onClick={() => {
                  setSelectedObjectionId(obj.id);
                  setCustomInput('');
                }}
                className={`text-left p-2 rounded-lg text-[11px] font-medium border transition-all ${
                  selectedObjectionId === obj.id
                    ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200 ring-1 ring-emerald-500/30'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <div className="truncate font-semibold">{obj.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Parâmetros rápidos (Produto e Nome do Cliente) */}
        <div className="grid grid-cols-2 gap-2 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Nome do Cliente (opcional):</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ex: Mariana"
              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Produto (opcional):</label>
            <input
              type="text"
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              placeholder="Ex: Relógio, Luminária..."
              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500 truncate"
            />
          </div>
        </div>

        {/* 3 Opções de Respostas Psicológicas */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
              <Sparkles className="size-3.5" /> 3 Abordagens Prontas para Enviar:
            </span>
            <span className="text-[10px] text-slate-400 font-mono">1 clique para copiar</span>
          </div>

          {scriptsData.approaches.map((app, idx) => (
            <div
              key={idx}
              className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 rounded-xl p-3 shadow-md transition-all flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                  {app.badge}
                </span>
                <button
                  onClick={() => handleCopy(app.text, idx)}
                  className={`text-[10px] px-2 py-1 rounded-md font-bold flex items-center gap-1 transition ${
                    copiedIndex === idx
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40'
                  }`}
                >
                  {copiedIndex === idx ? (
                    <>
                      <Check className="size-3" /> Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" /> Copiar p/ Zap
                    </>
                  )}
                </button>
              </div>

              <p className="text-[10px] text-slate-400 italic mb-2">{app.subtitle}</p>

              {/* Caixa da mensagem com visual WhatsApp */}
              <div className="bg-emerald-950/20 border border-emerald-900/40 rounded-lg p-2.5 text-xs text-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
                {app.text}
              </div>
            </div>
          ))}
        </div>

        {/* Mensagem personalizada (digitar mensagem livre do cliente) */}
        <form onSubmit={handleCustomSubmit} className="pt-2 border-t border-slate-800 space-y-1.5">
          <label className="text-[10px] font-bold text-slate-400 block">
            Mensagem livre? Cole a mensagem que o cliente enviou:
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Ex: 'o ponteiro do relógio veio solto' ou 'o acrílico tá fosco'..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!customInput.trim()}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition active:scale-95"
              title="Perguntar ao Lumen no Chat"
            >
              <Send className="size-3" /> Perguntar ao Lumen
            </button>
          </div>
          {customInput.trim() && (
            <p className="text-[10px] text-emerald-400 font-medium">
              💡 As 3 opções acima já foram adaptadas para o tema da sua mensagem!
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
