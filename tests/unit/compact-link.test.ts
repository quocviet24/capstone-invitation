import { describe, expect, it } from 'vitest';
import { compactInvitationId, expandInvitationId, invitationUrl } from '../../src/domain';

describe('compact invitation links', () => {
  const examples = ['00'.repeat(20), 'ff'.repeat(20), '0123456789abcdef'.repeat(2) + '01234567'];
  it('round-trips the original 160-bit ID without changing Firestore paths', () => {
    for (const id of examples) {
      const compact = compactInvitationId(id);
      expect(compact).toMatch(/^[A-Za-z0-9_-]{27}$/);
      expect(expandInvitationId(compact)).toBe(id);
      expect(expandInvitationId(id)).toBe(id);
    }
  });
  it('exports a compact URL and removes the admin hash', () => {
    const url = new URL(invitationUrl(examples[0]!, 'https://example.org/capstone/?old=1#/admin'));
    expect(url.pathname).toBe('/capstone/');
    expect(url.hash).toBe('');
    expect(url.searchParams.get('old')).toBeNull();
    expect(expandInvitationId(url.searchParams.get('i')!)).toBe(examples[0]);
  });
  it('rejects malformed and noncanonical compact IDs', () => {
    for (const value of ['', 'bad', 'A'.repeat(26) + 'B', 'A'.repeat(27) + '=']) {
      expect(expandInvitationId(value)).toBe('');
    }
  });
});
