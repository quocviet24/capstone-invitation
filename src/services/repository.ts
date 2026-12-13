import type {
  EventSettings,
  Invitation,
  InvitationInput,
  InvitationSummary,
  Response,
  ResponseInput,
  ScheduleItem,
  Template,
  TemplateInput,
} from '../domain';
import { firebaseEnvironment } from '../firebase-env';

export type Session = { email: string; admin: boolean };
export type GuestData = {
  invitation: Invitation;
  event: EventSettings;
  response: Response | null;
  hasAvatar?: boolean;
};
export type DashboardData = {
  invitations: InvitationSummary[];
  responses: Response[];
  event: EventSettings;
  templates: Template[];
};

export class RepositoryError extends Error {
  constructor(public reason: 'missing' | 'offline' | 'denied' | 'unconfigured' | 'unauthorized') {
    super(reason);
  }
}

export interface Repository {
  subscribeSession(
    listener: (session: Session | null) => void,
    error: (error: unknown) => void,
  ): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  guest(id: string): Promise<GuestData>;
  submit(id: string, response: ResponseInput): Promise<void>;
  dashboard(): Promise<DashboardData>;
  avatar(id: string): Promise<string>;
  saveInvitation(id: string | undefined, data: InvitationInput): Promise<string>;
  setInvitationActive(id: string, active: boolean): Promise<void>;
  removeInvitation(id: string): Promise<void>;
  applySchedule(ids: string[], schedule: ScheduleItem[]): Promise<void>;
  saveEvent(data: EventSettings): Promise<void>;
  saveTemplate(id: string | undefined, data: TemplateInput): Promise<void>;
  removeTemplate(id: string): Promise<void>;
}

export const clientFirebaseEnvironment = firebaseEnvironment(
  import.meta.env,
  import.meta.env.DEV,
  import.meta.env.MODE,
);
export const isLocalDemo = () => import.meta.env.DEV && clientFirebaseEnvironment.mode === 'local';
let pending: Promise<Repository> | undefined;
export function repository(): Promise<Repository> {
  if (!pending) {
    if (clientFirebaseEnvironment.mode !== 'local')
      pending = import('./firebase').then((module) => module.firebaseRepository);
    else if (isLocalDemo()) pending = import('./local').then((module) => module.localRepository);
    else return Promise.reject(new RepositoryError('unconfigured'));
    pending.catch(() => {
      pending = undefined;
    });
  }
  return pending;
}

export function errorReason(error: unknown) {
  if (error instanceof RepositoryError) return error.reason;
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'permission-denied') return 'denied';
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'auth/network-request-failed' ||
    !navigator.onLine
  )
    return 'offline';
  return 'unknown';
}
