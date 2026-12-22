// Real-DB E2E Gate for m5-supabase-persistence
// Verifies PostgreSQL schema, CHECK constraints, RLS/RBAC negative cases,
// atomic toggle_comment_like RPC, Storage guestbook-avatars, and admin moderation
// against a REAL Supabase instance (no mocked DB, per ADR-004).

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function loadEnvLocal(): void {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const SUPABASE_URL = process.env.SUPABASE_TEST_URL?.trim() ?? '';
const SUPABASE_KEY = process.env.SUPABASE_TEST_PUBLISHABLE_KEY?.trim() ?? '';
const ADMIN_EMAIL = process.env.SUPABASE_TEST_ADMIN_EMAIL?.trim() ?? '';
const ADMIN_PASSWORD = process.env.SUPABASE_TEST_ADMIN_PASSWORD?.trim() ?? '';

// Valid 1x1 JPEG bytes for real Storage upload verification
const TINY_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64'
);

const TEST_TAG = `m5-e2e-${crypto.randomUUID().slice(0, 8)}`;

describe('m5-supabase-persistence: Real Supabase DB, RLS, RPC & Storage E2E', () => {
  let anonClient: SupabaseClient;
  let adminClient: SupabaseClient;

  const createdContactIds: string[] = [];
  const createdCommentIds: string[] = [];
  const createdAvatarPaths: string[] = [];

  before(async () => {
    assert.ok(SUPABASE_URL, 'SUPABASE_TEST_URL is required (see .env.example)');
    assert.ok(SUPABASE_KEY, 'SUPABASE_TEST_PUBLISHABLE_KEY is required (see .env.example)');
    assert.ok(ADMIN_EMAIL, 'SUPABASE_TEST_ADMIN_EMAIL is required (see .env.example)');
    assert.ok(ADMIN_PASSWORD, 'SUPABASE_TEST_ADMIN_PASSWORD is required (see .env.example)');

    anonClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    adminClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: signInErr } = await adminClient.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    assert.ifError(signInErr);
  });

  after(async () => {
    if (createdAvatarPaths.length > 0 && adminClient) {
      await adminClient.storage.from('guestbook-avatars').remove(createdAvatarPaths);
    }
    if (createdCommentIds.length > 0 && adminClient) {
      await adminClient.from('guestbook_comments').delete().in('id', createdCommentIds);
    }
    if (createdContactIds.length > 0 && adminClient) {
      await adminClient.from('contact_messages').delete().in('id', createdContactIds);
    }
    if (adminClient) {
      await adminClient.auth.signOut();
    }
  });

  it('1. Contact Form happy path: anon inserts without .select(), admin verifies persisted row', async () => {
    const marker = `${TEST_TAG}-contact`;
    const { error: insertErr } = await anonClient.from('contact_messages').insert({
      name: 'E2E Visitor',
      email: 'visitor-e2e@example.com',
      message: `Halo dari tes ${marker}`,
    });
    assert.ifError(insertErr);

    const { data, error: selectErr } = await adminClient
      .from('contact_messages')
      .select('id, name, email, message, is_read')
      .like('message', `%${marker}%`);
    assert.ifError(selectErr);
    assert.ok(data && data.length === 1, 'Expected exactly 1 persisted contact message');
    createdContactIds.push(data[0].id);
    assert.equal(data[0].name, 'E2E Visitor');
    assert.equal(data[0].is_read, false);
  });

  it('2. Contact Form RBAC: anon cannot SELECT, UPDATE, or DELETE contact_messages', async () => {
    const targetId = createdContactIds[0];
    assert.ok(targetId, 'Expected contact ID from test 1');

    const { data: readData, error: readErr } = await anonClient
      .from('contact_messages')
      .select('id, email, message')
      .eq('id', targetId);
    assert.ok(
      Boolean(readErr) || (readData?.length ?? 0) === 0,
      'anon must not be able to read contact_messages'
    );

    const { error: updateErr } = await anonClient
      .from('contact_messages')
      .update({ is_read: true })
      .eq('id', targetId);
    assert.ok(updateErr, 'anon UPDATE on contact_messages must be rejected');

    const { error: deleteErr } = await anonClient
      .from('contact_messages')
      .delete()
      .eq('id', targetId);
    assert.ok(deleteErr, 'anon DELETE on contact_messages must be rejected');
  });

  it('3. Contact Form validation: DB CHECK constraints reject blank name, bad email, and >2000-char message', async () => {
    const { error: blankErr } = await anonClient.from('contact_messages').insert({
      name: '   ',
      email: 'ok@example.com',
      message: 'Valid message',
    });
    assert.ok(blankErr, 'Blank name must be rejected');

    const { error: emailErr } = await anonClient.from('contact_messages').insert({
      name: 'Valid Name',
      email: 'not-an-email',
      message: 'Valid message',
    });
    assert.ok(emailErr, 'Invalid email must be rejected');

    const { error: lenErr } = await anonClient.from('contact_messages').insert({
      name: 'Valid Name',
      email: 'ok@example.com',
      message: 'a'.repeat(2001),
    });
    assert.ok(lenErr, 'Oversized message (>2000 chars) must be rejected');
  });

  it('4. Guestbook happy path & ordering: pinned admin comment stays above newer anon comments', async () => {
    const { data: pinned, error: pinErr } = await adminClient
      .from('guestbook_comments')
      .insert({
        author: 'Admin E2E',
        message: `Pinned ${TEST_TAG}`,
        is_admin: true,
        is_pinned: true,
      })
      .select('id')
      .single();
    assert.ifError(pinErr);
    createdCommentIds.push(pinned.id);

    const { data: visitor, error: visErr } = await anonClient
      .from('guestbook_comments')
      .insert({
        author: 'Visitor E2E',
        message: `Visitor ${TEST_TAG}`,
      })
      .select('id, author, is_admin, is_pinned, likes_count')
      .single();
    assert.ifError(visErr);
    createdCommentIds.push(visitor.id);
    assert.equal(visitor.is_admin, false);
    assert.equal(visitor.is_pinned, false);
    assert.equal(visitor.likes_count, 0);

    const { data: ordered, error: listErr } = await anonClient
      .from('guestbook_comments')
      .select('id, is_pinned')
      .in('id', [pinned.id, visitor.id])
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    assert.ifError(listErr);
    assert.equal(ordered?.length, 2);
    assert.equal(ordered[0].id, pinned.id, 'Pinned admin comment must appear first');
    assert.equal(ordered[1].id, visitor.id);
  });

  it('5. Guestbook RBAC: anon cannot spoof admin/pin, mutate rows, or read hidden comments', async () => {
    const { error: spoofAdminErr } = await anonClient.from('guestbook_comments').insert({
      author: 'Spoofer',
      message: 'Trying admin',
      is_admin: true,
    });
    assert.ok(spoofAdminErr, 'anon must not spoof is_admin = true');

    const { error: spoofPinErr } = await anonClient.from('guestbook_comments').insert({
      author: 'Spoofer',
      message: 'Trying pin',
      is_pinned: true,
    });
    assert.ok(spoofPinErr, 'anon must not spoof is_pinned = true');

    const visitorId = createdCommentIds[1];
    assert.ok(visitorId);

    const { error: updateErr } = await anonClient
      .from('guestbook_comments')
      .update({ message: 'Tampered' })
      .eq('id', visitorId);
    assert.ok(updateErr, 'anon UPDATE on guestbook_comments must be rejected');

    const { error: deleteErr } = await anonClient
      .from('guestbook_comments')
      .delete()
      .eq('id', visitorId);
    assert.ok(deleteErr, 'anon DELETE on guestbook_comments must be rejected');

    const { data: hidden, error: hiddenErr } = await adminClient
      .from('guestbook_comments')
      .insert({
        author: 'Hidden E2E',
        message: `Hidden ${TEST_TAG}`,
        is_hidden: true,
      })
      .select('id')
      .single();
    assert.ifError(hiddenErr);
    createdCommentIds.push(hidden.id);

    const { data: anonReadHidden } = await anonClient
      .from('guestbook_comments')
      .select('id')
      .eq('id', hidden.id);
    assert.equal(anonReadHidden?.length ?? 0, 0, 'Hidden comment must not be visible to anon');
  });

  it('6. Atomic toggle_comment_like RPC: toggles 0->1->0, blocks concurrent inflation & hidden IDs', async () => {
    const visitorCommentId = createdCommentIds[1];
    const hiddenCommentId = createdCommentIds[2];
    const tokenA = crypto.randomUUID();
    const tokenB = crypto.randomUUID();

    // First toggle: 0 -> 1
    const { data: like1, error: err1 } = await anonClient.rpc('toggle_comment_like', {
      p_comment_id: visitorCommentId,
      p_visitor_token: tokenA,
    });
    assert.ifError(err1);
    assert.equal(like1[0].likes_count, 1);
    assert.equal(like1[0].liked_by_me, true);

    // Verify get_visitor_liked_comment_ids reflects tokenA
    const { data: likedIds, error: likedIdsErr } = await anonClient.rpc(
      'get_visitor_liked_comment_ids',
      { p_visitor_token: tokenA }
    );
    assert.ifError(likedIdsErr);
    assert.ok(Array.isArray(likedIds) && likedIds.includes(visitorCommentId));

    // Second toggle: 1 -> 0
    const { data: unlike, error: err2 } = await anonClient.rpc('toggle_comment_like', {
      p_comment_id: visitorCommentId,
      p_visitor_token: tokenA,
    });
    assert.ifError(err2);
    assert.equal(unlike[0].likes_count, 0);
    assert.equal(unlike[0].liked_by_me, false);

    // Concurrent calls with same tokenB must serialize cleanly and never exceed 1
    const results = await Promise.all([
      anonClient.rpc('toggle_comment_like', {
        p_comment_id: visitorCommentId,
        p_visitor_token: tokenB,
      }),
      anonClient.rpc('toggle_comment_like', {
        p_comment_id: visitorCommentId,
        p_visitor_token: tokenB,
      }),
    ]);
    for (const r of results) {
      assert.ifError(r.error);
      assert.ok(r.data[0].likes_count <= 1, 'likes_count must never exceed 1 for a single token');
    }

    // Hidden comment must be rejected
    const { error: hiddenLikeErr } = await anonClient.rpc('toggle_comment_like', {
      p_comment_id: hiddenCommentId,
      p_visitor_token: tokenA,
    });
    assert.ok(hiddenLikeErr, 'Liking a hidden comment must fail');

    // Missing comment UUID must be rejected
    const { error: missingLikeErr } = await anonClient.rpc('toggle_comment_like', {
      p_comment_id: crypto.randomUUID(),
      p_visitor_token: tokenA,
    });
    assert.ok(missingLikeErr, 'Liking a non-existent comment must fail');
  });

  it('7. Storage guestbook-avatars: valid JPEG upload & public URL ok, invalid MIME/path/overwrite/delete blocked', async () => {
    const validPath = `avatars/${crypto.randomUUID()}.jpg`;
    createdAvatarPaths.push(validPath);

    const { error: uploadErr } = await anonClient.storage
      .from('guestbook-avatars')
      .upload(validPath, TINY_JPEG, { contentType: 'image/jpeg', upsert: false });
    assert.ifError(uploadErr);

    const { data: pub } = anonClient.storage.from('guestbook-avatars').getPublicUrl(validPath);
    const publicRes = await fetch(pub.publicUrl);
    assert.equal(publicRes.status, 200, 'Public avatar URL must return HTTP 200');
    assert.match(publicRes.headers.get('content-type') ?? '', /^image\/jpeg/);

    // Invalid MIME rejected
    const badMimePath = `avatars/${crypto.randomUUID()}.jpg`;
    const { error: badMimeErr } = await anonClient.storage
      .from('guestbook-avatars')
      .upload(badMimePath, Buffer.from('not an image'), {
        contentType: 'text/plain',
        upsert: false,
      });
    assert.ok(badMimeErr, 'text/plain upload must be rejected by bucket allowed_mime_types');

    // Invalid path prefix rejected by Storage RLS
    const { error: badPathErr } = await anonClient.storage
      .from('guestbook-avatars')
      .upload('evil/hack.jpg', TINY_JPEG, { contentType: 'image/jpeg', upsert: false });
    assert.ok(badPathErr, 'Upload outside avatars/<uuid>.<ext> must be rejected');

    // anon overwrite/upsert rejected
    const { error: overwriteErr } = await anonClient.storage
      .from('guestbook-avatars')
      .upload(validPath, TINY_JPEG, { contentType: 'image/jpeg', upsert: true });
    assert.ok(overwriteErr, 'anon must not overwrite existing avatar');

    // anon delete must not remove object
    await anonClient.storage.from('guestbook-avatars').remove([validPath]);
    const stillThereRes = await fetch(pub.publicUrl);
    assert.equal(stillThereRes.status, 200, 'anon delete must not remove existing avatar');

    // admin delete succeeds
    const { data: removed, error: adminRemoveErr } = await adminClient.storage
      .from('guestbook-avatars')
      .remove([validPath]);
    assert.ifError(adminRemoveErr);
    assert.equal(removed?.length, 1, 'admin delete must remove the test avatar');
    createdAvatarPaths.length = 0;
  });

  it('8. Admin moderation: mark contact read, pin/hide comment, and delete rows cleanly', async () => {
    const contactId = createdContactIds[0];
    const visitorCommentId = createdCommentIds[1];

    const { data: readUpdated, error: readErr } = await adminClient
      .from('contact_messages')
      .update({ is_read: true })
      .eq('id', contactId)
      .select('id, is_read')
      .single();
    assert.ifError(readErr);
    assert.equal(readUpdated.is_read, true);

    const { data: modComment, error: modErr } = await adminClient
      .from('guestbook_comments')
      .update({ is_pinned: true, is_hidden: true })
      .eq('id', visitorCommentId)
      .select('id, is_pinned, is_hidden')
      .single();
    assert.ifError(modErr);
    assert.equal(modComment.is_pinned, true);
    assert.equal(modComment.is_hidden, true);
  });

  it('9. cleanup-orphan-avatar Edge Function: deletes unreferenced recent orphan, blocks referenced & invalid paths', async () => {
    // 9a. Unreferenced recent orphan -> deleted
    const orphanPath = `avatars/${crypto.randomUUID()}.jpg`;
    const { error: orphanUploadErr } = await anonClient.storage
      .from('guestbook-avatars')
      .upload(orphanPath, TINY_JPEG, { contentType: 'image/jpeg', upsert: false });
    assert.ifError(orphanUploadErr);

    const { data: orphanPub } = anonClient.storage
      .from('guestbook-avatars')
      .getPublicUrl(orphanPath);
    const { data: cleanRes, error: cleanErr } = await anonClient.functions.invoke(
      'cleanup-orphan-avatar',
      { body: { objectPath: orphanPath } }
    );
    assert.ifError(cleanErr);
    assert.equal((cleanRes as { deleted?: boolean })?.deleted, true);

    const afterDeleteRes = await fetch(orphanPub.publicUrl);
    assert.ok(afterDeleteRes.status !== 200, 'Deleted orphan avatar URL must no longer return HTTP 200');

    // 9b. Referenced avatar -> rejected with 409 and object remains accessible
    const refPath = `avatars/${crypto.randomUUID()}.jpg`;
    createdAvatarPaths.push(refPath);
    const { error: refUploadErr } = await anonClient.storage
      .from('guestbook-avatars')
      .upload(refPath, TINY_JPEG, { contentType: 'image/jpeg', upsert: false });
    assert.ifError(refUploadErr);

    const { data: refPub } = anonClient.storage.from('guestbook-avatars').getPublicUrl(refPath);
    const { data: refComment, error: refCommentErr } = await anonClient
      .from('guestbook_comments')
      .insert({
        author: 'Ref Avatar E2E',
        message: `Avatar ref ${TEST_TAG}`,
        avatar_url: refPub.publicUrl,
      })
      .select('id')
      .single();
    assert.ifError(refCommentErr);
    createdCommentIds.push(refComment.id);

    const { error: refCleanErr } = await anonClient.functions.invoke('cleanup-orphan-avatar', {
      body: { objectPath: refPath },
    });
    assert.ok(refCleanErr, 'cleanup-orphan-avatar must reject a referenced avatar');
    const refStillThereRes = await fetch(refPub.publicUrl);
    assert.equal(refStillThereRes.status, 200, 'Referenced avatar must stay intact');

    // 9c. Invalid path -> rejected with 400
    const { error: badPathCleanErr } = await anonClient.functions.invoke('cleanup-orphan-avatar', {
      body: { objectPath: 'evil/hack.jpg' },
    });
    assert.ok(badPathCleanErr, 'cleanup-orphan-avatar must reject invalid object paths');
  });

  it('10. notify-contact-message Edge Function: rejects unauthorized calls and DB trigger never blocks insert', async () => {
    const fnUrl = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/notify-contact-message`;

    const noSecretRes = await fetch(fnUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(noSecretRes.status, 401, 'Missing x-webhook-secret must return 401');

    const badSecretRes = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'wrong-secret',
      },
      body: JSON.stringify({}),
    });
    assert.equal(badSecretRes.status, 401, 'Invalid x-webhook-secret must return 401');

    const marker = `${TEST_TAG}-webhook`;
    const { error: insertErr } = await anonClient.from('contact_messages').insert({
      name: 'Webhook E2E',
      email: 'webhook-e2e@example.com',
      message: `Webhook check ${marker}`,
    });
    assert.ifError(insertErr);

    const { data: saved, error: savedErr } = await adminClient
      .from('contact_messages')
      .select('id')
      .like('message', `%${marker}%`);
    assert.ifError(savedErr);
    assert.equal(saved?.length, 1, 'Contact insert with active trigger must persist cleanly');
    createdContactIds.push(saved[0].id);
  });
});
