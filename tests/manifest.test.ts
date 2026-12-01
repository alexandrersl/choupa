import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const PUBLIC = fileURLToPath(new URL('../site/public/', import.meta.url));
const manifest = JSON.parse(readFileSync(join(PUBLIC, 'manifest.webmanifest'), 'utf8'));

/** Width, height and whether the image has an alpha channel, read from the PNG header. */
function pngInfo(path: string): { width: number; height: number; alpha: boolean } {
  const bytes = readFileSync(path);
  const colorType = bytes[25]!;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), alpha: colorType === 4 || colorType === 6 };
}

describe('web app manifest (installation on a phone)', () => {
  it('has the fields browsers require to install the site', () => {
    expect(manifest.name).toBe('Volley UFOLEP-FSGT 37');
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.display).toBe('standalone');
    expect(manifest.lang).toBe('fr');
    expect(manifest.prefer_related_applications).toBeUndefined();
  });

  // The site lives under /choupa/ on GitHub Pages: relative addresses resolve against the manifest's own URL.
  it('uses relative addresses only', () => {
    const urls = [manifest.id, manifest.start_url, manifest.scope, ...manifest.icons.map((i: { src: string }) => i.src)];
    for (const url of urls) expect(url).not.toMatch(/^\/|^https?:/);
  });

  it('declares a 192 px icon, a 512 px icon and a maskable icon', () => {
    const declared = manifest.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes} ${i.purpose}`);
    expect(declared).toEqual(expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable']));
  });

  it.each(manifest.icons as { src: string; sizes: string; purpose: string }[])('$src exists with its declared size', (icon) => {
    const path = join(PUBLIC, icon.src);
    expect(existsSync(path)).toBe(true);
    const { width, height, alpha } = pngInfo(path);
    expect(`${width}x${height}`).toBe(icon.sizes);
    // A maskable icon is cropped by the launcher: its background must be opaque.
    if (icon.purpose === 'maskable') expect(alpha).toBe(false);
  });

  // iOS fills transparent areas of the home-screen icon with black.
  it('has an opaque 180 px Apple touch icon', () => {
    expect(pngInfo(join(PUBLIC, 'icons/apple-touch-icon.png'))).toEqual({ width: 180, height: 180, alpha: false });
  });
});
