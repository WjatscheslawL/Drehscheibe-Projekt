/** Gemeinsame Regeln für hochgeladene Bilder. */

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB (der Browser verkleinert vorher)
export const IMAGE_KEY_RE = /^[a-f0-9-]{36}\.(webp|jpg|png)$/;

/** Erkennt das Bildformat an den ersten Bytes – nicht am (fälschbaren) Dateinamen. */
export function sniffImage(bytes: Uint8Array): { ext: 'webp' | 'jpg' | 'png'; type: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', type: 'image/webp' };
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes.length > 8 && bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return { ext: 'png', type: 'image/png' };
  return null;
}

export const kvKey = (key: string) => `bild:${key}`;
