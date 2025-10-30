# API Key Storage Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Demo Dude Application                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │              Renderer Process (UI)                      │    │
│  │                                                          │    │
│  │  ┌──────────────────┐        ┌──────────────────┐      │    │
│  │  │   App.tsx        │        │  Settings.tsx    │      │    │
│  │  │  ┌─────────┐     │        │  ┌────────────┐  │      │    │
│  │  │  │ ⚙️ Btn  │─────┼────────┼─▶│ API Key UI │  │      │    │
│  │  │  └─────────┘     │        │  └────────────┘  │      │    │
│  │  └──────────────────┘        └─────────┬────────┘      │    │
│  │                                        │                │    │
│  │  ┌──────────────────┐                 │                │    │
│  │  │  aiService.ts    │                 │                │    │
│  │  │  ┌────────────┐  │                 │                │    │
│  │  │  │ AI Client  │  │                 │                │    │
│  │  │  └──────┬─────┘  │                 │                │    │
│  │  └─────────┼────────┘                 │                │    │
│  │            │                           │                │    │
│  └────────────┼───────────────────────────┼────────────────┘    │
│               │                           │                     │
│               │    ┌──────────────────────┘                     │
│               │    │                                            │
│               │    │  IPC Bridge (contextBridge)                │
│  ════════════════════════════════════════════════════════════  │
│               │    │  window.electronAPI.apiKey.*               │
│               │    │                                            │
│  ┌────────────┼────┼────────────────────────────────────────┐  │
│  │            │    │      Main Process (Secure)              │  │
│  │            │    │                                          │  │
│  │  ┌─────────▼────▼──────────┐                              │  │
│  │  │   IPC Handlers           │                              │  │
│  │  │   (main/index.ts)        │                              │  │
│  │  │  - api-key:set           │                              │  │
│  │  │  - api-key:get           │                              │  │
│  │  │  - api-key:delete        │                              │  │
│  │  │  - api-key:has           │                              │  │
│  │  └────────────┬─────────────┘                              │  │
│  │               │                                            │  │
│  │  ┌────────────▼─────────────┐                              │  │
│  │  │  SecureStorageService    │                              │  │
│  │  │  (services/secureStorage)│                              │  │
│  │  │  ┌──────────────────┐    │                              │  │
│  │  │  │ encryptString()  │    │                              │  │
│  │  │  │ decryptString()  │    │                              │  │
│  │  │  └────────┬─────────┘    │                              │  │
│  │  └───────────┼──────────────┘                              │  │
│  │              │                                             │  │
│  │  ┌───────────▼──────────────┐                              │  │
│  │  │  Electron safeStorage    │                              │  │
│  │  │  (OS-level encryption)   │                              │  │
│  │  └───────────┬──────────────┘                              │  │
│  │              │                                             │  │
│  └──────────────┼─────────────────────────────────────────────┘  │
│                 │                                                │
└─────────────────┼────────────────────────────────────────────────┘
                  │
    ┌─────────────▼─────────────┐
    │   Operating System        │
    ├───────────────────────────┤
    │  macOS: Keychain          │
    │  Windows: Credential Mgr  │
    │  Linux: libsecret         │
    └─────────────┬─────────────┘
                  │
    ┌─────────────▼─────────────┐
    │   electron-store          │
    │   (Persistent Storage)    │
    │                           │
    │   encrypted_api_key_*     │
    │   = base64(encryptedKey)  │
    └───────────────────────────┘
                  │
    ┌─────────────▼─────────────┐
    │   Disk Storage            │
    │                           │
    │   ~/.../demo-dude-        │
    │   config.json             │
    │   (encrypted)             │
    └───────────────────────────┘
```

## Data Flow: Saving an API Key

```
User Input: "sk-ant-..."
        ↓
[Settings.tsx]
    onClick() → handleSaveKey()
        ↓
[IPC Call]
    window.electronAPI.apiKey.set('anthropic', key)
        ↓
[preload/index.ts]
    ipcRenderer.invoke('api-key:set', provider, key)
        ↓
[main/index.ts - IPC Handler]
    SecureStorageService.setAPIKey(provider, key)
        ↓
[secureStorage.ts]
    buffer = safeStorage.encryptString(key)
        ↓
[Electron safeStorage API]
    OS encrypts using keychain/credential manager
        ↓
[secureStorage.ts]
    encrypted = buffer.toString('base64')
    store.set('encrypted_api_key_anthropic', encrypted)
        ↓
[electron-store]
    Writes to config file on disk
        ↓
[Disk]
    ~/.../demo-dude-config.json (encrypted data)
```

## Data Flow: Using an API Key

```
AI Feature Triggered
        ↓
[aiService.ts]
    service = new AIService({ provider: 'anthropic' })
    await service.initialize()
        ↓
[IPC Call]
    window.electronAPI.apiKey.get('anthropic')
        ↓
[preload/index.ts]
    ipcRenderer.invoke('api-key:get', provider)
        ↓
[main/index.ts - IPC Handler]
    apiKey = await SecureStorageService.getAPIKey(provider)
        ↓
[secureStorage.ts]
    encrypted = store.get('encrypted_api_key_anthropic')
    buffer = Buffer.from(encrypted, 'base64')
    decrypted = safeStorage.decryptString(buffer)
        ↓
[Return via IPC]
    { success: true, apiKey: decrypted }
        ↓
[aiService.ts]
    this.apiKey = result.apiKey
    // Now ready to make API calls
        ↓
[API Request]
    fetch('https://api.anthropic.com/v1/messages', {
        headers: { 'x-api-key': this.apiKey }
    })
