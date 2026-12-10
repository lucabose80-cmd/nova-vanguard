import { describe, it, expect } from 'vitest';
import { getAudio, setAudio, play } from './audio.js';

describe('audio', () => {
  it('Standard: Effekte an, Musik aus; ohne Browser-Audio kein Absturz', () => {
    expect(getAudio()).toEqual({ sfx: true, music: false });
    expect(() => play('upgrade')).not.toThrow();
    expect(() => setAudio({ sfx: false })).not.toThrow();
    expect(getAudio().sfx).toBe(false);
  });
});
