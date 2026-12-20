import {
  applyCors,
  getOptionalSupabaseUser,
  requireSupabaseUser,
  getSupabaseServerConfig
} from './_lib/auth.js';
import {
  runDeterministicLumenAgent,
  buildLumenPromptWithCatalogContext,
  buildHumanHandoffPayload,
  buildFactoryLumenAdminInsights,
  sanitizeLumenOutputText,
  DEFAULT_WHATSAPP_HANDOFF_URL
} from '../src/utils/lumenAgentEngine.js';
import { deserializeProductFromSupabase } from '../src/utils/productSerialization.js';

const DEFAULT_DAILY_LIMIT = 30;
const memoryDailyCounter = new Map();

function getUtcDayRange() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${y}-${m}-${d}`,
    startIso: `${y}-${m}-${d}T00:00:00.000Z`
  };
}

function resolveSessionKey(req, auth) {
  if (auth?.user?.id) return `user:${auth.user.id}`;
  const fwd = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || req.socket?.remoteAddress || 'anon';
  return `anon:${ip}`;
}

async function fetchSupabaseJson(url, key, path) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`
    }
  });
  if (!res.ok) return null;
  return res.json();
}

async function checkAndCountDailyUsage({ supabaseUrl, serviceKey, auth, sessionKey, dailyLimit }) {
  const { dayKey, startIso } = getUtcDayRange();
  const memKey = `${dayKey}:${sessionKey}`;

  if (supabaseUrl && serviceKey) {
    try {
      const filterCol = auth?.user?.id
        ? `user_id=eq.${encodeURIComponent(auth.user.id)}`
        : `session_key=eq.${encodeURIComponent(sessionKey)}`;
      const res = await fetch(
        `${supabaseUrl}/rest/v1/lumen_conversations?${filterCol}&created_at=gte.${encodeURIComponent(startIso)}&select=id`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            Prefer: 'count=exact'
          }
        }
      );
      if (res.ok) {
        const contentRange = res.headers.get('content-range') || '';
        const match = contentRange.match(/\/(\d+)$/);
        if (match) {
          return parseInt(match[1], 10);
        }
        const rows = await res.json();
        if (Array.isArray(rows)) return rows.length;
      }
    } catch {
      // Fallback para contador em memória
    }
  }

  return memoryDailyCounter.get(memKey) || 0;
}

function incrementMemoryDailyUsage(sessionKey) {
  const { dayKey } = getUtcDayRange();
  const memKey = `${dayKey}:${sessionKey}`;
  memoryDailyCounter.set(memKey, (memoryDailyCounter.get(memKey) || 0) + 1);
}

async function logLumenConversation({
  supabaseUrl,
  serviceKey,
  auth,
  sessionKey,
  question,
  answer,
  intent,
  productIds,
  source,
  handoffTriggered
}) {
  incrementMemoryDailyUsage(sessionKey);
  if (!supabaseUrl || !serviceKey) return;

  try {
    const id = `LUM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await fetch(`${supabaseUrl}/rest/v1/lumen_conversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        id: id.slice(0, 64),
        user_id: auth?.user?.id || null,
        user_email: auth?.user?.email ? String(auth.user.email).toLowerCase() : null,
        session_key: sessionKey.slice(0, 128),
        question: String(question || '').slice(0, 2000),
        answer: String(answer || '').slice(0, 4000),
        intent: String(intent || 'general').slice(0, 64),
        product_ids: Array.isArray(productIds) ? productIds.slice(0, 10) : [],
        answer_source: String(source || 'deterministic').slice(0, 32),
        handoff_triggered: Boolean(handoffTriggered)
      })
    });
  } catch (err) {
    console.warn('[Lumen Audit Log Warning]:', err.message);
  }
}

