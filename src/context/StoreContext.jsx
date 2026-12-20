import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { initialProducts } from '../data/initialProducts';
import { 
  getSupabaseClient, 
  getSupabaseCredentials, 
  saveSupabaseCredentials, 
  testSupabaseConnection, 
  syncToSupabase,
  signUpWithSupabase,
  signInWithSupabase,
  signOutWithSupabase,
  sendPasswordResetEmail,
  updatePasswordWithSupabase,
  getCurrentSupabaseUser,
  subscribeToRealtimeOrders
} from '../lib/supabase';
import {
  notifyResellerViaWhatsApp,
  openWhatsAppNotification,
  buildWhatsAppLink,
  generateWhatsAppMessage,
  NOTIFICATION_EVENTS
} from '../services/whatsappNotification';
import { normalizeCategoryName, normalizeCategoryList } from '../lib/categoryTranslations';
import { 
  getAllActiveFonts, 
  registerCustomFont, 
  removeFontById, 
  restoreDefaultFonts 
} from '../utils/textMetrics';
import { buildFiscalOrderData } from '../utils/fiscalOrderFlow';
import { 
  normalizeProductionStatus, 
  getNextProductionStage, 
  getPrevProductionStage, 
  getStageInfo,
  PRODUCTION_STAGES 
} from '../utils/productionCycle';
import { 
  notifyOrderToTelegram, 
  notifyOrderStatusToTelegram,
  notifyWalletRechargeToTelegram,
  openTelegramShare,
  buildTelegramShareLink,
  TELEGRAM_BOT_URL
} from '../services/telegramNotification';

const StoreContext = createContext();

/**
 * Sanitiza promessas irreais do Hero (ex.: "Margem de 300%") para refletir a margem líquida real da vitrine.
 */
function sanitizeHeroSettings(hero) {
  if (!hero || typeof hero !== 'object') return hero;
  const fixStr = (val) => {
    if (typeof val !== 'string') return val;
    if (/300\s*%/i.test(val)) {
      return val.replace(/margem\s*(?:de|até)?\s*300\s*%/gi, 'Margem de 40% a 150%').replace(/300\s*%/gi, '40% a 150%');
    }
    return val;
  };
  return {
    ...hero,
    badge: fixStr(hero.badge),
    title: fixStr(hero.title),
    subtitle: fixStr(hero.subtitle),
    bullet3Title: fixStr(hero.bullet3Title),
    bullet3Subtitle: fixStr(hero.bullet3Subtitle)
  };
}

import { getInitialBookmarkletData } from '../utils/bookmarklet';
import {
  resolveSmartNcm,
  resolveSmartFiscalDetails,
  serializeProductForSupabase,
  deserializeProductFromSupabase,
  ensureCategoriesInSupabase,
  safeSyncProductToSupabase,
  safeSyncProductsBatchToSupabase
} from '../utils/productSerialization';
import { validateOrder } from '../validators/schemas';
import { DEFAULT_TERMS_OF_SERVICE, DEFAULT_PRIVACY_POLICY } from '../data/legalDocuments';
import { playNotificationSound } from '../utils/audioAlert';
import {
  applySizeTableToProductsBatch,
  applyFixedPriceToProductsBatch
} from '../utils/bulkSizePricing';

// Re-exportações modulares para manter compatibilidade integral
export {
  getInitialBookmarkletData,
  resolveSmartNcm,
  resolveSmartFiscalDetails,
  serializeProductForSupabase,
  deserializeProductFromSupabase,
  ensureCategoriesInSupabase,
  safeSyncProductToSupabase,
  safeSyncProductsBatchToSupabase
};

