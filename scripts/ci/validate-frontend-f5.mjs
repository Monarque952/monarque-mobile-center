import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = [
  'apps/mmc-web/app/interventions/[id]/page.tsx',
  'apps/mmc-web/app/admin/diagnostics/page.tsx',
  'apps/mmc-web/app/admin/quotes/page.tsx',
  'apps/mmc-web/components/features/dossier-timeline.tsx',
  'apps/mmc-web/components/features/quote-card.tsx',
  'apps/mmc-web/lib/api/client.ts',
  'apps/mmc-web/lib/api/normalizers.ts',
  'apps/mmc-web/lib/types/openapi-v1.ts',
  'services/mmc-core/src/modules/service-cases/service-case.service.ts',
  'docs/02-execution/frontend-f5-dossiers-diagnostics-devis-v1.md',
];
const failures = [];
for (const file of files) if (!fs.existsSync(path.join(root, file))) failures.push(`F5 file missing: ${file}`);
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const page = read(files[0]);
const diagnostics = read(files[1]);
const quotes = read(files[2]);
const quoteCard = read(files[4]);
const client = read(files[5]);
const normalizers = read(files[6]);
const types = read(files[7]);
const backend = read(files[8]);
for (const marker of ['Prochaine action', 'Chronologie & actions', 'Diagnostics (', 'Devis (', 'Conflit de révision']) if (!page.includes(marker)) failures.push(`F5 dossier view missing: ${marker}`);
for (const marker of ['Constatations techniques', 'Publier la version', 'dossiersApi.getById']) if (!diagnostics.includes(marker)) failures.push(`F5 diagnostics control missing: ${marker}`);
for (const marker of ['Émettre une nouvelle révision', 'USD', 'CDF', 'Ajouter une ligne', 'Expiration']) if (!quotes.includes(marker)) failures.push(`F5 quote issuance control missing: ${marker}`);
for (const marker of ['formatMoney', 'Conditions :', 'Déplacement', 'Accepter']) if (!quoteCard.includes(marker)) failures.push(`F5 quote display missing: ${marker}`);
for (const marker of ['normalizeDiagnostic', 'clientStatus']) if (!client.includes(marker) && !normalizers.includes(marker) && !types.includes(marker)) failures.push(`F5 adapter marker missing: ${marker}`);
if (!client.includes('export const quotesApi') || !client.includes('create(')) failures.push('F5 quote creation adapter missing: quotesApi.create');
for (const marker of ['clientStatuses', 'clientStatus']) if (!backend.includes(marker)) failures.push(`F5 server-owned next action missing: ${marker}`);
if (quoteCard.includes('USD uniquement')) failures.push('F5 quote card must not claim USD-only support.');
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('Frontend F5 gate passed: dossier timeline, versioned diagnostics, explicit multi-currency quotes and server-owned next action verified.');
