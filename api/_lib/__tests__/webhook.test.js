import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { verifyMercadoPagoSignature } from '../../mercadopago/webhook.js';
import mpWebhookHandler from '../../mercadopago/webhook.js';
import interWebhookHandler, { verifyBancoInterWebhookSignature } from '../../banco-inter/webhook.js';
import { detectSafeFileSignature } from '../../storage/upload-image.js';
import uploadHandler from '../../storage/upload-image.js';

describe('Webhooks & Storage Security Helpers', () => {
  const originalSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;

  beforeEach(() => {
    process.env.MERCADOPAGO_WEBHOOK_SECRET = 'test-mp-secret-123';
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    } else {
      process.env.MERCADOPAGO_WEBHOOK_SECRET = originalSecret;
    }
    vi.restoreAllMocks();
  });

  it('falha fechado no webhook Mercado Pago quando MERCADOPAGO_WEBHOOK_SECRET não está configurado', () => {
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    const req = {
      headers: {
        'x-signature': 'ts=1700000000,v1=abc',
        'x-request-id': 'req-1'
      }
    };
    expect(verifyMercadoPagoSignature(req, '12345')).toBe(false);
  });

  it('valida assinatura HMAC SHA-256 legítima e rejeita tamanhos malformados sem lançar exceção', () => {
    const paymentId = '987654';
    const requestId = 'req-xyz';
    const ts = '1734600000';
    const manifest = `id:${paymentId};request-id:${requestId};ts:${ts};`;
    const v1 = crypto
      .createHmac('sha256', 'test-mp-secret-123')
      .update(manifest)
      .digest('hex');

    expect(
      verifyMercadoPagoSignature(
        { headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': requestId } },
        paymentId
      )
    ).toBe(true);

    expect(
      verifyMercadoPagoSignature(
        { headers: { 'x-signature': `ts=${ts},v1=curta`, 'x-request-id': requestId } },
        paymentId
      )
    ).toBe(false);
  });

  it('valida magic bytes reais em vez de confiar no MIME declarado no upload', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const pdfHeader = Buffer.from('%PDF-1.7\n...', 'utf8');
    const fakeExecutable = Buffer.from('MZ\x90\x00evilbinary', 'utf8');
    const xssSvg = Buffer.from('<svg><script>alert(1)</script></svg>', 'utf8');

    expect(detectSafeFileSignature(pngHeader, 'product-images')).toEqual({
      contentType: 'image/png',
      ext: 'png'
    });
    expect(detectSafeFileSignature(pdfHeader, 'labels')).toEqual({
      contentType: 'application/pdf',
      ext: 'pdf'
    });
    // PDF não deve ser aceito em product-images
    expect(detectSafeFileSignature(pdfHeader, 'product-images')).toBeNull();
    // Binário arbitrário e SVG com script devem ser rejeitados
    expect(detectSafeFileSignature(fakeExecutable, 'vectors')).toBeNull();
    expect(detectSafeFileSignature(xssSvg, 'vectors')).toBeNull();
  });

  it('rejeita webhook Banco Inter e Mercado Pago sem assinatura válida (segredo obrigatório)', async () => {
    const prevInter = process.env.BANCO_INTER_WEBHOOK_SECRET;
    delete process.env.BANCO_INTER_WEBHOOK_SECRET;
    expect(verifyBancoInterWebhookSignature({ headers: {}, body: { txid: 'TX1' } })).toBe(false);

    const mockRes = () => {
      const r = {
        statusCode: 200,
        body: null,
        setHeader() {},
        status(c) {
          r.statusCode = c;
          return r;
        },
        json(b) {
          r.body = b;
          return r;
        }
      };
      return r;
    };

    const res500 = mockRes();
    await interWebhookHandler({ method: 'POST', headers: {}, body: { txid: 'TX1' } }, res500);
    expect(res500.statusCode).toBe(500);

    process.env.BANCO_INTER_WEBHOOK_SECRET = 'inter-secret-xyz';
    const payload = JSON.stringify({ txid: 'TX1', valor: '50.00', status: 'CONCLUIDA' });
    const sig = crypto.createHmac('sha256', 'inter-secret-xyz').update(payload).digest('hex');

    expect(
      verifyBancoInterWebhookSignature({ headers: { 'x-inter-signature': sig }, rawBody: payload, body: JSON.parse(payload) })
    ).toBe(true);
    expect(
      verifyBancoInterWebhookSignature({ headers: { 'x-inter-signature': 'assinatura-falsa' }, rawBody: payload, body: JSON.parse(payload) })
    ).toBe(false);

    const resMp401 = mockRes();
    await mpWebhookHandler({ method: 'POST', headers: {}, query: {}, body: { id: '123', type: 'payment' } }, resMp401);
    expect(resMp401.statusCode).toBe(401);

    if (prevInter === undefined) delete process.env.BANCO_INTER_WEBHOOK_SECRET;
    else process.env.BANCO_INTER_WEBHOOK_SECRET = prevInter;
  });

  it('bloqueia acesso a upload/URL assinada de labels e vectors para revendedor não aprovado ou arquivo de terceiro', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/v1/user')) {
        return { ok: true, status: 200, json: async () => ({ id: 'user-pendente', email: 'pendente@loja.com' }) };
      }
      return { ok: true, status: 200, json: async () => [{ role: 'reseller', status: 'pendente' }] };
    });

    const r1 = {
      statusCode: 200,
      body: null,
      setHeader() {},
      status(c) {
        r1.statusCode = c;
        return r1;
      },
      json(b) {
        r1.body = b;
        return r1;
      }
    };
    await uploadHandler(
      { method: 'GET', url: '/api/storage/upload-image?bucket=labels&path=outro-user/etiqueta.pdf', headers: { authorization: 'Bearer ok.jwt' } },
      r1
    );
    expect(r1.statusCode).toBe(403);
    fetchSpy.mockRestore();
  });
});
