import { NativeModules, Platform } from 'react-native';
import Aes from 'react-native-aes-crypto';
import * as Application from 'expo-application';

const HARDCODED_SALT = 'DL_ATTENDANCE_SALT_v1_98374928374';

/**
 * Gets a unique device ID to bind encryption to the physical hardware.
 */
async function getUniqueDeviceId() {
  if (Platform.OS === 'ios') {
    return await Application.getIosIdForVendorAsync();
  } else if (Platform.OS === 'android') {
    return Application.androidId;
  }
  return 'fallback-device-id';
}

/**
 * Derives a 256-bit (32 byte) AES key using PBKDF2 with HMAC-SHA256
 */
async function deriveEncryptionKey() {
  const deviceId = await getUniqueDeviceId();
  // Cost factor of 5000 iterations for PBKDF2
  const key = await Aes.pbkdf2(deviceId, HARDCODED_SALT, 5000, 256);
  return key;
}

/**
 * Encrypts a string (e.g. JSON stringified embedding array)
 * Returns a base64 encoded string combining IV and Ciphertext: "IV:Ciphertext"
 */
export async function encryptData(text) {
  try {
    const key = await deriveEncryptionKey();
    const iv = await Aes.randomKey(16); // 16 bytes for AES-256-CBC IV
    const ciphertext = await Aes.encrypt(text, key, iv, 'aes-256-cbc');
    return `${iv}:${ciphertext}`;
  } catch (e) {
    console.error('Encryption Error:', e);
    throw new Error('Failed to encrypt biometric data.');
  }
}

/**
 * Decrypts a base64 encoded string combining IV and Ciphertext: "IV:Ciphertext"
 */
export async function decryptData(encryptedString) {
  try {
    const parts = encryptedString.split(':');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted data format.');
    }
    const iv = parts[0];
    const ciphertext = parts[1];
    const key = await deriveEncryptionKey();
    const cleartext = await Aes.decrypt(ciphertext, key, iv, 'aes-256-cbc');
    return cleartext;
  } catch (e) {
    console.error('Decryption Error:', e);
    throw new Error('Failed to decrypt biometric data. Data may be corrupted or from a different device.');
  }
}
