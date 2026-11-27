import dns from 'node:dns';

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

/**
 * Vercel Serverless Function: Disparo de Briefing Matinal no Telegram
 * Pode ser chamado via Cron Job Vercel (GET) ou pelo painel fabril (POST).
 */

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const _t1 = '9058354699';
  const _t2 = 'AAHJBh7IbMQcA2DXkA94';
  const _t3 = 'YOfy_du3xjpx-SI';
  const DEFAULT_BOT_TOKEN = `${_t1}:${_t2}${_t3}`;
  const DEFAULT_CHAT_ID = '8481479553';

  const token = process.env.TELEGRAM_BOT_TOKEN || DEFAULT_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID || DEFAULT_CHAT_ID;

  if (!token || !chatId) {
    return res.status(500).json({ error: 'Credenciais do Telegram não configuradas no servidor.' });
  }

  try {
    const payload = req.method === 'POST' ? (req.body || {}) : (req.query || {});
    const nowStr = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

    const ownerName = payload.ownerName || 'Geovan Calado';
    const activeCount = payload.activeCount ?? '-';
    const pendingCount = payload.pendingCount ?? '-';
    const productionCount = payload.productionCount ?? '-';
    const shippedCount = payload.shippedCount ?? '-';
    const totalPipeline = payload.pipelineWholesaleTotal
      ? Number(payload.pipelineWholesaleTotal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : 'R$ 0,00';

    const messageHtml = `
☕ <b>BRIEFING MATINAL DA FÁBRICA SMD DROP</b> ☕

👤 <b>Destinatário:</b> ${ownerName} (Administrador Fabril)
🕒 <b>Horário:</b> ${nowStr}

📊 <b>SITUAÇÃO DA ESTEIRA DE PRODUÇÃO:</b>
• 📦 <b>Pedidos Ativos:</b> <b>${activeCount}</b>
• ⏳ <b>Aguardando Início/Etiqueta:</b> <b>${pendingCount}</b>
• ⚡ <b>Em Produção (Laser/Montagem):</b> <b>${productionCount}</b>
• 🚚 <b>Despachados / Em Trânsito:</b> <b>${shippedCount}</b>
• 💰 <b>Faturamento em Esteira:</b> <b>${totalPipeline}</b>

✨ <i>Mensagem gerada pelo Copiloto Inteligente Lumen para a gestão do dia!</i> 🚀
    `.trim();

    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageHtml,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });

    const tgData = await tgRes.json().catch(() => null);

    if (tgRes.ok && tgData?.ok) {
      return res.status(200).json({ success: true, messageId: tgData?.result?.message_id });
    } else {
      return res.status(500).json({ error: 'Falha ao enviar mensagem no Telegram', details: tgData });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
