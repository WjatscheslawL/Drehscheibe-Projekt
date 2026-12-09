import { HttpError } from './env.ts';

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS },
  });
}

/** Fehler einheitlich als { error: "…" } zurückgeben. Interna landen nur im Log. */
export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return json({ error: err.message }, err.status);
  console.error('[functions] Unerwarteter Fehler', err);
  return json({ error: 'Interner Fehler. Bitte später erneut versuchen.' }, 500);
}

export async function readJson<T>(request: Request, maxBytes = 100_000): Promise<T> {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'Die Anfrage ist zu groß.');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, 'Ungültige Anfrage (kein JSON).');
  }
}
