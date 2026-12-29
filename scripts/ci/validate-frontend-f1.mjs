import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const required = [
  'apps/mmc-web/lib/design-tokens.ts',
  'apps/mmc-web/app/globals.css',
  'apps/mmc-web/components/ui/primitives.tsx',
  'apps/mmc-web/components/ui/state-views.tsx',
  'apps/mmc-web/components/ui/page-header.tsx',
];
const failures = [];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`F1 file missing: ${file}`);
}

const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const tokens = read('apps/mmc-web/lib/design-tokens.ts');
const globals = read('apps/mmc-web/app/globals.css');
const primitives = read('apps/mmc-web/components/ui/primitives.tsx');
const states = read('apps/mmc-web/components/ui/state-views.tsx');
const shell = read('apps/mmc-web/components/shell/app-shell.tsx');

for (const symbol of ['COLOR_TOKENS', 'GRADIENT_TOKENS', 'RADIUS_TOKENS', 'SPACING_TOKENS', 'SHADOW_TOKENS', 'FOCUS_TOKENS']) {
  if (!tokens.includes(`export const ${symbol}`)) failures.push(`Missing design token group: ${symbol}`);
}
for (const selector of ['.mq-focusable', '.mq-control', '.mq-surface-card', '.mq-status-pill', '.shadow-brand-overlay']) {
  if (!globals.includes(selector)) failures.push(`Missing shared visual selector: ${selector}`);
}
for (const symbol of ['BrandLogo', 'Button', 'SurfaceCard', 'StatusLabel', 'TextInput', 'SelectInput', 'TextArea', 'ConfirmModal', 'ToastLiveRegion']) {
  if (!primitives.includes(`export function ${symbol}`)) failures.push(`Missing shared primitive: ${symbol}`);
}
for (const symbol of ['OfflineStateView', 'SavingState', 'ApiErrorView', 'EmptyStateView', 'LoadingGrid', 'InlineFeedback']) {
  if (!states.includes(`export function ${symbol}`)) failures.push(`Missing shared state view: ${symbol}`);
}
if (!shell.includes('PageHeader')) failures.push('AppShell must use the shared PageHeader primitive.');
if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(globals)) failures.push('External webfont dependency found in global CSS.');
if (!primitives.includes('mq-focusable') || !primitives.includes('mq-control')) failures.push('Core primitives must use shared focus/control classes.');

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('Frontend F1 design-system gate passed: tokens, primitives, states and shell invariants verified.');
