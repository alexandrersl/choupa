import { describe, expect, it } from 'vitest';
import { scriptJson } from '../site/lib/json.ts';

describe('scriptJson', () => {
  it('cannot end the script element it is written in, and reads back the same', () => {
    const value = { name: 'Équipe </script><img src=x onerror=alert(1)> 1' };
    const json = scriptJson(value);
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual(value);
  });
});
