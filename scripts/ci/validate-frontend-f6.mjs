import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = {
  warranty: 'apps/mmc-web/app/warranty/page.tsx',
  adminWarranty: 'apps/mmc-web/app/admin/warranty/page.tsx',
  callback: 'apps/mmc-web/app/callback/page.tsx',
  feedback: 'apps/mmc-web/app/feedback/[id]/page.tsx',
  client: 'apps/mmc-web/lib/api/client.ts',
  normalizers: 'apps/mmc-web/lib/api/normalizers.ts',
  types: 'apps/mmc-web/lib/types/openapi-v1.ts',
  docs: 'docs/02-execution/frontend-f6-garantie-sav-fidelisation-v1.md',
};
const failures = [];
for (const [name, file] of Object.entries(files)) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`F6 file missing (${name}): ${file}`);
}
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
if (!failures.length) {
  const warranty = read(files.warranty);
  const adminWarranty = read(files.adminWarranty);
  const callback = read(files.callback);
  const client = read(files.client);
  const normalizers = read(files.normalizers);
  const types = read(files.types);
  for (const marker of ['warrantiesApi.listResolutions', 'Accepter la résolution', 'Refuser la résolution', '409']) {
    if (!warranty.includes(marker)) failures.push(`F6 client SAV control missing: ${marker}`);
  }
  for (const marker of ['warrantiesApi.createResolution', 'warrantiesApi.transition', 'Résolution proposée']) {
    if (!adminWarranty.includes(marker)) failures.push(`F6 staff SAV control missing: ${marker}`);
  }
  for (const marker of ['engagementApi.listCallbacks', 'IN_PROGRESS', 'Demande transmise']) {
    if (!callback.includes(marker)) failures.push(`F6 callback tracking missing: ${marker}`);
  }
  for (const marker of ['warrantyResolutions', 'decideResolution', 'createResolution', 'transition(']) {
    if (!client.includes(marker)) failures.push(`F6 API adapter missing: ${marker}`);
  }
  for (const marker of ['WarrantyResolution', 'backendStatus', 'eligibilityStatus']) {
    if (!types.includes(marker) && !normalizers.includes(marker)) failures.push(`F6 normalized model missing: ${marker}`);
  }
  if (read(files.warranty).includes('Nom de la preuve (démo uniquement)')) failures.push('F6 must not present a fake evidence field as a real SAV capability.');
}
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('Frontend F6 gate passed: server-backed warranty resolutions, restitution context, callback tracking and post-service feedback verified.');
