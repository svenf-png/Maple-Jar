import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { retrySync } from '../data/sync/control';
import { useSyncState, useSyncStatus } from '../data/sync/status-store';
import { t, useLang } from '../i18n/t';
import { CloudOkIcon, CloudUpIcon } from '../icons/ui-icons';
import { StatusPill } from '../ui';
import styles from './SyncStatusPill.module.css';
import { WifiOffIcon } from './status-icons';

/** Sync-Status: immer Symbol plus Text, nie nur Farbe (verbunden: Icon-Button 44 × 44 mit Beschriftung). Die Live-Region steht vor dem Inhalt. */
export function SyncStatusPill() {
  useLang();
  const status = useSyncStatus();
  const { running } = useSyncState();
  const connectedLabel = t(running ? 'status.syncing' : 'status.synced');
  let content: ReactNode;
  switch (status.kind) {
    case 'reauth':
      content = (
        <Link to="/anmelden" className={styles.hit}>
          <StatusPill variant="warn">{t('status.reauth')}</StatusPill>
        </Link>
      );
      break;
    case 'offline':
      // Antippbar: startet sofort einen neuen Versuch, statt auf das 60-s-Intervall zu warten.
      content = (
        <button type="button" className={styles.hit} onClick={() => retrySync()} disabled={running}>
          <StatusPill variant="neutral" icon={WifiOffIcon}>
            {running
              ? t('status.syncing')
              : status.pending > 0
                ? t('status.offlinePending', { count: status.pending })
                : t('status.offline')}
          </StatusPill>
        </button>
      );
      break;
    case 'error':
      content = (
        <button type="button" className={styles.hit} onClick={() => retrySync()} disabled={running}>
          <StatusPill variant="warn">
            {t(running ? 'status.syncing' : 'status.errorRetry')}
          </StatusPill>
        </button>
      );
      break;
    case 'pending':
      content = (
        <StatusPill variant="info" icon={CloudUpIcon}>
          {t('status.pending', { count: status.count })}
        </StatusPill>
      );
      break;
    case 'connected':
      content = (
        <button
          type="button"
          className={styles.iconBtn}
          // Name bleibt fest, damit die Live-Region nicht bei jedem Sync-Lauf vorliest; der Tooltip zeigt den Lauf.
          aria-label={t('status.synced')}
          title={connectedLabel}
          onClick={() => void import('../data/sync/runtime').then((r) => r.requestSync())}
        >
          <CloudOkIcon size={22} />
        </button>
      );
      break;
  }
  return (
    <span role="status" className={styles.live}>
      {content}
    </span>
  );
}
