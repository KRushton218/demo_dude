import { safeStorage } from 'electron';
import Store from 'electron-store';
import { AIProvider } from '../../shared/types';

// Initialize electron-store for persistent config
// Note: API keys are encrypted before storing
const store = new Store({
  name: 'demo-dude-config',
  projectName: 'demo-dude',
  encryptionKey: 'demo-dude-secure-storage', // Additional layer of obfuscation
});

/**
 * Secure Storage Service
 * 
 * Uses Electron's safeStorage API to encrypt sensitive data like API keys.
 * - macOS: Uses Keychain
 * - Windows: Uses Credential Manager (DPAPI)
 * - Linux: Uses libsecret
 * 
 * Keys are encrypted before being stored in electron-store.
 */
export class SecureStorageService {
  private static readonly KEY_PREFIX = 'encrypted_api_key_';

  /**
   * Check if encryption is available on this platform
   */
  static isEncryptionAvailable(): boolean {
    return safeStorage.isEncryptionAvailable();
  }

  /**
   * Store an API key securely
   */
  static async setAPIKey(provider: AIProvider, apiKey: string): Promise<void> {
    if (!this.isEncryptionAvailable()) {
      throw new Error('Encryption is not available on this system');
    }

    // Encrypt the API key using OS-level encryption
    const buffer = safeStorage.encryptString(apiKey);
    
    // Store the encrypted buffer as a base64 string
    const encryptedString = buffer.toString('base64');
    const storeKey = `${this.KEY_PREFIX}${provider}`;
    
    store.set(storeKey, encryptedString);
    
    console.log(`[SecureStorage] Stored encrypted API key for ${provider}`);
  }

  /**
   * Retrieve an API key securely
   */
  static async getAPIKey(provider: AIProvider): Promise<string | null> {
    if (!this.isEncryptionAvailable()) {
      throw new Error('Encryption is not available on this system');
    }

    const storeKey = `${this.KEY_PREFIX}${provider}`;
    const encryptedString = store.get(storeKey) as string | undefined;
    
    if (!encryptedString) {
      return null;
    }

    try {
      // Decrypt the API key
      const buffer = Buffer.from(encryptedString, 'base64');
      const decrypted = safeStorage.decryptString(buffer);
      
      return decrypted;
    } catch (error) {
      console.error(`[SecureStorage] Failed to decrypt API key for ${provider}:`, error);
      return null;
    }
  }

  /**
   * Delete an API key
   */
  static async deleteAPIKey(provider: AIProvider): Promise<void> {
    const storeKey = `${this.KEY_PREFIX}${provider}`;
    store.delete(storeKey);
    
    console.log(`[SecureStorage] Deleted API key for ${provider}`);
  }

  /**
   * Check if an API key exists for a provider
   */
  static async hasAPIKey(provider: AIProvider): Promise<boolean> {
    const storeKey = `${this.KEY_PREFIX}${provider}`;
    return store.has(storeKey);
  }

  /**
   * List all providers that have stored API keys
   */
  static async listProviders(): Promise<AIProvider[]> {
    const providers: AIProvider[] = [];
    const allKeys = Object.keys(store.store);
    
    for (const key of allKeys) {
      if (key.startsWith(this.KEY_PREFIX)) {
        const provider = key.replace(this.KEY_PREFIX, '') as AIProvider;
        providers.push(provider);
      }
    }
    
    return providers;
  }

  /**
   * Clear all stored API keys (use with caution)
   */
  static async clearAll(): Promise<void> {
    const providers = await this.listProviders();
    
    for (const provider of providers) {
      await this.deleteAPIKey(provider);
    }
    
    console.log('[SecureStorage] Cleared all API keys');
  }
}

