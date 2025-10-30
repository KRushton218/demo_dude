# Recording Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Demo Dude App                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   Webcam     │  │    Screen    │  │  Screen+Cam  │         │
│  │  Recorder    │  │   Recorder   │  │  Recorder    │         │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘         │
│         │                 │                  │                  │
│         └─────────────────┴──────────────────┘                  │
│                           │                                     │
│                           ▼                                     │
│                  ┌─────────────────┐                           │
│                  │ Recording Core  │                           │
│                  │  - MediaRecorder│                           │
│                  │  - Metadata     │                           │
│                  │  - Save Handler │                           │
│                  └────────┬────────┘                           │
│                           │                                     │
│                           ▼                                     │
│                  ┌─────────────────┐                           │
│                  │ Media Library   │                           │
│                  │  - Take-1.webm  │                           │
│                  │  - Take-2.webm  │                           │
│                  │  - metadata.json│                           │
│                  └────────┬────────┘                           │
│                           │                                     │
│                           ▼                                     │
│                  ┌─────────────────┐                           │
│                  │    Timeline     │                           │
│                  │  - Track 1      │                           │
│                  │  - Track 2      │                           │
│                  └────────┬────────┘                           │
│                           │                                     │
│                           ▼                                     │
│                  ┌─────────────────┐                           │
│                  │  Export (FFmpeg)│                           │
│                  │  + Effects      │                           │
│                  └─────────────────┘                           │
└─────────────────────────────────────────────────────────────────┘
```

## Recording Modes Comparison

### 1. Webcam Recording
```
┌─────────────────────────────────────┐
│  getUserMedia({ video, audio })    │
│         ↓                           │
│  ┌──────────────┐                  │
│  │   Webcam     │                  │
│  │   Stream     │                  │
│  │  1920x1080   │                  │
│  └──────┬───────┘                  │
│         │                           │
│         ▼                           │
│  MediaRecorder                      │
│         ↓                           │
│  Take-N.webm                        │
└─────────────────────────────────────┘
```

### 2. Screen Recording
```
┌─────────────────────────────────────┐
│  desktopCapturer.getSources()      │
│         ↓                           │
│  getUserMedia({                     │
│    video: { chromeMediaSourceId }, │
│    audio: false                     │
│  })                                 │
│         ↓                           │
│  ┌──────────────┐                  │
│  │   Screen     │                  │
│  │   Stream     │                  │
│  │  1920x1080+  │                  │
│  └──────┬───────┘                  │
│         │                           │
│         ├─ Metadata Capture         │
│         │  • Mouse clicks           │
│         │  • Keystrokes             │
│         │                           │
│         ▼                           │
│  MediaRecorder                      │
│         ↓                           │
│  Take-N.webm + metadata.json        │
└─────────────────────────────────────┘
```

### 3. Screen + Webcam (PiP)
```
┌─────────────────────────────────────────────────┐
│  Screen Stream + Webcam Stream                  │
│         ↓              ↓                        │
│  ┌──────────────┐  ┌──────────────┐           │
│  │   Screen     │  │   Webcam     │           │
│  │  1920x1080   │  │   640x480    │           │
│  └──────┬───────┘  └──────┬───────┘           │
│         │                 │                     │
│         └────────┬────────┘                     │
│                  ▼                              │
│         ┌─────────────────┐                    │
│         │  Canvas (30fps) │                    │
│         │  ┌────────────┐ │                    │
│         │  │   Screen   │ │                    │
│         │  │            │ │                    │
│         │  │   ┌─────┐  │ │                    │
│         │  │   │Cam  │  │ │ ← 25% overlay     │
│         │  │   └─────┘  │ │   bottom-right    │
│         │  └────────────┘ │                    │
│         └────────┬────────┘                    │
│                  │                              │
│                  ├─ Metadata Capture            │
│                  │  • Mouse clicks              │
│                  │  • Keystrokes                │
│                  │                              │
│                  ▼                              │
│         canvas.captureStream(30)               │
│                  ↓                              │
│           MediaRecorder                         │
│                  ↓                              │
│         Take-N.webm + metadata.json             │
└─────────────────────────────────────────────────┘
```

## Data Flow

### Recording Start
```
User Action
    ↓
Select Source (Screen/Window)
    ↓
Select Devices (Mic/Camera)
    ↓
Start Preview
    ↓
