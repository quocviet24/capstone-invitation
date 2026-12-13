import { invitationSchema, responseSchema } from '../../src/schemas';
import { describe, expect, it } from 'vitest';
import { cropBox } from '../../src/admin/avatar';
import {
  closed,
  countdown,
  csvCell,
  dateLabel,
  defaultEvent,
  defaultTemplates,
  exportCsv,
  fromLocal,
  invitationId,
  invitationUrl,
  localDateTime,
  moveSchedule,
  newInvitation,
  sampleInvitation,
  timeLabel,
} from '../../src/domain';

describe('event time', () => {
  it('keeps the published time in Vietnam regardless of host timezone', () => {
    expect(dateLabel(defaultEvent.startAt)).toBe('18/12/2026');
    expect(timeLabel(defaultEvent.startAt)).toBe('09:15');
    expect(localDateTime(defaultEvent.startAt)).toBe('2026-12-18T09:15');
    expect(fromLocal('2026-12-18T09:15')).toBe(Date.parse('2026-12-18T02:15:00Z'));
  });
  it('reports waiting, started and ended with no negative units', () => {
    const prior = defaultEvent.startAt - 90061000;
    expect(countdown(defaultEvent, prior)).toEqual({ phase: 'waiting', units: [1, 1, 1, 1] });
    expect(countdown(defaultEvent, defaultEvent.startAt)).toEqual({
      phase: 'started',
      units: [0, 0, 0, 0],
    });
    expect(countdown(defaultEvent, defaultEvent.endAt)).toEqual({ phase: 'ended', units: [0, 0, 0, 0] });
  });
  it('allows late RSVP by default and closes exactly at the configured deadline', () => {
    expect(closed(defaultEvent, defaultEvent.endAt)).toBe(false);
    const event = { ...defaultEvent, rsvpClosed: true };
    expect(closed(event, event.rsvpDeadline - 1)).toBe(false);
    expect(closed(event, event.rsvpDeadline)).toBe(true);
  });
});

describe('invitations and RSVP', () => {
  it('uses a 40-character opaque ID and preserves Pages path', () => {
    const ids = Array.from({ length: 50 }, invitationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toMatch(/^[0-9a-f]{40}$/);
    expect(invitationUrl('abc', 'https://example.test/repo/?x=1#/admin')).toBe(
      'https://example.test/repo/?id=abc',
    );
  });
  it('starts with the short schedule and reorders without mutating it', () => {
    const schedule = newInvitation(defaultEvent).schedule;
    expect(schedule).toHaveLength(3);
    expect(defaultTemplates[1]?.schedule).toHaveLength(8);
    expect(moveSchedule(schedule, 0, -1)).toEqual(schedule);
    expect(moveSchedule(schedule, 1, -1).map((item) => item.id)).toEqual(['moc-2', 'moc-1', 'moc-3']);
    expect(schedule[0]?.id).toBe('moc-1');
  });
  it('validates invitation fields, identity and avatar bytes', () => {
    const valid = { ...newInvitation(defaultEvent), guestName: 'Nguyễn Thị Bảo Anh' };
    expect(invitationSchema.safeParse(valid).success).toBe(true);
    expect(invitationSchema.safeParse({ ...valid, avatarData: 'https://example.test/' }).success).toBe(
      false,
    );
    expect(
      invitationSchema.safeParse({
        ...valid,
        avatarData: 'data:image/webp;base64,' + 'A'.repeat(109232),
      }).success,
    ).toBe(false);
    expect(invitationSchema.safeParse({ ...valid, guestName: ' ' }).success).toBe(false);
    expect(
      invitationSchema.safeParse({
        ...valid,
        schedule: [{ id: '1', start: '13:00', end: '12:00', label: 'A' }],
      }).success,
    ).toBe(false);
  });
  it('requires an explicit status and accepts Vietnamese multiline wishes', () => {
    expect(responseSchema.safeParse({ wish: '' }).success).toBe(false);
    expect(
      responseSchema.parse({ status: 'not_attending', wish: '  Chúc Thảo!\nTự tin nhé 🌷 ' }).wish,
    ).toBe('Chúc Thảo!\nTự tin nhé 🌷');
    expect(responseSchema.safeParse({ status: 'maybe', wish: 'a'.repeat(1501) }).success).toBe(false);
  });
  it('escapes formula prefixes and preserves UTF-8 CSV with a BOM', () => {
    expect(csvCell(' =A1')).toBe('"\' =A1"');
    expect(csvCell('\t+A1')).toBe('"\'\t+A1"');
    expect(csvCell('“Chào”\n"Thảo"')).toBe('"“Chào”\n""Thảo"""');
    expect(exportCsv([sampleInvitation], new Map())).toMatch(/^\ufeff.*\r\n"Cúc Zịt"/s);
  });
  it('places square crops on portrait and landscape images', () => {
    expect(cropBox(640, 320, 1, 50, 50)).toEqual({ x: 160, y: 0, size: 320 });
    expect(cropBox(320, 640, 2, 100, 100)).toEqual({ x: 160, y: 480, size: 160 });
  });
});
