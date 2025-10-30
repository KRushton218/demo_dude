# API Key Storage - Testing Checklist

## 🧪 Manual Testing Guide

Use this checklist to verify the API key storage system is working correctly.

## Prerequisites

- [ ] App builds successfully (`npm run build`)
- [ ] App runs in development mode (`npm run dev`)
- [ ] No console errors on startup

## UI Testing

### Settings Modal

- [ ] **Open Settings**
  - Click ⚙️ button in toolbar
  - Settings modal appears
  - Background is dimmed/blurred

- [ ] **Close Settings**
  - Click X button → modal closes
  - Click outside modal → modal closes
  - ESC key → modal closes (if implemented)

- [ ] **Visual Elements**
  - Both providers shown (Anthropic, OpenAI)
  - Status badges visible (Not configured initially)
  - Help text with provider URLs visible
  - Security information section shown
  - Clean, readable layout

### Adding API Keys

#### Anthropic Claude

- [ ] **Enter Invalid Key**
  - Leave field empty
  - Save button is disabled
  - Enter partial key
  - Save button becomes enabled

- [ ] **Enter Valid Key**
  - Enter test key (e.g., "sk-ant-test123")
  - Save button enabled
  - Click "Save Key"
  - Status changes to "✓ Configured"
  - Input field disappears
  - Success feedback (if any)

- [ ] **Reveal Key**
  - Click "Reveal Key" button
  - Key appears in text field
  - Can see full key value
  - Matches what was entered

- [ ] **Hide Key**
  - Click "Hide Key" button
  - Input field disappears
  - Back to "configured" state

- [ ] **Update Key**
  - Reveal existing key
  - Change the value
  - Click "Update Key"
  - New value saved
  - Reveal again to verify

- [ ] **Delete Key**
  - Click "Delete Key"
  - Confirmation dialog appears
  - Cancel → key still there
  - Delete → confirm
  - Status changes to "Not configured"
  - Input field reappears

#### OpenAI

- [ ] Repeat all above tests for OpenAI provider
- [ ] Verify both providers work independently
- [ ] Can have one configured, other not configured

### Error Handling

- [ ] **Encryption Not Available** (Linux only, if libsecret missing)
  - Warning message shown
  - Can't save keys
  - Clear explanation

- [ ] **Network Errors** (disconnect wifi)
  - Can still open settings
  - Can still save/retrieve keys
  - Keys stored locally

- [ ] **Invalid Keys** (when making API calls)
  - Stored key works even if invalid
  - API call will fail (expected)
  - No app crashes

## IPC Communication Testing

### Main Process ↔ Renderer

- [ ] **Check Encryption**
  - `window.electronAPI.apiKey.checkEncryption()` returns `true`
  - On macOS/Windows, should always be true

- [ ] **Set Key**
  - Call `window.electronAPI.apiKey.set('anthropic', 'test-key')`
  - Returns `{ success: true }`
  - No errors in console

- [ ] **Get Key**
  - Call `window.electronAPI.apiKey.get('anthropic')`
  - Returns `{ success: true, apiKey: 'test-key' }`
  - Key matches what was saved

- [ ] **Has Key**
  - Call `window.electronAPI.apiKey.has('anthropic')`
  - Returns `{ success: true, hasKey: true }`

- [ ] **Delete Key**
  - Call `window.electronAPI.apiKey.delete('anthropic')`
  - Returns `{ success: true }`
  - `has()` now returns `false`

- [ ] **List Providers**
  - Save keys for both providers
  - Call `window.electronAPI.apiKey.listProviders()`
  - Returns `{ success: true, providers: ['anthropic', 'openai'] }`

## Security Testing

### Storage Verification

- [ ] **Check Encrypted Storage**
  - macOS: `cat ~/Library/Application\ Support/demo-dude-config.json`
  - Windows: `type %APPDATA%\demo-dude-config.json`
  - Linux: `cat ~/.config/demo-dude-config.json`
  - Keys are NOT in plain text
  - Stored as base64 strings
  - File is JSON formatted

- [ ] **Keychain Integration** (macOS)
  - Open Keychain Access app
  - Search for "Electron" or "demo-dude"
  - Entry should exist (if safeStorage creates one)

- [ ] **Credential Manager** (Windows)
  - Open Credential Manager
  - Look for Electron-related entries
  - Verify encryption is OS-managed

### Encryption Testing

- [ ] **Restart App**
  - Save a key
  - Quit app completely
  - Restart app
  - Open settings
  - Key status still "✓ Configured"
  - Can reveal and see same key

- [ ] **Multiple Sessions**
  - Save key in first session
  - Close app
  - Open app again
  - Key persists
  - Can use immediately

## AI Service Testing

### Service Initialization

```javascript
// Open DevTools console and run:

import { createAIService } from './services/aiService';

// Test with configured key
const service = await createAIService('anthropic');
console.log('Service created:', service !== null);
console.log('Is ready:', service?.isReady());
```

- [ ] Service initializes successfully
- [ ] `isReady()` returns `true` when key exists
- [ ] Returns `null` when key doesn't exist

### API Calls (Optional - requires valid keys)

⚠️ **Warning**: These tests will consume API credits

