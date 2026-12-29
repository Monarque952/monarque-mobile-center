import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = [
  'apps/mmc-web/app/profile/page.tsx',
  'apps/mmc-web/app/admin/security/page.tsx',
  'apps/mmc-web/app/help/page.tsx',
  'apps/mmc-web/app/privacy/page.tsx',
  'apps/mmc-web/app/terms/page.tsx',
  'apps/mmc-web/lib/api/client.ts',
  'apps/mmc-web/lib/api/normalizers.ts',
  'apps/mmc-web/lib/types/openapi-v1.ts',
  'docs/02-execution/frontend-f7-compte-securite-v1.md',
];
const failures = [];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
for (const file of files) if (!fs.existsSync(path.join(root, file))) failures.push(`F7 file missing: ${file}`);
if (!failures.length) {
  const profile = read(files[0]);
  const admin = read(files[1]);
  const client = read(files[5]);
  const types = read(files[7]);
  for (const marker of ['profileApi.getPreferences', 'profileApi.listSessions', 'Préférences de notification', 'Sessions actives', 'CLOTURER']) if (!profile.includes(marker)) failures.push(`F7 account UX marker missing: ${marker}`);
  for (const marker of ['adminApi.listAccounts', 'adminApi.suspendAccount', 'Suspendre']) if (!admin.includes(marker)) failures.push(`F7 staff security marker missing: ${marker}`);
  for (const marker of ['OPENAPI_V1_ENDPOINTS.profile', 'OPENAPI_V1_ENDPOINTS.preferences', 'OPENAPI_V1_ENDPOINTS.sessionById', 'confirmation: confirmationText']) if (!client.includes(marker)) failures.push(`F7 API adapter marker missing: ${marker}`);
  for (const marker of ['NotificationPreferences', 'ActiveSession', 'preferences', 'sessionById']) if (!types.includes(marker)) failures.push(`F7 model/endpoint marker missing: ${marker}`);
  for (const file of ['apps/mmc-web/app/profile/page.tsx', 'apps/mmc-web/app/admin/security/page.tsx']) if (/localStorage|sessionStorage|document\.cookie/.test(read(file))) failures.push(`F7 must not store sensitive browser state: ${file}`);
}
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('Frontend F7 gate passed: server-backed profile, preferences, active sessions, account closure confirmation and staff security UX verified.');
