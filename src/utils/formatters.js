/**
 * Utilitários compartilhados de formatação pt-BR, pluralização e exibição fabril.
 */

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBRL(value) {
  const num = Number(value);
  return brlFormatter.format(Number.isFinite(num) ? num : 0);
}

export function pluralize(count, singular, plural) {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? singular : plural}`;
}

export function formatFactoryStock(product) {
  if (!product) return 'Sob encomenda';
  if (product.pricingType === 'custom_m2') return 'Corte sob medida';
  const stock = Number(product.factoryStock ?? 0);
  const leadDays = Number(product.leadTimeDays ?? 3);
  if (!Number.isFinite(stock) || stock <= 0 || stock >= 500) {
    return `Sob encomenda (${leadDays}d úteis)`;
  }
  return `${stock} un`;
}

export function isPlaceholderContact(value) {
  if (!value || typeof value !== 'string') return true;
  const v = value.trim().toLowerCase();
  if (!v) return true;
  return (
    v.includes('98765-4321') ||
    v.includes('99999-8888') ||
    v.includes('99999-9999') ||
    v.includes('rua fabril do acrílico') ||
    v.includes('av. industrial fabril') ||
    v.includes('contato@smddrop.com.br') ||
    v.includes('instagram.com/smddrop') ||
    v.includes('facebook.com/smddrop') ||
    v.includes('youtube.com/@smddrop') ||
    v.includes('wa.me/5511987654321')
  );
}