getUserMedia() → Streams
    ↓
[PiP Mode Only]
    ↓
Canvas Compositing (30fps loop)
    ↓
Start MediaRecorder
    ↓
Start Metadata Capture
    ↓
Recording Active
```

### Recording Stop
```
User Clicks Stop
    ↓
Stop MediaRecorder
    ↓
Stop Metadata Capture
    ↓
Collect Video Chunks
    ↓
Create Blob
    ↓
Convert to ArrayBuffer
    ↓
IPC: recording:save
    ↓
Main Process:
  - Generate Take-N name
  - Save video file
  - Save metadata.json
  - Extract video metadata (FFmpeg)
    ↓
Return MediaItem
    ↓
Add to Media Library
    ↓
Close Recorder Modal
```

## Metadata Capture Flow

```
Recording Starts
    ↓
Attach Event Listeners
    ↓
┌─────────────────────────────────────┐
│  User Interactions                  │
│                                     │
│  Mouse Click                        │
│      ↓                              │
│  Capture: time, x, y, button        │
│      ↓                              │
│  metadata.clicks.push(...)          │
│                                     │
│  Keyboard Press                     │
│      ↓                              │
│  Capture: time, keys[]              │
│      ↓                              │
│  metadata.keystrokes.push(...)      │
└─────────────────────────────────────┘
    ↓
Recording Stops
    ↓
Save metadata.json
    ↓
{
  "duration": 154.5,
  "clicks": [...],
  "keystrokes": [...]
}
```

## Canvas Compositing (PiP Mode)

```
┌─────────────────────────────────────────────────┐
│  Canvas Setup                                   │
│  - Width: screenWidth (e.g., 1920)             │
│  - Height: screenHeight (e.g., 1080)           │
│  - FPS: 30                                      │
└─────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────┐
│  Rendering Loop (requestAnimationFrame)        │
│                                                 │
│  1. Clear canvas (optional)                    │
│  2. Draw screen video (full canvas)            │
│     ctx.drawImage(screenVideo, 0, 0, w, h)     │
│  3. Draw border for PiP                        │
│     ctx.strokeRect(pipX-2, pipY-2, ...)        │
│  4. Draw webcam video (25% size)               │
│     ctx.drawImage(webcamVideo, pipX, pipY, ..) │
│  5. Request next frame                         │
│                                                 │
│  Loop continues until recording stops          │
└─────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────┐
│  Capture Stream                                 │
│  canvas.captureStream(30) → MediaStream        │
│  - Video track from canvas                     │
│  - Audio track from microphone                 │
└─────────────────────────────────────────────────┘
```

## IPC Communication

```
Renderer Process                Main Process
─────────────────              ──────────────

[Load Sources]
    │
    ├─→ recording:get-sources
    │                              │
    │                              ├─→ desktopCapturer.getSources()
    │                              │
    │                              ├─→ Map to { id, name, thumbnail, type }
    │                              │
    │   ←─────────────────────────┘
    │   sources[]
    │
    ▼
[Display Sources]


[Save Recording]
    │
    ├─→ recording:save
    │   { videoBlob, metadata }
    │                              │
    │                              ├─→ Generate Take-N name
    │                              │
    │                              ├─→ Save video file
    │                              │
    │                              ├─→ Save metadata.json
    │                              │
    │                              ├─→ FFmpeg metadata extraction
    │                              │
    │                              ├─→ Create MediaItem
    │                              │
    │   ←─────────────────────────┘
    │   { success, mediaItem }
    │
    ▼
[Add to Library]
```

## File System Structure

```
~/DemoDude/
├── Recordings/
│   ├── Take-1.webm              ← Video file
│   ├── Take-1.metadata.json     ← Metadata
│   ├── Take-2.webm
│   ├── Take-2.metadata.json
│   └── ...
│
└── OptimizedMedia/
    └── (imported MOV files optimized for web)
