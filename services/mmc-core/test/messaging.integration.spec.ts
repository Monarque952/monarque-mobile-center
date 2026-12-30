import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/modules/security/auth.guard.js';
import { IdentityService } from '../src/modules/security/identity.service.js';
import type { Actor } from '../src/modules/security/security.types.js';

describe('private messaging and attachments integration', () => {
  let app: NestNodeApplication;
  let identity: IdentityService;
  let clientA: Actor;
  let clientB: Actor;
  let support: Actor;
  let technician: Actor;
  let admin: Actor;
  let currentActor: Actor;
  let conversationId: string;
  let attachmentId: string;

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue({
        canActivate: (context: { switchToHttp: () => { getRequest: () => { actor?: Actor } } }) => {
          context.switchToHttp().getRequest().actor = currentActor;
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
    identity = app.get(IdentityService);
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const create = async (name: string, roles: Actor['roles']) => {
      await identity.createIdentityLink({ kind: roles.includes('CLIENT') ? 'CLIENT' : 'STAFF', issuer: `https://messaging.test/${suffix}`, subject: `${name}-${suffix}`, displayName: name, roles });
      const actor = await identity.resolveActor(`https://messaging.test/${suffix}`, `${name}-${suffix}`);
      assert.ok(actor, `actor ${name} should resolve`);
      return actor;
    };
    clientA = await create('Client A', ['CLIENT']);
    clientB = await create('Client B', ['CLIENT']);
    support = await create('Support', ['SUPPORT']);
    technician = await create('Technician', ['TECHNICIAN']);
    admin = await create('Admin', ['SUPER_ADMIN']);

    currentActor = clientA;
    const conversation = await app.inject({ method: 'GET', url: '/v1/me/conversation' });
    assert.equal(conversation.statusCode, 200);
    conversationId = conversation.json().conversation.id;
  });

  after(async () => app.close());

  it('keeps one client conversation and makes message retries idempotent', async () => {
    currentActor = clientA;
    const first = await app.inject({ method: 'POST', url: '/v1/me/conversation/messages', body: { kind: 'TEXT', clientMessageId: 'client-a-message-1', body: 'Synthetic hello' } });
    const retry = await app.inject({ method: 'POST', url: '/v1/me/conversation/messages', body: { kind: 'TEXT', clientMessageId: 'client-a-message-1', body: 'Synthetic hello' } });
    assert.equal(first.statusCode, 201);
    assert.equal(retry.statusCode, 201);
    assert.equal(first.json().id, retry.json().id);
    const own = await app.inject({ method: 'GET', url: '/v1/me/conversation' });
    assert.equal(own.json().conversation.id, conversationId);
    assert.equal(own.json().messages.length, 1);
  });

  it('rejects staff actors from client-owned conversation endpoints', async () => {
    currentActor = admin;
    const conversation = await app.inject({ method: 'GET', url: '/v1/me/conversation' });
    assert.equal(conversation.statusCode, 403);
    const message = await app.inject({ method: 'POST', url: '/v1/me/conversation/messages', body: { kind: 'TEXT', clientMessageId: 'staff-must-fail', body: 'Synthetic' } });
    assert.equal(message.statusCode, 403);
  });

  it('allows support but denies technician access to client conversations', async () => {
    currentActor = technician;
    const denied = await app.inject({ method: 'GET', url: `/v1/staff/customers/${clientA.id}/conversation` });
    assert.equal(denied.statusCode, 403);

    currentActor = support;
    const visible = await app.inject({ method: 'GET', url: `/v1/staff/customers/${clientA.id}/conversation` });
    assert.equal(visible.statusCode, 200);
    const response = await app.inject({ method: 'POST', url: `/v1/staff/customers/${clientA.id}/conversation/messages`, body: { kind: 'TEXT', clientMessageId: 'support-message-1', body: 'Synthetic support reply' } });
    assert.equal(response.statusCode, 201);

    const unopenedClient = await app.inject({ method: 'GET', url: `/v1/staff/customers/${clientB.id}/conversation` });
    assert.equal(unopenedClient.statusCode, 200);
    const openedConversationId = unopenedClient.json().conversation.id;
    assert.equal(unopenedClient.json().conversation.clientAccountId, clientB.id);

    currentActor = clientB;
    const clientThread = await app.inject({ method: 'GET', url: '/v1/me/conversation' });
    assert.equal(clientThread.statusCode, 200);
    assert.equal(clientThread.json().conversation.id, openedConversationId);
  });

  it('prevents a client from selecting or reading another client conversation', async () => {
    currentActor = clientB;
    const denied = await app.inject({ method: 'GET', url: `/v1/staff/customers/${clientA.id}/conversation` });
    assert.equal(denied.statusCode, 403);
    const own = await app.inject({ method: 'GET', url: '/v1/me/conversation' });
    assert.notEqual(own.json().conversation.id, conversationId);
  });

  it('provides a team inbox with unread tracking, assignment, status and private notes', async () => {
    currentActor = clientA;
    const incoming = await app.inject({ method: 'POST', url: '/v1/me/conversation/messages', body: { kind: 'TEXT', clientMessageId: 'client-a-inbox-1', body: 'Need a home visit' } });
    assert.equal(incoming.statusCode, 201);

    currentActor = support;
    const inbox = await app.inject({ method: 'GET', url: '/v1/staff/conversations?unread=true&q=Client%20A' });
    assert.equal(inbox.statusCode, 200);
    assert.ok(inbox.json().items.some((item: { id: string; unreadCount: number; client: { id: string } }) => item.id === conversationId && item.unreadCount >= 1 && item.client.id === clientA.id));

    const agents = await app.inject({ method: 'GET', url: '/v1/staff/conversation-agents' });
    assert.equal(agents.statusCode, 200);
    assert.ok(agents.json().some((agent: { id: string }) => agent.id === support.id));

    const assigned = await app.inject({ method: 'POST', url: `/v1/staff/conversations/${conversationId}/assign`, body: { assignedAgentId: support.id } });
    assert.equal(assigned.statusCode, 201);
    assert.equal(assigned.json().assignedAgentId, support.id);

    const invalidAssignment = await app.inject({ method: 'POST', url: `/v1/staff/conversations/${conversationId}/assign`, body: { assignedAgentId: technician.id } });
    assert.equal(invalidAssignment.statusCode, 400);

    const status = await app.inject({ method: 'POST', url: `/v1/staff/conversations/${conversationId}/status`, body: { status: 'WAITING_CUSTOMER' } });
    assert.equal(status.statusCode, 201);
    assert.equal(status.json().status, 'WAITING_CUSTOMER');

    const note = await app.inject({ method: 'POST', url: `/v1/staff/conversations/${conversationId}/notes`, body: { body: 'Client priorise une intervention à domicile.' } });
    assert.equal(note.statusCode, 201);
    const detail = await app.inject({ method: 'GET', url: `/v1/staff/conversations/${conversationId}` });
    assert.equal(detail.statusCode, 200);
    assert.equal(detail.json().notes.length, 1);
    assert.equal(detail.json().notes[0].body, 'Client priorise une intervention à domicile.');

    const marked = await app.inject({ method: 'POST', url: `/v1/staff/conversations/${conversationId}/read` });
    assert.equal(marked.statusCode, 201);
    const readInbox = await app.inject({ method: 'GET', url: `/v1/staff/conversations?q=Client%20A` });
    assert.equal(readInbox.statusCode, 200);
    assert.equal(readInbox.json().items.find((item: { id: string }) => item.id === conversationId)?.unreadCount, 0);

    currentActor = technician;
    const denied = await app.inject({ method: 'GET', url: '/v1/staff/conversations' });
    assert.equal(denied.statusCode, 403);
  });

  it('keeps attachments private, quarantined until scan, and rejects unsafe results', async () => {
    const pdf = Buffer.from('%PDF-1.4\n').toString('base64');
    currentActor = clientA;
    const uploaded = await app.inject({ method: 'POST', url: '/v1/me/conversation/attachments', body: { mimeType: 'application/pdf', fileName: 'preuve-diagnostic.pdf', contentBase64: pdf } });
    assert.equal(uploaded.statusCode, 201);
    attachmentId = uploaded.json().id;
    assert.equal(uploaded.json().scanStatus, 'QUARANTINED');
    assert.equal(uploaded.json().fileName, 'preuve-diagnostic.pdf');
    const quarantined = await app.inject({ method: 'GET', url: `/v1/me/conversation/attachments/${attachmentId}` });
    assert.equal(quarantined.statusCode, 409);

    const message = await app.inject({ method: 'POST', url: '/v1/me/conversation/messages', body: { kind: 'DOCUMENT', clientMessageId: 'client-a-document-1', attachmentIds: [attachmentId] } });
    assert.equal(message.statusCode, 201);
    assert.equal(message.json().attachments[0].id, attachmentId);

    currentActor = support;
    const scanDenied = await app.inject({ method: 'POST', url: `/v1/staff/attachments/${attachmentId}/scan`, body: { scanStatus: 'SAFE' } });
    assert.equal(scanDenied.statusCode, 403);
    currentActor = admin;
    const listed = await app.inject({ method: 'GET', url: '/v1/staff/attachments' });
    assert.equal(listed.statusCode, 200);
    assert.ok(listed.json().some((item: { id: string; fileName: string }) => item.id === attachmentId && item.fileName === 'preuve-diagnostic.pdf'));
    currentActor = technician;
    const listDenied = await app.inject({ method: 'GET', url: '/v1/staff/attachments' });
    assert.equal(listDenied.statusCode, 403);
    currentActor = admin;
    const scanned = await app.inject({ method: 'POST', url: `/v1/staff/attachments/${attachmentId}/scan`, body: { scanStatus: 'SAFE' } });
    assert.equal(scanned.statusCode, 201);
    currentActor = support;
    const downloaded = await app.inject({ method: 'GET', url: `/v1/staff/attachments/${attachmentId}` });
    assert.equal(downloaded.statusCode, 200);
    assert.match(downloaded.headers['content-type'] ?? '', /^application\/pdf/);

    currentActor = clientA;
    const unsafeUpload = await app.inject({ method: 'POST', url: '/v1/me/conversation/attachments', body: { mimeType: 'application/pdf', fileName: 'fichier-suspect.pdf', contentBase64: pdf } });
    const unsafeId = unsafeUpload.json().id;
    currentActor = admin;
    const rejected = await app.inject({ method: 'POST', url: `/v1/staff/attachments/${unsafeId}/scan`, body: { scanStatus: 'REJECTED' } });
    assert.equal(rejected.statusCode, 201);
    currentActor = clientA;
    const unavailable = await app.inject({ method: 'GET', url: `/v1/me/conversation/attachments/${unsafeId}` });
    assert.equal(unavailable.statusCode, 404);
  });
});
