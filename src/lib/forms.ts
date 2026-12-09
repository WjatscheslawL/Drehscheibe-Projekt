/** Kleine Helfer für barrierearme Formular-Fehlermeldungen. */

export function fieldError(form: HTMLFormElement, name: string, message: string | null) {
  const input = form.elements.namedItem(name) as HTMLInputElement | null;
  const out = form.querySelector<HTMLElement>(`[data-error-for="${name}"]`);
  input?.setAttribute('aria-invalid', String(Boolean(message)));
  if (out) out.textContent = message ?? '';
}

export function formStatus(form: HTMLFormElement, kind: 'error' | 'success' | null, message = '') {
  const el = form.querySelector<HTMLElement>('.form-status');
  if (!el) return;
  if (kind) el.dataset.kind = kind;
  el.textContent = message;
}

export function setBusy(form: HTMLFormElement, busy: boolean, busyLabel: string) {
  const btn = form.querySelector<HTMLButtonElement>('button[type=submit]');
  if (!btn) return;
  btn.dataset.label ??= btn.textContent ?? '';
  btn.disabled = busy;
  btn.textContent = busy ? busyLabel : btn.dataset.label;
}

/** Nur interne Weiterleitungen erlauben (Schutz vor Open-Redirect). */
export function safeNext(fallback = '/konto/'): string {
  const next = new URLSearchParams(location.search).get('next') ?? '';
  return next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
