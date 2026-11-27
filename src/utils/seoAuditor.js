/**
 * seoAuditor.js
 * Motor de Auditoria SEO para Títulos e Anúncios de E-commerce (Mercado Livre & Shopee).
 * Pontuação determinística de 0 a 100 com base nas diretrizes oficiais dos algoritmos.
 */

export const CHANNEL_SEO_RULES = {
  mercadolivre: {
    name: 'Mercado Livre',
    maxTitleLength: 60,
    minRecommendedLength: 40,
    idealRange: [48, 60],
    penalizeNoiseWords: true,
    description: 'Algoritmo rigoroso de 60 caracteres. Títulos sem adjetivos subjetivos têm maior relevância.'
  },
  shopee: {
    name: 'Shopee',
    maxTitleLength: 120,
    minRecommendedLength: 50,
    idealRange: [80, 115],
    penalizeNoiseWords: true,
    description: 'Permite títulos longos de até 120 caracteres com palavras-chave de cauda longa e variações.'
  }
};

// Termos vazios que desperdiçam caracteres preciosos e são punidos pelo algoritmo
export const NOISE_WORDS = [
  'lindo', 'linda', 'maravilhoso', 'maravilhosa', 'perfeito', 'perfeita',
  'ótimo', 'otimo', 'ótima', 'otima', 'melhor', 'o melhor', 'top',
  'promoção', 'promocao', 'queima', 'oferta', 'imperdível', 'imperdivel',
  'barato', 'barata', 'original', 'qualidade', 'super'
];

// Palavras de alto valor de conversão em comunicação visual, acrílico, neon e MDF
export const HIGH_VALUE_KEYWORDS = [
  'personalizado', 'personalizada', 'com nome', 'com foto',
  '3d', 'espelhado', 'espelhada', 'acrílico', 'acrilico', 'cast',
  'mdf', 'led', 'neon', 'luminária', 'luminaria', 'placa', 'quadro',
  'decoração', 'decorativo', 'decorativa', 'parede', 'mesa',
  '12v', 'bivolt', 'corte laser', 'luxo', 'artesanal', 'kit'
];

/**
 * Audita um título de anúncio para o canal selecionado.
 * Retorna nota de 0 a 100, diagnósticos e título campeão sugerido.
 */
