import type { Locale } from './t';

export type Currency = 'CAD' | 'EUR';

export function formatMoney(minor: bigint | number, currency: Currency, locale: Locale): string {
  const negative = minor < 0;
  const abs = BigInt(minor < 0 ? -minor : minor);
  const whole = abs / 100n;
  const cents = abs % 100n;
  // Ganzzahl-Arithmetik, kein Float: Dezimalstring an Intl übergeben.
  const value = `${negative ? '-' : ''}${whole}.${cents.toString().padStart(2, '0')}`;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
    value as `${number}`,
  );
}

function moneyParts(
  minor: bigint | number,
  currency: Currency,
  locale: Locale,
  trimWhole: boolean,
): Intl.NumberFormatPart[] {
  const abs = BigInt(minor < 0 ? -minor : minor);
  const whole = trimWhole && abs % 100n === 0n;
  const value = `${minor < 0 ? '-' : ''}${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).formatToParts(value as `${number}`);
}

/** Wie `formatMoney`, aber ganzzahlige Beträge ohne Nachkommastellen („700 CA$“). */
export function formatMoneyShort(
  minor: bigint | number,
  currency: Currency,
  locale: Locale,
): string {
  return moneyParts(minor, currency, locale, true)
    .map((p) => p.value)
    .join('');
}

/** Betrag und Währungssymbol getrennt, damit beide einzeln gesetzt werden können. */
export function formatMoneySplit(
  minor: bigint | number,
  currency: Currency,
  locale: Locale,
  options: { trimWhole?: boolean } = {},
): { amount: string; symbol: string; symbolFirst: boolean; sign: string } {
  const parts = moneyParts(minor, currency, locale, options.trimWhole ?? false);
  const at = parts.findIndex((p) => p.type === 'currency');
  // Das Vorzeichen kommt getrennt zurück: bei „-$399.00“ steht es vor dem Symbol, bei „-399,00 CA$“ vor der Zahl.
  // Ohne Vorzeichen zählt das Symbol als vorn, wenn vor ihm nichts steht.
  const symbolFirst =
    at >= 0 && parts.slice(0, at).every((p) => p.type === 'minusSign' || p.type === 'literal');
  const sign = parts.find((p) => p.type === 'minusSign')?.value ?? '';
  const rest = parts.filter((p, i) => i !== at && p.type !== 'minusSign');
  // Das Leerzeichen zwischen Zahl und Symbol gehört zum Symbol, nicht zur Zahl.
  const amount = rest
    .map((p) => p.value)
    .join('')
    .trim();
  return { amount, symbol: parts[at]?.value ?? '', symbolFirst, sign };
}

/** Kennzeichnet einen umgerechneten Betrag als ungefähr („≈ 12,00 CA$“). */
export const formatApprox = (text: string): string => `≈ ${text}`;

export function formatDate(
  date: Date | string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' },
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(d);
}

/** Zeitpunkt mit Tag und Uhrzeit in der Zeitzone des Geräts (z. B. „30.11., 14:05“). */
export function formatDateTime(ms: number, locale: Locale, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(ms));
}

/** `YYYY-MM-DD` als lokaler Kalendertag formatiert (ohne Zeitzonenverschiebung). */
export function formatDay(
  isoDay: string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions,
): string {
  return formatDate(`${isoDay}T00:00:00Z`, locale, options);
}

export function formatMonth(month: string, locale: Locale): string {
  return formatDate(`${month.slice(0, 7)}-01T00:00:00Z`, locale, {
    month: 'long',
    year: 'numeric',
  });
}

/** Ganze CAD ohne Nachkommastellen (Achsenbeschriftung). Minus als U+2212. */
export function formatCompact(minor: bigint, locale: Locale): string {
  const whole = minor / 100n;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
    .format(`${whole}` as `${number}`)
    .replace('-', '\u2212');
}

/** Kurzer Monatsname, z. B. „März“ / „Mar“. */
export function formatMonthShort(month: string, locale: Locale): string {
  return formatDate(`${month.slice(0, 7)}-01T00:00:00Z`, locale, { month: 'short' });
}

/** Kurs aus Mikro-Einheiten (1,61 = 1610000n) als CAD-Betrag, ohne Float-Umweg. */
export function formatRate(micro: bigint, locale: Locale): string {
  const whole = micro / 1_000_000n;
  let frac = (micro % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  frac = frac.padEnd(2, '0');
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(`${whole}.${frac}` as `${number}`);
}

/** Prozent mit Vorzeichen („+20 %“, „−20 %“, „0 %“); `pct` in Prozentpunkten, Minus als U+2212. */
export function formatSignedPercent(pct: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    signDisplay: 'exceptZero',
  })
    .format(pct / 100)
    .replace('-', '−');
}
