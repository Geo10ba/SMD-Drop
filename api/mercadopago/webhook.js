import crypto from 'node:crypto';
import { getSupabaseServerConfig } from '../_lib/auth.js';

/**
 * Vercel Serverless Function: Webhook do Mercado Pago
 * Recebe notificações automáticas de pagamentos e atualiza o status do pedido
 * para "em_producao" no Supabase automaticamente.
 */

export function verifyMercadoPagoSignature(req, paymentId) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return false;

  const xSignature = req.headers?.['x-signature'];
  const xRequestId = req.headers?.['x-request-id'];
  if (!xSignature || !xRequestId || !paymentId) return false;

  const parts = Object.fromEntries(
    String(xSignature)
      .split(',')
      .map((part) => part.split('=').map((s) => s.trim()))
      .filter((pair) => pair.length === 2)
  );
  if (!parts.ts || !parts.v1) return false;

  const manifest = `id:${paymentId};request-id:${xRequestId};ts:${parts.ts};`;
  const hmacBuf = Buffer.from(crypto.createHmac('sha256', secret).update(manifest).digest('hex'), 'utf8');
  const sigBuf = Buffer.from(String(parts.v1), 'utf8');
  if (hmacBuf.length !== sigBuf.length) return false;

  return crypto.timingSafeEqual(hmacBuf, sigBuf);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
  const { url: supabaseUrl, serviceRoleKey: supabaseKey } = getSupabaseServerConfig();

  try {
    // Segredo de webhook é obrigatório; rejeita qualquer chamada se não estiver configurado ou sem assinatura válida
    if (!process.env.MERCADOPAGO_WEBHOOK_SECRET) {
      return res.status(500).json({ error: 'MERCADOPAGO_WEBHOOK_SECRET não configurado no servidor.' });
    }

    // Obter ID do pagamento notificado
    const paymentId = req.query?.['data.id'] || req.query?.id || req.body?.data?.id || req.body?.id;
    const topic = req.query?.type || req.query?.topic || req.body?.type || req.body?.action;

    if (!verifyMercadoPagoSignature(req, paymentId)) {
      return res.status(401).json({ error: 'Assinatura do webhook Mercado Pago inválida.' });
    }

    if (!paymentId || (topic && !topic.includes('payment'))) {
      // Retorna 200 para eventos autenticados não relacionados a pagamento
      return res.status(200).json({ received: true, ignored: true });
    }

    if (!accessToken) {
      console.warn('[Mercado Pago Webhook]: MERCADOPAGO_ACCESS_TOKEN não configurado.');
      return res.status(200).json({ received: true, warning: 'No access token' });
    }

    // Consultar dados do pagamento no Mercado Pago
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!mpRes.ok) {
      console.warn(`[Mercado Pago Webhook] Erro ao consultar pagamento ${paymentId}: ${mpRes.statusText}`);
      return res.status(200).json({ received: true, error: 'Could not fetch payment' });
    }

    const payment = await mpRes.json();
    const status = payment.status; // 'approved', 'pending', 'rejected', etc.
    const externalRef = payment.external_reference; // ex: 'ORD-1234' ou 'order-123'

    // Se o pagamento foi aprovado, atualizar pedido ou creditar carteira no Supabase
    if (status === 'approved' && externalRef && supabaseUrl && supabaseKey) {
      if (externalRef.startsWith('REC-') || externalRef.startsWith('WALLET-')) {
        const resellerEmail = payment.metadata?.reseller_email || payment.payer?.email || '';
        const amount = Number(payment.transaction_amount || 0);
        if (resellerEmail && amount > 0) {
          await fetch(`${supabaseUrl}/rest/v1/rpc/credit_reseller_wallet`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify({
              p_email: resellerEmail,
              p_amount: amount,
              p_description: `Recarga PIX Mercado Pago #${paymentId}`,
              p_txid: String(paymentId),
            }),
          });
        }
      } else {
        const orderId = externalRef.replace('order-', '').replace('ORD-MP-', 'ORD-');
        const paidAmount = Number(payment.transaction_amount || 0);

        const orderLookupRes = await fetch(
          `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,total,payment_status`,
          {
            headers: {
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`,
            },
          }
        );

        const existingOrders = orderLookupRes.ok ? await orderLookupRes.json() : [];
        const existingOrder = Array.isArray(existingOrders) ? existingOrders[0] : null;
        if (!existingOrder) {
          console.warn(`[Mercado Pago Webhook] Pedido ${orderId} não encontrado no Supabase.`);
          return res.status(200).json({ received: true, warning: 'Order not found' });
        }

        if (paidAmount + 0.05 < Number(existingOrder.total || 0)) {
          console.warn(
            `[Mercado Pago Webhook] Valor divergente para ${orderId}: pago=${paidAmount}, esperado=${existingOrder.total}`
          );
          return res.status(400).json({ error: 'Valor pago inferior ao total do pedido.' });
        }

        const updateRes = await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            status: 'em_producao',
            payment_status: 'paid',
            paid_at: payment.date_approved || new Date().toISOString(),
          }),
        });

        console.log(`[Mercado Pago Webhook] Pedido ${orderId} atualizado para 'em_producao'. HTTP: ${updateRes.status}`);
      }

      // Notificar aprovação automática no Telegram (@smddropbot)
      const telegramToken = process.env.TELEGRAM_BOT_TOKEN || '';
      const telegramChatId = process.env.TELEGRAM_CHAT_ID || '';
      if (telegramToken && telegramChatId) {
        try {
          const valor = Number(payment.transaction_amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
          const textMsg = `✅ <b>PAGAMENTO PIX MERCADO PAGO CONFIRMADO!</b>\n\n📦 <b>Referência:</b> <code>${externalRef}</code>\n💵 <b>Valor Pago:</b> ${valor}\n🔖 <b>ID Transação:</b> <code>${paymentId}</code>\n🕒 <b>Horário:</b> ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`;

          await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: telegramChatId,
              text: textMsg,
              parse_mode: 'HTML'
            })
          });
        } catch (tgErr) {
          console.warn('[Mercado Pago Webhook Telegram Warning]:', tgErr.message);
        }
      }
    }

    return res.status(200).json({ received: true, status, paymentId });
  } catch (err) {
    console.error('[Mercado Pago Webhook Error]:', err);
    return res.status(200).json({ received: true, error: err.message });
  }
}
