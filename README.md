# Demo Dude

**A lightweight studio for technical demos**

Demo Dude is a desktop video editor optimized for recording and editing technical demonstrations. Built with Electron and React, it provides an intuitive timeline-based interface for creating professional demo videos.

## Features

### ✅ Implemented

- **Multi-track Timeline Editor**
  - Drag and drop clips onto timeline
  - Multi-track support with magnetic snapping
  - Clip reordering and deletion
  - Dynamic zoom controls
  - Real-time playback preview

- **Video Import & Management**
  - Import MP4, MOV, WebM, and other formats
  - Media library with metadata display
  - Rename/alias clips for organization
  - Drag & drop file import

- **Webcam Recording**
  - Record from any connected camera
  - Microphone audio capture
  - Live preview during recording
  - Sequential "Take N" naming
  - Auto-save to media library

- **Multi-track Composition**
  - Side-by-side video layout
  - Picture-in-Picture (PiP) mode
  - Customizable PiP position and size
  - Real-time preview with synchronized playback

- **Professional Export**
  - Export to MP4 or WebM
  - Resolution options (Source, 1080p, 720p)
  - Multi-track composition rendering
  - Real-time progress tracking
  - High-quality encoding (H.264/VP9)

- **Clip Editing**
  - Trim clips with resize handles
  - Adjust in/out points precisely
  - Visual feedback during editing
  - Magnetic timeline behavior

- **Secure API Integration**
  - Encrypted API key storage (Anthropic, OpenAI)
  - Platform-specific encryption (Keychain on macOS)
  - Settings modal for key management

## Installation

### Prerequisites

- Node.js 18 or higher
- npm or yarn
- macOS, Windows, or Linux

### Development Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd demo-dude
```

2. Install dependencies:
```bash
npm install
```

3. Run in development mode:
```bash
npm run dev
```

The app will launch with hot reload enabled.

## Building the App

### Quick Test Build (No Installer)

```bash
npm run build:dir
```

This creates an unpacked app in `release/mac/Demo Dude.app` (or `release/win-unpacked/` on Windows).

### Full Build with Installers

#### macOS
```bash
npm run build:mac
```

Creates DMG and ZIP files for both Intel and Apple Silicon.

#### Windows
```bash
npm run build:win
```

Creates NSIS installer and portable executable.

### Testing the Packaged App

#### macOS
```bash
open "release/mac/Demo Dude.app"
```

#### Windows
```bash
start "release/win-unpacked/Demo Dude.exe"
```

See [BUILD_GUIDE.md](BUILD_GUIDE.md) for detailed build instructions and troubleshooting.

## Usage

### Recording a Demo

1. Click the **Record** button in the toolbar
2. Select your camera and microphone
3. Click **Start Recording**
4. Click **Stop** when finished
5. Your recording appears in the Media Library as "Take N"

### Editing on the Timeline

1. Click clips in the Media Library to add them to the timeline
2. Drag clips to reorder them
3. Drag clip edges to trim start/end points
4. Use the playhead to scrub through your video
5. Add multiple tracks for picture-in-picture layouts

### Exporting Your Video

1. Click the **Export** button in the toolbar
2. Choose a file name and location
3. Select resolution (720p, 1080p, or Source)
4. Select format (MP4 or WebM)
5. Click **Export** and wait for completion

## Project Structure

```
demo-dude/
├── src/
│   ├── main/              # Electron main process
│   │   ├── index.ts       # Main entry point, IPC handlers
│   │   ├── preload/       # Preload scripts
│   │   └── services/      # Secure storage, etc.
│   ├── renderer/          # React application
│   │   ├── App.tsx        # Main app component
│   │   ├── components/    # UI components
│   │   ├── store/         # State management
│   │   ├── hooks/         # Custom React hooks
│   │   └── styles/        # CSS files
│   └── shared/            # Shared types and utilities
│       └── types.ts       # TypeScript type definitions
├── build/                 # Build resources (icons, entitlements)
├── dist/                  # Built renderer process
├── dist-electron/         # Built main process
├── release/               # Packaged applications
└── docs/                  # Documentation
```

## Technology Stack

- **Desktop Framework**: Electron 31
- **Frontend**: React 19 with TypeScript
- **Build Tool**: Vite 7
- **Video Processing**: FFmpeg (fluent-ffmpeg)
- **State Management**: React Context + useReducer
- **Packaging**: Electron Builder

## Development

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build and package for current platform |
| `npm run build:dir` | Build unpacked app (fastest, for testing) |
| `npm run build:mac` | Build macOS DMG and ZIP |
| `npm run build:win` | Build Windows installer and portable |
| `npm run preview` | Preview production build |

### Key Files

- `src/main/index.ts` - Main process, IPC handlers, FFmpeg integration
- `src/renderer/App.tsx` - Main React component
- `src/renderer/store/ProjectContext.tsx` - Global state management
- `src/renderer/components/Timeline.tsx` - Timeline editor
- `src/renderer/components/VideoPreview.tsx` - Video playback
- `src/renderer/components/ExportDialog.tsx` - Export functionality
- `vite.config.ts` - Vite and Electron configuration
- `package.json` - Dependencies and build configuration

## Architecture

### State Management

The app uses React Context with useReducer for state management:

- **Media Library**: Stores imported videos and recordings
- **Timeline**: Tracks with clips, positions, and trim points
- **Composition Settings**: Multi-track layout configuration
- **Playback State**: Current time, playing status

### IPC Communication

Main process exposes APIs via `contextBridge`:

- `window.electron.importVideo()` - Import video files
- `window.electron.export.start()` - Export timeline
- `window.electron.recording.*` - Recording APIs
- `window.electron.apiKeys.*` - Secure key storage

### Video Processing

- **Import**: FFmpeg extracts metadata (duration, resolution, framerate)
- **Preview**: HTML5 video elements with custom `media://` protocol
- **Export**: FFmpeg filter chains for composition and encoding

## Known Limitations

- Screen recording not yet implemented (webcam only)
- No undo/redo functionality
- No text overlays or transitions
- No audio mixing controls
- Cancel export not fully implemented

## Roadmap

- [ ] Screen recording with desktopCapturer API
- [ ] Screen + Webcam simultaneous recording
- [ ] Click highlighting effects
- [ ] Keyboard shortcut display
- [ ] Project save/load functionality
- [ ] Auto-save
- [ ] Undo/redo
- [ ] Text overlays
- [ ] Transitions between clips
- [ ] Audio volume controls

## Contributing

This is a project submission for a 72-hour build challenge. Contributions are welcome after the initial submission.

## License

ISC

## Author

Kiran Rushton

## Acknowledgments

Built as part of the ClipForge challenge - creating a desktop video editor in 72 hours.

