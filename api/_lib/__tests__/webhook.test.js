import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { verifyMercadoPagoSignature } from '../../mercadopago/webhook.js';
import { detectSafeFileSignature } from '../../storage/upload-image.js';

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
});
