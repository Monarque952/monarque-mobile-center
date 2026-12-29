import fs from 'node:fs';

const reportPath = 'docs/02-execution/frontend-f9-qualification-v1.md';
const report = fs.readFileSync(reportPath, 'utf8');

const requiredSections = [
  '## Statut de qualification',
  '## Preuves exécutées',
  '## Matrice F9',
  '## Limites et décision',
  '## Nettoyage des données synthétiques',
];

for (const section of requiredSections) {
  if (!report.includes(section)) throw new Error(`F9 report section missing: ${section}`);
}

const domains = [
  'Identité', 'Demande', 'Domicile', 'Rendez-vous', 'Dispatch', 'Visite',
  'Dossier', 'Devis', 'Messagerie', 'Notifications', 'SAV', 'Compte',
  'Équipe', 'Accessibilité', 'Responsive',
];

for (const domain of domains) {
  const row = report.split('\n').find((line) => line.startsWith(`| ${domain} |`));
  if (!row) throw new Error(`F9 matrix row missing: ${domain}`);
  if (row.split('|').length < 6) throw new Error(`F9 matrix row incomplete: ${domain}`);
}

const evidenceMarkers = [
  'pnpm backend:test:integration',
  'pnpm local:full-stack-smoke',
  'frontend:f8:check',
  'http://localhost:3002',
  'NO-GO',
];
for (const marker of evidenceMarkers) {
  if (!report.includes(marker)) throw new Error(`F9 evidence marker missing: ${marker}`);
}

if (/Authorization:\s*Bearer\s+\S+|(?:password|mot de passe)\s*[:=]\s*\S+/i.test(report)) {
  throw new Error('F9 report must not contain credentials or bearer tokens');
}

console.log('Frontend F9 gate passed: qualification report, complete domain matrix, executed evidence markers and explicit release decision verified.');