export const StoreProvider = ({ children }) => {
  const broadcastSync = (key, data) => {
    if (typeof window === 'undefined') return;
    try {
      const channel = new BroadcastChannel('smd_drop_sync_channel');
      channel.postMessage({ type: 'SYNC_FIELD_UPDATE', key, data });
      channel.close();
    } catch (e) {}
  };

  // Theme Management (Default: 'light' Luxe)
  const [theme, setTheme] = useState('light');

  // View Mode: 'reseller' or 'factory' (Acesso fabril validado por isAdmin no App.jsx)
  const [viewMode, setViewModeState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_view_mode');
      if (saved === 'factory' || saved === 'reseller') return saved;
    }
    return 'reseller';
  });

  const setViewMode = (mode) => {
    setViewModeState(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('smd_view_mode', mode);
    }
  };

  // Admin Auth State & Persistence
  const [adminEmail, setAdminEmail] = useState('geovancalado@gmail.com');
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hash || '';
      return h.includes('type=recovery') || h.includes('access_token=');
    }
    return false;
  });

  const [currentUser, setCurrentUserState] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedUser = localStorage.getItem('smd_current_user');
      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          if (parsed && parsed.email) {
            return parsed;
          }
        } catch {}
      }
    }
    return null; // Visitantes não logados iniciam sem sessão privilegiada
  });

  const setCurrentUser = (user) => {
    setCurrentUserState(user);
    if (typeof window !== 'undefined') {
      if (user) {
        localStorage.setItem('smd_current_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('smd_current_user');
      }
    }
  };

  // Global Magic Import Modal State (Initialized Synchronously)
  const [magicImportInitialData, setMagicImportInitialData] = useState(getInitialBookmarkletData);
  const [isMagicImportOpen, setIsMagicImportOpen] = useState(() => !!getInitialBookmarkletData());

  // Clean URL parameters after initial render if captured
  useEffect(() => {
    if (isMagicImportOpen && magicImportInitialData) {
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
      }
      showNotification('⚡ Produto capturado com o Botão Mágico!');
    }
  }, []);

  const openMagicImport = (data = null) => {
    if (data) setMagicImportInitialData(data);
    setIsMagicImportOpen(true);
  };

  const closeMagicImport = () => {
    setIsMagicImportOpen(false);
  };

  // Users List (Resellers Managed by Factory Admin)
  const [users, setUsersState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_users');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {}
      }
    }
    return [];
  });

  const setUsers = (usrs) => {
    setUsersState((prev) => {
      const next = typeof usrs === 'function' ? usrs(prev) : usrs;
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_users', JSON.stringify(next));
        broadcastSync('users', next);
      }
      return next;
    });
  };

  // Dynamic Categories State (Normalizado para Português)
  const [categories, setCategoriesState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_categories');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return normalizeCategoryList(parsed);
        } catch (e) {}
      }
    }
    return [];
  });

  const setCategories = (cats) => {
    setCategoriesState((prev) => {
      const raw = typeof cats === 'function' ? cats(prev) : cats;
      const next = normalizeCategoryList(raw);
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_categories', JSON.stringify(next));
        broadcastSync('categories', next);
      }
      return next;
    });
  };

  // Factory Materials Catalog (Calibrated Competitive Industrial Pricing Table)
  const defaultInitialMaterials = [
    {
      id: 'mat-mdf-cru',
      name: 'MDF 6mm',
      factoryCostPerM2: 69.44, // Custo Gestor Pro CNC: Chapa 1800x1200mm a R$ 150 (R$ 69,44/m²)
      wholesalePricePerM2: 115.00,
      suggestedPricePerM2: 180.00,
      style: 'madeira',
      leadTimeDays: 2,
      description: 'MDF 6mm Industrial (Chapa 1800x1200mm a R$ 150). Padrão Gestor Pro CNC.'
    },
    {
      id: 'mat-pvc-branco',
      name: 'PVC Expandido (Branco)',
      factoryCostPerM2: 55.00,
      wholesalePricePerM2: 140.00,
      suggestedPricePerM2: 290.00,
      style: 'prata',
      leadTimeDays: 2,
      description: 'Leve e resistente à umidade, ideal para letras e placas decorativas.'
    },
    {
      id: 'mat-mdf-pvc-pintado',
      name: 'MDF 6mm ou PVC Pintado',
      factoryCostPerM2: 94.44, // MDF 6mm (R$ 69,44) + Pintura/Primer (R$ 25/m²)
      wholesalePricePerM2: 155.00,
      suggestedPricePerM2: 295.00,
      style: 'preto',
      leadTimeDays: 3,
      description: 'Personalizado com pintura laca/esmalte e acabamento fosco ou brilhante.'
    },
    {
      id: 'mat-acm',
      name: 'ACM (Alumínio Composto)',
      factoryCostPerM2: 85.00,
      wholesalePricePerM2: 195.00,
      suggestedPricePerM2: 390.00,
      style: 'prata',
      leadTimeDays: 3,
      description: 'Metálico e moderno, para fachadas, letreiros externos e painéis.'
    },
    {
      id: 'mat-acrilico-luxo',
      name: 'Acrílico Premium (Luxo)',
      factoryCostPerM2: 130.00,
      wholesalePricePerM2: 280.00,
      suggestedPricePerM2: 590.00,
      style: 'dourado',
      leadTimeDays: 3,
      description: 'Corte a laser de alta precisão em acrílico cast nobre espelhado.'
    }
  ];

  const [materials, setMaterialsState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_materials');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const repairedRaw = parsed.map((m) => {
              // Sincronização direta com a tabela do Gestor Pro CNC (apenas MDF Cru -> MDF 6mm)
              const lowName = (m.name || '').trim().toLowerCase();
              if (m.id === 'mat-mdf-cru' || lowName === 'mdf cru' || lowName === 'mdf 6mm') {
                return {
                  ...m,
                  id: 'mat-mdf-cru',
                  name: 'MDF 6mm',
                  factoryCostPerM2: 69.44,
                  wholesalePricePerM2: 115.00,
                  suggestedPricePerM2: 180.00,
                  description: 'MDF 6mm Industrial (Chapa 1800x1200mm a R$ 150). Padrão Gestor Pro CNC.',
                  isCustomEdited: false
                };
              }
              if (m.id === 'mat-mdf-pvc-pintado') {
                return {
                  ...m,
                  id: 'mat-mdf-pvc-pintado',
                  name: 'MDF 6mm ou PVC Pintado',
                  factoryCostPerM2: 94.44,
                  wholesalePricePerM2: 155.00,
                  suggestedPricePerM2: 295.00,
                  isCustomEdited: false
                };
              }

              const match = defaultInitialMaterials.find(
                (d) => d.id === m.id || d.name?.toLowerCase() === (m.name || '').toLowerCase()
              );
              let cost = Number(m.factoryCostPerM2 ?? 0);
              let wholesale = Number(m.wholesalePricePerM2 ?? 0);
              let suggested = Number(m.suggestedPricePerM2 ?? 0);
              const isCustom = Boolean(m.isCustomEdited);
              
              if (!isCustom && match) {
                if (cost === 0 || cost >= 180) cost = match.factoryCostPerM2;
                if (wholesale >= 400 && match.id === 'mat-acrilico-luxo') wholesale = match.wholesalePricePerM2;
                if (wholesale >= 200 && match.id === 'mat-pvc-branco') wholesale = match.wholesalePricePerM2;
                if (wholesale >= 300 && match.id === 'mat-acm') wholesale = match.wholesalePricePerM2;
                suggested = match.suggestedPricePerM2;
              }
              if (cost === 0) cost = match?.factoryCostPerM2 || 69.44;
              if (wholesale === 0) wholesale = match?.wholesalePricePerM2 || 115.00;
              if (suggested === 0) suggested = match?.suggestedPricePerM2 || 180.00;

              return {
                ...m,
                factoryCostPerM2: cost,
                wholesalePricePerM2: wholesale,
                suggestedPricePerM2: suggested,
                isCustomEdited: isCustom
              };
            });
            const dedupMap = new Map();
            repairedRaw.forEach((item) => {
              if (!dedupMap.has(item.id)) dedupMap.set(item.id, item);
            });
            const repaired = Array.from(dedupMap.values());
            localStorage.setItem('smd_materials', JSON.stringify(repaired));
            return repaired;
          }
        } catch (e) {}
      }
    }
    return defaultInitialMaterials;
  });

  const setMaterials = (mats) => {
    setMaterialsState((prev) => {
      const next = typeof mats === 'function' ? mats(prev) : mats;
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_materials', JSON.stringify(next));
        broadcastSync('materials', next);
      }
      return next;
    });
  };

  const addMaterial = (newMat) => {
    const item = {
      id: 'mat-' + Date.now(),
      name: newMat.name || 'Novo Material',
      factoryCostPerM2: Number(newMat.factoryCostPerM2) || 180,
      wholesalePricePerM2: Number(newMat.wholesalePricePerM2) || 530,
      suggestedPricePerM2: Number(newMat.suggestedPricePerM2) || 800,
      style: newMat.style || 'dourado',
      leadTimeDays: Number(newMat.leadTimeDays) || 3,
      description: newMat.description || 'Material fabril sob medida.',
      isCustomEdited: true
    };
    setMaterialsState((prev) => {
      const updated = [item, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_materials', JSON.stringify(updated));
        broadcastSync('materials', updated);
      }
      return updated;
    });
    showNotification(`Material "${item.name}" adicionado com sucesso!`);

    syncToSupabase('materials', {
      id: item.id,
      name: item.name,
      factory_cost_per_m2: item.factoryCostPerM2,
      wholesale_price_per_m2: item.wholesalePricePerM2,
      suggested_price_per_m2: item.suggestedPricePerM2,
      style: item.style,
      lead_time_days: item.leadTimeDays,
      description: item.description,
      is_custom_edited: true
    });
  };

  const updateMaterial = (id, updatedFields) => {
    let updatedItem = null;
    setMaterialsState((prev) => {
      const updated = prev.map((m) => {
        if (m.id === id) {
          updatedItem = { ...m, ...updatedFields, isCustomEdited: true };
          return updatedItem;
        }
        return m;
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_materials', JSON.stringify(updated));
        broadcastSync('materials', updated);
      }
      return updated;
    });
    showNotification('Valores do material atualizados com sucesso!');

    if (updatedItem) {
      syncToSupabase('materials', {
        id: updatedItem.id,
        name: updatedItem.name,
        factory_cost_per_m2: Number(updatedItem.factoryCostPerM2),
        wholesale_price_per_m2: Number(updatedItem.wholesalePricePerM2),
        suggested_price_per_m2: Number(updatedItem.suggestedPricePerM2),
        style: updatedItem.style,
        lead_time_days: Number(updatedItem.leadTimeDays),
        description: updatedItem.description,
        is_custom_edited: true
      });
    }
  };

  const deleteMaterial = (id) => {
    const updated = materials.filter((m) => m.id !== id);
    setMaterials(updated);
    showNotification('Material removido.');

    const client = getSupabaseClient();
    if (client) {
      client.from('materials').delete().eq('id', id).then(() => {});
    }
  };

  // Fonts State (Fontes CNC Laser & Tipografias Gerenciadas no Admin)
  const [fonts, setFontsState] = useState(() => getAllActiveFonts());

  const addCustomFont = async (fontData) => {
    try {
      const newMeta = await registerCustomFont(fontData);
      setFontsState(getAllActiveFonts());
      showNotification(`✨ Fonte "${newMeta.name}" adicionada com sucesso!`);
      return newMeta;
    } catch (err) {
      showNotification(`❌ ${err.message || 'Erro ao adicionar fonte'}`);
      throw err;
    }
  };

  const removeFont = async (fontId) => {
    try {
      await removeFontById(fontId);
      setFontsState(getAllActiveFonts());
      showNotification('Fonte removida.');
      return true;
    } catch (err) {
      showNotification(`❌ ${err.message || 'Erro ao remover fonte'}`);
      throw err;
    }
  };

  const restoreFonts = () => {
    const list = restoreDefaultFonts();
    setFontsState(list);
    showNotification('Fontes padrão restauradas!');
  };

  // Products State (Normalizado automaticamente para Português)
  const [products, setProductsState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_products');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.map((p) => ({
              ...p,
              category: normalizeCategoryName(p.category)
            }));
          }
        } catch (e) {}
      }
    }
    return [];
  });

  const [isInitialLoading, setIsInitialLoading] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_products');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return false;
        } catch {}
      }
    }
    return true;
  });

  const [isSettingsLoaded, setIsSettingsLoaded] = useState(() => {
    if (typeof window !== 'undefined') {
      return Boolean(localStorage.getItem('smd_company_settings'));
    }
    return false;
  });

  const pendingDeleteIdsRef = useRef(new Set());
  const productsRef = useRef(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  const setProducts = (prods) => {
    setProductsState((prev) => {
      const raw = typeof prods === 'function' ? prods(prev) : prods;
      const next = Array.isArray(raw)
        ? raw.map((p) => (p.category ? { ...p, category: normalizeCategoryName(p.category) } : p))
        : raw;
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_products', JSON.stringify(next));
        broadcastSync('products', next);
      }
      return next;
    });
  };

  // Reseller Suggested Products (Pending Approval by Admin)
  const [pendingProducts, setPendingProductsState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_pending_products');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) {}
      }
    }
    return [];
  });

  const setPendingProducts = (pProds) => {
    setPendingProductsState((prev) => {
      const next = typeof pProds === 'function' ? pProds(prev) : pProds;
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_pending_products', JSON.stringify(next));
        broadcastSync('pendingProducts', next);
      }
      return next;
    });
  };

  // Reseller Cart
  const [cart, setCart] = useState([]);

  // Reseller Wallet & Prepaid Balance State
  const [walletBalance, setWalletBalanceState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_wallet_balance');
      if (saved !== null && !isNaN(Number(saved))) {
        return Number(saved);
      }
    }
    return 0.00; // Saldo real padrão (R$ 0,00)
  });

  const [walletTransactions, setWalletTransactionsState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_wallet_transactions');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) {}
      }
    }
    return []; // Histórico real padrão limpo
  });

  const resetWalletToZero = () => {
    setWalletBalanceState(0);
    setWalletTransactionsState([]);
    if (typeof window !== 'undefined') {
      localStorage.setItem('smd_wallet_balance', '0');
      localStorage.setItem('smd_wallet_transactions', JSON.stringify([]));
    }
    showNotification('Saldo de simulação zerado! A carteira agora opera em modo real com R$ 0,00.', 'success');
  };

  const addWalletFunds = ({ amount, description = 'Recarga via PIX Instantâneo', txid = null }) => {
    const numAmount = Math.max(0, Number(amount) || 0);
    if (numAmount <= 0) return false;

    setWalletBalanceState((prev) => {
      const next = Number((prev + numAmount).toFixed(2));
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_wallet_balance', String(next));
      }
      return next;
    });

    const newTx = {
      id: 'WTX-' + Date.now(),
      txid: txid || null,
      type: 'credit',
      amount: numAmount,
      description,
      date: new Date().toISOString()
    };

    setWalletTransactionsState((prev) => {
      const next = [newTx, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_wallet_transactions', JSON.stringify(next));
      }
      return next;
    });

    showNotification(`💰 R$ ${numAmount.toFixed(2)} adicionados à sua carteira com sucesso!`, 'success');

    // Notificar no Telegram (@smddropbot)
    notifyWalletRechargeToTelegram({
      resellerName: currentUser?.name || 'Revendedor',
      resellerEmail: currentUser?.email || '',
      amount: numAmount,
      method: description
    });

    return true;
  };

  const deductWalletFunds = async ({ amount, orderId, description }) => {
    const numAmount = Math.max(0, Number(amount) || 0);
    if (numAmount <= 0) return false;
    if (walletBalance < numAmount) {
      showNotification(`Saldo insuficiente na carteira (Disponível: R$ ${walletBalance.toFixed(2)}).`, 'error');
      return false;
    }

    const client = getSupabaseClient();
    if (client && currentUser?.id) {
      try {
        const { data: newBalance, error } = await client.rpc('debit_reseller_wallet', {
          p_order_id: String(orderId || ''),
          p_amount: numAmount,
          p_description: description || `Pagamento Pedido ${orderId || ''}`
        });
        if (error) {
          showNotification(error.message || 'Não foi possível debitar o saldo no servidor.', 'error');
          return false;
        }
        if (typeof newBalance === 'number') {
          setWalletBalanceState(Number(newBalance));
          if (typeof window !== 'undefined') {
            localStorage.setItem('smd_wallet_balance', String(newBalance));
          }
        }
      } catch (err) {
        console.warn('[Wallet Debit RPC Warning]:', err.message);
      }
    }

    setWalletBalanceState((prev) => {
      const next = Math.max(0, Number((prev - numAmount).toFixed(2)));
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_wallet_balance', String(next));
      }
      return next;
    });

    const newTx = {
      id: 'WTX-' + Date.now(),
      type: 'debit',
      amount: numAmount,
      description: description || `Pagamento Pedido ${orderId || ''}`,
      date: new Date().toISOString()
    };

    setWalletTransactionsState((prev) => {
      const next = [newTx, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_wallet_transactions', JSON.stringify(next));
      }
      return next;
    });

    return true;
  };

  // Orders State (Normalizado e seguro contra valores nulos)
  const [orders, setOrdersState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_orders');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.map((o) => {
              const dMode = o.dispatchMode || o.dispatch_mode || 'marketplace_label';
              const isMkt = dMode === 'marketplace_label' || Boolean(o.labelPdf || o.label_pdf_url);
              let custData = o.customerData;
              let custName = o.customerName || (custData && custData.name);

              if (isMkt && (!custName || custName === 'Carlos Alberto Santos' || custName === 'Cliente Final')) {
                custName = `Conforme Etiqueta (${o.marketplace || 'Marketplace'})`;
                custData = {
                  ...custData,
                  name: custName,
                  city: 'Destino da Etiqueta',
                  state: 'BR'
                };
              }

              return {
              ...o,
              wholesaleTotal: Number(o.wholesaleTotal ?? o.wholesale_total ?? o.total ?? 0) || 0,
              total: Number(o.total ?? o.wholesaleTotal ?? o.wholesale_total ?? 0) || 0,
              resellerName: o.resellerName || o.reseller_name || 'Revendedor',
              dispatchMode: o.dispatchMode || o.dispatch_mode || 'marketplace_label',
              marketplace: o.marketplace || 'Mercado Livre',
              fiscalData: o.fiscalData || null,
              items: Array.isArray(o.items) ? o.items.map((it) => ({
                ...it,
                unitWholesalePrice: Number(it.unitWholesalePrice ?? it.price ?? 0) || 0
              })) : []
            };
          });
          }
        } catch (e) {}
      }
    }
    return [];
  });

  const setOrders = (ords) => {
    setOrdersState((prev) => {
      const raw = typeof ords === 'function' ? ords(prev) : ords;
      const next = Array.isArray(raw)
        ? raw.map((o) => ({
            ...o,
            wholesaleTotal: Number(o.wholesaleTotal ?? o.wholesale_total ?? o.total ?? 0) || 0,
            total: Number(o.total ?? o.wholesaleTotal ?? o.wholesale_total ?? 0) || 0,
            resellerName: o.resellerName || o.reseller_name || 'Revendedor',
            dispatchMode: o.dispatchMode || o.dispatch_mode || 'marketplace_label',
            marketplace: o.marketplace || 'Mercado Livre',
            fiscalData: o.fiscalData || null,
            items: Array.isArray(o.items) ? o.items.map((it) => ({
              ...it,
              unitWholesalePrice: Number(it.unitWholesalePrice ?? it.price ?? 0) || 0
            })) : []
          }))
        : raw;
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_orders', JSON.stringify(next));
        broadcastSync('orders', next);
      }
      return next;
    });
  };

  const resetSystemForProduction = async () => {
    if (currentUser?.role !== 'admin') {
      showNotification('Acesso negado: apenas o administrador pode resetar o sistema.', 'error');
      return false;
    }
    setProducts([]);
    setCategories([]);
    setOrders([]);
    setPendingProducts([]);
    setUsers([]);
    setCart([]);

    if (typeof window !== 'undefined') {
      localStorage.removeItem('smd_products');
      localStorage.removeItem('smd_categories');
      localStorage.removeItem('smd_orders');
      localStorage.removeItem('smd_pending_products');
      localStorage.removeItem('smd_users');
      localStorage.removeItem('smd_cart');
    }

    const client = getSupabaseClient();
    if (client) {
      try {
        await client.from('order_items').delete().neq('id', '___');
        await client.from('orders').delete().neq('id', '___');
        await client.from('products').delete().neq('id', '___');
        await client.from('categories').delete().neq('id', '___');
      } catch (err) {
        console.error('Erro ao zerar Supabase:', err);
      }
    }

    showNotification('🧹 Sistema e Banco de Dados Zerados com Sucesso! Prontíssimo para Produção.', 'success');
  };

  const restoreFullBackup = (backupData) => {
    if (!backupData || typeof backupData !== 'object') {
      showNotification('Arquivo de backup inválido.', 'error');
      return false;
    }
    if (Array.isArray(backupData.products)) {
      setProducts(backupData.products);
    }
    if (Array.isArray(backupData.categories)) {
      setCategories(backupData.categories);
    }
    if (Array.isArray(backupData.materials)) {
      setMaterials(backupData.materials);
    }
    if (Array.isArray(backupData.orders)) {
      setOrders(backupData.orders);
    }
    if (Array.isArray(backupData.users)) {
      setUsers(backupData.users);
    }
    if (Array.isArray(backupData.pendingProducts)) {
      setPendingProducts(backupData.pendingProducts);
    }
    if (backupData.companySettings) {
      updateCompanySettings(backupData.companySettings);
    }
    showNotification('🎉 Backup completo restaurado com sucesso no sistema!', 'success');
    return true;
  };

  // Notifications Toast
  const [notification, setNotification] = useState(null);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Auth Functions (100% autenticadas via Supabase Auth)
  const loginAsAdmin = async (email, password) => {
    if (!email || !password || String(password).length < 6) {
      showNotification('Informe o e-mail e a senha de administrador.', 'error');
      return false;
    }

    const res = await signInWithSupabase({ email: email.trim().toLowerCase(), password });
    if (!res.success || !res.user) {
      showNotification(
        res.error === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : (res.error || 'Falha na autenticação.'),
        'error'
      );
      return false;
    }

    const isAllowedAdmin =
      res.user.role === 'admin' ||
      (res.user.email || '').toLowerCase() === adminEmail.toLowerCase();

    if (!isAllowedAdmin) {
      await signOutWithSupabase().catch(() => {});
      showNotification('Acesso negado: esta conta não possui perfil de administrador.', 'error');
      return false;
    }

    const adminUser = {
      ...res.user,
      role: 'admin',
      tier: 'Administrador',
      discountPercent: 0
    };
    setCurrentUser(adminUser);
    setViewMode('factory');
    showNotification('Autenticado como Administrador da Fábrica!');
    return true;
  };

  // Baixa Automática de Matéria-Prima (Chapas de Acrílico / MDF / ACM) na Linha de Produção
  const deductRawMaterialsForOrder = (order) => {
    if (!order || !order.items || order.items.length === 0) return;

    let hasCriticalStock = false;
    let criticalMaterialName = '';

    setMaterialsState((prevMaterials) => {
      const updatedMaterials = prevMaterials.map((mat) => {
        let deductedM2 = 0;

        order.items.forEach((item) => {
          const itemName = (item.title || item.name || '').toLowerCase();
          const itemMat = (item.material || item.category || '').toLowerCase();
          const matName = (mat.name || '').toLowerCase();

          const matches =
            itemMat.includes(mat.style?.toLowerCase() || '') ||
            itemMat.includes(matName) ||
            itemName.includes(matName) ||
            (mat.style && itemName.includes(mat.style.toLowerCase()));

          if (matches) {
            let areaM2 = 0.12;
            if (item.width && item.height) {
              areaM2 = (Number(item.width) / 100) * (Number(item.height) / 100);
            } else if (item.dimensions) {
              const dimMatch = String(item.dimensions).match(/(\d+)\s*[xX]\s*(\d+)/);
              if (dimMatch) {
                areaM2 = (Number(dimMatch[1]) / 100) * (Number(dimMatch[2]) / 100);
              }
            }
            const qty = Number(item.qty || item.quantity || 1);
            deductedM2 += areaM2 * qty;
          }
        });

        if (deductedM2 > 0) {
          const currentStock = Number(mat.stockM2 ?? 20);
          const newStock = Math.max(0, Math.round((currentStock - deductedM2) * 100) / 100);
          const minStock = Number(mat.minStockM2 ?? 4);

          if (newStock <= minStock) {
            hasCriticalStock = true;
            criticalMaterialName = mat.name;
          }

          return {
            ...mat,
            stockM2: newStock,
            lastDeductionAt: new Date().toISOString()
          };
        }

        return mat;
      });

      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_materials', JSON.stringify(updatedMaterials));
      }

      return updatedMaterials;
    });

    if (hasCriticalStock) {
      showNotification(`⚠️ Alerta de Estoque: Chapa "${criticalMaterialName}" atingiu o estoque mínimo de reposição!`, 'warning');
    }
  };

  const loginAsReseller = async (email, password) => {
    if (!email || !password || typeof password !== 'string' || password.length < 6) {
      showNotification('Informe um e-mail válido e senha com no mínimo 6 caracteres.', 'error');
      return false;
    }

    try {
      const res = await signInWithSupabase({ email: email.trim().toLowerCase(), password });
      if (!res.success || !res.user) {
        showNotification(
          res.error === 'Invalid login credentials'
            ? 'E-mail ou senha incorretos.'
            : (res.error || 'Não foi possível autenticar.'),
          'error'
        );
        return false;
      }

      const authenticatedUser = res.user;
      const isAdminUser =
        authenticatedUser.role === 'admin' ||
        (authenticatedUser.email || '').toLowerCase() === adminEmail.toLowerCase();

      setCurrentUser(authenticatedUser);
      if (authenticatedUser.walletBalance !== undefined) {
        setWalletBalanceState(Number(authenticatedUser.walletBalance) || 0);
      }
      setViewMode(isAdminUser ? 'factory' : 'reseller');
      showNotification(isAdminUser ? '👑 Autenticado como Administrador da Fábrica!' : `Bem-vindo, ${authenticatedUser.name}!`);
      return true;
    } catch (e) {
      showNotification(`Erro de autenticação: ${e.message}`, 'error');
      return false;
    }
  };

  const registerReseller = async (userData) => {
    const sanitize = (str) => (typeof str === 'string' ? str.replace(/<[^>]*>?/gm, '').trim() : '');

    const userEmail = sanitize(userData.email).toLowerCase();
    const password = userData.password;

    if (!userEmail || !password || password.length < 6) {
      showNotification('Informe e-mail válido e senha com no mínimo 6 caracteres.', 'error');
      return false;
    }

    try {
      const res = await signUpWithSupabase({
        email: userEmail,
        password,
        metadata: {
          storeName: sanitize(userData.storeName),
          phone: sanitize(userData.phone),
          cnpj: sanitize(userData.cnpj),
          role: 'reseller',
          tier: 'Parceiro'
        }
      });

      if (!res.success) {
        showNotification(res.error || 'Não foi possível criar a conta.', 'error');
        return false;
      }

      if (!res.user) {
        showNotification('Cadastro iniciado! Verifique seu e-mail para confirmar a conta antes de entrar.', 'gold');
        return true;
      }

      const newResellerUser = {
        ...res.user,
        role: 'reseller',
        tier: res.user.tier || 'Parceiro',
        discountPercent: 0
      };

      setUsers((prev) => [newResellerUser, ...prev.filter((u) => u.id !== newResellerUser.id)]);
      setCurrentUser(newResellerUser);
      setViewMode('reseller');
      showNotification(`🎉 Conta criada com sucesso! Bem-vindo, ${newResellerUser.name}!`);
      return true;
    } catch (e) {
      showNotification(`Erro ao cadastrar: ${e.message}`, 'error');
      return false;
    }
  };

  const logout = () => {
    signOutWithSupabase().catch(() => {});
    setCurrentUser(null);
    setViewMode('reseller');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('smd_current_user');
      localStorage.setItem('smd_view_mode', 'reseller');
    }
    showNotification('Sessão encerrada com sucesso.');
  };

  const requestPasswordReset = async (email) => {
    const res = await sendPasswordResetEmail(email);
    if (!res.success) {
      showNotification(res.error || 'Não foi possível enviar o e-mail de recuperação.', 'error');
      return { success: false, error: res.error };
    }
    showNotification('📧 E-mail de redefinição enviado! Verifique sua caixa de entrada e spam.', 'success');
    return { success: true };
  };

  const updateAccountPassword = async (newPassword) => {
    const res = await updatePasswordWithSupabase(newPassword);
    if (!res.success) {
      showNotification(res.error || 'Não foi possível atualizar a senha.', 'error');
      return { success: false, error: res.error };
    }
    setIsPasswordRecovery(false);
    const cloudUser = await getCurrentSupabaseUser();
    if (cloudUser) {
      setCurrentUser(cloudUser);
      const isAdminUser =
        cloudUser.role === 'admin' ||
        (cloudUser.email || '').toLowerCase() === adminEmail.toLowerCase();
      setViewMode(isAdminUser ? 'factory' : 'reseller');
    }
    showNotification('🔐 Senha redefinida com sucesso! Você já está autenticado.', 'success');
    return { success: true };
  };

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
    });
    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  // User Management Functions
  const updateUserStatus = (userId, newStatus, newTier, newDiscount) => {
    setUsers((prev) => {
      const next = prev.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            status: newStatus || u.status,
            tier: newTier || u.tier,
            discountPercent: newDiscount !== undefined ? newDiscount : u.discountPercent
          };
        }
        return u;
      });
      const target = next.find((u) => u.id === userId);
      if (target) {
        syncToSupabase('users', {
          id: target.id,
          name: target.name,
          email: target.email,
          phone: target.phone,
          cnpj: target.cnpj,
          role: target.role,
          status: target.status,
          tier: target.tier,
          discount_percent: target.discountPercent
        });
      }
      return next;
    });
    showNotification(`Dados do revendedor atualizados com sucesso!`);
  };

  const deleteUser = (userId) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    showNotification('Revendedor removido da base.');

    const client = getSupabaseClient();
    if (client) {
      client.from('users').delete().eq('id', userId).then(() => {});
    }
  };

  const updateProfile = (updatedProfile) => {
    setCurrentUser((prev) => {
      const nextUser = { ...prev, ...updatedProfile };
      syncToSupabase('users', {
        id: nextUser.id,
        name: nextUser.name,
        email: nextUser.email,
        phone: nextUser.phone,
        cnpj: nextUser.cnpj,
        role: nextUser.role,
        status: nextUser.status,
        tier: nextUser.tier
      });
      return nextUser;
    });
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, ...updatedProfile } : u))
    );
    showNotification('Seus dados de perfil foram salvos!');
  };

  // Real-time Cross-Tab & Incognito Window Synchronizer
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let channel;
    try {
      channel = new BroadcastChannel('smd_drop_sync_channel');
    } catch (e) {}

    const handleMessage = (event) => {
      const { type, key, data, payload } = event.data || {};

      if (type === 'REQUEST_STATE_SYNC' && channel) {
        channel.postMessage({
          type: 'RESPONSE_STATE_SYNC',
          payload: {
            products,
            categories,
            materials,
            orders,
            users,
            pendingProducts,
            companySettings
          }
        });
      } else if (type === 'RESPONSE_STATE_SYNC' && payload) {
        if (payload.products && Array.isArray(payload.products)) {
          setProductsState(payload.products);
          localStorage.setItem('smd_products', JSON.stringify(payload.products));
        }
        if (payload.categories && Array.isArray(payload.categories)) {
          setCategoriesState(payload.categories);
          localStorage.setItem('smd_categories', JSON.stringify(payload.categories));
        }
        if (payload.materials && Array.isArray(payload.materials)) {
          setMaterialsState(payload.materials);
          localStorage.setItem('smd_materials', JSON.stringify(payload.materials));
        }
        if (payload.orders && Array.isArray(payload.orders)) {
          setOrdersState(payload.orders);
          localStorage.setItem('smd_orders', JSON.stringify(payload.orders));
        }
        if (payload.users && Array.isArray(payload.users)) {
          setUsersState(payload.users);
          localStorage.setItem('smd_users', JSON.stringify(payload.users));
        }
        if (payload.pendingProducts && Array.isArray(payload.pendingProducts)) {
          setPendingProductsState(payload.pendingProducts);
          localStorage.setItem('smd_pending_products', JSON.stringify(payload.pendingProducts));
        }
        if (payload.companySettings) {
          setCompanySettingsState(payload.companySettings);
          localStorage.setItem('smd_company_settings', JSON.stringify(payload.companySettings));
        }
      } else if (type === 'SYNC_FIELD_UPDATE') {
        if (key === 'products' && Array.isArray(data)) {
          setProductsState(data);
          localStorage.setItem('smd_products', JSON.stringify(data));
        } else if (key === 'categories' && Array.isArray(data)) {
          setCategoriesState(data);
          localStorage.setItem('smd_categories', JSON.stringify(data));
        } else if (key === 'materials' && Array.isArray(data)) {
          setMaterialsState(data);
          localStorage.setItem('smd_materials', JSON.stringify(data));
        } else if (key === 'orders' && Array.isArray(data)) {
          setOrdersState(data);
          localStorage.setItem('smd_orders', JSON.stringify(data));
        } else if (key === 'users' && Array.isArray(data)) {
          setUsersState(data);
          localStorage.setItem('smd_users', JSON.stringify(data));
        } else if (key === 'pendingProducts' && Array.isArray(data)) {
          setPendingProductsState(data);
          localStorage.setItem('smd_pending_products', JSON.stringify(data));
        } else if (key === 'companySettings' && data) {
          setCompanySettingsState(data);
          localStorage.setItem('smd_company_settings', JSON.stringify(data));
        } else if (key === 'itemsPerRow' && data) {
          setItemsPerRowState(Number(data));
          localStorage.setItem('apex_items_per_row', String(data));
        } else if (key === 'itemsPerPage' && data) {
          setItemsPerPageState(Number(data));
          localStorage.setItem('apex_items_per_page', String(data));
        }
      }
    };

    if (channel) {
      channel.addEventListener('message', handleMessage);
      channel.postMessage({ type: 'REQUEST_STATE_SYNC' });
    }

    const handleStorage = (e) => {
      if (e.key === 'smd_products' && e.newValue) {
        try { setProductsState(JSON.parse(e.newValue)); } catch (err) {}
      }
      if (e.key === 'smd_categories' && e.newValue) {
        try { setCategoriesState(JSON.parse(e.newValue)); } catch (err) {}
      }
      if (e.key === 'smd_orders' && e.newValue) {
        try { setOrdersState(JSON.parse(e.newValue)); } catch (err) {}
      }
      if (e.key === 'smd_users' && e.newValue) {
        try { setUsersState(JSON.parse(e.newValue)); } catch (err) {}
      }
      if (e.key === 'smd_materials' && e.newValue) {
        try { setMaterialsState(JSON.parse(e.newValue)); } catch (err) {}
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      if (channel) {
        channel.removeEventListener('message', handleMessage);
        channel.close();
      }
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Load & Hydrate Data from Supabase Database on App Startup (Syncs Vercel & Localhost)
  useEffect(() => {
    const fetchSupabaseData = async () => {
      const client = getSupabaseClient();
      if (!client) {
        setIsInitialLoading(false);
        setIsSettingsLoaded(true);
        return;
      }

      try {
        // 0. Verificar sessão autenticada antes de consultar tabelas/views
        const cloudUser = await getCurrentSupabaseUser();

        // 1. Fetch Categories from Supabase
        const { data: dbCategories, error: catErr } = await client.from('categories').select('*');
        if (!catErr && dbCategories && dbCategories.length > 0) {
          const catNames = dbCategories.map((c) => normalizeCategoryName(c.name));
          setCategoriesState((prev) => {
            const merged = normalizeCategoryList([...prev, ...catNames]);
            if (typeof window !== 'undefined') {
              localStorage.setItem('smd_categories', JSON.stringify(merged));
            }
            return merged;
          });
        }

        // 2. Fetch Products from Supabase (usa view segura products_public quando deslogado)
        const primaryProductsSource = cloudUser ? 'products' : 'products_public';
        let { data: dbProducts, error: prodErr } = await client.from(primaryProductsSource).select('*');
        if (prodErr && primaryProductsSource === 'products_public') {
          const fallbackRes = await client.from('products').select('*');
          dbProducts = fallbackRes.data;
          prodErr = fallbackRes.error;
        }
        if (!prodErr && Array.isArray(dbProducts)) {
          // O banco Supabase é a fonte da verdade: nunca ressuscita produtos do localStorage ausentes no banco
          const finalProducts = dbProducts
            .map((p) => deserializeProductFromSupabase(p))
            .filter((p) => !pendingDeleteIdsRef.current.has(p.id));
          setProductsState(finalProducts);
          if (typeof window !== 'undefined') {
            localStorage.setItem('smd_products', JSON.stringify(finalProducts));
          }
        }

        // 3. Fetch Orders from Supabase (com ordenação e limite para evitar sobrecarga)
        const { data: dbOrders, error: ordErr } = await client
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200);
        if (!ordErr && dbOrders && dbOrders.length > 0) {
          const normalizedOrders = dbOrders.map((o) => ({
            id: o.id,
            resellerName: o.reseller_name || o.resellerName || 'Revendedor',
            resellerEmail: o.reseller_email || o.resellerEmail || '',
            wholesaleTotal: Number(o.wholesale_total ?? o.wholesaleTotal ?? 0) || 0,
            total: Number(o.total ?? o.wholesale_total ?? o.wholesaleTotal ?? 0) || 0,
            status: o.status || 'aguardando_impressao',
            dispatchMode: o.dispatch_mode || o.dispatchMode || 'marketplace_label',
            marketplace: o.marketplace || 'Mercado Livre',
            trackingCode: o.tracking_code || o.trackingCode || null,
            labelPdf: o.label_pdf_url || o.label_pdf || o.labelPdf || null,
            createdAt: o.created_at || o.createdAt,
            items: Array.isArray(o.items) ? o.items.map((it) => ({
              ...it,
              unitWholesalePrice: Number(it.unitWholesalePrice ?? it.price ?? 0) || 0
            })) : []
          }));
          setOrdersState(normalizedOrders);
          if (typeof window !== 'undefined') {
            localStorage.setItem('smd_orders', JSON.stringify(normalizedOrders));
          }
        }

        // 3.5. Hidratar perfil do usuário autenticado, carteira e extrato
        if (cloudUser) {
          setCurrentUserState(cloudUser);
          if (typeof window !== 'undefined') {
            localStorage.setItem('smd_current_user', JSON.stringify(cloudUser));
          }
          if (typeof cloudUser.walletBalance === 'number') {
            setWalletBalanceState(cloudUser.walletBalance);
            if (typeof window !== 'undefined') {
              localStorage.setItem('smd_wallet_balance', String(cloudUser.walletBalance));
            }
          }
          const { data: dbWalletTx, error: wtxErr } = await client
            .from('wallet_transactions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);
          if (!wtxErr && Array.isArray(dbWalletTx)) {
            const normalizedTx = dbWalletTx.map((t) => ({
              id: t.id,
              txid: t.txid || null,
              type: t.type,
              amount: Number(t.amount) || 0,
              description: t.description || '',
              date: t.created_at
            }));
            setWalletTransactionsState(normalizedTx);
            if (typeof window !== 'undefined') {
              localStorage.setItem('smd_wallet_transactions', JSON.stringify(normalizedTx));
            }
          }
        } else {
          // Limpa sessão antiga/local sem JWT válido para não operar bloqueado pelo RLS
          const { data: { session } } = await client.auth.getSession();
          if (!session) {
            setCurrentUserState(null);
            if (typeof window !== 'undefined') {
              localStorage.removeItem('smd_current_user');
            }
          }
        }

        // 4. Fetch Company Settings & Layout preferences from Supabase
        const { data: dbSettings, error: setErr } = await client.from('company_settings').select('*').limit(1);
        if (!setErr && dbSettings && dbSettings.length > 0) {
          const s = dbSettings[0];
          const socLinks = typeof s.social_links === 'string' ? JSON.parse(s.social_links) : (s.social_links || {});
          const mySites = typeof s.my_sites === 'string' ? JSON.parse(s.my_sites) : (s.my_sites || []);

          setCompanySettingsState((prev) => {
            const mergedSettings = {
              ...prev,
              name: s.name || prev.name,
              subtitle: s.subtitle || socLinks.subtitle || prev.subtitle,
              cnpj: s.cnpj || prev.cnpj,
              phone: s.phone || prev.phone,
              email: s.email || prev.email,
              address: s.address || prev.address,
              mySites: Array.isArray(mySites) && mySites.length > 0 ? mySites : prev.mySites,
              socialLinks: {
                instagram: socLinks.instagram || prev.socialLinks?.instagram || '',
                facebook: socLinks.facebook || prev.socialLinks?.facebook || '',
                whatsapp: socLinks.whatsapp || prev.socialLinks?.whatsapp || '',
                youtube: socLinks.youtube || prev.socialLinks?.youtube || ''
              },
              heroSettings: (() => {
                const defaultHero = {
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
                const fetchedHero = s.hero_settings
                  ? (typeof s.hero_settings === 'string' ? JSON.parse(s.hero_settings) : s.hero_settings)
                  : (socLinks.heroSettings || prev.heroSettings || {});
                return sanitizeHeroSettings({ ...defaultHero, ...fetchedHero });
              })(),
              termsContent: s.legal_terms || prev.termsContent,
              privacyContent: s.legal_privacy || prev.privacyContent,
              lumenDailyLimit: Number(s.lumen_daily_limit || prev.lumenDailyLimit || 30)
            };
            if (typeof window !== 'undefined') {
              localStorage.setItem('smd_company_settings', JSON.stringify(mergedSettings));
            }
            return mergedSettings;
          });
          setIsSettingsLoaded(true);

          if (s.items_per_row) {
            setItemsPerRowState(Number(s.items_per_row));
            if (typeof window !== 'undefined') localStorage.setItem('apex_items_per_row', String(s.items_per_row));
          }
          if (s.items_per_page) {
            setItemsPerPageState(Number(s.items_per_page));
            if (typeof window !== 'undefined') localStorage.setItem('apex_items_per_page', String(s.items_per_page));
          }
        }

        // 5. Fetch Materials from Supabase (usa view segura materials_public quando deslogado)
        const primaryMaterialsSource = cloudUser ? 'materials' : 'materials_public';
        let { data: dbMaterials, error: matErr } = await client.from(primaryMaterialsSource).select('*');
        if (matErr && primaryMaterialsSource === 'materials_public') {
          const fallbackMatRes = await client.from('materials').select('*');
          dbMaterials = fallbackMatRes.data;
          matErr = fallbackMatRes.error;
        }
        if (!matErr && dbMaterials && dbMaterials.length > 0) {
          const normalizedMatsRaw = dbMaterials.map((m) => {
            const lowMatName = (m.name || '').trim().toLowerCase();
            if (m.id === 'mat-mdf-cru' || lowMatName === 'mdf cru' || lowMatName === 'mdf 6mm') {
              return {
                id: 'mat-mdf-cru',
                name: 'MDF 6mm',
                factoryCostPerM2: cloudUser?.role === 'admin' ? 69.44 : 0,
                wholesalePricePerM2: cloudUser ? 115.00 : 0,
                suggestedPricePerM2: 180.00,
                style: 'madeira',
                leadTimeDays: 2,
                description: 'MDF 6mm Industrial (Chapa 1800x1200mm a R$ 150). Padrão Gestor Pro CNC.',
                isCustomEdited: false
              };
            }
            if (m.id === 'mat-mdf-pvc-pintado') {
              return {
                id: 'mat-mdf-pvc-pintado',
                name: 'MDF 6mm ou PVC Pintado',
                factoryCostPerM2: cloudUser?.role === 'admin' ? 94.44 : 0,
                wholesalePricePerM2: cloudUser ? 155.00 : 0,
                suggestedPricePerM2: 295.00,
                style: 'preto',
                leadTimeDays: 3,
                description: 'Personalizado com pintura laca/esmalte e acabamento fosco ou brilhante.',
                isCustomEdited: false
              };
            }

            const match = defaultInitialMaterials.find(
              (d) => d.id === m.id || d.name?.toLowerCase() === (m.name || '').toLowerCase()
            );
            let cost = m.factory_cost_per_m2 !== null && m.factory_cost_per_m2 !== undefined ? Number(m.factory_cost_per_m2) : 0;
            const isCustom = Boolean(m.is_custom_edited || m.isCustomEdited);
            if (!isCustom && match && cloudUser?.role === 'admin') {
              if (cost === 0 || cost === 35 || (cost === 180 && match.factoryCostPerM2 !== 180)) {
                cost = match.factoryCostPerM2;
              }
            }
            if (cost === 0 && cloudUser?.role === 'admin') cost = match?.factoryCostPerM2 || 102.66;

            return {
              id: m.id,
              name: m.name,
              factoryCostPerM2: cloudUser?.role === 'admin' ? cost : 0,
              wholesalePricePerM2:
                m.wholesale_price_per_m2 !== null && m.wholesale_price_per_m2 !== undefined
                  ? Number(m.wholesale_price_per_m2)
                  : (cloudUser ? (match?.wholesalePricePerM2 || 0) : 0),
              suggestedPricePerM2: m.suggested_price_per_m2 !== null && m.suggested_price_per_m2 !== undefined ? Number(m.suggested_price_per_m2) : (match?.suggestedPricePerM2 || 0),
              style: m.style || match?.style || 'dourado',
              leadTimeDays: Number(m.lead_time_days ?? match?.leadTimeDays ?? 3),
              description: m.description || match?.description || '',
              isCustomEdited: isCustom
            };
          });
          const matsMap = new Map();
          normalizedMatsRaw.forEach((mat) => {
            if (!matsMap.has(mat.id)) matsMap.set(mat.id, mat);
          });
          const normalizedMats = Array.from(matsMap.values());
          setMaterialsState(normalizedMats);
          if (typeof window !== 'undefined') localStorage.setItem('smd_materials', JSON.stringify(normalizedMats));
        }

        // 6. Fetch Users from Supabase (ordenados do mais recente para o mais antigo)
        const { data: dbUsers, error: usrErr } = await client
          .from('users')
          .select('*')
          .order('created_at', { ascending: false });
        if (!usrErr && dbUsers && dbUsers.length > 0) {
          const normalizedUsers = dbUsers.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            phone: u.phone,
            cnpj: u.cnpj,
            role: u.role || 'reseller',
            status: u.status || 'aprovado',
            tier: u.tier || 'Bronze',
            discountPercent: Number(u.discount_percent ?? 0),
            totalOrders: Number(u.total_orders ?? 0),
            totalSpent: Number(u.total_spent ?? 0),
            createdAt: u.created_at
          }));
          setUsersState(normalizedUsers);
          if (typeof window !== 'undefined') localStorage.setItem('smd_users', JSON.stringify(normalizedUsers));
        }
      } catch (err) {
        console.warn('[Supabase Sync Hydration Error]:', err);
      } finally {
        setIsInitialLoading(false);
        setIsSettingsLoaded(true);
      }
    };

    fetchSupabaseData();

    let unsubscribeRealtime = null;
    try {
      const formatIncomingOrder = (raw) => {
        if (!raw) return raw;
        return {
          id: raw.id,
          resellerName: raw.reseller_name || raw.resellerName || 'Revendedor',
          resellerEmail: raw.reseller_email || raw.resellerEmail || '',
          wholesaleTotal: Number(raw.wholesale_total ?? raw.wholesaleTotal ?? 0) || 0,
          total: Number(raw.total ?? raw.wholesale_total ?? raw.wholesaleTotal ?? 0) || 0,
          status: raw.status || 'aguardando_impressao',
          dispatchMode: raw.dispatch_mode || raw.dispatchMode || 'marketplace_label',
          marketplace: raw.marketplace || 'Mercado Livre',
          trackingCode: raw.tracking_code || raw.trackingCode || null,
          labelPdf: raw.label_pdf_url || raw.label_pdf || raw.labelPdf || null,
          createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
          items: Array.isArray(raw.items) ? raw.items.map((it) => ({
            ...it,
            unitWholesalePrice: Number(it.unitWholesalePrice ?? it.price ?? 0) || 0
          })) : []
        };
      };

      unsubscribeRealtime = subscribeToRealtimeOrders((payload) => {
        if (payload.eventType === 'UPDATE' && payload.new) {
          const updated = formatIncomingOrder(payload.new);
          setOrdersState((prev) => {
            const existing = prev.find((o) => o.id === updated.id);
            if (existing && existing.status !== updated.status) {
              if (updated.status === 'pago' || updated.status === 'em_producao') {
                playNotificationSound('payment_confirmed');
                showNotification(`💰 Pagamento confirmado do Pedido #${String(updated.id).slice(0, 8)}!`, 'success');
              } else if (updated.status === 'enviado') {
                playNotificationSound('status_shipped');
                showNotification(`📦 Pedido #${String(updated.id).slice(0, 8)} despachado com sucesso!`, 'success');
              }
            }
            return prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o));
          });
        } else if (payload.eventType === 'INSERT' && payload.new) {
          const inserted = formatIncomingOrder(payload.new);
          playNotificationSound('order_arrived');
          showNotification(`⚡ Novo pedido #${String(inserted.id).slice(0, 8)} recebido em tempo real!`, 'gold');
          setOrdersState((prev) => {
            if (prev.some((o) => o.id === inserted.id)) return prev;
            return [inserted, ...prev];
          });
        }
      });
    } catch (e) {}

    if (typeof window !== 'undefined') {
      const handleWindowFocus = () => fetchSupabaseData();
      window.addEventListener('focus', handleWindowFocus);
      const syncInterval = setInterval(fetchSupabaseData, 60000);
      return () => {
        window.removeEventListener('focus', handleWindowFocus);
        clearInterval(syncInterval);
        if (typeof unsubscribeRealtime === 'function') unsubscribeRealtime();
      };
    }
  }, [currentUser?.id]);

  // Migração e Tradução Automática no carregamento (Sem ação manual do usuário)
  useEffect(() => {
    try {
      if (typeof window === 'undefined') return;
      const savedCats = localStorage.getItem('smd_categories');
      const savedProds = localStorage.getItem('smd_products');
      let changed = false;

      if (savedCats) {
        const parsed = JSON.parse(savedCats);
        if (Array.isArray(parsed)) {
          const translated = normalizeCategoryList(parsed);
          if (JSON.stringify(parsed) !== JSON.stringify(translated)) {
            localStorage.setItem('smd_categories', JSON.stringify(translated));
            setCategoriesState(translated);
            changed = true;
          }
        }
      }

      if (savedProds) {
        const parsed = JSON.parse(savedProds);
        if (Array.isArray(parsed)) {
          let prodsChanged = false;
          const translatedProds = parsed.map((p) => {
            const nextCat = normalizeCategoryName(p.category);
            if (nextCat !== p.category) {
              prodsChanged = true;
              return { ...p, category: nextCat };
            }
            return p;
          });
          if (prodsChanged) {
            localStorage.setItem('smd_products', JSON.stringify(translatedProds));
            setProductsState(translatedProds);
            changed = true;
          }
        }
      }

      if (changed) {
        console.log('[SMD Drop] ✨ Categorias traduzidas automaticamente para Português no carregamento.');
      }
    } catch (err) {
      console.warn('[Auto-translate startup error]:', err);
    }
  }, []);

  // Sync all current state to Supabase
  const syncAllToSupabase = async () => {
    const client = getSupabaseClient();
    if (!client) {
      showNotification('Supabase não configurado. Adicione a URL e Chave Anon primeiro.', 'error');
      return false;
    }

    try {
      // 1. Sync Categories
      await ensureCategoriesInSupabase(categories);

      // 2. Sync Products
      await safeSyncProductsBatchToSupabase(products);

      // 3. Sync Orders
      for (const ord of orders) {
        await client.from('orders').upsert({
          id: ord.id,
          reseller_name: ord.resellerName || 'Revendedor',
          reseller_email: ord.resellerEmail || '',
          wholesale_total: Number(ord.wholesaleTotal) || 0,
          total: Number(ord.wholesaleTotal) || 0,
          status: ord.status || 'aguardando_impressao',
          dispatch_mode: ord.dispatchMode || 'marketplace_label',
          customer_name: ord.customerName || 'Cliente Final',
          customer_address: ord.customerAddress || 'Endereço',
          customer_city: ord.customerCity || 'São Paulo',
          customer_state: ord.customerState || 'SP',
          customer_zip: ord.customerZip || '01000-000'
        }, { onConflict: 'id' });
      }

      // 4. Sync Company Settings
      const payloadSocialLinks = {
        ...(companySettings.socialLinks || {}),
        subtitle: companySettings.subtitle || '',
        heroSettings: companySettings.heroSettings || {}
      };

      await client.from('company_settings').upsert({
        id: 1,
        name: companySettings.name || '',
        cnpj: companySettings.cnpj || '',
        phone: companySettings.phone || '',
        email: companySettings.email || '',
        address: companySettings.address || '',
        my_sites: companySettings.mySites || [],
        social_links: payloadSocialLinks,
        legal_terms: companySettings.termsContent || '',
        legal_privacy: companySettings.privacyContent || '',
        items_per_row: itemsPerRow,
        items_per_page: itemsPerPage,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });

      showNotification('🚀 Todos os dados foram sincronizados com o Supabase!', 'success');
      return true;
    } catch (err) {
      showNotification(`Erro ao sincronizar com Supabase: ${err.message}`, 'error');
      return false;
    }
  };

  // Category Operations
  const addCategory = async (categoryName) => {
    if (!categoryName) return;
    const cleanName = normalizeCategoryName(categoryName.trim());
    setCategories((prev) => {
      if (prev.includes(cleanName)) return prev;
      return [...prev, cleanName];
    });
    showNotification(`Categoria "${cleanName}" criada!`);

    // Sync to Supabase table 'categories'
    await syncToSupabase('categories', {
      id: 'cat-' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      name: cleanName,
      slug: cleanName.toLowerCase().replace(/[^a-z0-9]/g, '-')
    });
  };

  const editCategory = (oldName, newName) => {
    if (!newName) return;
    const cleanName = normalizeCategoryName(newName.trim());
    setCategories((prev) => prev.map((c) => (c === oldName ? cleanName : c)));
    setProducts((prev) =>
      prev.map((p) => (p.category === oldName ? { ...p, category: cleanName } : p))
    );
    showNotification(`Categoria renomeada para "${cleanName}"!`);
  };

  const deleteCategory = (categoryName) => {
    setCategories((prev) => prev.filter((c) => c !== categoryName));
    showNotification(`Categoria "${categoryName}" removida.`);
  };

  const autoTranslateAllCategories = () => {
    // 1. Translate categories list
    setCategoriesState((prev) => {
      const next = normalizeCategoryList(prev);
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_categories', JSON.stringify(next));
        broadcastSync('categories', next);
      }
      return next;
    });

    // 2. Translate product categories
    setProductsState((prev) => {
      const updated = prev.map((p) => {
        const translated = normalizeCategoryName(p.category);
        if (translated !== p.category) {
          return { ...p, category: translated };
        }
        return p;
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_products', JSON.stringify(updated));
        broadcastSync('products', updated);
      }
      return updated;
    });

    showNotification('✨ Todas as categorias foram traduzidas para português!');
  };

  // Toggle Theme
  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  // Add Item to Cart (Blindado com normalização de preço atacado e quantidade)
  const addToCart = (cartItem) => {
    const wholesale = Number(cartItem.unitWholesalePrice ?? cartItem.wholesalePrice ?? cartItem.price ?? 0) || 0;
    const qty = Number(cartItem.quantity) > 0 ? Number(cartItem.quantity) : 1;
    const retail = Number(cartItem.suggestedRetailPrice ?? cartItem.customSellingPrice ?? (wholesale * 2.2)) || (wholesale * 2.2);

    const normalizedItem = {
      ...cartItem,
      unitWholesalePrice: wholesale,
      wholesalePrice: wholesale,
      quantity: qty,
      suggestedRetailPrice: retail,
      customSellingPrice: Number(cartItem.customSellingPrice) || retail,
      cartId: 'cart-' + Date.now() + Math.random()
    };

    setCart((prev) => [...prev, normalizedItem]);
    showNotification(`Item "${cartItem.title}" adicionado ao carrinho!`);
  };

  const removeFromCart = (cartId) => {
    setCart((prev) => prev.filter((item) => item.cartId !== cartId));
  };

  const clearCart = () => {
    setCart([]);
  };

  // Submit Order
  const submitOrder = async (orderData) => {
    const validation = validateOrder({
      ...orderData,
      resellerName: orderData.resellerName || currentUser?.name || 'Revendedor Convidado',
      resellerEmail: currentUser?.email || orderData.resellerEmail || 'revendedor@smddrop.com.br',
      items: orderData.items || (cart && cart.length > 0 ? cart : []),
      wholesaleTotal: Number(orderData.wholesaleTotal ?? orderData.total ?? 0),
      total: Number(orderData.total ?? orderData.wholesaleTotal ?? 0)
    });

    if (!validation.success) {
      const errorMsg = validation.errors[0] || 'Dados do pedido inválidos.';
      showNotification(`Erro no pedido: ${errorMsg}`, 'error');
      return null;
    }
    const fiscalData = orderData.fiscalData || buildFiscalOrderData({
      reseller: {
        name: orderData.resellerName || currentUser?.name || 'Revendedor Convidado',
        email: currentUser?.email || orderData.resellerEmail || 'revendedor@smddrop.com.br',
        document: currentUser?.cnpj || orderData.resellerDocument || 'MEI - Isento',
        phone: currentUser?.phone || orderData.resellerPhone || '',
        fiscalRegime: orderData.fiscalRegime || 'mei'
      },
      customer: orderData.customerData || {
        name: orderData.customerName || 'Cliente Final',
        cpf: orderData.customerCpf || '',
        address: orderData.customerAddress || '',
        city: orderData.customerCity || '',
        state: orderData.customerState || '',
        zip: orderData.customerZip || ''
      },
      dispatchMode: orderData.dispatchMode || 'marketplace_label',
      marketplace: orderData.marketplace || 'Mercado Livre',
      fiscalRegime: orderData.fiscalRegime || 'mei',
      documentType: orderData.documentType || (orderData.fiscalRegime === 'mei' ? 'declaracao_conteudo' : 'nfe_venda'),
      nfeKey: orderData.nfeKey || '',
      hasLabelAttached: Boolean(orderData.labelPdf)
    });

    const initialStatus = 'pagamento_confirmado';
    const initialTimeline = [
      {
        stage: initialStatus,
        label: '1. Pagamento Confirmado',
        timestamp: new Date().toISOString(),
        note: 'Custo fabril liquidado ou debitado. Entrada na esteira fabril autorizada.'
      }
    ];

    const newOrder = {
      id: "ORD-" + Math.floor(1000 + Math.random() * 9000),
      resellerName: orderData.resellerName || currentUser?.name || 'Revendedor Convidado',
      resellerEmail: currentUser?.email || orderData.resellerEmail || 'revendedor@smddrop.com.br',
      createdAt: new Date().toISOString(),
      status: initialStatus,
      timeline: initialTimeline,
      ...orderData,
      fiscalData
    };
    const isWalletPay = (orderData.paymentMethod || '').toLowerCase().includes('carteira') || 
                        (orderData.paymentMethod || '').toLowerCase().includes('wallet');

    // Tenta criação transacional autoritativa no servidor (recalcula preços do catálogo + debita carteira atomicamente)
    const client = getSupabaseClient();
    let authoritativeOrder = null;
    let shouldUseClientFallback = true;

    if (client && currentUser?.id) {
      try {
        const { data: { session } } = await client.auth.getSession();
        if (session?.user) {
          const customerAddressPayload = {
            customerName: orderData.dispatchMode === 'marketplace_label'
              ? `Conforme Etiqueta (${orderData.marketplace || 'Marketplace'})`
              : (orderData.customerName || orderData.customerData?.name || 'Cliente Final'),
            customerCpf: orderData.customerCpf || orderData.customerData?.cpf || null,
            customerAddress: orderData.customerAddress || orderData.customerData?.address || 'Endereço',
            customerCity: orderData.customerCity || orderData.customerData?.city || 'São Paulo',
            customerState: orderData.customerState || orderData.customerData?.state || 'SP',
            customerZip: orderData.customerZip || orderData.customerData?.zip || '01000-000'
          };

          const { data: rpcResult, error: rpcErr } = await client.rpc('create_reseller_order', {
            p_items: (orderData.items || cart || []).map((item) => ({
              productId: item.productId || item.id,
              title: item.title,
              pricingType: item.pricingType || 'fixed',
              quantity: Number(item.quantity) || 1,
              variationId: item.variationId || item.selectedVariation?.id || null,
              finishOption: item.finishOption || item.selectedVariation?.name || null,
              widthCm: item.widthCm || item.dimensions?.width || null,
              heightCm: item.heightCm || item.dimensions?.height || null,
              materialId: item.materialId || null,
              vectorFileUrl: item.vectorFileUrl || item.vectorFile || null,
              customSellingPrice: item.customSellingPrice || item.suggestedRetailPrice || null
            })),
            p_dispatch_mode: orderData.dispatchMode || 'marketplace_label',
            p_marketplace: orderData.marketplace || null,
            p_label_pdf_url: orderData.labelPdf || null,
            p_vector_file_url: orderData.vectorFileUrl || null,
            p_customer_name: customerAddressPayload.customerName,
            p_customer_cpf: customerAddressPayload.customerCpf,
            p_customer_address: customerAddressPayload.customerAddress,
            p_customer_city: customerAddressPayload.customerCity,
            p_customer_state: customerAddressPayload.customerState,
            p_customer_zip: customerAddressPayload.customerZip,
            p_shipping_total: Number(orderData.shippingTotal) || 0,
            p_payment_method: orderData.paymentMethod || 'pix',
            p_fiscal_data: fiscalData,
            p_notes: orderData.notes || null
          });

          if (!rpcErr && rpcResult?.order) {
            shouldUseClientFallback = false;
            const dbOrd = rpcResult.order;
            authoritativeOrder = {
              ...orderData,
              id: dbOrd.id,
              resellerName: dbOrd.reseller_name || newOrder.resellerName,
              resellerEmail: dbOrd.reseller_email || newOrder.resellerEmail,
              wholesaleTotal: Number(dbOrd.wholesale_total ?? newOrder.wholesaleTotal) || 0,
              shippingTotal: Number(dbOrd.shipping_total ?? newOrder.shippingTotal) || 0,
              mercadoPagoFee: Number(dbOrd.mercado_pago_fee ?? newOrder.mercadoPagoFee) || 0,
              total: Number(dbOrd.total ?? newOrder.total) || 0,
              status: dbOrd.status || newOrder.status,
              paymentStatus: dbOrd.payment_status || 'pending',
              timeline: Array.isArray(dbOrd.timeline) ? dbOrd.timeline : newOrder.timeline,
              items: Array.isArray(dbOrd.items) ? dbOrd.items : newOrder.items,
              createdAt: dbOrd.created_at || newOrder.createdAt,
              fiscalData: dbOrd.fiscal_data || fiscalData
            };
            if (typeof rpcResult.walletBalance === 'number') {
              setWalletBalanceState(rpcResult.walletBalance);
              if (typeof window !== 'undefined') {
                localStorage.setItem('smd_wallet_balance', String(rpcResult.walletBalance));
              }
            }
          } else if (rpcErr) {
            const errCode = rpcErr.code || '';
            const isMissingRpc = errCode === 'PGRST202' || errCode === '42883' || (rpcErr.message || '').includes('does not exist');
            if (!isMissingRpc) {
              showNotification(`Erro ao criar pedido: ${rpcErr.message || 'Falha na validação do servidor.'}`, 'error');
              return null;
            }
            console.warn('[create_reseller_order] RPC ainda não publicado no Supabase; usando fluxo legado.', rpcErr.message);
          }
        }
      } catch (rpcException) {
        console.warn('[create_reseller_order] Exceção RPC:', rpcException);
      }
    }

    if (shouldUseClientFallback) {
      if (isWalletPay) {
        const totalToPay = Number(orderData.total || orderData.wholesaleTotal || 0);
        const debited = await deductWalletFunds({
          amount: totalToPay,
          orderId: newOrder.id,
          description: `Débito Pedido ${newOrder.id} (${newOrder.marketplace || 'Envio Direto'})`
        });
        if (!debited) {
          return null;
        }
      }
      authoritativeOrder = newOrder;

      // Sync to Supabase (apenas no fallback legado quando o RPC transacional ainda não existe)
      syncToSupabase('orders', {
        id: newOrder.id,
        reseller_name: newOrder.resellerName,
        reseller_email: newOrder.resellerEmail,
        wholesale_total: Number(newOrder.wholesaleTotal) || 0,
        shipping_total: Number(newOrder.shippingTotal) || 0,
        total: Number(newOrder.total ?? newOrder.wholesaleTotal) || 0,
        status: newOrder.status,
        dispatch_mode: orderData.dispatchMode || 'marketplace_label',
        marketplace: orderData.marketplace || null,
        tracking_code: newOrder.trackingCode || null,
        label_pdf_url: newOrder.labelPdf || null,
        payment_method: newOrder.paymentMethod || 'pix',
        mercado_pago_fee: Number(newOrder.mercadoPagoFee) || 0,
        items: newOrder.items || [],
        customer_name: (orderData.dispatchMode === 'marketplace_label' ? `Conforme Etiqueta (${orderData.marketplace || 'Marketplace'})` : (orderData.customerName || (newOrder.customerData && newOrder.customerData.name) || 'Cliente Final')),
        customer_cpf: (newOrder.customerData && newOrder.customerData.cpf) || null,
        customer_address: orderData.customerAddress || (newOrder.customerData && newOrder.customerData.address) || 'Endereço',
        customer_city: orderData.customerCity || (newOrder.customerData && newOrder.customerData.city) || 'São Paulo',
        customer_state: orderData.customerState || (newOrder.customerData && newOrder.customerData.state) || 'SP',
        customer_zip: orderData.customerZip || (newOrder.customerData && newOrder.customerData.zip) || '01000-000'
      });
    }

    setOrders((prev) => [authoritativeOrder, ...prev]);
    clearCart();
    showNotification(`Pedido ${authoritativeOrder.id} enviado para a fábrica!`, 'gold');

    // Notificar imediatamente o dono no Telegram (@smddropbot)
    notifyOrderToTelegram({
      ...authoritativeOrder,
      ...orderData,
      id: authoritativeOrder.id,
      total: authoritativeOrder.total,
      wholesaleTotal: authoritativeOrder.wholesaleTotal
    });

    // Notificar automaticamente o revendedor via WhatsApp
    notifyResellerViaWhatsApp({
      order: { ...authoritativeOrder, ...orderData, id: authoritativeOrder.id },
      eventType: NOTIFICATION_EVENTS.ORDER_CREATED
    });

    return authoritativeOrder;
  };

  // Update Order Status by Factory with Strict Fiscal Dispatch Lock & Production Timeline
  const updateOrderStatus = (orderId, newStatus, trackingCode = null, note = '') => {
    const canonicalStatus = normalizeProductionStatus(newStatus);
    const targetOrder = orders.find((o) => o.id === orderId);

    // TRAVA FISCAL DE EXPEDIÇÃO: SE TENTAR DESPACHAR (estágio 'enviado') SEM REQUISITOS OBRIGATÓRIOS, BLOQUEIA
    if (canonicalStatus === 'enviado') {
      if (targetOrder && targetOrder.fiscalData && !targetOrder.fiscalData.isFiscalComplete) {
        const reasons = targetOrder.fiscalData.missingReasons?.join('; ') || 'Dados fiscais pendentes';
        showNotification(`⛔ Expedição Bloqueada: Faltam requisitos fiscais obrigatórios (${reasons})!`, 'error');
        return false;
      }
    }

    const stageInfo = getStageInfo(canonicalStatus);
    const timelineEntry = {
      stage: canonicalStatus,
      label: stageInfo.label,
      timestamp: new Date().toISOString(),
      note: note || `Status atualizado para ${stageInfo.label}`
    };

    setOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          const currentTimeline = Array.isArray(order.timeline) ? order.timeline : [];
          return {
            ...order,
            status: canonicalStatus,
            trackingCode: trackingCode || order.trackingCode,
            timeline: [...currentTimeline, timelineEntry]
          };
        }
        return order;
      })
    );
    showNotification(`Status do Pedido ${orderId}: ${stageInfo.shortLabel}!`);

    // Baixa automática de matéria-prima ao iniciar corte a laser / produção
    if (canonicalStatus === 'corte_laser' || canonicalStatus === 'em_producao') {
      deductRawMaterialsForOrder(targetOrder);
      notifyResellerViaWhatsApp({ order: targetOrder, eventType: NOTIFICATION_EVENTS.PRODUCTION_STARTED });
      notifyOrderStatusToTelegram(targetOrder, canonicalStatus, null, stageInfo.label);
    } else if (canonicalStatus === 'enviado') {
      notifyResellerViaWhatsApp({ order: targetOrder, eventType: NOTIFICATION_EVENTS.ORDER_SHIPPED });
      notifyOrderStatusToTelegram(targetOrder, 'enviado', trackingCode || targetOrder.trackingCode, stageInfo.label);
    }

    syncToSupabase('orders', {
      id: orderId,
      status: canonicalStatus,
      tracking_code: trackingCode || null
    });
    return true;
  };

  // Avançar Próximo Estágio na Esteira de Produção
  const advanceProductionStage = (orderId, note = '') => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return false;
    const nextStage = getNextProductionStage(target.status);
    if (!nextStage) {
      showNotification(`O pedido ${orderId} já está concluído/entregue!`);
      return false;
    }
    return updateOrderStatus(orderId, nextStage, null, note);
  };

  // Retornar Estágio Anterior para Reprocesso/Retrabalho de Qualidade
  const rollbackProductionStage = (orderId, note = 'Retornado para reprocesso na esteira de produção') => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return false;
    const prevStage = getPrevProductionStage(target.status);
    if (!prevStage) {
      showNotification(`O pedido ${orderId} já está no primeiro estágio!`);
      return false;
    }
    return updateOrderStatus(orderId, prevStage, null, note);
  };

  // Regularização de Dados Fiscais do Pedido (Revendedor ou Fábrica)
  const updateOrderFiscalData = (orderId, updatedFields) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          const currentFiscal = order.fiscalData || {};
          const mergedCustomer = {
            ...(currentFiscal.customer || order.customerData || {}),
            ...(updatedFields.customer || {})
          };
          const mergedReseller = {
            ...(currentFiscal.reseller || {}),
            ...(updatedFields.reseller || {})
          };

          const newFiscalData = buildFiscalOrderData({
            reseller: mergedReseller,
            customer: mergedCustomer,
            dispatchMode: updatedFields.dispatchMode || order.dispatchMode,
            marketplace: updatedFields.marketplace || order.marketplace,
            fiscalRegime: updatedFields.fiscalRegime || currentFiscal.reseller?.fiscalRegime || 'mei',
            documentType: updatedFields.documentType || currentFiscal.documentType || 'declaracao_conteudo',
            nfeKey: updatedFields.nfeKey !== undefined ? updatedFields.nfeKey : currentFiscal.nfeKey,
            hasLabelAttached: updatedFields.hasLabelAttached !== undefined ? updatedFields.hasLabelAttached : Boolean(order.labelPdf)
          });

          return {
            ...order,
            customerData: mergedCustomer,
            fiscalData: newFiscalData
          };
        }
        return order;
      })
    );
    showNotification(`Dados fiscais do pedido ${orderId} atualizados!`, 'success');
  };

  const deleteOrder = (orderId) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    showNotification(`Pedido ${orderId} excluído do sistema.`);

    const client = getSupabaseClient();
    if (client) {
      client.from('orders').delete().eq('id', orderId).then(() => {});
    }
  };

  // Add Product by Admin (Direct active publication or Draft)
  const addProduct = async (productData) => {
    const fiscal = resolveSmartFiscalDetails(productData);
    const newProduct = {
      id: "prod-" + Date.now(),
      inStock: productData.status !== 'draft',
      mediaKit: {
        photos: [productData.image],
        copyTitle: productData.title,
        copyDescription: productData.description
      },
      status: 'approved',
      ...fiscal,
      ...productData
    };
    const isDraft = newProduct.status === 'draft' || newProduct.status === 'rascunho';
    setProducts((prev) => [newProduct, ...prev]);
    showNotification(
      isDraft 
        ? `📝 Produto "${productData.title}" salvo como rascunho!` 
        : `Novo produto "${productData.title}" cadastrado no catálogo!`
    );

    safeSyncProductToSupabase(newProduct);
  };

  // Suggest / Register Product by Reseller (Direct active publication & DB sync)
  const suggestProductByReseller = (productData) => {
    const fiscal = resolveSmartFiscalDetails(productData);
    const retailPrice = Number(productData.suggestedRetailPrice) || 0;
    const wholesalePrice = Number(productData.wholesalePrice) || 0;

    const isDraft = productData.status === 'draft' || productData.status === 'rascunho';

    const newProduct = {
      id: "prod-" + Date.now(),
      createdAt: new Date().toISOString(),
      resellerId: currentUser?.id || 'anon',
      resellerName: currentUser?.name || 'Revendedor Convidado',
      resellerEmail: currentUser?.email || '',
      status: isDraft ? "draft" : "pending_approval",
      inStock: false,
      wholesalePrice: wholesalePrice,
      suggestedRetailPrice: retailPrice,
      pricePerM2: wholesalePrice,
      suggestedPricePerM2: retailPrice,
      factoryStock: 0,
      resellerNotes: productData.resellerNotes || '',
      image: productData.image || (productData.images && productData.images[0]) || "",
      images: productData.images && productData.images.length > 0 ? productData.images : (productData.image ? [productData.image] : []),
      mediaKit: {
        photos: productData.images || (productData.image ? [productData.image] : []),
        copyTitle: productData.title,
        copyDescription: productData.description
      },
      ...fiscal,
      ...productData
    };

    setProducts((prev) => [newProduct, ...prev]);
    if (!isDraft) {
      setPendingProducts((prev) => [newProduct, ...prev]);
    }
    showNotification(
      isDraft
        ? `📝 Produto "${productData.title}" salvo como rascunho!`
        : `✨ Produto "${productData.title}" cadastrado e sincronizado com o banco de dados!`,
      'gold'
    );

    safeSyncProductToSupabase(newProduct);
  };

  // Solicitação de Orçamento sob Medida pelo Revendedor (Envia para Análise Manual da Fábrica)
  const requestCustomQuote = (quoteData) => {
    const title = quoteData.title || quoteData.customText || 'Letreiro Sob Medida';
    const widthCm = Number(quoteData.widthCm) || 0;
    const heightCm = Number(quoteData.heightCm) || 0;
    const materialName = quoteData.materialName || 'MDF 6mm';

    const newQuote = {
      id: "quote-" + Date.now(),
      createdAt: new Date().toISOString(),
      resellerId: currentUser?.id || 'anon',
      resellerName: currentUser?.name || 'Revendedor Convidado',
      resellerEmail: currentUser?.email || '',
      resellerPhone: quoteData.resellerPhone || currentUser?.phone || '',
      title: `${title} (${widthCm}×${heightCm}cm)`,
      description: `Projeto sob medida: ${title} (${widthCm}×${heightCm}cm) em ${materialName}. Tipo: ${quoteData.projectType || 'logo_parede'}.`,
      category: 'Sob Medida',
      pricingType: 'custom_quote',
      status: 'pending_approval',
      widthCm: widthCm,
      heightCm: heightCm,
      materialName: materialName,
      projectType: quoteData.projectType || 'logo_parede',
      resellerNotes: quoteData.resellerNotes || '',
      vectorFileName: quoteData.vectorFileName || '',
      vectorFileUrl: quoteData.vectorFileUrl || '',
      fontFamily: quoteData.fontFamily || 'ArialBold',
      image: quoteData.image || "https://images.unsplash.com/photo-1542744094-3a31b272c490?auto=format&fit=crop&w=800&q=80",
      wholesalePrice: 0,
      suggestedRetailPrice: 0,
      factoryNotes: ''
    };

    setPendingProducts((prev) => [newQuote, ...prev]);
    showNotification(`🚀 Solicitação enviada com sucesso! A fábrica já recebeu seu projeto para análise.`, 'gold');
    safeSyncProductToSupabase(newQuote);
    return newQuote;
  };

  // Approve Reseller Suggested Product (Admin action with pricing and factory notes)
  const approveProductByAdmin = (pendingId, wholesalePrice, suggestedPrice, category, factoryNotes) => {
    const item = pendingProducts.find((p) => p.id === pendingId);
    if (!item) return;

    const raw = {
      title: item.title,
      category: category || item.category || categories[0] || 'Geral',
      pricingType: item.pricingType || 'fixed',
      ...item
    };

    const fiscal = resolveSmartFiscalDetails(raw);

    const approvedProduct = {
      id: "prod-" + (products.length + 1) + '-' + Date.now(),
      title: item.title,
      category: category || item.category || categories[0] || 'Geral',
      pricingType: item.pricingType || 'fixed',
      wholesalePrice: Number(wholesalePrice),
      suggestedRetailPrice: Number(suggestedPrice),
      pricePerM2: Number(wholesalePrice),
      suggestedPricePerM2: Number(suggestedPrice),
      factoryStock: 100,
      leadTimeDays: item.pricingType === 'custom_m2' ? 3 : 1,
      description: item.description || "Produto cadastrado e aprovado pela fábrica.",
      image: item.image || (item.images && item.images[0]) || "https://images.unsplash.com/photo-1542744094-3a31b272c490?auto=format&fit=crop&w=800&q=80",
      images: item.images && item.images.length > 0 ? item.images : [item.image || "https://images.unsplash.com/photo-1542744094-3a31b272c490?auto=format&fit=crop&w=800&q=80"],
      video: item.video || "",
      inStock: true,
      status: 'approved',
      resellerNotes: item.resellerNotes || "",
      factoryNotes: factoryNotes || "",
      requestedByResellerId: item.resellerId || "",
      requestedByResellerName: item.resellerName || "",
      requestedByResellerEmail: item.resellerEmail || "",
      ean: "7899812" + Math.floor(10000 + Math.random() * 90000),
      createdAt: new Date().toISOString(),
      ...fiscal
    };

    setProducts((prev) => [approvedProduct, ...prev]);
    setPendingProducts((prev) =>
      prev.map((p) =>
        p.id === pendingId
          ? {
              ...p,
              status: 'approved',
              wholesalePrice: Number(wholesalePrice),
              suggestedRetailPrice: Number(suggestedPrice),
              category: approvedProduct.category,
              factoryNotes: factoryNotes || "",
              approvedProductId: approvedProduct.id
            }
          : p
      )
    );
    showNotification(`Produto "${approvedProduct.title}" precificado e APROVADO para o catálogo oficial!`);

    safeSyncProductToSupabase(approvedProduct);
  };

  // Reject Reseller Suggested Product (Admin action with reason)
  const rejectProductByAdmin = (pendingId, rejectionReason) => {
    setPendingProducts((prev) =>
      prev.map((p) =>
        p.id === pendingId
          ? { ...p, status: 'rejected', rejectionReason: rejectionReason || "Solicitação não atende aos padrões fabris." }
          : p
      )
    );
    showNotification('Produto recusado com motivo especificado.', 'error');
  };

  const updateProduct = (productId, updatedFields) => {
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === productId ? { ...p, ...updatedFields } : p));
      const target = next.find((p) => p.id === productId);
      if (target) {
        safeSyncProductToSupabase(target);
      }
      return next;
    });
    showNotification(`Produto atualizado com sucesso!`);
  };

  const deleteProduct = async (productId) => {
    let removedProduct = null;
    pendingDeleteIdsRef.current.add(productId);

    setProducts((prev) => {
      removedProduct = prev.find((p) => p.id === productId) || null;
      return prev.filter((p) => p.id !== productId);
    });
    setPendingProducts((prev) => prev.filter((p) => p.id !== productId));

    const client = getSupabaseClient();
    if (!client) {
      pendingDeleteIdsRef.current.delete(productId);
      showNotification('Produto removido do catálogo.');
      return true;
    }

    try {
      const { error } = await client.from('products').delete().eq('id', productId);
      if (error) {
        if (removedProduct) {
          setProducts((prev) => (prev.some((p) => p.id === productId) ? prev : [removedProduct, ...prev]));
        }
        showNotification(`Não foi possível excluir no banco: ${error.message}`, 'error');
        return false;
      }

      // Verifica se a exclusão realmente persistiu no Supabase (RLS silencioso retorna error=null com 0 linhas)
      const { data: stillExists } = await client
        .from('products')
        .select('id')
        .eq('id', productId)
        .maybeSingle();

      if (stillExists?.id) {
        if (removedProduct) {
          setProducts((prev) => (prev.some((p) => p.id === productId) ? prev : [removedProduct, ...prev]));
        }
        showNotification('Permissão de exclusão negada no banco. Faça login novamente como administrador.', 'error');
        return false;
      }

      showNotification('Produto removido definitivamente do catálogo.');
      return true;
    } catch (err) {
      if (removedProduct) {
        setProducts((prev) => (prev.some((p) => p.id === productId) ? prev : [removedProduct, ...prev]));
      }
      showNotification(`Erro de rede ao excluir produto: ${err.message}`, 'error');
      return false;
    } finally {
      pendingDeleteIdsRef.current.delete(productId);
    }
  };

  // Shopee Spreadsheet Import & Draft Management Functions (idempotente por shopeeId / id e síncrono com Supabase)
  const importShopeeProducts = async (newProductsList) => {
    if (!Array.isArray(newProductsList) || newProductsList.length === 0) {
      return { total: 0, saved: 0, error: null };
    }

    // Deduplica a própria lista importada por shopeeId ou id antes de mesclar no catálogo
    const dedupedMap = new Map();
    newProductsList.forEach((raw) => {
      const normalized = {
        ...raw,
        category: normalizeCategoryName(raw.category),
        status: raw.status || 'pending_approval'
      };
      const dedupeKey = normalized.shopeeId ? `shopee:${normalized.shopeeId}` : `id:${normalized.id}`;
      dedupedMap.set(dedupeKey, normalized);
    });
    const normalizedList = Array.from(dedupedMap.values());

    const newCats = Array.from(new Set(normalizedList.map((p) => p.category).filter(Boolean)));
    setCategories((prev) => Array.from(new Set([...prev, ...newCats])));

    // Calcula lista mesclada e syncedItems sincronamente (React 18+ executa updaters de setState de forma assíncrona)
    const currentCatalog = Array.isArray(productsRef.current) ? productsRef.current : products;
    const byIdMap = new Map();
    const byShopeeIdMap = new Map();
    normalizedList.forEach((p) => {
      if (p.id) byIdMap.set(p.id, p);
      if (p.shopeeId) byShopeeIdMap.set(String(p.shopeeId), p);
    });

    const matchedIncomingKeys = new Set();
    const syncedItems = [];

    const updatedPrev = currentCatalog.map((p) => {
      const matched =
        byIdMap.get(p.id) ||
        (p.shopeeId ? byShopeeIdMap.get(String(p.shopeeId)) : null);
      if (!matched) return p;

      if (matched.id) matchedIncomingKeys.add(`id:${matched.id}`);
      if (matched.shopeeId) matchedIncomingKeys.add(`shopee:${matched.shopeeId}`);

      const incomingHasTitle = Boolean(matched.hasExplicitTitle ?? (matched.title && matched.title !== 'Produto Shopee'));
      const incomingHasDesc = Boolean(matched.hasExplicitDescription ?? (matched.description && !matched.description.startsWith('Produto Produto Shopee')));
      const incomingHasCat = Boolean(matched.hasExplicitCategory);

      const mergedRetail = matched.suggestedRetailPrice > 0 ? matched.suggestedRetailPrice : p.suggestedRetailPrice;
      const mergedImages = matched.images && matched.images.length > 0 ? matched.images : (p.images || []);
      const mergedImage = p.image || matched.image || mergedImages[0] || '';

      const mergedProduct = {
        ...p,
        shopeeId: p.shopeeId || matched.shopeeId,
        title: incomingHasTitle ? matched.title : p.title,
        description: incomingHasDesc ? matched.description : p.description,
        category: incomingHasCat ? matched.category : p.category,
        parentSku: matched.parentSku || p.parentSku,
        ean: matched.ean || p.ean,
        suggestedRetailPrice: mergedRetail,
        wholesalePrice: Number(p.wholesalePrice) > 0 ? p.wholesalePrice : Number(matched.wholesalePrice || 0),
        needsPriceReview: !(Number(mergedRetail) > 0),
        needsMediaReview: !mergedImage,
        variations: matched.variations && matched.variations.length > 0 ? matched.variations : (p.variations || []),
        ncm: matched.ncm && matched.ncm !== '3926.90.90' ? matched.ncm : (p.ncm || matched.ncm),
        cest: matched.cest || p.cest,
        measureUnit: matched.measureUnit || p.measureUnit,
        cfopSame: matched.cfopSame || p.cfopSame,
        cfopDiff: matched.cfopDiff || p.cfopDiff,
        csosn: matched.csosn || p.csosn,
        origin: matched.origin || p.origin,
        weightKg: matched.weightKg && matched.weightKg !== 0.5 ? matched.weightKg : (p.weightKg || matched.weightKg),
        dimensions: matched.dimensions || p.dimensions,
        images: mergedImages,
        image: mergedImage
      };
      syncedItems.push(mergedProduct);
      return mergedProduct;
    });

    const trulyNewItems = normalizedList.filter((item) => {
      const idHit = item.id && matchedIncomingKeys.has(`id:${item.id}`);
      const shopeeHit = item.shopeeId && matchedIncomingKeys.has(`shopee:${item.shopeeId}`);
      return !idHit && !shopeeHit;
    });

    syncedItems.push(...trulyNewItems);
    const nextCatalog = [...trulyNewItems, ...updatedPrev];
    productsRef.current = nextCatalog;
    setProducts(nextCatalog);

    const syncResult = await safeSyncProductsBatchToSupabase(syncedItems);
    if (!syncResult?.success) {
      showNotification(
        `⚠️ Planilha carregada localmente (${normalizedList.length}), mas falhou ao gravar no Supabase: ${syncResult?.error || 'verifique seu login de administrador'}.`,
        'error'
      );
      return { total: normalizedList.length, saved: syncResult?.syncedCount || 0, error: syncResult?.error };
    }

    showNotification(
      `🎉 ${normalizedList.length} produto(s) Shopee sincronizado(s) e salvos no banco (${syncResult.syncedCount} gravados)!`,
      'success'
    );
    return { total: normalizedList.length, saved: syncResult.syncedCount, error: null };
  };

  const activateProduct = (productId) => {
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === productId ? { ...p, status: 'approved' } : p));
      const target = next.find((p) => p.id === productId);
      if (target) {
        safeSyncProductToSupabase(target);
        showNotification(`✨ Produto "${target.title}" ativado e publicado no catálogo!`, 'success');
      }
      return next;
    });
  };

  const activateSelectedDrafts = (productIds) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return;
    const idSet = new Set(productIds);

    setProducts((prev) => {
      const next = prev.map((p) => (idSet.has(p.id) ? { ...p, status: 'approved' } : p));
      const toSync = next.filter(p => idSet.has(p.id));
      safeSyncProductsBatchToSupabase(toSync);
      return next;
    });
    showNotification(`🚀 ${productIds.length} produto(s) ativado(s) e publicado(s) no catálogo oficial!`, 'success');
  };

  const moveProductToDraft = (productId) => {
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === productId ? { ...p, status: 'rascunho' } : p));
      const target = next.find((p) => p.id === productId);
      if (target) {
        safeSyncProductToSupabase(target);
        showNotification(`📦 Produto "${target.title}" movido para Rascunho com sucesso!`, 'gold');
      }
      return next;
    });
  };

  const moveSelectedToDraft = (productIds) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return;
    const idSet = new Set(productIds);

    setProducts((prev) => {
      const next = prev.map((p) => (idSet.has(p.id) ? { ...p, status: 'rascunho' } : p));
      const toSync = next.filter(p => idSet.has(p.id));
      safeSyncProductsBatchToSupabase(toSync);
      return next;
    });
    showNotification(`📦 ${productIds.length} produto(s) movido(s) para Rascunho!`, 'gold');
  };

  const deleteSelectedDrafts = async (productIds) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return false;
    const idSet = new Set(productIds);
    let removedItems = [];
    productIds.forEach((id) => pendingDeleteIdsRef.current.add(id));

    setProducts((prev) => {
      removedItems = prev.filter((p) => idSet.has(p.id));
      return prev.filter((p) => !idSet.has(p.id));
    });
    setPendingProducts((prev) => prev.filter((p) => !idSet.has(p.id)));

    const client = getSupabaseClient();
    if (!client) {
      productIds.forEach((id) => pendingDeleteIdsRef.current.delete(id));
      showNotification(`🗑️ ${productIds.length} rascunho(s) removido(s).`);
      return true;
    }

    try {
      // Divide em lotes de 80 IDs para nunca estourar limite de URL no PostgREST ao excluir centenas de rascunhos
      const CHUNK_SIZE = 80;
      const chunks = [];
      for (let i = 0; i < productIds.length; i += CHUNK_SIZE) {
        chunks.push(productIds.slice(i, i + CHUNK_SIZE));
      }

      for (const batchIds of chunks) {
        const { error } = await client.from('products').delete().in('id', batchIds);
        if (error) {
          if (removedItems.length > 0) {
            setProducts((prev) => [...removedItems, ...prev]);
          }
          showNotification(`Erro ao excluir rascunhos no banco: ${error.message}`, 'error');
          return false;
        }
      }

      const remainingIds = new Set();
      for (const batchIds of chunks) {
        const { data: remainingRows } = await client
          .from('products')
          .select('id')
          .in('id', batchIds);
        if (Array.isArray(remainingRows)) {
          remainingRows.forEach((r) => remainingIds.add(r.id));
        }
      }

      if (remainingIds.size > 0) {
        const restored = removedItems.filter((item) => remainingIds.has(item.id));
        if (restored.length > 0) {
          setProducts((prev) => [...restored, ...prev]);
        }
        showNotification('Alguns itens não foram apagados por falta de permissão administrativa no banco. Faça login novamente.', 'error');
        return false;
      }

      showNotification(`🗑️ ${productIds.length} rascunho(s) removido(s) definitivamente.`);
      return true;
    } catch (err) {
      if (removedItems.length > 0) {
        setProducts((prev) => [...removedItems, ...prev]);
      }
      showNotification(`Erro de rede ao excluir rascunhos: ${err.message}`, 'error');
      return false;
    } finally {
      productIds.forEach((id) => pendingDeleteIdsRef.current.delete(id));
    }
  };

  const runBulkPricingUpdate = async (productIds, batchTransformFn, successLabel) => {
    if (!Array.isArray(productIds) || productIds.length === 0) {
      return { success: false, productsUpdated: 0, totalVariationsUpdated: 0 };
    }

    const idSet = new Set(productIds);
    const currentCatalog = Array.isArray(productsRef.current) ? productsRef.current : products;
    const selectedProducts = currentCatalog.filter((p) => idSet.has(p.id));

    if (selectedProducts.length === 0) {
      return { success: false, productsUpdated: 0, totalVariationsUpdated: 0 };
    }

    const { updatedProducts, summary } = batchTransformFn(selectedProducts);
    const updatedMap = new Map(updatedProducts.map((p) => [p.id, p]));
    const nextCatalog = currentCatalog.map((p) => updatedMap.get(p.id) || p);

    productsRef.current = nextCatalog;
    setProducts(nextCatalog);

    const syncRes = await safeSyncProductsBatchToSupabase(updatedProducts);
    if (!syncRes?.success) {
      showNotification(
        `⚠️ ${successLabel} aplicada localmente (${summary.totalVariationsUpdated} variações), mas falhou ao gravar no Supabase: ${syncRes?.error || 'erro de rede/permissão'}.`,
        'error'
      );
      return { success: false, ...summary, error: syncRes?.error };
    }

    showNotification(
      `✅ ${successLabel} aplicada em ${summary.productsUpdated} produto(s) e ${summary.totalVariationsUpdated} variação(ões), mantidos em Rascunho e salvos no banco!`,
      'success'
    );
    return { success: true, ...summary };
  };

  /**
   * Aplica tabela de preços por tamanho (cm) + estoque fixo em massa mantendo rascunhos e gravando no Supabase.
   */
  const applyBulkSizeTableToProducts = (productIds, options = {}) =>
    runBulkPricingUpdate(
      productIds,
      (selected) =>
        applySizeTableToProductsBatch(selected, {
          ...options,
          preserveStatus: options.preserveStatus !== false
        }),
      'Tabela por Tamanho'
    );

  /**
   * Aplica preço de atacado fixo + sugerido fixo + estoque fixo em todas as variações selecionadas, mantendo rascunho.
   */
  const applyBulkFixedPriceToProducts = (productIds, options = {}) =>
    runBulkPricingUpdate(
      productIds,
      (selected) =>
        applyFixedPriceToProductsBatch(selected, {
          ...options,
          preserveStatus: options.preserveStatus !== false
        }),
      'Preço Fixo em Massa'
    );

  // Items Per Page Setting (Configured by Factory Admin)
  const [itemsPerPage, setItemsPerPageState] = useState(() => {
    if (typeof window !== 'undefined') {
      return Number(localStorage.getItem('apex_items_per_page')) || 12;
    }
    return 12;
  });

  const setItemsPerPage = (num) => {
    const val = Number(num);
    setItemsPerPageState(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('apex_items_per_page', String(val));
      broadcastSync('itemsPerPage', val);
    }
    syncToSupabase('company_settings', { id: 1, items_per_page: val });
    showNotification(`Limite do catálogo configurado para ${val} produtos por página!`);
  };

  // Items Per Row Setting (Configured by Factory Admin: 3, 4, or 6 columns)
  const [itemsPerRow, setItemsPerRowState] = useState(() => {
    if (typeof window !== 'undefined') {
      return Number(localStorage.getItem('apex_items_per_row')) || 4;
    }
    return 4;
  });

  const setItemsPerRow = (num) => {
    const val = Number(num);
    setItemsPerRowState(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('apex_items_per_row', String(val));
      broadcastSync('itemsPerRow', val);
    }
    syncToSupabase('company_settings', { id: 1, items_per_row: val });
    showNotification(`Grade configurada para ${val} produtos por linha!`);
  };

  // Company Settings & Legal Shielding (Configurable by Admin)
  const [companySettings, setCompanySettingsState] = useState(() => {
    const defaultSettings = {
      name: "Ponto SMD",
      subtitle: "Plataforma Fabril de Dropshipping & Produtos sob Medida",
      cnpj: "",
      phone: "",
      email: "",
      address: "",
      socialLinks: {
        instagram: "",
        facebook: "",
        whatsapp: "",
        youtube: ""
      },
      heroSettings: {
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
      },
      mySites: [],
      monthlyFixedCost: 15000,
      taxRatePct: 5,
      machineHourlyRate: 46.85,
      laborHourlyRate: 12.50,
      retailMarginPct: 150,
      factoryWholesaleMarginPct: 60,
      defaultPackagingCost: 4.5,
      maxWallHeightCm: 25,
      isMaxHeightLockedDefault: true,
      minSheetM2: 0.20,
      enabledProjectTypes: {
        logo_parede: true,
        placa_fundo: true,
        texto_simples: true
      },
      disabledFontIds: [],
      lumenDailyLimit: 30,
      termsContent: DEFAULT_TERMS_OF_SERVICE.trim(),
      privacyContent: DEFAULT_PRIVACY_POLICY.trim()
    };

    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('smd_company_settings');
      if (saved) {
        try { 
          const parsed = JSON.parse(saved); 
          if (parsed && parsed.name && !parsed.name.includes('Apex')) {
            return {
              ...defaultSettings,
              ...parsed,
              heroSettings: sanitizeHeroSettings({
                ...defaultSettings.heroSettings,
                ...(parsed.heroSettings || {})
              }),
              termsContent: (parsed.termsContent && parsed.termsContent.trim().length > 50) ? parsed.termsContent : defaultSettings.termsContent,
              privacyContent: (parsed.privacyContent && parsed.privacyContent.trim().length > 50) ? parsed.privacyContent : defaultSettings.privacyContent
            };
          }
        } catch (e) {}
      }
    }
    return defaultSettings;
  });

  const recalculateMaterialPrices = () => {
    // No-op: cálculos matemáticos automáticos por m² foram desativados.
    // Todos os pedidos sob medida são orçados manualmente pela fábrica via Gestor Pro CNC.
  };

  const updateCompanySettings = (newSettings, shouldRecalculatePricing = true) => {
    setCompanySettingsState((prev) => {
      const updated = {
        ...prev,
        ...newSettings,
        heroSettings: sanitizeHeroSettings(newSettings.heroSettings ?? prev.heroSettings)
      };
      if (typeof window !== 'undefined') {
        localStorage.setItem('smd_company_settings', JSON.stringify(updated));
        broadcastSync('companySettings', updated);
      }

      const client = getSupabaseClient();
      if (client) {
        const payloadSocialLinks = {
          ...(updated.socialLinks || {}),
          subtitle: updated.subtitle || '',
          heroSettings: updated.heroSettings || {}
        };

        client.from('company_settings').upsert({
          id: 1,
          name: updated.name || '',
          cnpj: updated.cnpj || '',
          phone: updated.phone || '',
          email: updated.email || '',
          address: updated.address || '',
          my_sites: updated.mySites || [],
          social_links: payloadSocialLinks,
          hero_settings: updated.heroSettings || {},
          legal_terms: updated.termsContent || '',
          legal_privacy: updated.privacyContent || '',
          items_per_row: itemsPerRow,
          items_per_page: itemsPerPage,
          lumen_daily_limit: Number(updated.lumenDailyLimit) || 30,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' }).then(({ error }) => {
          if (error) console.warn('[Supabase Company Settings Sync Error]:', error.message);
        });
      }

      return updated;
    });

    showNotification('Configurações da empresa salvas com sucesso!');
  };

  return (
    <StoreContext.Provider
      value={{
        theme,
        toggleTheme,
        viewMode,
        setViewMode,
        adminEmail,
        setAdminEmail,
        currentUser,
        users,
        updateUserStatus,
        deleteUser,
        updateProfile,
        loginAsAdmin,
        loginAsReseller,
        registerReseller,
        requestPasswordReset,
        updateAccountPassword,
        isPasswordRecovery,
        setIsPasswordRecovery,
        logout,
        categories,
        addCategory,
        editCategory,
        deleteCategory,
        autoTranslateAllCategories,
        normalizeCategoryName,
        materials,
        addMaterial,
        updateMaterial,
        deleteMaterial,
        setMaterials,
        recalculateMaterialPrices,
        fonts,
        addCustomFont,
        removeFont,
        restoreFonts,
        products,
        isInitialLoading,
        isSettingsLoaded,
        addProduct,
        importShopeeProducts,
        activateProduct,
        activateSelectedDrafts,
        moveProductToDraft,
        moveSelectedToDraft,
        deleteSelectedDrafts,
        applyBulkSizeTableToProducts,
        applyBulkFixedPriceToProducts,
        pendingProducts,
        suggestProductByReseller,
        requestCustomQuote,
        approveProductByAdmin,
        rejectProductByAdmin,
        updateProduct,
        deleteProduct,
        cart,
        addToCart,
        removeFromCart,
        clearCart,
        orders,
        submitOrder,
        updateOrderStatus,
        advanceProductionStage,
        rollbackProductionStage,
        updateOrderFiscalData,
        deleteOrder,
        walletBalance,
        walletTransactions,
        addWalletFunds,
        deductWalletFunds,
        resetWalletToZero,
        notification,
        showNotification,
        isMagicImportOpen,
        magicImportInitialData,
        openMagicImport,
        closeMagicImport,
        itemsPerPage,
        setItemsPerPage,
        itemsPerRow,
        setItemsPerRow,
        companySettings,
        updateCompanySettings,
        setCompanySettings: updateCompanySettings,
        resetSystemForProduction,
        restoreFullBackup,
        syncAllToSupabase,
        getSupabaseCredentials,
        saveSupabaseCredentials,
        testSupabaseConnection,
        deductRawMaterialsForOrder,
        notifyResellerViaWhatsApp,
        openWhatsAppNotification,
        buildWhatsAppLink,
        generateWhatsAppMessage,
        NOTIFICATION_EVENTS,
        notifyOrderStatusToTelegram,
        openTelegramShare,
        buildTelegramShareLink,
        TELEGRAM_BOT_URL
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => useContext(StoreContext);
