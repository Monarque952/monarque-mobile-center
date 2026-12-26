import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const required = [
  'README.md',
  'AGENTS.md',
  'docs/00-cadrage/perimetre-v1.md',
  'docs/00-cadrage/exigences-v1.md',
  'docs/00-cadrage/decisions-ouvertes.md',
  'docs/01-architecture/ADR-001-medusa-mmc-core.md',
  'docs/01-architecture/ADR-002-bff-securite-et-identite.md',
  'docs/01-architecture/ADR-003-disponibilite-commandes.md',
  'docs/01-architecture/ADR-004-prix-paiement-et-monnaies.md',
  'docs/02-execution/poc-socle-technique-v1.md',
];

const failures = [];
for (const relative of required) {
  if (!fs.existsSync(path.join(root, relative))) failures.push(`Required file missing: ${relative}`);
}

const markdownFiles = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && full.endsWith('.md')) markdownFiles.push(full);
  }
}
walk(root);

const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g;
for (const file of markdownFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(linkPattern)) {
    const target = match[1].trim().split('#', 1)[0];
    if (!target || /^(https?:|mailto:|#)/i.test(target)) continue;
    const decoded = decodeURIComponent(target).replaceAll('/', path.sep);
    const resolved = path.resolve(path.dirname(file), decoded);
    if (!fs.existsSync(resolved)) {
      failures.push(`Broken local link in ${path.relative(root, file)}: ${target}`);
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`Documentation gate passed: ${markdownFiles.length} Markdown files checked.`);

