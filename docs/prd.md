# Demo Dude - Product Requirements Document (PRD)

**Version:** 1.0 MVP  
**Target Delivery:** Wednesday, October 29th, 2025 at 10:59 PM CT  
**Platform:** Desktop (Electron)

----------

## 1. Executive Summary

Demo Dude is a lightweight desktop video editor optimized for recording and editing technical demos quickly. Unlike heavy-duty editors, Demo Dude focuses on the core loop: **Record → Arrange → Export**. The MVP delivers a streamlined timeline-based editor with integrated screen recording capabilities.

### Key Differentiators

-   **Timeline-first interface** - Editing is the primary focus, not project management
-   **Built-in recording** - No need to use separate screen capture tools
-   **Export-time effects** - Click highlighting and keyboard shortcuts applied during export, not during recording
-   **Lightweight & fast** - Minimal UI, maximum efficiency

----------

## 2. Core Philosophy

**"A lightweight studio for technical demos"**

Demo Dude is designed for developers, product managers, and technical educators who need to:

-   Record quick software demonstrations
-   Make basic edits without learning complex software
-   Export polished videos with professional touches
-   Iterate rapidly when the first take isn't perfect

**What Demo Dude is NOT:**

-   Not a full production suite (no color grading, advanced VFX, etc.)
-   Not a collaboration platform
-   Not a project planning tool

----------

## 3. MVP Scope

### 3.1 Must-Have Features (Hard Requirements)

#### A. Recording Capability

-   [ ] Launch separate recording window from main editor
-   [ ] Capture modes:
    -   Screen only
    -   Webcam only
    -   Screen + Webcam (picture-in-picture)
-   [ ] Audio capture:
    -   Microphone input
    -   System audio (optional)
-   [ ] Recording controls:
    -   Start recording (optionally with 3-2-1 countdown)
    -   Pause/Resume
    -   Stop and save
-   [ ] Recordings added to Media Library NOT timeline

#### B. Timeline Editor

-   [ ] Multi-track timeline (support at least 2 video tracks)
-   [ ] Drag clips from Media Library onto timeline
-   [ ] Direct timeline manipulation:
    -   Trim clips (adjust in/out points by dragging edges)
    -   Split clips at playhead
    -   Delete clips
    -   Reorder clips (drag to reposition)
    -   Move clips between tracks
-   [ ] Playhead scrubbing
-   [ ] Zoom in/out on timeline
-   [ ] Snap-to-grid for easier alignment
-   [ ] Visual feedback for selected clips

#### C. Preview & Playback

-   [ ] Real-time video preview window
-   [ ] Play/pause controls
-   [ ] Scrub through timeline by dragging playhead
-   [ ] Audio playback synchronized with video
-   [ ] Preview shows current composition at playhead position

#### D. Media Library

-   [ ] Bottom panel (collapsible)
-   [ ] Display all recordings as "Takes" with:
    -   Sequential numbering (Take 1, Take 2, etc.)
    -   Timestamp
    -   Duration
    -   Thumbnail preview
-   [ ] Support for imported video files:
    -   Drag & drop import (MP4, MOV, WebM)
    -   File picker import
-   [ ] Distinguish between recordings and imported files

#### E. Export

-   [ ] Export timeline to MP4
-   [ ] Resolution options (720p, 1080p, or source resolution)
-   [ ] Progress indicator during export
-   [ ] Apply effects during export:
    -   Click highlighting (visual ripple at recorded click positions)
    -   Keyboard shortcut display (overlay showing keys pressed)
-   [ ] Save to local file system

#### F. Project Management

-   [ ] Auto-save to temporary location while editing
-   [ ] File menu operations:
    -   New Project
    -   Open Project
    -   Save As (move from temp to permanent location)
    -   Recent Projects
-   [ ] Project file format (.ddproj) contains:
    -   Timeline state (tracks, clips, positions, trims)
    -   References to media files
    -   Effect settings per clip

----------

### 3.2 Explicitly Out of Scope for MVP

-   Pre-recording "Green Room" / script planning view
-   Text overlays and titles
-   Transitions between clips
-   Audio editing (volume, fade, etc.)
-   Filters and color correction
-   Cloud storage / sharing
-   Collaboration features
-   Undo/redo (nice-to-have, but not blocking)
-   Keyboard shortcuts beyond basic play/pause
-   Custom cursor effects beyond click highlighting
-   Real-time annotation during recording

----------

## 4. User Interface Specification

**Key UI Elements:**

1.  **Top Toolbar**
    
    -   Record button (launches recording window)
    -   Import button (file picker for existing videos -- also accepts drag/drop)
    -   Export button (opens export dialog)
    -   Preferences (app settings)
