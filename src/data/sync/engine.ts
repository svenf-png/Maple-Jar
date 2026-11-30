import {
  AuthError,
  ForbiddenError,
  NetworkError,
  RateLimitError,
  type RequestStep,
  ServerError,
  TransportError,
} from '../remote/sync-transport';

// --- Zustandsmaschine (rein) -------------------------------------------------

export type SyncProblem = 'network' | 'auth' | 'forbidden' | 'rate' | 'server';

/**
 * Ursache für die Diagnose. `deviceOffline`: das Gerät meldet kein Netz, es wurde nichts gesendet. `fetch`: die Anfrage
 * kam ohne Antwort zurück. `timeout`: eigenes Zeitlimit. `http`: Antwort mit Fehlerstatus. `auth`: Anmeldung abgelehnt.
 */
export type FailureCause = 'deviceOffline' | 'fetch' | 'timeout' | 'http' | 'auth' | 'other';

/** Letzter Sync-Fehler, nur zur Anzeige. Enthält nie URL, Token oder Antwortkörper. */
export interface SyncFailure {
  at: number;
  problem: SyncProblem;
  step: RequestStep | null;
  cause: FailureCause;
  status: number | null;
}

export interface SyncState {
  running: boolean;
  online: boolean;
  problem: SyncProblem | null;
  pending: number;
  lastSyncAt: number | null;
  lastFailure: SyncFailure | null;
}

export type SyncAction =
  | { type: 'start' }
  | { type: 'success'; at: number }
  | { type: 'failure'; problem: SyncProblem; detail?: SyncFailure }
  | { type: 'online'; online: boolean }
  | { type: 'pending'; count: number }
  | { type: 'reauthenticated' };

export const initialSyncState: SyncState = {
  running: false,
  online: true,
  problem: null,
  pending: 0,
  lastSyncAt: null,
  lastFailure: null,
};

export function reduceSync(state: SyncState, action: SyncAction): SyncState {
  switch (action.type) {
    case 'start':
      return { ...state, running: true };
    case 'success':
      return { ...state, running: false, problem: null, lastSyncAt: action.at };
    case 'failure':
      return {
        ...state,
        running: false,
        problem: action.problem,
        lastFailure: action.detail ?? state.lastFailure,
      };
    case 'online':
      return { ...state, online: action.online };
    case 'pending':
      return { ...state, pending: action.count };
    case 'reauthenticated':
      return { ...state, problem: state.problem === 'auth' ? null : state.problem };
  }
}

export type SyncStatus =
  | { kind: 'reauth' }
  | { kind: 'offline'; pending: number }
  | { kind: 'error' }
  | { kind: 'pending'; count: number }
  | { kind: 'connected' };

/** Anzeige-Status. Reihenfolge: Anmeldung > Offline > Fehler > ausstehend > verbunden. */
export function statusOf(state: SyncState): SyncStatus {
  if (state.problem === 'auth') return { kind: 'reauth' };
  if (!state.online || state.problem === 'network')
    return { kind: 'offline', pending: state.pending };
  if (state.problem) return { kind: 'error' };
  if (state.pending > 0) return { kind: 'pending', count: state.pending };
  return { kind: 'connected' };
}

export function classify(err: unknown): SyncProblem {
  if (err instanceof AuthError) return 'auth';
  if (err instanceof NetworkError) return 'network';
  if (err instanceof ForbiddenError) return 'forbidden';
  if (err instanceof RateLimitError) return 'rate';
  if (err instanceof ServerError) return 'server';
  return 'server';
}

export function describeFailure(err: unknown, at: number): SyncFailure {
  const problem = classify(err);
  const step = err instanceof TransportError ? err.step : null;
  const base = { at, problem, step, status: null };
  if (err instanceof NetworkError) return { ...base, cause: err.reason };
  if (err instanceof AuthError) return { ...base, cause: 'auth' };
  if (err instanceof ServerError) return { ...base, cause: 'http', status: err.status };
  if (err instanceof ForbiddenError) return { ...base, cause: 'http', status: 403 };
  if (err instanceof RateLimitError) return { ...base, cause: 'http', status: 429 };
  return { ...base, cause: 'other' };
}

/** Das Gerät meldet kein Netz (`navigator.onLine === false`): Es wurde gar keine Anfrage gestellt. */
export const deviceOfflineFailure = (at: number): SyncFailure => ({
  at,
  problem: 'network',
  step: null,
  cause: 'deviceOffline',
  status: null,
});
