import { describe, it, expect } from 'vitest';
import { PRESET_OBJECTIONS, generateObjectionScripts } from '../whatsappObjectionSimulator';

describe('whatsappObjectionSimulator (Simulador de WhatsApp)', () => {
  it('deve possuir lista de objeções comuns pré-definidas', () => {
    expect(PRESET_OBJECTIONS.length).toBeGreaterThanOrEqual(5);
    const ids = PRESET_OBJECTIONS.map(o => o.id);
    expect(ids).toContain('preco');
    expect(ids).toContain('frete');
    expect(ids).toContain('avaria');
    expect(ids).toContain('prazo');
  });

  it('deve gerar 3 abordagens psicológicas completas para objeção de preço', () => {
    const scripts = generateObjectionScripts({
      objectionId: 'preco',
      productName: 'Luminária Acrílico 3D',
      clientName: 'Carlos'
    });

    expect(scripts.approaches).toHaveLength(3);
    const types = scripts.approaches.map(a => a.type);
    expect(types).toContain('empática');
    expect(types).toContain('autoridade');
    expect(types).toContain('fechamento');

    // Verifica personalização do nome do cliente
    scripts.approaches.forEach(app => {
      expect(app.text).toContain('*Carlos*');
      expect(app.text.length).toBeGreaterThan(100);
    });
  });

  it('deve abordar proteção contra quebra no transporte na objeção de avaria', () => {
    const scripts = generateObjectionScripts({
      objectionId: 'avaria',
      productName: 'Letreiro Neon'
    });

    const authority = scripts.approaches.find(a => a.type === 'autoridade');
    expect(authority.text.toLowerCase()).toContain('embalagem industrial');
    expect(authority.text.toLowerCase()).toContain('bolha');
  });

  it('deve gerar resposta técnica correta para ponteiro de relógio solto sem confundir com pré-venda', () => {
    const scripts = generateObjectionScripts({
      customText: 'o ponteiro do relógio veio solto'
    });

    expect(scripts.title).toContain('Ponteiro do Relógio');
    const stepApproach = scripts.approaches.find(a => a.type === 'empática');
    expect(stepApproach.text).toContain('máquina quartzo');
    expect(stepApproach.text).toContain('horas');
    expect(stepApproach.text).toContain('minutos');
  });
});