async function callServerLlm(messages) {
  const groqKey = process.env.GROQ_KEY || '';
  const routerKey = process.env.ROUTER_KEY || '';

  if (groqKey) {
    for (const curModel of ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b']) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`
          },
          body: JSON.stringify({
            model: curModel,
            messages,
            temperature: 0.4,
            max_tokens: 700
          })
        });
        if (res.ok) {
          const data = await res.json();
          const content = data?.choices?.[0]?.message?.content;
          if (content) return content.trim();
        }
      } catch (e) {
        console.warn(`[Lumen Groq ${curModel} Error]:`, e.message);
      }
    }
  }

  if (routerKey) {
    try {
      const res = await fetch('https://ninerouter-tmc1.onrender.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${routerKey}`
        },
        body: JSON.stringify({
          model: 'meu-claude-gratis',
          messages,
          temperature: 0.4,
          max_tokens: 700
        })
      });
      if (res.ok) {
        const rawText = await res.text();
        const cleanJsonStr = rawText.replace(/data:\s*\[DONE\][\s\S]*$/, '').trim();
        let data = null;
        try {
          data = JSON.parse(cleanJsonStr);
        } catch {
          const match = rawText.match(/\{[\s\S]*\}/);
          if (match) data = JSON.parse(match[0]);
        }
        const content = data?.choices?.[0]?.message?.content;
        if (content) return content.trim();
      }
    } catch (e) {
      console.warn('[Lumen 9Router Error]:', e.message);
    }
  }

  return null;
}

