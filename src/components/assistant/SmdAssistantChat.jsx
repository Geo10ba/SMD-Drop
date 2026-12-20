import React, { useState, useRef, useEffect } from "react";
import {
  X, Send, Bot, User, Sparkles, Trophy, Search,
  Focus, ChevronUp, ChevronDown, Trash2, Copy, BookOpen, Check,
  Mic, MicOff, Volume2, VolumeX, ShoppingCart, CheckCircle2, ArrowRight,
  SendHorizontal, Coffee, AlertTriangle, MessageSquare
} from "lucide-react";
import {
  parseLumenActions,
  buildFactoryBriefingMetrics,
  generateFactoryBriefingText,
  countFactoryCatalogStatuses
} from "../../utils/lumenActions";
import { LumenMascot } from "./SmdFlowMascot";
import { SmdFlowCelebration } from "./SmdFlowCelebration";
import { SmdFlowQuests } from "./SmdFlowQuests";
import { SmdFlowTutorials } from "./SmdFlowTutorials";
import { LumenWhatsappSimulator } from "./LumenWhatsappSimulator";
import { LumenSeoAuditor } from "./LumenSeoAuditor";
import { sendFactoryDailyBriefingToTelegram } from "../../services/telegramNotification";
import { askLumenAssistant } from "../../lib/smdAssistIa";
import { getAuthHeaders } from "../../lib/supabase";
import {
  runDeterministicLumenAgent,
  buildProactiveAffiliateAlerts,
  buildHumanHandoffPayload,
  sanitizeLumenOutputText
} from "../../utils/lumenAgentEngine";
import { ProfitCalculatorModal } from "../reseller/ProfitCalculatorModal";
import { useStore } from "../../context/StoreContext";

const MEMORY_KEY = "lumen_memory";
const MEMORY_TTL_MS = 48 * 60 * 60 * 1000; // 48h

function loadMemory() {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (!raw) return null;
    if (
      raw.includes("VIP Gold") ||
      raw.includes("100% de desconto") ||
      raw.includes("[[ACTION:") ||
      raw.includes("ACTION:") ||
      raw.includes("dono da fábrica") ||
      raw.includes("custo de fabricação")
    ) {
      localStorage.removeItem(MEMORY_KEY);
      return null;
    }
    const mem = JSON.parse(raw);
    if (Date.now() - mem.lastSeenAt > MEMORY_TTL_MS) {
      localStorage.removeItem(MEMORY_KEY);
      return null;
    }
    return mem;
  } catch {
    return null;
  }
}

/**
 * Renderiza Markdown básico (**negrito**, *itálico*, `código`, ### títulos) em JSX seguro.
 */
function renderInlineMarkdown(line, keyPrefix) {
  const parts = [];
  const rx = /(\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*(?!\s)[^*\n]+?(?<!\s)\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = rx.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("***") && token.endsWith("***")) {
      parts.push(<strong key={`${keyPrefix}-bi-${idx}`} className="font-bold italic text-white">{token.slice(3, -3)}</strong>);
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={`${keyPrefix}-b-${idx}`} className="font-bold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={`${keyPrefix}-i-${idx}`} className="italic text-slate-200">{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code key={`${keyPrefix}-c-${idx}`} className="px-1 py-0.5 rounded bg-slate-900/90 border border-slate-700 font-mono text-[10px] text-amber-300">
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = rx.lastIndex;
    idx += 1;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts.length > 0 ? parts : line;
}

function renderFormattedChatText(text) {
  const lines = String(text || "").split(/\r?\n/);
  return (
    <div className="space-y-1">
      {lines.map((rawLine, lineIdx) => {
        if (!rawLine.trim()) {
          return <div key={`sp-${lineIdx}`} className="h-1" />;
        }
        const headingMatch = rawLine.match(/^#{1,6}\s+(.*)$/);
        if (headingMatch) {
          return (
            <p key={`hd-${lineIdx}`} className="font-bold text-amber-200 text-xs pt-0.5">
              {renderInlineMarkdown(headingMatch[1], `h-${lineIdx}`)}
            </p>
          );
        }
        const normalizedLine = rawLine.replace(/^\s*[-*+]\s+/, "• ");
        return (
          <p key={`ln-${lineIdx}`} className="leading-relaxed break-words">
            {renderInlineMarkdown(normalizedLine, `l-${lineIdx}`)}
          </p>
        );
      })}
    </div>
  );
}

function saveMemory(messages, userName) {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
  const lastTopic = lastUserMsg?.content?.slice(0, 80) ?? null;
  const mem = { messages: messages.slice(-10), lastTopic, lastSeenAt: Date.now(), userName };
  localStorage.setItem(MEMORY_KEY, JSON.stringify(mem));
}

function clearMemory() {
  localStorage.removeItem(MEMORY_KEY);
}

function playChime(type = 'action') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'action') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.18);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } else if (type === 'mic') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    }
  } catch (e) {}
}


function buildGreeting(mem) {
  const hour = new Date().getHours();
  const period = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const name = mem?.userName ? `, ${mem.userName}` : "";
  if (mem?.lastTopic) {
    return `${period}${name}! 👋 Eu sou o Lumen, seu Mentor de Vendas na SMD Drop! ⚡ Você estava me perguntando sobre "${mem.lastTopic.trim()}" — quer continuar de onde parou ou tem uma nova dúvida?`;
  }
  return `${period}${name}! 👋 Eu sou o Lumen, seu Mentor de Vendas e Assistente Inteligente na SMD Drop! ⚡\n\nEstou aqui para te ajudar a escolher os melhores produtos de fábrica, calcular lucros, quebrar objeções de clientes e vender sem estoque no Mercado Livre, Shopee e Instagram. Como posso te ajudar hoje?`;
}

const SUGGESTIONS = [
  "💰 Ver mais lucrativos",
  "🧮 Simular lucro com Ads",
  "📦 Como funciona o dropshipping?",
  "👶 Sugestões para nicho Bebê",
  "🙏 Sugestões nicho Religioso",
  "🚚 Passo a passo do meu 1º pedido"
];

const QUICK_PILLS = [
  { label: "Ver mais lucrativos", prompt: "Qual produto lucra mais na Shopee?" },
  { label: "Simular lucro", prompt: "Simular lucro com Ads na Shopee" },
  { label: "Como funciona", prompt: "Como funciona o envio cego e prazo da fábrica?" },
  { label: "Minhas vendas", prompt: "Analisar minhas vendas e CPC de Ads" },
  { label: "Calendário", prompt: "Calendário de postagem por nicho" }
];

const NICHE_PILLS = [
  { label: "Bebê", prompt: "Sugestões de produtos para nicho bebê" },
  { label: "Religioso", prompt: "Sugestões de produtos para nicho religioso" },
  { label: "Pet", prompt: "Sugestões de produtos para nicho pet" },
  { label: "Escritório", prompt: "Sugestões de produtos para nicho escritório" },
  { label: "Presente", prompt: "Sugestões de produtos para nicho presente" }
];


