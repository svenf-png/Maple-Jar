import { Link } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { usePendingRows } from '../../data/pending';
import { useBudgets, useCategories, useEntries, useFixedCosts, useIncomes } from '../../data/repos';
import { useReadySession } from '../../data/use-session';
import { type MonthSummary, monthSummary } from '../../domain/budget';
import { categorySplit } from '../../domain/category-split';
import { monthOf } from '../../domain/model';
import { type MonthIncome, monthIncome } from '../../domain/month-income';
import {
  formatApprox,
  formatMoney,
  formatMoneyShort,
  formatMoneySplit,
  formatMonth,
} from '../../i18n/format';
import { getLocale, type Locale, t, useLang } from '../../i18n/t';
import { CheckIcon, WarnIcon } from '../../icons/ui-icons';
import { useEntryRate } from '../../platform/use-fx';
import { useMedia } from '../../platform/use-media';
import { Card, ProgressBar } from '../../ui';
import { BudgetRowView } from '../shared/BudgetRowView';
import { EntryRow } from '../shared/EntryRow';
import { historyForCategory, todayIso } from '../shared/helpers';
import { useRememberReturnPath } from '../shared/return-path';
import { CategoryDonutChart, CategoryLegend } from './CategoryDonut';
import { CoachMark } from './CoachMark';
import { ConflictBanner } from './ConflictBanner';
import { DueNext } from './DueNext';
import { GoalCards } from './GoalCards';
import { InstallHint } from './InstallHint';
import styles from './OverviewPage.module.css';

/** Hero-Betrag: Zahl und Währungssymbol als getrennte Spans in einem nowrap-Container. */
function HeroAmount({
  minor,
  locale,
  className,
}: {
  minor: bigint;
  locale: Locale;
  className: string;
}) {
  const { amount, symbol, symbolFirst, sign } = formatMoneySplit(minor, 'CAD', locale);
  const cur = <span className={styles.bigCur}>{symbol}</span>;
  return (
    <div className={`${className} num`}>
      {sign ? <span>{sign}</span> : null}
      {symbolFirst ? cur : null}
      <span>{amount}</span>
      {symbolFirst ? null : cur}
    </div>
  );
}

/** Einkommen des Monats bis heute: bewusst unauffällig, als Zeile wie „Pro Tag möglich“. */
function IncomeRow({ income, locale }: { income: MonthIncome; locale: Locale }) {
  if (income.cadMinor <= 0n) return null;
  const text = formatMoney(income.cadMinor, 'CAD', locale);
  return (
    <div className={`${styles.perDay} ${styles.rowBetween}`}>
      <span className={styles.muted}>{t('overview.income')}</span>
      <span className={`${styles.muted} num`}>
        {income.approximate ? formatApprox(text) : text}
      </span>
    </div>
  );
}

/** Alle verbuchten Ausgaben des Monats; darunter die Aufteilung mit/ohne Budget, sobald es Ausgaben ohne Budget gibt. */
function TotalSpentRow({ summary, locale }: { summary: MonthSummary; locale: Locale }) {
  if (summary.monthSpent <= 0n) return null;
  return (
    <div className={styles.perDay}>
      <div className={styles.rowBetween}>
        <span className={styles.muted}>{t('overview.totalSpent')}</span>
        <strong className="num">{formatMoney(summary.monthSpent, 'CAD', locale)}</strong>
      </div>
      {summary.unbudgetedSpent !== 0n ? (
        <span className={`${styles.subline} num`}>
          {t('overview.totalSplit', {
            budgeted: formatMoney(summary.totalSpent, 'CAD', locale),
            unbudgeted: formatMoney(summary.unbudgetedSpent, 'CAD', locale),
          })}
        </span>
      ) : null}
    </div>
  );
}

