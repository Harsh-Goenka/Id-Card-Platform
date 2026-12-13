/**
 * Canvas JPEGs carry no print size, so apps assume 72 or 96 DPI and show a
 * 300 DPI card several times too big. This writes the real DPI into the
 * JPEG's JFIF header, so a 1011 × 638 px card opens as 85.6 × 54 mm.
 * Changes `bytes` in place when it already has a JFIF header.
 */
export const setJpegDpi = (bytes, dpi) => {
  const value = Math.max(1, Math.min(65535, Math.round(dpi)));
  const high = value >> 8;
  const low = value & 255;

  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }

  const hasJfif =
    bytes[2] === 0xff &&
    bytes[3] === 0xe0 &&
    bytes[6] === 0x4a && // J
    bytes[7] === 0x46 && // F
    bytes[8] === 0x49 && // I
    bytes[9] === 0x46 && // F
    bytes[10] === 0;

  if (hasJfif) {
    bytes[13] = 1; // units: dots per inch
    bytes[14] = high;
    bytes[15] = low;
    bytes[16] = high;
    bytes[17] = low;
    return bytes;
  }

  const header = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
    high, low, high, low, 0x00, 0x00,
  ]);
  const output = new Uint8Array(bytes.length + header.length);
  output.set(bytes.subarray(0, 2), 0);
  output.set(header, 2);
  output.set(bytes.subarray(2), 2 + header.length);
  return output;
};
