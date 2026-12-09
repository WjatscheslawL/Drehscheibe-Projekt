/**
 * Umgebungsvariablen und Bindungen der Cloudflare Pages Functions.
 * Einrichtung: docs/EINRICHTUNG.md, Abschnitt 7.
 *
 * Geheimnisse (BREVO_API_KEY) werden im Cloudflare-Dashboard als
 * "verschlüsselt" hinterlegt und gelangen NIE in den Browser.
 */
export interface Env {
  /** Firebase-Projekt-ID, z. B. "drehscheibe-12ab3" – zum Prüfen der Login-Tokens */
  FIREBASE_PROJECT_ID: string;
  /** Brevo-API-Schlüssel (geheim!) */
  BREVO_API_KEY: string;
  /** ID der Brevo-Liste mit den Newsletter-Abonnenten */
  BREVO_LIST_ID: string;
  /** Absender – muss in Brevo als Absender bestätigt sein */
  BREVO_SENDER_EMAIL: string;
  BREVO_SENDER_NAME: string;
  /** Workers-KV-Speicher für Bilder und Versandsperren */
  SPEICHER: KVNamespace;
}

/** Was die Admin-Middleware über den angemeldeten Admin weitergibt. */
export interface AdminData extends Record<string, unknown> {
  admin: { uid: string; email: string };
}

export function requireEnv(env: Partial<Env>, ...keys: (keyof Env)[]) {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) {
    throw new HttpError(500, `Server nicht vollständig eingerichtet. Es fehlt: ${missing.join(', ')} (siehe docs/EINRICHTUNG.md).`);
  }
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
