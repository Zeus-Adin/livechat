/**
 * End-to-End Encryption Utilities
 * 
 * Implements Signal-style encryption:
 * - X25519 for key exchange
 * - AES-GCM for message encryption
 * - Key rotation support
 * 
 * All encryption/decryption happens client-side.
 * Server only stores encrypted messages and cannot decrypt them.
 */

/**
 * Generate a new X25519 key pair for a user (visitor or operator)
 */
export async function generateKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'X25519',
      namedCurve: 'X25519',
    },
    true, // extractable
    ['deriveKey', 'deriveBits']
  );

  const publicKeyRaw = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  const privateKeyRaw = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    publicKey: arrayBufferToBase64(publicKeyRaw),
    privateKey: arrayBufferToBase64(privateKeyRaw),
  };
}

/**
 * Derive a shared secret from two key pairs (for E2EE)
 * This is used to establish a shared secret between visitor and operator
 */
export async function deriveSharedSecret(
  privateKey: string,
  publicKey: string
): Promise<string> {
  const privateKeyObj = await importPrivateKey(privateKey);
  const publicKeyObj = await importPublicKey(publicKey);

  const sharedSecret = await crypto.subtle.deriveBits(
    {
      name: 'X25519',
      public: publicKeyObj,
    },
    privateKeyObj,
    256
  );

  return arrayBufferToBase64(sharedSecret);
}

/**
 * Encrypt a message using AES-GCM
 * Returns ciphertext, IV, and key identifier
 */
export async function encryptMessage(
  message: string,
  sharedSecret: string
): Promise<{ ciphertext: string; iv: string; keyId: string }> {
  // Import the shared secret as a key
  const key = await importSharedSecret(sharedSecret);

  // Generate a random IV (12 bytes for GCM)
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ivBase64 = arrayBufferToBase64(iv);

  // Encrypt the message
  const encodedMessage = new TextEncoder().encode(message);
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    encodedMessage
  );

  // Generate a key ID (hash of the shared secret for identification)
  const keyId = await hashString(sharedSecret);

  return {
    ciphertext: arrayBufferToBase64(ciphertext),
    iv: ivBase64,
    keyId: keyId.substring(0, 16), // Use first 16 chars as key ID
  };
}

/**
 * Decrypt a message using AES-GCM
 */
export async function decryptMessage(
  ciphertext: string,
  iv: string,
  sharedSecret: string
): Promise<string> {
  const key = await importSharedSecret(sharedSecret);
  const ivBuffer = base64ToArrayBuffer(iv);
  const ciphertextBuffer = base64ToArrayBuffer(ciphertext);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBuffer,
    },
    key,
    ciphertextBuffer
  );

  return new TextDecoder().decode(decrypted);
}

/**
 * Import a private key from base64
 */
async function importPrivateKey(base64Key: string): Promise<CryptoKey> {
  const keyData = base64ToArrayBuffer(base64Key);
  return crypto.subtle.importKey(
    'pkcs8',
    keyData,
    {
      name: 'X25519',
      namedCurve: 'X25519',
    },
    false,
    ['deriveKey', 'deriveBits']
  );
}

/**
 * Import a public key from base64
 */
async function importPublicKey(base64Key: string): Promise<CryptoKey> {
  const keyData = base64ToArrayBuffer(base64Key);
  return crypto.subtle.importKey(
    'raw',
    keyData,
    {
      name: 'X25519',
      namedCurve: 'X25519',
    },
    false,
    ['deriveKey', 'deriveBits']
  );
}

/**
 * Import a shared secret as an AES-GCM key
 */
async function importSharedSecret(sharedSecret: string): Promise<CryptoKey> {
  const secretData = base64ToArrayBuffer(sharedSecret);
  
  // Derive an AES-GCM key from the shared secret using HKDF
  const baseKey = await crypto.subtle.importKey(
    'raw',
    secretData,
    'HKDF',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(32), // Fixed salt for consistency
      info: new TextEncoder().encode('ChatLive E2EE'),
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Hash a string using SHA-256
 */
async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return arrayBufferToBase64(hashBuffer);
}

/**
 * Convert ArrayBuffer to base64 string
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Convert base64 string to ArrayBuffer
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}





