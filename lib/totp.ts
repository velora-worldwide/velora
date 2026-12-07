/**
 * VELORA — TOTP (RFC 6238) for 2-Step Verification.
 *
 * Real Time-based One-Time Passwords: SHA-1 HMAC, 6 digits, 30-second
 * window, ±1 window tolerance — the same codes produced by Google
 * Authenticator, Authy, 1Password, etc.
 *
 * Implemented by hand (base32 + a compact SHA-1 + HMAC-SHA1) so the app
 * needs no extra npm dependency and everything runs synchronously in the
 * browser. The secret never leaves the device in this local build.
 */

/* ------------------------------------------------------------- base32 */

const B32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** RFC 4648 base32 encode (no padding — authenticator apps accept this). */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += B32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

/** RFC 4648 base32 decode — case-insensitive, ignores spaces and padding. */
export function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[\s=]/g, "");
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    const idx = B32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

/* --------------------------------------------------------------- SHA-1 */

/**
 * Compact SHA-1 (FIPS 180-1) over a byte array. Synchronous and dependency
 * free — used only as the HMAC hash for TOTP, exactly as RFC 6238 expects.
 */
export function sha1(message: Uint8Array): Uint8Array {
  const ml = message.length;
  const withOne = ml + 1;
  const padLen = (56 - (withOne % 64) + 64) % 64;
  const total = withOne + padLen + 8;
  const buf = new Uint8Array(total);
  buf.set(message);
  buf[ml] = 0x80;
  const view = new DataView(buf.buffer);
  // message length in bits, 64-bit big-endian (high word is 0 for our sizes)
  view.setUint32(total - 4, ml * 8, false);
  view.setUint32(total - 8, Math.floor(ml / 0x20000000), false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Int32Array(80);
  const rotl = (x: number, n: number) => (x << n) | (x >>> (32 - n));

  for (let block = 0; block < total; block += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getInt32(block + i * 4, false);
    }
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const tmp = (rotl(a, 5) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = tmp;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setInt32(0, h0, false);
  outView.setInt32(4, h1, false);
  outView.setInt32(8, h2, false);
  outView.setInt32(12, h3, false);
  outView.setInt32(16, h4, false);
  return out;
}

/* ---------------------------------------------------------- HMAC-SHA1 */

function hmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;
  const keyBlock = new Uint8Array(blockSize);
  if (key.length > blockSize) {
    keyBlock.set(sha1(key));
  } else {
    keyBlock.set(key);
  }
  const inner = new Uint8Array(blockSize + message.length);
  const outer = new Uint8Array(blockSize + 20);
  for (let i = 0; i < blockSize; i++) {
    inner[i] = keyBlock[i] ^ 0x36;
    outer[i] = keyBlock[i] ^ 0x5c;
  }
  inner.set(message, blockSize);
  outer.set(sha1(inner), blockSize);
  return sha1(outer);
}

/* ---------------------------------------------------------------- TOTP */

export const TOTP_DIGITS = 6;
export const TOTP_PERIOD = 30;

/** Generate a fresh random base32 secret (20 bytes / 160 bits). */
export function generateTotpSecret(): string {
  const bytes = new Uint8Array(20);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return base32Encode(bytes);
}

/** The TOTP code for a given counter value (time step). */
export function totpAt(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const msg = new Uint8Array(8);
  const view = new DataView(msg.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);
  const hash = hmacSha1(key, msg);
  const offset = hash[hash.length - 1] & 0x0f;
  const binary =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);
  const code = binary % 10 ** TOTP_DIGITS;
  return String(code).padStart(TOTP_DIGITS, "0");
}

/** The current TOTP code for a secret (useful for testing/display). */
export function currentTotp(secret: string, atMs: number = Date.now()): string {
  return totpAt(secret, Math.floor(atMs / 1000 / TOTP_PERIOD));
}

/**
 * Verify a user-entered code against a secret, accepting the previous and
 * next 30-second windows too (±1 tolerance for clock drift / typing time).
 */
export function verifyTotp(
  secret: string,
  code: string,
  atMs: number = Date.now(),
): boolean {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  const counter = Math.floor(atMs / 1000 / TOTP_PERIOD);
  for (const delta of [-1, 0, 1]) {
    if (totpAt(secret, counter + delta) === clean) return true;
  }
  return false;
}

/** otpauth:// URI for authenticator apps (shown as text; also encodes into QR codes). */
export function otpauthUri(secret: string, accountLabel: string, issuer = "VELORA"): string {
  const label = encodeURIComponent(`${issuer}:${accountLabel}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/** Group a base32 secret into readable chunks of 4: "JBSW Y3DP EBLW …" */
export function formatSecret(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}
