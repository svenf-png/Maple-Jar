import type { CategoryShare, CategorySplit } from '../../domain/category-split';
import { formatCompact, formatMoney } from '../../i18n/format';
import { getLocale, t } from '../../i18n/t';
import { WarnIcon } from '../../icons/ui-icons';
import styles from './CategoryDonut.module.css';
import { DonutChart } from './DonutChart';

/** Sammelsegment „Weitere“: neutrale Tokenfarbe, nie --acc. */
const REST_COLOR = 'var(--label3)';

const nameOf = (s: CategoryShare) => s.category?.name ?? t('donut.rest');
const keyOf = (s: CategoryShare) => s.category?.id ?? 'rest';
const money = (minor: bigint) => formatMoney(minor, 'CAD', getLocale());

/** Ring mit der Gesamtsumme des Monats (`total`, alle verbuchten Ausgaben) in der Mitte. */
export function CategoryDonutChart({ split, total }: { split: CategorySplit; total: bigint }) {
  const parts = split.shares
    .map((s) => t('donut.part', { label: nameOf(s), percent: s.percent }))
    .join(', ');
  return (
    <DonutChart
      slices={split.shares.map((s) => ({
        key: keyOf(s),
        color: s.category?.color ?? REST_COLOR,
        value: Number(s.spent),
      }))}
      label={t('donut.aria', { total: money(total), parts })}
      center={{ value: formatCompact(total, getLocale()), caption: t('overview.donutCenter') }}
    />
  );
}

/** Legende: Anteil je Kategorie und, wenn es ein Budget gibt, Rest bzw. Überschreitung (Amber + Icon + Text). */
export function CategoryLegend({ split }: { split: CategorySplit }) {
  return (
    <ul className={styles.legend}>
      {split.shares.map((s) => (
        <li key={keyOf(s)} className={styles.row} data-category={keyOf(s)}>
          <span
            className={styles.swatch}
            style={{ background: s.category?.color ?? REST_COLOR }}
            aria-hidden="true"
          />
          <span className={styles.label}>{nameOf(s)}</span>
          <span className={`${styles.amount} num`}>{money(s.spent)}</span>
          <span className={`${styles.percent} num`}>{t('donut.pct', { percent: s.percent })}</span>
          {s.left === null ? null : s.left < 0n ? (
            <span className={`${styles.note} ${styles.over}`}>
              <WarnIcon size={14} />
              {t('donut.over', { amount: money(-s.left) })}
            </span>
          ) : (
            <span className={styles.note}>{t('donut.left', { amount: money(s.left) })}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