export default async function handler(req, res) {
  applyCors(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method === 'GET') {
    const adminAuth = await requireSupabaseUser(req, res, { requireAdmin: true });
    if (!adminAuth) return;

    const { url: supabaseUrl, anonKey, serviceRoleKey } = getSupabaseServerConfig();
    const readKey = serviceRoleKey || anonKey;
    if (!supabaseUrl || !readKey) {
      return res.status(500).json({ error: 'Supabase não configurado no servidor.' });
    }

    try {
      const [conversations, orders, products, users, settings] = await Promise.all([
        fetchSupabaseJson(
          supabaseUrl,
          serviceRoleKey || adminAuth.token,
          'lumen_conversations?select=id,user_id,user_email,question,answer,intent,answer_source,handoff_triggered,created_at&order=created_at.desc&limit=200'
        ),
        fetchSupabaseJson(
          supabaseUrl,
          serviceRoleKey || adminAuth.token,
          'orders?select=id,reseller_email,wholesale_total,total,status,items,created_at&order=created_at.desc&limit=300'
        ),
        fetchSupabaseJson(
          supabaseUrl,
          serviceRoleKey || adminAuth.token,
          'products?select=id,title,wholesale_price,suggested_retail_price,status,pricing_type,description&limit=1000'
        ),
        fetchSupabaseJson(
          supabaseUrl,
          serviceRoleKey || adminAuth.token,
          'users?select=id,name,email,phone,role,status,created_at&limit=300'
        ),
        fetchSupabaseJson(
          supabaseUrl,
          readKey,
          'company_settings?id=eq.1&select=lumen_daily_limit&limit=1'
        )
      ]);

      const normalizedProducts = (Array.isArray(products) ? products : []).map((p) =>
        deserializeProductFromSupabase(p)
      );
      const normalizedOrders = (Array.isArray(orders) ? orders : []).map((o) => ({
        ...o,
        resellerEmail: o.reseller_email,
        wholesaleTotal: Number(o.wholesale_total ?? o.total ?? 0),
        createdAt: o.created_at
      }));
      const normalizedUsers = (Array.isArray(users) ? users : []).map((u) => ({
        ...u,
        createdAt: u.created_at
      }));

      const insights = buildFactoryLumenAdminInsights({
        orders: normalizedOrders,
        products: normalizedProducts,
        users: normalizedUsers,
        conversations: Array.isArray(conversations) ? conversations : []
      });

      const currentDailyLimit =
        Array.isArray(settings) && settings[0]?.lumen_daily_limit
          ? Number(settings[0].lumen_daily_limit)
          : DEFAULT_DAILY_LIMIT;

      return res.status(200).json({
        success: true,
        dailyLimit: currentDailyLimit,
        recentConversations: Array.isArray(conversations) ? conversations.slice(0, 50) : [],
        ...insights
      });
    } catch (err) {
      return res.status(500).json({ error: `Erro ao carregar auditoria do Lumen: ${err.message}` });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Utilize GET ou POST.' });
  }

  const { question, history = [], activeProductId = null, adsOptions = {} } = req.body || {};
  const cleanQuestion = String(question || '').trim();

  if (!cleanQuestion) {
    return res.status(400).json({ error: 'Informe sua pergunta para o Lumen.' });
  }

  const auth = await getOptionalSupabaseUser(req);
  const isAuthenticated = Boolean(auth?.user?.id);
  const canViewWholesale = Boolean(auth?.isApprovedReseller || auth?.isAdmin);
  const sessionKey = resolveSessionKey(req, auth);
  const { url: supabaseUrl, anonKey, serviceRoleKey } = getSupabaseServerConfig();
  const readKey = serviceRoleKey || anonKey;

  let dailyLimit = DEFAULT_DAILY_LIMIT;
  let companyWhatsapp = DEFAULT_WHATSAPP_HANDOFF_URL;
  let catalog = [];
  let userOrders = [];
  let userWalletBalance = 0;
  let userName = auth?.user?.email?.split('@')[0] || 'Afiliado';

  if (supabaseUrl && readKey) {
    try {
      const settingsRows = await fetchSupabaseJson(
        supabaseUrl,
        readKey,
        'company_settings?id=eq.1&select=social_links,lumen_daily_limit&limit=1'
      );
      if (Array.isArray(settingsRows) && settingsRows[0]) {
        const s = settingsRows[0];
        if (Number(s.lumen_daily_limit) > 0) {
          dailyLimit = Number(s.lumen_daily_limit);
        }
        if (s.social_links?.whatsapp) {
          companyWhatsapp = s.social_links.whatsapp;
        }
      }

      const productTable = canViewWholesale ? 'products' : 'products_public';
      const selectCols = canViewWholesale
        ? 'id,title,category_name,pricing_type,wholesale_price,suggested_retail_price,lead_time_days,description,image_url,images,variations,dimensions,ncm,status'
        : 'id,title,category_name,pricing_type,suggested_retail_price,lead_time_days,description,image_url,images,variations,dimensions,ncm,status';

      const dbProds = await fetchSupabaseJson(
        supabaseUrl,
        canViewWholesale && serviceRoleKey ? serviceRoleKey : readKey,
        `${productTable}?status=eq.approved&select=${encodeURIComponent(selectCols)}&limit=150`
      );
      if (Array.isArray(dbProds)) {
        catalog = dbProds.map((p) => deserializeProductFromSupabase(p));
      }

      if (isAuthenticated && serviceRoleKey) {
        const profileRows = await fetchSupabaseJson(
          supabaseUrl,
          serviceRoleKey,
          `users?id=eq.${encodeURIComponent(auth.user.id)}&select=id,name,email,wallet_balance&limit=1`
        );
        if (Array.isArray(profileRows) && profileRows[0]) {
          userName = profileRows[0].name || userName;
          userWalletBalance = Number(profileRows[0].wallet_balance || 0);
        }

        const emailFilter = auth.user.email
          ? `,reseller_email.eq.${encodeURIComponent(String(auth.user.email).toLowerCase())}`
          : '';
        const ownOrders = await fetchSupabaseJson(
          supabaseUrl,
          serviceRoleKey,
          `orders?or=(user_id.eq.${encodeURIComponent(auth.user.id)}${emailFilter})&select=id,status,wholesale_total,total,tracking_code,marketplace,created_at&order=created_at.desc&limit=15`
        );
        if (Array.isArray(ownOrders)) {
          userOrders = ownOrders.map((o) => ({
            id: o.id,
            status: o.status,
            wholesaleTotal: Number(o.wholesale_total ?? o.total ?? 0),
            total: Number(o.total ?? 0),
            trackingCode: o.tracking_code || null,
            marketplace: o.marketplace || null,
            createdAt: o.created_at
          }));
        }
      }
    } catch (err) {
      console.warn('[Lumen Supabase Fetch Warning]:', err.message);
    }
  }

  const effectiveLimit = isAuthenticated ? dailyLimit : Math.min(dailyLimit, 12);
  const usedToday = await checkAndCountDailyUsage({
    supabaseUrl,
    serviceKey: serviceRoleKey,
    auth,
    sessionKey,
    dailyLimit: effectiveLimit
  });

  if (usedToday >= effectiveLimit) {
    const handoff = buildHumanHandoffPayload({
      question: cleanQuestion,
      history,
      userName,
      whatsappUrl: companyWhatsapp
    });
    return res.status(429).json({
      success: false,
      error: `Limite diário de ${effectiveLimit} perguntas ao Lumen atingido por hoje. Para continuar, fale direto com a equipe da fábrica.`,
      handoff,
      dailyUsage: { used: usedToday, limit: effectiveLimit, remaining: 0 }
    });
  }

  // 1. Motor determinístico (0 tokens de IA para ranking, simulador, nichos, Kit Mídia, FAQ e guardrails)
  const deterministic = runDeterministicLumenAgent({
    question: cleanQuestion,
    catalog,
    orders: userOrders,
    walletBalance: userWalletBalance,
    isAuthenticated: canViewWholesale,
    userName,
    activeProductId,
    adsOptions,
    history,
    companyWhatsapp
  });

  if (deterministic) {
    const cleanDetAnswer = sanitizeLumenOutputText(deterministic.answer, { isFactoryAdminView: false });
    await logLumenConversation({
      supabaseUrl,
      serviceKey: serviceRoleKey,
      auth,
      sessionKey,
      question: cleanQuestion,
      answer: cleanDetAnswer,
      intent: deterministic.intent,
      productIds: (deterministic.cards || []).map((c) => c.id),
      source: deterministic.source,
      handoffTriggered: Boolean(deterministic.handoff?.needed)
    });

    return res.status(200).json({
      success: true,
      answer: cleanDetAnswer,
      intent: deterministic.intent,
      source: deterministic.source,
      cards: deterministic.cards || [],
      calculatorData: deterministic.calculatorData || null,
      handoff: deterministic.handoff || null,
      dailyUsage: {
        used: usedToday + 1,
        limit: effectiveLimit,
        remaining: Math.max(0, effectiveLimit - (usedToday + 1))
      }
    });
  }

  // 2. Fallback para LLM com prompt estrito do catálogo real
  const { messages, suggestedCards } = buildLumenPromptWithCatalogContext({
    question: cleanQuestion,
    history,
    catalog,
    orders: userOrders,
    walletBalance: userWalletBalance,
    isAuthenticated: canViewWholesale,
    userName
  });

  const llmAnswer = await callServerLlm(messages);
  const unsureRegex = /(nao sei|não sei|nao tenho|não tenho essa informa|fora do escopo|nao consegui|não encontrei|posso te ajudar apenas|ajudo apenas|whatsapp|atendimento humano)/i;
  const rawFinalAnswer =
    llmAnswer ||
    'Não tenho essa informação confirmada aqui no catálogo agora — para não inventar preço ou prazo, fale com o nosso atendimento no WhatsApp.';
  const finalAnswer = sanitizeLumenOutputText(rawFinalAnswer, { isFactoryAdminView: false });
  const needsHandoff = !llmAnswer || unsureRegex.test(finalAnswer);
  const handoff = needsHandoff
    ? buildHumanHandoffPayload({
        question: cleanQuestion,
        history,
        userName,
        whatsappUrl: companyWhatsapp
      })
    : null;

  await logLumenConversation({
    supabaseUrl,
    serviceKey: serviceRoleKey,
    auth,
    sessionKey,
    question: cleanQuestion,
    answer: finalAnswer,
    intent: needsHandoff ? 'uncertain_handoff' : 'llm_catalog_assistant',
    productIds: suggestedCards.map((c) => c.id),
    source: llmAnswer ? 'llm_grounded' : 'fallback_handoff',
    handoffTriggered: Boolean(handoff?.needed)
  });

  return res.status(200).json({
    success: true,
    answer: finalAnswer,
    intent: needsHandoff ? 'uncertain_handoff' : 'llm_catalog_assistant',
    source: llmAnswer ? 'llm_grounded' : 'fallback_handoff',
    cards: suggestedCards,
    calculatorData: null,
    handoff,
    dailyUsage: {
      used: usedToday + 1,
      limit: effectiveLimit,
      remaining: Math.max(0, effectiveLimit - (usedToday + 1))
    }
  });
}