2.  **Preview Panel**
    -   Large video preview (responsive, maintains aspect ratio)
    -   Playback controls below preview
    -   Timecode display
    -   Volume slider
3.  **Timeline Panel**
    -   Horizontal tracks (expandable vertically)
    -   Clip representation with visual trimming handles
    -   Time ruler with markers
    -   Add Track button
    -   Direct manipulation of clips (drag, trim, split)
4.  **Media Library** (Collapsible bottom panel)
    
    -   Thumbnail grid view
    -   Each item shows: thumbnail, name, timestamp, duration
    -   Drag-and-drop to timeline
    -   Import button for adding external files

----------

### 4.2 Recording Window (Modal/Separate)

```
┌───────────────────────────────────────────┐
│  Record New Take                    [×]   │
├───────────────────────────────────────────┤
│                                            │
│  Capture Mode:                             │
│  ○ Screen Only                            │
│  ● Screen + Webcam                        │
│  ○ Webcam Only                            │
│                                            │
│  Screen Selection:                         │
│  ● Entire Screen                          │
│  ○ Specific Window  [Choose... ▼]        │
│                                            │
│  Resolution:                               │
│  [1080p (1920x1080) ▼]                   │
│                                            │
│  Audio Sources:                            │
│  Microphone: [Built-in Microphone ▼]     │
│  ☑ Include System Audio                  │
│                                            │
│  Recording Options:                        │
│  ☑ 3-2-1 Countdown                       │
│  ☑ Capture click data for effects        │
│  ☑ Capture keyboard data for effects     │
│                                            │
│        [Cancel]  [Start Recording]        │
│                                            │
└───────────────────────────────────────────┘

```

**During Recording:**

-   Minimal floating bar shows:
    -   Recording indicator (red dot)
    -   Elapsed time
    -   Pause button
    -   Stop button
-   Hotkeys: Space to pause, Esc to stop

**After Recording:**

-   Window closes automatically
-   New file added to Media Library as "Take N"
-   Main editor window comes to foreground

----------

### 4.3 Export Dialog

```
┌───────────────────────────────────────────┐
│  Export Demo                        [×]   │
├───────────────────────────────────────────┤
│                                            │
│  File Name:                                │
│  [my-demo.mp4                         ]   │
│                                            │
│  Save Location:                            │
│  [~/Desktop              ] [Choose...]    │
│                                            │
│  Resolution:                               │
│  ● Source Resolution (1920x1080)          │
│  ○ 1080p (1920x1080)                      │
│  ○ 720p (1280x720)                        │
│                                            │
│  Effects to Apply:                         │
│  ☑ Click highlighting                     │
│  ☑ Keyboard shortcut display              │
│                                            │
│  ─────────────────────────────────────    │
│  Estimated file size: ~45 MB              │
│  Estimated export time: ~2 minutes        │
│                                            │
│         [Cancel]  [Export Video]          │
│                                            │
└───────────────────────────────────────────┘

```

**During Export:**

-   Progress bar with percentage
-   Current operation indicator (e.g., "Applying effects...", "Encoding video...")
-   Estimated time remaining
-   Cancel button

----------

## 5. Technical Architecture

### 5.1 Desktop Framework

**Recommendation:** Electron with React

**Rationale:**

-   Mature ecosystem for media handling
-   Good FFmpeg integration options
-   Cross-platform (Mac/Windows)
-   Familiar web technologies for rapid development

**Alternative:** Tauri (smaller bundle, Rust-based, but less mature for video)

### 5.2 Core Technology Stack

**Frontend:**

-   React for UI components
-   HTML5 `<video>` element for preview
-   Canvas API for timeline rendering and effect previews

**Media Processing:**

-   FFmpeg (via fluent-ffmpeg or @ffmpeg/ffmpeg)
-   For encoding, stitching clips, applying effects

**Recording:**

-   Electron's `desktopCapturer` API for screen capture
-   `navigator.mediaDevices.getUserMedia()` for webcam/audio
-   `MediaRecorder` API for actual recording

**File Storage:**

-   JSON-based .ddproj project files
-   Separate folder for media assets
-   Auto-save to temporary directory

### 5.3 Data Model

**Project Structure:**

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
            "sourceId": "take-1",  // References mediaLibrary
            "start": 0,             // Position on timeline (seconds)
            "duration": 154,        // Clip duration (seconds)
            "trimIn": 0,            // Trim from start (seconds)
            "trimOut": 154,         // Trim from end (seconds)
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

**Metadata File (per recording):**

