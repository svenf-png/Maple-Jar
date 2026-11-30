import type { Household, HouseholdSettings, MemberColor } from '../household';

export interface Session {
  accessToken: string;
  refreshToken: string;
  userId: string;
}

/** Ereignis, wie es über die Leitung geht (Spalten in camelCase). Die Leseseite prüft danach mit Zod. */
export interface WireEvent {
  v: number;
  id: string;
  hlc: string;
  device: string;
  author: string;
  entity: string;
  rowId: string;
  op: string;
  base: string[];
  data?: Record<string, unknown>;
}

export type PulledEvent = WireEvent & { seq: number };

export interface HouseholdStatus {
  exists: boolean;
  memberCount: number;
  isMember: boolean;
}

export interface ProfileInput {
  displayName: string;
  color: MemberColor;
  locale: 'de-DE' | 'en-CA';
}

export interface HouseholdInput extends ProfileInput {
  settings: HouseholdSettings;
}

export type HouseholdRow = Household;

export interface SyncTransport {
  /** Bildet intern die synthetische Adresse aus dem Benutzernamen. */
  signIn(username: string, password: string): Promise<Session>;
  /** Löst den Refresh-Token ein (rotiert). Wirft AuthError, wenn das nicht gelingt. */
  refresh(): Promise<Session>;
  /** Auch für Konten, die noch nicht Mitglied sind. */
  getStatus(): Promise<HouseholdStatus>;
  /** null = nicht eingerichtet oder kein Mitglied. */
  getHousehold(): Promise<HouseholdRow | null>;
  createHousehold(input: HouseholdInput): Promise<HouseholdRow>;
  joinHousehold(profile: ProfileInput): Promise<HouseholdRow>;
  /** Idempotent: Duplikate auf `id` werden ignoriert. */
  pushEvents(events: WireEvent[]): Promise<void>;
  pullEvents(afterSeq: number, limit: number): Promise<PulledEvent[]>;
  keepAlive?(): Promise<void>;
}

/** Welche Anfrage gescheitert ist (für die Diagnose). Nie URL, Token oder Körper. */
export type RequestStep =
  | 'signIn'
  | 'refresh'
  | 'status'
  | 'household'
  | 'setup'
  | 'join'
  | 'push'
  | 'pull'
  | 'keepAlive';

/** Gemeinsame Basis der Transportfehler. `step` setzt der Transport, sobald er die Anfrage kennt. */
export class TransportError extends Error {
  step: RequestStep | null = null;
}

// Fehlermeldungen sind fest: nie Token, Schlüssel, URL oder Antwortkörper.
export class AuthError extends TransportError {
  override name = 'AuthError';
  constructor() {
    super('Authentication failed');
  }
}

export class ForbiddenError extends TransportError {
  override name = 'ForbiddenError';
  constructor() {
    super('Access denied');
  }
}

export class RateLimitError extends TransportError {
  override name = 'RateLimitError';
  /** Zeitpunkt, ab dem wieder Anfragen möglich sind (oder null, wenn unbekannt). */
  readonly resetAt: Date | null;
  constructor(resetAt: Date | null = null) {
    super('Rate limit exceeded');
    this.resetAt = resetAt;
  }
}

/**
 * `fetch` hat keine Antwort geliefert. `reason` `timeout`: eigenes Zeitlimit abgelaufen. `fetch`: die Anfrage selbst ist
 * gescheitert (kein Netz, Name nicht auflösbar, Verbindung abgebrochen, Antwort ohne CORS-Header). Der Browser
 * unterscheidet die letzten Fälle bewusst nicht.
 */
export class NetworkError extends TransportError {
  override name = 'NetworkError';
  readonly reason: 'fetch' | 'timeout';
  constructor(reason: 'fetch' | 'timeout' = 'fetch') {
    super('Network unavailable');
    this.reason = reason;
  }
}

export class ServerError extends TransportError {
  override name = 'ServerError';
  /** Nur der Statuscode, nie der Körper. */
  readonly status: number;
  constructor(status = 500) {
    super('Server error');
    this.status = status;
  }
}
