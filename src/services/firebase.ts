import {
  avatarSchema,
  eventSchema,
  invitationSchema,
  invitationSummarySchema,
  responseSchema,
  scheduleSchema,
  templateSchema,
} from '../schemas';
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import type { Auth } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc as getDocFromServer,
  getDocs as getDocsFromServer,
  getFirestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore/lite';
import {
  defaultEvent,
  defaultTemplates,
  invitationId,
  type InvitationSummary,
  type Response,
} from '../domain';
import { AVATAR_COLLECTION, CAPSTONE_PATH } from './paths';
import { clientFirebaseEnvironment, RepositoryError, type Repository } from './repository';

const config = clientFirebaseEnvironment;
if (config.mode === 'local') throw new RepositoryError('unconfigured');
const emulated = config.mode === 'emulator';
const app = initializeApp(config.app);
if (config.mode === 'production' && config.appCheckSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(config.appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}
const db = getFirestore(app);
if (emulated) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
let authReady: Promise<{ sdk: typeof import('firebase/auth'); auth: Auth }> | undefined;
function loadAuth() {
  return (authReady ??= import('firebase/auth').then((sdk) => {
    const auth = sdk.getAuth(app);
    if (emulated) sdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    return { sdk, auth };
  }));
}
const eventRef = doc(db, CAPSTONE_PATH);
const invitationsRef = collection(eventRef, 'invitations');
const responsesRef = collection(eventRef, 'responses');
const templatesRef = collection(eventRef, 'scheduleTemplates');
const avatarsRef = collection(eventRef, AVATAR_COLLECTION);
const adminsRef = collection(eventRef, 'admins');
const invitationRef = (id: string) => doc(invitationsRef, id);
const responseRef = (id: string) => doc(responsesRef, id);
const millis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : 0);

function decodeInvitation(id: string, data: DocumentData): InvitationSummary {
  const { createdAt, updatedAt, ...input } = data;
  return {
    ...invitationSummarySchema.parse(input),
    id,
    createdAt: millis(createdAt),
    updatedAt: millis(updatedAt),
  };
}
function decodeResponse(id: string, data: DocumentData): Response {
  return {
    ...responseSchema.parse({ status: data.status, wish: data.wish }),
    invitationId: id,
    submittedAt: millis(data.submittedAt),
    updatedAt: millis(data.updatedAt),
  };
}
function isEventPlaceholder(data: DocumentData | undefined) {
  return (
    !data ||
    Object.keys(data).length === 0 ||
    (Object.keys(data).length === 1 && data.initialized === false)
  );
}
function decodeEvent(data: DocumentData) {
  const event = { ...data };
  delete event.updatedAt;
  return eventSchema.parse(event);
}
const templateRef = (id: string) => doc(templatesRef, id);