```javascript
{
  "duration": 154,
  "clicks": [
    {"time": 2.34, "x": 450, "y": 320, "button": "left"},
    {"time": 5.67, "x": 680, "y": 180, "button": "left"}
  ],
  "keystrokes": [
    {"time": 12.1, "keys": ["Cmd", "C"]},
    {"time": 15.3, "keys": ["Cmd", "V"]}
  ]
}

```

### 5.4 File System Layout

```
~/DemoDude/
  Temp/
    autosave-[timestamp]/
      project.ddproj
      assets/
        take-1.webm
        take-1.metadata.json
        take-1-thumb.jpg
  
~/Documents/DemoDude Projects/
  my-demo/
    my-demo.ddproj
    assets/
      [same structure as above]

```

----------

## 6. User Workflows

### 6.1 First-Time User - Quick Demo

**Goal:** Record and export a simple demo in under 5 minutes

1.  User opens Demo Dude
2.  Sees empty timeline with prominent "Record" button
3.  Clicks **[⏺ Record]**
4.  Selects "Screen + Webcam", chooses resolution
5.  Clicks **[Start Recording]**
6.  3-2-1 countdown
7.  Records demo (pause/resume as needed)
8.  Clicks Stop
9.  Recording appears in Media Library as "Take 1"
10.  User drags "Take 1" to Timeline Track 1
11.  Scrubs through, trims unwanted beginning/end
12.  Clicks **[Export]**
13.  Selects effects (click highlighting, keyboard display)
14.  Exports to Desktop

**Success Criteria:**

-   No confusion about where recording went
-   Trimming is intuitive (drag handles)
-   Export completes without errors

----------

### 6.2 Power User - Multi-Take Workflow

**Goal:** Record multiple takes, pick the best parts, combine into final video

1.  User opens Demo Dude
2.  Records Take 1 - makes a mistake halfway through
3.  Records Take 2 - better, but intro was better in Take 1
4.  Media Library shows:
    -   Take 1 (10:34 AM, 02:34)
    -   Take 2 (10:39 AM, 01:45)
5.  User drags intro portion of Take 1 to Track 1
6.  Splits Take 1 at mistake point, deletes bad section
7.  Drags Take 2 onto Track 1 after Take 1 intro
8.  Previews full sequence
9.  Fine-tunes with trimming
10.  Exports final composite video

**Success Criteria:**

-   Easy to distinguish between takes
-   Splitting clips is straightforward
-   Preview accurately shows final output

----------

### 6.3 Import & Edit Workflow

**Goal:** Edit an existing video recorded with another tool

1.  User opens Demo Dude
2.  Clicks **[Import Clip]**
3.  Selects existing MP4 file from disk
4.  File appears in Media Library as "imported-video.mp4"
5.  User drags to timeline
6.  Trims unwanted sections
7.  Adds another clip from Media Library on Track 2 (overlay)
8.  Exports composite

**Success Criteria:**

-   Imported files clearly distinguished from recordings
-   No metadata means no click/keyboard effects (graceful degradation)
-   Export works correctly with mixed sources

----------

## 7. Technical Considerations

### 7.1 Click & Keyboard Metadata Capture

**During Recording:**

```javascript
// In recording window (Electron renderer process)
const metadata = {
  clicks: [],
  keystrokes: []
};

const recordingStartTime = Date.now();

window.addEventListener('mousedown', (e) => {
  const time = (Date.now() - recordingStartTime) / 1000;
  metadata.clicks.push({
    time,
    x: e.screenX,  // Global screen coordinates
    y: e.screenY,
    button: e.button === 0 ? 'left' : 'right'
  });
});

window.addEventListener('keydown', (e) => {
  const time = (Date.now() - recordingStartTime) / 1000;
  const keys = [];
  if (e.metaKey) keys.push('Cmd');
  if (e.ctrlKey) keys.push('Ctrl');
  if (e.shiftKey) keys.push('Shift');
  if (e.altKey) keys.push('Alt');
  keys.push(e.key);
  
  metadata.keystrokes.push({ time, keys });
});

// On stop, save metadata alongside video

```

**During Export:**

-   Read metadata.json
-   For each click, generate overlay at timestamp
-   For each keystroke, generate text overlay at timestamp
-   Use FFmpeg with overlay filters

### 7.2 Export Pipeline

```javascript
// Simplified export flow
async function exportVideo(timeline, effects) {
  // 1. Generate FFmpeg command to stitch clips
  const baseCommand = generateStitchCommand(timeline);
  
  // 2. If effects enabled, add overlay filters
  if (effects.clickHighlight) {
    baseCommand.addClickOverlays(metadata.clicks);
  }
  
  if (effects.keyboardDisplay) {
    baseCommand.addKeyboardOverlays(metadata.keystrokes);
  }
  
  // 3. Execute FFmpeg
  await baseCommand.run();
  
  // 4. Update progress UI
  baseCommand.on('progress', (progress) => {
    updateProgressBar(progress.percent);
  });
}

```

