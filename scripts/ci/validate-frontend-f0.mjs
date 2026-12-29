import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const registryPath = path.join(root, 'docs', '02-execution', 'frontend-f0-registry-v1.json');
const contractPath = path.join(root, 'services', 'mmc-core', 'api-contracts', 'openapi-v1.json');
const clientPath = path.join(root, 'apps', 'mmc-web', 'lib', 'api', 'client.ts');
const dockerfilePath = path.join(root, 'apps', 'mmc-web', 'Dockerfile');
const workflowPath = path.join(root, '.github', 'workflows', 'ci.yml');

const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
const client = fs.readFileSync(clientPath, 'utf8');
const dockerfile = fs.readFileSync(dockerfilePath, 'utf8');
const workflow = fs.readFileSync(workflowPath, 'utf8');
const failures = [];

const fail = (message) => failures.push(message);
const allowedStatuses = new Set(registry.statuses);
const contractPaths = new Set(Object.keys(contract.paths ?? {}));

if (!Array.isArray(registry.routes) || !registry.routes.length) fail('F0 registry has no routes.');
if (!Array.isArray(registry.coverage) || !registry.coverage.length) fail('F0 registry has no coverage rows.');

const seenRoutes = new Set();
for (const route of registry.routes) {
  if (!route.path || seenRoutes.has(route.path)) fail(`Duplicate or empty frontend route: ${route.path}`);
  seenRoutes.add(route.path);
  if (!allowedStatuses.has(route.status)) fail(`Invalid route status for ${route.path}: ${route.status}`);
  if (route.file && !fs.existsSync(path.join(root, route.file))) {
    fail(`Frontend route file missing for ${route.path}: ${route.file}`);
  }
  if (route.status === 'planned' && route.file) fail(`Planned route must not claim an existing file: ${route.path}`);
}

const seenCoverage = new Set();
for (const row of registry.coverage) {
  if (!row.id || seenCoverage.has(row.id)) fail(`Duplicate or empty coverage id: ${row.id}`);
  seenCoverage.add(row.id);
  if (!Array.isArray(row.contract) || row.contract.length === 0) fail(`Coverage row has no API contract: ${row.id}`);
  if (!Array.isArray(row.states) || !row.states.includes('loading') || !row.states.includes('error')) {
    fail(`Coverage row must include loading and error states: ${row.id}`);
  }
  for (const entry of row.contract ?? []) {
    const match = /^([A-Z]+) (\/[^ ]+)$/.exec(entry);
    if (!match) {
      fail(`Invalid contract reference in ${row.id}: ${entry}`);
      continue;
    }
    if (!contractPaths.has(match[2])) fail(`Contract path missing in OpenAPI for ${row.id}: ${match[2]}`);
  }
}

const uiFiles = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['.next', 'node_modules'].includes(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) uiFiles.push(full);
  }
}
walk(path.join(root, 'apps', 'mmc-web', 'app'));
walk(path.join(root, 'apps', 'mmc-web', 'components'));
for (const file of uiFiles) {
  const content = fs.readFileSync(file, 'utf8');
  if (/\bfetch\s*\(/.test(content)) fail(`Direct fetch call outside API boundary: ${path.relative(root, file)}`);
  if (/\bhttp(Request|Download)\s*\(/.test(content)) fail(`HTTP client call outside API boundary: ${path.relative(root, file)}`);
}

if (!/ARG NEXT_PUBLIC_USE_MOCKS=false/.test(dockerfile)) fail('Frontend Dockerfile must default production builds to NEXT_PUBLIC_USE_MOCKS=false.');
if (!/--build-arg NEXT_PUBLIC_USE_MOCKS=false/.test(workflow)) fail('CI must build the live frontend container with NEXT_PUBLIC_USE_MOCKS=false.');
if (!/frontend:f0:check/.test(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))) fail('Root package must expose frontend:f0:check.');

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`Frontend F0 gate passed: ${registry.routes.length} routes, ${registry.coverage.length} coverage rows, ${contractPaths.size} OpenAPI paths available.`);
