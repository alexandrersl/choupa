import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cachedImage } from '../site/lib/image-cache.ts';

describe('cachedImage', () => {
  it('draws an image once, then again only when one of its parts changes', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'apercus-'));
    let drawn = 0;
    const draw = async (): Promise<Buffer> => Buffer.from(`image ${++drawn}`);
    expect(String(await cachedImage(['drawing v1', 'card'], draw, dir))).toBe('image 1');
    expect(String(await cachedImage(['drawing v1', 'card'], draw, dir))).toBe('image 1');
    expect(String(await cachedImage(['drawing v2', 'card'], draw, dir))).toBe('image 2');
    expect(String(await cachedImage(['drawing v1', 'other card'], draw, dir))).toBe('image 3');
    expect(drawn).toBe(3);
  });
});
