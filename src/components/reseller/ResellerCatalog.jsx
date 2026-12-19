import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../../context/StoreContext';
import { normalizeCategoryName } from '../../lib/categoryTranslations';
import heroMoneyImg from '../../assets/hero_male_entrepreneur_money.png';
import { CustomSizeCalculator } from './CustomSizeCalculator';
import { MediaKitModal } from './MediaKitModal';
import { ProfitCalculatorModal } from './ProfitCalculatorModal';
import { ExportCatalogModal } from './ExportCatalogModal';
import { MagicImportModal } from './MagicImportModal';
import { ResellerDashboard } from './ResellerDashboard';
import { ResellerTiersModal } from './ResellerTiersModal';
import { calculateResellerTier } from '../../utils/resellerTiers';
import { VariationSelectionModal } from './VariationSelectionModal';
import { calculateRealProfit } from '../../utils/channelPricing';
import { formatBRL, pluralize } from '../../utils/formatters';
import { 
  Ruler, 
  ShoppingBag, 
  Download, 
  Sparkles, 
  Filter, 
  Check, 
  Factory, 
  Tag, 
  Search, 
  Calculator, 
  FileSpreadsheet, 
  BarChart2, 
  Store, 
  Wand2, 
  Video, 
  Layers, 
  ChevronDown, 
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Lock,
  UserPlus,
  Volume2,
  VolumeX,
  Maximize2,
  ShieldCheck,
  Award
} from 'lucide-react';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { BlindShippingTrustModal } from '../common/BlindShippingTrustModal';

/**
 * Componente de Mídia do Card de Produto com Reprodução Automática de Vídeo ao passar o Mouse
 */
