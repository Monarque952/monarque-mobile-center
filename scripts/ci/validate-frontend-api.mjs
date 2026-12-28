import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const contractPath = path.join(root, 'services', 'mmc-core', 'api-contracts', 'openapi-v1.json');
const clientPath = path.join(root, 'apps', 'mmc-web', 'lib', 'api', 'client.ts');
const endpointsPath = path.join(root, 'apps', 'mmc-web', 'lib', 'types', 'openapi-v1.ts');

const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
const client = fs.readFileSync(clientPath, 'utf8');
const endpoints = fs.readFileSync(endpointsPath, 'utf8');
const paths = new Set(Object.keys(contract.paths ?? {}));

const required = [
  '/v1/auth/register', '/v1/auth/login', '/v1/auth/logout',
  '/v1/auth/email-verification/request', '/v1/auth/email-verification/confirm',
  '/v1/auth/password-reset/request', '/v1/auth/password-reset/confirm',
  '/v1/me', '/v1/me/permissions', '/v1/me/profile', '/v1/me/account',
  '/v1/devices', '/v1/service-cases', '/v1/notifications', '/v1/warranty-cases',
  '/v1/staff/accounts', '/v1/staff/outbox/status',
];

const missing = required.filter((item) => !paths.has(item));
if (missing.length) throw new Error(`Contrat OpenAPI incomplet: ${missing.join(', ')}`);

const forbidden = ['/v1/dashboard', '/v1/dossiers', '/v1/quotes', '/v1/admin'];
const stale = forbidden.filter((item) => client.includes(`'${item}`) || endpoints.includes(`'${item}`));
if (stale.length) throw new Error(`Anciennes routes frontend encore référencées: ${stale.join(', ')}`);

const requiredSymbols = ['normalizeDossier', 'normalizeDevice', 'normalizeNotification', 'normalizeConversation'];
const missingSymbols = requiredSymbols.filter((symbol) => !client.includes(symbol));
if (missingSymbols.length) throw new Error(`Adaptateurs frontend absents: ${missingSymbols.join(', ')}`);

console.log(`Frontend/API contract check passed: ${paths.size} OpenAPI paths inspected.`);
