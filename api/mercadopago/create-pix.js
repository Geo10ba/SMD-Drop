import { applyCors, getSupabaseServerConfig, requireSupabaseUser } from '../_lib/auth.js';

/**
 * Vercel Serverless Function: Geração Segura de PIX no Mercado Pago
 * Mantém o ACCESS_TOKEN protegido no servidor e recalcula valor de pedidos no banco.
 */

export default async function handler(req, res) {
  applyCors(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Utilize POST.' });
  }

  const auth = await requireSupabaseUser(req, res, { requireApprovedReseller: true });
  if (!auth) return;

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
  const { url: supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();

  if (!accessToken) {
    return res.status(500).json({
      error: 'MERCADOPAGO_ACCESS_TOKEN não configurado nas variáveis de ambiente do servidor.'
    });
  }

  try {
    const payload = req.body || {};
    const externalRef = String(payload.external_reference || '').trim();
    let amount = Number(Number(payload?.transaction_amount).toFixed(2));

    const isOrderPayment = externalRef && !externalRef.startsWith('REC-') && !externalRef.startsWith('WALLET-');
    if (isOrderPayment) {
      if (!supabaseUrl || !serviceRoleKey) {
        return res.status(500).json({ error: 'Configuração de servidor ausente para validar pedido.' });
      }
      const orderId = externalRef.replace(/^order-/, '').replace(/^ORD-MP-/, 'ORD-');
      const ordRes = await fetch(
        `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,user_id,reseller_email,total&limit=1`,
        {
          headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`
          }
        }
      );
      const ordRows = ordRes.ok ? await ordRes.json() : [];
      const order = Array.isArray(ordRows) ? ordRows[0] : null;
      if (!order) {
        return res.status(404).json({ error: 'Pedido não encontrado para geração de cobrança PIX.' });
      }
      const isOwner =
        order.user_id === auth.user.id ||
        (order.reseller_email && auth.user.email && order.reseller_email.toLowerCase() === auth.user.email.toLowerCase());
      if (!isOwner && !auth.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado ao pagamento deste pedido.' });
      }
      // Usa exclusivamente o total recalculado no servidor (nunca o valor vindo do navegador)
      amount = Number(Number(order.total || 0).toFixed(2));
    } else if (!Number.isFinite(amount) || amount < 10 || amount > 50000) {
      return res.status(400).json({ error: 'Valor de recarga inválido (mínimo R$ 10,00 e máximo R$ 50.000,00).' });
    }

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Valor da cobrança inválido ou ausente.' });
    }

    const host = req.headers.host || 'smd-drop.vercel.app';
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const origin = (host.includes('localhost') || host.includes('127.0.0.1'))
      ? 'https://smd-drop.vercel.app'
      : `${protocol}://${host}`;

    const verifiedEmail = auth.user.email || payload.payer?.email || 'revendedor@smddrop.com.br';
    const bodyPayload = {
      transaction_amount: amount,
      description: payload.description || 'Pagamento SMD Drop',
      payment_method_id: 'pix',
      notification_url: `${origin}/api/mercadopago/webhook`,
      external_reference: externalRef || `REC-${Date.now()}`,
      metadata: {
        user_id: auth.user.id,
        reseller_email: verifiedEmail
      },
      payer: {
        email: verifiedEmail,
        first_name: payload.payer?.first_name || 'Revendedor',
        last_name: payload.payer?.last_name || 'SMD',
      },
    };

    if (payload.payer?.identification?.number) {
      bodyPayload.payer.identification = {
        type: payload.payer.identification.type || 'CPF',
        number: String(payload.payer.identification.number).replace(/\D/g, ''),
      };
    }

    const mpResponse = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'X-Idempotency-Key': `pix-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = await mpResponse.json();

    if (!mpResponse.ok) {
      const errorDetail = data.message || data.cause?.[0]?.description || 'Erro ao gerar PIX com o Mercado Pago.';
      return res.status(mpResponse.status).json({ error: errorDetail, details: data });
    }

    const qrCode = data.point_of_interaction?.transaction_data?.qr_code;
    const qrCodeBase64 = data.point_of_interaction?.transaction_data?.qr_code_base64;

    return res.status(200).json({
      success: true,
      paymentId: data.id,
      status: data.status,
      qrCode,
      qrCodeBase64,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erro interno no servidor ao gerar PIX.' });
  }
}
