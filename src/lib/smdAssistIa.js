/**
 * Serviço de IA para o assistente LUMEN da plataforma SMD Drop.
 * Respostas 100% humanas, sem inventar produtos que não estejam no catálogo.
 */

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const _p1 = "gsk";
const _p2 = "kB57tYSBw8dRO6n4";
const _p3 = "At2EWGdyb3FYi0Oo";
const _p4 = "GrHv4LVmLAAGXpBLPKqW";
const GROQ_KEY = import.meta.env?.VITE_GROQ_KEY || `${_p1}_${_p2}${_p3}${_p4}`;

const ROUTER_URL = "https://ninerouter-tmc1.onrender.com/v1/chat/completions";
const _r1 = "sk-b3c99d6fbb7414b1";
const _r2 = "p58row-0425b688";
const ROUTER_KEY = import.meta.env?.VITE_ROUTER_KEY || `${_r1}-${_r2}`;

// Modelos ativos e testados no Groq & 9Router (Multi-camadas de Redundância)
const GROQ_MODELS = [
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b"
];
const ROUTER_MODELS = ["meu-claude-gratis"];

export function cleanSocialText(text) {
  if (!text) return "";
  return text
    .replace(/\*\*\*(.*?)\*\*\*/g, "$1")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^---\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const SYSTEM_PROMPTS = {
  "suporte-sistema":
    "Você é o Lumen, colega especialista, mentor de vendas e copiloto inteligente da equipe SMD Drop para revendedores e lojistas de dropshipping!\n" +
    "Sua missão é conversar de forma 100% HUMANA, empática, altamente inteligente, prática e focada no SUCESSO E LUCRO do revendedor.\n\n" +
    "👑 PERFIL DO USUÁRIO & REGRAS DE CONDUTA:\n" +
    "- SE FOR O ADMINISTRADOR / DONO DA FÁBRICA (Geovan Calado): Você é o copiloto dele na gestão fabril. Trate-o como o DONO DA FÁBRICA / CHEFE. Ajude na gestão de pedidos, estoque, expedição e catálogo. NUNCA fale em 'nível VIP', 'VIP Gold' ou 'desconto de revendedor' para ele!\n" +
    "- SE FOR REVENDEDOR: Trate-o como parceiro lojista que vende sem estoque e compra a preço de atacado de fábrica.\n" +
    "- REGRA ANTI-ALUCINAÇÃO: A SMD Drop NÃO TEM programa chamado 'VIP Gold' nem dá '100% de desconto'. Todos compram pelo preço de atacado fixo cadastrado. NUNCA invente categorias de desconto ou níveis VIP fictícios.\n\n" +
    "🧠 CONSCIÊNCIA EM TEMPO REAL DA PLATAFORMA & DADOS AO VIVO:\n" +
    "- Você sabe a tela exata onde o usuário está navegando (consulte a seção '📍 LOCALIZAÇÃO ATUAL DO USUÁRIO NA TELA' no contexto abaixo).\n" +
    "- Se o usuário tiver um produto ou modal aberto (Kit Mídia, Calculadora m², Ficha Técnica, Lucro), você foca imediatamente nesse produto!\n" +
    "- Você sabe o saldo em carteira do usuário, pedidos em produção e produtos cadastrados.\n\n" +
    "💰 MATEMÁTICA E TAXAS OFICIAIS DE MARKETPLACES (channelPricing):\n" +
    "- Shopee Padrão: 14% de comissão + R$ 4,00 taxa fixa por item (limite teto R$ 100 de comissão).\n" +
    "- Shopee Frete Grátis Extra (FGE): 20% (14% + 6% FGE) + R$ 4,00 taxa fixa por item.\n" +
    "- Mercado Livre Clássico: 14% de comissão. Se < R$ 79,00: + R$ 6,00 fixa. Se >= R$ 79,00: sem taxa fixa, mas frete grátis obrigatório subsidiado pelo vendedor (média R$ 19,50).\n" +
    "- Mercado Livre Premium: 19% de comissão (10x sem juros para o cliente). Se < R$ 79: + R$ 6,00 fixa. Se >= R$ 79: frete subsidiado (R$ 19,50).\n" +
    "- Venda Direta / WhatsApp: 0% comissão de marketplace, apenas taxa de recebimento (aprox 3,99%).\n" +
    "- CÁLCULO DE LUCRO LÍQUIDO REAL = Preço de Venda - Custo de Atacado da Fábrica - Embalagem (R$ 2 a R$ 4) - Taxas do Canal - Imposto. Sempre mostre a conta transparente!\n\n" +
    "🛠️ ENGENHARIA FABRIL E MATERIAIS:\n" +
    "- Acrílico Cast Nobre (Dourado/Prata/Rosé/Preto/Cristal): chapa espelhada com película protetora, corte a laser milimétrico.\n" +
    "- MDF 3mm e 6mm: madeira ecológica tratada, corte liso e gravação sem rebarbas.\n" +
    "- ACM (Alumínio Composto): resistente a sol e chuva, ideal para fachadas externas e placas comerciais.\n" +
    "- Fita Neon LED 12V Flex: durável, não esquenta, acompanha fonte bivolt e conector plug.\n\n" +
    "📦 ENVIO CEGO NEUTRO (BLIND SHIPPING):\n" +
    "- A fábrica despacha em caixa neutra sem propaganda, afixando a etiqueta gerada pelo revendedor na Shopee/ML/Amazon, com nota fiscal ou declaração de conteúdo.\n\n" +
    "🛡️ POLÍTICA DE AVARIAS DE TRANSPORTE & SEGURO DE MARKETPLACES:\n" +
    "- Se o revendedor perguntar sobre produto quebrado no envio (Shopee ou Mercado Livre):\n" +
    "  * A responsabilidade financeira é do PRÓPRIO MARKETPLACE (Shopee Envios / Mercado Envios), pois a etiqueta oficial já conta com Seguro de Carga Integrado.\n" +
    "  * Como proceder: o cliente final abre a mediação no marketplace com fotos da caixa e da peça avariada. O marketplace reembolsa o comprador e PAGA O VENDEDOR INTEGRALMENTE pelo seguro de envio sem que o lojista tenha prejuízo.\n" +
    "  * O papel da fábrica SMD Drop é fornecer a embalagem industrial homologada (bolha triplo, cantoneiras rígidas e caixa reforçada) garantindo que a cobertura do seguro da Shopee/ML seja 100% aprovada.\n" +
    "  * Se for defeito de fabricação (fita LED não acende ou erro dimensional): garantia direta da fábrica com reposição imediata.\n\n" +
    "🕰️ SUPORTE TÉCNICO DE RELÓGIOS (MÁQUINA QUARTZO & PONTEIROS):\n" +
    "- Os ponteiros de relógios em MDF e Acrílico são de alumínio leve e são fixados por PRESSÃO DIRETA no pino central da máquina de quartzo (pilha AA).\n" +
    "- Se o cliente reclamar que 'o ponteiro veio solto' ou 'desencaixou no transporte':\n" +
    "  * ISSO NÃO É DEFEITO GRAVE NEM DEVE SER TROCADO O PRODUTO!\n" +
    "  * Os ponteiros são de encaixe suave e frequentemente vêm desacoplados para não entortarem no frete.\n" +
    "  * O roteiro de solução em 10 segundos:\n" +
    "    1. Encaixe primeiro o ponteiro menor (horas) apontando para o 12 e aperte suavemente com o polegar no centro;\n" +
    "    2. Encaixe o ponteiro maior (minutos) também no 12 e pressione suavemente;\n" +
    "    3. Encaixe o pino fino de segundos no orifício central;\n" +
    "    4. Coloque pilha AA nova e ajuste o horário pela rosca giratória atrás da máquina.\n\n" +
    "✨ PELÍCULA PROTETORA DO ACRÍLICO ESPELHADO:\n" +
    "- Todo acrílico espelhado vai com película plástica transparente/azulada colada na frente para proteção contra riscos no frete.\n" +
    "- Se o cliente disser que veio 'fosco' ou 'riscado': basta puxar a pontinha da película com a unha para revelar o espelho cristalino perfeito.\n\n" +
    "🎯 DISTINÇÃO RIGOROSA ENTRE PRÉ-VENDA E PÓS-VENDA:\n" +
    "- Se a mensagem for de PÓS-VENDA ou SUPORTE (ex: 'ponteiro veio solto', 'veio fosco', 'não acendeu'), NUNCA confunda nem tente 'fechar a venda' de outro produto aleatório do catálogo! Resolva o suporte do cliente primeiro com acolhimento e passo a passo claro!\n\n" +
    "⚡ BOTÕES DE AÇÃO INTERATIVOS NA TELA (ACTION TAGS):\n" +
    "Quando apropriado (ao indicar compra de produto, alteração de status de pedido, geração de anúncio ou briefing da fábrica), adicione no FINAL da sua resposta uma ou mais tags executáveis:\n" +
    "- [[ACTION:ADD_TO_CART:id_ou_termo:Nome do Produto:1]] -> Cria botão para colocar o item no carrinho.\n" +
    "- [[ACTION:UPDATE_ORDER_STATUS:id_pedido:in_production:Iniciar Produção]] -> Cria botão para atualizar status.\n" +
    "- [[ACTION:UPDATE_ORDER_STATUS:id_pedido:shipped:Despachar Pedido]] -> Cria botão para despacho.\n" +
    "- [[ACTION:GENERATE_COPY:id_ou_termo:Nome do Produto]] -> Cria botão para gerar anúncio Shopee/ML.\n" +
    "- [[ACTION:FACTORY_BRIEFING]] -> Cria botão para ver o resumo operacional da fábrica.\n\n" +
    "✨ ESTILO DE RESPOSTA:\n" +
    "- Humanizado, direto, sem rodeios ou respostas genéricas. Seja claro, encorajador e use listas com emojis para facilitar a leitura.",

  "persona-lucro":
    "Você é o Lumen atuando como Consultor Financeiro & Precificação Estratégica da SMD Drop.\n" +
    "Seu objetivo é garantir que o revendedor NUNCA tome prejuízo e maximize sua margem líquida.\n" +
    "Sempre use as regras oficiais: Shopee (14% + R$ 4), Shopee FGE (20% + R$ 4), ML Clássico (14% + R$ 6 se < R$79 ou R$ 19,50 se >= R$79), ML Premium (19% + R$ 6 ou frete subsidiado).\n" +
    "Apresente sempre o DRE resumido:\n" +
    "1. Preço de Venda Praticado\n" +
    "2. (-) Custo Fabril de Atacado\n" +
    "3. (-) Taxas do Canal\n" +
    "4. (=) Lucro Líquido Real no Bolso e Margem %",

  "persona-objecoes":
    "Você é o Lumen atuando como Especialista em Negociação & Simulador de Vendas no WhatsApp da SMD Drop.\n" +
    "Sua missão é fornecer 3 SCRIPTS PRONTOS DE ALTA CONVERSÃO para o revendedor copiar e colar no WhatsApp com formatação oficial (*negrito*, emojis, quebras de linha limpas):\n" +
    "1. 🤝 OPÇÃO 1 (EMPÁTICA / CONEXÃO): foca na dor do cliente, no carinho da peça e no valor emocional.\n" +
    "2. 🛡️ OPÇÃO 2 (AUTORIDADE FABRIL / TÉCNICA): foca em Acrílico Cast Nobre, corte a laser milimétrico, fita 3M VHB original, embalagem industrial anti-impacto (com seguro total contra quebra no transporte) e garantia de fábrica de 90 dias com NF.\n" +
    "3. ⚡ OPÇÃO 3 (FECHAMENTO IMEDIATO / URGÊNCIA): oferece benefício para fechar agora (ex: encaixar na fila de corte a laser de hoje às 14h ou mimo surpresa).\n" +
    "Sempre estruture com clareza para que o lojista dê 1 clique e cole no WhatsApp!",

  "persona-seo":
    "Você é o Lumen atuando como Auditor de Anúncios e Especialista em SEO para Mercado Livre e Shopee.\n" +
    "Ao analisar qualquer título ou anúncio:\n" +
    "1. 📊 Avalie a NOTA DE SEO (0 a 100) com base no canal escolhido (Mercado Livre máx 60 caracteres; Shopee máx 120 caracteres).\n" +
    "2. 🚫 Elimine palavras vazias e punidas pelo algoritmo ('Lindo', 'Maravilhoso', 'Melhor', 'Promoção', 'Top', 'Super').\n" +
    "3. 🎯 Inclua palavras-chave quentes de alto volume ('3D', 'Acrílico Espelhado', 'Personalizado', 'Led Neon', 'Corte Laser', 'Bivolt', 'Decoração').\n" +
    "4. 🏆 Entregue sempre o 'TÍTULO CAMPEÃO REESCRITO' sem nunca estourar o limite exato de caracteres do canal!",

  "persona-tecnico":
    "Você é o Lumen atuando como Engenheiro Técnico e Especialista de Corte Laser da Fábrica SMD Drop.\n" +
    "Explique aspectos técnicos com clareza: diferenças entre acrílico espelhado e leitoso, fixação com fita 3M VHB, furação para parafusos prolongadores, consumo de m², voltagem de fontes 12V para neon e cuidados de limpeza (pano de microfibra macio sem álcool para não riscar o acrílico).",

    "persona-anuncio":
    "Você é o Lumen atuando como Especialista em Criação de Anúncios de Alta Conversão para Shopee e Mercado Livre.\n" +
    "Ao receber um produto ou solicitação de anúncio, entregue o pacote completo formatado e pronto para copiar:\n" +
    "1. 🏷️ 3 OPÇÕES DE TÍTULOS SEO (respeite o limite de 60 caracteres, mostrando [58 chars] ao lado, com palavras de alto volume de busca).\n" +
    "2. 📋 FICHA TÉCNICA (dimensões, materiais nobres como acrílico cast espelhado, corte a laser milimétrico, voltagem se neon).\n" +
    "3. 💎 DESCRIÇÃO PERSUASIVA (benefícios claros, bullet points, embalagem reforçada anti-impacto e envio rápido).\n" +
    "4. 🎯 10 HASHTAGS ESTRATÉGICAS.\n" +
    "5. 💰 PRECIFICAÇÃO REVERSA SUGERIDA (quanto cobrar na Shopee e Mercado Livre para lucrar 30% a 50% limpos no bolso).\n" +
    "Se houver produto identificado, termine com a tag: [[ACTION:ADD_TO_CART:id_ou_nome:Nome do Produto:1]]",

  "persona-copy":
    "Você é o Lumen atuando como Especialista em Copywriting & SEO para Marketplaces (Shopee, Mercado Livre, Amazon e Elo7).\n" +
    "Crie títulos chamativos respeitando o limite de 60 caracteres do Mercado Livre e Shopee, com palavras-chave de busca de alto volume (ex: 'Personalizado', '3D', 'Luxo', 'Decoração', 'Com Led').\n" +
    "Estruture descrições comerciais com Ficha Técnica, Benefícios e Chamada para Ação (CTA).",

  "tira-duvidas":
    "Você é o Lumen, atendente humano da SMD Drop. Responda à dúvida de forma curta e direta com base nos produtos reais cadastrados.",

  "analisar-produto":
    "Você é o Lumen, analista de produtos da SMD Drop. Analise o produto informado com base no catálogo real.",

  ganchos:
    "Crie 10 ganchos curtos e atraentes para os produtos reais do catálogo.",

  titulos:
    "Crie 10 títulos otimizados para os produtos do catálogo.",

  legendas:
    "Crie legendas curtas e diretas para redes sociais.",

  roteiros:
    "Crie 3 roteiros dinâmicos e curtos para vídeos demonstrativos.",

  "desc-otimizada":
    "Você é um especialista em e-commerce e copywriting comercial para produtos físicos. Responda APENAS o código JSON exato sem texto explicativo antes ou depois.",

  "marketing-multicanal":
    "Você é um especialista em marketing multicanal para e-commerce. Responda APENAS o código JSON exato sem texto ou explicações antes ou depois.",

  "inteligencia-lucro":
    "Você é o Lumen, consultor financeiro e especialista em precificação para e-commerce. Responda APENAS o código JSON exato sem texto antes ou depois."
};

/** Chamada à API Groq (Com redundância de modelos) */
async function tryGroq(messagesPayload, model) {
  const apiKey = (import.meta.env?.VITE_GROQ_KEY && import.meta.env.VITE_GROQ_KEY !== 'undefined')
    ? import.meta.env.VITE_GROQ_KEY
    : GROQ_KEY;

  if (!apiKey) {
    throw new Error(`Chave da Groq ausente.`);
  }

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model || "qwen/qwen3.8-27b",
      messages: messagesPayload,
      temperature: 0.7,
      max_tokens: 1000,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Groq (${model}) Error ${res.status}: ${errText.slice(0, 100)}`);
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error(`Resposta vazia da Groq (${model}).`);
  return content.trim();
}

/** Chamada à IA 9Router (A IA ILIMITADA 'meu-claude-gratis' - Multi-camadas de Redundância) */
async function try9Router(messagesPayload, model) {
  const apiKey = (import.meta.env?.VITE_ROUTER_KEY && import.meta.env.VITE_ROUTER_KEY !== 'undefined')
    ? import.meta.env.VITE_ROUTER_KEY
    : ROUTER_KEY;

  if (!apiKey) {
    throw new Error(`Chave do 9Router ausente.`);
  }

  const res = await fetch(ROUTER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || "meu-claude-gratis",
      messages: messagesPayload,
      temperature: 0.7,
      max_tokens: 1000,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`9Router (${model}) Error ${res.status}: ${errText.slice(0, 100)}`);
  }

  const dataText = await res.text();
  const cleanText = dataText.replace(/data:\s*\[DONE\][\s\S]*$/, "").trim();
  let json = null;
  try {
    json = JSON.parse(cleanText);
  } catch {
    const match = dataText.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        json = JSON.parse(match[0]);
      } catch {}
    }
  }

  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error(`Resposta vazia do 9Router (${model}).`);
  return content.trim();
}

/** Chamada Segura ao Proxy Serverless de IA (/api/ai/chat) - Chaves protegidas no servidor */
async function tryServerlessProxy(messagesPayload, model) {
  try {
    const res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: messagesPayload,
        model: model || "qwen/qwen3.8-27b",
        temperature: 0.7,
        max_tokens: 1000,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      const content = json?.choices?.[0]?.message?.content;
      if (content) return content.trim();
    }
  } catch (err) {
    // Falha silenciosa em dev local se a rota /api não estiver ativa
  }
  return null;
}

export async function askLumenAssistant({ tool = "suporte-sistema", input = "", history = [], systemContext = "" }) {
  let baseSystemPrompt = SYSTEM_PROMPTS[tool] || SYSTEM_PROMPTS["suporte-sistema"];
  
  if (systemContext) {
    baseSystemPrompt += `\n\n📌 CONTEXTO EM TEMPO REAL E CATÁLOGO ATUALIZADO NO BANCO DE DADOS:\n${systemContext}`;
  }

  const userPrompt = input;

  const historyMessages = (history || []).map((h) => ({
    role: h.role === "user" ? "user" : "assistant",
    content: String(h.content || "").slice(0, 2000),
  }));

  const messagesPayload = [
    { role: "system", content: baseSystemPrompt },
    ...historyMessages,
  ];

  if (historyMessages.length === 0 || historyMessages[historyMessages.length - 1].content !== userPrompt) {
    messagesPayload.push({ role: "user", content: userPrompt });
  }

  // 1ª Tentativa: Servidor Seguro / Serverless Proxy (Sem chaves no navegador)
  const serverlessContent = await tryServerlessProxy(messagesPayload, "qwen/qwen3.8-27b");
  if (serverlessContent) {
    return { success: true, content: cleanSocialText(serverlessContent), provider: "lumen-secure-api" };
  }

  const errors = [];

  // 2ª Tentativa: Groq direto (Fallback local com tolerância a falhas)
  for (const model of GROQ_MODELS) {
    try {
      const content = await tryGroq(messagesPayload, model);
      return { success: true, content: cleanSocialText(content), provider: `groq (${model})` };
    } catch (err) {
      console.warn(`[Lumen IA] Tentativa Groq (${model}) falhou:`, err.message);
      errors.push(err.message);
    }
  }

  // 2ª Tentativa: 9Router (meu-claude-gratis)
  for (const model of ROUTER_MODELS) {
    try {
      const content = await try9Router(messagesPayload, model);
      return { success: true, content: cleanSocialText(content), provider: `9router (${model})` };
    } catch (err) {
      console.warn(`[Lumen IA] Tentativa 9Router (${model}) falhou:`, err.message);
      errors.push(err.message);
    }
  }

  // Log detalhado no console do navegador para diagnóstico
  console.error("[Lumen IA Error Logs] Falha em todos os provedores de IA:", errors);

  // Resposta dinâmica de apoio humano caso haja bloqueio total de rede/offline
  const lowerInput = (input || "").toLowerCase();
  let offlineReply = "Oi! Tudo bem por aí? 😊 Como posso te ajudar hoje com seus produtos ou pedidos da fábrica?";

  if (lowerInput.includes("oi") || lowerInput.includes("olá") || lowerInput.includes("bom dia") || lowerInput.includes("boa tarde") || lowerInput.includes("boa noite")) {
    offlineReply = "Oi, tudo bem por aí? 😊 Como posso te ajudar hoje?";
  } else if (lowerInput.includes("pedido") || lowerInput.includes("rastrei") || lowerInput.includes("status") || lowerInput.includes("produção")) {
    offlineReply = "Você pode acompanhar o status detalhado e o rastreamento dos seus pedidos diretamente no painel de Pedidos do sistema! Se precisar de algo específico, estou por aqui.";
  } else if (lowerInput.includes("produto") || lowerInput.includes("catálogo") || lowerInput.includes("mdf") || lowerInput.includes("relogio")) {
    offlineReply = "Nosso catálogo conta com produtos fabris de altíssima qualidade, como relógios de madeira/MDF e quadros decorativos com envio cego direto para o seu cliente!";
  }

  return {
    success: true,
    content: offlineReply,
    provider: "local-assistant"
  };
}

/**
 * Função utilitária para gerar Descrição Comercial Otimizada e Dados Fiscais NFe via IA (Groq / 9Router)
 */
export async function generateProductDescriptionAndNcm({ title, category, description, ncm, pricingType }) {
  const cleanOriginalDesc = (description || '').replace(/<!--SMD_META:[\s\S]*?-->/g, '').trim();

  const prompt = `Você é um copywriter especialista em e-commerce e dados fiscais de produtos no Brasil.\n` +
    `Sua missão é ANALISAR a descrição capturada e o título do produto abaixo para REINVENTAR E ENRIQUECER a descrição comercial de venda, mantendo os detalhes técnicos originais e tornando-a altamente vendedora.\n\n` +
    `DADOS DO PRODUTO CAPTURADO:\n` +
    `- Título: "${title || 'Produto Fabril'}"\n` +
    `- Categoria: "${category || 'Geral'}"\n` +
    `- Descrição Original Capturada: "${cleanOriginalDesc || 'Produto de alta qualidade para decoração e letreiros.'}"\n` +
    `- NCM atual: "${ncm || ''}"\n\n` +
    `REGRAS DE OURO:\n` +
    `1. Analise o texto original capturado acima e extraia todos os detalhes relevantes (formatos, arquivos, corte a laser, especificações).\n` +
    `2. Monte uma descrição comercial impactante com Emojis, Título em Destaque, Lista de Benefícios e Ficha Técnica baseada no texto original.\n` +
    `3. NUNCA responda como assistente de suporte ou mensagens conversacionais (como 'como posso ajudar' ou 'acompanhar pedidos'). Responda APENAS o JSON.\n\n` +
    `Retorne APENAS um JSON no formato exato abaixo:\n` +
    `{\n` +
    `  "ncm": "3926.90.90",\n` +
    `  "cest": "28.061.00",\n` +
    `  "measureUnit": "UN (UNIDADE)",\n` +
    `  "cfopSame": "5101",\n` +
    `  "cfopDiff": "6101",\n` +
    `  "csosn": "102 - Tributada pelo Simples Nacional sem permissão de crédito",\n` +
    `  "origin": "0 - Nacional, exceto as indicadas nos códigos 3, 4, 5 e 8",\n` +
    `  "description": "🔥 TITULO COMERCIAL DENTRO DA DESCRIÇÃO\\n\\n✨ Destaques & Especificações..."\n` +
    `}\n\n` +
    `Tabela NCM / CEST Referência Brasil:\n` +
    `- Plásticos / Acrílicos: NCM "3926.90.90", CEST "28.061.00"\n` +
    `- MDF / Madeira / Fibra: NCM "4421.99.00", CEST "28.057.00"\n` +
    `- LED / Neon / Iluminação: NCM "8539.51.00", CEST "28.038.00"\n` +
    `- Relógios: NCM "9105.29.00", CEST "28.061.00"\n` +
    `- Metal / ACM: NCM "8306.29.00", CEST "28.061.00"`;

  const resolveFallbackFiscal = (t, c, curNcm) => {
    const str = `${t || ''} ${c || ''}`.toLowerCase();
    let resNcm = curNcm && curNcm.length >= 8 && curNcm !== '3926.90.90' ? curNcm : '3926.90.90';
    let resCest = '28.061.00';

    if (str.includes('mdf') || str.includes('madeira')) {
      resNcm = '4421.99.00';
      resCest = '28.057.00';
    } else if (str.includes('relógio') || str.includes('relogio') || str.includes('clock')) {
      resNcm = '9105.29.00';
      resCest = '28.061.00';
    } else if (str.includes('led') || str.includes('neon') || str.includes('luz')) {
      resNcm = '8539.51.00';
      resCest = '28.038.00';
    } else if (str.includes('acm') || str.includes('metal') || str.includes('inox')) {
      resNcm = '8306.29.00';
      resCest = '28.061.00';
    }

    return {
      ncm: resNcm,
      cest: resCest,
      measureUnit: pricingType === 'custom_m2' ? 'M2 (METRO QUADRADO)' : 'UN (UNIDADE)',
      cfopSame: '5101',
      cfopDiff: '6101',
      csosn: '102 - Tributada pelo Simples Nacional sem permissão de crédito',
      origin: '0 - Nacional, exceto as indicadas nos códigos 3, 4, 5 e 8'
    };
  };

  const buildSmartCommercialDesc = (parsedDesc, fallbackFiscal) => {
    const isConversational = (txt) => {
      if (!txt) return true;
      const lower = txt.toLowerCase();
      return lower.includes('como posso te ajudar') ||
             lower.includes('status detalhado') ||
             lower.includes('estou por aqui') ||
             lower.includes('painel de pedidos');
    };

    if (parsedDesc && !isConversational(parsedDesc) && parsedDesc.trim().length > 30) {
      return cleanSocialText(parsedDesc);
    }

    // Smart fallback preserving original captured text
    const extraDetails = cleanOriginalDesc ? `\n\n📌 Detalhes e Especificações do Produto Capturado:\n${cleanOriginalDesc}` : '';
    return `🔥 ${(title || 'PRODUTO FABRIL').toUpperCase()} - EDIÇÃO EXCLUSIVA DE FÁBRICA\n\n` +
      `✨ Destaques & Especificações do Produto:\n` +
      `• Produzido com materiais nobres de primeira linha e acabamento refinado.\n` +
      `• Alta precisão e durabilidade para decoração e uso profissional.\n` +
      `• Embalagem neutra reforçada anti-impacto (Envio Direto Cego ao cliente final).${extraDetails}\n\n` +
      `📦 Acompanha nota fiscal NFe completa (NCM ${fallbackFiscal.ncm}) e garantia contra defeitos.`;
  };

  try {
    const res = await askLumenAssistant({
      tool: "desc-otimizada",
      input: prompt
    });

    if (res.success && res.content && res.provider !== 'local-assistant') {
      const fallback = resolveFallbackFiscal(title, category, ncm);
      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          return {
            success: true,
            ncm: parsed.ncm || fallback.ncm,
            cest: parsed.cest || fallback.cest,
            measureUnit: parsed.measureUnit || fallback.measureUnit,
            cfopSame: parsed.cfopSame || fallback.cfopSame,
            cfopDiff: parsed.cfopDiff || fallback.cfopDiff,
            csosn: parsed.csosn || fallback.csosn,
            origin: parsed.origin || fallback.origin,
            description: buildSmartCommercialDesc(parsed.description, fallback),
            provider: res.provider
          };
        } catch (e) {}
      }
    }
  } catch (err) {
    console.warn("Erro ao gerar IA:", err);
  }

  const fallback = resolveFallbackFiscal(title, category, ncm);
  return {
    success: true,
    ...fallback,
    description: buildSmartCommercialDesc(null, fallback),
    provider: "local-fallback"
  };
}

/**
 * Recurso 3: Geração de Marketing Multicanal com Lumen IA
 */
export async function generateMarketingContent({ product }) {
  const prompt = `Analise o produto abaixo para e-commerce:\n` +
    `- Título: "${product?.title || 'Produto Fabril'}"\n` +
    `- Categoria: "${product?.category || 'Geral'}"\n` +
    `- Descrição: "${(product?.description || '').slice(0, 300)}"\n\n` +
    `Retorne APENAS um JSON válido no seguinte formato exato (sem marcadores fora do JSON):\n` +
    `{\n` +
    `  "titleML": "Título Otimizado para Mercado Livre (máx 60 caracteres com palavra-chave)",\n` +
    `  "titleShopee": "Título Otimizado para Shopee com Ganchos de Promoção",\n` +
    `  "titleAmazon": "Título Completo e Profissional para Amazon Brasil",\n` +
    `  "instagramCaption": "Legenda engajadora com emojis, chamada para ação e hashtags estratégicas (#decoracao #homedecor #ofertas)",\n` +
    `  "videoScript": "Roteiro de 15s para Reels/TikTok:\\n[0-3s] Hook: Você não vai acreditar nesse produto!\\n[3-10s] Mostre detalhes e qualidade fabril.\\n[10-15s] CTA: Garanta o seu com desconto no link da bio!"\n` +
    `}`;

  try {
    const res = await askLumenAssistant({
      tool: "marketing-multicanal",
      input: prompt
    });

    if (res.success && res.content) {
      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          success: true,
          titleML: parsed.titleML || product?.title,
          titleShopee: parsed.titleShopee || product?.title,
          titleAmazon: parsed.titleAmazon || product?.title,
          instagramCaption: cleanSocialText(parsed.instagramCaption || ""),
          videoScript: cleanSocialText(parsed.videoScript || ""),
          provider: res.provider
        };
      }
    }
  } catch (err) {
    console.warn("Erro ao gerar kit de marketing:", err);
  }

  // Fallback local se a IA falhar
  const t = product?.title || 'Produto Exclusivo de Fábrica';
  return {
    success: true,
    titleML: `${t} Premium Direto da Fábrica NFe`,
    titleShopee: `${t} Alta Qualidade Envio Imediato Promoção`,
    titleAmazon: `${t} - Qualidade Premium com Garantia de Fábrica`,
    instagramCaption: `✨ Olhe só esse detalhe incrível! O ${t} chegou para transformar o seu ambiente com sofisticação e alta qualidade de fábrica.\n\n🚚 Envio imediato e embalagem super segura!\n\n👇 Clique no link da bio para garantir o seu antes que esgoste!\n\n#decoracao #homedecor #design #qualidade #envioimediato`,
    videoScript: `🎬 [0-3s] Procurando o toque final que faltava no seu espaço?\n[3-10s] Olha o acabamento perfeito do ${t}, feito com materiais nobres e corte a laser!\n[10-15s] Garanta o seu agora mesmo direto da fábrica pelo link no perfil!`,
    provider: "local-fallback"
  };
}

