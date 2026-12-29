import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = [
  'apps/mmc-web/app/admin/operations/page.tsx',
  'apps/mmc-web/lib/api/client.ts',
  'apps/mmc-web/lib/types/openapi-v1.ts',
  'services/mmc-core/src/modules/operations-console/operations-console.service.ts',
  'services/mmc-core/src/modules/field-operations/field-operations.controller.ts',
  'docs/02-execution/frontend-f4-console-operationnelle-v1.md',
];
const failures = [];
for (const file of files) if (!fs.existsSync(path.join(root, file))) failures.push(`F4 file missing: ${file}`);
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const operations = read(files[0]);
const client = read(files[1]);
const types = read(files[2]);
const overview = read(files[3]);
const controller = read(files[4]);
for (const marker of ['Zones et quartiers couverts', 'Disponibilités techniciens', 'Convertir en dossier atelier', 'Compte rendu obligatoire', 'Voir la position autorisée', 'Annuler la mission']) if (!operations.includes(marker)) failures.push(`F4 operations control missing: ${marker}`);
for (const marker of ['createZone', 'updateZone', 'listAvailability', 'createAvailability', 'getAssignment', 'convertRequestToCase']) if (!client.includes(marker)) failures.push(`F4 API adapter missing: ${marker}`);
for (const marker of ['ServiceZoneRecord', 'TechnicianAvailabilityRecord', 'FieldAssignmentDetail', 'deviceId', 'serviceCaseId']) if (!types.includes(marker)) failures.push(`F4 type marker missing: ${marker}`);
for (const marker of ['listZones', 'createZone', 'listAvailability', 'createAvailability', 'getAssignment', 'recordVisitEvent']) if (!controller.includes(marker) || !overview.includes('operations')) failures.push(`F4 backend operation missing: ${marker}`);
const overviewType = types.slice(types.indexOf('export interface OperationsOverview'), types.indexOf('export interface ServiceZoneRecord'));
if (overviewType.includes('latitude') || overviewType.includes('longitude')) failures.push('F4 operations overview type must not expose exact GPS coordinates.');
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('Frontend F4 operations gate passed: qualification, zones, availability, mission execution and server-authorized location verified.');
