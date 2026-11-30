import type { Period } from '../../domain/history';
import { CATEGORY_PARAM } from '../shared/helpers';

export type HistoryTab = 'entries' | 'activity';

/** Alle Filter des Verlaufs. Sie stehen in der URL, damit Zurück aus einem Eintrag sie wiederherstellt. */
export interface HistoryFilters {
  tab: HistoryTab;
  query: string;
  categoryId: string;
  personId: string;
  period: Period;
}

const KEYS: Record<keyof HistoryFilters, string> = {
  tab: 'ansicht',
  query: 'suche',
  categoryId: CATEGORY_PARAM,
  personId: 'person',
  period: 'zeitraum',
};

const DEFAULTS: HistoryFilters = {
  tab: 'entries',
  query: '',
  categoryId: '',
  personId: '',
  period: 'month',
};

const PERIODS: readonly Period[] = ['month', 'last', 'all'];

export function parseHistoryParams(search: string): HistoryFilters {
  const p = new URLSearchParams(search);
  const period = p.get(KEYS.period) as Period | null;
  return {
    tab: p.get(KEYS.tab) === 'aktivitaet' ? 'activity' : 'entries',
    query: p.get(KEYS.query) ?? '',
    categoryId: p.get(KEYS.categoryId) ?? '',
    personId: p.get(KEYS.personId) ?? '',
    period: period && PERIODS.includes(period) ? period : DEFAULTS.period,
  };
}

/** Neuer Suchteil (`?…` oder leer) mit geändertem Filter. Standardwerte werden entfernt. */
export function withHistoryParam<K extends keyof HistoryFilters>(
  search: string,
  key: K,
  value: HistoryFilters[K],
): string {
  const p = new URLSearchParams(search);
  if (value === DEFAULTS[key]) p.delete(KEYS[key]);
  else p.set(KEYS[key], key === 'tab' ? 'aktivitaet' : value);
  const s = p.toString();
  return s ? `?${s}` : '';
}
