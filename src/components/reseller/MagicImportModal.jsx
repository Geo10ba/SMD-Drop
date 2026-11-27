import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useStore, resolveSmartFiscalDetails } from '../../context/StoreContext';
import { Wand2, Copy, Check, Sparkles, FileText, Video, MessageSquare, Loader2, FileEdit, Trash2, Maximize2, Star, Eye } from 'lucide-react';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { generateProductDescriptionAndNcm } from '../../lib/smdAssistIa';
import { convertMarketplaceImageToHdShopee } from '../../utils/imageUrlCleaner';
import { cleanProductTitle } from '../../utils/productTitleOptimizer';
import { ImageUploadDropzone } from '../common/ImageUploadDropzone';

export const MagicImportModal = ({ isOpen, onClose, initialData }) => {
  const { currentUser, viewMode, addProduct, suggestProductByReseller, categories, addCategory, showNotification } = useStore();

  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const handleOpenLightbox = (index = 0) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const handleRemoveImage = (indexToRemove, e) => {
    if (e && e.stopPropagation) e.stopPropagation();

    const currentImages = Array.isArray(form.images) && form.images.length > 0
      ? form.images
      : (form.image ? [form.image] : []);

    if (currentImages.length <= 1) {
      showNotification('O anúncio deve possuir pelo menos 1 foto.', 'error');
      return;
    }

    const targetUrl = currentImages[indexToRemove];
    const updatedImages = currentImages.filter((_, idx) => idx !== indexToRemove);

    setForm((prev) => ({
      ...prev,
      images: updatedImages,
      image: prev.image === targetUrl ? (updatedImages[0] || '') : prev.image
    }));

    if (lightboxOpen) {
      if (updatedImages.length === 0) {
        setLightboxOpen(false);
      } else if (lightboxIndex >= updatedImages.length) {
        setLightboxIndex(Math.max(0, updatedImages.length - 1));
      }
    }

    showNotification(`Foto #${indexToRemove + 1} removida da galeria.`, 'info');
  };

  const handleSetAsCover = (index, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const currentImages = [...(form.images || [])];
    if (index <= 0 || index >= currentImages.length) return;
    const [selected] = currentImages.splice(index, 1);
    const reordered = [selected, ...currentImages];
    setForm((prev) => ({
      ...prev,
      images: reordered,
      image: selected
    }));
    showNotification('Foto definida como a Capa do anúncio (#1)!', 'gold');
  };

  // Extracted Product Form (Initialized from initialData synchronously)
  const [form, setForm] = useState(() => {
    const initImgs = Array.isArray(initialData?.images) && initialData.images.length > 0
      ? initialData.images
      : (initialData?.image ? [initialData.image] : []);

    const raw = {
      title: cleanProductTitle(initialData?.title || ''),
      description: initialData?.description || '',
      image: initImgs[0] || initialData?.image || '',
      images: initImgs,
      video: initialData?.video || '',
      category: categories[0] || 'Logomarcas & Letreiros',
      pricingType: 'fixed',
      wholesalePrice: initialData?.wholesalePrice || 50,
      suggestedRetailPrice: initialData?.suggestedRetailPrice || 120,
      resellerNotes: initialData?.resellerNotes || '',
      ncm: initialData?.ncm || '',
      cest: initialData?.cest || '',
      measureUnit: initialData?.measureUnit || '',
      cfopSame: initialData?.cfopSame || '5101',
      cfopDiff: initialData?.cfopDiff || '6101',
      csosn: initialData?.csosn || '102 - Tributada pelo Simples Nacional sem permissão de crédito',
      origin: initialData?.origin || '0 - Nacional, exceto as indicadas nos códigos 3, 4, 5 e 8',
      weightKg: initialData?.weightKg || 0.5,
      dimensions: initialData?.dimensions || { length: 30, width: 30, height: 10 }
    };
    const fiscal = resolveSmartFiscalDetails(raw);
    return { ...raw, ...fiscal };
  });

  // Sync initialData passed from StoreContext when updated
  useEffect(() => {
    if (initialData && initialData.title) {
      setForm((prev) => {
        const incomingImgs = Array.isArray(initialData.images) && initialData.images.length > 0
          ? initialData.images
          : (initialData.image ? [initialData.image] : prev.images || []);

        const raw = {
          ...prev,
          title: cleanProductTitle(initialData.title || prev.title),
          description: initialData.description || prev.description,
          image: incomingImgs[0] || initialData.image || prev.image,
          images: incomingImgs,
          video: initialData.video || prev.video,
          suggestedRetailPrice: initialData.suggestedRetailPrice || prev.suggestedRetailPrice,
          wholesalePrice: initialData.wholesalePrice || prev.wholesalePrice,
          resellerNotes: initialData.resellerNotes || prev.resellerNotes,
          ncm: initialData.ncm || prev.ncm
        };
        const fiscal = resolveSmartFiscalDetails(raw);
        return { ...raw, ...fiscal };
      });
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const isAdmin = currentUser?.role === 'admin' || viewMode === 'factory';

  // Multi-Image & HD Quality Enhanced Bookmarklet JS Code
  const targetOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const bookmarkletCode = `javascript:(function(){try{var g=function(p){var m=document.querySelector('meta[property="'+p+'"]')||document.querySelector('meta[name="'+p+'"]');return m?m.content:''};var t=g('og:title')||(document.querySelector('h1')&&document.querySelector('h1').innerText)||document.title;var getDesc=function(){var og=g('og:description')||g('twitter:description')||g('description');if(og&&og.trim().length>10)return og.trim();var sel=['.ui-pdp-description__content','.ui-pdp-description','#description','#productDescription','#feature-bullets','._2uL-YH','.product-detail','[class*="description"]'];for(var i=0;i<sel.length;i++){var el=document.querySelector(sel[i]);if(el&&el.innerText&&el.innerText.trim().length>10){return el.innerText.trim()}}return''};var d=getDesc();var getImgs=function(){var list=[];var add=function(u){if(!u||typeof u!=='string')return;u=u.trim();if(!u.startsWith('http'))return;if(/sprite|logo|avatar|icon|badge|rating|pixel|button|loading|gif/i.test(u))return;if(u.includes('etsystatic.com')){u=u.replace(/\\/il_\\d+x[N\\d]+\\./i,'/il_1080xN.').replace(/\\/il_\\d+x\\d+\\./i,'/il_1080xN.')}if(u.includes('shopee')||u.includes('susercontent')){u=u.replace(/_tn(\\.jpg|\\.webp)?$/i,'_1080x1080').replace(/_\\d+x\\d+(\\.jpg|\\.webp)?$/i,'_1080x1080')}if(u.includes('mlstatic.com')){u=u.replace(/-[I|V|O|E|C|D]\\.(jpg|webp)/i,'-O.jpg')}if(u.includes('amazon.com')||u.includes('media-amazon')){u=u.replace(/\\._AC_S[A-Z0-9_,]+\\._/i,'._AC_SL1500_.')}if(u.includes('kwcdn.com')||u.includes('temu.com')){u=u.replace(/_\\d+x\\d+\\./i,'_1000x1000.').replace(/\\/w\\/\\d+/i,'/w/1000').replace(/\\/q\\/\\d+/i,'/q/90').replace(/\\/format\\/(avif|webp)/i,'/format/jpeg')}if(list.indexOf(u)===-1&&list.length<10){list.push(u)}};var og=g('og:image');if(og)add(og);var sel=['ul.carousel-pane-list li img','.carousel-pane-list img','img[src*="etsystatic.com"]','.ui-pdp-gallery__figure img','.ui-pdp-gallery__thumbnail img','img.ui-pdp-image','div[style*="background-image"]','img[src*="susercontent.com"]','img[src*="cf.shopee"]','#altImages img','#landingImage','img[src*="media-amazon.com"]','.image-view-item img','img[src*="kwcdn.com"]','[class*="thumb"] img','[class*="gallery"] img','[class*="slider"] img'];for(var k=0;k<sel.length;k++){var els=document.querySelectorAll(sel[k]);for(var j=0;j<els.length;j++){var el=els[j];var src=el.getAttribute('data-zoom-image')||el.getAttribute('data-large-img')||el.getAttribute('data-src')||el.src;if(!src&&el.style&&el.style.backgroundImage){var bgm=el.style.backgroundImage.match(/url\\(['"]?(.*?)['"]?\\)/);if(bgm)src=bgm[1]}if(src)add(src)}}if(list.length<3){var allImgs=document.querySelectorAll('img');for(var m=0;m<allImgs.length;m++){var imgEl=allImgs[m];if(imgEl.naturalWidth>=150||imgEl.width>=150||(imgEl.src&&imgEl.src.includes('http'))){add(imgEl.src)}}}return list};var imgs=getImgs();var i=imgs[0]||'';var getVid=function(){var ogv=g('og:video')||g('og:video:url')||g('og:video:secure_url');if(ogv)return ogv;var vEl=document.querySelector('video source[src]')||document.querySelector('video[src]');if(vEl&&(vEl.src||vEl.getAttribute('src')))return vEl.src||vEl.getAttribute('src');var ifr=document.querySelector('iframe[src*="youtube.com"], iframe[src*="youtu.be"], iframe[src*="vimeo"]');if(ifr&&ifr.src)return ifr.src;return''};var v=getVid();var pe=Array.from(document.querySelectorAll('*')).find(function(el){return el.children.length<3&&el.innerText&&/R\\$\\s?\\d/.test(el.innerText)});var p='';if(pe){var mm=pe.innerText.match(/R\\$\\s?([\\d\\.]+,\\d{2}|[\\d\\.]+)/);if(mm)p=mm[1].replace(/\\./g,'').replace(',','.')}var u=window.location.href;var pl='outro';if(/shopee\\./i.test(u))pl='shopee';else if(/mercadoli/i.test(u))pl='mercadolivre';else if(/amazon\\./i.test(u))pl='amazon';else if(/temu\\./i.test(u))pl='temu';var ct=t.replace(/\\s*[\\|\\-]\\s*(Shopee|Mercado Livre|Amazon|Temu).*$/i,'').trim();var url='${targetOrigin}?auto=1&magic=1&title='+encodeURIComponent(ct)+'&desc='+encodeURIComponent(d)+'&price='+encodeURIComponent(p)+'&img='+encodeURIComponent(i)+'&imgs='+encodeURIComponent(imgs.join('|||'))+'&video='+encodeURIComponent(v)+'&url='+encodeURIComponent(u)+'&platform='+pl;alert('⚡ Capturando Produto, '+imgs.length+' Fotos HD e Vídeo...');var w=window.open(url,'_blank');if(!w)window.location.href=url}catch(e){alert('Erro ao capturar: '+e.message)}})();`;

  const handleCopyBookmarklet = () => {
    navigator.clipboard.writeText(bookmarkletCode);
    setCopiedBookmarklet(true);
    setTimeout(() => setCopiedBookmarklet(false), 2500);
    showNotification('Código do Botão Mágico copiado! Cole no favorito (Ctrl+D).');
  };

  // AI Description & NCM Generator Assistant via Groq/9Router
  const handleGenerateAiDescription = async () => {
    if (!form.title) {
      showNotification('Digite o título primeiro para gerar com a IA.', 'error');
      return;
    }

    setIsGeneratingAi(true);
    showNotification('🤖 Lumen IA gerando descrição comercial & dados fiscais NFe...', 'info');

    try {
      const res = await generateProductDescriptionAndNcm({
        title: form.title,
        category: form.category,
        description: form.description,
        ncm: form.ncm,
        pricingType: form.pricingType
      });

      if (res && res.description) {
        setForm((prev) => ({
          ...prev,
          description: res.description,
          ncm: res.ncm || prev.ncm,
          cest: res.cest || prev.cest,
          measureUnit: res.measureUnit || prev.measureUnit,
          cfopSame: res.cfopSame || prev.cfopSame,
          cfopDiff: res.cfopDiff || prev.cfopDiff,
          csosn: res.csosn || prev.csosn,
          origin: res.origin || prev.origin
        }));
        showNotification(`✨ Descrição comercial & Dados Fiscais NFe (NCM ${res.ncm}, CEST ${res.cest}) gerados com sucesso por IA!`);
      }
    } catch (err) {
      console.error('Erro na IA:', err);
      showNotification('Erro ao conectar com a IA, tente novamente.', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleSaveProduct = (e, statusOverride = 'approved') => {
    if (e && e.preventDefault) e.preventDefault();
    if (!form.title) return;

    const isDraft = statusOverride === 'draft';
    const fiscal = resolveSmartFiscalDetails(form);
    const finalImgs = (Array.isArray(form.images) && form.images.length > 0
      ? form.images
      : (form.image ? [form.image] : [])).map(convertMarketplaceImageToHdShopee).filter(Boolean);

    const payload = {
      title: form.title,
      category: form.category,
      pricingType: form.pricingType,
      wholesalePrice: Number(form.wholesalePrice),
      suggestedRetailPrice: Number(form.suggestedRetailPrice),
      factoryStock: 100,
      pricePerM2: Number(form.wholesalePrice),
      suggestedPricePerM2: Number(form.suggestedRetailPrice),
      description: form.description || `Produto ${form.title} fabricado com qualidade fabril.`,
      image: convertMarketplaceImageToHdShopee(finalImgs[0] || form.image || "https://images.unsplash.com/photo-1542744094-3a31b272c490?auto=format&fit=crop&w=800&q=80"),
      images: finalImgs,
      video: form.video || "",
      resellerNotes: form.resellerNotes || "",
      status: isDraft ? 'draft' : (isAdmin ? 'approved' : 'pending'),
      inStock: !isDraft,
      ...fiscal
    };

    if (isAdmin) {
      addProduct(payload);
    } else {
      suggestProductByReseller(payload);
    }

    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9990] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col p-5 sm:p-6 shadow-2xl relative animate-fade-in my-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <Wand2 size={22} />
            </div>
            <div>
              <span className="badge-gold uppercase tracking-wider text-[10px] mb-1 inline-block">
                TECNOLOGIA BOTÃO MÁGICO (PROMOFLOW)
              </span>
              <h3 className="text-xl font-bold text-[var(--text-main)] font-['Outfit']">
                Cadastrar Produto Rápido
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xl font-bold p-1">
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 space-y-4 text-xs">
          {/* Bookmarklet Setup Section */}
          <div className="bg-gradient-to-br from-slate-900 to-amber-950 text-white p-5 rounded-2xl space-y-4 shadow-inner">
            <div className="flex items-center gap-2">
              <Wand2 size={18} className="text-amber-400" />
              <h4 className="font-bold text-sm">Botão Mágico nos Favoritos do Navegador</h4>
            </div>

            <p className="text-slate-300 text-xs leading-relaxed">
              Arraste o botão abaixo para a sua <strong>barra de favoritos</strong>. Depois, em qualquer página de produto da Shopee/Mercado Livre/Amazon, clique nele e o formulário abrirá já preenchido com <strong>Foto HD, Título, Preço, Descrição E Vídeo</strong>.
            </p>

            <div className="flex flex-col items-center gap-3 p-4 rounded-xl border-2 border-dashed border-amber-500/40 bg-slate-800/60">
              <div
                dangerouslySetInnerHTML={{
                  __html: `<a href="${bookmarkletCode.replace(/"/g, "&quot;")}" onclick="event.preventDefault()" draggable="true" title="Arraste-me para a barra de favoritos" class="cursor-move inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-900 font-extrabold rounded-lg shadow-lg hover:scale-105 transition-transform select-none">⚡ Capturar Produto & Vídeo</a>`
                }}
              />
              <p className="text-xs text-slate-400 text-center">
                👆 Clique e <strong>arraste</strong> para a barra de favoritos do navegador (Ctrl+Shift+B se oculta).
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-700">
              <p className="font-bold text-xs text-slate-200">Não consegue arrastar? Criar manualmente:</p>
              <ol className="list-decimal pl-5 space-y-1 text-slate-400 text-[11px]">
                <li>Pressione <strong>Ctrl+D</strong> no seu navegador para criar um favorito.</li>
                <li>Nome: <strong>"⚡ Capturar Produto"</strong></li>
                <li>Edite o favorito e cole o código abaixo no campo <strong>URL</strong>:</li>
              </ol>
              <div className="flex gap-2 pt-1">
                <input
                  readOnly
                  value={bookmarkletCode}
                  className="flex-1 p-2 bg-slate-800 rounded font-mono text-[10px] text-slate-300 border border-slate-700 truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyBookmarklet}
                  className="btn-gold text-xs font-bold py-1 px-3 shrink-0"
                >
                  {copiedBookmarklet ? <Check size={14} /> : <Copy size={14} />}
                  {copiedBookmarklet ? "Copiado!" : "Copiar"}
                </button>
              </div>
            </div>
          </div>

          {/* Form Preview of Extracted Product */}
          <form onSubmit={handleSaveProduct} className="space-y-4 pt-2 border-t border-[var(--border-color)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--text-main)] uppercase tracking-wider text-[11px]">
                Dados do Produto Extraído / Cadastrado:
              </span>
              {!isAdmin && (
                <span className="badge-gold text-[10px] font-bold">
                  Será enviado p/ Precificação do Admin
                </span>
              )}
            </div>

            {form.image && (
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface-hover)] rounded-xl border border-[var(--border-color)]">
                <div className="relative group/main cursor-pointer shrink-0" onClick={() => handleOpenLightbox(0)} title="Clique para expandir a foto da capa">
                  <img src={form.image} alt={form.title} className="w-16 h-16 object-cover rounded-xl border border-[var(--border-color)] group-hover/main:border-amber-400 transition-all shadow-sm" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/main:opacity-100 rounded-xl flex items-center justify-center transition-opacity">
                    <Maximize2 size={16} className="text-white" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[var(--text-main)] line-clamp-1">{form.title || "Sem título"}</p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold font-mono">
                    Preço Sugerido: R$ {form.suggestedRetailPrice.toFixed(2)}
                  </p>
                  {form.video && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-purple-600 dark:text-purple-400 font-bold mt-0.5">
                      <Video size={12} /> Vídeo do produto capturado!
                    </span>
                  )}
                  {form.images && form.images.length > 1 && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-500 font-bold mt-0.5 ml-2">
                      📸 {form.images.length} Fotos HD Capturadas!
                    </span>
                  )}
                </div>
              </div>
            )}

            {form.images && form.images.length > 0 && (
              <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-2xl border border-[var(--border-color)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-color)] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-amber-500 text-xs flex items-center gap-1.5 uppercase">
                      📸 Galeria de Fotos HD ({form.images.length} {form.images.length === 1 ? 'foto' : 'fotos'})
                    </span>
                    <span className="text-[10px] bg-amber-500/15 text-amber-500 font-bold px-2 py-0.5 rounded-full border border-amber-500/30">
                      Foto #1 = Capa Oficial
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] font-medium flex items-center gap-1">
                    🔍 Clique na foto para expandir | 🗑️ Lixeira para excluir
                  </span>
                </div>

                <div className="flex items-center gap-2.5 overflow-x-auto py-1.5 scrollbar-thin">
                  {form.images.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleOpenLightbox(idx)}
                      className={`relative shrink-0 w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border-2 transition-all cursor-pointer group shadow-sm bg-slate-900 ${
                        idx === 0
                          ? 'border-amber-500 ring-2 ring-amber-500/25'
                          : 'border-[var(--border-color)] hover:border-amber-400/80 hover:shadow-md'
                      }`}
                      title="Clique para ver esta foto em tela cheia"
                    >
                      <img
                        src={imgUrl}
                        alt={`Foto ${idx + 1}`}
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        onError={(e) => {
                          e.target.style.opacity = '0.2';
                        }}
                      />

                      {/* Botão de Excluir Foto com 1 Clique */}
                      <button
                        type="button"
                        onClick={(e) => handleRemoveImage(idx, e)}
                        className="absolute top-1 right-1 w-6 h-6 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg transition-all hover:scale-115 active:scale-95 z-20"
                        title="Excluir esta foto que você não quer"
                      >
                        <Trash2 size={13} />
                      </button>

                      {/* Overlay com Ícone de Lupa / Zoom no centro */}
                      <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none z-10">
                        <span className="bg-slate-900/80 text-white p-1.5 rounded-lg shadow-sm border border-white/20">
                          <Maximize2 size={14} className="text-amber-400" />
                        </span>
                      </div>

                      {/* Barra Inferior com Índice e Ação de Capa */}
                      {idx === 0 ? (
                        <span className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-amber-600 to-amber-500 text-slate-950 font-black text-[9px] text-center py-0.5 uppercase tracking-wider flex items-center justify-center gap-1 z-10">
                          <Star size={9} fill="currentColor" /> Capa
                        </span>
                      ) : (
                        <div className="absolute bottom-0 left-0 right-0 bg-slate-950/85 text-white text-[9px] font-bold text-center py-0.5 flex items-center justify-between px-1.5 z-10">
                          <span>#${idx + 1}</span>
                          <button
                            type="button"
                            onClick={(e) => handleSetAsCover(idx, e)}
                            className="text-[8px] text-amber-400 hover:text-amber-300 hover:underline font-extrabold"
                            title="Definir esta foto como a capa principal"
                          >
                            Tornar Capa
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal de Zoom / Lightbox Ampliado */}
            <ImageLightboxModal
              isOpen={lightboxOpen}
              images={form.images && form.images.length > 0 ? form.images : (form.image ? [form.image] : [])}
              initialIndex={lightboxIndex}
              title={form.title || 'Foto Ampliada do Produto'}
              onClose={() => setLightboxOpen(false)}
              onDeleteImage={(idx) => handleRemoveImage(idx)}
            />

            <div>
              <label className="block font-bold text-[var(--text-muted)] uppercase mb-1">Título do Produto</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="ex: Placa Acrílica Neon Podcast"
                className="input-field font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                {!isCreatingCategory ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-[var(--text-muted)] uppercase">Categoria</label>
                      <button
                        type="button"
                        onClick={() => setIsCreatingCategory(true)}
                        className="text-[10px] text-amber-500 font-bold hover:underline"
                      >
                        + Nova
                      </button>
                    </div>
                    <select
                      value={form.category}
                      onChange={(e) => {
                        if (e.target.value === '__NEW__') {
                          setIsCreatingCategory(true);
                        } else {
                          setForm({ ...form, category: e.target.value });
                        }
                      }}
                      className="input-field font-medium"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                      <option value="__NEW__">➕ Criar Nova Categoria...</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block font-bold text-[var(--text-muted)] uppercase mb-1">Criar Categoria</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Nome da categoria..."
                        value={newCategoryInput}
                        onChange={(e) => setNewCategoryInput(e.target.value)}
                        className="input-field font-semibold text-xs py-2"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newCategoryInput.trim()) {
                            const created = newCategoryInput.trim();
                            addCategory(created);
                            setForm((prev) => ({ ...prev, category: created }));
                            setNewCategoryInput('');
                            setIsCreatingCategory(false);
                          }
                        }}
                        className="btn-gold px-2.5 py-2 text-xs font-extrabold shrink-0"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCreatingCategory(false)}
                        className="px-1.5 py-2 text-xs text-slate-400 hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-[var(--text-muted)] uppercase mb-1">Tipo Precificação</label>
                <select
                  value={form.pricingType}
                  onChange={(e) => setForm({ ...form, pricingType: e.target.value })}
                  className="input-field font-semibold"
                >
                  <option value="fixed">Preço Fixo (Unidade)</option>
                  <option value="custom_m2">Sob Medida (Metro Quadrado R$/m²)</option>
                </select>
              </div>
            </div>

            {isAdmin ? (
              <div className="grid grid-cols-2 gap-3 bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/30">
                <div>
                  <label className="block font-bold text-[var(--text-muted)]">Custo Fábrica Atacado (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.wholesalePrice}
                    onChange={(e) => setForm({ ...form, wholesalePrice: Number(e.target.value) })}
                    className="input-field font-bold mt-1"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--text-muted)]">Preço Sugerido Venda (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.suggestedRetailPrice}
                    onChange={(e) => setForm({ ...form, suggestedRetailPrice: Number(e.target.value) })}
                    className="input-field font-bold mt-1 text-emerald-600 dark:text-emerald-400"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block font-bold text-[var(--text-muted)] uppercase mb-1">Preço Sugerido de Venda Desejado (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.suggestedRetailPrice}
                  onChange={(e) => setForm({ ...form, suggestedRetailPrice: Number(e.target.value) })}
                  className="input-field font-bold text-emerald-600 dark:text-emerald-400"
                />
                <span className="text-[10px] text-[var(--text-muted)] mt-1 block">
                  * O administrador da fábrica definirá o Custo Fábrica de Atacado antes de aprovar.
                </span>
              </div>
            )}

            {/* Enhanced Description Field with AI Assistant Button */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-[var(--text-muted)] uppercase flex items-center gap-1.5">
                  <FileText size={14} className="text-amber-500" /> Descrição Completa do Produto
                </label>
                <button
                  type="button"
                  disabled={isGeneratingAi}
                  onClick={handleGenerateAiDescription}
                  className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/30 disabled:opacity-50"
                >
                  {isGeneratingAi ? (
                    <>
                      <Loader2 size={12} className="animate-spin text-amber-500" />
                      <span>⚡ Gerando Descrição & NCM...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={11} />
                      <span>⚡ Gerar Descrição & NCM com IA</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Descrição capturada automaticamente da página do anúncio..."
                className="input-field text-xs font-sans leading-relaxed"
              />
            </div>

            {/* Campo de Observações do Revendedor (Solicitação de Orçamento / Fábrica) */}
            <div>
              <label className="font-bold text-[var(--text-muted)] uppercase flex items-center gap-1.5 mb-1">
                <MessageSquare size={14} className="text-amber-500" /> Observações do Orçamento / Especificações de Fabricação
              </label>
              <textarea
                rows={3}
                value={form.resellerNotes}
                onChange={(e) => setForm({ ...form, resellerNotes: e.target.value })}
                placeholder="Ex: Gostaria de saber se dá para fabricar em acrílico espelhado 3mm com LED Amarelo, tamanho 50x30cm..."
                className="input-field text-xs font-sans leading-relaxed"
              />
              <span className="text-[10px] text-[var(--text-muted)] mt-1 block">
                * Informe detalhes, dimensões ou dúvidas para a fábrica precificar seu produto no atacado.
              </span>
            </div>

            <div className="space-y-3">
              <ImageUploadDropzone
                images={form.images && form.images.length > 0 ? form.images : (form.image ? [form.image] : [])}
                onImagesChange={(newImgs) => {
                  setForm(prev => ({
                    ...prev,
                    images: newImgs,
                    image: prev.image && newImgs.includes(prev.image) ? prev.image : (newImgs[0] || '')
                  }));
                }}
                primaryImage={form.image}
                onPrimaryImageChange={(url) => setForm(prev => ({ ...prev, image: url }))}
                maxImages={8}
                label="Fotos em Alta Definição (Upload Direto no Storage)"
              />

              <div>
                <label className="block font-bold text-[var(--text-muted)] text-xs uppercase mb-1 flex items-center gap-1">
                  <Video size={13} className="text-purple-500" /> URL do Vídeo Demonstrativo (MP4 / YouTube / TikTok)
                </label>
                <input
                  type="text"
                  value={form.video}
                  onChange={(e) => setForm({ ...form, video: e.target.value })}
                  placeholder="https://..."
                  className="input-field font-mono text-xs"
                />
              </div>
            </div>

            {/* Dados Fiscais NFe Gerados Automáticos (IA SMD) */}
            <div className="bg-emerald-500/10 p-3.5 rounded-xl border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-1.5 uppercase tracking-wider">
                  <FileText size={15} /> Dados Fiscais NFe Preenchidos Automáticos pela IA
                </span>
                <span className="bg-emerald-500 text-slate-950 text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  100% Salvos
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-[var(--text-main)] pt-1 border-t border-emerald-500/20">
                <div><span className="text-[var(--text-muted)] font-sans block text-[10px]">NCM:</span> <strong>{form.ncm || '3926.90.90'}</strong></div>
                <div><span className="text-[var(--text-muted)] font-sans block text-[10px]">CEST:</span> <strong>{form.cest || '28.061.00'}</strong></div>
                <div><span className="text-[var(--text-muted)] font-sans block text-[10px]">Unidade:</span> <strong>{form.measureUnit || 'UN (UNIDADE)'}</strong></div>
                <div><span className="text-[var(--text-muted)] font-sans block text-[10px]">CFOP Est/Inter:</span> <strong>{form.cfopSame || '5101'} / {form.cfopDiff || '6101'}</strong></div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-color)] flex flex-wrap items-center justify-end gap-2 shrink-0">
              <button 
                type="button" 
                onClick={onClose} 
                className="btn-secondary py-2.5 px-4 font-semibold text-xs"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={(e) => handleSaveProduct(e, 'draft')}
                className="py-2.5 px-4 font-bold text-xs rounded-xl border border-amber-500/40 text-amber-500 hover:bg-amber-500/10 transition-colors flex items-center gap-1.5 shadow-sm"
                title="Salva o produto como rascunho sem publicar no catálogo de vendas"
              >
                <FileEdit size={14} /> Salvar como Rascunho
              </button>

              <button 
                type="submit" 
                onClick={(e) => handleSaveProduct(e, 'approved')}
                className="btn-gold py-2.5 px-6 font-bold text-xs shadow-md flex items-center gap-1.5"
              >
                {isAdmin ? "🚀 Publicar Produto Direto no Catálogo" : "✨ Enviar Produto para Aprovação do Admin"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
};
