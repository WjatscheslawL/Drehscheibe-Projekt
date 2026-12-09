/**
 * Tests für die Server-Funktionen (Cloudflare Pages Functions).
 * Ausführen:  npm run test:functions
 *
 * Google (Schlüssel) und Brevo werden simuliert; es wird nichts verschickt.
 * Die Login-Tokens werden mit einem eigens erzeugten Testschlüssel signiert –
 * so wird die echte Signaturprüfung durchlaufen.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GOOGLE_JWKS_URL, resetKeyCache, verifyFirebaseIdToken } from '../functions/_lib/firebase-auth.ts';
import { onRequest as adminMiddleware } from '../functions/api/admin/_middleware.ts';
import { onRequestGet as uebersicht } from '../functions/api/admin/uebersicht.ts';
import { onRequestPost as sendTest } from '../functions/api/admin/newsletter/test.ts';
import { onRequestPost as senden } from '../functions/api/admin/newsletter/senden.ts';
import { onRequestPost as uploadBild } from '../functions/api/admin/bilder/index.ts';
import { onRequestDelete as deleteBild } from '../functions/api/admin/bilder/[key].ts';
import { onRequestGet as getBild } from '../functions/bilder/[key].ts';

const PROJECT = 'drehscheibe-test';
const now = () => Math.floor(Date.now() / 1000);

/* ---------- Testschlüssel & Token ---------- */

const keyPair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
) as CryptoKeyPair;
const otherPair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
) as CryptoKeyPair;
const publicJwk = { ...(await crypto.subtle.exportKey('jwk', keyPair.publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };

const b64url = (data: Uint8Array | string) =>
  Buffer.from(typeof data === 'string' ? new TextEncoder().encode(data) : data).toString('base64url');

async function makeToken(overrides: Record<string, unknown> = {}, opts: { kid?: string; key?: CryptoKey } = {}) {
  const t = now();
  const header = b64url(JSON.stringify({ alg: 'RS256', kid: opts.kid ?? 'test-key', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: 'uid-admin',
    iat: t - 10, exp: t + 3600, auth_time: t - 10, email: 'chef@beispiel.de', admin: true, ...overrides,
  }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', opts.key ?? keyPair.privateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(new Uint8Array(sig))}`;
}

/* ---------- Simulierte Außenwelt ---------- */

type Call = { url: string; method: string; body: any };
let calls: Call[] = [];
let brevoResponses: Record<string, { status: number; body?: unknown }> = {};

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? 'GET';
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  calls.push({ url, method, body });
  if (url === GOOGLE_JWKS_URL) {
    return new Response(JSON.stringify({ keys: [publicJwk] }), { headers: { 'Cache-Control': 'max-age=3600' } });
  }
  const path = url.replace('https://api.brevo.com/v3', '').split('?')[0];
  const r = brevoResponses[`${method} ${path}`];
  if (!r) return new Response(JSON.stringify({ message: 'nicht simuliert' }), { status: 404 });
  return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status });
}) as typeof fetch;

function makeKV() {
  const store = new Map<string, { value: any; metadata?: unknown }>();
  return {
    store,
    async get(k: string) { return store.get(k)?.value ?? null; },
    async put(k: string, value: any, opts?: { metadata?: unknown }) { store.set(k, { value, metadata: opts?.metadata }); },
    async delete(k: string) { store.delete(k); },
    async getWithMetadata(k: string) {
      const e = store.get(k);
      return { value: e ? (e.value as Uint8Array).buffer : null, metadata: e?.metadata ?? null };
    },
  };
}

let kv = makeKV();
const env = () => ({
  FIREBASE_PROJECT_ID: PROJECT, BREVO_API_KEY: 'geheim', BREVO_LIST_ID: '7',
  BREVO_SENDER_EMAIL: 'news@beispiel.de', BREVO_SENDER_NAME: 'Drehscheibe', SPEICHER: kv,
});

