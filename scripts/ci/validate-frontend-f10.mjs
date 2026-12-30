import fs from 'node:fs';

const page = fs.readFileSync('apps/mmc-web/app/admin/messages/page.tsx', 'utf8');
const client = fs.readFileSync('apps/mmc-web/lib/api/client.ts', 'utf8');
const controller = fs.readFileSync('services/mmc-core/src/modules/messaging/messaging-staff.controller.ts', 'utf8');
const report = fs.readFileSync('docs/02-execution/frontend-f10-messaging-team-inbox-audit-v1.md', 'utf8');

for (const marker of ['Boîte équipe', 'Rechercher une conversation', 'Notes internes', 'Contexte client', 'Rendez-vous', 'actualisation automatique']) {
  if (!page.includes(marker)) throw new Error(`F10 UI marker missing: ${marker}`);
}
for (const marker of ['listStaffConversations', 'getStaffConversation', 'assignStaffConversation', 'setStaffConversationStatus', 'addConversationNote', 'subscribeEvents', 'staffConversationEvents']) {
  if (!client.includes(marker)) throw new Error(`F10 API adapter missing: ${marker}`);
}
for (const marker of ["@Sse('conversations/events')", "@Get('conversations')", "@Get('conversations/:conversationId')", "@Post('conversations/:conversationId/read')", "@Post('conversations/:conversationId/assign')", "@Post('conversations/:conversationId/status')", "@Post('conversations/:conversationId/notes')"]) {
  if (!controller.includes(marker)) throw new Error(`F10 backend route missing: ${marker}`);
}
for (const marker of ['Mise en œuvre F10', 'LISTEN/NOTIFY', 'Limites restantes explicitement conservées', 'WebSocket/SSE']) {
  if (!report.includes(marker)) throw new Error(`F10 report marker missing: ${marker}`);
}
if (/Authorization:\s*Bearer\s+\S+|(?:password|mot de passe)\s*[:=]\s*\S+/i.test(report)) throw new Error('F10 report must not contain credentials');
console.log('Frontend F10 gate passed: team inbox, API adapters, server routes and explicit limits verified.');
