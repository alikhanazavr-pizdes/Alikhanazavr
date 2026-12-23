export const MAX_FRAME_BYTES = 4 * 1024 * 1024;

/** Checks the content, not the name: start and end markers of a JPEG file. */
export function isJpeg(bytes: Uint8Array): boolean {
  const n = bytes.length;
  return n > 100 && n <= MAX_FRAME_BYTES &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
    bytes[n - 2] === 0xff && bytes[n - 1] === 0xd9;
}
