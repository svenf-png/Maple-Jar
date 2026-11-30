import { describe, expect, it } from 'vitest';
import { categorySplit, percentsOf } from './category-split';
import { monthOf } from './model';
import { budget, CAT_A, CAT_B, category, entry } from './test-data';

const month = monthOf('2027-02-10');
const catA = category();
const catB = category({ id: CAT_B, name: 'Café', color: '#7A4FB0', sort: 1 });
const cats = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    category({ id: `cat-${i}`, name: `Kategorie ${i}`, sort: i }),
  );

describe('percentsOf', () => {
  it('summiert genau 100 (größter Rest)', () => {
    expect(percentsOf([1n, 1n, 1n])).toEqual([34, 33, 33]);
    expect(percentsOf([0n, 0n])).toEqual([0, 0]);
  });
});

describe('categorySplit', () => {
  it('ein Segment je Kategorie, absteigend, mit Rest bis zum Budget', () => {
    const s = categorySplit({
      categories: [catA, catB],
      budgets: [budget({ monthlyLimitCadMinor: 50_000 })],
      entries: [
        entry({ amountMinor: 30_000 }),
        entry({ amountMinor: 10_000 }),
        entry({ categoryId: CAT_B, amountMinor: 60_000 }),
      ],
      month,
    });
    expect(s.totalCadMinor).toBe(100_000n);
    expect(s.shares.map((x) => [x.category?.id, x.spent, x.percent, x.left])).toEqual([
      [CAT_B, 60_000n, 60, null],
      [CAT_A, 40_000n, 40, 10_000n],
    ]);
  });

  it('über Budget: negativer Rest', () => {
    const s = categorySplit({
      categories: [catA],
      budgets: [budget({ monthlyLimitCadMinor: 20_000 })],
      entries: [entry({ amountMinor: 25_000 })],
      month,
    });
    expect(s.shares[0]?.left).toBe(-5_000n);
  });

  it('ignoriert gelöschte Einträge, andere Monate und Summen ≤ 0', () => {
    const s = categorySplit({
      categories: [catA, catB],
      budgets: [],
      entries: [
        entry({ amountMinor: 5_000 }),
        entry({ amountMinor: 9_000, deleted: true }),
        entry({ amountMinor: 9_000, bookedOn: '2027-03-01' }),
        entry({ categoryId: CAT_B, amountMinor: 2_000 }),
        entry({ categoryId: CAT_B, amountMinor: -2_000 }),
      ],
      month,
    });
    expect(s.totalCadMinor).toBe(5_000n);
    expect(s.shares.map((x) => x.category?.id)).toEqual([CAT_A]);
  });

  it('leer ohne Ausgaben', () => {
    expect(categorySplit({ categories: [catA], budgets: [], entries: [], month })).toEqual({
      totalCadMinor: 0n,
      shares: [],
    });
  });

  it('gelöschte oder unbekannte Kategorien landen in „Weitere“, ohne Budgetangabe', () => {
    const s = categorySplit({
      categories: [catA, { ...catB, deleted: true }],
      budgets: [budget({ categoryId: CAT_B })],
      entries: [
        entry({ amountMinor: 7_000 }),
        entry({ categoryId: CAT_B, amountMinor: 2_000 }),
        entry({ categoryId: 'unbekannt', amountMinor: 1_000 }),
      ],
      month,
    });
    expect(s.shares.map((x) => [x.category?.id ?? null, x.spent, x.percent, x.left])).toEqual([
      [CAT_A, 7_000n, 70, null],
      [null, 3_000n, 30, null],
    ]);
  });

  it('höchstens sechs Segmente: ab der sechsten Kategorie „Weitere“', () => {
    const c = cats(8);
    const s = categorySplit({
      categories: c,
      budgets: [],
      entries: c.map((x, i) => entry({ categoryId: x.id, amountMinor: 10_000 - i * 100 })),
      month,
    });
    expect(s.shares).toHaveLength(6);
    expect(s.shares.slice(0, 5).map((x) => x.category?.id)).toEqual(c.slice(0, 5).map((x) => x.id));
    expect(s.shares[5]).toMatchObject({ category: null, spent: 9_500n + 9_400n + 9_300n });
    expect(s.shares.reduce((a, x) => a + x.percent, 0)).toBe(100);
  });

  it('kleine Anteile werden zusammengefasst, eine einzelne kleine Kategorie bleibt sichtbar', () => {
    const c = cats(4);
    const amounts = [60_000, 38_000, 1_000, 1_000];
    const grouped = categorySplit({
      categories: c,
      budgets: [],
      entries: c.map((x, i) => entry({ categoryId: x.id, amountMinor: amounts[i] ?? 0 })),
      month,
    });
    expect(grouped.shares.map((x) => [x.category?.id ?? null, x.percent])).toEqual([
      ['cat-0', 60],
      ['cat-1', 38],
      [null, 2],
    ]);

    const single = categorySplit({
      categories: c.slice(0, 3),
      budgets: [],
      entries: c
        .slice(0, 3)
        .map((x, i) => entry({ categoryId: x.id, amountMinor: amounts[i] ?? 0 })),
      month,
    });
    expect(single.shares.map((x) => x.category?.id)).toEqual(['cat-0', 'cat-1', 'cat-2']);
  });

  it('Fixkosten-Buchungen zählen wie andere Einträge', () => {
    const s = categorySplit({
      categories: [catA],
      budgets: [],
      entries: [entry({ source: 'fixed', fixedCostId: 'f-1', amountMinor: 4_000 })],
      month,
    });
    expect(s.shares[0]?.spent).toBe(4_000n);
  });
});
