// Contrats de types du noyau backend (Palier 4B) : utilisés par `tsc --checkJs` (`npm run api:check`)
// pour prévenir les erreurs d'options (ex. `maxAttempts` vs `max`) et sécuriser les interfaces critiques.

export interface ThrottleStore {
  count(key: string, since: number): number | Promise<number>;
  add(keys: string[], now: number, since: number): void | Promise<void>;
  clear(keys: string[]): void | Promise<void>;
}

export interface ThrottleOptions {
  max?: number;
  windowMs?: number;
  store?: ThrottleStore;
}

export interface SessionOptions {
  secret: string;
  previousSecret?: string | null;
  ttlHours?: number;
}

export interface HttpHandlerOptions {
  dataFile?: string;
  authMode?: 'local' | 'required';
  maxSse?: number;
  maxSsePerUser?: number;
  bodyLimit?: number;
}

export interface SocleContext {
  userId: string | null;
}

export interface PgPoolStats {
  total: number;
  idle: number;
  waiting: number;
  errors: number;
  listenConnected: boolean;
}
