// Pure-TypeScript RFC 7914 scrypt verification (using WebCrypto PBKDF2-SHA256)
// so mobile/tablet/iPhone offline builds can also verify legacy desktop Node scrypt hashes.

function rotl(v: number, c: number): number {
  return (v << c) | (v >>> (32 - c));
}

function salsa20_8(x: Uint32Array, w: Uint32Array): void {
  for (let i = 0; i < 16; i += 1) w[i] = x[i];

  for (let i = 0; i < 4; i += 1) {
    // Column round
    w[4] ^= rotl((w[0] + w[12]) | 0, 7);
    w[8] ^= rotl((w[4] + w[0]) | 0, 9);
    w[12] ^= rotl((w[8] + w[4]) | 0, 13);
    w[0] ^= rotl((w[12] + w[8]) | 0, 18);

    w[9] ^= rotl((w[5] + w[1]) | 0, 7);
    w[13] ^= rotl((w[9] + w[5]) | 0, 9);
    w[1] ^= rotl((w[13] + w[9]) | 0, 13);
    w[5] ^= rotl((w[1] + w[13]) | 0, 18);

    w[14] ^= rotl((w[10] + w[6]) | 0, 7);
    w[2] ^= rotl((w[14] + w[10]) | 0, 9);
    w[6] ^= rotl((w[2] + w[14]) | 0, 13);
    w[10] ^= rotl((w[6] + w[2]) | 0, 18);

    w[3] ^= rotl((w[15] + w[11]) | 0, 7);
    w[7] ^= rotl((w[3] + w[15]) | 0, 9);
    w[11] ^= rotl((w[7] + w[3]) | 0, 13);
    w[15] ^= rotl((w[11] + w[7]) | 0, 18);

    // Row round
    w[1] ^= rotl((w[0] + w[3]) | 0, 7);
    w[2] ^= rotl((w[1] + w[0]) | 0, 9);
    w[3] ^= rotl((w[2] + w[1]) | 0, 13);
    w[0] ^= rotl((w[3] + w[2]) | 0, 18);

    w[6] ^= rotl((w[5] + w[4]) | 0, 7);
    w[7] ^= rotl((w[6] + w[5]) | 0, 9);
    w[4] ^= rotl((w[7] + w[6]) | 0, 13);
    w[5] ^= rotl((w[4] + w[7]) | 0, 18);

    w[11] ^= rotl((w[10] + w[9]) | 0, 7);
    w[8] ^= rotl((w[11] + w[10]) | 0, 9);
    w[9] ^= rotl((w[8] + w[11]) | 0, 13);
    w[10] ^= rotl((w[9] + w[8]) | 0, 18);

    w[12] ^= rotl((w[15] + w[14]) | 0, 7);
    w[13] ^= rotl((w[12] + w[15]) | 0, 9);
    w[14] ^= rotl((w[13] + w[12]) | 0, 13);
    w[15] ^= rotl((w[14] + w[13]) | 0, 18);
  }

  for (let i = 0; i < 16; i += 1) {
    x[i] = (x[i] + w[i]) | 0;
  }
}

function blockMix(
  b: Uint32Array,
  r: number,
  x: Uint32Array,
  y: Uint32Array,
  w: Uint32Array
): void {
  const twoR = 2 * r;
  const lastOffset = (twoR - 1) * 16;
  for (let k = 0; k < 16; k += 1) {
    x[k] = b[lastOffset + k];
  }

  for (let i = 0; i < twoR; i += 1) {
    const srcOffset = i * 16;
    for (let k = 0; k < 16; k += 1) {
      x[k] ^= b[srcOffset + k];
    }
    salsa20_8(x, w);
    const dstBlock = (i & 1) === 0 ? i >>> 1 : r + (i >>> 1);
    const dstOffset = dstBlock * 16;
    for (let k = 0; k < 16; k += 1) {
      y[dstOffset + k] = x[k];
    }
  }

  b.set(y);
}

export async function deriveScryptHex(
  plain: string,
  saltUtf8: string,
  N = 16384,
  r = 8,
  p = 1,
  dkLen = 64
): Promise<string> {
  const enc = new TextEncoder();
  const passwordBytes = enc.encode(plain);
  const saltBytes = enc.encode(saltUtf8);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBytes,
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const blockWords = 32 * r; // 128*r bytes = 32*r uint32 words (256 words for r=8)
  const blockBytes = blockWords * 4;
  const bBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 1, hash: 'SHA-256' },
    keyMaterial,
    p * blockBytes * 8
  );
  const bAll = new Uint8Array(bBits);

  const v = new Uint32Array(N * blockWords);
  const x = new Uint32Array(blockWords);
  const tmp16 = new Uint32Array(16);
  const y = new Uint32Array(blockWords);
  const w = new Uint32Array(16);
  const intIdxOffset = (2 * r - 1) * 16;

  for (let blockIdx = 0; blockIdx < p; blockIdx += 1) {
    const view = new DataView(bAll.buffer, blockIdx * blockBytes, blockBytes);
    for (let k = 0; k < blockWords; k += 1) {
      x[k] = view.getUint32(k * 4, true);
    }

    for (let i = 0; i < N; i += 1) {
      v.set(x, i * blockWords);
      blockMix(x, r, tmp16, y, w);
    }

    for (let i = 0; i < N; i += 1) {
      const j = (x[intIdxOffset] >>> 0) & (N - 1);
      const vBase = j * blockWords;
      for (let k = 0; k < blockWords; k += 1) {
        x[k] ^= v[vBase + k];
      }
      blockMix(x, r, tmp16, y, w);
    }

    for (let k = 0; k < blockWords; k += 1) {
      view.setUint32(k * 4, x[k], true);
    }
  }

  const dkBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: bAll, iterations: 1, hash: 'SHA-256' },
    keyMaterial,
    dkLen * 8
  );

  return Array.from(new Uint8Array(dkBits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
