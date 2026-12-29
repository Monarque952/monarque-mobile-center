import { access, readFile } from 'node:fs/promises';

const required = [
  'docs/03-operations/P7-qualification-production.md',
  'deploy/mmc/OPERATIONS.md',
  'scripts/ops/production-preflight.sh',
  'scripts/ops/public-smoke.sh',
  'scripts/ops/outbox-health.sh',
  'scripts/ops/backup-restore-drill.sh',
  'scripts/ops/production-auth-smoke.mjs',
];

for (const file of required) await access(file);
const compose = await readFile('deploy/mmc/docker-compose.production.yml', 'utf8');
const nginx = await readFile('deploy/mmc/nginx.mmc.monarquegrp.com.conf', 'utf8');
if (!compose.includes('OUTBOX_WORKER_ENABLED: "true"')) throw new Error('Production compose must enable the outbox worker explicitly.');
if (!nginx.includes('location = /health/metrics { return 404; }')) throw new Error('Public metrics endpoint must be blocked at Nginx.');
console.log(`Operations assets valid: ${required.length} files checked.`);
