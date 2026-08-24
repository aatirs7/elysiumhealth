import * as LocalAuthentication from "expo-local-authentication";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

/**
 * The PIN gate.
 *
 * There is no account and no identity provider. One person uses this on their
 * own phone, so the only thing worth protecting against is somebody picking
 * the phone up. A PIN does that. An auth service was solving a problem this
 * app does not have.
 *
 * The PIN is stored as a SHA-256 digest with a per install salt, never in
 * plaintext, so reading the keychain does not hand over the PIN itself. That
 * matters less than it would for a password, since a four digit PIN is
 * brute forceable in moments, but storing plaintext when hashing is two lines
 * away is indefensible.
 */

const KEYS = {
  hash: "health.pinHash",
  salt: "health.pinSalt",
  length: "health.pinLength",
} as const;

/** Every read swallows failure. A locked or unavailable keychain reads as unset. */
async function read(key: string): Promise<string | null> {
  return SecureStore.getItemAsync(key).catch(() => null);
}

async function digest(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function hasPin(): Promise<boolean> {
  return (await read(KEYS.hash)) !== null;
}

/** Length is stored so the entry screen can render the right number of dots. */
export async function pinLength(): Promise<number> {
  const stored = await read(KEYS.length);
  const parsed = stored ? Number.parseInt(stored, 10) : NaN;
  return Number.isFinite(parsed) ? parsed : 4;
}

export async function setPin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  const hash = await digest(pin, salt);
  await SecureStore.setItemAsync(KEYS.salt, salt);
  await SecureStore.setItemAsync(KEYS.hash, hash);
  await SecureStore.setItemAsync(KEYS.length, String(pin.length));
}

export async function verifyPin(pin: string): Promise<boolean> {
  const [hash, salt] = await Promise.all([read(KEYS.hash), read(KEYS.salt)]);
  if (!hash || !salt) return false;
  return (await digest(pin, salt)) === hash;
}

/** Clears the PIN. The session data on the device is untouched. */
export async function clearPin(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.hash).catch(() => {}),
    SecureStore.deleteItemAsync(KEYS.salt).catch(() => {}),
    SecureStore.deleteItemAsync(KEYS.length).catch(() => {}),
  ]);
}

/**
 * Face ID, when the hardware is present, enrolled, and a PIN already exists.
 *
 * The PIN is still the source of truth. Biometrics only skip typing it, they
 * never replace it, so a failed or unavailable scan always falls back to the
 * keypad rather than locking anyone out of their own phone.
 */
export async function canUseBiometrics(): Promise<boolean> {
  try {
    const [hardware, enrolled, pinSet] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      hasPin(),
    ]);
    return hardware && enrolled && pinSet;
  } catch {
    return false;
  }
}

export async function tryBiometrics(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Elysium",
      fallbackLabel: "Use PIN",
      disableDeviceFallback: true,
    });
    return result.success;
  } catch {
    return false;
  }
}