const PERSONA_SUGGESTIONS = {
  geral: [
    "💰 Qual nome lucra mais na Shopee?",
    "📦 Como funciona o envio cego com etiqueta?",
    "🚀 Passo a passo do meu 1º pedido até o Pix e rastreio"
  ],
  anuncio: [
    "✨ Crie um anúncio completo de Luminária Neon para Shopee",
    "🏷️ 3 Títulos SEO de até 60 caracteres para Letreiro Acrílico",
    "📋 Ficha Técnica com benefícios para Mercado Livre"
  ],
  lucro: [
    "💰 Quero lucrar R$ 40 limpos na Shopee: qual o preço de venda?",
    "⚖️ Qual o Break-Even (preço mínimo) no Mercado Livre?",
    "📊 Quais as taxas atuais de Shopee vs ML Clássico vs ML Premium?"
  ],
  objecoes: [
    "🎯 Script: O cliente disse 'achei caro, tem desconto?'",
    "🚚 Script: O cliente achou o frete alto",
    "⏳ Script: O cliente perguntou quantos dias demora a fabricação"
  ],
  copy: [
    "✨ Crie 5 títulos magnéticos de até 60 caracteres para Shopee",
    "📝 Escreva uma descrição com benefícios e ficha técnica para ML",
    "🎥 Crie um roteiro de 30 segundos para vídeo do TikTok/Reels"
  ],
  tecnico: [
    "🧩 Qual a diferença entre Acrílico Espelhado e Acrílico Cast?",
    "⚡ Como instalar a fonte bivolt 12V na luminária Neon LED?",
    "📏 Quando usar MDF 3mm vs MDF 6mm em letreiros?"
  ]
};

const ADMIN_SUGGESTIONS = [
  "☕ Briefing Matinal da Fábrica (Produção & Insumos)",
  "⚠️ Auditor de Gargalos: Pedidos parados há mais de 48h",
  "📦 Status de Estoque de Acrílico Cast e Fita Neon",
  "🚚 Pedidos prontos para Expedição e Etiqueta"
];

