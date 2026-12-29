import { execFileSync } from 'node:child_process';

const apiBaseUrl = (process.env.PRODUCTION_API_URL ?? 'https://mmc.monarquegrp.com').replace(/\/$/, '');
const sshTarget = process.env.PRODUCTION_SSH_TARGET ?? 'kit-service';
const dbContainer = process.env.PRODUCTION_DB_CONTAINER ?? 'mmc-db-1';
const emailBase = process.env.PRODUCTION_SMOKE_EMAIL_BASE ?? 'ameno.aton4+mmc-e2e';
const emailDomain = process.env.PRODUCTION_SMOKE_EMAIL_DOMAIN ?? 'gmail.com';
const password = process.env.PRODUCTION_SMOKE_PASSWORD ?? `MmcSmoke!${Date.now()}Aa1`;
const stamp = Date.now();

function maskEmail(email) {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 4)}***@${domain}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertStatus(response, expected, label) {
  if (response.status !== expected) throw new Error(`${label}: expected ${expected}, got ${response.status} (${response.body.slice(0, 240)})`);
  console.log(`PASS ${label} (${expected})`);
}

function cookieFrom(response) {
  const setCookie = response.headers.get('set-cookie');
  return setCookie?.split(';', 1)[0] ?? '';
}

async function request(session, method, path, body) {
  const headers = { accept: 'application/json' };
  if (session.cookie) headers.cookie = session.cookie;
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const nextCookie = cookieFrom(response);
  if (nextCookie) session.cookie = nextCookie;
  return { status: response.status, body: text };
}

function dbQuery(sql) {
  return execFileSync('ssh', [sshTarget, `docker exec ${dbContainer} psql -U mmc -d mmc -At -c ${JSON.stringify(sql)}`], { encoding: 'utf8' }).trim();
}

async function verificationToken(email) {
  const safeEmail = email.replaceAll("'", "''");
  const sql = `SELECT payload->>'emailBody' FROM mmc.outbox_events WHERE event_type='AUTH_EMAIL_VERIFICATION_REQUESTED' AND payload->'metadata'->>'email'='${safeEmail}' ORDER BY created_at DESC LIMIT 1;`;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const body = dbQuery(sql);
    const match = body.match(/token=([^\s]+)/);
    if (match) return decodeURIComponent(match[1]);
    await sleep(1000);
  }
  throw new Error(`No verification token found for ${maskEmail(email)}`);
}

async function createVerifiedSession(label, email) {
  const session = {};
  assertStatus(await request(session, 'POST', '/v1/auth/register', { displayName: `Production Smoke ${label}`, email, password }), 201, `${label} register`);
  const token = await verificationToken(email);
  assertStatus(await request(session, 'POST', '/v1/auth/email-verification/confirm', { token }), 201, `${label} email verification`);
  assertStatus(await request(session, 'POST', '/v1/auth/login', { email, password }), 201, `${label} login`);
  assertStatus(await request(session, 'GET', '/v1/me'), 200, `${label} session`);
  return session;
}

const emailA = `${emailBase}-a-${stamp}@${emailDomain}`;
const emailB = `${emailBase}-b-${stamp}@${emailDomain}`;
console.log(`Using synthetic accounts ${maskEmail(emailA)} and ${maskEmail(emailB)}.`);

let sessionA;
let sessionB;
try {
  sessionA = await createVerifiedSession('client-A', emailA);
  const device = await request(sessionA, 'POST', '/v1/devices', { category: 'SMARTPHONE', brand: 'ProductionSmoke', model: 'Synthetic-A', description: 'Temporary production qualification data' });
  assertStatus(device, 201, 'client-A device create');
  const deviceId = JSON.parse(device.body).id;
  const serviceCase = await request(sessionA, 'POST', '/v1/service-cases', { deviceId, caseType: 'REPAIR', title: 'Production qualification synthetic case', problemDescription: 'Temporary production qualification data' });
  assertStatus(serviceCase, 201, 'client-A service case create');
  const caseId = JSON.parse(serviceCase.body).id;
  assertStatus(await request(sessionA, 'GET', `/v1/service-cases/${caseId}`), 200, 'client-A service case read');

  sessionB = await createVerifiedSession('client-B', emailB);
  assertStatus(await request(sessionB, 'GET', `/v1/service-cases/${caseId}`), 403, 'client-B cross-client service case denied');
  const clientBDevices = await request(sessionB, 'GET', '/v1/devices');
  assertStatus(clientBDevices, 200, 'client-B device list');
  if (JSON.parse(clientBDevices.body).some((deviceRecord) => deviceRecord.id === deviceId)) {
    throw new Error('client-B unexpectedly saw client-A device');
  }
  console.log('PASS client-B cannot see client-A device');

  const deliveryStatus = dbQuery(`SELECT string_agg(DISTINCT nd.status, ',') FROM mmc.notification_deliveries nd JOIN mmc.identity_accounts ia ON ia.id=nd.account_id WHERE ia.email IN ('${emailA}','${emailB}');`);
  console.log(`SMTP delivery ledger status: ${deliveryStatus || 'none'}`);
  console.log('Production authenticated smoke passed.');
} finally {
  if (sessionA?.cookie) assertStatus(await request(sessionA, 'DELETE', '/v1/me/account', { confirmation: 'CLOTURER' }), 200, 'client-A synthetic account closed');
  if (sessionB?.cookie) assertStatus(await request(sessionB, 'DELETE', '/v1/me/account', { confirmation: 'CLOTURER' }), 200, 'client-B synthetic account closed');
}
