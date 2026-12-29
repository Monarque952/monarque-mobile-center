import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = [
  'apps/mmc-web/app/admin/operations/page.tsx',
  'apps/mmc-web/components/features/home-service-panel.tsx',
  'apps/mmc-web/lib/api/client.ts',
  'apps/mmc-web/lib/types/openapi-v1.ts',
  'services/mmc-core/src/modules/field-operations/field-operations.controller.ts',
  'services/mmc-core/src/modules/field-operations/field-operations.service.ts',
  'docs/02-execution/frontend-f3-rendez-vous-mission-v1.md',
];
const failures = [];
for (const file of files) if (!fs.existsSync(path.join(root, file))) failures.push(`F3 file missing: ${file}`);
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const operations = read(files[0]);
const panel = read(files[1]);
const client = read(files[2]);
const types = read(files[3]);
const controller = read(files[4]);
const service = read(files[5]);
for (const marker of ['rescheduleAppointment', 'Replanifier', 'Confirmer l’annulation', 'Motif obligatoire']) if (!operations.includes(marker)) failures.push(`F3 appointment control missing: ${marker}`);
for (const marker of ['getProgress', 'listAppointmentWindows', 'Suivi de la mission', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED']) if (!panel.includes(marker) && !types.includes(marker)) failures.push(`F3 progress marker missing: ${marker}`);
for (const marker of ['serviceRequestProgress', 'serviceRequestAppointmentWindows', 'rescheduleAppointment']) if (!client.includes(marker) && !types.includes(marker)) failures.push(`F3 API adapter missing: ${marker}`);
for (const marker of ['getClientProgress', 'listAppointmentWindows']) if (!controller.includes(marker) || !service.includes(marker)) failures.push(`F3 backend contract missing: ${marker}`);
const overviewType = types.slice(types.indexOf('export interface OperationsOverview'), types.indexOf('export interface ServiceZoneRecord'));
if (overviewType.includes('latitude') || overviewType.includes('longitude')) failures.push('F3 operations read-model must not expose exact GPS coordinates.');
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('Frontend F3 appointment and mission gate passed: windows, decisions, rescheduling and sanitized progress verified.');
