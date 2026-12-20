import { withTimeout } from './withTimeout';

const UMAMI_BASE = 'https://analytics.lailai.one';
const UMAMI_SHARE_SLUG = 'DDd09iBEYOQw2k9L';

export const UMAMI_DASHBOARD_URL = `${UMAMI_BASE}/share/${UMAMI_SHARE_SLUG}`;

const SESSION_STORAGE_KEY = 'umami_share_session_v1';
const SESSION_TTL_MS = 60 * 60 * 1000;
const SESSION_REQUEST_TIMEOUT_MS = 15000;

interface ShareSession {
  token: string;
  websiteId: string;
}

interface CachedSession {
  data: ShareSession;
  expiresAt: number;
}

let pendingSession: Promise<ShareSession> | null = null;

function readSessionCache(): ShareSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as CachedSession;
    if (
      !cached ||
      typeof cached.expiresAt !== 'number' ||
      cached.expiresAt <= Date.now() ||
      !cached.data?.token ||
      !cached.data?.websiteId
    ) {
      return null;
    }
    return cached.data;
  } catch {
    return null;
  }
}

function writeSessionCache(data: ShareSession): void {
  if (typeof window === 'undefined') return;
  try {
    const cached: CachedSession = {
      data,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // sessionStorage may be unavailable
  }
}

function invalidateSession(session: ShareSession): void {
  if (typeof window === 'undefined') return;
  const cached = readSessionCache();
  // A late rejection for an old token must not clear a newer session.
  if (cached?.token !== session.token || cached.websiteId !== session.websiteId) return;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // sessionStorage may be unavailable
  }
}

async function fetchShareSession(): Promise<ShareSession> {
  // Callers can cancel independently. Bound the shared request through the last body byte.
  const data = await withTimeout(
    async (signal) => {
      const res = await fetch(`${UMAMI_BASE}/api/share/${encodeURIComponent(UMAMI_SHARE_SLUG)}`, {
        signal,
      });
      if (!res.ok) throw new Error(`Umami share session request failed: ${res.status}`);
      return (await res.json()) as Partial<ShareSession>;
    },
    undefined,
    SESSION_REQUEST_TIMEOUT_MS
  );
  if (!data?.token || !data.websiteId) {
    throw new Error('Umami share session response missing token or websiteId');
  }
  const session: ShareSession = {
    token: data.token,
    websiteId: data.websiteId,
  };
  writeSessionCache(session);
  return session;
}

function waitForSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    const error = new Error('The operation was aborted');
    error.name = 'AbortError';
    return Promise.reject(error);
  }

  return new Promise<T>((resolve, reject) => {
    const abort = () => {
      signal.removeEventListener('abort', abort);
      const error = new Error('The operation was aborted');
      error.name = 'AbortError';
      reject(error);
    };
    signal.addEventListener('abort', abort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', abort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      }
    );
  });
}

async function getShareSession(signal?: AbortSignal): Promise<ShareSession> {
  signal?.throwIfAborted();
  const cached = readSessionCache();
  if (cached) return cached;
  if (pendingSession) return waitForSignal(pendingSession, signal);

  pendingSession = fetchShareSession().finally(() => {
    pendingSession = null;
  });
  return waitForSignal(pendingSession, signal);
}

type SearchParamValue = string | number | boolean | undefined | null;

function buildSearch(params?: Record<string, SearchParamValue>): string {
  if (!params) return '';
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== ''
  );
  if (entries.length === 0) return '';
  const usp = new URLSearchParams();
  for (const [k, v] of entries) {
    usp.set(k, String(v));
  }
  return `?${usp.toString()}`;
}

async function umamiFetch(
  pathTemplate: string,
  params?: Record<string, SearchParamValue>,
  init?: Omit<RequestInit, 'headers'>
): Promise<Response> {
  const signal = init?.signal ?? undefined;
  const request = (session: ShareSession) =>
    fetch(`${UMAMI_BASE}${pathTemplate.replace('{id}', session.websiteId)}${buildSearch(params)}`, {
      ...init,
      headers: {
        'x-umami-share-token': session.token,
        'x-umami-share-context': '1',
      },
    });

  let session = await getShareSession(signal);
  let response = await request(session);
  if (response.status !== 401 && response.status !== 403) return response;

  signal?.throwIfAborted();
  invalidateSession(session);
  session = await getShareSession(signal);
  response = await request(session);
  if (response.status === 401 || response.status === 403) invalidateSession(session);
  return response;
}

export async function umamiFetchJson<T>(
  pathTemplate: string,
  params?: Record<string, SearchParamValue>,
  init?: Omit<RequestInit, 'headers'>
): Promise<T> {
  const res = await umamiFetch(pathTemplate, params, init);
  if (!res.ok) {
    throw new Error(`Umami request failed: ${res.status}`);
  }
  return (await res.json()) as T;
}
