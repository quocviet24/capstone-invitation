import type {
  ScheduleItem,
  InvitationInput,
  EventSettings,
  TemplateInput,
  ResponseInput,
} from './schemas';
export type {
  ScheduleItem,
  InvitationInput,
  EventSettings,
  TemplateInput,
  ResponseInput,
} from './schemas';

export const EVENT_ID = 'capstone';
export const ZONE = 'Asia/Ho_Chi_Minh';
export const MAX_WISH = 1500;
export const MAX_AVATAR_BYTES = 80 * 1024;
export const MAX_AVATAR = 23 + 4 * Math.ceil(MAX_AVATAR_BYTES / 3);
export const MAX_SCHEDULE = 30;
export const INVITATION_ID = /^[0-9a-f]{40}$/;

export type Invitation = InvitationInput & { id: string; createdAt: number; updatedAt: number };
export type InvitationSummary = Omit<Invitation, 'avatarData'> & { hasAvatar: boolean };
export type Template = TemplateInput & { id: string };
export type Response = ResponseInput & { invitationId: string; submittedAt: number; updatedAt: number };
export type Status = ResponseInput['status'];

const schedule: ScheduleItem[] = [
  ['09:00', '09:15', 'Có mặt tại phòng 401R tòa Alpha, Đại học FPT Hà Nội'],
  ['09:15', '10:45', 'Xem bảo vệ đồ án'],
  ['11:15', '11:45', 'Chụp ảnh lưu niệm'],
  ['12:00', '13:00', 'Ăn trưa'],
  ['13:00', '14:30', 'Di chuyển vào Hà Nội (trọ Việt)'],
  ['14:30', '16:00', 'Nghỉ ngơi'],
  ['16:30', '18:00', 'Cùng nấu ăn và trò chuyện'],
  ['18:00', '20:00', 'Ăn tối'],
].map(([start = '', end = '', label = ''], index) => ({ id: 'moc-' + (index + 1), start, end, label }));
export const defaultTemplates: Template[] = [
  { id: 'defense', name: 'Bảo vệ đồ án và chụp ảnh', schedule: schedule.slice(0, 3) },
  { id: 'full-day', name: 'Lịch trình cả ngày theo Canva', schedule },
];
export const defaultEvent: EventSettings = {
  hostName: 'Đàm Thị Phương Thảo',
  title: 'Buổi bảo vệ đồ án',
  englishTitle: 'Capstone Project Defense',
  startAt: Date.parse('2026-12-18T09:15:00+07:00'),
  endAt: Date.parse('2026-12-18T10:45:00+07:00'),
  timezone: ZONE,
  room: 'AL-401R',
  location: 'Tòa Alpha, Trường Đại học FPT Hà Nội',
  rsvpDeadline: Date.parse('2026-12-17T00:00:00+07:00'),
  rsvpClosed: false,
  defaultDressCode: 'Freestyle',
  contact: { facebookLabel: 'Đàm Phương Thảo', facebookUrl: '', phone: '0982 293 660' },
  defaultSchedule: schedule.slice(0, 3),
  thanks: 'Cảm ơn {name} đã gửi phản hồi cho Thảo!',
};
export const newInvitation = (event: EventSettings): InvitationInput => ({
  eventId: EVENT_ID,
  guestName: '',
  displayName: '',
  avatarData: '',
  greetingLine: 'Thân mời',
  invitationMessage: 'Tham dự buổi bảo vệ đồ án của Phương Thảo',
  schedule: event.defaultSchedule.map((item) => ({ ...item })),
  closingMessage: 'Hẹn gặp bạn trong buổi bảo vệ đồ án!',
  dressCode: '',
  rsvpPrompt: '',
  active: true,
  published: false,
});
export const sampleInvitation: Invitation = {
  ...newInvitation(defaultEvent),
  id: 'demo',
  guestName: 'Cúc Zịt',
  displayName: 'Cúc Zịt',
  greetingLine: 'Em mời anh',
  invitationMessage: 'Tham dự buổi bảo vệ đồ án của em Thảo nhó',
  schedule,
  closingMessage: 'Em mong nhìn thấy anh trong buổi bảo vệ ạ!',
  rsvpPrompt: 'Anh xác nhận giúp em trước {deadline} nhó :>',
  active: true,
  published: true,
  createdAt: 0,
  updatedAt: 0,
};
export const statusLabel: Record<Status, string> = {
  attending: 'Tham dự',
  not_attending: 'Không tham dự',
  maybe: 'Chưa chắc',
};