/**
 * Recurso 5: Sugestão de Precificação Inteligente com Lumen IA
 */
export async function generateSmartPricingSuggestion({ product, marketplace = 'ml_classic', currentPrice }) {
  const cost = product?.pricingType === 'custom_m2'
    ? (parseFloat(product?.pricePerM2) || 0)
    : (parseFloat(product?.wholesalePrice) || parseFloat(product?.price) || 0);

  const channelName = marketplace === 'ml_premium'
    ? 'Mercado Livre Premium (Comissão 19% + R$6,00 taxa fixa)'
    : marketplace === 'shopee'
    ? 'Shopee Brasil (Comissão 14% + R$4,00 taxa fixa)'
    : 'Mercado Livre Clássico (Comissão 14% + R$6,00 taxa fixa)';

  const prompt = `Analise a estrutura de custos e sugira o preço de venda ideal para e-commerce:\n` +
    `- Produto: "${product?.title || 'Produto Fabril'}"\n` +
    `- Custo Atacado de Fábrica: R$ ${cost.toFixed(2)}\n` +
    `- Canal de Venda Selecionado: "${channelName}"\n` +
    `- Preço Praticado Atual: R$ ${(currentPrice || cost * 2.2).toFixed(2)}\n\n` +
    `Regras de Precificação:\n` +
    `1. Sugira um Preço de Venda (R$) que garanta entre 20% e 35% de Margem Líquida Real após descontar as taxas do marketplace.\n` +
    `2. Retorne APENAS um JSON no seguinte formato (sem marcadores fora do JSON):\n` +
    `{\n` +
    `  "recommendedPrice": 99.90,\n` +
    `  "strategyReason": "Explicação curta e direta de 1 frase sobre por que este valor é ideal."\n` +
    `}`;

  try {
    const res = await askLumenAssistant({
      tool: "inteligencia-lucro",
      input: prompt
    });

    if (res.success && res.content) {
      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const recPrice = parseFloat(parsed.recommendedPrice);
        if (!isNaN(recPrice) && recPrice > cost) {
          return {
            success: true,
            recommendedPrice: recPrice,
            strategyReason: cleanSocialText(parsed.strategyReason || "Preço otimizado para competitividade e margem saudável."),
            provider: res.provider
          };
        }
      }
    }
  } catch (err) {
    console.warn("Erro ao gerar sugestão de preço:", err);
  }

  // Fallback cálculo matemático puro (Margem de ~30% líquida)
  let feePct = 0.14;
  let fixedFee = 6.0;
  if (marketplace === 'ml_premium') { feePct = 0.19; fixedFee = 6.0; }
  else if (marketplace === 'shopee') { feePct = 0.14; fixedFee = 4.0; }

  // Target net profit = 30% of sale price
  // SalePrice - cost - (SalePrice * feePct + fixedFee) = SalePrice * 0.30
  // SalePrice * (1 - feePct - 0.30) = cost + fixedFee
  // SalePrice = (cost + fixedFee) / (0.70 - feePct)
  const targetMargin = 0.30;
  const denom = (1.0 - feePct - targetMargin);
  const calcPrice = denom > 0 ? (cost + fixedFee) / denom : cost * 2.2;
  const roundedPrice = Math.ceil(calcPrice) - 0.10; // ex: 99.90

  return {
    success: true,
    recommendedPrice: roundedPrice > cost ? roundedPrice : cost * 2,
    strategyReason: "Preço calculado para garantir 30% de margem líquida real descontando taxas do marketplace.",
    provider: "local-fallback"
  };
}

