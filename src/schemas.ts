import { z } from 'zod';
import { EVENT_ID, MAX_AVATAR, MAX_AVATAR_BYTES, MAX_SCHEDULE, MAX_WISH, ZONE } from './domain';

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const avatarSchema = z
  .string()
  .max(MAX_AVATAR)
  .regex(/^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/)
  .refine((data) => {
    const payload = data.slice(data.indexOf(',') + 1);
    const padding = payload.endsWith('==') ? 2 : Number(payload.endsWith('='));
    return payload.length % 4 === 0 && (payload.length / 4) * 3 - padding <= MAX_AVATAR_BYTES;
  }, 'Ảnh đã nén tối đa 80 KiB.');
export const itemSchema = z
  .object({
    id: z.string().min(1).max(50),
    start: time,
    end: time,
    label: z.string().trim().min(1).max(300),
  })
  .refine((item) => item.start < item.end, 'Giờ kết thúc phải sau giờ bắt đầu.');
export const scheduleSchema = z.array(itemSchema).max(MAX_SCHEDULE);
export const invitationSchema = z
  .object({
    eventId: z.literal(EVENT_ID),
    guestName: z.string().trim().min(1).max(120),
    displayName: z.string().trim().max(120),
    avatarData: z.union([z.literal(''), avatarSchema]),
    greetingLine: z.string().trim().max(120),
    invitationMessage: z.string().trim().min(1).max(600),
    schedule: scheduleSchema,
    closingMessage: z.string().trim().max(400),
    dressCode: z.string().trim().max(100),
    rsvpPrompt: z.string().trim().max(300),
    active: z.boolean(),
    published: z.boolean(),
  })
  .strict();
export const invitationSummarySchema = invitationSchema.omit({ avatarData: true }).extend({
  hasAvatar: z.boolean(),
});
const contact = z.object({
  facebookLabel: z.string().trim().max(120),
  facebookUrl: z
    .union([z.literal(''), z.url({ protocol: /^https$/ })])
    .refine(
      (value) =>
        !value ||
        ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com'].includes(
          new URL(value).hostname,
        ),
      'Nhập đường dẫn HTTPS của Facebook.',
    ),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d ()-]{4,30}$/),
});
export const eventSchema = z
  .object({
    hostName: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(160),
    englishTitle: z.string().trim().min(1).max(120),
    startAt: z.number().int().nonnegative(),
    endAt: z.number().int().nonnegative(),
    timezone: z.literal(ZONE),
    room: z.string().trim().min(1).max(80),
    location: z.string().trim().min(1).max(300),
    rsvpDeadline: z.number().int().nonnegative(),
    rsvpClosed: z.boolean(),
    defaultDressCode: z.string().trim().min(1).max(100),
    contact,
    defaultSchedule: scheduleSchema,
    thanks: z.string().trim().min(1).max(500),
  })
  .strict()
  .refine((data) => data.endAt > data.startAt, 'Giờ kết thúc phải sau giờ bắt đầu.');
export const templateSchema = z
  .object({ name: z.string().trim().min(1).max(120), schedule: scheduleSchema })
  .strict();
export const responseSchema = z
  .object({
    status: z.enum(['attending', 'not_attending', 'maybe']),
    wish: z.string().trim().max(MAX_WISH),
  })
  .strict();

export type ScheduleItem = z.infer<typeof itemSchema>;
export type InvitationInput = z.infer<typeof invitationSchema>;
export type EventSettings = z.infer<typeof eventSchema>;
export type TemplateInput = z.infer<typeof templateSchema>;
export type ResponseInput = z.infer<typeof responseSchema>;
