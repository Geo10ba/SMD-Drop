import { describe, it, expect } from 'vitest';
import {
  checkIsTitleIrregular,
  cleanProductTitle,
  auditAndProposeProductTitles
} from '../productTitleOptimizer';

describe('productTitleOptimizer (Otimizador e Corretor de Títulos)', () => {
  it('deve identificar títulos com sufixos de plataformas externas como irregulares', () => {
    const raw = 'Quebra-cabeça personalizado de madeira com familia de elefantes, enfeite decorativo para casa com nome personalizado, estatuetas de madeira, presente para o Dia das Mães. - Etsy Brasil';
    const check = checkIsTitleIrregular(raw);
    expect(check.isIrregular).toBe(true);
    expect(check.reasons.some(r => r.includes('Etsy Brasil'))).toBe(true);
  });

  it('deve limpar perfeitamente o título da Família de Elefantes removendo "Etsy Brasil" e tags duplicadas', () => {
    const raw = 'Quebra-cabeça personalizado de madeira com familia de elefantes, enfeite decorativo para casa com nome personalizado, estatuetas de madeira, presente para o Dia das Mães. - Etsy Brasil';
    const cleaned = cleanProductTitle(raw);
    expect(cleaned).not.toContain('Etsy');
    expect(cleaned).not.toContain('Dia das Mães');
    expect(cleaned).toContain('Quebra-Cabeça');
    expect(cleaned).toContain('Família de Elefantes');
    expect(cleaned.length).toBeLessThanOrEqual(60);
  });

  it('deve limpar título de Família Abraçada removendo "Etsy Brasil" e tag spam', () => {
    const raw = 'Quebra-cabeça de madeira personalizado com a imagem da familia abraçada, nomes personalizados, presente de Natal para pais e avós, lembrança de familia. - Etsy Brasil';
    const cleaned = cleanProductTitle(raw);
    expect(cleaned).not.toContain('Etsy');
    expect(cleaned).not.toContain('Natal');
    expect(cleaned).toContain('Quebra-Cabeça de Madeira');
    expect(cleaned.length).toBeLessThanOrEqual(60);
  });

  it('deve corrigir títulos com palavras soltas e acentuação ausente', () => {
    const raw = 'Familia decorativa em madeira presente decoração sala quarto';
    const check = checkIsTitleIrregular(raw);
    expect(check.isIrregular).toBe(true);

    const cleaned = cleanProductTitle(raw);
    expect(cleaned).toContain('Família');
    expect(cleaned).not.toContain('sala quarto');
  });

  it('deve auditar um lote de produtos e propor correções imediatas', () => {
    const mockProducts = [
      { id: '1', title: 'Relógio de Parede Cristão Decorativo' }, // regular
      { id: '2', title: 'Nome em MDF, letras em acrílico, presente dia das mães - Shopee' }, // irregular
      { id: '3', title: '1 relógio de parede de madeira' } // irregular
    ];

    const proposals = auditAndProposeProductTitles(mockProducts);
    expect(proposals.length).toBe(2);
    expect(proposals[0].productId).toBe('2');
    expect(proposals[0].suggestedTitle).not.toContain('Shopee');
  });
});
