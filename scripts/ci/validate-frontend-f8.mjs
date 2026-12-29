import fs from 'node:fs';

const files = {
  shell: 'apps/mmc-web/components/shell/app-shell.tsx',
  profile: 'apps/mmc-web/app/profile/page.tsx',
  css: 'apps/mmc-web/app/globals.css',
  http: 'apps/mmc-web/lib/api/http-client.ts',
};

const source = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, fs.readFileSync(file, 'utf8')]));

const required = [
  ['shell', 'href="#main-content"', 'skip link'],
  ['shell', 'id="main-content"', 'main landmark target'],
  ['shell', 'aria-label="Navigation rapide mobile"', 'mobile navigation label'],
  ['profile', 'break-all', 'long profile identity wrapping'],
  ['profile', "aria-describedby={saveFeedback ? 'profile-save-feedback'", 'profile feedback association'],
  ['css', '.mq-skip-link', 'skip link styling'],
  ['css', 'prefers-reduced-motion', 'reduced motion support'],
  ['css', 'scroll-padding-bottom', 'fixed navigation scroll clearance'],
  ['http', 'retryable', 'retryable API error contract'],
];

for (const [key, marker, label] of required) {
  if (!source[key].includes(marker)) throw new Error(`F8 missing ${label}: ${marker}`);
}

for (const [key, value] of Object.entries(source)) {
  if (/localStorage|sessionStorage|document\.cookie/.test(value)) {
    throw new Error(`F8 forbids sensitive browser storage in ${files[key]}`);
  }
}

console.log('Frontend F8 gate passed: accessibility landmarks, mobile clearance, responsive identity wrapping, reduced motion and retry contract verified.');
