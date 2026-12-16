// Encryption for private data (AES-256-GCM with DATA_KEY from .env) and two-step sign-in codes (TOTP).
const crypto = require('crypto');

const MAGIC = Buffer.from('KMENC1'); // marks an encrypted file

const key = () => {
  const k = Buffer.from(process.env.DATA_KEY || '', 'base64');
  if (k.length !== 32) throw new Error('DATA_KEY must be 32 bytes (base64) — see backend/.env.example');
  return k;
};

// File/buffer layout: MAGIC | 12-byte IV | 16-byte auth tag | ciphertext
function encryptBuffer(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

function decryptBuffer(data) {
  if (!data.subarray(0, MAGIC.length).equals(MAGIC)) return data; // older, unencrypted file
  const iv = data.subarray(6, 18);
  const tag = data.subarray(18, 34);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data.subarray(34)), decipher.final()]);
}

const encryptText = (text) => encryptBuffer(Buffer.from(String(text), 'utf8')).toString('base64');
const decryptText = (b64) => decryptBuffer(Buffer.from(String(b64), 'base64')).toString('utf8');

// ---------- TOTP (RFC 6238), works with Google Authenticator, Microsoft Authenticator, Authy ----------

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str) {
  let bits = 0, value = 0;
  const out = [];
  for (const c of String(str).replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(c);
    if (i < 0) continue;
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

const newTotpSecret = () => base32Encode(crypto.randomBytes(20));

function totpCode(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const offset = h[h.length - 1] & 15;
  const num = (h.readUInt32BE(offset) & 0x7fffffff) % 1000000;
  return String(num).padStart(6, '0');
}

// Accepts the current code and one step either side (clock drift)
function verifyTotp(secret, code, now = Date.now()) {
  const clean = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const counter = Math.floor(now / 30000);
  return [-1, 0, 1].some(d => crypto.timingSafeEqual(Buffer.from(totpCode(secret, counter + d)), Buffer.from(clean)));
}

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

// Sensitive text kept in the database (e.g. sellers' bank details): stored as "enc:<base64>"
const sealField = (text) => (text ? `enc:${encryptText(text)}` : text);
const openField = (value) => {
  if (!value || !String(value).startsWith('enc:')) return value; // older, unencrypted value
  try {
    return decryptText(String(value).slice(4));
  } catch {
    return null;
  }
};

module.exports = { encryptBuffer, decryptBuffer, encryptText, decryptText, newTotpSecret, totpCode, verifyTotp, sha256, sealField, openField };
