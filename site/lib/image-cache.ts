import { createHash } from 'node:crypto';
import { mkdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Kept between builds, also by the deploy workflow (actions/cache). */
export const IMAGE_CACHE_DIR = join(process.cwd(), '.cache', 'apercus');

/**
 * The image stored under the hash of `parts`, drawn and stored if missing. Parts must cover everything the
 * drawing depends on (content, drawing code, fonts): a part that changes draws the image again. Images
 * found are touched, so that the workflow can drop those no build used for a while.
 */
export async function cachedImage(parts: (string | Buffer)[], draw: () => Promise<Buffer>, dir = IMAGE_CACHE_DIR): Promise<Buffer> {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part).update('\0');
  const path = join(dir, `${hash.digest('hex')}.png`);
  const found = await readFile(path).catch(() => null);
  if (found) {
    const now = new Date();
    await utimes(path, now, now).catch(() => undefined);
    return found;
  }
  const image = await draw();
  await mkdir(dir, { recursive: true });
  await writeFile(path, image);
  return image;
}
