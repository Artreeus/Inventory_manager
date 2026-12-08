import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

function scrypt(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number; maxmem: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

// OWASP-recommended scrypt parameters (N=2^15, r=8, p=1).
const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/**
 * Hashes a password using scrypt (memory-hard KDF) with a random salt.
 * Format: scrypt$N$r$p$salt$hash — parameters are embedded for future upgrades.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = (await scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 64 * 1024 * 1024,
  })) as Buffer;
  return ["scrypt", SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString("base64url"), derived.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  try {
    const [scheme, nRaw, rRaw, pRaw, saltRaw, hashRaw] = encoded.split("$");
    if (scheme !== "scrypt" || !saltRaw || !hashRaw) return false;
    const N = Number(nRaw);
    const r = Number(rRaw);
    const p = Number(pRaw);
    if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
    const salt = Buffer.from(saltRaw, "base64url");
    const expected = Buffer.from(hashRaw, "base64url");
    const derived = (await scrypt(password.normalize("NFKC"), salt, expected.length, {
      N,
      r,
      p,
      maxmem: 128 * 1024 * 1024,
    })) as Buffer;
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 10) issues.push("Password must be at least 10 characters.");
  if (!/[A-Z]/.test(password)) issues.push("Include at least one uppercase letter.");
  if (!/[a-z]/.test(password)) issues.push("Include at least one lowercase letter.");
  if (!/[0-9]/.test(password)) issues.push("Include at least one number.");
  if (!/[^A-Za-z0-9]/.test(password)) issues.push("Include at least one symbol.");
  return issues;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
