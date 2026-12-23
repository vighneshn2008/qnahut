/**
 * Host passwords are kept only as a salted scrypt hash, so neither the saved
 * quiz nor the server's memory holds the password itself.
 */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const hash = promisify(scrypt);
const LENGTH = 32;

export const isHashed = (value) => /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(value || '');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await hash(String(password).normalize('NFKC'), salt, LENGTH);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

/** False for anything that isn't a proper hash, so a missing password never matches. */
export async function checkPassword(password, stored) {
  if (!isHashed(stored) || typeof password !== 'string' || !password) return false;
  const [, salt, expected] = stored.split('$');
  const key = await hash(password.normalize('NFKC'), Buffer.from(salt, 'hex'), LENGTH);
  return timingSafeEqual(key, Buffer.from(expected, 'hex'));
}
