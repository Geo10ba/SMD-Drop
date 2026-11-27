/**
 * productTitleOptimizer.js
 * Utilitário de detecção, higienização e otimização de títulos de produtos com IA.
 * Remove sufixos de plataformas (Etsy, Shopee, Mercado Livre), limpa excesso de tags e pontuações,
 * corrige acentuação e formata títulos comerciais limpos e atrativos.
 */

// Padrões de plataformas externas e marketplaces
export const PLATFORM_SUFFIX_REGEX = /\s*[-–|•:]\s*(Etsy\s*Brasil|Etsy|Shopee|Mercado\s*Livre(\s*Brasil)?|MercadoLivre|Amazon(\.com\.br)?|Elo7|AliExpress|Temu|UpSeller|Magalu|Shein).*$/gi;
export const PLATFORM_WORDS_REGEX = /\b(Etsy\s*Brasil|Etsy|Shopee|Mercado\s*Livre|AliExpress|Temu|Elo7)\b/gi;

// Dicionário de acentuação e correções de termos comuns
export const ACCENT_DICTIONARY = {
  'quebra-cabeca': 'Quebra-Cabeça',
  'quebra cabeca': 'Quebra-Cabeça',
  'quebra cabeça': 'Quebra-Cabeça',
  'familia': 'família',
  'relogio': 'relógio',
  'relogios': 'relógios',
  'decoracao': 'decoração',
  'decorativa': 'decorativa',
  'decorativo': 'decorativo',
  'tabua': 'tábua',
  'trofeu': 'troféu',
  'trofeus': 'troféus',
  'lotus': 'lótus',
  'estatueta': 'estatueta',
  'estatuetas': 'estatuetas',
  'lembranca': 'lembrança',
  'maes': 'mães',
  'avo': 'avô',
  'avos': 'avós',
  'cristao': 'cristão',
  'oracao': 'oração',
  'estetica': 'estética',
  'numero': 'número',
  'acrilico': 'acrílico',
  'luminaria': 'luminária',
  'peca': 'peça',
  'pecas': 'peças',
  'organico': 'orgânico',
  'madeira': 'madeira'
};

// Conectores que devem permanecer em minúsculas no Title Case
const LOWERCASE_WORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'para', 'com', 'e', 'o', 'a', 'os', 'as', 'por', 'sem', 'no', 'na', 'nos', 'nas']);

/**
 * Converte para Title Case elegante preservando conectores
 */
