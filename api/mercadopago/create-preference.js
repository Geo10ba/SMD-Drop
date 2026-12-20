import { applyCors, getSupabaseServerConfig, requireSupabaseUser } from '../_lib/auth.js';

/**
 * Vercel Serverless Function: Criação Segura de Preferência no Mercado Pago
 * Mantém o ACCESS_TOKEN protegido no servidor e usa o total autoritativo do pedido no banco.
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
    if (!externalRef) {
      return res.status(400).json({ error: 'external_reference do pedido é obrigatório.' });
    }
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
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }
    const isOwner =
      order.user_id === auth.user.id ||
      (order.reseller_email && auth.user.email && order.reseller_email.toLowerCase() === auth.user.email.toLowerCase());
    if (!isOwner && !auth.isAdmin) {
      return res.status(403).json({ error: 'Acesso negado ao pagamento deste pedido.' });
    }

    const serverTotal = Number(Number(order.total || 0).toFixed(2));
    if (!Number.isFinite(serverTotal) || serverTotal <= 0) {
      return res.status(400).json({ error: 'Total do pedido inválido no servidor.' });
    }

    const host = req.headers.host || 'smddrop.com.br';
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const origin = `${protocol}://${host}`;

    const bodyPayload = {
      items: [
        {
          title: `Pedido SMD Drop #${order.id}`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: serverTotal,
        }
      ],
      payer: {
        name: payload.payer?.name || 'Revendedor SMD Drop',
        email: auth.user.email || payload.payer?.email || 'revendedor@smddrop.com.br',
      },
      back_urls: {
        success: `${origin}/#pedidos?status=success`,
        failure: `${origin}/#checkout?status=failure`,
        pending: `${origin}/#pedidos?status=pending`,
      },
      auto_return: 'approved',
      notification_url: `${origin}/api/mercadopago/webhook`,
      external_reference: order.id,
    };

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = await mpResponse.json();

    if (!mpResponse.ok) {
      const errorMsg = data.message || data.cause?.[0]?.description || 'Erro ao comunicar com API Mercado Pago.';
      return res.status(mpResponse.status).json({ error: errorMsg, details: data });
    }

    return res.status(200).json({
      success: true,
      id: data.id,
      initPoint: data.init_point,
      sandboxInitPoint: data.sandbox_init_point
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erro interno no servidor.' });
  }
}
