# Technical Context: Demo Dude

## Technology Stack

### Desktop Framework
**Electron** with React

**Why Electron:**
- Mature ecosystem for media handling
- Excellent FFmpeg integration options (fluent-ffmpeg, @ffmpeg/ffmpeg)
- Cross-platform (Mac/Windows) with single codebase
- Built-in APIs for screen capture (desktopCapturer)
- Familiar web technologies for rapid development

**Alternative considered:** Tauri (smaller bundle, Rust-based, but less mature for video)

### Frontend
- **React** - UI components and state management
- **HTML5 `<video>` element** - Video preview playback
- **Canvas API** - Timeline rendering and clip visualization

### Media Processing
- **FFmpeg** - Core video processing engine
  - Encoding/decoding video
  - Stitching multiple clips
  - Applying overlay effects
  - Trim and concatenation operations
- **fluent-ffmpeg** - Node.js wrapper for FFmpeg commands

### Recording APIs
- **Electron desktopCapturer** - Screen capture
- **navigator.mediaDevices.getUserMedia()** - Webcam and audio capture
- **MediaRecorder API** - Actual recording to file

### File Storage
- **JSON** - Project file format (.ddproj)
- **File system** - Local storage for media assets and metadata
- **Temporary directory** - Auto-save location

## Project Structure

```
demo-dude/
├── src/
│   ├── main/              # Electron main process
│   │   ├── index.js       # App entry point
│   │   └── ipc/           # IPC handlers
│   ├── renderer/          # Electron renderer process
│   │   ├── components/    # React components
│   │   │   ├── Timeline/
│   │   │   ├── Preview/
│   │   │   ├── MediaLibrary/
│   │   │   └── Recording/
│   │   ├── hooks/         # React hooks
│   │   ├── utils/         # Utility functions
│   │   └── App.jsx        # Main app component
│   └── shared/            # Shared types/constants
├── assets/                # App icons, branding
├── build/                 # Build configuration
├── package.json
└── README.md
```

## Development Setup

### Prerequisites
- Node.js (v18+ recommended)
- npm or yarn
- FFmpeg installed globally (or bundled with app)

### Core Dependencies
```json
{
  "dependencies": {
    "react": "^19.x",
    "react-dom": "^19.x",
    "electron": "^31.x",
    "fluent-ffmpeg": "^2.1.x",
    "@ffmpeg-installer/ffmpeg": "^1.1.0",
    "electron-store": "^8.x",      // Persistent config storage
    "@anthropic-ai/sdk": "^0.x",   // Anthropic Claude SDK
    "openai": "^4.x"                // OpenAI SDK
  },
  "devDependencies": {
    "vite": "^7.x",                 // Build tooling
    "typescript": "^5.x",
    "vite-plugin-electron": "^0.29.0"
  }
}
```

### Development Commands
- `npm run dev` - Start development server with hot reload
- `npm run build` - Build production bundle
- `npm run package` - Package as desktop app (Mac/Windows)

## Data Model

### Project File Schema (.ddproj)
```javascript
{
  "version": "1.0",
  "timeline": {
    "tracks": [
      {
        "id": "track-1",
        "type": "video",
        "clips": [
          {
            "id": "clip-abc123",
            "sourceId": "take-1",
            "start": 0,
            "duration": 154,
            "trimIn": 0,
            "trimOut": 154,
            "effects": {
              "clickHighlight": true,
              "keyboardDisplay": true
            }
          }
        ]
      }
    ]
  },
  "mediaLibrary": [
    {
      "id": "take-1",
      "type": "recording",
      "name": "Take 1",
      "filePath": "./assets/take-1.webm",
      "metadataPath": "./assets/take-1.metadata.json",
      "duration": 154,
      "resolution": "1920x1080",
      "timestamp": "2025-10-28T10:34:00Z",
      "thumbnail": "./assets/take-1-thumb.jpg"
    }
  ]
}
```

### Metadata File Schema (.metadata.json)
Stored alongside each recording, captures click and keyboard data for effects.

```javascript
{
  "duration": 154,
  "clicks": [
    {
      "time": 2.34,    // Seconds from recording start
      "x": 450,        // Screen coordinates
      "y": 320,
      "button": "left" // "left" or "right"
    }
  ],
  "keystrokes": [
    {
      "time": 12.1,
      "keys": ["Cmd", "C"]  // Modifier keys + main key
    }
  ]
}
```

## File System Layout

### Development/Temp Storage
```
~/DemoDude/
  Temp/
    autosave-[timestamp]/
      project.ddproj
      assets/
        take-1.webm
        take-1.metadata.json
        take-1-thumb.jpg
  OptimizedMedia/
    [filename]_optimized.mp4  # Auto-optimized MOV files
```

### Secure Storage Location
```
Platform-specific secure storage:
- macOS: ~/Library/Application Support/demo-dude-config.json (encrypted)
- Windows: %APPDATA%/demo-dude-config.json (encrypted)
- Linux: ~/.config/demo-dude-config.json (encrypted)

Note: API keys are encrypted using OS keychain before storage
```

### User Projects
```
~/Documents/DemoDude Projects/
  my-demo/
    my-demo.ddproj
    assets/
      take-1.webm
      take-1.metadata.json
      take-1-thumb.jpg
```

## Platform-Specific Considerations

### macOS
- Screen recording requires user permission (Privacy & Security settings)
- System audio capture may need additional libraries (BlackHole, etc.)
- Code signing needed for distribution

### Windows
- Different audio capture APIs
- May need platform-specific screen capture handling
- Windows Defender warnings without code signing

## Known Technical Constraints

### Recording Limitations
- System audio capture is platform-dependent (may not work everywhere)
- Multiple monitors: User must select which screen to record
- Webcam + screen simultaneously requires careful stream management

### Export Limitations
- FFmpeg processing is CPU-intensive (may be slow on older machines)
- Large video files (>1GB) require careful memory management
- Effect rendering (click highlights, keyboard overlays) adds export time

### Performance Targets
- **Timeline responsiveness:** 60fps with 10+ clips
- **Preview playback:** 30-60fps minimum
- **Export speed:** Real-time or better (5min video in <5min)
- **App launch time:** <5 seconds cold start
- **Memory usage:** <500MB editing, <1GB export

## Development Priorities

### Phase 1 (Day 1) - MVP Core
1. Set up Electron + React project
2. Build basic UI layout
3. Implement recording window
4. Wire up screen/webcam capture
5. Save recordings + add to Media Library
6. Drag clips to timeline
7. Basic video preview

### Phase 2 (Day 2) - Polish & Export
1. Timeline clip trimming
2. Clip splitting
3. Metadata capture (clicks/keyboard)
4. FFmpeg export pipeline
5. Apply effects during export
6. Import external files
7. Project auto-save
8. Bug fixes and testing

## Testing Strategy

### Manual Testing Focus
- Complete record → edit → export flow
- Multi-take workflow
- Import and edit workflow
- Audio sync verification
- Exported video quality check
- Cross-platform testing (Mac/Windows)

### Error Scenarios to Test
- Recording failure (permissions denied)
- Export failure (disk space, FFmpeg errors)
- Missing media files in project
- Invalid file format on import
- Memory leaks with 20+ clips
- 15-minute editing session stability test

