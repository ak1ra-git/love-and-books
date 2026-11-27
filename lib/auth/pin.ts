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
export const SESSION_VERSION_SETTING_KEY = "session_version";

// Novos PINs exigem exatamente 6 dígitos numéricos; o login aceita 4–6 para compatibilidade legada.
const NEW_PIN_PATTERN = /^\d{6}$/;
const LOGIN_PIN_PATTERN = /^\d{4,6}$/;
const SCRYPT_KEY_LEN = 64;

// Hash fictício válido usado para manter tempo constante de verificação quando o perfil não existe.
export const DUMMY_SCRYPT_HASH =
  "00112233445566778899aabbccddeeff:" + "00".repeat(SCRYPT_KEY_LEN);

/**
 * Valida novos PINs (seed, `pin:set` e criação inicial em dev): exige 6 dígitos numéricos.
 */
export function validateNewPinFormat(pin: string): boolean {
  return NEW_PIN_PATTERN.test(pin);
}

/**
 * Valida formato no login (4 a 6 dígitos para não trancar quem ainda usa PIN de 4 dígitos).
 */
export function validatePinFormat(pin: string): boolean {
  return LOGIN_PIN_PATTERN.test(pin);
}

/**
 * Gera um hash seguro do PIN usando `scrypt` + salt aleatório de 16 bytes.
 * Formato persistido em `app_settings`: `<saltHex>:<hashHex>`.
 */
export function hashPin(pin: string): string {
  if (!validateNewPinFormat(pin)) {
    throw new Error("O novo PIN deve ter exatamente 6 dígitos numéricos.");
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
