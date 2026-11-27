import { describe, it, expect } from 'vitest';
import { calculateResellerTier, RESELLER_TIERS } from '../resellerTiers';

describe('Reseller Tiers & Gamification', () => {
  it('correctly calculates Bronze tier for 0 to 4 orders', () => {
    const tier0 = calculateResellerTier(0);
    expect(tier0.current.id).toBe('Bronze');
    expect(tier0.next.id).toBe('Prata');
    expect(tier0.ordersNeeded).toBe(5);
    expect(tier0.progressPct).toBe(0);

    const tier3 = calculateResellerTier(3);
    expect(tier3.current.id).toBe('Bronze');
    expect(tier3.ordersNeeded).toBe(2);
    expect(tier3.progressPct).toBe(60);
  });

  it('correctly calculates Prata tier for 5 to 19 orders', () => {
    const tier5 = calculateResellerTier(5);
    expect(tier5.current.id).toBe('Prata');
    expect(tier5.next.id).toBe('Ouro');
    expect(tier5.ordersNeeded).toBe(15);
    expect(tier5.progressPct).toBe(0);

    const tier12 = calculateResellerTier(12);
    expect(tier12.current.id).toBe('Prata');
    expect(tier12.ordersNeeded).toBe(8);
  });

  it('correctly calculates Ouro tier for 20 to 49 orders', () => {
    const tier20 = calculateResellerTier(20);
    expect(tier20.current.id).toBe('Ouro');
    expect(tier20.next.id).toBe('Diamante');
    expect(tier20.ordersNeeded).toBe(30);

    const tier35 = calculateResellerTier(35);
    expect(tier35.current.id).toBe('Ouro');
    expect(tier35.ordersNeeded).toBe(15);
    expect(tier35.progressPct).toBe(50);
  });

  it('correctly calculates Diamante tier for 50+ orders', () => {
    const tier50 = calculateResellerTier(50);
    expect(tier50.current.id).toBe('Diamante');
    expect(tier50.isMaxTier).toBe(true);
    expect(tier50.next).toBeNull();
    expect(tier50.progressPct).toBe(100);
    expect(tier50.ordersNeeded).toBe(0);

    const tier150 = calculateResellerTier(150);
    expect(tier150.current.id).toBe('Diamante');
    expect(tier150.isMaxTier).toBe(true);
  });

  it('handles negative or invalid inputs safely', () => {
    const tierInvalid = calculateResellerTier(-10);
    expect(tierInvalid.current.id).toBe('Bronze');
    expect(tierInvalid.orderCount).toBe(0);

    const tierNull = calculateResellerTier(null);
    expect(tierNull.current.id).toBe('Bronze');
  });
});
