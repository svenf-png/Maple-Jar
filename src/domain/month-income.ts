import type { KnownRate } from './fx';
import { type Income, monthOf } from './model';
import { toCadMinor } from './money';
import { occurrences } from './schedule';

export interface MonthIncome {
  cadMinor: bigint;
  /** true: mindestens ein EUR-Betrag wurde mit dem bekannten Kurs umgerechnet (Anzeige „≈“). */
  approximate: boolean;
}

/** Einkommen des laufenden Monats bis heute. EUR mit `rate` umgerechnet; ohne Kurs entfallen EUR-Beträge. */
export function monthIncome(
  incomes: readonly Income[],
  today: string,
  rate: KnownRate | null,
): MonthIncome {
  const month = monthOf(today);
  let cadMinor = 0n;
  let approximate = false;
  for (const inc of incomes) {
    if (inc.deleted) continue;
    const count = BigInt(occurrences(inc, month, today).length);
    if (count === 0n) continue;
    if (inc.currency === 'CAD') cadMinor += count * BigInt(inc.amountMinor);
    else if (rate) {
      cadMinor += count * toCadMinor(inc.amountMinor, rate.rateMicro);
      approximate = true;
    }
  }
  return { cadMinor, approximate };
}