export function auditListingTitle(title = '', channelKey = 'mercadolivre', category = '') {
  const safeTitle = (title || '').trim();
  const rules = CHANNEL_SEO_RULES[channelKey] || CHANNEL_SEO_RULES.mercadolivre;
  const length = safeTitle.length;

  const detectedNoise = [];
  const detectedHighValue = [];
  const missingSuggestions = [];

  const lowerTitle = safeTitle.toLowerCase();
  const words = lowerTitle.split(/\s+/).map(w => w.replace(/[^a-z0-9áàâãéêíóôõúç]/gi, ''));

  // 1. Verificar palavras vazias / ruído
  for (const noise of NOISE_WORDS) {
    if (words.includes(noise) || lowerTitle.includes(` ${noise} `) || lowerTitle.startsWith(`${noise} `)) {
      detectedNoise.push(noise);
    }
  }

  // 2. Verificar palavras de alto valor
  for (const kw of HIGH_VALUE_KEYWORDS) {
    if (lowerTitle.includes(kw)) {
      detectedHighValue.push(kw);
    }
  }

  // 3. Recomendações de palavras ausentes
  const potentialKws = ['3d', 'personalizado', 'acrílico espelhado', 'corte laser', 'led neon', 'decorativo'];
  for (const p of potentialKws) {
    if (!lowerTitle.includes(p) && !detectedHighValue.includes(p)) {
      missingSuggestions.push(p);
    }
  }

  // 4. Cálculo de Pontuação (0 a 100)
  let score = 0;
  const issues = [];
  const strengths = [];

  // Critério A: Comprimento do Título (até 35 pontos)
  if (length === 0) {
    issues.push('O título está vazio.');
  } else if (length > rules.maxTitleLength) {
    issues.push(`Ultrapassou o limite máximo do ${rules.name} (${length}/${rules.maxTitleLength} caracteres). O marketplace cortará ou reprovará o anúncio.`);
    score += Math.max(5, 30 - (length - rules.maxTitleLength) * 3);
  } else if (length >= rules.idealRange[0] && length <= rules.idealRange[1]) {
    score += 35;
    strengths.push(`Tamanho excelente (${length}/${rules.maxTitleLength} caracteres), aproveitando o espaço do algoritmo.`);
  } else if (length >= rules.minRecommendedLength) {
    score += 25;
    issues.push(`Tamanho aceitável (${length}/${rules.maxTitleLength}), mas ainda restam ${rules.maxTitleLength - length} caracteres para incluir palavras-chave estratégicas.`);
  } else {
    score += 15;
    issues.push(`Título muito curto (${length}/${rules.maxTitleLength} caracteres). Você está perdendo milhares de buscas orgânicas.`);
  }

  // Critério B: Densidade de Palavras-Chave de Busca (até 40 pontos)
  const kwScore = Math.min(40, detectedHighValue.length * 10);
  score += kwScore;
  if (detectedHighValue.length >= 3) {
    strengths.push(`Contém ${detectedHighValue.length} termos de alta busca: "${detectedHighValue.join(', ')}".`);
  } else if (detectedHighValue.length >= 1) {
    issues.push(`Contém apenas ${detectedHighValue.length} termo de alto volume ("${detectedHighValue.join(', ')}"). Sugerimos adicionar mais termos técnicos ou de nicho.`);
  } else {
    issues.push('Não detectamos termos de busca essenciais (ex: "3D", "Personalizado", "Acrílico", "LED").');
  }

  // Critério C: Ausência de Palavras Vazias (até 15 pontos)
  if (detectedNoise.length === 0) {
    score += 15;
    strengths.push('Título limpo e profissional: livre de adjetivos vazios ("lindo", "melhor", "promoção").');
  } else {
    const penalty = detectedNoise.length * 5;
    score += Math.max(0, 15 - penalty);
    issues.push(`Remova termos vazios que desperdiçam caracteres: "${detectedNoise.join(', ')}".`);
  }

  // Critério D: Formatação e Legibilidade (até 10 pontos)
  const isAllUpper = safeTitle.length > 5 && safeTitle === safeTitle.toUpperCase();
  const hasExcessivePunctuation = /[!?;]{2,}/.test(safeTitle);
  if (isAllUpper) {
    issues.push('Evite títulos em CAIXA ALTA (Caps Lock) total. O Mercado Livre e a Shopee rebaixam a relevância.');
  } else if (hasExcessivePunctuation) {
    issues.push('Remova pontuação excessiva (como "!!!" ou "???").');
  } else if (safeTitle.length > 0) {
    score += 10;
    strengths.push('Pontuação e caixa alta bem dosadas.');
  }

  // Arredonda nota final (min 10, max 100 se título preenchido)
  const finalScore = length === 0 ? 0 : Math.min(100, Math.max(10, Math.round(score)));

  // Classificação
  let badgeColor = 'red';
  let badgeLabel = 'Fraco / Precisa de Ajustes';
  if (finalScore >= 85) {
    badgeColor = 'green';
    badgeLabel = 'Excelente / Alta Conversão 🏆';
  } else if (finalScore >= 65) {
    badgeColor = 'yellow';
    badgeLabel = 'Bom / Pode Melhorar ⚡';
  }

  // Gerar Título Campeão Reescrito
  const championTitle = generateChampionTitle({
    originalTitle: safeTitle,
    channelKey,
    detectedNoise,
    detectedHighValue,
    category
  });

  return {
    score: finalScore,
    badgeColor,
    badgeLabel,
    length,
    maxLength: rules.maxTitleLength,
    channelName: rules.name,
    detectedNoise,
    detectedHighValue,
    missingSuggestions: missingSuggestions.slice(0, 4),
    issues,
    strengths,
    championTitle
  };
}

/**
 * Gera uma versão reescrita de alta conversão respeitando o limite rígido do canal.
 */
export function generateChampionTitle({ originalTitle, channelKey, detectedNoise = [], detectedHighValue = [] }) {
  if (!originalTitle) {
    return channelKey === 'mercadolivre'
      ? 'Luminária Acrílico 3D Personalizada Led Neon Bivolt Decoração'
      : 'Luminária Acrílico 3D Personalizada Led Neon Bivolt Decoração Quarto Sala Presente Criativo Corte Laser';
  }

  const maxLen = channelKey === 'mercadolivre' ? 60 : 120;

  // 1. Limpa termos vazios
  let cleaned = originalTitle;
  for (const n of detectedNoise) {
    const reg = new RegExp(`\\b${n}\\b`, 'gi');
    cleaned = cleaned.replace(reg, '');
  }

  // 2. Remove pontuações estranhas e múltiplos espaços
  cleaned = cleaned.replace(/[!?;]{1,}/g, '').replace(/\s{2,}/g, ' ').trim();

  // 3. Adiciona termos de reforço caso sobre espaço
  const boosterKws = ['3D', 'Personalizado', 'Acrílico Nobre', 'Led Neon', 'Corte Laser', 'Bivolt', 'Decoração'];
  for (const kw of boosterKws) {
    const candidate = `${cleaned} ${kw}`;
    if (candidate.length <= maxLen && !cleaned.toLowerCase().includes(kw.toLowerCase())) {
      cleaned = candidate;
    }
  }

  // 4. Se ainda ultrapassar, trunca elegantemente na última palavra completa
  if (cleaned.length > maxLen) {
    const sub = cleaned.substring(0, maxLen);
    const lastSpace = sub.lastIndexOf(' ');
    cleaned = (lastSpace > 30 ? sub.substring(0, lastSpace) : sub).trim();
  }

  return cleaned;
}
