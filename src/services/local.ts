import {
  eventSchema,
  invitationSchema,
  responseSchema,
  scheduleSchema,
  templateSchema,
} from '../schemas';
import {
  closed,
  defaultEvent,
  defaultTemplates,
  invitationId,
  sampleInvitation,
  type Invitation,
  type Response,
  type Template,
} from '../domain';
import { RepositoryError, type Repository, type Session } from './repository';

const key = 'capstone-local-v1';
const sessionKey = key + '-session';
const session = { email: 'demo@localhost', admin: true };
const listeners = new Set<(user: Session | null) => void>();
type Store = {
  invitations: Invitation[];
  responses: Response[];
  templates: Template[];
  event: typeof defaultEvent;
};
const load = (): Store => {
  const saved = localStorage.getItem(key);
  return saved
    ? (JSON.parse(saved) as Store)
    : { invitations: [], responses: [], templates: defaultTemplates, event: defaultEvent };
};
const save = (data: Store) => localStorage.setItem(key, JSON.stringify(data));
const requireAdmin = () => {
  if (!sessionStorage.getItem(sessionKey)) throw new RepositoryError('unauthorized');
};
const find = (data: Store, id: string) => {
  const invitation = id === 'demo' ? sampleInvitation : data.invitations.find((item) => item.id === id);
  if (!invitation?.active || !invitation.published) throw new RepositoryError('missing');
  return invitation;
};

export const localRepository: Repository = {
  subscribeSession(listener) {
    listeners.add(listener);
    listener(sessionStorage.getItem(sessionKey) ? session : null);
    return () => {
      listeners.delete(listener);
    };
  },
  async signIn() {
    sessionStorage.setItem(sessionKey, '1');
    listeners.forEach((listener) => listener(session));
  },
  async signOut() {
    sessionStorage.removeItem(sessionKey);
    listeners.forEach((listener) => listener(null));
  },
  async guest(id) {
    const data = load();
    return {
      invitation: find(data, id),
      event: id === 'demo' ? defaultEvent : data.event,
      response: data.responses.find((item) => item.invitationId === id) ?? null,
    };
  },
  async submit(id, input) {
    const data = load();
    find(data, id);
    if (closed(id === 'demo' ? defaultEvent : data.event)) throw new RepositoryError('denied');
    const now = Date.now();
    const old = data.responses.find((item) => item.invitationId === id);
    data.responses = [
      ...data.responses.filter((item) => item.invitationId !== id),
      {
        ...responseSchema.parse(input),
        invitationId: id,
        submittedAt: old?.submittedAt ?? now,
        updatedAt: now,
      },
    ];
    save(data);
  },
  async dashboard() {
    requireAdmin();
    const data = load();
    return {
      ...data,
      invitations: data.invitations.map(({ avatarData, ...invitation }) => ({
        ...invitation,
        hasAvatar: Boolean(avatarData),
      })),
      responses: data.responses.filter((item) => item.invitationId !== 'demo'),
    };
  },
  async avatar(id) {
    requireAdmin();
    return load().invitations.find((item) => item.id === id)?.avatarData ?? '';
  },
  async setInvitationActive(id, active) {
    requireAdmin();
    const data = load();
    const existing = data.invitations.find((item) => item.id === id);
    if (!existing) throw new RepositoryError('missing');
    existing.active = active;
    existing.updatedAt = Date.now();
    save(data);
  },
  async saveInvitation(id = invitationId(), input) {
    requireAdmin();
    const data = load();
    const existing = data.invitations.find((item) => item.id === id);
    data.invitations = [
      ...data.invitations.filter((item) => item.id !== id),
      {
        ...invitationSchema.parse(input),
        id,
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      },
    ];
    save(data);
    return id;
  },
  async removeInvitation(id) {
    requireAdmin();
    const data = load();
    data.invitations = data.invitations.filter((item) => item.id !== id);
    data.responses = data.responses.filter((item) => item.invitationId !== id);
    save(data);
  },
  async applySchedule(ids, schedule) {
    requireAdmin();
    const data = load();
    const value = scheduleSchema.parse(schedule);
    data.invitations = data.invitations.map((item) =>
      ids.includes(item.id) ? { ...item, schedule: value, updatedAt: Date.now() } : item,
    );
    save(data);
  },
  async saveEvent(input) {
    requireAdmin();
    save({ ...load(), event: eventSchema.parse(input) });
  },
  async saveTemplate(id = invitationId(), input) {
    requireAdmin();
    const data = load();
    data.templates = [
      ...data.templates.filter((item) => item.id !== id),
      { id, ...templateSchema.parse(input) },
    ];
    save(data);
  },
  async removeTemplate(id) {
    requireAdmin();
    const data = load();
    save({ ...data, templates: data.templates.filter((item) => item.id !== id) });
  },
};
