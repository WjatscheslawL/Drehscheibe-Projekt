/** Kleiner Brevo-API-Client (nur die Aufrufe, die wir brauchen). */
import { HttpError, type Env } from './env.ts';

const BASE = 'https://api.brevo.com/v3';

export async function brevo<T = unknown>(env: Pick<Env, 'BREVO_API_KEY'>, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    method: init.method ?? 'GET',
    headers: {
      'api-key': env.BREVO_API_KEY,
      accept: 'application/json',
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = undefined;
  try { data = text ? JSON.parse(text) : undefined; } catch { /* kein JSON */ }
  if (!res.ok) {
    if (res.status === 401) throw new HttpError(502, 'Brevo lehnt den API-Schlüssel ab. Bitte BREVO_API_KEY prüfen.');
    const msg = (data as { message?: string })?.message ?? `Fehler ${res.status}`;
    throw new HttpError(502, `Brevo: ${msg}`);
  }
  return data as T;
}
