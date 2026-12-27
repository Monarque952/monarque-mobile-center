import { readFile } from 'node:fs/promises';

const path = 'services/mmc-core/api-contracts/openapi-v1.json';
const contract = JSON.parse(await readFile(path, 'utf8'));
if (contract.openapi !== '3.0.0') throw new Error(`Expected OpenAPI 3.0.0, got ${contract.openapi}`);
if (contract.info?.version !== '1.0.0') throw new Error(`Expected contract version 1.0.0, got ${contract.info?.version}`);
if (!contract.paths?.['/health/live'] || !contract.paths?.['/v1/me']) throw new Error('Required health or identity paths are missing');
const paths = Object.keys(contract.paths);
if (paths.some((path) => !path.startsWith('/health') && !path.startsWith('/v1/'))) throw new Error('Public contract contains an unversioned business path');
const methods = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'head']);
for (const [path, operations] of Object.entries(contract.paths)) {
  for (const method of Object.keys(operations)) if (methods.has(method) && !operations[method]?.responses) throw new Error(`Missing responses for ${method.toUpperCase()} ${path}`);
}
console.log(`OpenAPI contract valid: ${paths.length} paths`);
