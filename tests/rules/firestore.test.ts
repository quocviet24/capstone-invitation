import { AVATAR_COLLECTION, CAPSTONE_PATH } from '../../src/services/paths';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { defaultEvent, MAX_AVATAR_BYTES, newInvitation } from '../../src/domain';

let env: RulesTestEnvironment;
const a = 'a'.repeat(40);
const b = 'b'.repeat(40);
const legacyPath = 'events/chuyen-nguoi-giu-rung/registrations/preserved-fixture';
const { avatarData, ...invitation } = newInvitation(defaultEvent);
const active = { ...invitation, guestName: 'Nguyễn A', published: true, hasAvatar: Boolean(avatarData) };
const response = {
  invitationId: a,
  status: 'attending',
  wish: 'Chúc mừng!',
  submittedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
};
const adminDb = () => env.authenticatedContext('owner').firestore();
const memberDb = () => env.authenticatedContext('member').firestore();
const guestDb = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-capstone',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, legacyPath), { marker: 'preserved' }),
      setDoc(doc(db, CAPSTONE_PATH + '/admins/owner'), { enabled: true }),
      setDoc(doc(db, CAPSTONE_PATH + '/invitations', a), {
        ...active,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
      setDoc(doc(db, CAPSTONE_PATH + '/invitations', b), { ...active, published: false }),
      setDoc(doc(db, CAPSTONE_PATH), {
        ...defaultEvent,
        rsvpDeadline: Date.now() - 100,
        rsvpClosed: false,
      }),
    ]);
  });
});
afterAll(async () => {
  await env?.cleanup();
});

