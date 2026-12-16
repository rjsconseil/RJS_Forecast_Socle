// Contrats TypeScript partagés entre l'API Node et le site Angular (Palier 4B).
// Source unique des enveloppes HTTP transverses (erreurs, santé, observabilité, session).

export interface ApiErrorBody {
  code: string;
  action: string | null;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

export interface HealthStatus {
  status: 'ok' | 'draining' | 'unavailable' | 'degraded';
  engine?: string;
  auth?: 'local' | 'required';
  upstreams?: number;
  healthy?: number;
}

export interface AuthAccountSummary {
  email: string;
  role: 'admin' | 'member';
}

export interface AuthStatus {
  mode: 'local' | 'required';
  user: { id: string; label: string } | null;
  account: AuthAccountSummary | null;
}

export interface RuntimeMetrics {
  status: 'ok' | 'draining';
  instanceId: string;
  draining: boolean;
  engine: string;
  auth: 'local' | 'required';
  uptimeSeconds: number;
  requests: number;
  errors4xx: number;
  errors5xx: number;
  sse: { active: number; max: number; maxPerUser: number };
  store: {
    loadedPartitions: number;
    maxPartitions: number;
    fullMode: boolean;
    stats: { loads: number; commits: number; retries: number; evictions: number };
  };
  pg: {
    total: number;
    idle: number;
    waiting: number;
    errors: number;
    listenConnected: boolean;
  } | null;
}