const ProductCardMedia = ({ product, itemsPerRow, isM2, hasVars, productVariations, onOpenMediaKit, onZoomImage }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const videoRef = useRef(null);

  const videoUrl = product.video || product.mediaKit?.video || product.videoUrl;
  const hasVideo = Boolean(videoUrl && typeof videoUrl === 'string' && videoUrl.trim() && !videoError);
  const isYoutube = hasVideo && (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be'));

  const handleMouseEnter = () => {
    setIsHovered(true);
    if (hasVideo && !isYoutube && videoRef.current) {
      videoRef.current.currentTime = 0;
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay silenciado pode exigir interação do usuário em casos raros
        });
      }
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    if (hasVideo && !isYoutube && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const toggleSound = (e) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onOpenMediaKit}
      className={`relative overflow-hidden bg-slate-900 group cursor-pointer select-none ${
        itemsPerRow === 6 ? 'h-36' : itemsPerRow === 4 ? 'h-40' : 'h-52'
      }`}
      title={hasVideo ? "Passe o mouse para ver o vídeo ou clique para abrir o Kit de Mídia" : "Clique para abrir o Kit de Mídia"}
    >
      {/* Imagem Base com Transição Suave */}
      <img
        src={product.image || "https://images.unsplash.com/photo-1542744094-3a31b272c490?auto=format&fit=crop&w=800&q=80"}
        alt={product.title}
        loading="lazy"
        className={`w-full h-full object-cover transition-all duration-500 ${
          isHovered && hasVideo ? 'opacity-0 scale-105' : 'opacity-100 group-hover:scale-105'
        }`}
      />

      {/* Player de Vídeo que roda no lugar da foto ao passar o mouse */}
      {hasVideo && (
        isYoutube ? (
          isHovered ? (
            <iframe
              src={videoUrl.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/') + '?autoplay=1&mute=1&controls=0&loop=1'}
              title={product.title}
              className="absolute inset-0 w-full h-full border-0 pointer-events-none z-10"
              allow="autoplay; encrypted-media"
            />
          ) : null
        ) : (
          <video
            ref={videoRef}
            src={videoUrl}
            muted={isMuted}
            loop
            playsInline
            preload="metadata"
            onError={() => setVideoError(true)}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 pointer-events-none ${
              isHovered ? 'opacity-100 z-10' : 'opacity-0 -z-10'
            }`}
          >
            <source src={videoUrl} type="video/mp4" />
          </video>
        )
      )}

      {/* Sombra / Gradiente sutil quando o vídeo está em reprodução */}
      {isHovered && hasVideo && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 z-10 pointer-events-none transition-opacity duration-300" />
      )}

      {/* Badge de Precificação (Superior Esquerdo) */}
      <div className="absolute top-2 left-2 z-20 pointer-events-none">
        {isM2 ? (
          <span className="badge-gold font-bold text-[10px] shadow-md">
            Sob Medida (m²)
          </span>
        ) : hasVars ? (
          <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider">
            ✨ {pluralize(productVariations.length, 'Variação', 'Variações')}
          </span>
        ) : (
          <span className="badge-emerald font-bold text-[10px] shadow-md">
            Preço Fixo
          </span>
        )}
      </div>

      {/* Badge de Vídeo & Indicador de Reprodução em Tempo Real (Superior Direito) */}
      {hasVideo && (
        <div className="absolute top-2 right-2 z-20 pointer-events-none transition-all">
          {isHovered ? (
            <span className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-[9px] px-2 py-0.5 rounded-full shadow-lg flex items-center gap-1.5 backdrop-blur-md border border-purple-400/40 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              ▶ Reproduzindo Vídeo
            </span>
          ) : (
            <span className="bg-purple-600/90 text-white font-extrabold text-[9px] px-2 py-0.5 rounded-full backdrop-blur-sm shadow flex items-center gap-1">
              <Video size={10} /> Vídeo
            </span>
          )}
        </div>
      )}

      {/* Controle Opcional de Áudio (Inferior Direito) */}
      {isHovered && hasVideo && !isYoutube && (
        <button
          type="button"
          onClick={toggleSound}
          className="absolute bottom-2 right-2 z-20 p-1.5 rounded-full bg-slate-950/80 hover:bg-slate-900 text-white border border-white/20 shadow-md backdrop-blur-sm transition-transform hover:scale-110 cursor-pointer"
          title={isMuted ? "Ativar som" : "Desativar som"}
        >
          {isMuted ? <VolumeX size={12} className="text-slate-300" /> : <Volume2 size={12} className="text-emerald-400" />}
        </button>
      )}

      {/* Botão de Zoom / Tela Cheia Rápido */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onZoomImage?.(product);
        }}
        className="absolute bottom-2 left-2 z-20 p-1.5 rounded-lg bg-slate-950/85 hover:bg-amber-500 text-white hover:text-slate-950 border border-white/20 shadow-lg backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 hover:scale-110 cursor-pointer flex items-center gap-1 text-[10px] font-bold"
        title="Ver foto em tela cheia (Zoom)"
      >
        <Maximize2 size={12} />
        <span className="hidden sm:inline">Zoom</span>
      </button>
    </div>
  );
};

export const ResellerCatalog = ({ onOpenCart, onOpenRegister, onOpenHowItWorks }) => {
  const { 
    products, 
    isInitialLoading,
    addToCart, 
    openMagicImport, 
    itemsPerPage, 
    setItemsPerPage, 
    itemsPerRow, 
    setItemsPerRow, 
    categories: globalCategories,
    currentUser,
    companySettings,
    orders
  } = useStore();

  const isAdmin = currentUser?.role === 'admin' || currentUser?.email?.toLowerCase() === 'geovancalado@gmail.com';
  const displayProducts = (products || [])
    .filter(p => p && (p.status === 'approved' || p.status === 'ativo' || (!p.status && p.inStock)))
    .map(p => ({
      ...p,
      title: p.title || 'Produto sob Medida',
      description: p.description || '',
      category: normalizeCategoryName(p.category || 'Geral')
    }));

  const availableCategories = ['Todos', ...Array.from(new Set(displayProducts.map((p) => p.category).filter(Boolean)))];

  const [resellerViewMode, setResellerViewMode] = useState('catalog'); // 'catalog' or 'dashboard'
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [selectedPricingType, setSelectedPricingType] = useState('all'); // 'all', 'fixed', 'custom_m2'
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [m2Product, setM2Product] = useState(null);
  const [mediaKitProduct, setMediaKitProduct] = useState(null);
  const [profitModalProduct, setProfitModalProduct] = useState(null);
  const [variationProduct, setVariationProduct] = useState(null);
  const [previewProduct, setPreviewProduct] = useState(null);
  const [customPrices, setCustomPrices] = useState({});
  const [isTrustModalOpen, setIsTrustModalOpen] = useState(false);
  const [isTiersModalOpen, setIsTiersModalOpen] = useState(false);

  const userOrdersCount = currentUser && Array.isArray(orders)
    ? orders.filter(o => o.resellerEmail === currentUser.email || o.resellerName?.toLowerCase().includes(currentUser.name?.toLowerCase().split(' ')[0])).length
    : 0;
  const currentTierInfo = calculateResellerTier(userOrdersCount);

  const handleCustomPriceChange = (productId, val) => {
    setCustomPrices((prev) => ({ ...prev, [productId]: val }));
  };

  const DEFAULT_HERO_SETTINGS = {
    enabled: true,
    badge: "FABRICAÇÃO PRÓPRIA B2B • ENVIO EM 24H A 72H",
    title: "Venda Relógios, Quadros e Decoração em MDF Sem Estoque!",
    subtitle: "A fábrica produz sob demanda, embala em caixa neutra e despacha direto para o seu cliente final com a sua etiqueta do Mercado Livre, Shopee ou Amazon.",
    ctaText: "✨ Criar Conta Grátis e Liberar Atacado →",
    bullet1Title: "Zero Estoque",
    bullet1Subtitle: "Só pague após vender",
    bullet2Title: "Envio Cego Neutro",
    bullet2Subtitle: "Sua marca na etiqueta",
    bullet3Title: "Margem de 40% a 150%",
    bullet3Subtitle: "Preços direto de fábrica"
  };

  const rawHero = companySettings?.heroSettings || {};
  const hero = {
    enabled: rawHero.enabled !== undefined ? rawHero.enabled : DEFAULT_HERO_SETTINGS.enabled,
    badge: rawHero.badge || DEFAULT_HERO_SETTINGS.badge,
    title: rawHero.title || DEFAULT_HERO_SETTINGS.title,
    subtitle: rawHero.subtitle || DEFAULT_HERO_SETTINGS.subtitle,
    ctaText: rawHero.ctaText || DEFAULT_HERO_SETTINGS.ctaText,
    bullet1Title: rawHero.bullet1Title || DEFAULT_HERO_SETTINGS.bullet1Title,
    bullet1Subtitle: rawHero.bullet1Subtitle || DEFAULT_HERO_SETTINGS.bullet1Subtitle,
    bullet2Title: rawHero.bullet2Title || DEFAULT_HERO_SETTINGS.bullet2Title,
    bullet2Subtitle: rawHero.bullet2Subtitle || DEFAULT_HERO_SETTINGS.bullet2Subtitle,
    bullet3Title: rawHero.bullet3Title || DEFAULT_HERO_SETTINGS.bullet3Title,
    bullet3Subtitle: rawHero.bullet3Subtitle || DEFAULT_HERO_SETTINGS.bullet3Subtitle
  };

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedPricingType, searchQuery, itemsPerPage]);

  // Filter logic
  const filteredProducts = displayProducts.filter((product) => {
    if (!product) return false;
    const matchesCategory = selectedCategory === 'Todos' || product.category === selectedCategory;
    const matchesPricing = selectedPricingType === 'all' || product.pricingType === selectedPricingType;
    const titleStr = (product.title || '').toLowerCase();
    const descStr = (product.description || '').toLowerCase();
    const q = (searchQuery || '').toLowerCase().trim();
    const matchesSearch = !q || titleStr.includes(q) || descStr.includes(q);
    return matchesCategory && matchesPricing && matchesSearch;
  });

  // Pagination calculation
  const totalItems = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedProducts = filteredProducts.slice(startIndex, startIndex + itemsPerPage);

  const categories = ['Todos', ...(Array.isArray(globalCategories) ? globalCategories : [])];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* High-Converting Renda Extra / Dropshipping B2B Hero Section for Visitors (Editable by Admin) */}
      {!currentUser && hero.enabled && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 p-6 sm:p-8 text-white shadow-2xl border border-amber-500/30">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Content Column */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black uppercase tracking-wider">
                <Sparkles size={15} /> {hero.badge}
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black font-['Outfit'] leading-tight text-white tracking-tight">
                {hero.title}
              </h1>

              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                {hero.subtitle}
              </p>

              {/* Feature Bullet Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/80 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold shrink-0">
                    <Check size={18} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">{hero.bullet1Title}</span>
                    <span className="text-[10px] text-slate-400 block">{hero.bullet1Subtitle}</span>
                  </div>
                </div>

                <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/80 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shrink-0">
                    <Factory size={18} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">{hero.bullet2Title}</span>
                    <span className="text-[10px] text-slate-400 block">{hero.bullet2Subtitle}</span>
                  </div>
                </div>

                <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/80 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold shrink-0">
                    <Tag size={18} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">{hero.bullet3Title}</span>
                    <span className="text-[10px] text-slate-400 block">{hero.bullet3Subtitle}</span>
                  </div>
                </div>
              </div>

              {/* Main Call-To-Action Button */}
              <div className="pt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  onClick={onOpenRegister}
                  className="btn-gold py-3.5 px-8 text-sm sm:text-base font-extrabold shadow-xl flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 scale-100 hover:scale-105 transition-transform"
                >
                  <UserPlus size={20} /> {hero.ctaText}
                </button>

                <span className="text-[11px] text-slate-400 text-center sm:text-left flex items-center justify-center sm:justify-start gap-1">
                  <Check size={14} className="text-emerald-400" /> Cadastro 100% gratuito e instantâneo
                </span>

                <button
                  type="button"
                  onClick={() => setIsTrustModalOpen(true)}
                  className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center justify-center sm:justify-start gap-1 transition underline cursor-pointer"
                >
                  <ShieldCheck size={14} /> Garantia Anti-Quebra & Envio Cego
                </button>

                {onOpenHowItWorks && (
                  <button
                    type="button"
                    onClick={onOpenHowItWorks}
                    className="text-[11px] text-emerald-300 hover:text-emerald-200 font-bold flex items-center justify-center sm:justify-start gap-1 transition underline cursor-pointer"
                  >
                    Como Funciona & Prazos →
                  </button>
                )}

              </div>
            </div>

            {/* Right Column: High-Converting Happy Entrepreneur Image Card */}
            <div className="lg:col-span-5 relative flex items-center justify-center pt-2 lg:pt-0">
              <div className="relative w-full max-w-md aspect-[4/3] rounded-2xl overflow-hidden border-2 border-amber-500/40 shadow-2xl group">
                <img
                  src={heroMoneyImg}
                  alt="Empreendedor de Sucesso com Dinheiro em Mãos SMD Drop"
                  className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = "/hero_male_entrepreneur_money.png";
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>

                {/* Floating Profit Badge */}
                <div className="absolute bottom-3 left-3 right-3 bg-slate-900/90 backdrop-blur-md p-3 rounded-xl border border-amber-500/40 flex items-center justify-between shadow-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 font-extrabold flex items-center justify-center text-lg">
                      💵
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">Lucro Real por Venda</span>
                      <span className="text-[10px] text-amber-300 font-semibold block">Margem Média de 40% a 150%</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                    FÁBRICA B2B
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Onboarding Guiado para Novos Revendedores (Quando logado e ainda sem pedidos) */}
      {currentUser && !isAdmin && userOrdersCount === 0 && (
        <div className="bg-[var(--bg-surface)] border border-amber-500/30 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 block">
                PRIMEIROS PASSOS DO REVENDEDOR
              </span>
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-main)] font-['Outfit']">
                Como fazer sua primeira venda em 4 passos simples
              </h3>
            </div>
            {onOpenHowItWorks && (
              <button
                type="button"
                onClick={onOpenHowItWorks}
                className="btn-secondary text-xs font-bold py-1.5 px-3 shrink-0"
              >
                Ver Tutorial de Etiqueta & Prazos →
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {[
              { step: '1. Escolha & Kit Mídia', desc: 'Abra o Kit Mídia do produto para baixar fotos HD, título SEO e ficha técnica.' },
              { step: '2. Simule o Lucro', desc: 'Clique em Lucro no card para conferir taxas da Shopee/ML e definir seu preço.' },
              { step: '3. Anuncie e Venda', desc: 'Publique na Shopee, Mercado Livre ou WhatsApp sem precisar de estoque.' },
              { step: '4. Anexe a Etiqueta', desc: 'Compre no atacado com a etiqueta PDF/ZPL e acompanhe o rastreio aqui.' }
            ].map((item) => (
              <div key={item.step} className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-xl p-3 space-y-1">
                <span className="font-extrabold text-amber-600 dark:text-amber-400 block">{item.step}</span>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Top Navigation Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-[var(--bg-surface)] p-4 sm:p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
        <div>
          <span className="badge-gold uppercase text-[10px] font-bold tracking-wider mb-1 inline-block">
            CATÁLOGO DIRETO DE FÁBRICA
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-main)] font-['Outfit']">
            {resellerViewMode === 'catalog' ? "Produtos Oficiais para Revenda" : "Painel do Revendedor Autorizado"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Sub-view switcher */}
          <div className="flex items-center bg-[var(--bg-surface-hover)] p-1 rounded-xl border border-[var(--border-color)]">
            <button
              onClick={() => setResellerViewMode('catalog')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                resellerViewMode === 'catalog'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-main)] shadow-sm'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Store size={14} /> Catálogo ({isInitialLoading && displayProducts.length === 0 ? '...' : displayProducts.length})
            </button>
            {currentUser && (
              <button
                onClick={() => setResellerViewMode('dashboard')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  resellerViewMode === 'dashboard'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-main)] shadow-sm'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <BarChart2 size={14} /> Meus Resultados
              </button>
            )}
          </div>

          {/* Gamification Level Badge */}
          {currentUser && (
            <button
              type="button"
              onClick={() => setIsTiersModalOpen(true)}
              className="px-3 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 text-xs font-black flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="Clique para ver seu nível de revendedor e benefícios exclusivos"
            >
              <Award size={14} className="text-amber-500" />
              <span>{currentTierInfo.current.badge}</span>
            </button>
          )}

          {/* Botão Mágico (Solicitar Orçamento / Importar Produto - Visível apenas para Usuários Logados) */}
          {currentUser && (
            <button
              onClick={() => openMagicImport()}
              className="btn-gold text-xs py-2 px-3 flex items-center gap-1.5 font-extrabold shadow-md hover:scale-105 transition-transform"
              title="Enviar Produto para Aprovação ou Orçamento com Botão Mágico"
            >
              <Wand2 size={16} /> ⚡ Botão Mágico
            </button>
          )}

          {currentUser && (
            <button
              onClick={() => setIsExportOpen(true)}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 font-semibold"
            >
              <FileSpreadsheet size={15} className="text-emerald-500" /> Exportar Tabela
            </button>
          )}
        </div>
      </div>

      {/* VIEW 2: RESELLER DASHBOARD */}
      {resellerViewMode === 'dashboard' ? (
        <ResellerDashboard />
      ) : (
        /* VIEW 1: PRODUCT CATALOG GRID */
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="bg-[var(--bg-surface)] p-4 rounded-2xl border border-[var(--border-color)] space-y-3 shadow-sm">
            <div className="flex flex-col md:flex-row items-center justify-between gap-3">
              {/* Search input */}
              <div className="relative w-full md:w-80">
                <Search size={16} className="absolute left-3 top-3 text-[var(--text-muted)]" />
                <input
                  type="text"
                  placeholder="Buscar produto por nome..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input-field pl-9 text-xs py-2"
                />
              </div>

              {/* Pricing Type Filter */}
              <div className="flex items-center gap-1 bg-[var(--bg-surface-hover)] p-1 rounded-xl border border-[var(--border-color)] shrink-0">
                <button
                  onClick={() => setSelectedPricingType('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedPricingType === 'all'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-main)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Todos ({displayProducts.length})
                </button>
                <button
                  onClick={() => setSelectedPricingType('fixed')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedPricingType === 'fixed'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-main)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Preço Fixo
                </button>
                <button
                  onClick={() => setSelectedPricingType('custom_m2')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedPricingType === 'custom_m2'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-main)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Sob Medida (Orçamento)
                </button>
              </div>
            </div>

            {/* Category Pills (Clean Wrap - Visible ONLY when categories exist) */}
            {availableCategories.length > 1 && (
              <div className="border-t border-[var(--border-color)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {availableCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                        selectedCategory === cat
                          ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-900 shadow'
                          : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-color)]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Catalog Grid (Dynamic Column Count) */}
          {isInitialLoading && displayProducts.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 my-6">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="glass-panel overflow-hidden animate-pulse">
                  <div className="aspect-square bg-[var(--bg-surface-hover)]" />
                  <div className="p-3.5 space-y-2.5">
                    <div className="h-3 w-20 bg-[var(--bg-surface-hover)] rounded" />
                    <div className="h-4 w-full bg-[var(--bg-surface-hover)] rounded" />
                    <div className="h-16 w-full bg-[var(--bg-surface-hover)] rounded-xl" />
                    <div className="h-8 w-full bg-[var(--bg-surface-hover)] rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayProducts.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-12 text-center space-y-4 my-6 shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto text-3xl font-bold shadow-inner">
                📦
              </div>
              <h3 className="text-xl font-extrabold text-[var(--text-main)] font-['Outfit']">
                {isAdmin ? 'Nenhum produto publicado no catálogo' : 'Catálogo em atualização'}
              </h3>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
                {isAdmin
                  ? 'Publique itens aprovados ou utilize o Botão Mágico para adicionar novos produtos ao catálogo.'
                  : 'Novos produtos estão sendo preparados pela nossa fábrica. Crie sua conta grátis para receber acesso imediato ao atacado.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {isAdmin ? (
                  <button
                    onClick={() => openMagicImport()}
                    className="btn-gold py-2.5 px-5 text-xs font-bold shadow-md flex items-center gap-1.5"
                  >
                    <Wand2 size={16} /> ⚡ Cadastrar Produto
                  </button>
                ) : (
                  <button
                    onClick={onOpenRegister}
                    className="btn-gold py-2.5 px-5 text-xs font-bold shadow-md flex items-center gap-1.5"
                  >
                    <UserPlus size={16} /> ✨ Criar Conta Grátis →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className={`grid ${
              itemsPerRow === 3 
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6' 
                : itemsPerRow === 4 
                ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4' 
                : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4'
            }`}>
              {paginatedProducts.map((product) => {
                const isM2 = product.pricingType === 'custom_m2';
                const productVariations = Array.isArray(product.variations) && product.variations.length > 0
                  ? product.variations
                  : (typeof product.variations === 'string' && product.variations.trim().startsWith('[')
                      ? (() => { try { const p = JSON.parse(product.variations); return Array.isArray(p) ? p : []; } catch(e) { return []; } })()
                      : []);
                
                const hasVars = productVariations.length > 0;
                const wholesalePrices = hasVars 
                  ? productVariations.map(v => Number(v.wholesalePrice ?? v.price * 0.45 ?? 0)).filter(v => v > 0)
                  : [];
                
                const minW = wholesalePrices.length > 0 ? Math.min(...wholesalePrices) : (product.wholesalePrice || 0);
                const maxW = wholesalePrices.length > 0 ? Math.max(...wholesalePrices) : (product.wholesalePrice || 0);

                return (
                  <div
                    key={product.id}
                    className="glass-panel group overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    {/* Card Image/Video Banner com Reprodução ao Passar o Mouse */}
                    <ProductCardMedia
                      product={product}
                      itemsPerRow={itemsPerRow}
                      isM2={isM2}
                      hasVars={hasVars}
                      productVariations={productVariations}
                      onOpenMediaKit={() => setMediaKitProduct(product)}
                      onZoomImage={(prod) => setPreviewProduct(prod)}
                    />

                    {/* Content Body (Ultra-Clean & Compact Layout) */}
                    <div className="flex flex-col justify-between flex-1 p-3.5 space-y-2.5">
                      <div>
                        <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block truncate">
                          {product.category}
                        </span>
                        <h3 className="font-bold text-[var(--text-main)] font-['Outfit'] text-xs sm:text-sm line-clamp-1 mt-0.5" title={product.title}>
                          {product.title}
                        </h3>
                      </div>

                      {/* Pricing Block */}
                      <div className="bg-[var(--bg-surface-hover)] p-2.5 rounded-xl border border-[var(--border-color)] space-y-2 text-xs">
                        {currentUser ? (
                          /* LOGGED IN RESELLER VIEW */
                          isM2 ? (
                            <div className="space-y-1 text-center py-0.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[var(--text-muted)] font-medium">Orçamento:</span>
                                <span className="font-extrabold text-amber-500 font-['Outfit'] text-[11px]">
                                  Sob Medida
                                </span>
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-color)] truncate">
                                Preço avaliado pelo CNC da fábrica
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {/* Atacado Line */}
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-[var(--text-muted)] uppercase text-[10px]">Atacado:</span>
                                <span className="font-extrabold text-[var(--text-main)] font-['Outfit'] text-xs">
                                  {hasVars
                                    ? (minW === maxW ? formatBRL(minW) : `${formatBRL(minW)} ~ ${formatBRL(maxW)}`)
                                    : formatBRL(product.wholesalePrice)}
                                </span>
                              </div>

                              {/* Sua Venda Field */}
                              {hasVars ? (
                                <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border-color)]">
                                  <span className="text-[10px] font-bold text-[var(--text-main)] whitespace-nowrap">Modelos:</span>
                                  <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 truncate">
                                    ✨ {pluralize(productVariations.length, 'opção', 'opções')} p/ escolher
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border-color)]">
                                  <button
                                    type="button"
                                    onClick={() => setProfitModalProduct(product)}
                                    className="text-[10px] font-bold text-[var(--text-main)] hover:text-amber-500 flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer group/calc"
                                    title="Calcular Margem Real por Canal (Mercado Livre, Shopee, Venda Direta)"
                                  >
                                    <Calculator size={11} className="text-amber-500 group-hover/calc:scale-110 transition-transform" />
                                    <span className="underline decoration-dotted underline-offset-2">Sua Venda:</span>
                                  </button>
                                  <div className="relative w-20 shrink-0">
                                    <span className="absolute left-1.5 top-0.5 text-[9px] font-bold text-[var(--text-muted)]">R$</span>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min={product.wholesalePrice}
                                      value={customPrices[product.id] !== undefined ? customPrices[product.id] : product.suggestedRetailPrice}
                                      onChange={(e) => handleCustomPriceChange(product.id, Number(e.target.value))}
                                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-md py-0.5 pl-5 pr-1 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 text-right focus:outline-none focus:border-amber-500 shadow-inner"
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Lucro Líquido Real na Cara do Gol */}
                              {(() => {
                                const userSellPrice = customPrices[product.id] !== undefined 
                                  ? Number(customPrices[product.id]) 
                                  : Number(product.suggestedRetailPrice || minW * 2);
                                const wholesaleForCalc = minW || Number(product.wholesalePrice || 0);
                                if (wholesaleForCalc <= 0 || userSellPrice <= wholesaleForCalc) return null;
                                const profitCalc = calculateRealProfit({
                                  wholesaleCost: wholesaleForCalc,
                                  salePrice: userSellPrice,
                                  channelId: 'shopee_fge'
                                });
                                if (!profitCalc || profitCalc.netProfit <= 0) return null;
                                return (
                                  <div
                                    onClick={() => setProfitModalProduct(product)}
                                    className="mt-1 px-2 py-1 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 border border-emerald-500/30 hover:border-emerald-500/60 rounded-lg flex items-center justify-between text-[10px] cursor-pointer transition shadow-sm group/profit"
                                    title="Simulação líquida oficial Shopee/ML. Clique para abrir calculadora detalhada."
                                  >
                                    <div className="flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                                      <Sparkles size={11} className="text-amber-500 group-hover/profit:rotate-12 transition-transform" />
                                      <span>Lucro Líquido:</span>
                                    </div>
                                    <div className="font-black text-emerald-700 dark:text-emerald-300 font-mono">
                                      +{formatBRL(profitCalc.netProfit)}
                                      <span className="text-[9px] font-semibold text-emerald-600/80 dark:text-emerald-400/80 ml-1">
                                        ({profitCalc.netMarginPct.toFixed(0)}%)
                                      </span>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          )
                        ) : (
                          /* UNAUTHENTICATED VISITOR VIEW */
                          <div className="space-y-1 text-center py-0.5">
                            <span className="text-[10px] font-bold text-[var(--text-muted)] block truncate">
                              {isM2 ? 'Projeto Sob Medida Laser' : `Sugestão Varejo: ${formatBRL(product.suggestedRetailPrice)}`}
                            </span>
                            <span className="text-[10px] font-extrabold text-amber-500 block">
                              🔒 Atacado Reservado
                            </span>
                            <div className="mt-1 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-[9px] font-bold text-emerald-500 text-center">
                              💰 Lucro Médio de 40% a 60% p/ Revenda
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons Row */}
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          onClick={() => setMediaKitProduct(product)}
                          className="btn-secondary py-1.5 px-2 text-[11px] font-bold flex-1 flex items-center justify-center gap-1 truncate"
                          title="Ver Fotos HD, Vídeo e Kit Mídia"
                        >
                          <Download size={13} className="shrink-0 text-amber-500" />
                          <span className="truncate">Kit Mídia</span>
                        </button>

                        {!isM2 && currentUser && (
                          <button
                            type="button"
                            onClick={() => setProfitModalProduct(product)}
                            className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30 py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all"
                            title="Calcular Margem Real por Canal (Mercado Livre, Shopee, Venda Direta)"
                          >
                            <Calculator size={13} className="shrink-0" />
                            <span className="hidden sm:inline">Lucro</span>
                          </button>
                        )}

                        {currentUser ? (
                          isM2 ? (
                            <button
                              onClick={() => setM2Product(product)}
                              className="btn-gold py-1.5 px-2 text-[11px] font-extrabold flex-1 flex items-center justify-center gap-1 truncate shadow-md"
                            >
                              <Ruler size={13} className="shrink-0" />
                              <span className="truncate">Orçar sob Medida</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                if (hasVars) {
                                  setVariationProduct(product);
                                } else {
                                  addToCart({ 
                                    ...product, 
                                    quantity: 1,
                                    unitWholesalePrice: Number(product.wholesalePrice || 0),
                                    wholesalePrice: Number(product.wholesalePrice || 0),
                                    suggestedRetailPrice: Number(product.suggestedRetailPrice || 0),
                                    customSellingPrice: customPrices[product.id] || product.suggestedRetailPrice 
                                  });
                                }
                              }}
                              className="btn-gold py-1.5 px-2 text-[11px] font-extrabold flex-1 flex items-center justify-center gap-1 truncate shadow-md"
                            >
                              <ShoppingBag size={13} className="shrink-0" />
                              <span className="truncate">{hasVars ? 'Escolher Opção' : 'Comprar'}</span>
                            </button>
                          )
                        ) : (
                          <button
                            onClick={onOpenRegister}
                            className="btn-gold py-1.5 px-2 text-[10px] font-extrabold flex-1 flex items-center justify-center gap-1 truncate shadow-md"
                          >
                            <Lock size={12} className="shrink-0" />
                            <span className="truncate">Atacado</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Bar Footer */}
          {totalItems > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[var(--bg-surface)] p-4 rounded-2xl border border-[var(--border-color)] shadow-sm mt-6">
              {/* Counter and Items Per Page selector */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                <span>
                  Mostrando <strong className="text-[var(--text-main)] font-bold">{startIndex + 1}</strong> a{' '}
                  <strong className="text-[var(--text-main)] font-bold">
                    {Math.min(startIndex + itemsPerPage, totalItems)}
                  </strong>{' '}
                  de <strong className="text-[var(--text-main)] font-bold">{totalItems}</strong> produtos
                </span>

                <div className="flex items-center gap-1.5 ml-0 sm:ml-2 pl-0 sm:pl-3 sm:border-l border-[var(--border-color)]">
                  <label htmlFor="itemsPerPageSelect" className="whitespace-nowrap font-medium">Exibir por página:</label>
                  <select
                    id="itemsPerPageSelect"
                    value={itemsPerPage}
                    onChange={(e) => setItemsPerPage(Number(e.target.value))}
                    className="bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] rounded-lg text-xs font-bold py-1 px-2 focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value={8}>8</option>
                    <option value={12}>12</option>
                    <option value={24}>24</option>
                    <option value={48}>48</option>
                    <option value={96}>96</option>
                  </select>
                </div>
              </div>

              {/* Page buttons */}
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className={`p-2 rounded-xl text-xs font-bold flex items-center gap-1 transition-all ${
                      currentPage === 1
                        ? 'opacity-40 cursor-not-allowed text-[var(--text-muted)]'
                        : 'bg-[var(--bg-surface-hover)] text-[var(--text-main)] hover:bg-amber-500/20 hover:text-amber-500 border border-[var(--border-color)]'
                    }`}
                    title="Página Anterior"
                  >
                    <ChevronLeft size={16} />
                    <span className="hidden sm:inline">Anterior</span>
                  </button>

                  <div className="flex items-center gap-1 max-w-[240px] overflow-x-auto py-1 scrollbar-none">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`w-8 h-8 rounded-xl text-xs font-extrabold flex items-center justify-center transition-all ${
                          currentPage === page
                            ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 shadow-md scale-105'
                            : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-color)]'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className={`p-2 rounded-xl text-xs font-bold flex items-center gap-1 transition-all ${
                      currentPage === totalPages
                        ? 'opacity-40 cursor-not-allowed text-[var(--text-muted)]'
                        : 'bg-[var(--bg-surface-hover)] text-[var(--text-main)] hover:bg-amber-500/20 hover:text-amber-500 border border-[var(--border-color)]'
                    }`}
                    title="Próxima Página"
                  >
                    <span className="hidden sm:inline">Próxima</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {variationProduct && (
        <VariationSelectionModal
          product={variationProduct}
          onClose={() => setVariationProduct(null)}
        />
      )}

      {m2Product && (
        <CustomSizeCalculator
          product={m2Product}
          onClose={() => setM2Product(null)}
        />
      )}

      {mediaKitProduct && (
        <MediaKitModal
          product={mediaKitProduct}
          onClose={() => setMediaKitProduct(null)}
          onOpenRegister={onOpenRegister}
        />
      )}

      {profitModalProduct && (
        <ProfitCalculatorModal
          product={profitModalProduct}
          isOpen={Boolean(profitModalProduct)}
          onClose={() => setProfitModalProduct(null)}
          onApplyPrice={(prodId, price) => handleCustomPriceChange(prodId, price)}
        />
      )}

      {isExportOpen && (
        <ExportCatalogModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
        />
      )}

      {/* Visualizador de Imagem em Tela Cheia no Catálogo */}
      {previewProduct && (
        <ImageLightboxModal
          isOpen={Boolean(previewProduct)}
          images={previewProduct.images?.length ? previewProduct.images : [previewProduct.image]}
          initialIndex={0}
          title={previewProduct.title}
          onClose={() => setPreviewProduct(null)}
        />
      )}

      {/* Modal de Níveis e Gamificação do Revendedor */}
      <ResellerTiersModal
        isOpen={isTiersModalOpen}
        onClose={() => setIsTiersModalOpen(false)}
        orderCount={userOrdersCount}
      />
    </div>
  );
};