export function toTitleCase(str = '') {
  if (!str) return '';
  const words = str.split(/\s+/);
  return words.map((w, idx) => {
    const clean = w.toLowerCase().replace(/[^a-z0-9áàâãéêíóôõúç-]/gi, '');
    if (idx > 0 && LOWERCASE_WORDS.has(clean)) {
      return w.toLowerCase();
    }
    // Trata palavras com hífen (ex: Quebra-Cabeça)
    if (w.includes('-')) {
      return w.split('-').map(part => {
        if (!part) return '';
        return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      }).join('-');
    }
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(' ');
}

/**
 * Analisa se um título é irregular e quais os motivos
 */
export function checkIsTitleIrregular(title = '') {
  const safe = (title || '').trim();
  const reasons = [];

  if (!safe) {
    return { isIrregular: true, reasons: ['Título vazio'] };
  }

  // 1. Contém nome de plataforma externa
  if (PLATFORM_SUFFIX_REGEX.test(safe) || PLATFORM_WORDS_REGEX.test(safe)) {
    reasons.push('Contém sufixo de marketplace externo (ex: "Etsy Brasil", "Shopee", "Mercado Livre")');
  }

  // 2. Comprimento excessivo (típico de scraping com keyword stuffing)
  if (safe.length > 70) {
    reasons.push(`Título excessivamente longo (${safe.length} caracteres), contendo repetição de palavras-chave`);
  }

  // 3. Excesso de vírgulas (listagem de tags no título)
  const commaCount = (safe.match(/,/g) || []).length;
  if (commaCount >= 2) {
    reasons.push('Contém acúmulo de tags separadas por vírgula');
  }

  // 4. Espaços múltiplos, pontuação duplicada ou espaços no início/fim
  if (/\s{2,}/.test(title) || /^[ \t\r\n]+|[ \t\r\n]+$/.test(title) || title !== safe) {
    reasons.push('Contém espaços duplicados ou mal formatados');
  }

  // 5. Spam de palavras soltas no final (ex: "presente decoração sala quarto")
  if (/(presente|decoração|sala|quarto|natal|lembrança)\s+(decoração|sala|quarto|presente)/i.test(safe)) {
    reasons.push('Contém repetição desconexa de palavras no final');
  }

  // 6. Título em caixa alta total ou minúscula total
  if (safe.length > 6 && safe === safe.toUpperCase() && /[A-Z]/.test(safe)) {
    reasons.push('Título em CAIXA ALTA total');
  } else if (safe.length > 6 && safe === safe.toLowerCase() && /[a-z]/.test(safe)) {
    reasons.push('Título todo em minúsculo');
  }

  // 7. Título muito genérico / monossílabo (ex: "Placa", "Letreiro")
  if (safe.split(/\s+/).length <= 1 && safe.length < 12) {
    reasons.push('Título excessivamente curto ou genérico');
  }

  // 8. Padrão estranho de tradução automática (ex: "de de de", "relógio de parede 2d 1")
  if (/\b(de\s+de|em\s+em|1\s+relógio|relógio\s+de\s+anel)\b/i.test(safe)) {
    reasons.push('Padrão quebrado de tradução automática');
  }

  return {
    isIrregular: reasons.length > 0,
    reasons,
    originalTitle: safe
  };
}

/**
 * Limpa e otimiza deterministicamente o título de um produto
 */
export function cleanProductTitle(rawTitle = '', category = '') {
  if (!rawTitle) return '';
  let title = rawTitle.trim();

  // 1. Remove sufixos de plataformas externas
  title = title.replace(PLATFORM_SUFFIX_REGEX, '');
  title = title.replace(PLATFORM_WORDS_REGEX, '');

  // 2. Trata títulos que têm múltiplas partes separadas por vírgula (keyword stuffing)
  // Ex: "Quebra-cabeça personalizado de madeira com familia de elefantes, enfeite decorativo para casa..."
  if (title.includes(',')) {
    const parts = title.split(',').map(p => p.trim()).filter(Boolean);
    const mainPart = parts[0] || '';
    
    // Se a primeira parte já tiver tamanho suficiente (> 25 caracteres), ela costuma ser o produto real
    if (mainPart.length >= 25) {
      title = mainPart;
      // Se houver personalização mencionada nas outras partes e não na primeira, adiciona
      const otherPartsText = parts.slice(1).join(' ').toLowerCase();
      if (otherPartsText.includes('personalizad') && !mainPart.toLowerCase().includes('personalizad')) {
        title += ' Personalizado';
      }
    } else if (parts.length > 1) {
      // Junta as 2 primeiras partes se a primeira for muito curta (ex: "Quebra-Cabeça, Família de Ursos")
      title = `${parts[0]} ${parts[1]}`;
    }
  }

  // 3. Remove caudas soltas de busca como "presente decoração sala quarto" ou "presente para o Dia das Mães"
  title = title.replace(/\s*presente\s+(para\s+o\s+)?(dia\s+das\s+mães|natal|pais\s+e\s+avós).*$/gi, '');
  title = title.replace(/\s*enfeite\s+decorativo\s+para\s+casa.*$/gi, '');
  title = title.replace(/\s*estatuetas?\s+de\s+madeira.*$/gi, '');
  title = title.replace(/\s*lembrança\s+de\s+família.*$/gi, '');
  title = title.replace(/\s*presente\s+decoração\s+sala\s+quarto.*$/gi, '');
  title = title.replace(/\bpersonalizado\s+de\s+madeira\s+com\s+fam[ií]lia\s+de\s+/gi, 'Família de ');
  title = title.replace(/\bpersonalizado\s+de\s+madeira\s+com\s+/gi, 'em Madeira ');
  title = title.replace(/\bpersonalizado\s+com\s+a\s+imagem\s+da\s+/gi, '');
  title = title.replace(/\bcom\s+a\s+imagem\s+da\s+/gi, '');
  title = title.replace(/\bformato\s+orgânico\s+amadeirado\s+e\s+branco\b/gi, 'Orgânico com Suporte');

  // 4. Limpeza de prefixos ou números soltos de importação (ex: "1 relógio de parede...")
  title = title.replace(/^1\s+(relógio|placa|quadro)\b/gi, '$1');

  // 5. Remove palavras duplicadas consecutivas (ex: "de de", "para para")
  title = title.replace(/\b(de|em|com|para|o|a)\s+\1\b/gi, '$1');

  // 6. Normalização de termos específicos com acentuação
  let words = title.split(/\s+/).map(w => {
    const cleanKey = w.toLowerCase().replace(/[^a-z0-9áàâãéêíóôõúç-]/gi, '');
    if (ACCENT_DICTIONARY[cleanKey]) {
      return ACCENT_DICTIONARY[cleanKey];
    }
    return w;
  });
  title = words.join(' ');

  // 7. Correções pontuais de casos clássicos de comunicação visual
  title = title
    .replace(/quebra[\s-]cabeca/gi, 'Quebra-Cabeça')
    .replace(/quebra[\s-]cabeça/gi, 'Quebra-Cabeça')
    .replace(/\bfamilia\b/gi, 'Família')
    .replace(/\bdecoracao\b/gi, 'Decoração')
    .replace(/\brelogio\b/gi, 'Relógio')
    .replace(/\brelogios\b/gi, 'Relógios')
    .replace(/\btabua\b/gi, 'Tábua')
    .replace(/\btrofeu\b/gi, 'Troféu')
    .replace(/\btrofeus\b/gi, 'Troféus')
    .replace(/\bacrilico\b/gi, 'Acrílico')
    .replace(/\bluminaria\b/gi, 'Luminária')
    .replace(/\bnumero\b/gi, 'Número')
    .replace(/\bqr[\s-]code\b/gi, 'QR Code')
    .replace(/\bmdf\b/gi, 'MDF')
    .replace(/\bled\b/gi, 'LED')
    .replace(/\b3d\b/gi, '3D')
    .replace(/\b2d\b/gi, '2D');

  // 8. Se o título for apenas 1 palavra, enriquece com a categoria
  if (title.trim().toLowerCase() === 'placa') {
    title = 'Placa Decorativa Personalizada em MDF';
  } else if (title.trim().toLowerCase() === 'letreiro') {
    title = 'Letreiro Personalizado em Acrílico e MDF';
  } else if (title.trim().toLowerCase() === 'nome decorativo' || title.trim().toLowerCase() === 'nomes decorativos') {
    title = 'Nome Decorativo 3D Personalizado em MDF';
  }

  // 9. Remove pontuações estranhas nas bordas
  title = title.replace(/^[-–|•.,:;\s]+|[-–|•.,:;\s]+$/g, '').trim();

  // 10. Formata para Title Case inteligente
  title = toTitleCase(title);

  // 11. Garante que siglas fiquem em caixa alta correta
  title = title
    .replace(/\bMdf\b/g, 'MDF')
    .replace(/\bLed\b/g, 'LED')
    .replace(/\b3d\b/g, '3D')
    .replace(/\b2d\b/g, '2D')
    .replace(/\bQr Code\b/g, 'QR Code')
    .replace(/\bNf\b/g, 'NF')
    .replace(/\bAa\b/g, 'AA');

  // 12. Se passar de 70 caracteres, encurta de forma inteligente sem cortar palavras
  if (title.length > 70) {
    const truncated = title.substring(0, 70);
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 40) {
      title = truncated.substring(0, lastSpace).trim();
    } else {
      title = truncated.trim();
    }
  }

  // Remove preposições, conectores ou substantivos órfãos pendurados no final
  title = title.replace(/\s+(de|da|do|das|dos|com|em|para|e|a|o|formato|design)$/gi, '').trim();

  return title;
}

/**
 * Varre uma lista de produtos e retorna os irregulares com suas correções sugeridas
 */
export function auditAndProposeProductTitles(products = []) {
  if (!Array.isArray(products)) return [];

  const results = [];

  for (const prod of products) {
    if (!prod || !prod.title) continue;
    const audit = checkIsTitleIrregular(prod.title);
    if (audit.isIrregular) {
      const suggested = cleanProductTitle(prod.title, prod.category);
      // Só adiciona se o título sugerido for diferente do atual
      if (suggested && suggested !== prod.title) {
        results.push({
          product: prod,
          productId: prod.id,
          currentTitle: prod.title,
          suggestedTitle: suggested,
          reasons: audit.reasons,
          image: prod.image || (Array.isArray(prod.images) ? prod.images[0] : null),
          category: prod.category || 'Geral'
        });
      }
    }
  }

  return results;
}
