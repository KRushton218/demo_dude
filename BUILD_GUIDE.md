# Demo Dude - Build & Package Guide

This guide explains how to build and package Demo Dude as a distributable desktop application.

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- macOS (for building Mac apps)
- Windows (for building Windows apps)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

This will install `electron-builder` along with all other dependencies.

### 2. Build the App (Development Test)

To build without creating installers (fastest, for testing):

```bash
npm run build:dir
```

This creates an unpacked app in `release/mac/Demo Dude.app` (or `release/win-unpacked/` on Windows).

### 3. Build Full Installers

#### macOS (DMG + ZIP)
```bash
npm run build:mac
```

Outputs:
- `release/Demo Dude-1.0.0-arm64.dmg` (Apple Silicon)
- `release/Demo Dude-1.0.0-x64.dmg` (Intel)
- `release/Demo Dude-1.0.0-arm64-mac.zip`
- `release/Demo Dude-1.0.0-x64-mac.zip`

#### Windows (NSIS Installer + Portable)
```bash
npm run build:win
```

Outputs:
- `release/Demo Dude Setup 1.0.0.exe` (installer)
- `release/Demo Dude 1.0.0.exe` (portable)

#### All Platforms
```bash
npm run build
```

## Build Scripts Explained

| Command | Description |
|---------|-------------|
| `npm run dev` | Run in development mode with hot reload |
| `npm run build:dir` | Build unpacked app (no installer) - fastest |
| `npm run build:mac` | Build macOS DMG and ZIP |
| `npm run build:win` | Build Windows installer and portable |
| `npm run build` | Build for current platform (full) |

## Build Process

The build process runs in this order:

1. **TypeScript Compilation** (`tsc`)
   - Compiles TypeScript to JavaScript
   - Checks for type errors

2. **Vite Build** (`vite build`)
   - Bundles renderer process (React app)
   - Outputs to `dist/`
   - Bundles main process (Electron)
   - Outputs to `dist-electron/`

3. **Electron Builder** (`electron-builder`)
   - Packages the app with Electron
   - Creates installers/DMG
   - Outputs to `release/`

## Configuration

The build configuration is in `package.json` under the `"build"` key:

```json
{
  "build": {
    "appId": "com.demodude.app",
    "productName": "Demo Dude",
    "directories": {
      "output": "release",
      "buildResources": "build"
    },
    "files": [
      "dist/**/*",
      "dist-electron/**/*",
      "package.json"
    ],
    "extraResources": [
      {
        "from": "node_modules/@ffmpeg-installer/ffmpeg/ffmpeg",
        "to": "ffmpeg"
      }
    ]
  }
}
```

### Key Configuration Points

- **FFmpeg Bundling**: FFmpeg binaries are included as `extraResources`
- **Icons**: Place icons in `build/` directory (see below)
- **Entitlements**: macOS permissions in `build/entitlements.mac.plist`

## App Icons

For professional builds, create app icons:

### Required Files

- `build/icon.icns` - macOS (512x512 or 1024x1024)
- `build/icon.ico` - Windows (256x256)
- `build/icon.png` - Linux (512x512)

### Creating Icons

1. Create a 1024x1024 PNG image
2. Convert to required formats:
   - Use https://cloudconvert.com/png-to-icns
   - Use https://cloudconvert.com/png-to-ico
3. Place in `build/` directory

**Note**: The app will build without icons but will use the default Electron icon.

## macOS Specific

### Entitlements

The app requires specific permissions for:
- Camera access (`com.apple.security.device.camera`)
- Microphone access (`com.apple.security.device.audio-input`)
- File system access (`com.apple.security.files.user-selected.read-write`)

These are configured in `build/entitlements.mac.plist`.

### Code Signing (Optional)

For distribution outside the App Store:

1. Get an Apple Developer account
2. Create a Developer ID Application certificate
3. Add to `package.json`:

```json
{
  "build": {
    "mac": {
      "identity": "Developer ID Application: Your Name (TEAM_ID)"
    }
  }
}
```

Without code signing, users will see a warning when opening the app (can be bypassed via System Preferences).

### Notarization (Optional)

For Gatekeeper approval:

1. Sign the app (see above)
2. Add Apple ID credentials
3. electron-builder will handle notarization

## Windows Specific

### Code Signing (Optional)

For trusted installation:

1. Obtain a code signing certificate
2. Add to `package.json`:

```json
{
  "build": {
    "win": {
      "certificateFile": "path/to/cert.pfx",
      "certificatePassword": "password"
    }
  }
}
```

## Troubleshooting

### Build Fails with "Cannot find module"

**Solution**: Run `npm install` to ensure all dependencies are installed.

### FFmpeg Not Found in Packaged App

**Solution**: Check that `extraResources` in `package.json` includes FFmpeg path.

### App Won't Open on macOS (Damaged/Unverified)

**Solution**: 
```bash
xattr -cr "/Applications/Demo Dude.app"
```

Or right-click the app and select "Open" (bypasses Gatekeeper).

### Build is Very Large (>500MB)

**Solution**: This is normal. Electron apps bundle Chromium and Node.js. Typical size: 200-400MB.

### "Cannot find dist-electron/index.js"

**Solution**: Run the full build process:
```bash
npm run build:dir
```

Don't skip the TypeScript compilation step.

## Testing the Packaged App

### macOS
```bash
open "release/mac/Demo Dude.app"
```

### Windows
```bash
start "release/win-unpacked/Demo Dude.exe"
```

## Distribution

### For Testing/Submission

1. Build the app: `npm run build:mac`
2. Upload to cloud storage (Google Drive, Dropbox)
3. Share download link

### For Production

1. Sign the app (macOS/Windows)
2. Notarize (macOS)
3. Create GitHub Release
4. Upload installers as release assets

## File Structure After Build

```
demo-dude/
├── dist/                    # Renderer process (React)
├── dist-electron/           # Main process (Electron)
├── release/                 # Packaged apps
│   ├── mac/
│   │   └── Demo Dude.app
│   ├── Demo Dude-1.0.0-arm64.dmg
│   ├── Demo Dude-1.0.0-x64.dmg
│   └── ...
└── build/                   # Build resources
    ├── icon.icns
    ├── icon.ico
    └── entitlements.mac.plist
```

## Performance Tips

- Use `build:dir` for quick testing (no compression)
- Build for specific platform only (faster than all platforms)
- Disable antivirus during build (can slow down significantly)

## Next Steps

1. Test the packaged app thoroughly
2. Create app icons for professional appearance
3. Set up code signing for trusted distribution
4. Create a GitHub Release for easy distribution

## Resources

- [Electron Builder Docs](https://www.electron.build/)
- [macOS Code Signing](https://www.electron.build/code-signing)
- [Windows Code Signing](https://www.electron.build/code-signing#windows)

