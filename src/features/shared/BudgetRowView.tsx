import { Link } from 'react-router';
import type { BudgetRow } from '../../domain/budget';
import { formatMoney, formatMoneyShort, formatMoneySplit } from '../../i18n/format';
import { getLocale, t } from '../../i18n/t';
import { WarnIcon } from '../../icons/ui-icons';
import { CategoryTile, ProgressBar } from '../../ui';
import styles from './BudgetRowView.module.css';

/**
 * Budgetzeile: Fortschritt, ab 80 % und bei Überschreitung Amber mit Icon und Text (nie Rot).
 * Mit `to` ist die ganze Zeile ein Link (z. B. in den Verlauf, gefiltert auf die Kategorie).
 */
export function BudgetRowView({ row, to }: { row: BudgetRow; to?: string }) {
  const locale = getLocale();
  const { state, pct, overBy } = row.status;
  const warn = state === 'near' || state === 'over';
  const note =
    state === 'over'
      ? t('budgets.state.over', { amount: formatMoney(overBy, 'CAD', locale) })
      : state === 'near'
        ? t('budgets.state.near', { pct })
        : null;
  const content = (
    <>
      <CategoryTile icon={row.category.icon} color={row.category.color} size={32} />
      <div className={styles.body}>
        <div className={styles.line}>
          <span className={styles.name}>{row.category.name}</span>
          <span className={`${styles.amounts} num`}>
            <strong>{formatMoneySplit(row.spent, 'CAD', locale).amount}</strong> /{' '}
            {formatMoneyShort(row.limit, 'CAD', locale)}
          </span>
        </div>
        <ProgressBar
          value={pct}
          label={`${row.category.name}: ${pct} %`}
          tone={warn ? 'warn' : 'cat'}
          color={row.category.color}
          height={6}
        />
        {note ? (
          <span className={styles.warn}>
            <WarnIcon size={15} />
            {note}
          </span>
        ) : null}
      </div>
    </>
  );
  return to ? (
    <Link to={to} className={`${styles.row} ${styles.link}`}>
      {content}
    </Link>
  ) : (
    <div className={styles.row}>{content}</div>
  );
}
