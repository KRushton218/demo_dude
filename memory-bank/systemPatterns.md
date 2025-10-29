# System Patterns: Demo Dude

## Architecture Overview

Demo Dude follows a **desktop-native architecture** built on Electron, with clear separation between recording, editing, and export pipelines.

```
┌─────────────────────────────────────────────┐
│           Main Application Window           │
├─────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────────────┐ │
│  │   Preview    │  │   Timeline Editor    │ │
│  │   Panel      │  │   (Multi-track)      │ │
│  └──────────────┘  └──────────────────────┘ │
│  ┌──────────────────────────────────────┐   │
│  │      Media Library (Collapsible)     │   │
│  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
         ↕                    ↕
┌─────────────────┐  ┌─────────────────┐
│  Recording      │  │  Export         │
│  Window         │  │  Pipeline       │
│  (Separate)     │  │  (FFmpeg)       │
└─────────────────┘  └─────────────────┘
```

## Core Components

### 1. Recording System
**Pattern:** Separate modal window with metadata capture

**Flow:**
1. User opens recording window from main app
2. Select capture mode (screen/webcam/both)
3. Configure audio sources
4. Start recording → launches MediaRecorder + metadata listeners
5. Metadata captured in parallel (clicks, keystrokes)
6. Stop → Save video + metadata.json to temp directory
7. Add to Media Library, return to main window

**Key Design Decision:** Metadata is captured but NOT applied during recording. This keeps recording lightweight and lets users choose effects at export time.

### 2. Media Library
**Pattern:** Source-of-truth for all video assets

**Data Structure:**
```javascript
{
  "id": "take-1",
  "type": "recording" | "imported",
  "name": "Take 1",
  "filePath": "./assets/take-1.webm",
  "metadataPath": "./assets/take-1.metadata.json", // null for imports
  "duration": 154,
  "resolution": "1920x1080",
  "timestamp": "2025-10-28T10:34:00Z",
  "thumbnail": "./assets/take-1-thumb.jpg"
}
```

**Purpose:** 
- Single source for all media assets
- Recordings and imports live here
- Timeline clips reference library items (not direct file paths)

### 3. Timeline System
**Pattern:** Track-based composition with non-destructive editing

**Data Structure:**
```javascript
{
  "tracks": [
    {
      "id": "track-1",
      "type": "video",
      "clips": [
        {
          "id": "clip-abc123",
          "sourceId": "take-1",      // References Media Library
          "start": 0,                 // Position on timeline (seconds)
          "duration": 154,            // Clip duration (seconds)
          "trimIn": 0,                // Trim from start (seconds)
          "trimOut": 154,             // Trim from end (seconds)
          "effects": {
            "clickHighlight": true,
            "keyboardDisplay": true
          }
        }
      ]
    }
  ]
}
```

**Key Principles:**
- **Non-destructive:** Original files never modified
- **Reference-based:** Clips point to Media Library items
- **Trim-aware:** Track in/out points separately from timeline position
- **Multi-track:** Support overlays and compositing

### 4. Export Pipeline
**Pattern:** Effects applied at export time using FFmpeg

**Flow:**
1. Read timeline state (all tracks, clips, trims)
2. For each clip, load metadata.json
3. Generate FFmpeg command:
   - Concatenate clips respecting trim points
   - If effects enabled, add overlay filters:
     - Click highlights: Generate ripple/circle at timestamp + coordinates
     - Keyboard display: Generate text overlay at timestamp
4. Execute FFmpeg with progress tracking
5. Save to user-selected location

**Key Design Decision:** Effects applied during export (not recording) means:
- Lighter recording process (no real-time rendering)
- Users can toggle effects on/off without re-recording
- Metadata can be reused for different effect styles later

### 5. Project Persistence
**Pattern:** JSON-based project files with relative asset paths

**File Structure:**
```
my-demo/
  my-demo.ddproj          # Project file (JSON)
  assets/
    take-1.webm           # Original recording
    take-1.metadata.json  # Click/keyboard data
    take-1-thumb.jpg      # Thumbnail
    imported-video.mp4    # Imported files
```

**Auto-Save Strategy:**
- Active project saves to `~/DemoDude/Temp/autosave-[timestamp]/`
- Periodic auto-save every 30-60 seconds
- "Save As" moves from temp to permanent location
- Old temp saves cleaned up on app close

## Technical Decisions

### Why Electron?
- Mature ecosystem for media handling
- Excellent FFmpeg integration options
- Built-in screen capture APIs (desktopCapturer)
- Cross-platform with web technologies
- Fast development cycle for MVP

### Why Export-Time Effects?
- Keeps recording lightweight (no real-time rendering)
- User can change effects without re-recording
- Metadata is reusable for future effect types
- Simpler recording code (just capture, don't process)

### Why Timeline-First?
- Editing is the core value proposition
- Users spend most time arranging clips, not managing projects
- Preview + Timeline = immediate feedback loop
- Media Library is support structure, not main focus

### Why MediaRecorder + FFmpeg Split?
- **MediaRecorder** for capture: Native, reliable, good browser support
- **FFmpeg** for export: Powerful, flexible, handles complex compositions
- Clear separation of concerns: Capture vs. Processing

## Component Relationships

```
User Action → Component Response

[Record Button]
  → Open Recording Window
  → MediaRecorder starts
  → Metadata listeners active
  → Save video + metadata
  → Add to Media Library
  → Focus main window

[Drag clip to timeline]
  → Create clip reference
  → Position on track
  → Update timeline state
  → Trigger preview refresh

[Trim clip edge]
  → Update clip.trimIn or clip.trimOut
  → Update timeline state
  → Trigger preview refresh

[Export]
  → Read timeline state
  → Generate FFmpeg command
  → Apply effects from metadata
  → Execute with progress tracking
  → Save output file
```

## Performance Considerations

### Timeline Rendering
- Target: 60fps with 10+ clips
- Strategy: Canvas-based rendering for timeline tracks
- Optimize: Only render visible portion of timeline (viewport culling)

### Preview Playback
- Target: 30-60fps video playback
- Strategy: HTML5 `<video>` element with seek API
- Challenge: Multi-clip composition requires on-the-fly stitching or seek jumps

### Export Performance
- Target: Real-time or better (5min video in <5min)
- Strategy: FFmpeg hardware acceleration where available
- Bottleneck: Effect overlay rendering (click highlights, keyboard display)

### Memory Management
- Target: <500MB during editing, <1GB during export
- Strategy: Don't load full videos into memory, use file references
- Risk: Timeline with 20+ clips needs careful state management

