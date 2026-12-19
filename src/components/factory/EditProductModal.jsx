import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { 
  Edit2, Tag, Image as ImageIcon, Save, Trash2, Sparkles, Eye, X, 
  Layers, Package, FileText, Plus, Check, AlertCircle, RefreshCw, Star, FileEdit, Play, Loader2, CheckCircle2, ShieldAlert, Diamond, Wand2
} from 'lucide-react';
import { 
  generateProductDescriptionAndNcm, 
  analyzeFactoryProductCostAndPriceWithIA,
  calculateProportionalVariationsPricingWithIA,
  analyzeVariationProgression
} from '../../lib/smdAssistIa';
import { normalizeCategoryName } from '../../lib/categoryTranslations';
import { convertMarketplaceImageToHdShopee } from '../../utils/imageUrlCleaner';
import { cleanProductTitle } from '../../utils/productTitleOptimizer';
import { ImageUploadDropzone } from '../common/ImageUploadDropzone';
import {
  parseDecimalInput,
  sanitizeDecimalTyping,
  validateProductPrices
} from '../../utils/decimalInput';
import { sanitizePhysicalProductDescription } from '../../utils/productDescriptionSanitizer';

export const EditProductModal = ({ product, onClose }) => {
  const { updateProduct, deleteProduct, categories, addCategory, showNotification, companySettings, materials } = useStore();

  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'variations' | 'logistics' | 'fiscal' | 'gallery'
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isAnalyzingPricing, setIsAnalyzingPricing] = useState(false);
  const [pricingAnalysisResult, setPricingAnalysisResult] = useState(null);
  const [isCalculatingVariations, setIsCalculatingVariations] = useState(false);
  const [variationPricingReport, setVariationPricingReport] = useState(null);
  const [selectedBaseVarIndex, setSelectedBaseVarIndex] = useState(0);

  // General fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [parentSku, setParentSku] = useState('');
  const [shopeeId, setShopeeId] = useState('');
  const [pricingType, setPricingType] = useState('fixed');
  const [description, setDescription] = useState('');

  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // Fixed Price & Stock summary
  const [wholesalePrice, setWholesalePrice] = useState(0);
  const [suggestedRetailPrice, setSuggestedRetailPrice] = useState(0);
  const [factoryStock, setFactoryStock] = useState(0);

  // m² fields
  const [pricePerM2, setPricePerM2] = useState(530);
  const [suggestedPricePerM2, setSuggestedPricePerM2] = useState(800);

  // Variations list
  const [variations, setVariations] = useState([]);

  // Logistics
  const [weightKg, setWeightKg] = useState(0.5);
  const [lengthCm, setLengthCm] = useState(30);
  const [widthCm, setWidthCm] = useState(30);
  const [heightCm, setHeightCm] = useState(10);
  const [leadTimeDays, setLeadTimeDays] = useState(3);

  // Tax & Fiscal
  const [ncm, setNcm] = useState('3926.90.90');
  const [cest, setCest] = useState('');
  const [measureUnit, setMeasureUnit] = useState('UN (UNIDADE)');
  const [cfopSame, setCfopSame] = useState('5101');
  const [cfopDiff, setCfopDiff] = useState('6101');
  const [csosn, setCsosn] = useState('102 - Tributada pelo Simples Nacional sem permissão de crédito');
  const [origin, setOrigin] = useState('0 - Nacional');

  const [status, setStatus] = useState('approved');
  const [image, setImage] = useState('');
  const [images, setImages] = useState([]);
  const [video, setVideo] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');

  // Physical product specs for IA pricing
  const [selectedMaterial, setSelectedMaterial] = useState('ACM (Alumínio Composto)');
  const [productLengthCm, setProductLengthCm] = useState(20);
  const [productWidthCm, setProductWidthCm] = useState(10);

  // Helper to safely parse decimal numbers with commas or dots
  const parseNum = (val, fallback = 0) => parseDecimalInput(val, fallback);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  useEffect(() => {
    if (product) {
      setTitle(product.title || '');
      setCategory(normalizeCategoryName(product.category) || categories[0] || 'Geral');
      setStatus(product.status || 'approved');
      setParentSku(product.parentSku || product.sku || '');
      setShopeeId(product.shopeeId || '');
      setPricingType(product.pricingType || 'fixed');
      setDescription(product.description || '');
      setVideo(product.video || '');

      setWholesalePrice(product.wholesalePrice || 0);
      setSuggestedRetailPrice(product.suggestedRetailPrice || 0);
      setFactoryStock(product.factoryStock || 0);

      setPricePerM2(product.pricePerM2 || 530);
      setSuggestedPricePerM2(product.suggestedPricePerM2 || 800);

      const rawVars = Array.isArray(product.variations) ? product.variations : [];
      setVariations(rawVars);

      let initialBaseIdx = 0;
      if (rawVars.length > 1) {
        const prog = analyzeVariationProgression(rawVars);
        if (prog && prog.items && prog.items.length === rawVars.length) {
          const minIdx = prog.items.reduce((minI, cur, i, arr) => cur.val < arr[minI].val ? i : minI, 0);
          initialBaseIdx = minIdx;
        }
      }
      setSelectedBaseVarIndex(initialBaseIdx);

      const baseItem = rawVars[initialBaseIdx];
      const bW = parseNum(baseItem?.wholesalePrice, 0);
      const bR = parseNum(baseItem?.price, 0);
      setWholesalePrice(bW > 0 ? bW : (product.wholesalePrice || 0));
      setSuggestedRetailPrice(bR > 0 ? bR : (product.suggestedRetailPrice || 0));

      setWeightKg(product.weightKg || 0.5);
      setLengthCm(product.dimensions?.length || product.lengthCm || 30);
      setWidthCm(product.dimensions?.width || product.widthCm || 30);
      setHeightCm(product.dimensions?.height || product.heightCm || 10);
      setLeadTimeDays(product.leadTimeDays || 3);

      setNcm(product.ncm || '3926.90.90');
      setCest(product.cest || '');
      setMeasureUnit(product.measureUnit || 'UN (UNIDADE)');
      setCfopSame(product.cfopSame || '5101');
      setCfopDiff(product.cfopDiff || '6101');
      setCsosn(product.csosn || '102 - Tributada pelo Simples Nacional sem permissão de crédito');
      setOrigin(product.origin || '0 - Nacional');

      setImage(product.image || '');
      setImages(Array.isArray(product.images) && product.images.length > 0 ? product.images : [product.image || '']);

      const titleLower = (product.title || '').toLowerCase();
      const descLower = (product.description || '').toLowerCase();
      const fullText = `${titleLower} ${descLower}`;
      const catLower = (product.category || '').toLowerCase();

      // Extract physical dimension from description/title text if present (e.g. "30cm", "30 cm", "30x30")
      let extractedSize = 0;
      const match2d = fullText.match(/(\d+(?:[.,]\d+)?)\s*(?:cm|m)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:cm|m)?/i);
      const match1d = fullText.match(/(?:tamanho|medida|di[âa]metro|medindo)?:?\s*(\d+(?:[.,]\d+)?)\s*cm/i);

      if (match2d) {
        const s1 = parseFloat(match2d[1].replace(',', '.'));
        if (!isNaN(s1) && s1 > 0 && s1 <= 100) extractedSize = s1;
      } else if (match1d) {
        const s1 = parseFloat(match1d[1].replace(',', '.'));
        if (!isNaN(s1) && s1 > 0 && s1 <= 100) extractedSize = s1;
      }

      const isRelogioOrDecor = fullText.includes('relógio') || fullText.includes('relogio') || fullText.includes('clock') || fullText.includes('quadro');
      const isPlacaOrSmall = fullText.includes('placa') || catLower.includes('plate') || fullText.includes('toilette') || fullText.includes('sinaliz') || fullText.includes('banheiro');

      if (isRelogioOrDecor) {
        setSelectedMaterial('MDF');
        const finalSize = extractedSize || 30;
        setProductLengthCm(finalSize);
        setProductWidthCm(finalSize);
      } else if (isPlacaOrSmall) {
        setSelectedMaterial('ACM (Alumínio Composto)');
        setProductLengthCm(20);
        setProductWidthCm(10);
      } else {
        setSelectedMaterial(product.material || 'MDF');
        setProductLengthCm(extractedSize || product.productLengthCm || 20);
        setProductWidthCm(extractedSize || product.productWidthCm || 20);
      }
    }
  }, [product]);

  // Bulk Percentage Adjustment State
  const [bulkPercent, setBulkPercent] = useState(10);
  const [bulkTarget, setBulkTarget] = useState('wholesale'); // 'wholesale' | 'retail' | 'stock'
  const [bulkStockValue, setBulkStockValue] = useState(100);

  if (!product) return null;

  // Variation handlers: preserva vírgula/ponto durante digitação e normaliza apenas no blur/submit
  const handleUpdateVariation = (index, field, value) => {
    const next = [...variations];
    const nextFieldVal = (field === 'price' || field === 'wholesalePrice')
      ? sanitizeDecimalTyping(value)
      : value;
    next[index] = { ...next[index], [field]: nextFieldVal };

    setVariations(next);

    if (field === 'stock') {
      const totalStock = next.reduce((acc, v) => acc + (parseInt(parseNum(v.stock, 0), 10) || 0), 0);
      setFactoryStock(totalStock);
    }
  };

  const handleBlurVariationPrice = (index, field) => {
    if (field !== 'price' && field !== 'wholesalePrice') return;
    const next = [...variations];
    const target = next[index];
    if (!target) return;

    const parsedVal = parseNum(target[field], 0);
    next[index] = { ...target, [field]: parsedVal };
    setVariations(next);

    if (index === selectedBaseVarIndex) {
      if (field === 'wholesalePrice') setWholesalePrice(parsedVal);
      if (field === 'price') setSuggestedRetailPrice(parsedVal);
    }

    const validPrices = next.map(v => parseNum(v.price, 0)).filter(p => p > 0);
    const validWholesales = next.map(v => parseNum(v.wholesalePrice, 0)).filter(w => w > 0);

    if (validPrices.length > 0 && index !== selectedBaseVarIndex) {
      setSuggestedRetailPrice(Math.min(...validPrices));
    }
    if (validWholesales.length > 0 && index !== selectedBaseVarIndex) {
      setWholesalePrice(Math.min(...validWholesales));
    }
  };

  const handleApplyBulkAdjustment = () => {
    if (variations.length === 0) return;

    const pct = parseNum(bulkPercent, 0);
    const factor = 1 + (pct / 100);

    const updated = variations.map(v => {
      let nextW = parseNum(v.wholesalePrice, 0);
      let nextR = parseNum(v.price, 0);
      let nextS = parseInt(parseNum(v.stock, 0), 10);

      if (bulkTarget === 'wholesale') {
        nextW = Math.round(nextW * factor * 100) / 100;
      } else if (bulkTarget === 'retail') {
        nextR = Math.round(nextR * factor * 100) / 100;
      } else if (bulkTarget === 'wholesale_recalc') {
        nextW = Math.round(nextW * factor * 100) / 100;
        nextR = Math.round((nextW / 0.45) * 100) / 100;
      } else if (bulkTarget === 'retail_recalc') {
        nextR = Math.round(nextR * factor * 100) / 100;
        nextW = Math.round(nextR * 0.45 * 100) / 100;
      } else if (bulkTarget === 'stock') {
        nextS = parseInt(parseNum(bulkStockValue, 0), 10);
      }

      return {
        ...v,
        wholesalePrice: nextW,
        price: nextR,
        stock: nextS
      };
    });

    setVariations(updated);

    const validPrices = updated.map(v => v.price).filter(p => p > 0);
    const validWholesales = updated.map(v => v.wholesalePrice).filter(w => w > 0);
    if (validPrices.length > 0) setSuggestedRetailPrice(Math.min(...validPrices));
    if (validWholesales.length > 0) setWholesalePrice(Math.min(...validWholesales));
    const totalStock = updated.reduce((acc, v) => acc + (v.stock || 0), 0);
    setFactoryStock(totalStock);
  };

  const handleAddVariation = () => {
    const defaultRetail = parseNum(suggestedRetailPrice, 49.90);
    const defaultWholesale = parseNum(wholesalePrice, Math.round(defaultRetail * 0.45 * 100) / 100);
    const newVar = {
      id: 'var-custom-' + Date.now(),
      name: `Nova Variação ${variations.length + 1}`,
      sku: `${parentSku || 'SKU'}-V${variations.length + 1}`,
      price: defaultRetail,
      wholesalePrice: defaultWholesale,
      stock: parseNum(factoryStock, 100),
      gtin: ''
    };
    setVariations([...variations, newVar]);
  };

  const handleDeleteVariation = (index) => {
    setVariations(variations.filter((_, i) => i !== index));
  };

  const handleRecalculateVariationsProportionally = async (overrideBaseWholesale = null, overrideBaseRetail = null) => {
    if (variations.length === 0) {
      showNotification('Nenhuma variação cadastrada para calcular.', 'error');
      return;
    }

    const baseVar = variations[selectedBaseVarIndex] || variations[0];

    const baseW = overrideBaseWholesale !== null 
      ? parseNum(overrideBaseWholesale, 0) 
      : (parseNum(baseVar?.wholesalePrice, 0) > 0 
          ? parseNum(baseVar.wholesalePrice, 0) 
          : parseNum(wholesalePrice, 0));

    if (baseW <= 0) {
      showNotification('Informe um Custo de Atacado base maior que zero no campo.', 'error');
      return;
    }

    const baseR = overrideBaseRetail !== null 
      ? parseNum(overrideBaseRetail, 0) 
      : (parseNum(baseVar?.price, 0) > 0 
          ? parseNum(baseVar.price, 0) 
          : parseNum(suggestedRetailPrice, 0));

    setIsCalculatingVariations(true);
    showNotification('⚡ Lumen IA calculando proporções das variações...', 'info');

    try {
      const res = await calculateProportionalVariationsPricingWithIA({
        productTitle: title || product.title,
        baseWholesalePrice: baseW,
        baseRetailPrice: baseR,
        variations,
        baseVariationIndex: selectedBaseVarIndex,
        material: selectedMaterial
      });

      if (res && res.success && Array.isArray(res.variations)) {
        setVariations(res.variations);
        setVariationPricingReport(res);

        const currentBase = res.variations[selectedBaseVarIndex] || res.variations[0];
        if (currentBase) {
          setWholesalePrice(currentBase.wholesalePrice);
          if (currentBase.price) setSuggestedRetailPrice(currentBase.price);
        }

        showNotification(`✨ ${res.variations.length} variações calculadas proporcionalmente pela IA!`);
      } else {
        showNotification(res?.error || 'Erro ao calcular proporções.', 'error');
      }
    } catch (err) {
      console.error('Erro ao calcular variações:', err);
      showNotification('Erro ao calcular proporções das variações.', 'error');
    } finally {
      setIsCalculatingVariations(false);
    }
  };

  // Image gallery handlers
  const handleAddImage = (e) => {
    e.preventDefault();
    if (newImageUrl.trim()) {
      const cleanUrl = convertMarketplaceImageToHdShopee(newImageUrl.trim());
      const updated = [...images, cleanUrl];
      setImages(updated);
      if (!image) setImage(cleanUrl);
      setNewImageUrl('');
      showNotification('Foto adicionada e convertida para HD compatível com a Shopee!');
    }
  };

  const handleOptimizeAllImages = () => {
    const optimizedImages = images.map(convertMarketplaceImageToHdShopee);
    setImages(optimizedImages);
    if (image) setImage(convertMarketplaceImageToHdShopee(image));
    showNotification('✨ Todas as fotos foram convertidas para JPEG HD compatível com a Shopee!');
  };

  const handleRemoveImage = (index) => {
    const removedUrl = images[index];
    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    if (image === removedUrl) {
      setImage(updated[0] || '');
    }
  };

  const handleSetCoverImage = (imgUrl) => {
    setImage(imgUrl);
  };

  const handleAiGenerateDescAndNcm = async () => {
    if (!title) {
      showNotification('Digite o título primeiro para a IA analisar.', 'error');
      return;
    }
    setIsGeneratingAi(true);
    showNotification('🤖 Lumen IA gerando descrição comercial & dados fiscais NFe...', 'info');

    try {
      const res = await generateProductDescriptionAndNcm({
        title,
        category,
        description,
        ncm,
        pricingType
      });

      if (res && res.description) {
        setDescription(res.description);
        if (res.ncm) setNcm(res.ncm);
        if (res.cest) setCest(res.cest);
        if (res.measureUnit) setMeasureUnit(res.measureUnit);
        if (res.cfopSame) setCfopSame(res.cfopSame);
        if (res.cfopDiff) setCfopDiff(res.cfopDiff);
        if (res.csosn) setCsosn(res.csosn);
        if (res.origin) setOrigin(res.origin);
        showNotification(`✨ Descrição comercial & Dados Fiscais NFe (NCM ${res.ncm}, CEST ${res.cest}) gerados por IA!`);
      }
    } catch (err) {
      console.error('Erro na IA:', err);
      showNotification('Erro ao gerar com a IA. Tente novamente.', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleAnalyzePricingWithIa = async () => {
    setIsAnalyzingPricing(true);
    showNotification('⚡ Lumen IA analisando matéria-prima, custos fabris e valor percebido...', 'info');
    try {
      const res = await analyzeFactoryProductCostAndPriceWithIA({
        product: {
          title,
          category,
          material: selectedMaterial,
          description,
          wholesalePrice,
          suggestedRetailPrice,
          pricePerM2,
          productLengthCm: parseNum(productLengthCm, 20),
          productWidthCm: parseNum(productWidthCm, 10)
        },
        companyCosts: companySettings,
        materials
      });

      if (res && res.success) {
        setPricingAnalysisResult(res);
        showNotification('✨ Análise de precificação e percepção de material gerada!');
      } else {
        showNotification('Erro ao analisar precificação com a IA.', 'error');
      }
    } catch (err) {
      console.error('Erro ao analisar precificação:', err);
      showNotification('Erro na análise de precificação.', 'error');
    } finally {
      setIsAnalyzingPricing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const priceValidation = validateProductPrices({
      wholesalePrice,
      suggestedRetailPrice,
      variations
    });
    if (!priceValidation.valid) {
      showNotification(priceValidation.error || 'Verifique os valores monetários digitados.', 'error');
      return;
    }

    let finalRetailPrice = parseNum(suggestedRetailPrice, 0);
    let finalWholesalePrice = parseNum(wholesalePrice, 0);
    let finalStock = parseInt(parseNum(factoryStock, 0), 10);

    let updatedVariations = variations.map((v) => ({
      ...v,
      wholesalePrice: parseNum(v.wholesalePrice, 0),
      price: parseNum(v.price, 0),
      stock: parseInt(parseNum(v.stock, 0), 10) || 0
    }));

    if (updatedVariations.length === 1) {
      updatedVariations[0] = {
        ...updatedVariations[0],
        wholesalePrice: finalWholesalePrice,
        price: finalRetailPrice,
        stock: finalStock
      };
    } else if (updatedVariations.length > 1) {
      const validWholesales = updatedVariations.map(v => parseNum(v.wholesalePrice, 0)).filter(w => w > 0);
      if (validWholesales.length === 0 && finalWholesalePrice > 0) {
        // Se as variações não tinham atacado preenchido, auto-distribui proporcionalmente por progressão ou revenda
        const prog = analyzeVariationProgression(updatedVariations);
        const baseRet = finalRetailPrice || 120;
        const minIdx = prog?.items ? prog.items.reduce((minI, cur, i, arr) => cur.val < arr[minI].val ? i : minI, 0) : 0;
        const baseVal = prog?.items?.[minIdx]?.val || 1;

        updatedVariations = updatedVariations.map((v, idx) => {
          let factor = 1.0;
          if (prog?.items?.[idx]) {
            factor = prog.items[idx].val / baseVal;
          } else if (parseNum(v.price, 0) > 0 && baseRet > 0) {
            factor = parseNum(v.price, 0) / baseRet;
          }
          return {
            ...v,
            wholesalePrice: Math.round(finalWholesalePrice * factor * 100) / 100,
            price: parseNum(v.price, 0) > 0 ? parseNum(v.price, 0) : Math.round(baseRet * factor * 100) / 100
          };
        });
      }

      const validPrices = updatedVariations.map(v => parseNum(v.price, 0)).filter(p => p > 0);
      if (validPrices.length > 0 && finalRetailPrice === 0) {
        finalRetailPrice = Math.min(...validPrices);
      }
      const allWholesales = updatedVariations.map(v => parseNum(v.wholesalePrice, 0)).filter(w => w > 0);
      if (allWholesales.length > 0 && finalWholesalePrice === 0) {
        finalWholesalePrice = Math.min(...allWholesales);
      }
    }

    updateProduct(product.id, {
      title,
      category: normalizeCategoryName(category),
      parentSku,
      shopeeId,
      pricingType,
      wholesalePrice: finalWholesalePrice,
      suggestedRetailPrice: finalRetailPrice,
      factoryStock: finalStock,
      pricePerM2: parseNum(pricePerM2, 0),
      suggestedPricePerM2: parseNum(suggestedPricePerM2, 0),
      description: sanitizePhysicalProductDescription(description, title),
      variations: updatedVariations,
      weightKg: parseNum(weightKg, 0.5),
      dimensions: {
        length: parseNum(lengthCm, 30),
        width: parseNum(widthCm, 30),
        height: parseNum(heightCm, 10)
      },
      leadTimeDays: parseNum(leadTimeDays, 3),
      ncm,
      cest,
      measureUnit,
      cfopSame,
      cfopDiff,
      csosn,
      origin,
      status,
      video: video || '',
      image: convertMarketplaceImageToHdShopee(image || images[0] || ''),
      images: (images.length > 0 ? images : [image]).map(convertMarketplaceImageToHdShopee).filter(Boolean)
    });

    onClose();
  };

  const handleDelete = () => {
    if (window.confirm(`Tem certeza que deseja excluir o produto "${product.title}"?`)) {
      deleteProduct(product.id);
      onClose();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col p-4 sm:p-6 shadow-2xl relative my-auto animate-none">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-3 mb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold shrink-0">
              <Edit2 size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="badge-gold uppercase tracking-wider text-[10px] inline-block">
                  PAINEL DO FABRICANTE • FICHA TÉCNICA COMPLETA
                </span>
                {shopeeId && (
                  <span className="bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[10px] font-bold px-2 py-0.5 rounded border border-orange-500/30">
                    Shopee ID: {shopeeId}
                  </span>
                )}
              </div>
              <h3 className="text-xl font-bold text-[var(--text-main)] font-['Outfit'] line-clamp-1 mt-0.5">
                {title || product.title}
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xl font-bold p-1">
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto whitespace-nowrap scrollbar-none gap-1 sm:gap-1.5 border-b border-[var(--border-color)] pb-3 mb-4 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'general'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Edit2 size={14} /> Dados Gerais & Descrição
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('variations')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'variations'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Layers size={14} /> Variações Shopee
            {variations.length > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                activeTab === 'variations' ? 'bg-white/30 text-white' : 'bg-amber-500/20 text-amber-600'
              }`}>
                {variations.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logistics')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'logistics'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Package size={14} /> Pesos & Dimensões
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fiscal')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'fiscal'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <FileText size={14} /> Dados Fiscais (NCM)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'gallery'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <ImageIcon size={14} /> Fotos HD
            {images.length > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                activeTab === 'gallery' ? 'bg-white/30 text-white' : 'bg-emerald-500/20 text-emerald-600'
              }`}>
                {images.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab Content Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4 text-xs pr-1">
          
          {/* TAB 1: DADOS GERAIS */}
          {activeTab === 'general' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-[var(--text-muted)] uppercase">Título do Produto</label>
                      <button
                        type="button"
                        onClick={() => {
                          const cleaned = cleanProductTitle(title, category);
                          if (cleaned && cleaned !== title) {
                            setTitle(cleaned);
                            showNotification('🪄 Título otimizado com sucesso!');
                          } else {
                            showNotification('O título já está no padrão ideal!');
                          }
                        }}
                        className="text-[10px] text-purple-400 font-bold hover:underline flex items-center gap-1 transition"
                        title="Limpar sufixos de plataformas externas (- Etsy Brasil), tags repetidas e formatar com IA"
                      >
                        <Wand2 size={11} /> 🪄 Otimizar Título com IA
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="input-field font-semibold text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      {!isCreatingCategory ? (
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-[var(--text-muted)] uppercase">Categoria</label>
                            <button
                              type="button"
                              onClick={() => setIsCreatingCategory(true)}
                              className="text-[10px] text-amber-500 font-bold hover:underline"
                            >
                              + Nova
                            </button>
                          </div>
                          <select
                            value={normalizeCategoryName(category)}
                            onChange={(e) => {
                              if (e.target.value === '__NEW__') {
                                setIsCreatingCategory(true);
                              } else {
                                setCategory(normalizeCategoryName(e.target.value));
                              }
                            }}
                            className="input-field font-medium"
                          >
                            {Array.from(new Set([...categories.map(normalizeCategoryName), normalizeCategoryName(category)].filter(Boolean))).map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                            <option value="__NEW__">➕ Criar Nova Categoria...</option>
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Criar Categoria</label>
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              placeholder="Nome..."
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
                                  setCategory(created);
                                  setNewCategoryInput('');
                                  setIsCreatingCategory(false);
                                }
                              }}
                              className="btn-gold px-2 py-2 text-xs font-extrabold shrink-0"
                            >
                              OK
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsCreatingCategory(false)}
                              className="px-1 text-slate-400 hover:text-white"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">SKU de Referência</label>
                      <input
                        type="text"
                        value={parentSku}
                        placeholder="ex: RE-12345"
                        onChange={(e) => setParentSku(e.target.value)}
                        className="input-field font-mono font-semibold uppercase text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Modelo de Precificação</label>
                      <select
                        value={pricingType}
                        onChange={(e) => setPricingType(e.target.value)}
                        className="input-field font-semibold"
                      >
                        <option value="fixed">Preço Fixo (Unidade)</option>
                        <option value="custom_m2">Sob Medida (Orçamento Personalizado)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Status de Visibilidade</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="input-field font-extrabold"
                      >
                        <option value="approved">✨ Publicado no Catálogo (Ativo)</option>
                        <option value="rascunho">📦 Rascunho (Oculto da Loja)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1 flex items-center gap-1">
                      <Play size={13} className="text-purple-500" /> URL do Vídeo (MP4 / YouTube / Etsy)
                    </label>
                    <input
                      type="url"
                      value={video}
                      onChange={(e) => setVideo(e.target.value)}
                      placeholder="https://v.etsystatic.com/...mp4 ou YouTube"
                      className="input-field font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {pricingType === 'custom_m2' ? (
                    <div className="bg-amber-500/10 p-4 rounded-xl border border-amber-500/30 space-y-2">
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block flex items-center gap-1">
                        <Sparkles size={13} /> Orçamento Sob Medida CNC & Laser
                      </span>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        Este produto funciona através de solicitações de orçamento personalizadas. O revendedor preenche as dimensões, material e anexa o vetor, e a fábrica precifica individualmente na aprovação do pedido.
                      </p>
                    </div>
                  ) : (
                    <div className="bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/30 space-y-3">
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block flex items-center gap-1">
                        <Tag size={13} /> Resumo de Preços e Estoque Global
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--text-muted)]">Custo Atacado R$</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={wholesalePrice}
                            onChange={(e) => {
                              const val = sanitizeDecimalTyping(e.target.value);
                              setWholesalePrice(val);
                              if (variations.length === 1) {
                                setVariations(prev => [{ ...prev[0], wholesalePrice: val }]);
                              }
                            }}
                            onBlur={() => {
                              const parsed = parseNum(wholesalePrice, 0);
                              setWholesalePrice(parsed);
                              if (variations.length === 1) {
                                setVariations(prev => [{ ...prev[0], wholesalePrice: parsed }]);
                              }
                            }}
                            className="input-field font-extrabold text-amber-500 mt-1"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--text-muted)]">Sugestão Revenda R$</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={suggestedRetailPrice}
                            onChange={(e) => {
                              const val = sanitizeDecimalTyping(e.target.value);
                              setSuggestedRetailPrice(val);
                              if (variations.length === 1) {
                                setVariations(prev => [{ ...prev[0], price: val }]);
                              }
                            }}
                            onBlur={() => {
                              const parsed = parseNum(suggestedRetailPrice, 0);
                              setSuggestedRetailPrice(parsed);
                              if (variations.length === 1) {
                                setVariations(prev => [{ ...prev[0], price: parsed }]);
                              }
                            }}
                            className="input-field font-extrabold text-emerald-500 mt-1"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--text-muted)]">Estoque (Un)</label>
                          <input
                            type="number"
                            value={factoryStock}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFactoryStock(val);
                              if (variations.length === 1) {
                                const parsed = parseInt(parseNum(val, 0), 10);
                                setVariations(prev => [{ ...prev[0], stock: parsed }]);
                              }
                            }}
                            className="input-field font-bold mt-1"
                          />
                        </div>
                      </div>
                      {variations.length > 0 && (
                        <p className="text-[10px] text-[var(--text-muted)] italic">
                          * Nota: Os valores acima representam o valor mínimo e a soma total das {variations.length} variações da aba "Variações Shopee".
                        </p>
                      )}

                      {/* Botão de Cálculo Proporcional Inteligente com Lumen IA */}
                      {variations.length > 1 && (
                        <div className="mt-3 pt-3 border-t border-emerald-500/20 bg-emerald-500/5 -mx-4 -mb-4 p-3.5 rounded-b-xl space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                              <Sparkles size={14} className="text-amber-500" />
                              Atacado Proporcional Inteligente ({variations.length} Variações)
                            </span>
                            <span className="bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[9px] font-extrabold px-2 py-0.5 rounded-full">
                              Base: {variations[selectedBaseVarIndex]?.name || '1ª Variação'} = R$ {wholesalePrice || 0}
                            </span>
                          </div>

                          <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                            Detecta medidas nos nomes (ex: 60cm a 90cm) ou proporções de revenda e calcula os custos de atacado de todas as variações proporcionalmente com a inteligência do Lumen IA.
                          </p>

                          <button
                            type="button"
                            onClick={() => handleRecalculateVariationsProportionally()}
                            disabled={isCalculatingVariations}
                            className="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-500 hover:from-emerald-500 hover:to-amber-400 text-white font-extrabold py-2 px-3 text-xs flex items-center justify-center gap-1.5 shadow-md rounded-lg transition-all cursor-pointer active:scale-[0.99] disabled:opacity-50"
                          >
                            {isCalculatingVariations ? (
                              <>
                                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                <span>Calculando Proporções com Lumen IA...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles size={13} className="text-amber-200" />
                                <span>🪄 Aplicar Atacado Proporcional nas {variations.length} Variações com IA</span>
                              </>
                            )}
                          </button>

                          {variationPricingReport && (
                            <div className="p-2 bg-[var(--bg-surface)] border border-emerald-500/30 rounded-lg text-[10px] text-[var(--text-main)] space-y-1 animate-fade-in">
                              <div className="flex items-center justify-between font-bold text-emerald-600 dark:text-emerald-400">
                                <span>✓ {variationPricingReport.detectedMetric}</span>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('variations')}
                                  className="text-amber-500 underline hover:text-amber-600 font-extrabold"
                                >
                                  Ver Tabela de Variações →
                                </button>
                              </div>
                              <p className="text-[10px] text-[var(--text-muted)] italic">
                                {variationPricingReport.analysisSummary}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Lumen IA Material & Perceived Value Pricing Assistant */}
                  <div className="pt-1">
                    {/* Selector de Material & Tamanho Físico Real do Produto */}
                    <div className="bg-purple-500/10 border border-purple-500/30 p-3 rounded-xl mb-2.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between border-b border-purple-500/20 pb-1.5">
                        <span className="font-extrabold text-purple-600 dark:text-purple-300 text-[11px] uppercase tracking-wider flex items-center gap-1">
                          <Layers size={13} className="text-amber-400" /> Matéria-Prima & Medidas Físicas do Produto
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)] font-medium">Medidas reais da peça (sem caixa de frete)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-0.5">Material do Produto</label>
                          <select
                            value={selectedMaterial}
                            onChange={(e) => setSelectedMaterial(e.target.value)}
                            className="input-field py-1 text-xs font-semibold"
                          >
                            <option value="ACM (Alumínio Composto)">ACM (Alumínio Composto - Sol & Chuva)</option>
                            <option value="Acrílico Premium (Luxo)">Acrílico Premium (Luxo Espelhado)</option>
                            <option value="PVC Expandido (Branco)">PVC Expandido (Branco)</option>
                            <option value="MDF">MDF Cru / Pintado</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-0.5">Comprimento Peça (cm)</label>
                          <input
                            type="number"
                            value={productLengthCm}
                            onChange={(e) => setProductLengthCm(e.target.value)}
                            placeholder="20"
                            className="input-field py-1 text-xs font-bold font-mono text-purple-600 dark:text-purple-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-0.5">Largura Peça (cm)</label>
                          <input
                            type="number"
                            value={productWidthCm}
                            onChange={(e) => setProductWidthCm(e.target.value)}
                            placeholder="10"
                            className="input-field py-1 text-xs font-bold font-mono text-purple-600 dark:text-purple-300"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAnalyzePricingWithIa}
                      disabled={isAnalyzingPricing}
                      className="w-full bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 text-white font-extrabold py-3 px-4 text-xs flex items-center justify-center gap-2 shadow-lg rounded-xl transition-all cursor-pointer border border-purple-400/30 active:scale-[0.98] disabled:opacity-50"
                    >
                      {isAnalyzingPricing ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          <span>Lumen IA Analisando Matéria-Prima & Percepção de Valor...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} className="text-amber-300 animate-pulse" />
                          <span>✨ Analisar Precificação Inteligente com Lumen IA</span>
                        </>
                      )}
                    </button>

                    {pricingAnalysisResult && (
                      <div className="bg-purple-500/10 border border-purple-500/30 p-3.5 rounded-xl space-y-2 text-xs mt-3 animate-fade-in">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1 uppercase text-[10px]">
                            💎 Percepção do Material: {pricingAnalysisResult.materialPerception}
                          </span>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                            pricingAnalysisResult.status === 'alerta_prejuizo'
                              ? 'bg-rose-500/20 text-rose-600 border-rose-500/40'
                              : pricingAnalysisResult.status === 'preco_submedido_dinheiro_mesa'
                              ? 'bg-amber-500/20 text-amber-600 border-amber-500/40'
                              : 'bg-emerald-500/20 text-emerald-600 border-emerald-500/40'
                          }`}>
                            {pricingAnalysisResult.statusLabel}
                          </span>
                        </div>

                        <p className="text-[11px] text-[var(--text-main)] leading-relaxed">
                          {pricingAnalysisResult.analysisSummary}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 font-mono text-xs text-white">
                          {/* Estratégia A: Valor Agregado */}
                          <div className="bg-slate-900/90 dark:bg-slate-950 p-2.5 rounded-xl border border-amber-500/40 shadow-inner space-y-1.5">
                            <span className="text-amber-400 block text-[10px] font-bold uppercase tracking-wider font-sans">
                              💎 Estratégia A: Valor Agregado {selectedMaterial?.includes('ACM') ? '(Sol & Chuva)' : selectedMaterial?.includes('Acrílico') ? '(Luxo Espelhado)' : '(Design Decorativo)'}
                            </span>
                            <div className="flex justify-between items-center text-[11px]">
                              <span className="text-slate-300 font-sans">Atacado:</span>
                              <strong className="text-amber-300 font-extrabold">R$ {(pricingAnalysisResult.premiumWholesalePrice || pricingAnalysisResult.recommendedWholesalePrice || 0).toFixed(2)}</strong>
                            </div>
                            <div className="flex justify-between items-center text-[11px]">
                              <span className="text-slate-300 font-sans">Varejo:</span>
                              <strong className="text-emerald-400 font-extrabold">R$ {(pricingAnalysisResult.premiumRetailPrice || pricingAnalysisResult.suggestedRetailPrice || 0).toFixed(2)}</strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const w = pricingAnalysisResult.premiumWholesalePrice || pricingAnalysisResult.recommendedWholesalePrice;
                                const r = pricingAnalysisResult.premiumRetailPrice || pricingAnalysisResult.suggestedRetailPrice;
                                setWholesalePrice(w);
                                setSuggestedRetailPrice(r);
                                if (variations.length > 1) {
                                  handleRecalculateVariationsProportionally(w, r);
                                }
                                showNotification('Preços da Estratégia Valor Agregado (Sol & Chuva) aplicados!');
                              }}
                              className="w-full mt-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-1 px-2 rounded-lg text-[10px] font-sans flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-sm"
                            >
                              <CheckCircle2 size={12} /> Aplicar Valor Agregado
                            </button>
                          </div>

                          {/* Estratégia B: Volume e Giro Rápido */}
                          <div className="bg-slate-900/90 dark:bg-slate-950 p-2.5 rounded-xl border border-cyan-500/40 shadow-inner space-y-1.5">
                            <span className="text-cyan-400 block text-[10px] font-bold uppercase tracking-wider font-sans">
                              ⚡ Estratégia B: Volume & Giro Rápido
                            </span>
                            <div className="flex justify-between items-center text-[11px]">
                              <span className="text-slate-300 font-sans">Atacado:</span>
                              <strong className="text-cyan-300 font-extrabold">R$ {(pricingAnalysisResult.volumeWholesalePrice || (pricingAnalysisResult.recommendedWholesalePrice * 0.8)).toFixed(2)}</strong>
                            </div>
                            <div className="flex justify-between items-center text-[11px]">
                              <span className="text-slate-300 font-sans">Varejo:</span>
                              <strong className="text-emerald-400 font-extrabold">R$ {(pricingAnalysisResult.volumeRetailPrice || (pricingAnalysisResult.suggestedRetailPrice * 0.8)).toFixed(2)}</strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const w = pricingAnalysisResult.volumeWholesalePrice || (pricingAnalysisResult.recommendedWholesalePrice * 0.8);
                                const r = pricingAnalysisResult.volumeRetailPrice || (pricingAnalysisResult.suggestedRetailPrice * 0.8);
                                setWholesalePrice(w);
                                setSuggestedRetailPrice(r);
                                if (variations.length > 1) {
                                  handleRecalculateVariationsProportionally(w, r);
                                }
                                showNotification('Preços da Estratégia Giro Rápido aplicados!');
                              }}
                              className="w-full mt-1 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold py-1 px-2 rounded-lg text-[10px] font-sans flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-sm"
                            >
                              <CheckCircle2 size={12} /> Aplicar Giro Rápido
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">URL da Imagem Capa</label>
                    <input
                      type="text"
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                      className="input-field font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase">Descrição Detalhada do Produto</label>
                  <button
                    type="button"
                    disabled={isGeneratingAi}
                    onClick={handleAiGenerateDescAndNcm}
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
                        <span>⚡ Gerar Descrição & NCM Fiscal IA</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input-field leading-relaxed font-sans text-xs"
                  placeholder="Descrição completa com especificações, materiais e destaques..."
                />
              </div>
            </div>
          )}

          {/* TAB 2: VARIAÇÕES SHOPEE */}
          {activeTab === 'variations' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-amber-500/10 p-3.5 rounded-xl border border-amber-500/30">
                <div>
                  <h4 className="font-bold text-amber-600 dark:text-amber-400 text-xs flex items-center gap-1.5">
                    <Layers size={16} /> Cadastro Completo de Variações ({variations.length})
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Edite os preços individuais, estoques, SKUs e códigos GTIN/EAN de cada variação importada da Shopee.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddVariation}
                  className="btn-gold py-2 px-3 text-xs font-bold shrink-0 flex items-center gap-1 shadow-sm"
                >
                  <Plus size={15} /> Nova Variação
                </button>
              </div>

              {/* Intelligent Proportional Sizing & IA Pricing Toolbar */}
              {variations.length > 0 && (
                <div className="bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-amber-500/10 p-3.5 rounded-xl border border-purple-500/30 space-y-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 border-b border-purple-500/20 pb-2">
                    <span className="font-extrabold text-[var(--text-main)] text-xs flex items-center gap-1.5 uppercase tracking-wider">
                      <Sparkles size={15} className="text-amber-400" />
                      Cálculo Proporcional Inteligente por Medidas / IA (Lumen IA)
                    </span>
                    <span className="text-[10px] text-purple-600 dark:text-purple-300 font-bold bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
                      Escala por Medidas Físicas (ex: 60cm a 90cm)
                    </span>
                  </div>

                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    A IA analisa os nomes das variações, extrai as medidas físicas em cm ou m² (ex: 60cm, 70cm, 80cm, 90cm) e calcula os custos de atacado e preços de revenda proporcionalmente com base na variação selecionada.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                        Variação Base de Referência
                      </label>
                      <select
                        value={selectedBaseVarIndex}
                        onChange={(e) => {
                          const idx = Number(e.target.value);
                          setSelectedBaseVarIndex(idx);
                          if (variations[idx]?.wholesalePrice) {
                            setWholesalePrice(variations[idx].wholesalePrice);
                          }
                          if (variations[idx]?.price) {
                            setSuggestedRetailPrice(variations[idx].price);
                          }
                        }}
                        className="input-field py-1.5 text-xs font-semibold"
                      >
                        {variations.map((v, idx) => {
                          const prog = analyzeVariationProgression(variations);
                          const itemInfo = prog?.items?.[idx];
                          const isMin = prog?.items && idx === prog.items.reduce((minI, cur, i, arr) => cur.val < arr[minI].val ? i : minI, 0);
                          return (
                            <option key={v.id || idx} value={idx}>
                              #{idx + 1}: {v.name} {itemInfo ? `[${itemInfo.label}]` : ''} {isMin ? '★ (Menor / Base Padrão)' : ''} — Atacado: R$ {(Number(v.wholesalePrice) || 0).toFixed(2)}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                        Custo Atacado Base R$
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={wholesalePrice}
                        onChange={(e) => {
                          const val = sanitizeDecimalTyping(e.target.value);
                          setWholesalePrice(val);
                          if (variations[selectedBaseVarIndex]) {
                            const next = [...variations];
                            next[selectedBaseVarIndex] = { ...next[selectedBaseVarIndex], wholesalePrice: val };
                            setVariations(next);
                          }
                        }}
                        onBlur={() => {
                          const parsed = parseNum(wholesalePrice, 0);
                          setWholesalePrice(parsed);
                          if (variations[selectedBaseVarIndex]) {
                            const next = [...variations];
                            next[selectedBaseVarIndex] = { ...next[selectedBaseVarIndex], wholesalePrice: parsed };
                            setVariations(next);
                          }
                        }}
                        className="input-field py-1.5 text-xs font-extrabold font-mono text-amber-500"
                        placeholder="28"
                      />
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => handleRecalculateVariationsProportionally()}
                        disabled={isCalculatingVariations}
                        className="w-full bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 text-white font-extrabold py-2 px-3 text-xs flex items-center justify-center gap-1.5 shadow-md rounded-lg transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
                      >
                        {isCalculatingVariations ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                            <span>Calculando...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles size={13} className="text-amber-200" />
                            <span>🪄 Calcular com IA</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {variationPricingReport && (
                    <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-purple-500/30 text-[11px] space-y-1 animate-fade-in">
                      <div className="flex items-center justify-between font-bold text-purple-600 dark:text-purple-400 text-[10px] uppercase">
                        <span>✓ Métrica: {variationPricingReport.detectedMetric}</span>
                        <span className="text-amber-500 font-extrabold">Aplicado nas {variations.length} variações!</span>
                      </div>
                      <p className="text-[10px] text-[var(--text-main)] leading-relaxed">
                        {variationPricingReport.analysisSummary}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Bulk Percentage Adjustment Toolbar */}
              {variations.length > 0 && (
                <div className="bg-[var(--bg-surface-hover)] p-3.5 rounded-xl border border-[var(--border-color)] space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2">
                    <span className="font-extrabold text-[var(--text-main)] text-xs flex items-center gap-1.5 uppercase tracking-wider">
                      <Sparkles size={15} className="text-amber-500" /> Reajuste de Preços & Estoque em Massa (% Porcentagem)
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] font-medium">
                      Aplica em todas as {variations.length} variações simultaneamente
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Target Selector */}
                    <div className="flex-1 min-w-[200px]">
                      <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                        O que deseja alterar em massa?
                      </label>
                      <select
                        value={bulkTarget}
                        onChange={(e) => setBulkTarget(e.target.value)}
                        className="input-field py-1.5 text-xs font-semibold"
                      >
                        <option value="wholesale">🏷️ Alterar APENAS Custo Atacado R$ (Manter Revenda Intacta)</option>
                        <option value="retail">💰 Alterar APENAS Sugestão de Revenda R$ (Manter Atacado Intacto)</option>
                        <option value="wholesale_recalc">🔄 Alterar Custo Atacado R$ (E Recalcular Revenda)</option>
                        <option value="retail_recalc">🔄 Alterar Sugestão de Revenda R$ (E Recalcular Atacado)</option>
                        <option value="stock">📦 Definir Estoque Fixo em Massa</option>
                      </select>
                    </div>

                    {bulkTarget !== 'stock' ? (
                      <div className="w-32">
                        <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                          Porcentagem %
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.5"
                            value={bulkPercent}
                            onChange={(e) => setBulkPercent(e.target.value)}
                            className="input-field py-1.5 pr-6 text-xs font-extrabold font-mono text-amber-500"
                            placeholder="+10"
                          />
                          <span className="absolute right-2 top-1.5 font-bold text-xs text-[var(--text-muted)]">%</span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-32">
                        <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                          Qtd Estoque
                        </label>
                        <input
                          type="number"
                          value={bulkStockValue}
                          onChange={(e) => setBulkStockValue(e.target.value)}
                          className="input-field py-1.5 text-xs font-bold font-mono"
                          placeholder="100"
                        />
                      </div>
                    )}

                    {/* Quick Percentage Presets */}
                    {bulkTarget !== 'stock' && (
                      <div className="flex items-center gap-1 self-end pb-0.5">
                        {['+5', '+10', '+15', '+20', '-5', '-10'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setBulkPercent(preset)}
                            className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                              String(bulkPercent) === preset
                                ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                                : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-amber-500/50'
                            }`}
                          >
                            {preset}%
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Action Button */}
                    <div className="self-end pb-0.5 ml-auto">
                      <button
                        type="button"
                        onClick={handleApplyBulkAdjustment}
                        className="btn-gold py-2 px-4 text-xs font-extrabold shadow-md flex items-center gap-1.5"
                      >
                        <RefreshCw size={14} /> Aplicar Reajuste em {variations.length} Variações
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {variations.length === 0 ? (
                <div className="text-center py-10 border-2 border-dashed border-[var(--border-color)] rounded-xl p-6">
                  <Layers size={32} className="mx-auto text-[var(--text-muted)] opacity-50 mb-2" />
                  <p className="text-sm font-bold text-[var(--text-main)]">Nenhuma variação individual cadastrada</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1 mb-3">Este produto está usando o preço fixo e estoque global.</p>
                  <button
                    type="button"
                    onClick={handleAddVariation}
                    className="btn-secondary py-2 px-4 text-xs font-bold"
                  >
                    + Criar Variações do Produto
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[var(--border-color)] rounded-xl">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead className="bg-[var(--bg-surface-hover)] border-b border-[var(--border-color)] text-[var(--text-muted)] uppercase tracking-wider font-bold text-[10px]">
                      <tr>
                        <th className="p-2.5">Nome da Variação</th>
                        <th className="p-2.5">SKU Variação</th>
                        <th className="p-2.5 text-amber-500">Custo Atacado R$ (Fábrica)</th>
                        <th className="p-2.5 text-emerald-500">Sugestão Revenda R$</th>
                        <th className="p-2.5">Estoque (un)</th>
                        <th className="p-2.5">GTIN / EAN</th>
                        <th className="p-2.5 text-center">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-color)] font-medium text-xs">
                      {variations.map((v, idx) => (
                        <tr key={v.id || idx} className="hover:bg-[var(--bg-surface-hover)] transition-colors">
                          <td className="p-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={v.name}
                                onChange={(e) => handleUpdateVariation(idx, 'name', e.target.value)}
                                className="input-field py-1 text-xs font-semibold flex-1"
                              />
                              {idx === selectedBaseVarIndex ? (
                                <span className="shrink-0 text-[10px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30" title="Variação Base de Referência">
                                  ★ Base
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedBaseVarIndex(idx);
                                    if (v.wholesalePrice) setWholesalePrice(v.wholesalePrice);
                                    if (v.price) setSuggestedRetailPrice(v.price);
                                    showNotification(`"${v.name}" selecionada como Variação Base.`);
                                  }}
                                  className="shrink-0 text-[9px] font-bold text-[var(--text-muted)] hover:text-amber-500 bg-[var(--bg-surface-hover)] hover:bg-amber-500/10 px-1.5 py-0.5 rounded border border-[var(--border-color)] transition-colors cursor-pointer"
                                  title="Tornar esta variação a base para o cálculo proporcional"
                                >
                                  Tornar Base
                                </button>
                              )}
                            </div>
                            {v.pricingFormula ? (
                              <span className="inline-block mt-1 text-[9px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30 max-w-full truncate" title={v.pricingFormula}>
                                {v.pricingFormula}
                              </span>
                            ) : idx === selectedBaseVarIndex ? (
                              <span className="inline-block mt-1 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
                                ★ Base de Atacado: R$ {(Number(v.wholesalePrice) || Number(wholesalePrice) || 0).toFixed(2)}
                              </span>
                            ) : null}
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={v.sku || ''}
                              placeholder="SKU..."
                              onChange={(e) => handleUpdateVariation(idx, 'sku', e.target.value)}
                              className="input-field py-1 font-mono text-[11px] uppercase"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={v.wholesalePrice ?? ''}
                              onChange={(e) => handleUpdateVariation(idx, 'wholesalePrice', e.target.value)}
                              onBlur={() => handleBlurVariationPrice(idx, 'wholesalePrice')}
                              className="input-field py-1 text-xs font-extrabold text-amber-500 font-mono"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={v.price ?? ''}
                              onChange={(e) => handleUpdateVariation(idx, 'price', e.target.value)}
                              onBlur={() => handleBlurVariationPrice(idx, 'price')}
                              className="input-field py-1 text-xs font-extrabold text-emerald-500 font-mono"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              value={v.stock}
                              onChange={(e) => handleUpdateVariation(idx, 'stock', parseInt(e.target.value, 10) || 0)}
                              className="input-field py-1 text-xs font-bold w-20"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={v.gtin || ''}
                              placeholder="789..."
                              onChange={(e) => handleUpdateVariation(idx, 'gtin', e.target.value)}
                              className="input-field py-1 font-mono text-[11px]"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteVariation(idx)}
                              className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                              title="Remover Variação"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LOGÍSTICA & EMBALAGEM */}
          {activeTab === 'logistics' && (
            <div className="space-y-4">
              <div className="bg-indigo-500/10 p-4 rounded-xl border border-indigo-500/30 space-y-2">
                <span className="font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Package size={15} /> Dimensões da Embalagem para Frete (Correios & Transportadoras)
                </span>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Estes dados são essenciais para a integração automatizada de cálculo de frete (Melhor Envio, Frenet, Shopee Logistics).
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Peso do Pacote (kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="input-field font-extrabold text-sm text-indigo-600 dark:text-indigo-400"
                  />
                  <span className="text-[10px] text-[var(--text-muted)] mt-1 block">ex: 0.50 kg = 500 gramas</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Comprimento (cm)</label>
                  <input
                    type="number"
                    required
                    value={lengthCm}
                    onChange={(e) => setLengthCm(e.target.value)}
                    className="input-field font-bold text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Largura (cm)</label>
                  <input
                    type="number"
                    required
                    value={widthCm}
                    onChange={(e) => setWidthCm(e.target.value)}
                    className="input-field font-bold text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Altura (cm)</label>
                  <input
                    type="number"
                    required
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="input-field font-bold text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-color)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Prazo de Produção / Postagem (Dias Úteis)</label>
                  <input
                    type="number"
                    required
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(e.target.value)}
                    className="input-field font-bold text-sm"
                  />
                  <span className="text-[10px] text-[var(--text-muted)] mt-1 block">Dias necessários na fábrica antes de despachar o pedido.</span>
                </div>

                <div className="p-3 bg-[var(--bg-surface-hover)] rounded-xl border border-[var(--border-color)] flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[var(--text-main)] block">Volume Cúbico Embalado</span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {(lengthCm * widthCm * heightCm).toLocaleString()} cm³
                    </span>
                  </div>
                  <Package className="text-indigo-500" size={24} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DADOS FISCAIS */}
          {activeTab === 'fiscal' && (
            <div className="space-y-4">
              <div className="bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/30 space-y-2">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <FileText size={15} /> Dados Tributários para Emissão de Nota Fiscal NFe / NF-e
                </span>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Informações fiscais sincronizadas com o arquivo da Shopee para emissão automatizada de NF de faturamento.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[var(--text-muted)] uppercase">NCM (Nomenclatura Mercosul)</label>
                    <button
                      type="button"
                      disabled={isGeneratingAi}
                      onClick={handleAiGenerateDescAndNcm}
                      className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 disabled:opacity-50"
                      title="Sugerir NCM Fiscal via IA"
                    >
                      {isGeneratingAi ? <Loader2 size={11} className="animate-spin text-amber-500" /> : <Sparkles size={11} />}
                      <span>IA NCM</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={ncm}
                    onChange={(e) => setNcm(e.target.value)}
                    className="input-field font-mono font-bold text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">CEST (Substituição Tributária)</label>
                  <input
                    type="text"
                    value={cest}
                    placeholder="Opcional..."
                    onChange={(e) => setCest(e.target.value)}
                    className="input-field font-mono font-bold text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Unidade de Medida Comercial</label>
                  <input
                    type="text"
                    value={measureUnit}
                    onChange={(e) => setMeasureUnit(e.target.value)}
                    className="input-field font-semibold text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">CFOP (Venda Mesmo Estado)</label>
                  <input
                    type="text"
                    value={cfopSame}
                    onChange={(e) => setCfopSame(e.target.value)}
                    className="input-field font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">CFOP (Venda Outro Estado)</label>
                  <input
                    type="text"
                    value={cfopDiff}
                    onChange={(e) => setCfopDiff(e.target.value)}
                    className="input-field font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">CSOSN / Situação Tributária (Simples Nacional)</label>
                <input
                  type="text"
                  value={csosn}
                  onChange={(e) => setCsosn(e.target.value)}
                  className="input-field font-medium text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Origem da Mercadoria</label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="input-field font-medium text-xs"
                />
              </div>
            </div>
          )}

          {/* TAB 5: GALERIA DE FOTOS HD */}
          {activeTab === 'gallery' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-amber-500/10 p-3.5 rounded-xl border border-amber-500/30">
                <div>
                  <h4 className="font-bold text-amber-600 dark:text-amber-400 text-xs flex items-center gap-1.5">
                    <ImageIcon size={16} /> Fotos em Alta Definição ({images.length})
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Clique em qualquer foto para defini-la como a Foto Capa oficial do catálogo.
                  </p>
                </div>
                {images.length > 0 && (
                  <button
                    type="button"
                    onClick={handleOptimizeAllImages}
                    className="btn-secondary text-[11px] py-1.5 px-3 font-bold text-amber-500 border border-amber-500/40 hover:bg-amber-500/10 flex items-center gap-1.5 shrink-0"
                    title="Converte automaticamente links da Temu, Mercado Livre e outros para JPEG HD compatível com a Shopee"
                  >
                    <Sparkles size={14} /> Converter Fotos p/ Shopee (JPEG HD)
                  </button>
                )}
              </div>

              {/* Upload Dropzone via Supabase Storage */}
              <div className="pt-1">
                <ImageUploadDropzone
                  images={images}
                  onImagesChange={setImages}
                  primaryImage={image}
                  onPrimaryImageChange={setImage}
                  maxImages={12}
                  label="Adicionar Fotos em Alta Resolução (Upload Direto no Storage)"
                />
              </div>

              {/* Image Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
                {images.map((imgUrl, idx) => {
                  const isCover = image === imgUrl || (idx === 0 && !image);
                  return (
                    <div
                      key={idx}
                      className={`group relative rounded-xl overflow-hidden border-2 transition-all bg-[var(--bg-surface-hover)] ${
                        isCover ? 'border-amber-500 ring-2 ring-amber-500/30 shadow-lg' : 'border-[var(--border-color)] hover:border-slate-400'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Foto ${idx + 1}`}
                        className="w-full h-32 object-cover"
                      />
                      
                      {isCover && (
                        <span className="absolute top-1.5 left-1.5 bg-amber-500 text-white font-extrabold text-[9px] px-2 py-0.5 rounded-full shadow flex items-center gap-1">
                          <Star size={10} fill="currentColor" /> CAPA
                        </span>
                      )}

                      <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-2">
                        {!isCover && (
                          <button
                            type="button"
                            onClick={() => handleSetCoverImage(imgUrl)}
                            className="w-full bg-amber-500 text-white font-bold text-[10px] py-1 px-2 rounded-lg shadow hover:bg-amber-400 transition-colors flex items-center justify-center gap-1"
                          >
                            <Star size={11} /> Definir Capa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="w-full bg-red-600/90 text-white font-bold text-[10px] py-1 px-2 rounded-lg shadow hover:bg-red-500 transition-colors flex items-center justify-center gap-1"
                        >
                          <Trash2 size={11} /> Excluir
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Modal Footer Controls */}
          <div className="pt-4 border-t border-[var(--border-color)] flex flex-col sm:flex-row justify-between items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDelete}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-500/10 flex items-center gap-1.5 transition-colors"
              >
                <Trash2 size={15} /> Excluir Produto
              </button>

              {status === 'approved' ? (
                <button
                  type="button"
                  onClick={() => setStatus('rascunho')}
                  className="bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 text-amber-500 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                  title="Mover produto de volta para os rascunhos"
                >
                  <FileEdit size={14} /> Mover para Rascunho
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus('approved')}
                  className="bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-500 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                  title="Ativar produto e publicar no catálogo"
                >
                  <Play size={14} /> Ativar Produto
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${
                status === 'approved' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30' : 'bg-amber-500/10 text-amber-500 border border-amber-500/30'
              }`}>
                Status: {status === 'approved' ? '🟢 Ativo' : '🟡 Rascunho'}
              </span>

              <button type="button" onClick={onClose} className="btn-secondary py-2.5 px-4 text-xs font-semibold">
                Cancelar
              </button>
              <button type="submit" className="btn-gold py-2.5 px-6 text-xs font-bold shadow-md flex items-center gap-1.5">
                <Save size={15} /> Salvar Ficha do Produto
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
