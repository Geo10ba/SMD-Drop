/**
 * Utilitários para edição e validação de preços decimais em campos controlados PT-BR/EN.
 * Mantém separadores decimais (, ou .) intactos durante a digitação e converte apenas no blur/save.
 */

const MAX_REASONABLE_PRICE = 50000;

/**
 * Filtra caracteres inválidos durante a digitação preservando no máximo um separador decimal.
 * Ex: "25,49" -> "25,49"; "25," -> "25,"; "1.250,49" -> "1.250,49".
 */
export function sanitizeDecimalTyping(rawValue) {
  if (rawValue === undefined || rawValue === null) return '';
  let str = String(rawValue).replace(/[^\d.,]/g, '');

  // Se houver tanto ponto quanto vírgula, assume pontos como milhar e mantém vírgula decimal
  if (str.includes(',') && str.includes('.')) {
    const firstComma = str.indexOf(',');
    const digitsOnly = str.replace(/\./g, '');
    const parts = digitsOnly.split(',');
    return parts.length > 1 ? `${parts[0]},${parts.slice(1).join('').slice(0, 2)}` : digitsOnly;
  }

  const sep = str.includes(',') ? ',' : (str.includes('.') ? '.' : null);
  if (!sep) return str;

  const idx = str.indexOf(sep);
  const intPart = str.slice(0, idx);
  const decPart = str.slice(idx + 1).replace(/[.,]/g, '').slice(0, 2);
  return `${intPart}${sep}${decPart}`;
}

/**
 * Converte string ou número com vírgula/ponto para Number válido.
 */
export function parseDecimalInput(val, fallback = 0) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;

  let cleaned = String(val).replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!cleaned) return fallback;

  if (cleaned.includes(',') && cleaned.includes('.')) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else {
    cleaned = cleaned.replace(',', '.');
  }

  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : fallback;
}

/**
 * Valida preços base e variações antes de salvar no banco para evitar milhares acidentais ou valores negativos.
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateProductPrices({ wholesalePrice, suggestedRetailPrice, variations = [] }) {
  const baseWholesale = parseDecimalInput(wholesalePrice, NaN);
  const baseRetail = parseDecimalInput(suggestedRetailPrice, NaN);

  if (!Number.isFinite(baseWholesale) || baseWholesale < 0 || !Number.isFinite(baseRetail) || baseRetail < 0) {
    return { valid: false, error: 'Informe preços numéricos válidos (use vírgula ou ponto para centavos).' };
  }

  if (baseWholesale > MAX_REASONABLE_PRICE || baseRetail > MAX_REASONABLE_PRICE) {
    return {
      valid: false,
      error: `Preço acima do limite operacional (R$ ${MAX_REASONABLE_PRICE.toLocaleString('pt-BR')}). Verifique o separador decimal.`
    };
  }

  for (const v of Array.isArray(variations) ? variations : []) {
    const vW = parseDecimalInput(v?.wholesalePrice, 0);
    const vR = parseDecimalInput(v?.price, 0);
    if (!Number.isFinite(vW) || vW < 0 || !Number.isFinite(vR) || vR < 0) {
      return { valid: false, error: `Preço inválido na variação "${v?.name || 'Padrão'}".` };
    }
    if (vW > MAX_REASONABLE_PRICE || vR > MAX_REASONABLE_PRICE) {
      return {
        valid: false,
        error: `Preço muito alto na variação "${v?.name || 'Padrão'}". Verifique se a vírgula decimal foi digitada corretamente.`
      };
    }
  }

  return { valid: true };
}
