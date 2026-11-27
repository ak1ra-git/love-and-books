import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

// Guarda contra importação em componentes client.
if (typeof window !== "undefined") {
  throw new Error("lib/auth/pin.ts só pode ser usado no servidor.");
}

export const COUPLE_PIN_SETTING_KEY = "couple_pin_hash";

const PIN_PATTERN = /^\d{4,6}$/;
const SCRYPT_KEY_LEN = 64;

/**
 * Valida que o PIN tem entre 4 e 6 dígitos numéricos.
 */
export function validatePinFormat(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

/**
 * Gera um hash seguro do PIN usando `scrypt` + salt aleatório de 16 bytes.
 * Formato persistido em `app_settings`: `<saltHex>:<hashHex>`.
 */
export function hashPin(pin: string): string {
  if (!validatePinFormat(pin)) {
    throw new Error("O PIN deve ter entre 4 e 6 dígitos numéricos.");
  }

  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(pin, salt, SCRYPT_KEY_LEN).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Compara o PIN informado com o hash salvo em tempo constante (`timingSafeEqual`).
 */
export function verifyPinHash(pin: string, storedHash: string): boolean {
  if (!validatePinFormat(pin)) {
    return false;
  }

  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedHex, "hex");
  const derivedBuffer = scryptSync(pin, salt, SCRYPT_KEY_LEN);

  if (expectedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, derivedBuffer);
}

/**
 * Gera um identificador anonimizado do IP do cliente para armazenar o limite de tentativas
 * sem guardar IPs crus no banco de dados.
 */
export function hashClientIp(rawIp: string): string {
  return createHash("sha256").update(rawIp).digest("hex").slice(0, 24);
}
