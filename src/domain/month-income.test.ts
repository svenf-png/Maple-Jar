import { describe, expect, it } from 'vitest';
import type { KnownRate } from './fx';
import { monthIncome } from './month-income';
import { income } from './test-data';

const rate: KnownRate = { rateMicro: 1_500_000n, date: '2027-02-10', stale: false };

describe('monthIncome', () => {
  it('zählt fällige Einnahmen des Monats bis heute', () => {
    const incomes = [
      income({ amountMinor: 300_000, startsOn: '2027-01-01' }),
      income({ amountMinor: 50_000, startsOn: '2027-01-20' }),
    ];
    expect(monthIncome(incomes, '2027-02-10', null)).toEqual({
      cadMinor: 300_000n,
      approximate: false,
    });
    expect(monthIncome(incomes, '2027-02-25', null).cadMinor).toBe(350_000n);
  });

  it('rechnet EUR mit dem Kurs um und markiert ungefähr; ohne Kurs entfällt EUR', () => {
    const incomes = [income({ amountMinor: 100_000, currency: 'EUR' })];
    expect(monthIncome(incomes, '2027-02-10', rate)).toEqual({
      cadMinor: 150_000n,
      approximate: true,
    });
    expect(monthIncome(incomes, '2027-02-10', null)).toEqual({ cadMinor: 0n, approximate: false });
  });

  it('gelöschte Einnahmen zählen nicht', () => {
    expect(monthIncome([income({ deleted: true })], '2027-02-10', null).cadMinor).toBe(0n);
  });
});
