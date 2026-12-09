/**
 * Prüft Firebase-Login-Tokens (ID-Tokens) ohne Firebase-Admin-SDK –
 * nur mit der Web-Crypto-API, die in Cloudflare Workers eingebaut ist.
 *
 * Ablauf nach der offiziellen Firebase-Dokumentation:
 *  1. Signatur mit Googles öffentlichen Schlüsseln prüfen (RS256)
 *  2. aud = Projekt-ID, iss = https://securetoken.google.com/<Projekt-ID>
 *  3. Token nicht abgelaufen, nicht aus der Zukunft, sub gesetzt
 */
import { HttpError } from './env.ts';

export const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface FirebaseClaims {
  sub: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  auth_time: number;
  email?: string;
  email_verified?: boolean;
  admin?: boolean;
  [key: string]: unknown;
}

interface KeyCache { keys: Map<string, CryptoKey>; expiresAt: number }
let keyCache: KeyCache | null = null;

/** Nur für Tests: Schlüssel-Zwischenspeicher leeren */
export function resetKeyCache() { keyCache = null; }

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
function decodeJson<T>(part: string): T {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(part))) as T;
}

async function loadKeys(now: number): Promise<Map<string, CryptoKey>> {
  if (keyCache && keyCache.expiresAt > now) return keyCache.keys;
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new HttpError(503, 'Anmeldeprüfung vorübergehend nicht möglich.');
  const body = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] };
  const keys = new Map<string, CryptoKey>();
  for (const jwk of body.keys ?? []) {
    keys.set(jwk.kid, await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
  }
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('Cache-Control') ?? '')?.[1] ?? 3600);
  keyCache = { keys, expiresAt: now + Math.min(maxAge, 6 * 3600) };
  return keys;
}

export async function verifyFirebaseIdToken(token: string, projectId: string, now = Math.floor(Date.now() / 1000)): Promise<FirebaseClaims> {
  const invalid = () => new HttpError(401, 'Anmeldung ungültig oder abgelaufen. Bitte neu anmelden.');
  const parts = token.split('.');
  if (parts.length !== 3) throw invalid();

  let header: { alg?: string; kid?: string };
  let claims: FirebaseClaims;
  try {
    header = decodeJson(parts[0]);
    claims = decodeJson(parts[1]);
  } catch {
    throw invalid();
  }
  if (header.alg !== 'RS256' || !header.kid) throw invalid();

  let keys = await loadKeys(now);
  if (!keys.has(header.kid)) {
    keyCache = null; // Google rotiert Schlüssel – einmal neu laden
    keys = await loadKeys(now);
  }
  const key = keys.get(header.kid);
  if (!key) throw invalid();

  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    b64urlToBytes(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!ok) throw invalid();

  const skew = 60; // Sekunden Toleranz für leicht abweichende Uhren
  if (claims.aud !== projectId) throw invalid();
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw invalid();
  if (typeof claims.exp !== 'number' || claims.exp <= now) throw invalid();
  if (typeof claims.iat !== 'number' || claims.iat > now + skew) throw invalid();
  if (typeof claims.auth_time !== 'number' || claims.auth_time > now + skew) throw invalid();
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) throw invalid();
  return claims;
}