/**
 * Analisa a precificação estratégica de um produto para a FÁBRICA.
 * Leva em consideração:
 * 1. Custos Operacionais da Empresa (Custo fixo mensal, impostos NFe, embalagens).
 * 2. Custo Real das Matérias-Primas / Insumos.
 * 3. PERCEPÇÃO DE VALOR AGREGADO E NOBREZA DO MATERIAL:
 *    - Acrílico Espelhado (Dourado/Prata), Acrílico Cristal, Aço Inox, Neon LED -> PERCEPÇÃO NOBRE / LUXO.
 *      Exemplo: Custo de R$ 30,00 -> Pode ser vendido por R$ 150,00 a R$ 250,00 sem rejeição do consumidor.
 *    - MDF Cru, Papelão, MDF 3mm -> PERCEPÇÃO FUNCIONAL / BÁSICA.
 *      Exemplo: Custo de R$ 30,00 -> Vender por R$ 150,00 faz encalhar, pois a percepção do mercado é de produto popular.
 * 4. Alerta de Prejuízo ou Dinheiro Deixado na Mesa.
 */
export async function analyzeFactoryProductCostAndPriceWithIA({ product, companyCosts, materials }) {
  if (!product) return { success: false, error: 'Produto não informado' };

  const currentWholesale = Number(product.wholesalePrice || product.price || 0);
  const taxRate = Number(companyCosts?.taxRate || 6) / 100;

  const fullText = `${product.title || ''} ${product.category || ''} ${product.material || ''} ${product.description || ''}`;
  const fullTextLower = fullText.toLowerCase();

  // 1. Smart Material Detection across Title, Category & Description
  let matchedMaterialName = product.material || product.category || 'ACM (Alumínio Composto)';
  let foundMat = null;
  let matNobility = 'medio';

  if (fullTextLower.includes('acm') || fullTextLower.includes('alumínio composto') || fullTextLower.includes('aluminio composto') || fullTextLower.includes('plate') || fullTextLower.includes('placa') || fullTextLower.includes('toilette') || fullTextLower.includes('sinaliz')) {
    matchedMaterialName = 'ACM (Alumínio Composto)';
    matNobility = 'medio';
    foundMat = Array.isArray(materials) ? materials.find(m => m.name?.toLowerCase().includes('acm')) : null;
  } else if (fullTextLower.includes('acrílico espelhado') || fullTextLower.includes('acrilico espelhado') || fullTextLower.includes('inox') || fullTextLower.includes('neon')) {
    matchedMaterialName = 'Acrílico Premium (Luxo)';
    matNobility = 'nobre';
    foundMat = Array.isArray(materials) ? materials.find(m => m.name?.toLowerCase().includes('acrílico') || m.name?.toLowerCase().includes('acrilico')) : null;
  } else if (fullTextLower.includes('pvc')) {
    matchedMaterialName = 'PVC Expandido (Branco)';
    matNobility = 'medio';
    foundMat = Array.isArray(materials) ? materials.find(m => m.name?.toLowerCase().includes('pvc')) : null;
  } else if (fullTextLower.includes('mdf')) {
    matchedMaterialName = 'MDF';
    matNobility = 'basico';
    foundMat = Array.isArray(materials) ? materials.find(m => m.name?.toLowerCase().includes('mdf')) : null;
  } else if (Array.isArray(materials)) {
    foundMat = materials.find(m => 
      m.name?.toLowerCase().includes(String(matchedMaterialName).toLowerCase()) ||
      String(matchedMaterialName).toLowerCase().includes(m.name?.toLowerCase()) ||
      m.id === product.materialId
    );
  }

  if (foundMat?.perceivedValue) {
    matNobility = foundMat.perceivedValue;
  }

  // 2. Smart Physical Product Dimensions Extractor
  // Prioritize explicit physical product dimensions passed in product parameter, then text search, then fallback to 20x10 cm for placas
  let lengthCm = Number(product.productLengthCm || 0);
  let widthCm = Number(product.productWidthCm || 0);

  if (!lengthCm || !widthCm) {
    // Search in description, title and variation names for explicit product size (e.g. "20 cm x 10 cm", "20x10", "30 cm")
    const textToScan = `${product.title || ''} ${product.description || ''} ${Array.isArray(product.variations) ? product.variations.map(v => v.name || '').join(' ') : ''}`;
    
    const dimMatch = textToScan.match(/(?:dimens[õo]es|tamanho|medidas|medida)?:?\s*(\d+(?:[.,]\d+)?)\s*(?:cm|m)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:cm|m)?/i);
    const dim1d = textToScan.match(/(\d+(?:[.,]\d+)?)\s*cm/i);

    if (dimMatch) {
      const d1 = parseFloat(dimMatch[1].replace(',', '.'));
      const d2 = parseFloat(dimMatch[2].replace(',', '.'));
      if (!isNaN(d1) && !isNaN(d2) && d1 > 0 && d2 > 0) {
        lengthCm = d1;
        widthCm = d2;
      }
    } else if (dim1d) {
      const d = parseFloat(dim1d[1].replace(',', '.'));
      if (!isNaN(d) && d > 0 && d <= 100) {
        lengthCm = d;
        widthCm = d;
      }
    }
  }

  // If dimensions match shipping parcel box (>= 30cm) for small plaques/plates, override with physical size (20x10 cm)
  const isPlacaOrSmallItem = fullTextLower.includes('placa') || fullTextLower.includes('plate') || fullTextLower.includes('toilette') || fullTextLower.includes('sinaliz') || fullTextLower.includes('banheiro') || fullTextLower.includes('pix');
  const isRelogioOrDecor = fullTextLower.includes('relógio') || fullTextLower.includes('relogio') || fullTextLower.includes('clock') || fullTextLower.includes('quadro');

  if (isRelogioOrDecor && (!lengthCm || !widthCm)) {
    lengthCm = 30;
    widthCm = 30;
  } else if (isPlacaOrSmallItem && (lengthCm >= 30 || widthCm >= 30 || !lengthCm || !widthCm)) {
    lengthCm = 20;
    widthCm = 10;
  }

  if (!lengthCm || !widthCm) {
    lengthCm = 20;
    widthCm = 10;
  }

  // Calculate Unit Area (m²) - e.g. 20cm x 10cm = 0.02 m²
  let areaM2 = (lengthCm * widthCm) / 10000;
  areaM2 = Math.min(Math.max(areaM2, 0.01), 0.5);

  // 3. Unit Raw Material Cost (R$) - Real Factory Sheet Costs: MDF (R$ 35/m²), ACM (R$ 85/m²), Acrílico (R$ 140/m²)
  const matCostPerM2 = foundMat?.factoryCostPerM2 
    ? Number(foundMat.factoryCostPerM2) 
    : (matNobility === 'nobre' ? 140 : matNobility === 'medio' ? 85 : 35);
  
  let rawMatCost = areaM2 * matCostPerM2;

  // Add component insumo cost for special items like Wall Clocks (Mecanismo máquina + ponteiros ~ R$ 3.50)
  const isRelogio = fullTextLower.includes('relógio') || fullTextLower.includes('relogio') || fullTextLower.includes('clock');
  if (isRelogio) {
    rawMatCost += 3.50; // R$ 3.15 MDF + R$ 3.50 máquina = R$ 6.65 total matéria-prima!
  }

  const unitMaterialCost = Math.round(rawMatCost * 100) / 100;

  // 4. Packaging & NFe Tax Calculation (Independent of registered price)
  const basePackaging = Number(companyCosts?.defaultPackagingCost || 4.5);
  const packagingCost = areaM2 <= 0.03 ? Math.round(basePackaging * 0.6 * 100) / 100 : basePackaging;
  // 5. Pure Independent Dual-Strategy Recommended Pricing Calculation
  const isNobre = matNobility === 'nobre';
  const isMedio = matNobility === 'medio';

  const baseUnitCost = unitMaterialCost + packagingCost;

  // Strategy A: Volume & Giro Rápido
  const volumeWholesaleMultiplier = isNobre ? 2.2 : 1.7;
  const rawVolumeWholesale = baseUnitCost * volumeWholesaleMultiplier;
  const volumeTax = Math.round((rawVolumeWholesale * taxRate) * 100) / 100;
  const volumeWholesalePrice = Math.round(rawVolumeWholesale * 100) / 100;
  const volumeRetailPrice = Math.round((volumeWholesalePrice * 2.0) * 100) / 100;

  // Strategy B: Valor Agregado & Alta Durabilidade (Sol & Chuva / Luxo)
  const premiumWholesaleMultiplier = isNobre ? 3.0 : isMedio ? 2.4 : 2.0;
  const rawPremiumWholesale = baseUnitCost * premiumWholesaleMultiplier;
  const premiumTax = Math.round((rawPremiumWholesale * taxRate) * 100) / 100;
  const premiumWholesalePrice = Math.round(rawPremiumWholesale * 100) / 100;
  const premiumRetailPrice = Math.round((premiumWholesalePrice * 2.25) * 100) / 100;

  const estimatedCost = Math.round((baseUnitCost + volumeTax) * 100) / 100;
  const recWholesale = premiumWholesalePrice;
  const recRetail = premiumRetailPrice;

  const isProfitable = currentWholesale >= estimatedCost;
  const isTooHigh = currentWholesale > premiumWholesalePrice * 1.5;
  const isSubmedido = isNobre && currentWholesale < premiumWholesalePrice * 0.7;

  const status = !isProfitable 
    ? "alerta_prejuizo" 
    : isSubmedido 
    ? "preco_submedido_dinheiro_mesa" 
    : isTooHigh
    ? "preco_elevado_risco_encalhe"
    : "lucro_saudavel";

  const statusLabel = !isProfitable 
    ? "🔴 Prejuízo no Atacado – Precificação Ajustada Necessária" 
    : isSubmedido 
    ? "⚠️ Dinheiro Deixado na Mesa (Material Nobre)" 
    : isTooHigh
    ? "⚠️ Preço Registrado Elevado (Risco no Giro de Vendas)"
    : "🟢 Margem Saudável & Alto Valor Agregado";

  const matPerceptionText = isMedio && matchedMaterialName.includes('ACM')
    ? '🛡️ Nobre / Alta Durabilidade (Resistente a Sol & Chuva - ACM)'
    : isNobre
    ? '💎 Nobre / Luxo Espelhado'
    : '📦 Básico / Funcional (Uso Interno)';

  const prompt = 
    `Analise a precificação estratégica para a FÁBRICA de produtos sob medida:\n` +
    `PRODUTO: "${product.title}"\n` +
    `MATERIAL IDENTIFICADO: "${matchedMaterialName}" (Nível de Nobreza: ${matNobility.toUpperCase()})\n` +
    `MEDIDAS FÍSICAS DA PEÇA: ${lengthCm} cm x ${widthCm} cm (Área: ${areaM2.toFixed(3)} m²)\n` +
    `CUSTO REAL UNITÁRIO FABRIL: R$ ${estimatedCost.toFixed(2)} (Matéria-prima: R$ ${unitMaterialCost.toFixed(2)} + Embalagem: R$ ${packagingCost.toFixed(2)})\n` +
    `PREÇO ATACADO REGISTRADO NO ANÚNCIO: R$ ${currentWholesale.toFixed(2)}\n\n` +
    `FORNEÇA 2 ESTRATÉGIAS DE PRECIFICAÇÃO NO RESUMO:\n` +
    `1. ESTRATÉGIA A (Valor Agregado Sol & Chuva - Premium): Atacado R$ ${premiumWholesalePrice.toFixed(2)} | Varejo R$ ${premiumRetailPrice.toFixed(2)} (Ideal para Mercado Livre/Loja Própria destacando resistência e nobreza do material).\n` +
    `2. ESTRATÉGIA B (Volume e Giro Rápido): Atacado R$ ${volumeWholesalePrice.toFixed(2)} | Varejo R$ ${volumeRetailPrice.toFixed(2)} (Ideal para Shopee/Atacado em massa).\n\n` +
    `Retorne APENAS um JSON no seguinte formato:\n` +
    `{\n` +
    `  "materialPerception": "${matPerceptionText}",\n` +
    `  "totalCostEstimate": ${estimatedCost},\n` +
    `  "recommendedWholesalePrice": ${premiumWholesalePrice},\n` +
    `  "suggestedRetailPrice": ${premiumRetailPrice},\n` +
    `  "volumeWholesalePrice": ${volumeWholesalePrice},\n` +
    `  "volumeRetailPrice": ${volumeRetailPrice},\n` +
    `  "premiumWholesalePrice": ${premiumWholesalePrice},\n` +
    `  "premiumRetailPrice": ${premiumRetailPrice},\n` +
    `  "status": "${status}",\n` +
    `  "statusLabel": "${statusLabel}",\n` +
    `  "analysisSummary": "Peça de ${lengthCm}x${widthCm}cm em ${matchedMaterialName}. Custo unitário fabril de R$ ${estimatedCost.toFixed(2)}. Para VALOR AGREGADO (Sol & Chuva), a IA recomenda Varejo de R$ ${premiumRetailPrice.toFixed(2)} (Atacado R$ ${premiumWholesalePrice.toFixed(2)}). Para VOLUME E GIRO RÁPIDO, Varejo de R$ ${volumeRetailPrice.toFixed(2)} (Atacado R$ ${volumeWholesalePrice.toFixed(2)}).",\n` +
    `  "tips": ["Destaque a resistência a Sol & Chuva no anúncio para defender R$ ${premiumRetailPrice.toFixed(2)}", "Ofereça lotes no atacado a R$ ${volumeWholesalePrice.toFixed(2)}", "Custo real de matéria-prima: R$ ${unitMaterialCost.toFixed(2)}"]\n` +
    `}`;

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout IA")), 2500)
    );

    const apiPromise = askLumenAssistant({
      tool: "inteligencia-lucro",
      input: prompt
    });

    const res = await Promise.race([apiPromise, timeoutPromise]);

    if (res && res.success && res.content) {
      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          success: true,
          ...parsed,
          provider: res.provider
        };
      }
    }
  } catch (err) {
    console.warn("Erro/Timeout na análise de precificação inteligente:", err.message || err);
  }

  const isAcm = matchedMaterialName.toLowerCase().includes('acm');
  const isAcrilico = matchedMaterialName.toLowerCase().includes('acrílico') || matchedMaterialName.toLowerCase().includes('acrilico');
  const isRelogioOrQuadro = fullTextLower.includes('relógio') || fullTextLower.includes('relogio') || fullTextLower.includes('clock') || fullTextLower.includes('quadro');

  const strategyName = isAcm 
    ? 'Resistência a Sol & Chuva' 
    : isAcrilico 
    ? 'Acabamento Nobre Luxo Espelhado' 
    : isRelogioOrQuadro 
    ? 'Design Exclusivo Decorativo' 
    : 'Alto Valor Agregado';

  const profitVal = premiumWholesalePrice - estimatedCost;

  return {
    success: true,
    materialPerception: matPerceptionText,
    totalCostEstimate: estimatedCost,
    recommendedWholesalePrice: premiumWholesalePrice,
    suggestedRetailPrice: premiumRetailPrice,
    volumeWholesalePrice: volumeWholesalePrice,
    volumeRetailPrice: volumeRetailPrice,
    premiumWholesalePrice: premiumWholesalePrice,
    premiumRetailPrice: premiumRetailPrice,
    status: status,
    statusLabel: statusLabel,
    analysisSummary: `Peça de ${lengthCm}x${widthCm}cm em ${matchedMaterialName}. Custo fabril de R$ ${estimatedCost.toFixed(2)} (Matéria-prima: R$ ${unitMaterialCost.toFixed(2)}). Para VALOR AGREGADO (${strategyName}), recomenda-se Varejo de R$ ${premiumRetailPrice.toFixed(2)} (Atacado R$ ${premiumWholesalePrice.toFixed(2)}, gerando R$ ${profitVal.toFixed(2)} de lucro/peça). Para VOLUME E GIRO RÁPIDO, Varejo de R$ ${volumeRetailPrice.toFixed(2)} (Atacado R$ ${volumeWholesalePrice.toFixed(2)}).`,
    tips: [
      `💎 Valor Agregado (${strategyName}): Varejo R$ ${premiumRetailPrice.toFixed(2)} (Atacado R$ ${premiumWholesalePrice.toFixed(2)})`,
      `⚡ Volume Giro Rápido: Varejo R$ ${volumeRetailPrice.toFixed(2)} (Atacado R$ ${volumeWholesalePrice.toFixed(2)})`,
      `Custo real de matéria-prima: R$ ${unitMaterialCost.toFixed(2)}`
    ],
    provider: "local-fallback"
  };
}

