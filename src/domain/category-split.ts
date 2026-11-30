import { limitFor } from './budget';
import { type Budget, type Category, type Entry, entryCad, monthOf } from './model';

export interface CategoryShare {
  /** null = Sammelsegment „Weitere“ (kleine Anteile, gelöschte oder unbekannte Kategorien). */
  category: Category | null;
  spent: bigint;
  /** Ganzzahl; alle Anteile zusammen genau 100. */
  percent: number;
  /** Rest bis zum Monatslimit (negativ = über Budget); null ohne Budget und beim Sammelsegment. */
  left: bigint | null;
}

export interface CategorySplit {
  totalCadMinor: bigint;
  /** Absteigend nach Betrag, das Sammelsegment zuletzt. */
  shares: CategoryShare[];
}

/** Höchstens so viele Segmente im Ring (inklusive „Weitere“). */
export const MAX_SEGMENTS = 6;
/** Kategorien unter diesem Anteil (Prozent) wandern nach „Weitere“. */
export const MIN_PERCENT = 3n;

/** Prozente nach dem Verfahren des größten Rests, Summe exakt 100 (Gleichstand: frühere Werte zuerst). */
export function percentsOf(values: readonly bigint[]): number[] {
  const total = values.reduce((a, b) => a + b, 0n);
  if (total <= 0n) return values.map(() => 0);
  const out = values.map((v) => Number((v * 100n) / total));
  let missing = 100 - out.reduce((a, b) => a + b, 0);
  const rest = values.map((v, i) => ({ i, r: (v * 100n) % total }));
  rest.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  for (const { i } of rest) {
    if (missing <= 0) break;
    out[i] = (out[i] ?? 0) + 1;
    missing--;
  }
  return out;
}

/**
 * Verteilung der Ausgaben eines Monats auf Kategorien (dieselben Einträge wie `spentIn`, Fixkosten-Buchungen
 * eingeschlossen). Kategorien mit Summe ≤ 0 entfallen. Mehr als `MAX_SEGMENTS` Segmente oder Anteile unter
 * `MIN_PERCENT` werden zu „Weitere“ zusammengefasst, außer es bliebe nur eine einzelne Kategorie darin.
 */
export function categorySplit(input: {
  categories: readonly Category[];
  budgets: readonly Budget[];
  entries: readonly Entry[];
  month: string;
}): CategorySplit {
  const { budgets, month } = input;
  const sums = new Map<string, bigint>();
  for (const e of input.entries) {
    if (e.deleted || monthOf(e.bookedOn) !== month) continue;
    sums.set(e.categoryId, (sums.get(e.categoryId) ?? 0n) + entryCad(e));
  }
  const byId = new Map(input.categories.filter((c) => !c.deleted).map((c) => [c.id, c]));
  let extra = 0n;
  const items: Array<{ category: Category; spent: bigint }> = [];
  for (const [id, spent] of sums) {
    if (spent <= 0n) continue;
    const category = byId.get(id);
    if (category) items.push({ category, spent });
    else extra += spent;
  }
  items.sort((a, b) =>
    a.spent === b.spent ? a.category.sort - b.category.sort : a.spent > b.spent ? -1 : 1,
  );
  const total = items.reduce((a, x) => a + x.spent, extra);
  const crowded = items.length + (extra > 0n ? 1 : 0) > MAX_SEGMENTS;
  const kept = items.filter(
    (x, i) => !(crowded && i >= MAX_SEGMENTS - 1) && x.spent * 100n >= MIN_PERCENT * total,
  );
  const rest = items.slice(kept.length);
  if (rest.length === 1 && extra === 0n) kept.push(...rest.splice(0));
  extra = rest.reduce((a, x) => a + x.spent, extra);

  const parts: Array<{ category: Category | null; spent: bigint }> = [...kept];
  if (extra > 0n) parts.push({ category: null, spent: extra });
  const percents = percentsOf(parts.map((p) => p.spent));
  return {
    totalCadMinor: total,
    shares: parts.map((p, i) => {
      const limit = p.category
        ? (limitFor(budgets, p.category.id, month)?.monthlyLimitCadMinor ?? 0)
        : 0;
      return {
        ...p,
        percent: percents[i] ?? 0,
        left: limit > 0 ? BigInt(limit) - p.spent : null,
      };
    }),
  };
}