export function OverviewPage() {
  useLang();
  useRememberReturnPath();
  const locale = getLocale();
  const desktop = useMedia('(min-width: 1024px)');
  const { household } = useReadySession();
  const pendingRows = usePendingRows();
  const categories = useCategories();
  const budgets = useBudgets();
  const entries = useEntries();
  const today = todayIso();
  const fixedCosts = useFixedCosts();
  const provider = household.settings.fxProvider;
  const todayRate = useEntryRate('EUR', today, provider).rate;
  const income = monthIncome(useIncomes(), today, todayRate);
  const month = monthOf(today);
  const split = categorySplit({ categories, budgets, entries, month });
  const showSplit = split.totalCadMinor > 0n;
  const live = entries.filter((e) => !e.deleted);
  const summary = monthSummary({ categories, budgets, entries, month, today });
  const recent = [...live]
    .sort((a, b) =>
      a.bookedOn === b.bookedOn ? (a.hlc < b.hlc ? 1 : -1) : a.bookedOn < b.bookedOn ? 1 : -1,
    )
    .slice(0, 5);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const hasBudgets = summary.totalLimit > 0n;
  const place = household.settings.placeLabel;

  const steps = [
    { key: 'categories', done: categories.length > 0, to: '/kategorien' },
    { key: 'budgets', done: hasBudgets, to: '/budgets' },
    { key: 'entry', done: live.length > 0, to: '/erfassen' },
  ] as const;
  const onboarding = steps.some((s) => !s.done) && live.length === 0;

  const pct = hasBudgets ? Number((summary.totalSpent * 100n) / summary.totalLimit) : 0;
  const stateWarn = summary.state === 'near' || summary.state === 'over';

  return (
    <>
      <PageHeader title={formatMonth(month, locale)} showMeta={!desktop} />
      <div className={styles.stack}>
        <ConflictBanner />
        <InstallHint />
        {onboarding ? (
          <Card className={styles.card}>
            <section className={styles.welcome} aria-labelledby="welcome-title">
              <h2 id="welcome-title" className="type-title2">
                {place ? t('onboarding.welcomePlace', { place }) : t('onboarding.welcome')}
              </h2>
              <p className={styles.muted}>{t('onboarding.intro')}</p>
              <ol className={styles.steps}>
                {steps.map((s, i) => (
                  <li key={s.key} className={styles.step}>
                    <span className={`${styles.badge} ${s.done ? styles.badgeDone : ''}`}>
                      {s.done ? <CheckIcon size={16} /> : i + 1}
                    </span>
                    <span className={styles.stepText}>{t(`onboarding.step.${s.key}`)}</span>
                    {s.done ? (
                      <span className={styles.muted}>{t('onboarding.done')}</span>
                    ) : (
                      <Link to={s.to} className={styles.stepLink}>
                        {t('onboarding.go')}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          </Card>
        ) : null}

        {hasBudgets ? (
          <Card className={styles.card}>
            <section className={styles.hero} aria-label={t('overview.available')}>
              <div className={styles.heroTop}>
                <span className={styles.muted}>{t('overview.available')}</span>
                <span className={`${styles.pill} ${stateWarn ? styles.pillWarn : styles.pillOk}`}>
                  {stateWarn ? <WarnIcon size={14} /> : <CheckIcon size={14} />}
                  {t(`overview.state.${summary.state === 'none' ? 'ok' : summary.state}`)}
                </span>
              </div>
              <div className={styles.heroMain}>
                <HeroAmount
                  minor={summary.remaining}
                  locale={locale}
                  className={`${styles.big} ${showSplit ? styles.bigWithChart : ''}`}
                />
                {showSplit ? <CategoryDonutChart split={split} total={summary.monthSpent} /> : null}
              </div>
              <ProgressBar
                value={pct}
                label={t('overview.available')}
                tone={stateWarn ? 'warn' : 'ok'}
              />
              <div className={`${styles.heroMeta} num`}>
                <span>
                  {t('overview.spentOf', {
                    spent: formatMoneySplit(summary.totalSpent, 'CAD', locale, { trimWhole: true })
                      .amount,
                    limit: formatMoneyShort(summary.totalLimit, 'CAD', locale),
                  })}
                </span>
                <span>
                  {summary.daysLeft === 1
                    ? t('overview.daysLeft.one')
                    : t('overview.daysLeft', { count: summary.daysLeft })}
                </span>
              </div>
              <div className={`${styles.perDay} ${styles.rowBetween}`}>
                <span className={styles.muted}>{t('overview.perDay')}</span>
                <strong className="num">{formatMoney(summary.perDay, 'CAD', locale)}</strong>
              </div>
              <IncomeRow income={income} locale={locale} />
              <TotalSpentRow summary={summary} locale={locale} />
              {showSplit ? (
                <div className={styles.perDay}>
                  <span className={styles.muted}>{t('donut.title')}</span>
                  <CategoryLegend split={split} />
                </div>
              ) : null}
            </section>
          </Card>
        ) : showSplit ? (
          <Card className={styles.card}>
            <section className={styles.hero} aria-label={t('donut.title')}>
              <div className={styles.heroMain}>
                <span className={styles.donutTitle}>{t('donut.title')}</span>
                <CategoryDonutChart split={split} total={summary.monthSpent} />
              </div>
              <CategoryLegend split={split} />
              <IncomeRow income={income} locale={locale} />
            </section>
          </Card>
        ) : null}

        <div className={styles.grid}>
          <section className={styles.section} aria-labelledby="budgets-title">
            <div className={styles.sectionHead}>
              <h2 id="budgets-title" className="type-title2">
                {t('overview.budgets')}
              </h2>
              <Link to="/budgets" className={styles.link}>
                {summary.rows.length > 0
                  ? t('overview.allBudgets', { count: summary.rows.length })
                  : t('overview.setBudgets')}
              </Link>
            </div>
            {summary.rows.length > 0 ? (
              <Card className={styles.list}>
                {summary.rows.slice(0, 5).map((row) => (
                  <BudgetRowView
                    key={row.category.id}
                    row={row}
                    to={historyForCategory(row.category.id)}
                  />
                ))}
              </Card>
            ) : (
              <p className={styles.muted}>{t('overview.noBudgets')}</p>
            )}
          </section>

          <GoalCards today={today} />

          <DueNext
            fixedCosts={fixedCosts}
            entries={entries}
            categories={categories}
            members={household.members}
            displayRate={todayRate}
            provider={provider}
            today={today}
          />

          <section className={styles.section} aria-labelledby="recent-title">
            <div className={styles.sectionHead}>
              <h2 id="recent-title" className="type-title2">
                {t('overview.recent')}
              </h2>
              <Link to="/verlauf" className={styles.link}>
                {t('overview.history')}
              </Link>
            </div>
            {recent.length > 0 ? (
              <Card className={styles.list}>
                {recent.map((e) => (
                  <EntryRow
                    key={e.id}
                    entry={e}
                    category={byId.get(e.categoryId)}
                    members={household.members}
                    pending={pendingRows.has(`entry:${e.id}`)}
                  />
                ))}
              </Card>
            ) : (
              <Card className={styles.list}>
                <div className={styles.emptyRow}>
                  <strong>{t('onboarding.noEntries')}</strong>
                  <span className={styles.muted}>{t('onboarding.noEntriesHint')}</span>
                </div>
              </Card>
            )}
          </section>
        </div>
      </div>
      {onboarding && !desktop ? <CoachMark /> : null}
    </>
  );
}
