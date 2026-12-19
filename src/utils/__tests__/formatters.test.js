import { describe, it, expect } from 'vitest';
import { formatBRL, pluralize, formatFactoryStock, isPlaceholderContact } from '../formatters';

describe('formatters utility', () => {
  it('formats BRL currency in Brazilian pt-BR format with comma decimal separator', () => {
    expect(formatBRL(18.99)).toMatch(/R\$\s?18,99/);
    expect(formatBRL(0)).toMatch(/R\$\s?0,00/);
    expect(formatBRL(null)).toMatch(/R\$\s?0,00/);
  });

  it('pluralizes singular and plural labels accurately', () => {
    expect(pluralize(1, 'Variação', 'Variações')).toBe('1 Variação');
    expect(pluralize(3, 'Variação', 'Variações')).toBe('3 Variações');
    expect(pluralize(1, 'opção', 'opções')).toBe('1 opção');
  });

  it('formats unrealistic or zero factory stocks as Sob encomenda', () => {
    expect(formatFactoryStock({ factoryStock: 70000, leadTimeDays: 3 })).toBe('Sob encomenda (3d úteis)');
    expect(formatFactoryStock({ factoryStock: 30000, leadTimeDays: 2 })).toBe('Sob encomenda (2d úteis)');
    expect(formatFactoryStock({ factoryStock: 85 })).toBe('85 un');
    expect(formatFactoryStock({ pricingType: 'custom_m2' })).toBe('Corte sob medida');
  });

  it('detects placeholder factory contact strings', () => {
    expect(isPlaceholderContact('(11) 98765-4321')).toBe(true);
    expect(isPlaceholderContact('https://instagram.com/smddrop')).toBe(true);
    expect(isPlaceholderContact('(71) 99743-4544')).toBe(false);
  });
});