describe('guest and admin boundaries', () => {
  it('allows admin creation and lists, but denies regular accounts', async () => {
    const id = 'c'.repeat(40);
    const input = { ...active, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(memberDb(), CAPSTONE_PATH + '/invitations', id), input));
    await assertSucceeds(setDoc(doc(adminDb(), CAPSTONE_PATH + '/invitations', id), input));
    await assertSucceeds(getDocs(collection(adminDb(), CAPSTONE_PATH + '/invitations')));
    await assertSucceeds(getDocs(collection(adminDb(), CAPSTONE_PATH + '/responses')));
    await assertSucceeds(deleteDoc(doc(adminDb(), CAPSTONE_PATH + '/invitations', id)));
  });
  it('gets only published active links and denies collection enumeration', async () => {
    await assertSucceeds(getDoc(doc(guestDb(), CAPSTONE_PATH + '/invitations', a)));
    await assertFails(getDoc(doc(guestDb(), CAPSTONE_PATH + '/invitations', b)));
    await assertFails(getDoc(doc(guestDb(), CAPSTONE_PATH + '/invitations', 'f'.repeat(40))));
    await assertFails(getDocs(collection(guestDb(), CAPSTONE_PATH + '/invitations')));
    await assertFails(getDocs(collection(guestDb(), CAPSTONE_PATH + '/responses')));
    await assertFails(getDoc(doc(guestDb(), CAPSTONE_PATH + '/responses', b)));
  });
  it('keeps the legacy fixture intact and isolates the namespace from overlapping access', async () => {
    for (const db of [guestDb(), memberDb(), adminDb()]) {
      await assertFails(getDoc(doc(db, legacyPath)));
      await assertFails(updateDoc(doc(db, legacyPath), { marker: 'changed' }));
      await assertFails(getDoc(doc(db, 'invitations', a)));
      await assertFails(getDoc(doc(db, 'capstone_invitation/another-event/invitations', a)));
      await assertFails(getDocs(collection(db, 'capstone_invitation')));
    }
    await env.withSecurityRulesDisabled(async (context) => {
      expect((await getDoc(doc(context.firestore(), legacyPath))).data()).toEqual({
        marker: 'preserved',
      });
    });
  });
  it('gates avatars by invitation, refuses lists and enforces the encoded byte limit', async () => {
    const owner = adminDb();
    const guest = guestDb();
    const member = memberDb();
    const path = CAPSTONE_PATH + '/' + AVATAR_COLLECTION;
    const photo = doc(owner, path, a);
    const encode = (bytes: number) => 'data:image/webp;base64,' + Buffer.alloc(bytes).toString('base64');
    await assertSucceeds(
      updateDoc(doc(owner, CAPSTONE_PATH + '/invitations', a), {
        hasAvatar: true,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(setDoc(photo, { avatarData: encode(MAX_AVATAR_BYTES) }));
    await assertFails(setDoc(photo, { avatarData: encode(MAX_AVATAR_BYTES + 1) }));
    await assertFails(setDoc(photo, { avatarData: encode(20), privateField: true }));
    await assertFails(setDoc(doc(member, path, a), { avatarData: encode(20) }));
    await assertSucceeds(getDoc(doc(guest, path, a)));
    await assertFails(getDocs(collection(guest, path)));
    await assertFails(getDocs(collection(owner, path)));
    await assertSucceeds(
      updateDoc(doc(owner, CAPSTONE_PATH + '/invitations', a), {
        active: false,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(getDoc(doc(guest, path, a)));
  });
  it('denies edits, admin grants, event writes and template writes by guests and members', async () => {
    await assertFails(updateDoc(doc(guestDb(), CAPSTONE_PATH + '/invitations', a), { guestName: 'B' }));
    await assertFails(setDoc(doc(memberDb(), CAPSTONE_PATH + '/admins/member'), { enabled: true }));
    await assertFails(updateDoc(doc(memberDb(), CAPSTONE_PATH), { rsvpClosed: true }));
    await assertFails(
      setDoc(doc(memberDb(), CAPSTONE_PATH + '/scheduleTemplates/custom'), {
        name: 'Test',
        schedule: [],
      }),
    );
  });
  it('accepts first RSVP and edits one document with an immutable time and ID', async () => {
    const ref = doc(guestDb(), CAPSTONE_PATH + '/responses', a);
    await assertSucceeds(setDoc(ref, response));
    const first = (await assertSucceeds(getDoc(ref))).data()?.submittedAt;
    await assertSucceeds(
      updateDoc(ref, { status: 'maybe', wish: 'Đã sửa 🌷', updatedAt: serverTimestamp() }),
    );
    const records = await assertSucceeds(getDocs(collection(adminDb(), CAPSTONE_PATH + '/responses')));
    expect(records.size).toBe(1);
    expect(records.docs[0]?.data().submittedAt.isEqual(first)).toBe(true);
    await assertFails(updateDoc(ref, { invitationId: b, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { submittedAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  });
  it('rejects invalid payload types, extra keys, status, length, and timestamps', async () => {
    const ref = doc(guestDb(), CAPSTONE_PATH + '/responses', a);
    for (const patch of [
      { status: 'pending' },
      { wish: 123 },
      { wish: 'x'.repeat(1501) },
      { extra: 1 },
      { updatedAt: Timestamp.fromMillis(4) },
      { submittedAt: 'now' },
      { invitationId: b },
    ]) {
      await assertFails(setDoc(ref, { ...response, ...patch }));
    }
    await assertFails(
      setDoc(doc(guestDb(), CAPSTONE_PATH + '/responses', b), { ...response, invitationId: b }),
    );
  });
  it('enforces late lock and blocks response reads and edits once revoked', async () => {
    const owner = adminDb();
    const guest = guestDb();
    const ref = doc(guest, CAPSTONE_PATH + '/responses', a);
    await assertSucceeds(setDoc(ref, response));
    await assertSucceeds(
      updateDoc(doc(owner, CAPSTONE_PATH), { rsvpClosed: true, updatedAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(ref, { wish: 'Trễ', updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(doc(owner, CAPSTONE_PATH), {
        rsvpDeadline: Date.now() + 60000,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(updateDoc(ref, { wish: 'Đã mở lại', updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(doc(owner, CAPSTONE_PATH + '/invitations', a), {
        active: false,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(getDoc(doc(guest, CAPSTONE_PATH + '/invitations', a)));
    await assertFails(getDoc(ref));
    await assertFails(updateDoc(ref, { wish: '', updatedAt: serverTimestamp() }));
    await assertSucceeds(getDoc(doc(owner, CAPSTONE_PATH + '/responses', a)));
  });
});
