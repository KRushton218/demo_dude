# API Key Quick Start Guide

## 🚀 Quick Setup (2 minutes)

### 1. Get Your API Keys

Choose one or both providers:

**Anthropic Claude** (Recommended for this app)
1. Go to https://console.anthropic.com/
2. Sign up or log in
3. Click "API Keys" in the sidebar
4. Click "Create Key"
5. Copy your key (starts with `sk-ant-`)

**OpenAI**
1. Go to https://platform.openai.com/api-keys
2. Sign up or log in
3. Click "Create new secret key"
4. Copy your key (starts with `sk-`)

### 2. Add Keys to Demo Dude

1. Launch Demo Dude
2. Click the **⚙️ Settings** button in the top toolbar
3. Find "AI Services" section
4. Paste your API key in the appropriate field
5. Click **"Save Key"**
6. Done! ✅

### 3. Verify It's Working

- You should see **"✓ Configured"** next to the provider name
- Keys are encrypted and stored securely on your device
- You can reveal, update, or delete keys anytime

## 🔐 Security

Your API keys are:
- ✅ Encrypted using your OS keychain (same as your passwords)
- ✅ Never sent anywhere except API calls to Anthropic/OpenAI
- ✅ Stored locally on your device only
- ✅ Under your full control (delete anytime)

## 💡 What Can You Do With This?

Currently: API key storage is ready for future features!

**Coming Soon:**
- 🤖 AI-generated video descriptions
- 📝 Smart suggestions for improving your demos
- 🎙️ Automatic transcription
- ✨ Content optimization recommendations

## ❓ Common Questions

**Q: Is this safe?**
A: Yes! We use Electron's safeStorage API which uses your OS's secure credential storage (Keychain on Mac, Credential Manager on Windows). Same tech that stores your passwords.

**Q: Where are my keys stored?**
A: Locally on your computer in an encrypted config file. Never sent to our servers (we don't have any).

**Q: Will I be charged?**
A: You'll be charged by Anthropic/OpenAI based on your usage. Check their pricing pages. API calls are cheap - typically $0.01-0.10 per request for small operations.

**Q: Can I use the free tier?**
A: Both providers offer credits to get started. Check their websites for current offers.

**Q: What if I don't want to add API keys?**
A: That's fine! All existing Demo Dude features work without API keys. This is only for future AI-powered enhancements.

## 🛠️ Troubleshooting

**"Encryption is not available on this system"**
- On Linux, install `libsecret` package
- On Mac/Windows, this should work automatically

**Can't save key**
- Check that you copied the entire key (no extra spaces)
- Anthropic keys start with `sk-ant-`
- OpenAI keys start with `sk-`

**API calls failing**
- Verify your key is correct (click "Reveal Key")
- Check your account has credits
- Try generating a new key from the provider's dashboard

## 📚 More Information

- Full documentation: `docs/API_KEY_SECURITY.md`
- System architecture: `memory-bank/systemPatterns.md`
- Technical details: `memory-bank/techContext.md`

## 🎯 Next Steps

1. Get API key(s) from providers
2. Add to Demo Dude settings
3. Stay tuned for AI-powered features!

That's it! You're all set. 🎉

