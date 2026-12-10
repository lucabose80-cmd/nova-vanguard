import { describe, it, expect } from 'vitest';
import { scrubEvent } from './monitoring.js';

describe('scrubEvent', () => {
  it('entfernt Nutzerdaten, Cookies und URL-Parameter', () => {
    const e = scrubEvent({
      user: { ip_address: '1.2.3.4' },
      request: { url: 'https://x.test/a?code=geheim#h', cookies: 'a=b', headers: { A: 'b' } },
    });
    expect(e.user).toBeUndefined();
    expect(e.request.cookies).toBeUndefined();
    expect(e.request.headers).toBeUndefined();
    expect(e.request.url).toBe('https://x.test/a');
  });
  it('lässt null durch', () => expect(scrubEvent(null)).toBeNull());
});
