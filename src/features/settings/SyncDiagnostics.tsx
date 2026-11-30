import { retrySync } from '../../data/sync/control';
import type { SyncFailure } from '../../data/sync/engine';
import { useSyncState } from '../../data/sync/status-store';
import { formatDateTime } from '../../i18n/format';
import { getLocale, t } from '../../i18n/t';
import { Button, ListRow } from '../../ui';

/** Beschreibt den Fehler ohne URL, Token oder Antwortkörper: Schritt und Ursache. */
export function failureText(f: SyncFailure): string {
  return t('settings.diagnostics.error', {
    step: t(`settings.diagnostics.step.${f.step ?? 'none'}`),
    cause: t(`settings.diagnostics.cause.${f.cause}`, { status: f.status ?? '' }),
  });
}

/** Sync-Zeilen der Diagnose: letzter Erfolg, letzter Fehler und ein Knopf zum sofortigen Versuch. */
export function SyncDiagnostics() {
  const { running, lastSyncAt, lastFailure } = useSyncState();
  const locale = getLocale();
  return (
    <>
      <ListRow
        title={t('settings.diagnostics.lastSync')}
        right={
          lastSyncAt === null ? t('settings.diagnostics.never') : formatDateTime(lastSyncAt, locale)
        }
      />
      <ListRow
        title={t('settings.diagnostics.lastError')}
        subtitle={lastFailure ? failureText(lastFailure) : undefined}
        right={
          lastFailure ? formatDateTime(lastFailure.at, locale) : t('settings.diagnostics.none')
        }
      />
      <Button variant="secondary" size="compact" busy={running} onClick={() => retrySync()}>
        {t(running ? 'status.syncing' : 'settings.diagnostics.retry')}
      </Button>
    </>
  );
}
