import { lazy, type ReactNode, Suspense, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { deleteEntry, restoreEntry } from '../../data/actions';
import { db } from '../../data/db';
import { usePendingRows } from '../../data/pending';
import { useCategories, useEntries } from '../../data/repos';
import { useReadySession } from '../../data/use-session';
import { filterEntries, groupByDay, type Period, totalsByCategory } from '../../domain/history';
import { formatMoney } from '../../i18n/format';
import { getLocale, t, useLang } from '../../i18n/t';
import { ChevronRightIcon, SearchIcon } from '../../icons/ui-icons';
import { useMedia } from '../../platform/use-media';
import { Card, Segmented, SwipeRow, useToast } from '../../ui';
import { EntryRow } from '../shared/EntryRow';
import { dayLabel, todayIso } from '../shared/helpers';
import { useRememberReturnPath } from '../shared/return-path';
import { ActivityFeed } from './ActivityFeed';
import { CategoryTotals } from './CategoryTotals';
import styles from './HistoryPage.module.css';
import { type HistoryFilters, parseHistoryParams, withHistoryParam } from './history-params';

// Tabelle nur für Desktop: nicht im initialen Bundle.
const HistoryTable = lazy(async () => ({
  default: (await import('./HistoryTable')).HistoryTable,
}));

/** Filter-Chip: gefüllt, wenn ein Filter aktiv ist, sonst umrandet. Das Auswahlfeld bleibt ein natives `select`. */
function FilterChip({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span className={`${styles.chip} ${active ? styles.chipActive : ''}`}>
      {children}
      <ChevronRightIcon size={14} />
    </span>
  );
}

export function HistoryPage() {
  useLang();
  const locale = getLocale();
  const toast = useToast();
  const desktop = useMedia('(min-width: 1024px)');
  const { household } = useReadySession();
  const pendingRows = usePendingRows();
  const categories = useCategories();
  const entries = useEntries();
  // Alle Filter stehen in der URL (`#/verlauf?kategorie=<id>&zeitraum=…`): verlinkbar, und Zurück aus einem Eintrag
  // stellt sie wieder her. useLocation/useNavigate statt useSearchParams: hält Router-Code aus dem initialen Bundle.
  const location = useLocation();
  const navigate = useNavigate();
  useRememberReturnPath();
  const filters = parseHistoryParams(location.search);
  const { tab, query, personId, period } = filters;
  const categoryId = categories.some((c) => c.id === filters.categoryId) ? filters.categoryId : '';
  const setFilter =
    <K extends keyof HistoryFilters>(key: K) =>
    (value: HistoryFilters[K]) =>
      void navigate({ search: withHistoryParam(location.search, key, value) }, { replace: true });
  const setTab = setFilter('tab');
  const setQuery = setFilter('query');
  const setCategoryId = setFilter('categoryId');
  const setPersonId = setFilter('personId');
  const setPeriod = setFilter('period');
  const today = todayIso();

  const filtered = useMemo(
    () =>
      filterEntries(
        entries,
        categories,
        { query, categoryId: categoryId || null, personId: personId || null, period },
        today,
      ),
    [entries, categories, query, categoryId, personId, period, today],
  );
  const groups = useMemo(() => groupByDay(filtered), [filtered]);
  const totals = useMemo(() => totalsByCategory(filtered), [filtered]);
  const byId = new Map(categories.map((c) => [c.id, c]));

  async function remove(id: string) {
    await deleteEntry(db, id);
    toast(t('history.deleted'), {
      label: t('history.undo'),
      onClick: () => {
        void restoreEntry(db, id);
      },
    });
  }

  return (
    <>
      <PageHeader title={t('history.title')} showMeta={!desktop} />
      <div className={styles.stack}>
        <div className={styles.narrow}>
          <Segmented
            fit
            label={t('history.tabs')}
            value={tab}
            options={[
              { value: 'entries', label: t('history.tab.entries') },
              { value: 'activity', label: t('history.tab.activity') },
            ]}
            onChange={setTab}
          />
        </div>
        {tab === 'activity' ? (
          <div className={styles.narrow}>
            <ActivityFeed />
          </div>
        ) : (
          <>
            <label className={styles.search}>
              <SearchIcon size={18} />
              <input
                type="search"
                placeholder={t('history.search')}
                aria-label={t('history.search')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className={styles.filters} role="group" aria-label={t('history.filters')}>
              <FilterChip active={period !== 'month'}>
                <select
                  aria-label={t('history.filter.period')}
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as Period)}
                >
                  <option value="month">{t('history.period.month')}</option>
                  <option value="last">{t('history.period.last')}</option>
                  <option value="all">{t('history.period.all')}</option>
                </select>
              </FilterChip>
              <FilterChip active={categoryId !== ''}>
                <select
                  aria-label={t('history.filter.category')}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">{t('history.filter.category')}</option>
                  {categories
                    .filter((c) => !c.deleted || c.id === categoryId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </FilterChip>
              <FilterChip active={personId !== ''}>
                <select
                  aria-label={t('history.filter.person')}
                  value={personId}
                  onChange={(e) => setPersonId(e.target.value)}
                >
                  <option value="">{t('history.filter.person')}</option>
                  {household.members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </FilterChip>
            </div>
            <div className={styles.narrow}>
              <CategoryTotals
                totals={totals}
                byId={byId}
                selectedId={categoryId}
                periodLabel={t(`history.period.${period}`)}
                onSelect={setCategoryId}
              />
            </div>
            {groups.length === 0 ? (
              <p className={styles.empty}>{t('history.empty')}</p>
            ) : desktop ? (
              <Suspense fallback={null}>
                <HistoryTable
                  entries={filtered}
                  categories={categories}
                  members={household.members}
                  onDelete={remove}
                />
              </Suspense>
            ) : (
              groups.map((g) => (
                <section
                  key={g.day}
                  className={styles.day}
                  aria-label={dayLabel(g.day, today, locale)}
                >
                  <div className={`${styles.dayHead} num`}>
                    <span>{dayLabel(g.day, today, locale)}</span>
                    <span>{formatMoney(g.total, 'CAD', locale)}</span>
                  </div>
                  <Card className={styles.list}>
                    {g.entries.map((e) => (
                      <SwipeRow
                        key={e.id}
                        actionLabel={t('history.delete')}
                        onAction={() => void remove(e.id)}
                      >
                        <EntryRow
                          entry={e}
                          category={byId.get(e.categoryId)}
                          members={household.members}
                          pending={pendingRows.has(`entry:${e.id}`)}
                        />
                      </SwipeRow>
                    ))}
                  </Card>
                </section>
              ))
            )}
          </>
        )}
      </div>
    </>
  );
}
