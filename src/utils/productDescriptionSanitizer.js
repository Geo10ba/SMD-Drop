/**
 * Sanitiza descrições de produtos para garantir que anúncios físicos da fábrica
 * nunca exibam textos copiados de arquivos digitais/download (ex.: LightBurn, STL, Etsy).
 */

const DIGITAL_PRODUCT_PATTERNS = [
  /este é um produto digital/i,
  /this is a digital product/i,
  /nenhum item físico será enviado/i,
  /no physical item/i,
  /somente download/i,
  /download imediato/i,
  /instant download/i,
  /inclui o arquivo original do lightburn/i,
  /arquivos?\s+(?:em\s+)?(?:svg|dxf|lbrn2|ai|eps|stl)\b/i
];

export function isDigitalOnlyDescription(text) {
  if (!text || typeof text !== 'string') return false;
  return DIGITAL_PRODUCT_PATTERNS.some((rx) => rx.test(text));
}

/**
 * Remove menções a entrega digital/somente download e substitui por descrição fabril física quando necessário.
 */
export function sanitizePhysicalProductDescription(description, productTitle = 'Produto Personalizado') {
  const clean = typeof description === 'string' ? description.trim() : '';
  if (!clean) return '';

  if (!isDigitalOnlyDescription(clean)) {
    return clean;
  }

  const lines = clean
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !DIGITAL_PRODUCT_PATTERNS.some((rx) => rx.test(line)));

  if (lines.length >= 2) {
    return lines.join('\n');
  }

  const safeTitle = String(productTitle || 'Produto Personalizado').trim();
  return [
    `${safeTitle} — Produto Físico Fabricado Sob Demanda com Corte a Laser de Alta Precisão.`,
    '',
    '• Fabricação própria pela SMD Drop com acabamento limpo e conferência dimensional.',
    '• Produto físico pronto para envio ao seu cliente final (não é arquivo digital).',
    '• Embalagem neutra reforçada para dropshipping em Mercado Livre, Shopee, Amazon e venda direta.'
  ].join('\n');
}