export const nameOf = (invitation: InvitationInput) =>
  invitation.displayName || invitation.guestName || 'Khách mời';
export const dayLabel = (time: number) =>
  new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: ZONE }).format(time);
export const dateLabel = (time: number) =>
  new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: ZONE,
  }).format(time);
export const timeLabel = (time: number) =>
  new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ZONE,
  }).format(time);
export const dateTimeLabel = (time: number) => (time ? dateLabel(time) + ' ' + timeLabel(time) : '—');
export const localDateTime = (time: number) =>
  dateLabel(time).split('/').reverse().join('-') + 'T' + timeLabel(time);
export const fromLocal = (input: string) => Date.parse(input + ':00+07:00');
export const closed = (event: EventSettings, now = Date.now()) =>
  event.rsvpClosed && now >= event.rsvpDeadline;
export function countdown(event: EventSettings, now: number) {
  const seconds = Math.max(0, Math.ceil((event.startAt - now) / 1000));
  return {
    phase: now >= event.endAt ? 'ended' : now >= event.startAt ? 'started' : 'waiting',
    units: [
      Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ],
  };
}

export function invitationId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
// Compact transport encoding of the existing 160-bit hexadecimal ID.
// Firestore paths, rules, drafts and old URLs continue using the original ID.
export function compactInvitationId(id: string) {
  if (!INVITATION_ID.test(id)) return id;
  const bytes = Uint8Array.from(id.match(/.{2}/g) ?? [], byte => parseInt(byte, 16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function expandInvitationId(value: string): string {
  if (INVITATION_ID.test(value) || value === 'demo') return value;
  if (!/^[A-Za-z0-9_-]{27}$/.test(value)) return '';
  try {
    const bytes = atob(value.replace(/-/g, '+').replace(/_/g, '/') + '=');
    if (bytes.length !== 20) return '';
    const id = Array.from(bytes, byte => byte.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    return compactInvitationId(id) === value ? id : '';
  } catch { return ''; }
}
export function invitationUrl(id: string, current = window.location.href) {
  const url = new URL(current);
  url.search = '';
  url.hash = '';
  if (INVITATION_ID.test(id)) url.searchParams.set('i', compactInvitationId(id));
  else url.searchParams.set('id', id);
  return url.toString();
}
export function moveSchedule(items: ScheduleItem[], index: number, offset: -1 | 1) {
  const next = items.slice();
  const current = next[index];
  const target = next[index + offset];
  if (current && target) {
    next[index] = target;
    next[index + offset] = current;
  }
  return next;
}
export function csvCell(value: string) {
  const safe = /^[\s\u200b\ufeff]*[=+@\-\t\r\n]/u.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function exportCsv(
  invitations: Pick<Invitation, 'id' | 'guestName' | 'displayName'>[],
  responses: Map<string, Response>,
) {
  const rows = [['Họ tên', 'Tên hiển thị', 'RSVP', 'Lời chúc', 'Gửi lần đầu', 'Cập nhật']];
  for (const item of invitations) {
    const response = responses.get(item.id);
    rows.push([
      item.guestName,
      item.displayName,
      response ? statusLabel[response.status] : 'Chưa phản hồi',
      response?.wish ?? '',
      response ? dateTimeLabel(response.submittedAt) : '',
      response ? dateTimeLabel(response.updatedAt) : '',
    ]);
  }
  return '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
