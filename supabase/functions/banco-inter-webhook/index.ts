// Supabase Edge Function: Webhook Receiver para API Pix Banco Inter PJ
// Endpoint: https://<SEU-PROJETO>.supabase.co/functions/v1/banco-inter-webhook
// Quando o cliente paga no Banco Inter, o Inter envia um POST para cá em ~1 segundo.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Tratamento de preflight CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const webhookSecret = Deno.env.get("BANCO_INTER_WEBHOOK_SECRET");
    if (!webhookSecret) {
      return new Response(JSON.stringify({ error: "BANCO_INTER_WEBHOOK_SECRET não configurado no servidor." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const providedSecret = req.headers.get("x-webhook-secret") || "";
    const sameLength = providedSecret.length === webhookSecret.length;
    let diff = sameLength ? 0 : 1;
    if (sameLength) {
      for (let i = 0; i < webhookSecret.length; i++) {
        diff |= providedSecret.charCodeAt(i) ^ webhookSecret.charCodeAt(i);
      }
    }
    if (diff !== 0) {
      return new Response(JSON.stringify({ error: "Não autorizado." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    console.log("⚡ Webhook Banco Inter Recebido:", JSON.stringify(body));

    // Formato do payload Pix Banco Inter:
    // { pix: [ { endToEndId, txid, valor, horario, pagador } ] }
    const pixList = body.pix || (Array.isArray(body) ? body : [body]);

    for (const item of pixList) {
      const txid = String(item.txid || "");
      const valor = parseFloat(item.valor);

      if (!txid || !Number.isFinite(valor) || valor <= 0) continue;

      console.log(`Processando baixa PIX TxID: ${txid} | Valor: R$ ${valor}`);

      // 1. Verificar se é uma Recarga de Carteira e creditar saldo atomicamente via RPC
      if (txid.startsWith("REC")) {
        let resellerEmail = String(item.reseller_email || item.pagador?.email || "").trim();
        if (!resellerEmail && (item.pagador?.cnpj || item.pagador?.cpf)) {
          const cleanDoc = String(item.pagador.cnpj || item.pagador.cpf).replace(/\D/g, "");
          if (cleanDoc) {
            const { data: matchedUsers } = await supabase
              .from("users")
              .select("email, cnpj")
              .limit(100);
            const matched = (matchedUsers || []).find(
              (u) => String(u.cnpj || "").replace(/\D/g, "") === cleanDoc
            );
            if (matched?.email) resellerEmail = matched.email;
          }
        }

        if (resellerEmail) {
          const { error: creditErr } = await supabase.rpc("credit_reseller_wallet", {
            p_email: resellerEmail,
            p_amount: valor,
            p_description: `Recarga PIX Inter PJ #${txid}`,
            p_txid: txid,
          });
          if (creditErr) {
            console.error("Erro ao creditar carteira via Inter webhook:", creditErr);
          }
        } else {
          console.warn(`Recarga Inter ${txid} sem e-mail identificado para crédito automático.`);
        }
      }

      // 2. Verificar se é Pagamento de Pedido (validando total mínimo do pedido)
      if (txid.startsWith("PED") || txid.startsWith("ORD")) {
        const orderId = txid.replace("PED-", "").replace("PED", "ORD-");
        const { data: ord } = await supabase
          .from("orders")
          .select("id, total")
          .eq("id", orderId)
          .maybeSingle();

        if (ord && valor + 0.05 >= Number(ord.total || 0)) {
          await supabase
            .from("orders")
            .update({
              status: "pagamento_confirmado",
              payment_status: "paid",
              paid_at: item.horario || new Date().toISOString(),
            })
            .eq("id", orderId);
        }
      }
    }

    return new Response(JSON.stringify({ status: "success", received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Erro no processamento do webhook Inter:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
