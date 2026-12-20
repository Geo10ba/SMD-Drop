import crypto from 'node:crypto';
import { getSupabaseServerConfig } from '../_lib/auth.js';

/**
 * Vercel Serverless Function: Webhook do Banco Inter PIX v2
 * Requer BANCO_INTER_WEBHOOK_SECRET obrigatório (rejeita qualquer payload sem assinatura válida).
 */

function timingSafeCompare(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyBancoInterWebhookSignature(req) {
  const secret = process.env.BANCO_INTER_WEBHOOK_SECRET;
  if (!secret) return false;

  const sigHeader =
    req.headers?.['x-inter-signature'] ||
    req.headers?.['x-webhook-signature'] ||
    req.headers?.['x-hub-signature-256'];

  if (sigHeader) {
    const cleanSig = String(sigHeader).replace(/^sha256=/i, '').trim().toLowerCase();
    const rawPayload =
      typeof req.rawBody === 'string'
        ? req.rawBody
        : typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body || {});
    const expectedHmac = crypto
      .createHmac('sha256', secret)
      .update(rawPayload)
      .digest('hex')
      .toLowerCase();

    return timingSafeCompare(expectedHmac, cleanSig);
  }

  const tokenHeader = req.headers?.['x-webhook-secret'] || '';
  if (tokenHeader) {
    return timingSafeCompare(secret, String(tokenHeader).trim());
  }

  const authHeader = req.headers?.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return timingSafeCompare(secret, authHeader.slice(7).trim());
  }

  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  if (!process.env.BANCO_INTER_WEBHOOK_SECRET) {
    return res.status(500).json({ error: 'BANCO_INTER_WEBHOOK_SECRET não configurado no servidor.' });
  }

  if (!verifyBancoInterWebhookSignature(req)) {
    return res.status(401).json({ error: 'Assinatura do webhook Banco Inter inválida.' });
  }

  const { url: supabaseUrl, serviceRoleKey: supabaseKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Supabase não configurado no servidor.' });
  }

  try {
    const pixList = Array.isArray(req.body?.pix)
      ? req.body.pix
      : req.body?.txid
        ? [req.body]
        : [];

    if (pixList.length === 0) {
      return res.status(200).json({ received: true, processed: 0 });
    }

    let processed = 0;

    for (const item of pixList) {
      const txid = String(item?.txid || '').trim();
      const amount = Number(item?.valor || item?.amount || 0);
      const status = String(item?.status || 'CONCLUIDA').toUpperCase();
      if (!txid || amount <= 0) continue;
      if (status !== 'CONCLUIDA' && status !== 'RECEBIDA') continue;

      const orderLookup = await fetch(
        `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(txid)}&select=id,total,payment_status`,
        {
          headers: {
            apikey: serviceRoleKeyHeader(supabaseKey),
            Authorization: `Bearer ${supabaseKey}`
          }
        }
      );

      const orders = orderLookup.ok ? await orderLookup.json() : [];
      const order = Array.isArray(orders) ? orders[0] : null;

      if (order) {
        if (order.payment_status === 'paid') {
          processed += 1;
          continue;
        }
        const expectedTotal = Number(order.total || 0);
        if (amount + 0.01 < expectedTotal) {
          console.warn(`[Banco Inter Webhook] Valor divergente para ${txid}: pago=${amount}, esperado=${expectedTotal}`);
          continue;
        }

        await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(order.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            Prefer: 'return=minimal'
          },
          body: JSON.stringify({
            status: 'pagamento_confirmado',
            payment_status: 'paid',
            paid_at: new Date().toISOString()
          })
        });
        processed += 1;
        continue;
      }

      const resellerEmail = String(item?.infoAdicional?.email || item?.pagador?.email || '').trim().toLowerCase();
      if (resellerEmail) {
        await fetch(`${supabaseUrl}/rest/v1/rpc/credit_reseller_wallet`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`
          },
          body: JSON.stringify({
            p_email: resellerEmail,
            p_amount: amount,
            p_description: `Recarga PIX Banco Inter #${txid}`,
            p_txid: txid
          })
        });
        processed += 1;
      }
    }

    return res.status(200).json({ received: true, processed });
  } catch (err) {
    console.error('[Banco Inter Webhook Error]:', err);
    return res.status(500).json({ error: 'Erro ao processar webhook Banco Inter.' });
  }
}

function serviceRoleKeyHeader(key) {
  return key;
}