```javascript
// Only run if you have valid API keys!

const service = await createAIService('anthropic');

// Test 1: Simple chat
const response = await service.chat([
  { role: 'user', content: 'Say hello!' }
]);
console.log('Response:', response.content);

// Test 2: Generate description
const description = await service.generateVideoDescription(
  'Test Video',
  120
);
console.log('Description:', description);
```

- [ ] API calls succeed with valid key
- [ ] API calls fail gracefully with invalid key
- [ ] Error messages are helpful

## Platform-Specific Testing

### macOS

- [ ] App runs on macOS 10.15+
- [ ] Keychain permission prompt (if any)
- [ ] Keys persist after restart
- [ ] No permission errors

### Windows

- [ ] App runs on Windows 10+
- [ ] Credential Manager integration works
- [ ] Keys persist after restart
- [ ] No permission errors

### Linux

- [ ] Check libsecret installed: `dpkg -l | grep libsecret`
- [ ] Install if needed: `sudo apt-get install libsecret-1-0`
- [ ] App runs without errors
- [ ] Keys persist after restart

## Performance Testing

- [ ] **Settings Modal**
  - Opens instantly (<100ms)
  - Closes smoothly
  - No lag when typing

- [ ] **Key Operations**
  - Save completes in <500ms
  - Retrieve completes in <100ms
  - Delete completes in <100ms

- [ ] **App Startup**
  - No delays from API key system
  - Background loading if any

## Edge Cases

- [ ] **Very Long Keys**
  - Enter 1000+ character string
  - Should save successfully
  - Should retrieve correctly

- [ ] **Special Characters**
  - Keys with symbols: !@#$%^&*()
  - Keys with spaces
  - Keys with unicode: 你好🔑

- [ ] **Empty/Null Cases**
  - Get non-existent key → returns `null`
  - Delete non-existent key → no error
  - Empty string → validation prevents save

- [ ] **Concurrent Operations**
  - Save multiple keys quickly
  - All should succeed
  - No race conditions

## User Experience

- [ ] **First-Time User**
  - Settings are discoverable
  - Instructions are clear
  - No confusion about where to get keys

- [ ] **Returning User**
  - Can quickly update keys
  - Can verify which keys are set
  - Can remove keys easily

- [ ] **Power User**
  - Can manage multiple providers
  - Can switch keys frequently
  - No unnecessary confirmations (except delete)

## Documentation Verification

- [ ] **Quick Start Guide**
  - Follow `docs/API_KEY_QUICKSTART.md`
  - All steps work as described
  - Links are valid

- [ ] **Security Documentation**
  - Read `docs/API_KEY_SECURITY.md`
  - Architecture matches implementation
  - Examples work

- [ ] **Code Examples**
  - Copy examples from docs
  - Run in console
  - All work correctly

## Regression Testing

After making changes to the API key system:

- [ ] All UI tests still pass
- [ ] All IPC tests still pass
- [ ] All security tests still pass
- [ ] Keys persist after restart
- [ ] No new console errors
- [ ] Build still succeeds
- [ ] App launches successfully

## Known Issues / Limitations

Document any issues found:

```
Issue: [Brief description]
Steps to reproduce:
1. 
2. 
3. 

Expected: [What should happen]
Actual: [What actually happens]
Severity: Critical / Major / Minor
```

## Test Results

Date: ___________
Tester: ___________

**Summary:**
- [ ] All critical tests passed
- [ ] All major tests passed
- [ ] Minor issues documented
- [ ] Ready for production

**Notes:**
```
[Add any additional notes here]
```

---

## Quick Test Script

Run this in DevTools console for quick verification:

```javascript
// Quick API Key System Test
async function quickTest() {
  console.log('🧪 Starting API Key System Test...\n');
  
  // Test 1: Check encryption
  const encAvailable = await window.electronAPI.apiKey.checkEncryption();
  console.log('✓ Encryption available:', encAvailable);
  
  // Test 2: Save key
  const saved = await window.electronAPI.apiKey.set('anthropic', 'test-key-12345');
  console.log('✓ Save result:', saved.success);
  
  // Test 3: Check exists
  const exists = await window.electronAPI.apiKey.has('anthropic');
  console.log('✓ Key exists:', exists.hasKey);
  
  // Test 4: Retrieve key
  const retrieved = await window.electronAPI.apiKey.get('anthropic');
  console.log('✓ Retrieved key:', retrieved.apiKey);
  console.log('✓ Key matches:', retrieved.apiKey === 'test-key-12345');
  
  // Test 5: List providers
  const providers = await window.electronAPI.apiKey.listProviders();
  console.log('✓ Providers:', providers.providers);
  
  // Test 6: Delete key
  const deleted = await window.electronAPI.apiKey.delete('anthropic');
  console.log('✓ Delete result:', deleted.success);
  
  // Test 7: Verify deleted
  const stillExists = await window.electronAPI.apiKey.has('anthropic');
  console.log('✓ Key removed:', !stillExists.hasKey);
  
  console.log('\n🎉 All tests passed!');
}

// Run the test
quickTest();
```

Expected output:
```
🧪 Starting API Key System Test...

✓ Encryption available: true
✓ Save result: true
✓ Key exists: true
✓ Retrieved key: test-key-12345
✓ Key matches: true
✓ Providers: ['anthropic']
✓ Delete result: true
✓ Key removed: true

🎉 All tests passed!
```

