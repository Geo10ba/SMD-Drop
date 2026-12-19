import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Truck,
  FileUp,
  PackageCheck,
  ShieldCheck,
  Clock,
  DollarSign,
  CheckCircle2,
  Sparkles,
  UserPlus,
  Layers
} from 'lucide-react';

export const HowItWorksModal = ({ isOpen, onClose, onOpenRegister }) => {
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9990] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col p-5 sm:p-7 shadow-2xl relative animate-fade-in my-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-4 mb-5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center font-bold border border-amber-500/30">
              <Sparkles size={22} />
            </div>
            <div>
              <span className="badge-gold uppercase tracking-wider text-[10px] mb-1 inline-block">
                GUIA COMPLETO DO PARCEIRO
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-[var(--text-main)] font-['Outfit']">
                Como Funciona o Dropshipping Fabril
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xl font-bold p-1.5"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-6 text-xs">
          {/* Step-by-Step */}
          <div className="space-y-3">
            <h4 className="font-extrabold text-[var(--text-main)] uppercase tracking-wider text-xs flex items-center gap-1.5">
              <Layers size={15} className="text-amber-500" /> 1. Passo a Passo do Revendedor (Sem Estoque)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  title: '1. Cadastre-se Grátis',
                  desc: 'Crie sua conta para liberar o preço de atacado da fábrica, calculadora de lucro e Kit de Mídia completo.'
                },
                {
                  title: '2. Baixe o Kit de Mídia',
                  desc: 'Pegue fotos HD, descrição otimizada, NCM/EAN e medidas prontas (ou exporte a planilha para Shopee/Mercado Livre).'
                },
                {
                  title: '3. Anuncie e Venda Primeiro',
                  desc: 'Publique os produtos nos seus anúncios. Você só paga o atacado à fábrica depois que vender.'
                },
                {
                  title: '4. Faça o Pedido com Etiqueta',
                  desc: 'No carrinho, escolha "Etiqueta Marketplace" (anexando o PDF/ZPL) ou "Envio Direto Cego" com endereço do cliente.'
                },
                {
                  title: '5. Pagamento & Produção (24h–72h)',
                  desc: 'Pague via Carteira Pré-Paga (0% taxa) ou PIX. A fábrica produz, embala em caixa neutra e cola sua etiqueta.'
                },
                {
                  title: '6. Despacho & Rastreamento',
                  desc: 'Receba atualizações de status e código de rastreio direto no painel de Pedidos e por notificação.'
                }
              ].map((step) => (
                <div
                  key={step.title}
                  className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3.5 space-y-1.5"
                >
                  <span className="font-extrabold text-amber-600 dark:text-amber-400 block">{step.title}</span>
                  <p className="text-[var(--text-muted)] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Label vs Direct Shipping */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[var(--bg-surface-hover)] border border-amber-500/30 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-extrabold text-[var(--text-main)] text-sm">
                <FileUp size={18} className="text-amber-500" />
                Modo A: Etiqueta do Marketplace (PDF / ZPL)
              </div>
              <ul className="space-y-1.5 text-[var(--text-muted)] list-disc pl-4">
                <li>Ideal para vendas no Mercado Livre, Shopee, Amazon e Shein.</li>
                <li>Você gera a etiqueta de envio dentro do marketplace e anexa o arquivo PDF ou ZPL no checkout.</li>
                <li>Não há cobrança extra de frete pela fábrica (o frete já está na etiqueta da plataforma).</li>
                <li>O marketplace também cobre eventuais avarias de transporte pelo seguro da etiqueta.</li>
              </ul>
            </div>

            <div className="bg-[var(--bg-surface-hover)] border border-emerald-500/30 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-extrabold text-[var(--text-main)] text-sm">
                <Truck size={18} className="text-emerald-500" />
                Modo B: Envio Direto Cego (WhatsApp / Loja)
              </div>
              <ul className="space-y-1.5 text-[var(--text-muted)] list-disc pl-4">
                <li>Ideal para vendas pelo WhatsApp, Instagram ou loja própria.</li>
                <li>Informe CEP, endereço completo e CPF do destinatário no checkout.</li>
                <li>O custo total antes de pagar exibe: <strong>Atacado + Frete selecionado + Taxa do meio de pagamento (0% no PIX/Carteira)</strong>.</li>
                <li>Embalagem 100% neutra com os dados da sua loja como remetente.</li>
              </ul>
            </div>
          </div>

          {/* Deadlines, Costs & Warranty */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3.5 space-y-1">
              <span className="font-bold text-[var(--text-main)] flex items-center gap-1.5">
                <Clock size={15} className="text-amber-500" /> Prazos de Produção
              </span>
              <p className="text-[var(--text-muted)] leading-relaxed">
                Produtos padrão são produzidos e despachados em <strong>24h a 72h úteis</strong> após confirmação do pagamento.
              </p>
            </div>

            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3.5 space-y-1">
              <span className="font-bold text-[var(--text-main)] flex items-center gap-1.5">
                <DollarSign size={15} className="text-emerald-500" /> Custos & Taxas
              </span>
              <p className="text-[var(--text-muted)] leading-relaxed">
                Cadastro gratuito, sem mensalidade. Pagamento via Carteira ou PIX Fábrica tem <strong>0% de taxa</strong>.
              </p>
            </div>

            <div className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3.5 space-y-1">
              <span className="font-bold text-[var(--text-main)] flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-sky-500" /> Garantia & Transporte
              </span>
              <p className="text-[var(--text-muted)] leading-relaxed">
                Garantia de 90 dias contra defeitos de fabricação. Embalagem reforçada para proteção no transporte.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 mt-4 border-t border-[var(--border-color)] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-500" />
            Embalagem neutra garantida (Blind Shipping)
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onOpenRegister && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRegister('register');
                }}
                className="btn-gold py-2.5 px-5 text-xs font-extrabold flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
              >
                <UserPlus size={15} /> Criar Conta Grátis
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary py-2.5 px-5 text-xs font-bold"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
