import { describe, it, expect } from 'vitest';
import { fmt, setNotation } from './format.js';

describe('fmt', () => {
  it('kleine Zahlen ausgeschrieben', () => {
    expect(fmt(0)).toBe('0');
    expect(fmt(9999.9)).toBe('9.999');
  });
  it('Einheiten bis über Billionen hinaus', () => {
    expect(fmt(12_345)).toBe('12,3K');
    expect(fmt(2.4e12)).toBe('2,4T');
    expect(fmt(3.1e15)).toBe('3,1Qa');
    expect(fmt(7e33)).toBe('7,0Dc');
  });
  it('rundet nicht auf 1000 hoch', () => {
    expect(fmt(999_999)).toBe('1,0M');
  });
  it('sehr große, negative und ungültige Werte', () => {
    expect(fmt(1.23e40)).toBe('1,2e40');
    expect(fmt(-15_000)).toBe('−15,0K');
    expect(fmt(Infinity)).toBe('∞');
    expect(fmt(NaN)).toBe('0');
  });
  it('wählbare Schreibweise', () => {
    setNotation('sci');
    expect(fmt(1_234_567)).toBe('1,23e6');
    expect(fmt(5000)).toBe('5.000');
    setNotation('full');
    expect(fmt(1_234_567)).toBe('1.234.567');
    setNotation('short');
    expect(fmt(1_234_567)).toBe('1,2M');
  });
});