export const firebaseRepository: Repository = {
  subscribeSession(listener, onError) {
    let live = true;
    let revision = 0;
    let unsubscribe: (() => void) | undefined;
    const failure = (error: unknown) => {
      if (live) onError(error);
    };
    void loadAuth().then(({ sdk, auth }) => {
      if (!live) return;
      unsubscribe = sdk.onAuthStateChanged(
        auth,
        (user) => {
          const current = ++revision;
          if (!user) {
            listener(null);
            return;
          }
          getDocFromServer(doc(adminsRef, user.uid)).then(
            (entry) => {
              if (live && current === revision)
                listener({ email: user.email ?? '', admin: entry.data()?.enabled === true });
            },
            (error) => {
              if (current === revision) failure(error);
            },
          );
        },
        failure,
      );
    }, failure);
    return () => {
      live = false;
      unsubscribe?.();
    };
  },
  async signIn(email, password) {
    const { sdk, auth } = await loadAuth();
    await sdk.signInWithEmailAndPassword(auth, email, password);
  },
  async signOut() {
    const { sdk, auth } = await loadAuth();
    await sdk.signOut(auth);
  },
  async guest(id) {
    const [invitation, event, response] = await Promise.all([
      getDocFromServer(invitationRef(id)),
      getDocFromServer(eventRef),
      getDocFromServer(responseRef(id)),
    ]);
    const data = invitation.data();
    if (!data || !data.active || !data.published || !event.exists())
      throw new RepositoryError('missing');
    const settings = event.data();
    if (!settings || isEventPlaceholder(settings)) throw new RepositoryError('missing');
    const entry = response.data();
    const { hasAvatar, ...details } = decodeInvitation(id, data);
    return {
      invitation: { ...details, avatarData: '' },
      hasAvatar,
      event: decodeEvent(settings),
      response: entry ? decodeResponse(id, entry) : null,
    };
  },
  async submit(id, input) {
    const value = responseSchema.parse(input);
    const ref = responseRef(id);
    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(ref);
      transaction.set(ref, {
        ...value,
        invitationId: id,
        submittedAt: existing.data()?.submittedAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  },
  async dashboard() {
    const [invitations, responses, event, templates] = await Promise.all([
      getDocsFromServer(invitationsRef),
      getDocsFromServer(responsesRef),
      getDocFromServer(eventRef),
      getDocsFromServer(templatesRef),
    ]);
    const settings = event.data();
    return {
      invitations: invitations.docs.map((entry) => decodeInvitation(entry.id, entry.data())),
      responses: responses.docs.map((entry) => decodeResponse(entry.id, entry.data())),
      event: settings && !isEventPlaceholder(settings) ? decodeEvent(settings) : defaultEvent,
      templates: [
        ...defaultTemplates,
        ...templates.docs.map((entry) => ({ ...templateSchema.parse(entry.data()), id: entry.id })),
      ],
    };
  },
  async avatar(id) {
    const current = await getDocFromServer(doc(avatarsRef, id));
    return current.exists() ? avatarSchema.parse(current.data().avatarData) : '';
  },
  async saveInvitation(existingId, input) {
    const { avatarData, ...value } = invitationSchema.parse(input);
    const id = existingId ?? invitationId();
    const ref = invitationRef(id);
    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists() !== Boolean(existingId)) throw new RepositoryError('missing');
      const event = value.published ? await transaction.get(eventRef) : undefined;
      if (event && isEventPlaceholder(event.data())) {
        transaction.set(eventRef, { ...defaultEvent, updatedAt: serverTimestamp() });
      }
      transaction.set(ref, {
        ...value,
        hasAvatar: Boolean(avatarData),
        createdAt: existing.data()?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const avatarRef = doc(avatarsRef, id);
      if (avatarData) transaction.set(avatarRef, { avatarData });
      else if (existing.data()?.hasAvatar) transaction.delete(avatarRef);
    });
    return id;
  },
  async setInvitationActive(id, active) {
    await updateDoc(invitationRef(id), { active, updatedAt: serverTimestamp() });
  },
  async removeInvitation(id) {
    const batch = writeBatch(db);
    batch.delete(invitationRef(id));
    batch.delete(responseRef(id));
    batch.delete(doc(avatarsRef, id));
    await batch.commit();
  },
  async applySchedule(ids, schedule) {
    if (ids.length > 450) throw new Error('Chọn tối đa 450 thiệp mỗi lần.');
    const value = scheduleSchema.parse(schedule);
    const batch = writeBatch(db);
    for (const id of ids)
      batch.update(invitationRef(id), { schedule: value, updatedAt: serverTimestamp() });
    await batch.commit();
  },
  async saveEvent(data) {
    await setDoc(eventRef, { ...eventSchema.parse(data), updatedAt: serverTimestamp() });
  },
  async saveTemplate(id = invitationId(), data) {
    await setDoc(templateRef(id), templateSchema.parse(data));
  },
  async removeTemplate(id) {
    await deleteDoc(templateRef(id));
  },
};