### 7.3 Performance Targets

-   **Timeline responsiveness:** Smooth at 60fps with 10+ clips
-   **Preview playback:** Minimum 30fps, ideally 60fps
-   **Export speed:** Real-time or better (5min video exports in <5min)
-   **App launch time:** <5 seconds cold start
-   **Memory usage:** <500MB during editing, <1GB during export

----------

## 8. MVP Acceptance Criteria

### 8.1 Core Functionality

-   [ ] Can record screen + webcam simultaneously
-   [ ] Recordings automatically appear in Media Library
-   [ ] Can drag clips from Media Library to Timeline
-   [ ] Can trim clips by dragging edges in Timeline
-   [ ] Can split clips at playhead position
-   [ ] Can delete clips from Timeline
-   [ ] Preview accurately shows current Timeline state
-   [ ] Can export Timeline to MP4
-   [ ] Click highlighting works in exported video
-   [ ] Keyboard shortcuts display works in exported video
-   [ ] Can import external MP4/MOV/WebM files
-   [ ] Project auto-saves while editing
-   [ ] Can "Save As" to create permanent project file
-   [ ] Can open existing project files

### 8.2 Quality Metrics

-   [ ] No crashes during 15-minute editing session
-   [ ] No memory leaks (test with 20+ clips)
-   [ ] Export completes successfully every time
-   [ ] Exported video quality matches source
-   [ ] Audio stays synchronized with video

### 8.3 Usability

-   [ ] First-time user can complete record → edit → export flow without help
-   [ ] Clip trimming is intuitive (hover shows handles)
-   [ ] Media Library clearly distinguishes takes by timestamp
-   [ ] Recording settings are easy to understand
-   [ ] Export dialog provides clear options

----------

## 9. Implementation Plan

### Day 1 (Tuesday) - MVP Core

**Morning:**

1.  Set up Electron/Tauri project structure
2.  Build basic UI layout (preview + timeline + media library)
3.  Implement file menu (New, Open, Save As)

**Afternoon:** 4. Implement recording window UI 5. Wire up screen/webcam capture 6. Save recordings to disk + add to Media Library

**Evening:** 7. Implement timeline drag-and-drop from Media Library 8. Basic video preview (play/pause) 9. **SUBMIT MVP** by 10:59 PM CT

### Day 2 (Wednesday) - Polish & Export

**Morning:**

1.  Implement timeline clip trimming (drag handles)
2.  Implement clip splitting
3.  Timeline zoom in/out

**Afternoon:** 4. Metadata capture during recording (clicks/keyboard) 5. Export pipeline setup (FFmpeg) 6. Apply effects during export

**Evening:** 7. Import external files 8. Project auto-save 9. Bug fixes and testing 10. **SUBMIT FINAL** by 10:59 PM CT

----------

## 10. Out of Scope (Future Versions)

These features are explicitly deferred to post-MVP:

-   **Pre-recording planning view** ("Green Room")
-   **Text overlays** and titles
-   **Transitions** between clips
-   **Audio editing** (volume, fade, normalization)
-   **Undo/redo** functionality
-   **Advanced cursor effects** (zoom, custom cursors)
-   **Real-time annotation** during recording
-   **Cloud storage/sharing**
-   **Collaboration features**
-   **Keyboard shortcuts** beyond play/pause
-   **Themes/customization**

----------

## 11. Success Metrics

**MVP is successful if:**

1.  Can record a 2-minute screen demo with webcam
2.  Can trim and arrange clips on timeline
3.  Can export with click highlighting and keyboard display
4.  No crashes during typical usage
5.  Packaged app launches on Mac/Windows

**Post-launch metrics to track:**

-   Time from open → first recording (target: <30 seconds)
-   Time from recording → first export (target: <2 minutes)
-   Export failure rate (target: <1%)

----------

## 12. Known Risks & Mitigations


FFmpeg integration complexity
Use fluent-ffmpeg wrapper, test early

----------

## 13. Questions to Resolve

1.  **Click highlighting visual design:** Ripple effect? Circle? Color?
2.  **Thumbnail generation:** FFmpeg screenshot at midpoint? First frame?
3.  **Error handling:** What happens if recording fails? If export fails?

----------

**Document Status:** Draft v1.0  
**Next Review:** Before implementation begins  
**Owner:** Demo Dude Team