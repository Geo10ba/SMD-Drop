import { applyCors, requireSupabaseUser } from '../_lib/auth.js';

/**
 * Vercel Serverless Function: Consulta de Status do Pagamento Mercado Pago
 * Usado pelo frontend para baixa e confirmação automática em tempo real.
 */

export default async function handler(req, res) {
  applyCors(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  let queryId = null;
  let isTestMode = false;
  try {
    const parsedUrl = new URL(req.url, 'http://localhost');
    queryId = parsedUrl.searchParams.get('id') || parsedUrl.searchParams.get('paymentId');
    isTestMode = parsedUrl.searchParams.get('test') === '1';
  } catch {}

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
  if (!accessToken) {
    return res.status(500).json({
      success: false,
      error: 'MERCADOPAGO_ACCESS_TOKEN não configurado nas variáveis de ambiente do servidor.'
    });
  }

  // Modo diagnóstico exclusivo para Admin validar o token configurado no servidor
  if (isTestMode) {
    const adminAuth = await requireSupabaseUser(req, res, { requireAdmin: true });
    if (!adminAuth) return;
    try {
      const meRes = await fetch('https://api.mercadopago.com/users/me', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const meData = await meRes.json();
      if (!meRes.ok) {
        return res.status(meRes.status).json({
          success: false,
          error: meData.message || `Erro ${meRes.status}: Credencial não autorizada pelo Mercado Pago.`
        });
      }
      return res.status(200).json({
        success: true,
        nickname: meData.nickname || meData.first_name || 'Conta Mercado Pago',
        email: meData.email || '',
        siteId: meData.site_id || 'MLB',
        id: meData.id,
        message: `Conectado com sucesso à conta Mercado Pago (${meData.nickname || meData.email})!`
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  const auth = await requireSupabaseUser(req, res);
  if (!auth) return;

  const paymentId = queryId || req.query?.id || req.body?.paymentId || req.body?.id;

  if (!paymentId) {
    return res.status(400).json({ error: 'ID do pagamento não informado.' });
  }

  try {
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await mpRes.json();

    if (!mpRes.ok) {
      return res.status(mpRes.status).json({
        success: false,
        status: 'pending',
        error: data.message || 'Erro ao consultar pagamento no Mercado Pago.'
      });
    }

    return res.status(200).json({
      success: true,
      paymentId: data.id,
      status: data.status, // "approved" | "pending" | "in_process" | "rejected" | "cancelled"
      isApproved: data.status === 'approved',
      dateApproved: data.date_approved,
      amount: data.transaction_amount,
      externalReference: data.external_reference,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      status: 'pending',
      error: err.message || 'Erro interno ao consultar pagamento.'
    });
  }
}