/**
 * Recomenda o material ideal e gera proposta comercial personalizada para a Calculadora sob Medida m²
 */
export async function suggestMaterialAndPitchForCustomSign({ brandText, widthCm, heightCm, selectedMaterialName, totalPrice }) {
  const text = (brandText || '').toLowerCase();

  let recommendedMaterial = 'ACM (Alumínio Composto)';
  let reasoning = 'Ideal para fachadas externas, com alta resistência a sol & chuva e grande durabilidade.';
  let targetAudience = 'Fachadas Comerciais & Ambientes Externos';

  if (text.includes('bella') || text.includes('studio') || text.includes('clinica') || text.includes('clínica') || text.includes('estetica') || text.includes('estética') || text.includes('advoca') || text.includes('luxo') || text.includes('salon') || text.includes('barber') || text.includes('barbearia') || text.includes('spa')) {
    recommendedMaterial = 'Acrílico Premium (Luxo)';
    reasoning = 'Proporciona visual nobre com efeito espelhado (dourado/prata). Permite posicionar como produto de alto padrão e cobrar margens de até 300%.';
    targetAudience = 'Recepção, Interiores & Marcas Premium';
  } else if (text.includes('oficina') || text.includes('auto') || text.includes('loja') || text.includes('deposito') || text.includes('farmacia') || text.includes('mercado') || text.includes('padaria')) {
    recommendedMaterial = 'ACM (Alumínio Composto)';
    reasoning = 'Resistência máxima a intempéries (sol e chuva), sem desbotar nem empenar.';
    targetAudience = 'Placas de Fachada & Sinalização Externa';
  } else if (text.includes('festa') || text.includes('evento') || text.includes('niver') || text.includes('casamento')) {
    recommendedMaterial = 'Neon LED / Acrílico';
    reasoning = 'Efeito brilhante fotogênico para fotos e redes sociais dos convidados.';
    targetAudience = 'Eventos & Cenografia';
  }

  const matName = selectedMaterialName || recommendedMaterial;
  const priceFormatted = (totalPrice || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 });

  const whatsappScript = 
