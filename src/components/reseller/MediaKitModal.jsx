import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Copy, Check, Image as ImageIcon, FileText, Tag, Barcode, ShieldCheck, Video, Layers, Package, FileCheck, ExternalLink, Plus, Sparkles, Megaphone, Film, Share2, FileSpreadsheet, ShoppingBag, Upload, Maximize2, Lock, UserPlus, LogIn, AlertCircle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ResellerProductImagesModal } from './ResellerProductImagesModal';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { formatBRL, pluralize, formatFactoryStock } from '../../utils/formatters';
import { generateMarketingContent } from '../../lib/smdAssistIa';
import { downloadShopeeMassCreationCSV, saveCustomShopeeTemplate, getCustomShopeeTemplateMeta, clearCustomShopeeTemplate } from '../../lib/shopeeExporter';
import { downloadMarketplaceCSV } from '../../lib/marketplaceExporters';
import { SALES_CHANNELS, calculateRealProfit } from '../../utils/channelPricing';

export const MediaKitModal = ({ product, onClose, onOpenRegister }) => {
  const { showNotification, currentUser } = useStore();
  const isAuthenticated = Boolean(currentUser);
  const [authGateNotice, setAuthGateNotice] = useState(null);

  // Trava a rolagem de fundo enquanto o modal estiver aberto
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);
  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'variations' | 'dimensions' | 'fiscal' | 'photos' | 'marketing'
  const [customTemplateMeta, setCustomTemplateMeta] = useState(() => getCustomShopeeTemplateMeta());
  const [copiedTitle, setCopiedTitle] = useState(false);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [copiedItem, setCopiedItem] = useState(null);
  const [isImagesModalOpen, setIsImagesModalOpen] = useState(false);
  const [marketingData, setMarketingData] = useState(null);
  const [loadingMarketing, setLoadingMarketing] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  if (!product) return null;

  const variations = Array.isArray(product.variations) ? product.variations : [];
  const images = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : [product.image || product.image_url || 'https://images.unsplash.com/photo-1542744094-3a31b272c490?auto=format&fit=crop&w=800&q=80'];

  const dims = product.dimensions || { length: 30, width: 30, height: 10 };

  const handleGenerateMarketing = async () => {
    if (!isAuthenticated) {
      handleProtectedAction('usar a Inteligência Artificial para gerar roteiros e copies');
      return;
    }
    setLoadingMarketing(true);
    try {
      const res = await generateMarketingContent({ product });
      if (res && res.success) {
        setMarketingData(res);
        showNotification('Kit de Marketing gerado com sucesso via Lumen IA!');
      } else {
        showNotification('Erro ao gerar kit de marketing.', 'error');
      }
    } catch (e) {
      showNotification('Erro ao conectar com assistente Lumen.', 'error');
    } finally {
      setLoadingMarketing(false);
    }
  };

  const copyText = (text, keyName, label) => {
    navigator.clipboard.writeText(text);
    setCopiedItem(keyName);
    setTimeout(() => setCopiedItem(null), 2000);
    showNotification(`${label} copiado!`);
  };

  
  const handleProtectedAction = (reason, callback) => {
    if (!isAuthenticated) {
      setAuthGateNotice(reason);
      if (showNotification) {
        showNotification(`🔒 Cadastre-se grátis para ${reason}!`, 'error');
      }
      return;
    }
    if (callback) callback();
  };

  const copyToClipboard = (text, type) => {
    if (!isAuthenticated) {
      handleProtectedAction(type === 'title' ? 'copiar o título otimizado para SEO' : 'copiar a descrição comercial completa');
      return;
    }
    navigator.clipboard.writeText(text);
    if (type === 'title') {
      setCopiedTitle(true);
      setTimeout(() => setCopiedTitle(false), 2000);
      showNotification('Título copiado para a área de transferência!');
    } else {
      setCopiedDesc(true);
      setTimeout(() => setCopiedDesc(false), 2000);
      showNotification('Descrição copiada para a área de transferência!');
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9990] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col p-4 sm:p-6 shadow-2xl relative my-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-3 mb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-bold">
              <Download size={22} />
            </div>
            <div>
              <span className="badge-indigo uppercase tracking-wider text-[10px] mb-1 inline-block">
                FICHA TÉCNICA & KIT DE MÍDIA COMPLETO
              </span>
              <h3 className="text-xl font-bold text-[var(--text-main)] font-['Outfit']">
                {product.title}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xl font-bold p-1"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation Grid - Zero text cut off */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5 sm:gap-2 border-b border-[var(--border-color)] pb-3 mb-4 shrink-0">
          <button
            onClick={() => setActiveTab('general')}
            className={`px-2.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all text-center ${
              activeTab === 'general'
                ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <FileText size={14} className="shrink-0" />
            <span className="truncate">Dados Gerais</span>
          </button>

          <button
            onClick={() => setActiveTab('marketing')}
            className={`px-2.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all text-center ${
              activeTab === 'marketing'
                ? 'bg-purple-600 text-white shadow-md font-extrabold'
                : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20'
            }`}
          >
            <Megaphone size={14} className="shrink-0" />
            <span className="truncate">Marketing IA ⚡</span>
          </button>

          <button
            onClick={() => setActiveTab('variations')}
            className={`px-2.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all text-center ${
              activeTab === 'variations'
                ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Layers size={14} className="shrink-0" />
            <span className="truncate">Variações</span>
            <span className="bg-slate-900/20 text-[10px] px-1.5 py-0.2 rounded-full font-mono shrink-0">
              {variations.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('dimensions')}
            className={`px-2.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all text-center ${
              activeTab === 'dimensions'
                ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Package size={14} className="shrink-0" />
            <span className="truncate">Dimensões</span>
          </button>

          <button
            onClick={() => setActiveTab('fiscal')}
            className={`px-2.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all text-center ${
              activeTab === 'fiscal'
                ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <FileCheck size={14} className="shrink-0" />
            <span className="truncate">Dados Fiscais</span>
          </button>

          <button
            onClick={() => setActiveTab('photos')}
            className={`px-2.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all text-center ${
              activeTab === 'photos'
                ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <ImageIcon size={14} className="shrink-0" />
            <span className="truncate">Fotos HD</span>
            <span className="bg-slate-900/20 text-[10px] px-1.5 py-0.2 rounded-full font-mono shrink-0">
              {images.length}
            </span>
          </button>
        </div>

        {/* Content Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto pr-1">

          {/* TAB 1: DADOS GERAIS & DESCRIÇÃO */}
          {activeTab === 'general' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left Column: Photos Preview & Quick Data */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <ImageIcon size={14} className="text-indigo-500" /> Foto Principal
                </h4>
                
                <div 
                  onClick={() => {
                    setLightboxIndex(0);
                    setLightboxOpen(true);
                  }}
                  className="group relative rounded-xl overflow-hidden border border-[var(--border-color)] shadow-sm bg-slate-100 dark:bg-slate-800 cursor-pointer select-none"
                  title="Clique para ver a foto em tela cheia com alta resolução"
                >
                  <img
                    src={product.image || images[0]}
                    alt={product.title}
                    className="w-full h-44 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  
                  {/* Hover Overlay com Ícone de Expansão */}
                  <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center text-white gap-1 backdrop-blur-[2px]">
                    <div className="w-10 h-10 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
                      <Maximize2 size={20} />
                    </div>
                    <span className="text-[11px] font-extrabold tracking-wide uppercase bg-black/60 px-2.5 py-0.5 rounded-md text-amber-300">
                      Ver em Tela Cheia
                    </span>
                  </div>

                  {/* Badge sutil no canto da foto */}
                  <div className="absolute bottom-2 right-2 bg-slate-900/85 backdrop-blur-md text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 shadow-md pointer-events-none">
                    <Maximize2 size={11} /> Clique p/ ampliar
                  </div>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-3 rounded-xl border border-[var(--border-color)] space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[var(--text-muted)]">
                    <span className="flex items-center gap-1"><Barcode size={13} /> EAN / GTIN:</span>
                    <span className="font-mono font-bold text-[var(--text-main)]">{product.ean || "789981230101"}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--text-muted)]">
                    <span className="flex items-center gap-1"><Tag size={13} /> NCM Fiscal:</span>
                    <span className="font-mono font-bold text-[var(--text-main)]">{product.ncm || "3926.90.90"}</span>
                  </div>
                </div>

                {isAuthenticated && Number(product.wholesalePrice) > 0 && Number(product.suggestedRetailPrice) > 0 && (
                  <div className="bg-[var(--bg-surface-hover)] p-3 rounded-xl border border-[var(--border-color)] space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-1.5">
                      <span className="font-bold text-[var(--text-main)] uppercase text-[10px] tracking-wider">
                        Margem Líquida por Canal
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono">
                        Venda {formatBRL(product.suggestedRetailPrice)}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {['shopee_fge', 'ml_classic', 'ml_premium', 'direct_sale'].map((chId) => {
                        const channel = SALES_CHANNELS[chId];
                        const dre = calculateRealProfit({
                          wholesaleCost: Number(product.wholesalePrice),
                          salePrice: Number(product.suggestedRetailPrice),
                          channelId: chId
                        });
                        return (
                          <div key={chId} className="flex items-center justify-between text-[11px]">
                            <span className="text-[var(--text-muted)] truncate pr-2">{channel.badge}</span>
                            <span className={`font-mono font-bold shrink-0 ${dre.isLoss ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                              {formatBRL(dre.netProfit)} ({dre.netMarginPct.toFixed(1)}%)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Individual Shopee Export Button */}
                <div className="space-y-1.5">
                  <button
                    onClick={async () => {
                      if (!isAuthenticated) {
                        handleProtectedAction('baixar a planilha de cadastro em massa da Shopee');
                        return;
                      }
                      const ok = await downloadShopeeMassCreationCSV([product], 2.2);
                      if (ok) showNotification(`Planilha Shopee (Excel .xlsx) de "${product.title}" baixada com sucesso!`);
                    }}
                    className="w-full btn-orange justify-center text-xs font-bold py-2.5 flex items-center gap-2 shadow-sm"
                    title="Baixar este produto formatado para o Carregamento em Massa da Shopee"
                  >
                    <FileSpreadsheet size={15} /> Baixar Planilha Shopee (Excel .XLSX)
                  </button>

                  <button
                    onClick={async () => {
                      if (!isAuthenticated) {
                        handleProtectedAction('baixar a planilha de cadastro em massa do Mercado Livre');
                        return;
                      }
                      const ok = await downloadMarketplaceCSV('mercadolivre', [product], 2.2);
                      if (ok) showNotification(`Planilha Mercado Livre (.CSV) de "${product.title}" baixada com sucesso!`);
                    }}
                    className="w-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40 rounded-xl justify-center text-xs font-bold py-2.5 flex items-center gap-2 shadow-sm transition active:scale-95"
                    title="Baixar este produto formatado para importação em massa no Mercado Livre"
                  >
                    <FileSpreadsheet size={15} className="text-amber-500" /> Baixar Planilha Mercado Livre (.CSV)
                  </button>

                  {customTemplateMeta ? (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-1.5 text-[11px] flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Check size={13} className="shrink-0" />
                        <span>Modelo Ativo: <strong>Loja #{customTemplateMeta.shopId}</strong> ({customTemplateMeta.channelsCount} fretes)</span>
                      </div>
                      <button
                        onClick={() => {
                          clearCustomShopeeTemplate();
                          setCustomTemplateMeta(null);
                          showNotification('Modelo personalizado removido. Usando modelo padrão.');
                        }}
                        className="text-[10px] text-[var(--text-muted)] hover:text-red-500 underline ml-2 cursor-pointer"
                        title="Remover e usar modelo padrão"
                      >
                        Trocar
                      </button>
                    </div>
                  ) : (
                    <label className="block w-full text-center py-1.5 px-2 rounded-lg border border-dashed border-orange-500/40 hover:border-orange-500 bg-orange-500/5 hover:bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[11px] cursor-pointer transition-colors">
                      <span className="flex items-center justify-center gap-1.5 font-medium">
                        <Upload size={12} /> Sincronizar Modelo da Minha Loja Shopee (.xlsx)
                      </span>
                      <span className="block text-[9px] text-[var(--text-muted)] mt-0.5">
                        Clique em "Baixar modelo" na Shopee e anexe aqui para 100% de compatibilidade
                      </span>
                      <input
                        type="file"
                        accept=".xlsx"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const res = await saveCustomShopeeTemplate(file);
                          if (res.success) {
                            setCustomTemplateMeta(getCustomShopeeTemplateMeta());
                            showNotification(`Modelo da Loja #${res.shopId} sincronizado! Pode baixar a planilha agora.`);
                          } else {
                            showNotification(res.message || 'Erro ao carregar modelo.', 'error');
                          }
                        }}
                      />
                    </label>
                  )}
                </div>

                <button
                  onClick={() => {
                  if (!isAuthenticated) {
                    handleProtectedAction('baixar o pacote de fotos em alta resolução sem marca d\'água');
                    return;
                  }
                  showNotification('Download de fotos em HD iniciado em ZIP!');
                }}
                  className="w-full btn-secondary justify-center text-xs font-bold py-2"
                >
                  <Download size={14} /> Baixar Fotos ({images.length} fotos)
                </button>

                {product.video && (
                  <div className="bg-purple-500/10 p-3 rounded-xl border border-purple-500/30 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5 uppercase text-[10px]">
                        <Video size={14} /> Vídeo Demonstrativo do Produto
                      </span>
                      <a
                        href={product.video}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-purple-600 dark:text-purple-300 font-bold hover:underline flex items-center gap-1"
                      >
                        <ExternalLink size={12} /> Abrir Vídeo
                      </a>
                    </div>
                    <div className="aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center relative">
                      {product.video.includes('youtube.com') || product.video.includes('youtu.be') ? (
                        <iframe
                          src={product.video.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')}
                          title="Vídeo do Produto"
                          className="w-full h-full border-0"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={product.video}
                          controls
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain"
                        >
                          <source src={product.video} type="video/mp4" />
                          Seu navegador não suporta a exibição deste vídeo.
                        </video>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Pre-written Copy for Marketplaces */}
              <div className="md:col-span-2 space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <FileText size={14} className="text-amber-500" /> Textos Prontos para Mercado Livre & Shopee
                </h4>

                {/* Copy Title */}
                <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)] relative">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase">
                      Título Sugerido p/ Anúncio (SEO)
                    </span>
                    <button
                      onClick={() => copyToClipboard(product.mediaKit?.copyTitle || product.title, 'title')}
                      className="text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1 hover:underline"
                    >
                      {copiedTitle ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      {copiedTitle ? "Copiado!" : "Copiar Título"}
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-main)] bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-color)] font-mono">
                    {product.mediaKit?.copyTitle || product.title}
                  </p>
                </div>

                {/* Copy Description */}
                <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)] relative">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase">
                      Descrição Comercial para Cadastro
                    </span>
                    <button
                      onClick={() => copyToClipboard(product.mediaKit?.copyDescription || product.description, 'desc')}
                      className="text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1 hover:underline"
                    >
                      {copiedDesc ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      {copiedDesc ? "Copiado!" : "Copiar Descrição"}
                    </button>
                  </div>
                  <p className="text-xs text-[var(--text-main)] leading-relaxed bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border-color)] whitespace-pre-line">
                    {product.mediaKit?.copyDescription || product.description}
                  </p>
                </div>

                <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <ShieldCheck size={16} className="shrink-0 mt-0.5" />
                  <span>
                    <strong>Garantia de Origem da Fábrica:</strong> Todos os textos e imagens deste Kit de Mídia estão autorizados para você cadastrar no Mercado Livre, Shopee, Amazon e loja própria.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB MARKETING MULTICANAL IA */}
          {activeTab === 'marketing' && (
            !isAuthenticated ? (
              <div className="bg-gradient-to-br from-purple-950/30 to-slate-900 border-2 border-dashed border-purple-500/30 rounded-2xl p-8 text-center space-y-4 my-4 max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center mx-auto border border-purple-500/40">
                  <Sparkles size={28} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-white">Marketing com IA Exclusivo para Parceiros</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    O assistente Lumen IA gera automaticamente ganchos virais, títulos magnéticos de 60 caracteres e roteiros para TikTok/Reels deste produto.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenRegister?.('register');
                  }}
                  className="btn-gold py-2.5 px-6 text-xs font-black inline-flex items-center gap-2 shadow-lg"
                >
                  <UserPlus size={15} /> Cadastre-se Grátis para Desbloquear a IA
                </button>
              </div>
            ) : (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-purple-900/30 via-slate-900 to-indigo-900/30 p-5 rounded-2xl border border-purple-500/30 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center md:text-left">
                  <span className="badge-purple uppercase tracking-wider text-[10px] inline-flex items-center gap-1">
                    <Sparkles size={12} className="text-amber-400" /> GERADOR MULTICANAL LUMEN IA
                  </span>
                  <h4 className="text-base font-bold text-[var(--text-main)]">
                    Kits Prontos para Mercado Livre, Shopee, Instagram & TikTok
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] max-w-xl">
                    Crie títulos otimizados para mecanismos de busca e legendas persuasivas em segundos com a inteligência do Lumen.
                  </p>
                </div>

                <button
                  onClick={handleGenerateMarketing}
                  disabled={loadingMarketing}
                  className="btn-purple py-2.5 px-5 text-xs font-bold shrink-0 shadow-lg flex items-center gap-2"
                >
                  {loadingMarketing ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Lumen Gerando...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} className="text-amber-300" />
                      {marketingData ? 'Gerar Novas Ideias com IA' : 'Gerar Kit de Marketing com IA'}
                    </>
                  )}
                </button>
              </div>

              {loadingMarketing && (
                <div className="p-10 text-center space-y-3 bg-[var(--bg-surface-hover)] rounded-2xl border border-[var(--border-color)]">
                  <div className="w-10 h-10 border-3 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Lumen está criando os títulos SEO, legendas de alto engajamento e o roteiro de vídeo de 15s...
                  </p>
                </div>
              )}

              {!loadingMarketing && marketingData && (
                <div className="space-y-6 animate-fade-in">
                  {/* Títulos para Marketplaces */}
                  <div className="space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                      <Megaphone size={14} className="text-purple-500" /> Títulos Otimizados para Busca (SEO)
                    </h5>

                    <div className="grid grid-cols-1 gap-3 text-xs">
                      {/* Mercado Livre */}
                      <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)] flex items-center justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <span className="text-[10px] font-bold text-yellow-600 dark:text-yellow-400 uppercase block">
                            Mercado Livre (Máx 60 caracteres)
                          </span>
                          <p className="font-mono font-semibold text-[var(--text-main)] text-xs">
                            {marketingData.titleML}
                          </p>
                        </div>
                        <button
                          onClick={() => copyText(marketingData.titleML, 'titleML', 'Título Mercado Livre')}
                          className="btn-secondary py-1.5 px-3 text-[11px] shrink-0 font-bold"
                        >
                          {copiedItem === 'titleML' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                          {copiedItem === 'titleML' ? 'Copiado!' : 'Copiar'}
                        </button>
                      </div>

                      {/* Shopee */}
                      <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)] flex items-center justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase block">
                            Shopee Brasil (Chamativo + Palavras-Chave)
                          </span>
                          <p className="font-mono font-semibold text-[var(--text-main)] text-xs">
                            {marketingData.titleShopee}
                          </p>
                        </div>
                        <button
                          onClick={() => copyText(marketingData.titleShopee, 'titleShopee', 'Título Shopee')}
                          className="btn-secondary py-1.5 px-3 text-[11px] shrink-0 font-bold"
                        >
                          {copiedItem === 'titleShopee' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                          {copiedItem === 'titleShopee' ? 'Copiado!' : 'Copiar'}
                        </button>
                      </div>

                      {/* Amazon */}
                      <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)] flex items-center justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase block">
                            Amazon Brasil (Título Completo)
                          </span>
                          <p className="font-mono font-semibold text-[var(--text-main)] text-xs">
                            {marketingData.titleAmazon}
                          </p>
                        </div>
                        <button
                          onClick={() => copyText(marketingData.titleAmazon, 'titleAmazon', 'Título Amazon')}
                          className="btn-secondary py-1.5 px-3 text-[11px] shrink-0 font-bold"
                        >
                          {copiedItem === 'titleAmazon' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                          {copiedItem === 'titleAmazon' ? 'Copiado!' : 'Copiar'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Legenda para Redes Sociais */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                        <Share2 size={14} className="text-rose-500" /> Legenda para Instagram & TikTok + Hashtags
                      </h5>
                      <button
                        onClick={() => copyText(marketingData.instagramCaption, 'caption', 'Legenda social')}
                        className="text-xs text-purple-600 dark:text-purple-400 font-bold flex items-center gap-1 hover:underline"
                      >
                        {copiedItem === 'caption' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                        {copiedItem === 'caption' ? 'Legenda Copiada!' : 'Copiar Legenda Completa'}
                      </button>
                    </div>
                    <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)] text-xs leading-relaxed text-[var(--text-main)] whitespace-pre-line font-sans">
                      {marketingData.instagramCaption}
                    </div>
                  </div>

                  {/* Roteiro de Vídeo Curto (15s) */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                        <Film size={14} className="text-indigo-500" /> Roteiro de 15 Segundos para Vídeo Curto (Reels / TikTok)
                      </h5>
                      <button
                        onClick={() => copyText(marketingData.videoScript, 'script', 'Roteiro de vídeo')}
                        className="text-xs text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1 hover:underline"
                      >
                        {copiedItem === 'script' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                        {copiedItem === 'script' ? 'Roteiro Copiado!' : 'Copiar Roteiro'}
                      </button>
                    </div>
                    <div className="bg-indigo-950/20 border border-indigo-500/30 p-4 rounded-xl text-xs leading-relaxed text-[var(--text-main)] whitespace-pre-line font-mono">
                      {marketingData.videoScript}
                    </div>
                  </div>
                </div>
              )}

              {!loadingMarketing && !marketingData && (
                <div className="p-8 text-center bg-[var(--bg-surface-hover)] rounded-2xl border border-[var(--border-color)] space-y-3">
                  <Megaphone size={32} className="mx-auto text-purple-500 opacity-60" />
                  <p className="text-xs text-[var(--text-muted)]">
                    Clique no botão acima para gerar os títulos para Mercado Livre/Shopee, legenda social com hashtags e roteiro de vídeo para este produto.
                  </p>
                </div>
              )}
            </div>
          )
        )}

          {/* TAB 2: VARIAÇÕES SHOPEE */}
          {activeTab === 'variations' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <Layers size={14} className="text-amber-500" /> Tabela de Variações ({pluralize(variations.length, 'item cadastrado', 'itens cadastrados')})
                </h4>
              </div>

              {variations.length === 0 ? (
                <div className="p-8 text-center bg-[var(--bg-surface-hover)] rounded-xl border border-[var(--border-color)] text-[var(--text-muted)] text-xs">
                  Este produto possui variação única (sem opções de cor/tamanho cadastradas).
                </div>
              ) : (
                <div className="overflow-x-auto border border-[var(--border-color)] rounded-xl shadow-sm">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-surface-hover)] border-b border-[var(--border-color)] text-[var(--text-muted)] uppercase text-[10px] font-bold">
                        <th className="py-2.5 px-3">Nome da Variação</th>
                        <th className="py-2.5 px-3">SKU Variação</th>
                        <th className="py-2.5 px-3 text-right">Custo Atacado (R$)</th>
                        <th className="py-2.5 px-3 text-right">Sugestão Revenda (R$)</th>
                        <th className="py-2.5 px-3 text-center">Estoque (un)</th>
                        <th className="py-2.5 px-3">GTIN / EAN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-color)]">
                      {variations.map((v, idx) => (
                        <tr key={v.id || idx} className="hover:bg-[var(--bg-surface-hover)] transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">
                            {v.name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">
                            {v.sku || '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-amber-500 font-mono">
                            {formatBRL(parseFloat(v.wholesalePrice) || 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-emerald-500 font-mono">
                            {formatBRL(parseFloat(v.price) || 0)}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold font-mono text-[var(--text-main)]">
                            {formatFactoryStock({ factoryStock: v.stock, leadTimeDays: product.leadTimeDays })}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">
                            {v.gtin || product.ean || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PESOS & DIMENSÕES */}
          {activeTab === 'dimensions' && (
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Package size={14} className="text-indigo-500" /> Especificações Físicas para Frete e Logística
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Peso Bruto (kg)</span>
                  <p className="text-lg font-extrabold text-[var(--text-main)] font-mono">
                    {product.weightKg ?? 0.5} kg
                  </p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Comprimento (cm)</span>
                  <p className="text-lg font-extrabold text-[var(--text-main)] font-mono">
                    {dims.length || 30} cm
                  </p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Largura (cm)</span>
                  <p className="text-lg font-extrabold text-[var(--text-main)] font-mono">
                    {dims.width || 30} cm
                  </p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-4 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Altura (cm)</span>
                  <p className="text-lg font-extrabold text-[var(--text-main)] font-mono">
                    {dims.height || 10} cm
                  </p>
                </div>
              </div>
            </div>
          )}

                    {/* TAB 4: DADOS FISCAIS */}
          {activeTab === 'fiscal' && (
            !isAuthenticated ? (
              <div className="bg-gradient-to-br from-amber-950/30 to-slate-900 border-2 border-dashed border-amber-500/30 rounded-2xl p-8 text-center space-y-4 my-4 max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/40">
                  <FileCheck size={28} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-white">Dados Fiscais & Tributários de Fábrica</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Parâmetros oficiais de NCM, CFOP de Venda à Ordem e EAN/GTIN homologados são disponibilizados apenas para revendedores credenciados.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenRegister?.('register');
                  }}
                  className="btn-gold py-2.5 px-6 text-xs font-black inline-flex items-center gap-2 shadow-lg"
                >
                  <UserPlus size={15} /> Liberar Dados Fiscais com Cadastro Grátis
                </button>
              </div>
            ) : (
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <FileCheck size={14} className="text-amber-500" /> Parâmetros Fiscais e Tributários para Emissão de Nota Fiscal
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">NCM Fiscal</span>
                  <p className="font-extrabold text-[var(--text-main)] font-mono">{product.ncm || '3926.90.90'}</p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">CEST</span>
                  <p className="font-extrabold text-[var(--text-main)] font-mono">{product.cest || 'Não informado'}</p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Unidade de Medida</span>
                  <p className="font-extrabold text-[var(--text-main)]">{product.measureUnit || 'UN (UNIDADE)'}</p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">CFOP Estadual</span>
                  <p className="font-extrabold text-[var(--text-main)] font-mono">{product.cfopSame || '5101'}</p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">CFOP Interestadual</span>
                  <p className="font-extrabold text-[var(--text-main)] font-mono">{product.cfopDiff || '6101'}</p>
                </div>

                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)]">
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Origem do Produto</span>
                  <p className="font-extrabold text-[var(--text-main)]">{product.origin || '0 - Nacional'}</p>
                </div>
              </div>
            </div>
          )
        )}

          {/* TAB 5: FOTOS HD */}
          {activeTab === 'photos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <ImageIcon size={14} className="text-indigo-500" /> Galeria Completa de Fotos HD ({images.length} fotos)
                </h4>
                <button
                  type="button"
                  onClick={() => setIsImagesModalOpen(true)}
                  className="btn-gold py-1.5 px-3 text-xs font-bold flex items-center gap-1 shadow-sm"
                >
                  <Plus size={14} /> Adicionar Fotos ao Catálogo
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {images.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setLightboxIndex(idx);
                      setLightboxOpen(true);
                    }}
                    className="group relative bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl overflow-hidden shadow-sm cursor-pointer select-none"
                    title={`Clique para ver a Foto ${idx + 1} em tela cheia`}
                  >
                    <img
                      src={imgUrl}
                      alt={`Foto ${idx + 1}`}
                      className="w-full h-36 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white font-bold text-xs transition-opacity gap-1.5 backdrop-blur-[1px]">
                      <div className="w-8 h-8 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-md">
                        <Maximize2 size={16} />
                      </div>
                      <span className="text-[11px] font-bold text-amber-300">Ver em Tela Cheia</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Add/Edit Product Images Modal */}
        {isImagesModalOpen && (
          <ResellerProductImagesModal
            product={product}
            onClose={() => setIsImagesModalOpen(false)}
          />
        )}

        {/* Visualizador de Imagens em Tela Cheia (Lightbox HD) */}
        <ImageLightboxModal
          isOpen={lightboxOpen}
          images={images}
          initialIndex={lightboxIndex}
          title={product.title}
          onClose={() => setLightboxOpen(false)}
        />
      </div>
    </div>,
    document.body
  );
};

