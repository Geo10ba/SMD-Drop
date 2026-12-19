import { describe, it, expect } from 'vitest';
import {
  sanitizeDecimalTyping,
  parseDecimalInput,
  validateProductPrices
} from '../decimalInput';
import {
  isDigitalOnlyDescription,
  sanitizePhysicalProductDescription
} from '../productDescriptionSanitizer';

describe('decimalInput - Digitação e validação decimal de variações', () => {
  it('preserva vírgula e ponto durante a digitação sem transformar 25,49 em 2549', () => {
    expect(sanitizeDecimalTyping('25,')).toBe('25,');
    expect(sanitizeDecimalTyping('25,4')).toBe('25,4');
    expect(sanitizeDecimalTyping('25,49')).toBe('25,49');
    expect(sanitizeDecimalTyping('25.49')).toBe('25.49');
    expect(sanitizeDecimalTyping('abc25,49xyz')).toBe('25,49');
  });

  it('converte formatos PT-BR e EN corretamente no blur/save', () => {
    expect(parseDecimalInput('25,49', 0)).toBe(25.49);
    expect(parseDecimalInput('25.49', 0)).toBe(25.49);
    expect(parseDecimalInput('1.250,49', 0)).toBe(1250.49);
    expect(parseDecimalInput('R$ 47,00', 0)).toBe(47);
  });

  it('rejeita valores fora do limite operacional (milhar acidental)', () => {
    expect(
      validateProductPrices({
        wholesalePrice: '25,49',
        suggestedRetailPrice: '59,90',
        variations: [{ name: 'Padrão', wholesalePrice: '25,49', price: '59,90' }]
      }).valid
    ).toBe(true);

    const invalid = validateProductPrices({
      wholesalePrice: 2549,
      suggestedRetailPrice: 60000,
      variations: [{ name: '30cm', wholesalePrice: 254900, price: 60000 }]
    });
    expect(invalid.valid).toBe(false);
  });
});

describe('productDescriptionSanitizer - Remoção de texto digital/download', () => {
  it('detecta e substitui descrições de arquivo digital/download por descrição física', () => {
    const raw =
      'Este é um produto digital. Nenhum item físico será enviado. Somente download. Inclui o arquivo original do Lightburn (.lbrn2), além dos arquivos SVG, DXF e AI.';
    expect(isDigitalOnlyDescription(raw)).toBe(true);

    const sanitized = sanitizePhysicalProductDescription(raw, 'Relógio de Parede Orgânico Futurista');
    expect(sanitized.toLowerCase()).not.toContain('produto digital');
    expect(sanitized.toLowerCase()).not.toContain('somente download');
    expect(sanitized.toLowerCase()).not.toContain('nenhum item físico');
    expect(sanitized).toContain('Produto Físico Fabricado Sob Demanda');
  });

  it('preserva descrições legítimas de produtos físicos fabricados', () => {
    const physical = 'Relógio de Parede em MDF 6mm cortado a laser com máquina silenciosa.';
    expect(isDigitalOnlyDescription(physical)).toBe(false);
    expect(sanitizePhysicalProductDescription(physical, 'Relógio')).toBe(physical);
  });
});
