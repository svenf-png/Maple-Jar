import { describe, expect, it } from 'vitest';
import { parseHistoryParams, withHistoryParam } from './history-params';

describe('parseHistoryParams', () => {
  it('Standardwerte ohne Parameter', () => {
    expect(parseHistoryParams('')).toEqual({
      tab: 'entries',
      query: '',
      categoryId: '',
      personId: '',
      period: 'month',
    });
  });

  it('liest alle Filter aus der URL, ungültige Werte fallen auf den Standard', () => {
    expect(
      parseHistoryParams('?kategorie=c1&person=p2&zeitraum=all&suche=Caf%C3%A9&ansicht=aktivitaet'),
    ).toEqual({ tab: 'activity', query: 'Café', categoryId: 'c1', personId: 'p2', period: 'all' });
    expect(parseHistoryParams('?zeitraum=bogus&ansicht=x')).toMatchObject({
      tab: 'entries',
      period: 'month',
    });
  });
});

describe('withHistoryParam', () => {
  it('setzt und entfernt einzelne Filter, Standardwerte stehen nicht in der URL', () => {
    expect(withHistoryParam('', 'period', 'last')).toBe('?zeitraum=last');
    expect(withHistoryParam('?zeitraum=last&kategorie=c1', 'period', 'month')).toBe(
      '?kategorie=c1',
    );
    expect(withHistoryParam('?kategorie=c1', 'categoryId', '')).toBe('');
    expect(withHistoryParam('', 'tab', 'activity')).toBe('?ansicht=aktivitaet');
    expect(withHistoryParam('', 'query', 'Supermarkt A')).toBe('?suche=Supermarkt+A');
  });
});