/** Ruft eine Funktion so auf, wie Cloudflare es tut – mit vorgeschalteter Admin-Prüfung. */
async function callAdmin(handler: any, init: { token?: string; method?: string; body?: BodyInit; json?: unknown; params?: Record<string, string> } = {}) {
  const headers = new Headers();
  if (init.token) headers.set('Authorization', `Bearer ${init.token}`);
  if (init.json !== undefined) headers.set('Content-Type', 'application/json');
  const request = new Request('https://seite.test/api/admin/x', {
    method: init.method ?? 'GET', headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
  const data: Record<string, unknown> = {};
  const ctx: any = { request, env: env(), params: init.params ?? {}, data, waitUntil() {}, next: () => handler({ ...ctx, data }) };
  const res: Response = await (adminMiddleware as any)(ctx);
  return { status: res.status, body: (await res.json()) as any };
}

const draft = { subject: 'Neuer Ofengang', preheader: 'Seladon ist zurück', heading: 'Frisch aus dem Ofen', body: 'Absatz eins.\n\nAbsatz <zwei>.', buttonLabel: 'Zum Shop', buttonUrl: 'https://www.example.de/shop/' };

beforeEach(() => { calls = []; brevoResponses = {}; kv = makeKV(); resetKeyCache(); });

/* ---------- Token-Prüfung ---------- */

test('gültiges Admin-Token wird akzeptiert', async () => {
  const claims = await verifyFirebaseIdToken(await makeToken(), PROJECT);
  assert.equal(claims.sub, 'uid-admin');
  assert.equal(claims.admin, true);
});

for (const [name, overrides] of [
  ['abgelaufen', { exp: now() - 5 }],
  ['falsches Projekt (aud)', { aud: 'anderes-projekt' }],
  ['falscher Aussteller (iss)', { iss: 'https://securetoken.google.com/anderes-projekt' }],
  ['aus der Zukunft (iat)', { iat: now() + 3600 }],
  ['ohne Nutzer (sub)', { sub: '' }],
] as const) {
  test(`Token wird abgelehnt: ${name}`, async () => {
    await assert.rejects(verifyFirebaseIdToken(await makeToken(overrides), PROJECT), { status: 401 });
  });
}

test('Token mit fremder Signatur wird abgelehnt', async () => {
  await assert.rejects(verifyFirebaseIdToken(await makeToken({}, { key: otherPair.privateKey }), PROJECT), { status: 401 });
});

test('Token mit unbekanntem Schlüssel wird abgelehnt', async () => {
  await assert.rejects(verifyFirebaseIdToken(await makeToken({}, { kid: 'gibts-nicht' }), PROJECT), { status: 401 });
});

test('manipulierte Nutzdaten (admin nachträglich gesetzt) werden abgelehnt', async () => {
  const [h, , s] = (await makeToken({ admin: false })).split('.');
  const forged = b64url(JSON.stringify({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: 'x', iat: now(), exp: now() + 99, auth_time: now(), admin: true }));
  await assert.rejects(verifyFirebaseIdToken(`${h}.${forged}.${s}`, PROJECT), { status: 401 });
});

/* ---------- Türsteher (Middleware) ---------- */

test('ohne Anmeldung: 401', async () => {
  const r = await callAdmin(uebersicht);
  assert.equal(r.status, 401);
});

test('angemeldet, aber kein Admin: 403', async () => {
  const r = await callAdmin(uebersicht, { token: await makeToken({ admin: false }) });
  assert.equal(r.status, 403);
});

/* ---------- Übersicht ---------- */

test('Übersicht liefert Abonnenten, Anmeldungen und Kampagnen', async () => {
  brevoResponses = {
    'GET /contacts/lists/7': { status: 200, body: { uniqueSubscribers: 42, totalBlacklisted: 3 } },
    'GET /contacts/lists/7/contacts': { status: 200, body: { contacts: [{ email: 'a@b.de', createdAt: '2026-11-20' }] } },
    'GET /emailCampaigns': { status: 200, body: { campaigns: [{ id: 5, name: 'N', subject: 'Hallo', sentDate: '2026-11-01', statistics: { globalStats: { delivered: 40, uniqueViews: 20, uniqueClicks: 4 } } }] } },
  };
  const r = await callAdmin(uebersicht, { token: await makeToken() });
  assert.equal(r.status, 200);
  assert.equal(r.body.subscribers, 42);
  assert.equal(r.body.recentSubscribers[0].email, 'a@b.de');
  assert.deepEqual(r.body.campaigns[0], { id: 5, subject: 'Hallo', sentAt: '2026-11-01', sent: 40, opened: 20, clicked: 4 });
});

test('Übersicht: falscher Brevo-Schlüssel ergibt verständliche Meldung', async () => {
  brevoResponses = { 'GET /contacts/lists/7': { status: 401, body: { message: 'Key not found' } } };
  const r = await callAdmin(uebersicht, { token: await makeToken() });
  assert.equal(r.status, 502);
  assert.match(r.body.error, /API-Schlüssel/);
});

/* ---------- Newsletter ---------- */

test('Testmail geht nur an den angemeldeten Admin', async () => {
  brevoResponses = { 'POST /smtp/email': { status: 201, body: { messageId: 'x' } } };
  const r = await callAdmin(sendTest, { token: await makeToken(), method: 'POST', json: { draft } });
  assert.equal(r.status, 200);
  const call = calls.find((c) => c.url.endsWith('/smtp/email'))!;
  assert.deepEqual(call.body.to, [{ email: 'chef@beispiel.de' }]);
  assert.match(call.body.subject, /^\[Test\]/);
  assert.ok(call.body.htmlContent.includes('Absatz &lt;zwei&gt;.'), 'Text wird maskiert');
});

test('Newsletter mit fehlendem Betreff wird abgelehnt', async () => {
  const r = await callAdmin(senden, { token: await makeToken(), method: 'POST', json: { draft: { ...draft, subject: '' }, requestId: 'a'.repeat(20), confirm: true } });
  assert.equal(r.status, 400);
  assert.ok(r.body.fields.subject);
});

test('Newsletter-Versand: Kampagne anlegen, senden, Doppelversand verhindern', async () => {
  brevoResponses = {
    'POST /emailCampaigns': { status: 201, body: { id: 99 } },
    'POST /emailCampaigns/99/sendNow': { status: 204 },
  };
  const token = await makeToken();
  const payload = { draft, requestId: 'b'.repeat(20), confirm: true };
  const r = await callAdmin(senden, { token, method: 'POST', json: payload });
  assert.equal(r.status, 200);
  assert.equal(r.body.campaignId, 99);
  const create = calls.find((c) => c.url.endsWith('/emailCampaigns') && c.method === 'POST')!;
  assert.deepEqual(create.body.recipients, { listIds: [7] });
  assert.ok(create.body.htmlContent.includes('{{ unsubscribe }}'), 'Abmeldelink enthalten');

  const again = await callAdmin(senden, { token, method: 'POST', json: payload });
  assert.equal(again.status, 409);
});

test('Newsletter-Versand ohne Bestätigung wird abgelehnt', async () => {
  const r = await callAdmin(senden, { token: await makeToken(), method: 'POST', json: { draft, requestId: 'c'.repeat(20) } });
  assert.equal(r.status, 400);
});

test('Fehler beim Anlegen gibt die Sperre wieder frei', async () => {
  brevoResponses = { 'POST /emailCampaigns': { status: 400, body: { message: 'sender invalid' } } };
  const token = await makeToken();
  const payload = { draft, requestId: 'd'.repeat(20), confirm: true };
  const r1 = await callAdmin(senden, { token, method: 'POST', json: payload });
  assert.equal(r1.status, 502);
  brevoResponses = { 'POST /emailCampaigns': { status: 201, body: { id: 7 } }, 'POST /emailCampaigns/7/sendNow': { status: 204 } };
  const r2 = await callAdmin(senden, { token, method: 'POST', json: payload });
  assert.equal(r2.status, 200);
});

/* ---------- Bilder ---------- */

const webp = new Uint8Array([...new TextEncoder().encode('RIFF'), 0, 0, 0, 0, ...new TextEncoder().encode('WEBPVP8 '), 1, 2, 3]);

test('Bild hochladen, öffentlich abrufen und löschen', async () => {
  const token = await makeToken();
  const up = await callAdmin(uploadBild, { token, method: 'POST', body: webp });
  assert.equal(up.status, 201);
  assert.match(up.body.url, /^\/bilder\/[a-f0-9-]{36}\.webp$/);
  const key = up.body.url.split('/').pop();

  const res = await (getBild as any)({ env: env(), params: { key }, request: new Request(`https://seite.test${up.body.url}`), waitUntil() {} });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'image/webp');
  assert.match(res.headers.get('Cache-Control')!, /immutable/);

  const del = await callAdmin(deleteBild, { token, method: 'DELETE', params: { key } });
  assert.equal(del.status, 200);
  const gone = await (getBild as any)({ env: env(), params: { key }, request: new Request(`https://seite.test${up.body.url}`), waitUntil() {} });
  assert.equal(gone.status, 404);
});

test('Hochladen: Nicht-Bilder werden abgelehnt', async () => {
  const r = await callAdmin(uploadBild, { token: await makeToken(), method: 'POST', body: new TextEncoder().encode('<script>alert(1)</script>') });
  assert.equal(r.status, 415);
});

test('Hochladen ohne Admin-Rechte: 403', async () => {
  const r = await callAdmin(uploadBild, { token: await makeToken({ admin: false }), method: 'POST', body: webp });
  assert.equal(r.status, 403);
});

test('Bildabruf mit unsicherem Namen: 404', async () => {
  const res = await (getBild as any)({ env: env(), params: { key: '../geheim' }, request: new Request('https://seite.test/bilder/x'), waitUntil() {} });
  assert.equal(res.status, 404);
});
