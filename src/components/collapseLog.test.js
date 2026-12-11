import { describe, it, expect } from 'vitest';
import { collapseLog } from './BattlePanel.jsx';

describe('collapseLog', () => {
  it('fasst gleiche Zeilen in Folge zusammen', () => {
    expect(collapseLog(['a', 'a', 'a', 'b', 'a'])).toEqual([{ text: 'a', n: 3 }, { text: 'b', n: 1 }, { text: 'a', n: 1 }]);
  });
});
