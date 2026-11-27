import { describe, it, expect } from 'vitest';
import { auditListingTitle, generateChampionTitle, CHANNEL_SEO_RULES } from '../seoAuditor';

describe('seoAuditor (Auditor de Anúncios)', () => {
  it('deve auditar título para Mercado Livre e aplicar teto de 60 caracteres', () => {
    const res = auditListingTitle('Luminária Acrílico 3D Personalizada Led Neon Bivolt Decoração', 'mercadolivre');
    expect(res.channelName).toBe('Mercado Livre');
    expect(res.maxLength).toBe(60);
    expect(res.score).toBeGreaterThan(0);
    expect(res.score).toBeLessThanOrEqual(100);
    expect(res.championTitle.length).toBeLessThanOrEqual(60);
  });

  it('deve penalizar termos vazios como "lindo" e "promoção"', () => {
    const titleWithNoise = 'Lindo Quadro 3D Promoção Top';
    const res = auditListingTitle(titleWithNoise, 'mercadolivre');
    expect(res.detectedNoise).toContain('lindo');
    expect(res.detectedNoise).toContain('top');
  });

  it('deve reconhecer palavras-chave de alto valor', () => {
    const res = auditListingTitle('Letreiro Acrílico Espelhado 3D Personalizado', 'mercadolivre');
    expect(res.detectedHighValue.length).toBeGreaterThanOrEqual(3);
    expect(res.score).toBeGreaterThanOrEqual(60);
  });

  it('deve gerar Título Campeão respeitando rigorosamente o limite do canal', () => {
    const championMl = generateChampionTitle({
      originalTitle: 'Luminária Super Linda e Maravilhosa para Quarto com Luzes',
      channelKey: 'mercadolivre',
      detectedNoise: ['linda', 'maravilhosa', 'super'],
      detectedHighValue: ['luminária']
    });
    expect(championMl.length).toBeLessThanOrEqual(60);

    const championShopee = generateChampionTitle({
      originalTitle: 'Luminária Acrílico 3D',
      channelKey: 'shopee',
      detectedNoise: [],
      detectedHighValue: ['luminária', 'acrílico', '3d']
    });
    expect(championShopee.length).toBeLessThanOrEqual(120);
  });
});