```

## Component Hierarchy

```
App.tsx
├── Toolbar
│   └── Record Dropdown
│       ├── Screen Recording → ScreenRecorder
│       └── Webcam Recording → WebcamRecorder
│
├── ScreenRecorder (Modal)
│   ├── Mode Selector
│   │   ├── Screen Only
│   │   └── Screen + Webcam (PiP)
│   │
│   ├── Source Selector
│   │   ├── Source Grid
│   │   │   ├── Screen 1
│   │   │   ├── Screen 2
│   │   │   ├── Chrome Window
│   │   │   └── ...
│   │   └── Refresh Button
│   │
│   ├── Preview Panel
│   │   ├── Screen Video Element
│   │   └── Webcam Video Element (PiP)
│   │
│   └── Controls
│       ├── Device Selectors
│       │   ├── Microphone Dropdown
│       │   └── Camera Dropdown (PiP mode)
│       │
│       ├── Start Recording Button
│       ├── Stop Recording Button
│       ├── Timer Display
│       └── Metadata Stats
│
└── WebcamRecorder (Modal)
    └── (Similar structure for webcam)
```

## State Management

```
ScreenRecorder Component State
├── mode: 'screen' | 'screen-webcam'
├── isRecording: boolean
├── sources: ScreenSource[]
├── selectedSource: string
├── selectedCamera: string
├── selectedMic: string
├── recordingTime: number
├── error: string | null
├── isLoadingSources: boolean
│
├── Refs
│   ├── screenVideoRef
│   ├── webcamVideoRef
│   ├── mediaRecorderRef
│   ├── screenStreamRef
│   ├── webcamStreamRef
│   ├── chunksRef
│   ├── startTimeRef
│   ├── timerIntervalRef
│   ├── recordedDurationRef
│   └── metadataRef
│       ├── clicks[]
│       └── keystrokes[]
│
└── Effects
    ├── Load sources on mount
    ├── Start preview when source selected
    └── Cleanup on unmount
```

## Performance Considerations

### Memory Usage
```
Component               Memory Usage
─────────────────────  ──────────────
Screen Stream          ~50-100 MB
Webcam Stream          ~20-50 MB
Canvas (PiP mode)      ~10-20 MB
MediaRecorder Buffer   ~50-100 MB
Metadata Arrays        ~1-5 MB
─────────────────────  ──────────────
Total (PiP mode)       ~130-275 MB
```

### CPU Usage
```
Operation              CPU Usage
─────────────────────  ──────────────
Screen Capture         Low (native)
Webcam Capture         Low (native)
Canvas Compositing     Medium (30fps)
MediaRecorder          Medium (encoding)
Metadata Capture       Very Low
─────────────────────  ──────────────
Total (PiP mode)       Medium
```

### Optimization Strategies
1. **Canvas FPS**: 30fps for PiP (good balance)
2. **Video Bitrate**: 5 Mbps (high quality, reasonable size)
3. **Metadata**: Lightweight event capture
4. **Cleanup**: Proper stream disposal on stop
5. **Memory**: Chunks collected, not full video in memory

## Error Handling

```
Error Type                  Handling Strategy
─────────────────────────  ────────────────────────────
Permission Denied          Show error message, guide user
No Sources Available       Show error, suggest refresh
Stream Failed              Cleanup, show error, retry option
Recording Failed           Stop recording, show error
Save Failed                Show error, keep recording data
Metadata Capture Failed    Continue recording, log warning
Canvas Compositing Failed  Fallback to screen-only mode
```

## Testing Strategy

```
Test Category          Tests
─────────────────────  ────────────────────────────
Unit Tests             - Component rendering
                       - State management
                       - Event handlers

Integration Tests      - IPC communication
                       - Stream management
                       - File saving

End-to-End Tests       - Full recording flow
                       - Screen + Webcam mode
                       - Metadata capture
                       - Media library integration

Performance Tests      - Memory usage
                       - CPU usage
                       - Recording duration limits
                       - Canvas rendering FPS

Error Tests            - Permission denied
                       - No sources
                       - Stream failures
                       - Save failures
```

## Future Architecture Considerations

### System Audio Capture
```
Current: Microphone only
Future:  Microphone + System Audio

Implementation:
- macOS: BlackHole or similar virtual audio device
- Windows: Windows Audio Session API (WASAPI)
- Linux: PulseAudio loopback
```

### Pause/Resume
```
Current: Continuous recording
Future:  Pause and resume

Implementation:
- MediaRecorder pause/resume methods
- Metadata timestamp adjustment
- Timeline gap handling
```

### Region Selection
```
Current: Full screen/window
Future:  Custom region

Implementation:
- Selection overlay UI
- Crop coordinates
- Canvas-based region capture
```

This architecture provides a solid foundation for the screen recording feature while allowing for future enhancements.

