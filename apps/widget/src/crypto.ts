/**
 * Crypto Manager - E2EE encryption for widget
 * Uses Web Crypto API for client-side encryption
 * 
 * Note: In a real implementation, crypto utilities would be bundled with the widget
 * For now, we'll implement them directly here
 */

export class CryptoManager {
  private privateKey: string | null = null;
  private publicKey: string | null = null;

  /**
   * Initialize crypto support check
   */
  public static initCrypto() {
    if (!window.crypto || !window.crypto.subtle) {
      console.warn('Web Crypto API not available. E2EE will be disabled.');
      return false;
    }
    return true;
  }

  /**
   * Generate key pair for this visitor
   */
  public async generateKeys(): Promise<void> {
    try {
      // Generate X25519 key pair
      const keyPair = await crypto.subtle.generateKey(
        {
          name: 'X25519',
          namedCurve: 'X25519',
        },
        true,
        ['deriveKey', 'deriveBits']
      );

      const publicKeyRaw = await crypto.subtle.exportKey('raw', keyPair.publicKey);
      const privateKeyRaw = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

      this.publicKey = this.arrayBufferToBase64(publicKeyRaw);
      this.privateKey = this.arrayBufferToBase64(privateKeyRaw);
    } catch (error) {
      console.error('Failed to generate keys:', error);
      throw error;
    }
  }

  /**
   * Get public key (for sharing with server/operator)
   */
  public async getPublicKey(): Promise<string | null> {
    if (!this.publicKey) {
      await this.generateKeys();
    }
    return this.publicKey;
  }

  /**
   * Derive shared secret with operator's public key
   */
  public async deriveSharedSecret(operatorPublicKey: string): Promise<string> {
    if (!this.privateKey) {
      throw new Error('Private key not generated');
    }
    
    const privateKeyObj = await this.importPrivateKey(this.privateKey);
    const publicKeyObj = await this.importPublicKey(operatorPublicKey);

    const sharedSecret = await crypto.subtle.deriveBits(
      {
        name: 'X25519',
        public: publicKeyObj,
      },
      privateKeyObj,
      256
    );

    return this.arrayBufferToBase64(sharedSecret);
  }

  /**
   * Encrypt a message
   */
  public async encryptMessage(message: string, sharedSecret: string): Promise<{
    ciphertext: string;
    iv: string;
    keyId: string;
  }> {
    const key = await this.importSharedSecret(sharedSecret);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encodedMessage = new TextEncoder().encode(message);

    const ciphertext = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv,
      },
      key,
      encodedMessage
    );

    const keyId = await this.hashString(sharedSecret);

    return {
      ciphertext: this.arrayBufferToBase64(ciphertext),
      iv: this.arrayBufferToBase64(iv),
      keyId: keyId.substring(0, 16),
    };
  }

  /**
   * Decrypt a message
   */
  public async decryptMessage(
    ciphertext: string,
    iv: string,
    sharedSecret: string
  ): Promise<string> {
    const key = await this.importSharedSecret(sharedSecret);
    const ivBuffer = this.base64ToArrayBuffer(iv);
    const ciphertextBuffer = this.base64ToArrayBuffer(ciphertext);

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

  // Helper methods
  private async importPrivateKey(base64Key: string): Promise<CryptoKey> {
    const keyData = this.base64ToArrayBuffer(base64Key);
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

  private async importPublicKey(base64Key: string): Promise<CryptoKey> {
    const keyData = this.base64ToArrayBuffer(base64Key);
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

  private async importSharedSecret(sharedSecret: string): Promise<CryptoKey> {
    const secretData = this.base64ToArrayBuffer(sharedSecret);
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
        salt: new Uint8Array(32),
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

  private async hashString(str: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return this.arrayBufferToBase64(hashBuffer);
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

/**
 * Initialize crypto on module load
 */
export function initCrypto() {
  CryptoManager.initCrypto();
}

