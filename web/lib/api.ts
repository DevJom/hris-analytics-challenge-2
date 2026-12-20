import { getToken } from './session';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the HRIS API from the server, sending the signed-in user's token. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  return apiWithToken<T>(path, await getToken(), init);
}

/** The proxy gets its cookie from NextRequest instead of the page's cookie store. */
export async function apiWithToken<T>(path: string, token: string | undefined, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    signal: AbortSignal.timeout(10000),
    ...init,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? `Request failed with status ${res.status}`);
  return body as T;
}
