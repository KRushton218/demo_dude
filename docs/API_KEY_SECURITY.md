# API Key Security Implementation

## Overview

Demo Dude now includes a secure API key storage system that allows users to safely store their Anthropic and OpenAI API keys for future AI-powered features. This implementation follows industry best practices for credential management in desktop applications.

## Architecture

### Security Stack

1. **Electron safeStorage API** - Platform-specific encryption
   - **macOS**: Uses Keychain (same system that stores your passwords)
   - **Windows**: Uses Credential Manager (DPAPI)
   - **Linux**: Uses libsecret
   
2. **electron-store** - Persistent configuration storage
   - Stores encrypted keys in a local config file
   - Additional layer of obfuscation

3. **IPC Isolation** - Main/Renderer process separation
   - API keys never exposed directly to renderer process
   - All encryption/decryption happens in main process
   - Secure IPC communication channel

## Features

### User-Facing Features

✅ **Settings UI**
- Clean modal interface accessible via settings button (⚙️)
- Separate sections for Anthropic Claude and OpenAI
- Visual status indicators (configured/not configured)
- Easy-to-use input fields with save/update/delete actions

✅ **Secure Operations**
- **Save**: Encrypt and store API keys
- **Reveal**: Temporarily show stored keys
- **Update**: Replace existing keys
- **Delete**: Remove keys with confirmation

✅ **Security Indicators**
- Users see whether keys are configured without exposing values
- Platform encryption availability check
- Clear security information in UI

### Developer Features

✅ **AI Service Client** (`src/renderer/services/aiService.ts`)
- Ready-to-use service for making API calls
- Support for both Anthropic Claude and OpenAI GPT
- Example methods:
  - `generateVideoDescription()` - Generate video descriptions
  - `suggestImprovements()` - Get AI suggestions for video edits
  
✅ **Extensible Architecture**
- Easy to add new AI providers
- Simple API for retrieving keys
- Type-safe interfaces

## File Structure

```
src/
├── main/
│   ├── services/
│   │   └── secureStorage.ts       # Secure storage service (main process)
│   ├── index.ts                    # IPC handlers for API keys
│   └── preload/
│       └── index.ts                # Exposed API to renderer
├── renderer/
│   ├── components/
│   │   └── Settings.tsx            # Settings UI modal
│   ├── services/
│   │   └── aiService.ts            # AI API client
│   └── App.tsx                     # Settings integration
└── shared/
    └── types.ts                     # Type definitions
```

## How It Works

### 1. User Stores an API Key

```typescript
// User enters key in Settings UI
// → Settings.tsx sends to main process
window.electronAPI.apiKey.set('anthropic', 'sk-ant-...')

// → Main process encrypts and stores
// src/main/index.ts (IPC handler)
SecureStorageService.setAPIKey('anthropic', apiKey)

// → Encrypted using OS keychain
// src/main/services/secureStorage.ts
safeStorage.encryptString(apiKey)
// → Stored as encrypted buffer in electron-store
```

### 2. Application Uses API Key

```typescript
// AI service retrieves key securely
const service = await createAIService('anthropic');

// → Retrieves from main process
window.electronAPI.apiKey.get('anthropic')

// → Main process decrypts
safeStorage.decryptString(encryptedBuffer)

// → Used for API calls (HTTPS only)
fetch('https://api.anthropic.com/v1/messages', {
  headers: { 'x-api-key': apiKey }
})
```

### 3. Security Flow

```
User Input (Renderer)
    ↓ IPC
Main Process (Secure)
    ↓ OS Encryption
Keychain/Credential Manager
    ↓ Encrypted Storage
electron-store (disk)
```

## Usage Examples

### For Users

