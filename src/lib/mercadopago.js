import { getAuthHeaders } from "./supabase";

/**
 * Módulo Oficial de Integração Mercado Pago Checkout Pro & PIX
 * Todas as chamadas com Access Token ocorrem exclusivamente via Serverless Functions (/api/mercadopago/*).
 */

const MP_CONFIG_KEY = "smddrop:mercadopago_config";

export const defaultMercadoPagoConfig = {
  publicKey: import.meta.env?.VITE_MERCADOPAGO_PUBLIC_KEY || "",
  isSandbox: false,
  enabled: true,
};

export function getMercadoPagoConfig() {
  if (typeof window === "undefined") return defaultMercadoPagoConfig;
  try {
    const raw = window.localStorage.getItem(MP_CONFIG_KEY);
    if (!raw) return defaultMercadoPagoConfig;
    const parsed = JSON.parse(raw);
    return {
      publicKey: typeof parsed.publicKey === "string" && parsed.publicKey.trim() ? parsed.publicKey.trim() : defaultMercadoPagoConfig.publicKey,
      isSandbox: typeof parsed.isSandbox === "boolean" ? parsed.isSandbox : defaultMercadoPagoConfig.isSandbox,
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : defaultMercadoPagoConfig.enabled,
    };
  } catch {
    return defaultMercadoPagoConfig;
  }
}

export function saveMercadoPagoConfig(config) {
  if (typeof window === "undefined") return;
  try {
    const safeConfig = {
      publicKey: typeof config?.publicKey === "string" ? config.publicKey.trim() : "",
      isSandbox: Boolean(config?.isSandbox),
      enabled: config?.enabled ?? true,
    };
    window.localStorage.setItem(MP_CONFIG_KEY, JSON.stringify(safeConfig));
  } catch (err) {
    console.error("Erro ao salvar configuração do Mercado Pago:", err);
  }
}

/**
 * Valida o Access Token configurado no servidor via Serverless Function (Admin)
 */
export async function testMercadoPagoToken() {
  try {
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch("/api/mercadopago/check-payment?test=1", {
      method: "GET",
      headers,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data.error || `Erro ${res.status}: Credencial não autorizada pelo Mercado Pago.`,
      };
    }

    return {
      success: true,
      nickname: data.nickname || "Conta Mercado Pago",
      email: data.email || "",
      siteId: data.siteId || "MLB",
      id: data.id,
      message: data.message || `Conectado com sucesso à conta Mercado Pago (${data.nickname || data.email})!`,
    };
  } catch (err) {
    return {
      success: false,
      error: `Falha na conexão com o servidor Mercado Pago: ${err.message}`,
    };
  }
}

/**
 * Cria uma Preferência Real de Checkout Pro no Mercado Pago via servidor
 */
export async function createMercadoPagoPreference(payload) {
  try {
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch("/api/mercadopago/create-preference", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data.error || "Falha ao gerar checkout no Mercado Pago.",
      };
    }

    const config = getMercadoPagoConfig();
    const redirectUrl = config.isSandbox && data.sandboxInitPoint ? data.sandboxInitPoint : data.initPoint;

    return {
      success: true,
      initPoint: redirectUrl,
      id: data.id,
    };
  } catch (err) {
    return {
      success: false,
      error: `Erro ao comunicar com o servidor de pagamentos: ${err.message}`,
    };
  }
}

/**
 * Cria cobrança instantânea PIX via servidor (/api/mercadopago/create-pix)
 */
export async function createMercadoPagoPixPayment(payload) {
  try {
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch("/api/mercadopago/create-pix", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success || !data.paymentId) {
      return {
        success: false,
        error: data.error || "Erro ao gerar PIX no Mercado Pago.",
      };
    }

    return {
      success: true,
      paymentId: data.paymentId,
      status: data.status,
      qrCode: data.qrCode || "",
      qrCodeBase64: data.qrCodeBase64 || null,
    };
  } catch (err) {
    return {
      success: false,
      error: `Falha ao conectar com Mercado Pago: ${err.message}`,
    };
  }
}

/**
 * Consulta o status em tempo real de um pagamento no Mercado Pago via servidor
 * @param {string|number} paymentId ID do pagamento retornado na criação
 */
export async function checkMercadoPagoPaymentStatus(paymentId) {
  if (!paymentId) return { success: false, status: "pending" };

  try {
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch(`/api/mercadopago/check-payment?id=${encodeURIComponent(paymentId)}`, {
      method: "GET",
      headers,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      return {
        success: false,
        status: "pending",
        error: data.error || "Falha ao consultar pagamento no Mercado Pago.",
      };
    }

    return {
      success: true,
      status: data.status,
      isApproved: data.isApproved || data.status === "approved",
      dateApproved: data.dateApproved,
      amount: data.amount,
      paymentId: data.paymentId,
    };
  } catch (err) {
    return {
      success: false,
      status: "pending",
      error: err.message,
    };
  }
}