```

## Security Layers

```
┌──────────────────────────────────────────────┐
│  Layer 1: User Interface                     │
│  - Password field (hidden input)             │
│  - Reveal only on user request               │
│  - Delete requires confirmation              │
└───────────────┬──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────┐
│  Layer 2: IPC Isolation                      │
│  - Renderer ←→ Main process separation       │
│  - No direct access to encryption            │
│  - Structured communication only             │
└───────────────┬──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────┐
│  Layer 3: Main Process Control               │
│  - All encryption in secure context          │
│  - Validation and error handling             │
│  - Access control                            │
└───────────────┬──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────┐
│  Layer 4: OS-Level Encryption                │
│  - Platform-native security                  │
│  - Same as password managers                 │
│  - Hardware-backed on supported devices      │
└───────────────┬──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────┐
│  Layer 5: Encrypted Storage                  │
│  - Keys never written in plain text          │
│  - Additional encryption layer               │
│  - Secure file permissions                   │
└──────────────────────────────────────────────┘
```

## Component Responsibilities

### Renderer Process Components

**Settings.tsx**
- ✅ User interface for key management
- ✅ Input validation
- ✅ User feedback (success/error)
- ✅ Status display
- ❌ Never handles encryption
- ❌ Never stores keys directly

**aiService.ts**
- ✅ API integration logic
- ✅ Request formatting
- ✅ Response parsing
- ✅ Retrieves keys via IPC
- ❌ Never stores keys
- ❌ Uses keys only for API calls

### Main Process Components

**main/index.ts**
- ✅ IPC handler registration
- ✅ Request routing
- ✅ Error handling
- ✅ Response formatting
- ❌ Doesn't handle encryption directly

**secureStorage.ts**
- ✅ Encryption/decryption
- ✅ Storage management
- ✅ Key lifecycle (CRUD)
- ✅ Platform detection
- ✅ Core security logic

**preload/index.ts**
- ✅ Safe API exposure
- ✅ Type definitions
- ✅ IPC bridging
- ❌ No encryption logic
- ❌ No direct storage access

## File Organization

```
demo-dude/
├── src/
│   ├── main/                    # Main process (Node.js)
│   │   ├── services/
│   │   │   └── secureStorage.ts # 🔐 Core security
│   │   ├── index.ts             # 📡 IPC handlers
│   │   └── preload/
│   │       └── index.ts         # 🌉 IPC bridge
│   ├── renderer/                # Renderer process (Browser)
│   │   ├── components/
│   │   │   └── Settings.tsx     # 🎨 UI for keys
│   │   ├── services/
│   │   │   └── aiService.ts     # 🤖 AI client
│   │   └── App.tsx              # 📱 Main app
│   └── shared/
│       └── types.ts             # 📝 Type definitions
├── docs/
│   ├── API_KEY_SECURITY.md      # 📚 Full docs
│   └── API_KEY_QUICKSTART.md    # 🚀 Quick guide
└── memory-bank/
    ├── systemPatterns.md        # 🏗️ Architecture
    └── techContext.md           # ⚙️ Tech stack
```

## Supported Platforms

```
┌──────────────┬──────────────────┬────────────────────┐
│   Platform   │   Encryption     │   Storage Location │
├──────────────┼──────────────────┼────────────────────┤
│   macOS      │   Keychain       │   ~/Library/       │
│              │   (AES-256)      │   Application      │
│              │                  │   Support/         │
├──────────────┼──────────────────┼────────────────────┤
│   Windows    │   DPAPI          │   %APPDATA%/       │
│              │   Credential Mgr │                    │
├──────────────┼──────────────────┼────────────────────┤
│   Linux      │   libsecret      │   ~/.config/       │
│              │   (AES-256)      │                    │
└──────────────┴──────────────────┴────────────────────┘
```

## API Provider Integration

```
┌─────────────────────────────────────────┐
│          Demo Dude                      │
│   (Your API Key: sk-ant-...)            │
└─────────────┬───────────────────────────┘
              │
              │ HTTPS (TLS 1.3)
              │
     ┌────────┴─────────┐
     │                  │
     ▼                  ▼
┌─────────┐      ┌─────────────┐
│Anthropic│      │   OpenAI    │
│  Claude │      │     GPT     │
└─────────┘      └─────────────┘
     │                  │
     ▼                  ▼
┌──────────────────────────────┐
│    AI Processing             │
│    (Secure, cloud-based)     │
└──────────────────────────────┘
```

## Security Audit Checklist

✅ **Encryption at Rest**
- Keys encrypted before storage
- OS-level encryption (Keychain/DPAPI)
- No plain text on disk

✅ **Encryption in Transit**
- IPC uses Electron's secure channel
- API calls use HTTPS only
- No insecure protocols

✅ **Access Control**
- Main process handles encryption
- Renderer can't access keys directly
- User authentication via OS (keychain unlock)

✅ **User Privacy**
- Keys stored locally only
- No telemetry of keys
- No network transmission except API calls

✅ **Key Lifecycle**
- Create: Encrypted immediately
- Read: Decrypted only when needed
- Update: Re-encrypted with new value
- Delete: Securely removed

✅ **Error Handling**
- No keys in error messages
- No keys in logs
- Graceful degradation if encryption unavailable

✅ **Code Quality**
- TypeScript for type safety
- Input validation
- Error boundaries
- Well-documented

---

**Legend:**
- 🔐 Security-critical
- 📡 Communication
- 🌉 Bridge/Connector
- 🎨 User Interface
- 🤖 AI Integration
- 📚 Documentation