1. **Adding an API Key**
   - Click settings button (⚙️) in toolbar
   - Enter your API key (get from provider's website)
   - Click "Save Key"
   - Key is encrypted and stored locally

2. **Updating a Key**
   - Click "Reveal Key" to see current key
   - Edit the key
   - Click "Update Key"

3. **Removing a Key**
   - Click "Delete Key"
   - Confirm deletion

### For Developers

```typescript
// Using the AI service
import { createAIService } from './services/aiService';

async function enhanceVideo() {
  // Create and initialize service
  const ai = await createAIService('anthropic');
  
  if (!ai) {
    console.error('API key not configured');
    return;
  }
  
  // Generate video description
  const description = await ai.generateVideoDescription(
    'My Demo Video',
    120 // duration in seconds
  );
  
  console.log('Generated description:', description);
}

// Checking if key exists
const result = await window.electronAPI.apiKey.has('anthropic');
if (result.hasKey) {
  // Key is configured, can enable AI features
}
```

## Security Best Practices Implemented

✅ **Never hardcode keys** - Keys are user-provided only
✅ **Encrypt at rest** - OS-level encryption before storage
✅ **Secure transmission** - Keys only sent via secure IPC
✅ **Minimal exposure** - Keys only decrypted when needed
✅ **User control** - Users can view, update, delete anytime
✅ **Platform native** - Uses OS security features
✅ **No network exposure** - Keys only used for HTTPS API calls
✅ **Principle of least privilege** - Only main process can decrypt

## Future AI Features

With secure API key storage in place, Demo Dude can now implement:

- 🤖 **AI-generated video descriptions** - Automatic titles and summaries
- 📝 **Smart clip suggestions** - AI recommends best takes
- 🎙️ **Automated transcription** - Speech-to-text for videos
- ✨ **Content optimization** - AI suggestions for improving demos
- 🗣️ **Voice-over generation** - Text-to-speech for narration
- 🎬 **Scene detection** - Automatic clip splitting
- 🏷️ **Auto-tagging** - AI-powered clip categorization

## API Provider Links

### Anthropic Claude
- Console: https://console.anthropic.com/
- API Docs: https://docs.anthropic.com/
- Pricing: https://www.anthropic.com/pricing

### OpenAI
- Platform: https://platform.openai.com/
- API Keys: https://platform.openai.com/api-keys
- API Docs: https://platform.openai.com/docs/
- Pricing: https://openai.com/pricing

## Troubleshooting

### "Encryption is not available on this system"
- This means safeStorage is not available on your platform
- On Linux, ensure libsecret is installed
- On Windows/Mac, this should work out of the box

### "Failed to decrypt API key"
- The encryption key may have changed (OS keychain reset)
- Solution: Delete and re-add your API key

### API calls failing
- Verify your API key is correct (click "Reveal Key")
- Check your internet connection
- Verify your API account has credits/quota

## Technical Details

### Encryption Method
- **macOS**: AES-256 via Keychain Services
- **Windows**: DPAPI (Data Protection API)
- **Linux**: AES-256 via libsecret

### Storage Location
- **macOS**: `~/Library/Application Support/demo-dude-config.json` (encrypted)
- **Windows**: `%APPDATA%/demo-dude-config.json` (encrypted)
- **Linux**: `~/.config/demo-dude-config.json` (encrypted)

### Data Format
```json
{
  "encrypted_api_key_anthropic": "base64EncodedEncryptedBuffer",
  "encrypted_api_key_openai": "base64EncodedEncryptedBuffer"
}
```

Note: The actual values are encrypted buffers, not plain text.

## Code References

### Main Files
- `src/main/services/secureStorage.ts` - Core encryption logic
- `src/main/index.ts` - IPC handlers (lines 260-331)
- `src/main/preload/index.ts` - Exposed API (lines 13-26)
- `src/renderer/components/Settings.tsx` - Settings UI
- `src/renderer/services/aiService.ts` - AI client implementation

### Type Definitions
- `src/shared/types.ts` - AIProvider, APIKeyConfig, StoredAPIKeys

## License & Privacy

- All encryption happens locally on the user's device
- No API keys are ever sent to Demo Dude servers (we don't have any!)
- Keys are stored using the same system that stores your OS passwords
- Open source - you can audit the security implementation

## Questions?

Check the memory bank files for more details:
- `memory-bank/systemPatterns.md` - Security architecture
- `memory-bank/techContext.md` - Technical implementation

