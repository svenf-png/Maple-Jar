import { normalizeMerchant } from './merchant';
import { type Category, type Entry, entryCad, monthOf } from './model';
import { parseDecimalToMinor } from './money';

export type Period = 'month' | 'last' | 'all';

export type SortKey = 'date' | 'merchant' | 'amount';
export type SortDir = 'asc' | 'desc';

export interface HistoryFilter {
  query: string;
  categoryId: string | null;
  personId: string | null;
  period: Period;
}

/** Monat vor `month` (`YYYY-MM-01`). */
export function previousMonth(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 10);
}

/** Gelöschte Einträge sind nie dabei. Suche über Händler, Notiz, Kategoriename und Betrag. */
export function filterEntries(
  entries: readonly Entry[],
  categories: readonly Category[],
  filter: HistoryFilter,
  today: string,
): Entry[] {
  const q = normalizeMerchant(filter.query);
  const amount = parseDecimalToMinor(filter.query.replace(/[\s€$]|CA/gi, '').replace(/[.,]$/, ''));
  const month = monthOf(today);
  const last = previousMonth(month);
  const names = new Map(categories.map((c) => [c.id, normalizeMerchant(c.name)]));
  return entries.filter((e) => {
    if (e.deleted) return false;
    if (filter.categoryId && e.categoryId !== filter.categoryId) return false;
    if (filter.personId && e.paidBy !== filter.personId) return false;
    const m = monthOf(e.bookedOn);
    if (filter.period === 'month' && m !== month) return false;
    if (filter.period === 'last' && m !== last) return false;
    if (!q) return true;
    const text = `${normalizeMerchant(e.merchant)} ${normalizeMerchant(e.note)} ${names.get(e.categoryId) ?? ''}`;
    if (text.includes(q)) return true;
    return amount !== null && (e.amountMinor === amount || entryCad(e) === BigInt(amount));
  });
}

export interface DayGroup {
  day: string;
  total: bigint;
  entries: Entry[];
}

/** Gruppen nach Buchungstag, neueste zuerst; innerhalb eines Tages neueste zuerst. */
export function groupByDay(entries: readonly Entry[]): DayGroup[] {
  const groups = new Map<string, DayGroup>();
  for (const e of entries) {
    const g = groups.get(e.bookedOn) ?? { day: e.bookedOn, total: 0n, entries: [] };
    g.total += entryCad(e);
    g.entries.push(e);
    groups.set(e.bookedOn, g);
  }
  const out = [...groups.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
  for (const g of out) g.entries.sort((a, b) => (a.hlc < b.hlc ? 1 : a.hlc > b.hlc ? -1 : 0));
  return out;
}

const cmpText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Sortierte Kopie (Eingabe bleibt unverändert). Schlüssel: Datum, Anzeigename (Händler, sonst Notiz,
 * sonst Kategoriename) ohne Groß/Klein, Betrag in CAD. Gleichstand: hlc, dann id, in Sortierrichtung.
 */
export function sortEntries(
  entries: readonly Entry[],
  key: SortKey,
  dir: SortDir,
  locale: string,
  categoryName: (categoryId: string) => string = () => '',
): Entry[] {
  const sign = dir === 'asc' ? 1 : -1;
  const titleOf = (e: Entry): string => e.merchant || e.note || categoryName(e.categoryId);
  const primary = (a: Entry, b: Entry): number => {
    switch (key) {
      case 'date':
        return cmpText(a.bookedOn, b.bookedOn);
      case 'merchant':
        return titleOf(a).localeCompare(titleOf(b), locale, { sensitivity: 'base' });
      case 'amount': {
        const x = entryCad(a);
        const y = entryCad(b);
        return x < y ? -1 : x > y ? 1 : 0;
      }
    }
  };
  return [...entries].sort(
    (a, b) => sign * primary(a, b) || sign * (cmpText(a.hlc, b.hlc) || cmpText(a.id, b.id)),
  );
}

export interface CategoryTotal {
  categoryId: string;
  /** Summe in CAD-Minor (Fremdwährung über den gespeicherten Kurs, wie überall im Verlauf). */
  total: bigint;
  count: number;
  /** Anteil an der Gesamtsumme in ganzen Prozent (abgerundet), 0 bei Summe ≤ 0. */
  pct: number;
}

export interface CategoryTotals {
  rows: CategoryTotal[];
  total: bigint;
  count: number;
}

/**
 * Summen je Kategorie für die angezeigten Einträge (gelöschte zählen nicht), absteigend nach Summe;
 * Gleichstand nach Kategorie-ID, damit die Reihenfolge stabil bleibt.
 */
export function totalsByCategory(entries: readonly Entry[]): CategoryTotals {
  const map = new Map<string, CategoryTotal>();
  let total = 0n;
  let count = 0;
  for (const e of entries) {
    if (e.deleted) continue;
    const amount = entryCad(e);
    const row = map.get(e.categoryId) ?? { categoryId: e.categoryId, total: 0n, count: 0, pct: 0 };
    row.total += amount;
    row.count += 1;
    map.set(e.categoryId, row);
    total += amount;
    count += 1;
  }
  const rows = [...map.values()].sort(
    (a, b) =>
      (a.total < b.total ? 1 : a.total > b.total ? -1 : 0) || cmpText(a.categoryId, b.categoryId),
  );
  if (total > 0n) for (const r of rows) r.pct = Number((r.total * 100n) / total);
  return { rows, total, count };
}