export function SmdAssistantChat() {
  const {
    viewMode,
    setViewMode,
    products,
    materials,
    orders,
    cart,
    currentUser,
    walletBalance,
    addToCart,
    updateOrderStatus,
    showNotification,
    companySettings,
    openTelegramShare
  } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [activePersona, setActivePersona] = useState("geral");
  const [simulatorProduct, setSimulatorProduct] = useState(null);
  const [dailyUsage, setDailyUsage] = useState(null);

  // Speech & Voice State
  const [isListening, setIsListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const recognitionRef = useRef(null);

  const toggleSpeechRecognition = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (showNotification) showNotification('🎙️ Reconhecimento de voz não suportado neste navegador (use Google Chrome ou Edge).');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        playChime('mic');
      };

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join('');
        setInput(transcript);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      setIsListening(false);
    }
  };

  const toggleSpeak = (idx, text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (showNotification) showNotification('🔊 Síntese de voz não suportada pelo navegador.');
      return;
    }

    if (speakingIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }

    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\[\[ACTION:[^\]]+\]\]/g, '')
      .replace(/[*_#•]/g, ' ')
      .trim();

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'pt-BR';
    utter.rate = 1.05;
    utter.onend = () => setSpeakingIdx(null);
    utter.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utter);
  };

  const handleExecuteAction = (action) => {
    if (!action || !action.type) return;

    if (action.type === 'ADD_TO_CART') {
      const query = (action.params[0] || '').toLowerCase().trim();
      const fallbackTitle = (action.params[1] || '').toLowerCase().trim();
      const target = (products || []).find((p) =>
        (p.id && String(p.id).toLowerCase() === query) ||
        (p.title && p.title.toLowerCase().includes(query)) ||
        (fallbackTitle && p.title && p.title.toLowerCase().includes(fallbackTitle))
      ) || products?.[0];

      const qty = parseInt(action.params[2]) || 1;
      if (target && addToCart) {
        addToCart(target, qty);
        playChime('action');
        if (showNotification) showNotification(`🛒 "${target.title}" (x${qty}) adicionado ao carrinho!`);
      } else {
        if (showNotification) showNotification('⚠️ Produto não encontrado no catálogo.');
      }
    } else if (action.type === 'UPDATE_ORDER_STATUS') {
      const orderId = action.params[0];
      const newStatus = action.params[1] || 'in_production';
      if (orderId && updateOrderStatus) {
        updateOrderStatus(orderId, newStatus);
        playChime('action');
        if (showNotification) showNotification(`🏭 Pedido #${orderId} atualizado para "${newStatus}"!`);
      }
    } else if (action.type === 'NAVIGATE') {
      const targetMode = action.params[0];
      if ((targetMode === 'factory' || targetMode === 'reseller') && setViewMode) {
        setViewMode(targetMode);
        playChime('action');
        if (showNotification) showNotification(`🧭 Alternado para modo ${targetMode === 'factory' ? 'Fábrica' : 'Revendedor'}.`);
      }
    } else if (action.type === 'GENERATE_COPY') {
      const prodName = action.params[1] || action.params[0] || 'Luminária';
      setActivePersona('anuncio');
      handleSend(`Lumen, crie o anúncio completo para Shopee e Mercado Livre para o produto: "${prodName}". Inclua títulos SEO de 60 caracteres, ficha técnica e cálculo de preço.`);
    } else if (action.type === 'FACTORY_BRIEFING') {
      const counts = countFactoryCatalogStatuses(products);
      const metrics = {
        ...buildFactoryBriefingMetrics({ orders, materials, products }),
        publishedCount: counts.publishedCount,
        draftCount: counts.draftCount
      };
      const briefing = generateFactoryBriefingText(metrics, currentUser?.name || 'Geovan', new Date());
      setMessages((prev) => [...prev, { role: 'assistant', content: briefing, allowActions: true }]);
      playChime('action');
    } else if (action.type === 'SEND_TELEGRAM_BRIEFING') {
      const metrics = buildFactoryBriefingMetrics({ orders, materials, products });
      sendFactoryDailyBriefingToTelegram({
        ownerName: currentUser?.name || 'Geovan Calado',
        ...metrics
      }).then((ok) => {
        if (ok) {
          playChime('action');
          if (showNotification) showNotification('📲 Resumo Matinal enviado com sucesso ao Telegram (@smddropbot)!', 'success');
        } else {
          if (showNotification) showNotification('⚠️ Falha ao entregar ao Telegram. Verifique as credenciais.', 'error');
        }
      });
    } else if (action.type === 'OPEN_ZAP_SIMULATOR') {
      setActivePersona('zap');
    } else if (action.type === 'OPEN_SEO_AUDITOR') {
      setActivePersona('seo');
    } else if (action.type === 'SHARE_TELEGRAM' || action.type === 'TELEGRAM_NOTIFY') {
      const text = action.params.join(':') || 'Atualização da Fábrica SMD Drop';
      const shareUrl = `https://t.me/share/url?url=https://drop-seven-rust.vercel.app&text=${encodeURIComponent('⚡ Alerta SMD Drop:\n' + text)}`;
      window.open(shareUrl, '_blank');
    }
  };

  const [copiedMsgIndex, setCopiedMsgIndex] = useState(null);

  const getLiveSystemContext = () => {
    const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';
    const modeText = viewMode === 'factory' ? 'Painel do Fabricante (Gestão Fábrica)' : 'Portal do Revendedor (Catálogo Atacado)';
    
    // Detect open modal or product title currently on user screen
    let activeProductText = 'Nenhum produto específico aberto no momento.';
    if (typeof document !== 'undefined') {
      const modalHeader = document.querySelector('[class*="Modal"] h3, [class*="modal"] h3, .glass-panel h3');
      if (modalHeader && modalHeader.textContent && modalHeader.textContent.trim().length > 3) {
        activeProductText = `📌 PRODUTO/TELA EM DESTAQUE NA TELA DO USUÁRIO AGORA: "${modalHeader.textContent.trim()}"`;
      }
    }

    const isAdmin = currentUser?.role === 'admin' || currentUser?.email?.toLowerCase() === 'geovancalado@gmail.com';
    const isFactoryAdminView = viewMode === 'factory' && isAdmin;
    const userBalanceNum = Number(currentUser?.walletBalance || walletBalance || 0).toFixed(2);
    
    let userText = 'Revendedor Visitante (Não Logado)';
    if (currentUser) {
      if (isFactoryAdminView) {
        userText = `👑 USUÁRIO CONECTADO: ${currentUser.name} (PROPRIETÁRIO & ADMINISTRADOR DA FÁBRICA SMD DROP).\n` +
          `⚠️ DIRETRIZ ABSOLUTA PARA O LUMEN: Você está falando diretamente com o DONO DA FÁBRICA / SEU CHEFE (Geovan Calado)! ` +
          `JAMAIS o trate como revendedor, NUNCA invente níveis como "VIP Gold", e NUNCA fale em "desconto" ou "100% de desconto". ` +
          `Auxilie-o com foco gerencial na operação fabril, esteira de produção de acrílico/neon/MDF, estoque de insumos, expedição e catálogo. Saldo em carteira no sistema: R$ ${userBalanceNum}.`;
      } else {
        userText = `👤 REVENDEDOR CONECTADO: ${currentUser.name} (Revendedor Parceiro Oficial da SMD Drop, Saldo em Carteira: R$ ${userBalanceNum})`;
      }
    }

    const cartSummary = cart && cart.length > 0
      ? `${cart.length} item(ns) adicionado(s) (Subtotal: R$ ${cart.reduce((acc, i) => acc + (parseFloat(i.wholesalePrice || i.price || 0) * (i.quantity || 1)), 0).toFixed(2)})`
      : 'Carrinho de compras vazio.';

    const activeProds = (products || []).filter(p => p.status === 'approved' || p.status === 'ativo' || (!p.status && p.inStock));
    const draftProds = (products || []).filter(
      p => p.pricingType !== 'custom_quote' && (p.status === 'rascunho' || p.status === 'draft' || p.status === 'pending_approval' || (!p.status && !p.inStock))
    );
    const todayFormatted = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const nowTimeFormatted = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const prodList = activeProds.length > 0
      ? activeProds.map((p) => `- ${p.title} (Categoria: ${p.category || 'Geral'}, Seu preço: R$ ${parseFloat(p.wholesalePrice || p.pricePerM2 || 0).toFixed(2)}, Preço sugerido: R$ ${parseFloat(p.suggestedRetailPrice || 0).toFixed(2)})`).join('\n')
      : 'Nenhum produto ativo no catálogo público.';

    const safeMaterials = materials || [];
    const matList = materials && materials.length > 0
      ? materials.map((m) => `- ${m.name} (Atacado: R$ ${parseFloat(m.wholesalePricePerM2 || 0).toFixed(2)}/m²)`).join('\n')
      : 'Nenhum material de fábrica cadastrado.';

    const orderList = orders && orders.length > 0
      ? orders.map((o) => {
          const statusMap = {
            draft: 'Rascunho / Carrinho',
            pending: 'Pendente de Pagamento',
            in_production: 'Em Produção na Fábrica',
            shipped: 'Enviado (Em trânsito)',
            delivered: 'Entregue',
            cancelled: 'Cancelado'
          };
          const statusLabel = statusMap[o.status] || o.status || 'Em Processamento';
          return `- Pedido #${o.id || o.orderNumber}: Status = "${statusLabel}", Valor = R$ ${(parseFloat(o.wholesaleTotal || o.total || 0)).toFixed(2)}, Rastreio = ${o.trackingCode || 'Aguardando envio'}`;
        }).join('\n')
      : 'Nenhum pedido cadastrado no momento.';

    
    let factoryContext = '';
    if (isFactoryAdminView) {
      const metrics = buildFactoryBriefingMetrics({ orders, materials, products });
      factoryContext = `\n🏭 SITUAÇÃO OPERACIONAL DA FÁBRICA HOJE (DADOS AO VIVO):\n` +
        `- Pedidos Ativos em Andamento: ${metrics.activeCount} (Aguardando: ${metrics.pendingCount}, Em Produção: ${metrics.productionCount}, Despachados: ${metrics.shippedCount})\n` +
        `- Total Faturamento de Atacado em Esteira: R$ ${metrics.pipelineWholesaleTotal.toFixed(2)}\n` +
        `- Pedidos Parados há mais de 48h (Gargalos): ${metrics.stalledOrdersCount}\n` +
        `- Insumos Cadastrados: ${safeMaterials.length}\n`;
    }

    const materialsSection = isFactoryAdminView ? `\n\n🛠️ MATERIAIS DE FÁBRICA DISPONÍVEIS:\n${matList}` : '';
    const catalogHeaderCount = isFactoryAdminView ? `${activeProds.length} ativos, ${draftProds.length} rascunhos` : `${activeProds.length} ativos`;

    return `📍 LOCALIZAÇÃO E CONTEXTO EM TEMPO REAL NA TELA DO USUÁRIO:\n` +
           `- Data e Hora Atual do Sistema: ${todayFormatted} (${nowTimeFormatted})\n` +
           `- Modo da Aplicação: ${modeText}\n` +
           `- Rota/URL: ${currentPath}\n` +
           `- Carrinho de Compras: ${cartSummary}\n` +
           `- ${activeProductText}\n\n` +
           `👤 PERFIL CONECTADO:\n${userText}\n\n` +
           `📦 PRODUTOS ATIVOS NO CATÁLOGO OFICIAL (${catalogHeaderCount}):\n${prodList}` +
           `${materialsSection}\n\n` +
           `🚚 HISTÓRICO DE PEDIDOS DO USUÁRIO:\n${orderList}` + factoryContext;
  };

  const [messages, setMessages] = useState(() => {
    const mem = loadMemory();
    if (mem && mem.messages.length > 0) {
      return [{ role: "assistant", content: buildGreeting(mem) }, ...mem.messages];
    }
    return [{
      role: "assistant",
      content: "Olá! Eu sou o Lumen, seu assistente inteligente na plataforma SMD Drop! ⚡\n\nComo posso te ajudar hoje?"
    }];
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [emotion, setEmotion] = useState("normal");
  const messagesEndRef = useRef(null);

  // Drag state
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, lastX: 0, lastY: 0, isDragging: false, hasMoved: false });

  // Idle state
  const [isIdle, setIsIdle] = useState(false);
  const idleTimeoutRef = useRef(null);

  // Modals & Panels
  const [showQuests, setShowQuests] = useState(false);
  const [showTutorials, setShowTutorials] = useState(false);

  // Spotlight (copiloto rapido)
  const [showSpotlight, setShowSpotlight] = useState(false);
  const [spotlightInput, setSpotlightInput] = useState("");
  const [spotlightLoading, setSpotlightLoading] = useState(false);
  const [spotlightResult, setSpotlightResult] = useState(null);
  const spotlightInputRef = useRef(null);

  // Focus Mode (25 min timer)
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [focusTimeLeft, setFocusTimeLeft] = useState(25 * 60);

  // Quick actions menu above mascot
  const [showActions, setShowActions] = useState(false);

  // Easter egg dizzy
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);
  const [isDizzy, setIsDizzy] = useState(false);

  // Idle tip timer
  const resetIdleTimer = () => {
    setIsIdle(false);
    if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
    idleTimeoutRef.current = setTimeout(() => {
      setIsIdle(true);
    }, 60000);
  };

  useEffect(() => {
    resetIdleTimer();
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, resetIdleTimer));

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowSpotlight(false);
        setShowQuests(false);
        setShowTutorials(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
      events.forEach((e) => window.removeEventListener(e, resetIdleTimer));
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Timer do Modo Foco
  useEffect(() => {
    let timer;
    if (isFocusMode && focusTimeLeft > 0) {
      timer = setInterval(() => setFocusTimeLeft((p) => p - 1), 1000);
    } else if (focusTimeLeft === 0 && isFocusMode) {
      setIsFocusMode(false);
      setEmotion("celebrating");
      window.dispatchEvent(new CustomEvent("smdflow-sale", { detail: { value: "Sessão de Foco SMD Concluída por Lumen! 🎯" } }));
      setTimeout(() => setEmotion("normal"), 4000);
    }
    return () => clearInterval(timer);
  }, [isFocusMode, focusTimeLeft]);

  // Scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) setTimeout(scrollToBottom, 100);
  }, [isOpen, messages]);

  // Handle Drag / Click on mascot
  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastX: position.x,
      lastY: position.y,
      isDragging: true,
      hasMoved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.isDragging) return;
    const deltaX = e.clientX - dragRef.current.startX;
    const deltaY = e.clientY - dragRef.current.startY;
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
      dragRef.current.hasMoved = true;
    }
    setPosition({ x: dragRef.current.lastX + deltaX, y: dragRef.current.lastY + deltaY });
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current.isDragging) return;
    dragRef.current.isDragging = false;

    if (!dragRef.current.hasMoved) {
      // Click detected
      clickCountRef.current += 1;
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);

      clickTimerRef.current = setTimeout(() => {
        if (clickCountRef.current === 1) {
          setIsOpen((prev) => !prev);
          setShowQuests(false);
          setShowTutorials(false);
        }
        clickCountRef.current = 0;
      }, 300);

      if (clickCountRef.current >= 5) {
        setIsDizzy(true);
        clickCountRef.current = 0;
        setTimeout(() => setIsDizzy(false), 2000);
      }
    }

    setTimeout(() => setIsDragging(false), 50);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Enviar mensagem no Chat Principal: prioriza /api/lumen para vendedor/catálogo (com fallback determinístico local)
  const handleSend = async (text) => {
    if (!text.trim() || loading) return;
    const userMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);
    setEmotion("thinking");

    const isAdmin =
      currentUser?.role === "admin" ||
      currentUser?.email?.toLowerCase() === "geovancalado@gmail.com";
    const isFactoryAdminView = viewMode === "factory" && isAdmin;

    try {
      // No Painel Fábrica (admin), perguntas de resumo/briefing/gargalos/rascunhos usam dados exatos locais (data real + contagens do painel)
      if (
        isFactoryAdminView &&
        /(briefing|resumo|hoje|do dia|matinal|gargalo|esteira|insumo|status de estoque|expedi[cç][aã]o|rascunho|parados|auditoria|como est[aá] a f[aá]brica|vis[aã]o geral)/i.test(text) &&
        !/(quanto ganho|legenda|copy|titulo seo|simular lucro|nome \d+cm|relogio|relógio|mandala)/i.test(text)
      ) {
        const counts = countFactoryCatalogStatuses(products);
        const metrics = {
          ...buildFactoryBriefingMetrics({ orders, materials, products }),
          publishedCount: counts.publishedCount,
          draftCount: counts.draftCount
        };
        const briefing = generateFactoryBriefingText(metrics, currentUser?.name || 'Geovan', new Date());
        const nextMessages = [
          ...messages,
          userMessage,
          {
            role: "assistant",
            content: briefing,
            allowActions: true
          }
        ];
        setMessages(nextMessages);
        saveMemory(nextMessages, currentUser?.name || "Admin Fábrica");
        setEmotion("happy");
        setTimeout(() => setEmotion("normal"), 3000);
        return;
      }

      // No Portal do Revendedor (ou pessoas gerais/lucro), sempre prioriza /api/lumen e motor determinístico
      if (!isFactoryAdminView || activePersona === "geral" || activePersona === "lucro") {
        try {
          const headers = await getAuthHeaders({ "Content-Type": "application/json" });
          const apiRes = await fetch("/api/lumen", {
            method: "POST",
            headers,
            body: JSON.stringify({
              question: text,
              history: [...messages, userMessage].slice(-6)
            })
          });

          if (apiRes.ok) {
            const payload = await apiRes.json();
            if (payload?.dailyUsage) setDailyUsage(payload.dailyUsage);
            if (payload?.answer) {
              const safeAnswer = sanitizeLumenOutputText(payload.answer, { isFactoryAdminView });
              const assistantMsg = {
                role: "assistant",
                content: safeAnswer,
                cards: Array.isArray(payload.cards) ? payload.cards : [],
                handoff: payload.handoff || null
              };
              const nextMessages = [...messages, userMessage, assistantMsg];
              setMessages(nextMessages);
              saveMemory(nextMessages, currentUser?.name || "Revendedor SMD");
              setEmotion("happy");
              setTimeout(() => setEmotion("normal"), 3000);
              return;
            }
          } else if (apiRes.status === 429) {
            const limitPayload = await apiRes.json().catch(() => ({}));
            if (limitPayload?.dailyUsage) setDailyUsage(limitPayload.dailyUsage);
            const limitMsg = {
              role: "assistant",
              content: sanitizeLumenOutputText(
                limitPayload?.error ||
                  "Limite diário de mensagens atingido por hoje. Fale direto com o atendimento pelo botão abaixo.",
                { isFactoryAdminView }
              ),
              cards: [],
              handoff:
                limitPayload?.handoff ||
                buildHumanHandoffPayload({
                  question: text,
                  history: [...messages, userMessage].slice(-4),
                  userName: currentUser?.name || "Revendedor",
                  whatsappUrl: companySettings?.socialLinks?.whatsapp
                })
            };
            setMessages((prev) => [...prev, limitMsg]);
            setEmotion("normal");
            return;
          }
        } catch {
          // Fallback local abaixo caso esteja offline ou sem serverless
        }

        const ownOrders = currentUser
          ? (orders || []).filter(
              (o) =>
                o.resellerEmail === currentUser.email ||
                o.userId === currentUser.id
            )
          : [];
        const localDet = runDeterministicLumenAgent({
          question: text,
          catalog: products || [],
          orders: ownOrders,
          walletBalance: Number(currentUser?.walletBalance ?? walletBalance ?? 0),
          isAuthenticated: Boolean(currentUser),
          userName: currentUser?.name || "Revendedor",
          history: [...messages, userMessage].slice(-6),
          companyWhatsapp: companySettings?.socialLinks?.whatsapp
        });

        if (localDet) {
          const assistantMsg = {
            role: "assistant",
            content: sanitizeLumenOutputText(localDet.answer, { isFactoryAdminView }),
            cards: Array.isArray(localDet.cards) ? localDet.cards : [],
            handoff: localDet.handoff || null
          };
          const nextMessages = [...messages, userMessage, assistantMsg];
          setMessages(nextMessages);
          saveMemory(nextMessages, currentUser?.name || "Revendedor SMD");
          setEmotion("happy");
          setTimeout(() => setEmotion("normal"), 3000);
          return;
        }
      }

      const toolMap = {
        geral: "suporte-sistema",
        anuncio: "persona-anuncio",
        lucro: "persona-lucro",
        objecoes: "persona-objecoes",
        tecnico: "persona-tecnico",
        copy: "persona-copy"
      };

      const response = await askLumenAssistant({
        tool: toolMap[activePersona] || "suporte-sistema",
        input: text,
        history: [...messages, userMessage].slice(-6),
        systemContext: getLiveSystemContext(),
      });

      if (response && response.success && response.content) {
        const cleanContent = sanitizeLumenOutputText(response.content, { isFactoryAdminView });
        const nextMessages = [...messages, userMessage, { role: "assistant", content: cleanContent }];
        setMessages(nextMessages);
        saveMemory(nextMessages, currentUser?.name || "Revendedor SMD");
        setEmotion("happy");
        setTimeout(() => setEmotion("normal"), 3000);
      } else {
        const handoff = buildHumanHandoffPayload({
          question: text,
          history: [...messages, userMessage].slice(-4),
          userName: currentUser?.name || "Revendedor",
          whatsappUrl: companySettings?.socialLinks?.whatsapp
        });
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "Não consegui responder agora — posso te encaminhar direto para o atendimento no WhatsApp.",
            handoff
          }
        ]);
        setEmotion("error");
        setTimeout(() => setEmotion("normal"), 3000);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "Erro de conexão com o Lumen." }]);
      setEmotion("error");
      setTimeout(() => setEmotion("normal"), 3000);
    } finally {
      setLoading(false);
    }
  };

  // Enviar no Spotlight
  const handleSpotlightSend = async () => {
    if (!spotlightInput.trim() || spotlightLoading) return;
    setSpotlightLoading(true);
    setSpotlightResult(null);
    setEmotion("thinking");

    const isAdmin =
      currentUser?.role === "admin" ||
      currentUser?.email?.toLowerCase() === "geovancalado@gmail.com";
    const isFactoryAdminView = viewMode === "factory" && isAdmin;

    try {
      if (!isFactoryAdminView) {
        try {
          const headers = await getAuthHeaders({ "Content-Type": "application/json" });
          const apiRes = await fetch("/api/lumen", {
            method: "POST",
            headers,
            body: JSON.stringify({
              question: spotlightInput,
              history: []
            })
          });
          if (apiRes.ok) {
            const payload = await apiRes.json();
            if (payload?.answer) {
              setSpotlightResult(sanitizeLumenOutputText(payload.answer, { isFactoryAdminView }));
              setEmotion("happy");
              setTimeout(() => setEmotion("normal"), 3000);
              return;
            }
          }
        } catch {
          // Fallback abaixo
        }

        const localDet = runDeterministicLumenAgent({
          question: spotlightInput,
          catalog: products || [],
          orders: [],
          walletBalance: Number(currentUser?.walletBalance ?? walletBalance ?? 0),
          isAuthenticated: Boolean(currentUser),
          userName: currentUser?.name || "Revendedor",
          history: [],
          companyWhatsapp: companySettings?.socialLinks?.whatsapp
        });
        if (localDet?.answer) {
          setSpotlightResult(sanitizeLumenOutputText(localDet.answer, { isFactoryAdminView }));
          setEmotion("happy");
          setTimeout(() => setEmotion("normal"), 3000);
          return;
        }
      }

      const response = await askLumenAssistant({
        tool: "suporte-sistema",
        input: spotlightInput,
        history: [],
        systemContext: getLiveSystemContext(),
      });

      if (response && response.success && response.content) {
        setSpotlightResult(sanitizeLumenOutputText(response.content, { isFactoryAdminView }));
        setEmotion("happy");
        setTimeout(() => setEmotion("normal"), 3000);
      } else {
        setSpotlightResult("Erro ao consultar o assistente. Tente novamente.");
        setEmotion("error");
        setTimeout(() => setEmotion("normal"), 3000);
      }
    } catch {
      setSpotlightResult("Erro de conexão com o Lumen.");
      setEmotion("error");
      setTimeout(() => setEmotion("normal"), 3000);
    } finally {
      setSpotlightLoading(false);
    }
  };

  const currentEmotion = isFocusMode ? "focus" : isIdle && !isOpen ? "sleeping" : emotion;

  const previousPriceMap = React.useMemo(() => {
    if (typeof window === 'undefined' || !Array.isArray(products) || products.length === 0) return null;
    try {
      const SNAP_KEY = 'smd_lumen_price_snapshot';
      const raw = localStorage.getItem(SNAP_KEY);
      const prevMap = raw ? JSON.parse(raw) : {};
      const nextMap = {};
      products.forEach((p) => {
        if (p?.id && Number(p.wholesalePrice) > 0) {
          nextMap[p.id] = Number(p.wholesalePrice);
        }
      });
      localStorage.setItem(SNAP_KEY, JSON.stringify(nextMap));
      return prevMap;
    } catch {
      return null;
    }
  }, [products]);

  const proactiveAlerts = React.useMemo(() => {
    if (!currentUser) return [];
    const ownOrders = (orders || []).filter(
      (o) => o.resellerEmail === currentUser.email || o.userId === currentUser.id
    );
    return buildProactiveAffiliateAlerts({
      products: products || [],
      orders: ownOrders,
      previousPriceMap
    });
  }, [currentUser, products, orders, previousPriceMap]);

  return (
    <>
      <SmdFlowCelebration />

      {simulatorProduct && (
        <ProfitCalculatorModal
          product={simulatorProduct}
          isOpen={Boolean(simulatorProduct)}
          onClose={() => setSimulatorProduct(null)}
        />
      )}

      {/* === SPOTLIGHT COPILOTO IA MODAL === */}
      {showSpotlight && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowSpotlight(false);
              setSpotlightResult(null);
            }
          }}
        >
          <div className="w-[520px] max-w-[92vw] bg-slate-900/95 border border-purple-500/40 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 text-white">
            <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-gradient-to-r from-purple-950/60 to-slate-900">
              <div className="size-9 rounded-xl bg-purple-600/30 flex items-center justify-center shrink-0 border border-purple-500/50">
                <Sparkles className="size-5 text-purple-400 animate-pulse" />
              </div>
              <input
                ref={spotlightInputRef}
                type="text"
                value={spotlightInput}
                onChange={(e) => setSpotlightInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSpotlightSend()}
                placeholder="Copiloto Lumen: O que deseja calcular ou saber agora?"
                className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
              />
              {spotlightInput && (
                <button
                  onClick={handleSpotlightSend}
                  disabled={spotlightLoading}
                  className="size-8 rounded-lg bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center shrink-0 transition active:scale-95 disabled:opacity-50"
                >
                  {spotlightLoading ? (
                    <span className="size-3.5 border-2 border-white/60 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Search className="size-3.5" />
                  )}
                </button>
              )}
              <button
                onClick={() => {
                  setShowSpotlight(false);
                  setSpotlightResult(null);
                }}
                className="size-8 rounded-lg hover:bg-slate-800 flex items-center justify-center shrink-0 text-slate-400 hover:text-white transition"
              >
                <X className="size-3.5" />
              </button>
            </div>

            {spotlightResult && (
              <div className="p-4 max-h-72 overflow-y-auto bg-slate-950/50 text-xs text-slate-200">
                {renderFormattedChatText(sanitizeLumenOutputText(spotlightResult, { isFactoryAdminView: viewMode === "factory" && (currentUser?.role === "admin" || currentUser?.email?.toLowerCase() === "geovancalado@gmail.com") }))}
              </div>
            )}

            {!spotlightResult && !spotlightLoading && (
              <div className="p-3 flex flex-wrap gap-1.5 bg-slate-950/40">
                {[
                  "Como orçar acrílico por m²?",
                  "Regras de envio cego de marketplace",
                  "Dicas de precificação Neon LED",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSpotlightInput(s);
                      setTimeout(handleSpotlightSend, 50);
                    }}
                    className="text-xs bg-slate-800/80 hover:bg-purple-900/40 border border-slate-700 hover:border-purple-500/50 rounded-full px-3 py-1 text-slate-300 hover:text-white transition"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {spotlightLoading && (
              <div className="p-6 flex items-center justify-center gap-2 text-slate-400 text-xs">
                <span className="size-4 border-2 border-purple-500/40 border-t-purple-400 rounded-full animate-spin" />
                Lumen analisando sua solicitação...
              </div>
            )}

            <div className="px-4 py-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-500">
              <span>Pressione ESC para fechar</span>
              <span>Lumen Copiloto</span>
            </div>
          </div>
        </div>
      )}

      {/* === FLOATING WIDGET === */}
      <div
        className={`fixed bottom-6 right-6 z-[1900] flex flex-col items-end ${
          !isDragging ? "transition-transform duration-700 ease-out" : ""
        }`}
        style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      >
        {/* Chat Window */}
        {isOpen && (
          <div className="w-[350px] md:w-[380px] h-[500px] bg-slate-900/95 border border-purple-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden mb-4 animate-in slide-in-from-bottom-5 duration-300 backdrop-blur-xl text-white">
            {/* Header */}
            <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-900 p-3.5 flex items-center justify-between shadow-lg">
              <div className="flex items-center gap-2.5">
                <div className="size-9 bg-purple-500/20 rounded-xl flex items-center justify-center border border-purple-400/30 relative">
                  <Bot className="size-5 text-purple-200" />
                  <div className="absolute bottom-0 right-0 size-2.5 bg-emerald-400 rounded-full border-2 border-slate-900" />
                </div>
                <div>
                  <p className="font-bold text-sm leading-none flex items-center gap-1">
                    Lumen ⚡
                    <Sparkles className="size-3 text-amber-300 fill-amber-300 animate-pulse" />
                  </p>
                  <p className="text-[10px] text-purple-200 mt-0.5">Assistente Virtual SMD Drop</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActivePersona("zap")}
                  title="Simulador de WhatsApp (Quebra de Objeções)"
                  className={`size-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition ${
                    activePersona === "zap" ? "bg-emerald-600/40 text-emerald-300 ring-1 ring-emerald-400" : "text-emerald-300"
                  }`}
                >
                  <MessageSquare className="size-4" />
                </button>
                <button
                  onClick={() => setActivePersona("seo")}
                  title="Auditor de Anúncio SEO (0 a 100)"
                  className={`size-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition ${
                    activePersona === "seo" ? "bg-purple-600/40 text-purple-200 ring-1 ring-purple-400" : "text-purple-200"
                  }`}
                >
                  <Search className="size-4" />
                </button>
                <button
                  onClick={() => setShowTutorials((p) => !p)}
                  title="Guias Práticos Lumen"
                  className={`size-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition ${
                    showTutorials ? "bg-white/20 text-white" : "text-amber-300"
                  }`}
                >
                  <BookOpen className="size-4" />
                </button>
                <button
                  onClick={() => setShowQuests((p) => !p)}
                  title="Missões Diárias"
                  className="size-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition text-amber-300"
                >
                  <Trophy className="size-4" />
                </button>
                <button
                  onClick={() => {
                    if (confirm("Deseja reiniciar a conversa com o Lumen?")) {
                      clearMemory();
                      setMessages([
                        { role: "assistant", content: "Conversa reiniciada! Como posso te ajudar agora?" }
                      ]);
                    }
                  }}
                  title="Limpar Conversa"
                  className="size-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition text-slate-300 hover:text-white"
                >
                  <Trash2 className="size-4" />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="size-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Especialidades / Persona Tabs */}
            <div className="bg-slate-950/90 border-b border-purple-500/20 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px] shrink-0">
              {[
                { id: "geral", label: "Vendedor IA", icon: "🚀" },
                { id: "lucro", label: "Lucro & Ads", icon: "💰" },
                { id: "zap", label: "Zap Objeções", icon: "💬" },
                { id: "seo", label: "Auditor SEO", icon: "🔍" },
                { id: "copy", label: "Copy Anúncio", icon: "✨" },
                { id: "tecnico", label: "Técnico Fabril", icon: "🏭" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActivePersona(p.id);
                    setShowTutorials(false);
                    setShowQuests(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg shrink-0 font-bold transition flex items-center gap-1 ${
                    activePersona === p.id
                      ? "bg-purple-600 text-white shadow-sm ring-1 ring-purple-400"
                      : "bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white"
                  }`}
                >
                  <span>{p.icon}</span>
                  <span>{p.label}</span>
                </button>
              ))}
            </div>

            {/* Fase 1 Botões Rápidos Fixos + Fase 2 Alertas */}
            {activePersona !== "zap" && activePersona !== "seo" && !showTutorials && (
              <div className="bg-slate-950/75 border-b border-slate-800 px-2.5 py-1.5 space-y-1.5 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                  {QUICK_PILLS.map((pill) => (
                    <button
                      key={pill.label}
                      type="button"
                      disabled={loading}
                      onClick={() => handleSend(pill.prompt)}
                      className="px-2.5 py-1 rounded-full bg-purple-600/25 hover:bg-purple-600/45 border border-purple-500/40 text-purple-200 hover:text-white text-[10px] font-bold whitespace-nowrap transition cursor-pointer"
                    >
                      {pill.label}
                    </button>
                  ))}
                  {NICHE_PILLS.map((niche) => (
                    <button
                      key={niche.label}
                      type="button"
                      disabled={loading}
                      onClick={() => handleSend(niche.prompt)}
                      className="px-2 py-1 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-[10px] font-semibold whitespace-nowrap transition cursor-pointer"
                    >
                      {niche.label}
                    </button>
                  ))}
                </div>

                {proactiveAlerts.length > 0 && (
                  <div className="flex items-center justify-between gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2 py-1 text-[10px] text-amber-200">
                    <span className="truncate">{proactiveAlerts[0].text}</span>
                    {dailyUsage && (
                      <span className="text-[9px] font-mono text-slate-400 shrink-0">
                        {dailyUsage.used}/{dailyUsage.limit}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Content Body */}
            {activePersona === "zap" ? (
              <div className="flex-1 overflow-hidden p-2 bg-slate-950/40">
                <LumenWhatsappSimulator
                  onClose={() => setActivePersona("geral")}
                  onSendToChat={(txt) => {
                    setActivePersona("geral");
                    handleSend(txt);
                  }}
                />
              </div>
            ) : activePersona === "seo" ? (
              <div className="flex-1 overflow-hidden p-2 bg-slate-950/40">
                <LumenSeoAuditor
                  onClose={() => setActivePersona("geral")}
                  onSendToChat={(txt) => {
                    setActivePersona("geral");
                    handleSend(txt);
                  }}
                />
              </div>
            ) : showTutorials ? (
              <div className="flex-1 overflow-y-auto p-3.5 bg-slate-950/40">
                <SmdFlowTutorials onClose={() => setShowTutorials(false)} />
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-950/50">
                  {messages.map((m, idx) => {
                    const isAdminRole = currentUser?.role === "admin" || currentUser?.email?.toLowerCase() === "geovancalado@gmail.com";
                    const isFactoryView = viewMode === "factory" && isAdminRole;
                    const trustedParsed = m.role === "assistant" && m.allowActions
                      ? parseLumenActions(m.content)
                      : { cleanText: m.content, actions: [] };
                    const parsed = {
                      cleanText: m.role === "assistant"
                        ? sanitizeLumenOutputText(trustedParsed.cleanText, { isFactoryAdminView: isFactoryView })
                        : m.content,
                      actions: m.allowActions ? trustedParsed.actions : []
                    };
                    return (
                      <div key={idx} className={`flex gap-2.5 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                        <div
                          className={`size-7 rounded-lg flex items-center justify-center shrink-0 border ${
                            m.role === "user"
                              ? "bg-purple-600 border-purple-500 text-white"
                              : "bg-slate-800 border-purple-500/30 text-purple-300"
                          }`}
                        >
                          {m.role === "user" ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
                        </div>
                        <div className="flex flex-col gap-1 max-w-[82%]">
                          <div
                            className={`p-2.5 rounded-xl text-xs leading-relaxed shadow-sm ${
                              m.role === "user"
                                ? "bg-purple-600 text-white rounded-tr-none font-medium whitespace-pre-wrap"
                                : "bg-slate-800/90 border border-slate-700/80 text-slate-100 rounded-tl-none"
                            }`}
                          >
                            {m.role === "assistant" ? renderFormattedChatText(parsed.cleanText) : parsed.cleanText}
                          </div>

                          {/* Product Cards Reais retornados pelo /api/lumen */}
                          {m.role === "assistant" && Array.isArray(m.cards) && m.cards.length > 0 && (
                            <div className="space-y-1.5 mt-1">
                              {m.cards.map((card) => {
                                const catalogProd = (products || []).find((p) => p.id === card.id);
                                const simTarget = catalogProd || {
                                  id: card.id,
                                  title: card.title,
                                  wholesalePrice: card.wholesalePrice || 0,
                                  suggestedRetailPrice: card.suggestedRetailPrice || 0,
                                  image: card.image,
                                  pricingType: 'fixed'
                                };
                                return (
                                  <div
                                    key={card.id}
                                    className="bg-slate-900/95 border border-purple-500/30 rounded-xl p-2 flex items-center gap-2.5 shadow-sm"
                                  >
                                    {card.image ? (
                                      <img
                                        src={card.image}
                                        alt={card.title}
                                        className="w-11 h-11 rounded-lg object-cover border border-slate-700 shrink-0"
                                      />
                                    ) : (
                                      <div className="w-11 h-11 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500 text-xs shrink-0">
                                        📦
                                      </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                      <p className="text-[11px] font-bold text-white truncate" title={card.title}>
                                        {card.title}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-mono">
                                        {card.wholesalePrice !== null && (
                                          <span className="text-amber-300">
                                            Seu preço: R$ {Number(card.wholesalePrice).toFixed(2).replace('.', ',')}
                                          </span>
                                        )}
                                        {card.suggestedRetailPrice !== null && (
                                          <span className="text-slate-300">
                                            Sugerido: R$ {Number(card.suggestedRetailPrice).toFixed(2).replace('.', ',')}
                                          </span>
                                        )}
                                        {card.estimatedNetProfit !== null && (
                                          <span className="text-emerald-400 font-bold">
                                            Est.: R$ {Number(card.estimatedNetProfit).toFixed(2).replace('.', ',')}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 mt-1">
                                        <button
                                          type="button"
                                          onClick={() => setSimulatorProduct(simTarget)}
                                          className="px-2 py-0.5 rounded bg-emerald-600/80 hover:bg-emerald-500 text-white text-[9px] font-bold transition"
                                        >
                                          Simular Lucro
                                        </button>
                                        {catalogProd && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              addToCart(catalogProd, 1);
                                              playChime('action');
                                            }}
                                            className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[9px] font-extrabold transition"
                                          >
                                            Comprar
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Botão de Handoff Humano (Falar com a Fábrica) */}
                          {m.role === "assistant" && m.handoff?.needed && (
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              <a
                                href={m.handoff.whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] inline-flex items-center gap-1 shadow-sm"
                              >
                                <MessageSquare className="size-3" /> Chamar Fábrica no WhatsApp
                              </a>
                              {m.handoff.telegramUrl && (
                                <a
                                  href={m.handoff.telegramUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[10px] inline-flex items-center gap-1 shadow-sm"
                                >
                                  <Send className="size-3" /> Telegram Fábrica
                                </a>
                              )}
                            </div>
                          )}

                          {/* Action Buttons dentro da mensagem */}
                          {parsed.actions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {parsed.actions.map((act, actIdx) => (
                                <button
                                  key={actIdx}
                                  onClick={() => handleExecuteAction(act)}
                                  className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-[11px] shadow-sm flex items-center gap-1.5 transition active:scale-95 border border-purple-400/40"
                                >
                                  {act.type === 'ADD_TO_CART' && <ShoppingCart className="size-3.5 text-amber-300" />}
                                  {act.type === 'SEND_TELEGRAM_BRIEFING' && <Send className="size-3.5 text-sky-300" />}
                                  {act.type === 'UPDATE_ORDER_STATUS' && <CheckCircle2 className="size-3.5 text-emerald-300" />}
                                  {act.type === 'FACTORY_BRIEFING' && <Coffee className="size-3.5 text-amber-300" />}
                                  {act.type === 'GENERATE_COPY' && <Sparkles className="size-3.5 text-amber-300" />}
                                  <span>{act.params[act.params.length - 1] || 'Executar Ação'}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {m.role === "assistant" && (
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(parsed.cleanText);
                                setCopiedMsgIndex(idx);
                                setTimeout(() => setCopiedMsgIndex(null), 2000);
                              }}
                              className="self-start text-[10px] text-slate-400 hover:text-amber-300 flex items-center gap-1 ml-1 transition"
                            >
                              {copiedMsgIndex === idx ? (
                                <>
                                  <Check className="size-3 text-emerald-400" />
                                  <span className="text-emerald-400 font-bold">Copiado!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="size-3" />
                                  <span>Copiar</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {loading && (
                    <div className="flex gap-2.5 flex-row items-center text-xs text-slate-400">
                      <div className="size-7 rounded-lg bg-slate-800 border border-purple-500/30 flex items-center justify-center shrink-0">
                        <Bot className="size-3.5 text-purple-400" />
                      </div>
                      <div className="p-2.5 bg-slate-800/80 rounded-xl rounded-tl-none border border-slate-700/80 flex items-center gap-1">
                        <span className="size-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="size-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="size-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Suggestions on start & by persona */}
                {messages.length <= 4 && (
                  <div className="p-2 bg-slate-950/70 border-t border-slate-800 flex flex-col gap-1 shrink-0">
                    <div className="flex items-center justify-between px-1">
                      <p className="text-[10px] text-purple-300 font-extrabold uppercase tracking-wider">
                        Perguntas Recomendadas ({activePersona.toUpperCase()}):
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(PERSONA_SUGGESTIONS[activePersona] || PERSONA_SUGGESTIONS.geral).map((s, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSend(s)}
                          className="text-[10px] bg-slate-800/90 hover:bg-purple-900/50 border border-slate-700 hover:border-purple-500/50 px-2.5 py-1 rounded-full text-slate-300 hover:text-white transition text-left truncate max-w-full shadow-sm"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                                {/* Input Bar com Microfone e Envio */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend(input);
                  }}
                  className="p-2.5 border-t border-slate-800 bg-slate-900 flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={toggleSpeechRecognition}
                    className={`size-8 rounded-xl flex items-center justify-center transition shrink-0 ${
                      isListening
                        ? 'bg-rose-600 text-white animate-pulse shadow-lg shadow-rose-500/50'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700'
                    }`}
                    title={isListening ? 'Parar gravação de voz' : 'Falar por áudio com o Lumen'}
                  >
                    {isListening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
                  </button>

                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={isListening ? "Ouvindo você falar..." : "Pergunte ao Lumen..."}
                    className={`flex-1 bg-slate-950 border rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none transition ${
                      isListening ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-700/80 focus:border-purple-500"
                    }`}
                    disabled={loading}
                  />

                  <button
                    type="submit"
                    disabled={loading || !input.trim()}
                    className="size-8 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white flex items-center justify-center transition active:scale-95 shrink-0"
                  >
                    <Send className="size-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {/* Mascot & Popups */}
        <div className="relative">
          {/* Quests popup */}
          {showQuests && !isOpen && (
            <div className="absolute bottom-[105%] right-0">
              <SmdFlowQuests onClose={() => setShowQuests(false)} />
            </div>
          )}

          {/* Quick Actions toggle button */}
          {!isOpen && (
            <div className="flex justify-center mb-1">
              <button
                onClick={() => setShowActions(!showActions)}
                className="size-5 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center border border-purple-500/30 backdrop-blur-md transition shadow-md"
                title="Opções Rápidas do Lumen"
              >
                {showActions ? <ChevronDown className="size-3" /> : <ChevronUp className="size-3" />}
              </button>
            </div>
          )}

          {/* Quick Buttons above mascot */}
          {showActions && !isOpen && (
            <div className="flex justify-center gap-1.5 mb-2 animate-in fade-in zoom-in duration-200">
              <button
                onClick={() => {
                  setShowQuests((p) => !p);
                }}
                className="size-7 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg transition active:scale-90"
                title="Missões Diárias"
              >
                <Trophy className="size-3.5" />
              </button>
              <button
                onClick={() => {
                  setShowSpotlight(true);
                  setSpotlightResult(null);
                  setSpotlightInput("");
                  setTimeout(() => spotlightInputRef.current?.focus(), 100);
                }}
                className="size-7 rounded-full bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center shadow-lg transition active:scale-90"
                title="Copiloto IA"
              >
                <Sparkles className="size-3.5" />
              </button>
              <button
                onClick={() => {
                  setIsFocusMode(!isFocusMode);
                }}
                className={`size-7 rounded-full text-white flex items-center justify-center shadow-lg transition active:scale-90 ${
                  isFocusMode ? "bg-red-500 animate-pulse" : "bg-rose-600 hover:bg-rose-500"
                }`}
                title="Modo Foco Faturamento (25 min)"
              >
                <Focus className="size-3.5" />
              </button>
            </div>
          )}

          {/* Mascot Component */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`touch-none ${isDragging ? "cursor-grabbing" : "cursor-grab"} relative flex flex-col items-center`}
          >
            <LumenMascot
              emotion={currentEmotion}
              isDizzy={isDizzy}
              className={isDragging ? "scale-105" : ""}
            />

            {/* Timer do Modo Foco sob o mascote */}
            {isFocusMode && (
              <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shadow-md">
                {Math.floor(focusTimeLeft / 60)}:{(focusTimeLeft % 60).toString().padStart(2, "0")}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// Export para compatibilidade
export { SmdAssistantChat as LumenAssistantChat };
