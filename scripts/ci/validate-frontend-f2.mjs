import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const failures = [];
const required = [
  'apps/mmc-web/components/features/home-service-panel.tsx',
  'apps/mmc-web/app/requests/[id]/page.tsx',
  'docs/02-execution/frontend-f2-service-domicile-v1.md',
];
for (const file of required) if (!fs.existsSync(path.join(root, file))) failures.push(`F2 file missing: ${file}`);
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const panel = read(required[0]);
const types = read('apps/mmc-web/lib/types/openapi-v1.ts');
const client = read('apps/mmc-web/lib/api/client.ts');
const registry = read('docs/02-execution/frontend-f0-registry-v1.json');
for (const marker of ['navigator.geolocation.getCurrentPosition', 'enableHighAccuracy: true', 'timeout: 10_000', 'maximumAge: 0', 'permission_denied', 'unsupported', 'DEVICE_GPS', 'MANUAL', 'COVERED', 'NEEDS_CONFIRMATION', 'OUT_OF_ZONE', 'locationConfirmed: true', 'consentVersion: CONSENT_VERSION']) if (!(panel + types).includes(marker)) failures.push(`F2 invariant missing: ${marker}`);
if (panel.includes('watchPosition')) failures.push('F2 must not use background geolocation watchPosition.');
for (const marker of ['serviceRequestLocation', 'serviceRequestAppointments', 'appointments', 'appointmentById']) if (!types.includes(marker)) failures.push(`F2 endpoint type missing: ${marker}`);
for (const marker of ['getLocation', 'saveLocation', 'requestAppointment', 'listAppointments']) if (!client.includes(marker)) failures.push(`F2 API adapter missing: ${marker}`);
if (!registry.includes('"id": "F0-LOCATION"') || !registry.includes('"id": "F0-APPOINTMENT"')) failures.push('F2 registry coverage missing.');
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('Frontend F2 home-service gate passed: explicit geolocation, fallback, coverage and appointment adapter verified.');