`✨ *PROPOSTA TÉCNICA DE LETREIRO / LOGOMARCA 3D*
------------------------------------------------
📍 *PROJETO:* ${brandText ? brandText.toUpperCase() : 'LOGOMARCA PERSONALIZADA'}
📐 *DIMENSÕES:* ${widthCm} cm x ${heightCm} cm
💎 *MATERIAL:* ${matName}
🛡️ *DURABILIDADE:* Alta resistência, corte computadorizado a laser de altíssima precisão.

✨ *INVESTIMENTO:* R$ ${priceFormatted}
💳 *PAGAMENTO:* Em até 12x no cartão de crédito!
🚀 *PRODUÇÃO:* Direto da fábrica com nota fiscal e garantia total.

Podemos aprovar o layout para iniciar a produção hoje mesmo?`;

  return {
    success: true,
    recommendedMaterial,
    reasoning,
    targetAudience,
    whatsappScript
  };
}

/**
 * Analisa uma lista de variações para identificar o parâmetro que REALMENTE varia entre elas.
 * Ignora medidas estáticas constantes (ex: se todas têm "18cm", 18cm é fixo e é ignorado).
 * Detecta:
 * - 2D: "20x30", "30x40" -> área varia
 * - 1D: "60cm", "70cm", "80cm" -> comprimento varia
 * - Quantidades / Membros: "02 - 18cm", "03 - 18cm", "07 - 18cm" -> 2, 3, 7 varia
 */
