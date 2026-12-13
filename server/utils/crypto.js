const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

// Decode 32-byte base64 key from DATA_ENCRYPTION_KEY
function getKey() {
  const raw = process.env.DATA_ENCRYPTION_KEY || '';
  if (!raw) {
    throw new Error('DATA_ENCRYPTION_KEY is missing in environment');
  }
  const buf = Buffer.from(raw, 'base64');
  if (buf.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY must decode to exactly 32 bytes');
  }
  return buf;
}

function isEncryptionConfigured() {
  try {
    getKey();
    return true;
  } catch {
    return false;
  }
}

// Encrypt a Buffer -> Buffer([iv(12), authTag(16), ciphertext])
function encryptBuffer(plainBuffer) {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]);
}

// Decrypt Buffer([iv(12), authTag(16), ciphertext]) -> Buffer
function decryptBuffer(packedBuffer) {
  const key = getKey();
  const iv = packedBuffer.subarray(0, 12);
  const tag = packedBuffer.subarray(12, 28);
  const ciphertext = packedBuffer.subarray(28);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function encryptText(plainText) {
  const encrypted = encryptBuffer(Buffer.from(String(plainText), 'utf8'));
  return encrypted.toString('base64');
}

function decryptText(base64Payload) {
  const decrypted = decryptBuffer(Buffer.from(base64Payload, 'base64'));
  return decrypted.toString('utf8');
}

module.exports = {
  isEncryptionConfigured,
  encryptBuffer,
  decryptBuffer,
  encryptText,
  decryptText,
};
