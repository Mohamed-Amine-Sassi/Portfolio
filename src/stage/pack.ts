// Lossless repacking of a baked mesh, so gzip can shrink it (about three times smaller).
// Neighbouring vertices are alike: storing differences, one channel and one byte position at a time, leaves long runs of small numbers.
// Used by scripts/bake (pack) and by machine.ts (unpack). Works on bytes, so nothing is rounded.
type Ints = Int16Array | Int8Array | Uint8Array | Uint32Array;

/** Each channel holds the difference with the value `stride` places earlier, folded so that small negatives are small too. */
export function pack(a: Ints, stride: number): Uint8Array {
  const w = a.BYTES_PER_ELEMENT, bits = w * 8, n = a.length / stride, out = new Uint8Array(a.byteLength);
  for (let k = 0, at = 0; k < stride; k++, at += n * w) for (let i = 0, last = 0; i < n; i++) {
    const v = a[i * stride + k], d = ((v - last) << (32 - bits)) >> (32 - bits), z = (d << 1) ^ (d >> 31);
    last = v;
    for (let y = 0; y < w; y++) out[at + y * n + i] = z >>> (8 * y);
  }
  return out;
}

/** The reverse of pack, written straight into `a`. */
export function unpack(from: Uint8Array, a: Ints, stride: number) {
  const w = a.BYTES_PER_ELEMENT, n = a.length / stride;
  for (let k = 0, at = 0; k < stride; k++, at += n * w) for (let i = 0, last = 0; i < n; i++) {
    let z = 0;
    for (let y = 0; y < w; y++) z |= from[at + y * n + i] << (8 * y);
    last += (z >>> 1) ^ -(z & 1);
    a[i * stride + k] = last;
    last = a[i * stride + k];
  }
}
