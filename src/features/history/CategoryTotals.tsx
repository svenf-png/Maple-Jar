import { useEffect, useRef } from 'react';
import type { CategoryTotals as Totals } from '../../domain/history';
import type { Category } from '../../domain/model';
import { formatMoney } from '../../i18n/format';
import { getLocale, t } from '../../i18n/t';
import { ChevronDownIcon } from '../../icons/ui-icons';
import { Card, CategoryTile } from '../../ui';
import styles from './CategoryTotals.module.css';

interface Props {
  totals: Totals;
  byId: ReadonlyMap<string, Category>;
  /** Aktiver Kategoriefilter (leer = keiner). */
  selectedId: string;
  /** Text des gewählten Zeitraums („Dieser Monat“ …). */
  periodLabel: string;
  onSelect: (categoryId: string) => void;
}

/** Neutrale Kachel, falls die Kategorie (noch) fehlt. */
const tileOf = (c: Category | undefined) => ({
  icon: c?.icon ?? 'sonstiges',
  color: c?.color ?? 'var(--label3)',
});

/**
 * Summen je Kategorie für die angezeigten Einträge. Mit Kategoriefilter: die Summe dieser Kategorie
 * groß; ohne: aufklappbare Liste, absteigend, ein Tipp filtert auf die Kategorie.
 */
export function CategoryTotals({ totals, byId, selectedId, periodLabel, onSelect }: Props) {
  const locale = getLocale();
  // Der getippte Knopf verschwindet beim Umschalten; der Fokus springt auf das Gegenstück statt auf body.
  const refocus = useRef(false);
  const clearRef = useRef<HTMLButtonElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    (selectedId ? clearRef : summaryRef).current?.focus();
  }, [selectedId]);
  const select = (id: string) => {
    refocus.current = true;
    onSelect(id);
  };
  if (selectedId) {
    const c = byId.get(selectedId);
    return (
      <Card className={styles.focus}>
        <section className={styles.focusRow} aria-label={t('history.totals')}>
          <CategoryTile {...tileOf(c)} size={40} />
          <span className={styles.focusText}>
            <span className={styles.focusName}>{c?.name ?? ''}</span>
            <span className={styles.muted}>
              {periodLabel} ·{' '}
              <span className={styles.nowrap}>
                {t('history.entryCount', { count: totals.count })}
              </span>
            </span>
          </span>
          <strong className={`${styles.focusAmount} num`}>
            {formatMoney(totals.total, 'CAD', locale)}
          </strong>
        </section>
        <button ref={clearRef} type="button" className={styles.clear} onClick={() => select('')}>
          {t('history.allCategories')}
        </button>
      </Card>
    );
  }
  if (totals.rows.length === 0) return null;
  return (
    <details className={styles.details}>
      <summary ref={summaryRef} className={styles.summary}>
        <span className={styles.summaryLabel}>{t('history.totals')}</span>
        <span className="num">{formatMoney(totals.total, 'CAD', locale)}</span>
        <ChevronDownIcon size={16} />
      </summary>
      <Card>
        <ul className={styles.list} aria-label={t('history.totalsList')}>
          {totals.rows.map((r) => {
            const c = byId.get(r.categoryId);
            const amount = formatMoney(r.total, 'CAD', locale);
            return (
              <li key={r.categoryId}>
                <button
                  type="button"
                  className={styles.row}
                  aria-label={t('history.onlyCategory', { name: c?.name ?? '', amount })}
                  onClick={() => select(r.categoryId)}
                >
                  <CategoryTile {...tileOf(c)} size={28} />
                  <span className={styles.name}>{c?.name ?? ''}</span>
                  <span className={`${styles.muted} num`}>{r.pct} %</span>
                  <span className={`${styles.amount} num`}>{amount}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </details>
  );
}