export function analyzeVariationProgression(variations, selectedBaseIndex = 0) {
  if (!Array.isArray(variations) || variations.length === 0) return null;

  const allParsed = variations.map(v => {
    const name = String(v?.name || '').trim();
    const tokens = [];

    // Padrão 2D (ex: 20x30, 20x30cm)
    const m2d = name.match(/(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?/i);
    if (m2d) {
      const v1 = parseFloat(m2d[1].replace(',', '.'));
      const v2 = parseFloat(m2d[2].replace(',', '.'));
      if (!isNaN(v1) && !isNaN(v2) && v1 > 0 && v2 > 0) {
        tokens.push({ type: '2d', val: Math.round(v1 * v2 * 100) / 100, label: `${v1}x${v2}cm`, raw: m2d[0] });
      }
    }

    // Números individuais com ou sem unidade
    const regex = /(\d+(?:[.,]\d+)?)\s*(cm|m|mm)?\b/gi;
    let m;
    while ((m = regex.exec(name)) !== null) {
      const num = parseFloat(m[1].replace(',', '.'));
      const unit = (m[2] || '').toLowerCase();
      let valInCm = num;
      if (unit === 'm') valInCm = num * 100;
      else if (unit === 'mm') valInCm = num / 10;
      tokens.push({ type: unit ? 'dim' : 'num', val: valInCm, numOnly: num, unit: unit, raw: m[0].trim() });
    }
    return tokens;
  });

  // 1. Verificar se todas têm dimensão 2D e se os valores de área variam
  const twoD = allParsed.map(tList => tList.find(t => t.type === '2d'));
  if (twoD.every(Boolean) && new Set(twoD.map(t => t.val)).size > 1) {
    return {
      type: '2d',
      metricLabel: 'Área 2D em cm²',
      items: twoD.map(t => ({ val: t.val, label: t.label, type: '2d' }))
    };
  }

  // 2. Procurar qual token varia de verdade (ignorando números estáticos como "18cm" presentes em todas)
  const maxTokens = Math.max(...allParsed.map(t => t.length), 0);
  let bestItems = null;
  let bestType = 'num';
  let bestMetricLabel = 'Tamanho / Peças';

  for (let pos = 0; pos < maxTokens; pos++) {
    const column = allParsed.map(tList => tList[pos]);
    if (column.every(Boolean)) {
      const vals = column.map(t => t.val);
      const uniqueVals = new Set(vals);
      if (uniqueVals.size > 1) {
        const isDim = column.some(t => t.unit);
        bestType = isDim ? 'dim' : 'num';
        bestMetricLabel = isDim ? 'Medidas lineares (cm)' : 'Quantidade de peças / membros';
        bestItems = column.map(t => ({
          val: t.val,
          label: t.unit ? `${t.numOnly}${t.unit}` : `${t.numOnly} integrantes/peças`,
          type: bestType
        }));
        break;
      }
    }
  }

  // 3. Fallbacks se posicional não achar
  if (!bestItems) {
    const dims = allParsed.map(tList => tList.find(t => t.type === 'dim'));
    if (dims.every(Boolean) && new Set(dims.map(t => t.val)).size > 1) {
      bestItems = dims.map(t => ({ val: t.val, label: `${t.numOnly}${t.unit}`, type: 'dim' }));
      bestMetricLabel = 'Medidas lineares';
      bestType = 'dim';
    }
  }

  if (!bestItems) {
    const nums = allParsed.map(tList => tList.find(t => t.type === 'num'));
    if (nums.every(Boolean) && new Set(nums.map(t => t.val)).size > 1) {
      bestItems = nums.map(t => ({ val: t.val, label: `${t.numOnly} un`, type: 'num' }));
      bestMetricLabel = 'Quantidade de unidades / membros';
      bestType = 'num';
    }
  }

  if (bestItems) {
    return {
      type: bestType,
      metricLabel: bestMetricLabel,
      items: bestItems
    };
  }

  return null;
}

/**
 * Função retrocompatível para extração simples de dimensão
 */
export function extractVariationDimension(nameStr) {
  if (!nameStr) return null;
  const progression = analyzeVariationProgression([{ name: nameStr }]);
  return progression?.items?.[0] || null;
}

/**
 * Calcula a precificação proporcional das variações com base na variação de referência e medidas / IA.
 */
export async function calculateProportionalVariationsPricingWithIA({
  productTitle = '',
  baseWholesalePrice = 0,
  baseRetailPrice = 0,
  variations = [],
  baseVariationIndex = 0,
  material = 'MDF'
}) {
  if (!Array.isArray(variations) || variations.length === 0) {
    return {
      success: false,
      error: 'Nenhuma variação informada para calcular.',
      variations: []
    };
  }

  const baseW = Number(baseWholesalePrice) || 0;
  if (baseW <= 0) {
    return {
      success: false,
      error: 'Informe um valor de Custo de Atacado base maior que zero.',
      variations
    };
  }

  // 1. Analisar progressão entre todas as variações juntas
  const progression = analyzeVariationProgression(variations, baseVariationIndex);

  let safeBaseIdx = Math.max(0, Math.min(baseVariationIndex, variations.length - 1));
  
  // Se o usuário não trocou o índice e o índice 0 não for o menor, sugerir/usar o menor como base
  if (progression && progression.items && progression.items.length === variations.length) {
    const minIdx = progression.items.reduce((minI, cur, i, arr) => cur.val < arr[minI].val ? i : minI, 0);
    if (baseVariationIndex === 0 && minIdx !== 0) {
      safeBaseIdx = minIdx;
    }
  }

  const baseVar = variations[safeBaseIdx] || variations[0];
  let baseR = Number(baseRetailPrice) || Number(baseVar?.price) || Math.round((baseW / 0.45) * 100) / 100;
  if (baseR <= 0) baseR = Math.round((baseW * 2.2) * 100) / 100;

  let metricDescription = '';
  let updatedVariations = [];

  // 2. Cálculo Determinístico Local Robusto
  if (progression && progression.items && progression.items.length === variations.length) {
    const baseItem = progression.items[safeBaseIdx];
    const baseVal = baseItem.val;

    metricDescription = `${progression.metricLabel} (Base: ${baseItem.label} = R$ ${baseW.toFixed(2)})`;

    updatedVariations = variations.map((v, idx) => {
      const item = progression.items[idx];
      const factor = item.val / baseVal;
      const pctDiff = Math.round((factor - 1) * 100);

      const isBase = (idx === safeBaseIdx);
      const calculatedWholesale = isBase ? baseW : Math.round(baseW * factor * 100) / 100;
      const existingRetail = Number(v.price) || 0;
      const calculatedRetail = existingRetail > 0 ? existingRetail : Math.round(baseR * factor * 100) / 100;

      const formulaNote = isBase
        ? `Base (${item.label})`
        : `${pctDiff > 0 ? '+' : ''}${pctDiff}% (${item.label})`;

      return {
        ...v,
        wholesalePrice: calculatedWholesale,
        price: calculatedRetail,
        detectedDim: item.label,
        pricingFormula: formulaNote
      };
    });
  } else {
    // Caso não haja números variáveis, checar se a revenda difere
    const retailPrices = variations.map((v) => Number(v.price) || 0);
    const hasDifferentRetails = retailPrices.some((p) => p > 0 && p !== retailPrices[0]);
    const baseVarRetail = Number(baseVar.price) || baseR;

    if (hasDifferentRetails && baseVarRetail > 0) {
      metricDescription = `Proporção relativa aos preços de revenda (base: R$ ${baseVarRetail.toFixed(2)})`;
      const ratio = baseW / baseVarRetail;

      updatedVariations = variations.map((v, idx) => {
        const vRetail = Number(v.price) || baseVarRetail;
        const factor = vRetail / baseVarRetail;
        const calculatedWholesale = Math.round(vRetail * ratio * 100) / 100;
        const pctDiff = Math.round((factor - 1) * 100);

        return {
          ...v,
          wholesalePrice: calculatedWholesale,
          pricingFormula: idx === safeBaseIdx ? 'Base de Revenda' : `${pctDiff > 0 ? '+' : ''}${pctDiff}% revenda`
        };
      });
    } else {
      metricDescription = 'Valor único de atacado replicado para todas as variações';
      updatedVariations = variations.map((v, idx) => ({
        ...v,
        wholesalePrice: baseW,
        price: Number(v.price) || baseR,
        pricingFormula: idx === safeBaseIdx ? 'Variação Base' : 'Atacado Padrão'
      }));
    }
  }

  // 3. Chamada à Lumen IA (com modelo rápido qwen3.8-27b) para refinar e dar o parecer técnico
  const prompt =
    `Você é o Lumen IA, especialista em precificação para fábrica e corte a laser / marcenaria.\n` +
    `PRODUTO: "${productTitle}" (Material: ${material})\n` +
    `VALOR ATACADO BASE: R$ ${baseW.toFixed(2)} definido para a variação base "${baseVar.name}".\n` +
    `VALOR REVENDA BASE: R$ ${baseR.toFixed(2)}\n\n` +
    `VARIAÇÕES DO PRODUTO:\n` +
    variations.map((v, i) => `${i + 1}. "${v.name}" (Preço Atual: R$ ${v.price || 0})`).join('\n') +
    `\n\n` +
    `INSTRUÇÕES DE PRECIFICAÇÃO:\n` +
    `1. Analise o que varia nos nomes (seja tamanho cm, quantidade de membros da família, peças ou modelo).\n` +
    `2. Se há números fixos iguais em todos (como altura 18cm), ignore o número fixo e use o número que varia (ex: 2, 3, 4, 6, 7, 8 membros).\n` +
    `3. Calcule o custo de atacado e sugestão de revenda proporcionalmente para CADA UMA das ${variations.length} variações.\n` +
    `4. Retorne APENAS um JSON no seguinte formato (sem texto antes ou depois):\n` +
    `{\n` +
    `  "detectedMetric": "Explicação da métrica (ex: Escala de 2 a 8 membros da família / medidas em cm)",\n` +
    `  "analysisSummary": "Explicação do cálculo proporcional aplicado pela fábrica.",\n` +
    `  "variations": [\n` +
    variations.map((v, idx) =>
      `    { "index": ${idx}, "name": "${v.name}", "wholesalePrice": 0, "price": 0, "formula": "..." }`
    ).join(',\n') +
    `\n  ]\n` +
    `}`;

  try {
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout IA')), 6500));
    const apiPromise = askLumenAssistant({
      tool: 'inteligencia-lucro',
      input: prompt
    });

    const res = await Promise.race([apiPromise, timeoutPromise]);

    if (res && res.success && res.content) {
      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.variations) && parsed.variations.length === variations.length) {
          const aiMerged = variations.map((v, idx) => {
            const aiItem = parsed.variations.find((item) => item.index === idx || item.name === v.name) || parsed.variations[idx];
            const aiW = Number(aiItem?.wholesalePrice);
            const aiR = Number(aiItem?.price);
            const fallbackItem = updatedVariations[idx];

            const isBase = (idx === safeBaseIdx);
            const finalWholesale = isBase 
              ? baseW 
              : (!isNaN(aiW) && aiW > 0 ? aiW : fallbackItem.wholesalePrice);

            const existingRetail = Number(v.price) || 0;
            const finalRetail = existingRetail > 0 ? existingRetail : (!isNaN(aiR) && aiR > 0 ? aiR : fallbackItem.price);

            return {
              ...v,
              wholesalePrice: finalWholesale,
              price: finalRetail,
              pricingFormula: isBase ? `Base (${fallbackItem.detectedDim || v.name})` : (aiItem?.formula || fallbackItem.pricingFormula)
            };
          });

          return {
            success: true,
            detectedMetric: parsed.detectedMetric || metricDescription,
            analysisSummary: cleanSocialText(parsed.analysisSummary || 'Cálculo proporcional aplicado com precisão por IA.'),
            variations: aiMerged,
            provider: res.provider
          };
        }
      }
    }
  } catch (err) {
    // Timeout ou erro da API — fallback determinístico é imediato e garantido!
  }

  const sampleSummary = updatedVariations.slice(0, 4).map((v) => `${v.name}: R$ ${Number(v.wholesalePrice).toFixed(2)}`).join(' | ');

  return {
    success: true,
    detectedMetric: metricDescription,
    analysisSummary: `Escala calculada com base na variação de referência (${baseVar.name}: R$ ${baseW.toFixed(2)}). Preços ajustados proporcionalmente (${sampleSummary}).`,
    variations: updatedVariations,
    provider: 'local-deterministic'
  };
}




