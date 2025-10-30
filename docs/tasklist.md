# Demo Dude - Development Task List

Based on PRD v1.0 | Target: Wed, Oct 29, 2025, 10:59 PM CT

---

## Phase 1: Project Setup & Infrastructure

### Environment Setup
- [x] Initialize Electron project with React
- [x] Configure build tooling (Webpack/Vite)
- [x] Set up TypeScript configuration (optional but recommended)
- [x] Install core dependencies (React, FFmpeg bindings, fluent-ffmpeg)
- [x] Configure Electron main/renderer process structure
- [ ] Set up file system permissions for media access
- [x] Create project folder structure (`/src`, `/assets`, `/build`)

### Testing Infrastructure
- [ ] Set up basic error logging system
- [x] Configure dev tools and hot reload
- [ ] Create test recording samples for development

---

## Phase 2: Video Import & Basic Timeline ✅ COMPLETE

### Video Import
- [x] Implement file dialog for importing videos (MP4, MOV, WebM, AVI, MKV)
- [x] Extract video metadata with FFmpeg (duration, resolution, framerate)
- [x] Display imported videos in Media Library grid
- [ ] Show video thumbnails 
- [x] Display video name, duration, and resolution

### Timeline Infrastructure
- [x] Create Timeline component with visual clip blocks
- [x] Click videos in Media Library to add to timeline
- [x] Display clips with color coding and duration scaling
- [x] Implement clip selection (click to select)
- [ ] Implement delete clip functionality (have UI button but no keyboard shortcuts)
- [x] Support adding same video multiple times
- [x] Support re-adding clips after deletion

### Video Preview
- [x] Create VideoPreview component with HTML5 video element
- [x] Load selected clip's video with custom media:// protocol
- [ ] Implement native video playback controls
- [x] Fix video preview loading issues
- [x] Fix layout overlap between preview and timeline

### State Management
- [x] Define TypeScript types (MediaItem, TimelineClip, Track, ProjectState)
- [x] Set up React Context + useReducer
- [x] Implement ADD_MEDIA_ITEM, ADD_CLIP, REMOVE_CLIP actions
- [x] Create normalized data model (media library separate from timeline)

### UI Layout
- [ ] Build top toolbar with Import/Record/Export buttons (only import works)
- [x] Build preview panel with video element
- [x] Create timeline panel container
- [ ] Build collapsible media library panel (not collapsible)
- [x] Implement responsive layout with proper sizing

---

## Phase 3: Recording Functionality (Webcam Complete ✅)

### Recording Window
- [x] Create separate recording window (modal/overlay)
- [ ] Build capture mode selector (Screen/Webcam/Both) - only webcam for now
- [ ] Implement screen selection options (Full/Window)
- [ ] Add resolution dropdown (720p/1080p) - currently captures at max available
- [x] Create audio source selectors (Mic/System Audio) - mic only
- [ ] Add recording options checkboxes (Countdown, Capture clicks/keys)
- [x] Style recording window UI

### Screen Capture Implementation
- [ ] Integrate Electron `desktopCapturer` API
- [ ] Implement screen-only recording
- [x] **Implement webcam-only recording** ✅
- [ ] Implement screen + webcam (PIP) recording
- [x] **Add microphone audio capture** ✅
- [ ] Add system audio capture (optional)
- [ ] Handle multiple monitor scenarios

### Recording Controls
- [ ] Implement 3-2-1 countdown timer (prepared but not enabled)
- [x] **Create recording controls UI** ✅
- [ ] Add Start/Pause/Resume functionality - Start/Stop only
- [x] **Add Stop and auto-save functionality** ✅
- [x] **Implement recording indicator (red dot + elapsed time)** ✅
- [ ] Add keyboard hotkeys (Space to pause, Esc to stop)

### Metadata Capture
- [x] **Metadata structure created** ✅
- [ ] Track mouse clicks during recording (structure ready, not capturing for webcam)
- [ ] Track keyboard input during recording (structure ready, not capturing for webcam)
- [x] **Save metadata to `.metadata.json` file alongside recording** ✅
- [x] **Sync metadata timestamps with video timeline** ✅

### Recording Output
- [x] **Save recordings to ~/DemoDude/Recordings/ directory** ✅
- [x] **Generate sequential "Take N" naming** ✅
- [ ] Create thumbnail from first frame or midpoint
- [x] **Add completed recording to Media Library automatically** ✅
- [x] **Return focus to main editor window after recording** ✅

---

## Phase 4: Media Library

### Library UI
- [ ] Display recordings as thumbnail grid
- [ ] Show Take number, timestamp, duration for each item
- [ ] Distinguish between recordings and imported files
- [ ] Implement drag-and-drop from library to timeline
- [ ] Add import button functionality

### File Import
- [ ] Support drag-and-drop file import (MP4, MOV, WebM)
- [ ] Implement file picker for import
- [ ] Validate imported file formats
- [ ] Generate thumbnails for imported files
- [ ] Add imported files to media library data structure

### Library Management
- [x] Rename/alias media items with custom display names
- [ ] Store media library state in project file
- [ ] Handle file path references correctly
- [ ] Update library when new recordings added

---

## Phase 5: Timeline Editor

### Timeline Core
- [ ] Render horizontal timeline with time ruler
- [ ] Implement multi-track support (minimum 2 video tracks)
- [ ] Create visual track containers
- [ ] Add "Add Track" button functionality
- [ ] Implement playhead with scrubbing
- [x] Add zoom in/out controls
- [x] Implement snap-to-grid alignment (magnetic timeline)

### Clip Manipulation
- [x] Drag clips from Media Library onto timeline
- [x] Display clips visually on timeline (with duration representation)
- [ ] Implement clip trimming (drag edge handles to adjust in/out points)
- [ ] Add visual trim handles on hover
- [ ] Implement clip splitting at playhead position
- [x] Enable clip deletion (keyboard or context menu)
- [x] Allow clip reordering (drag to reposition)
- [ ] Support moving clips between tracks
- [x] Add visual feedback for selected clips
- [x] Prevent overlapping clips on same track (magnetic timeline)

### Timeline Data Management
- [ ] Create timeline data model (tracks, clips, positions)
- [ ] Track clip trim points (trimIn, trimOut)
- [ ] Store clip references to media library items
- [ ] Update timeline state on all manipulations

---

## Phase 6: Video Preview & Playback

### Preview Implementation
- [ ] Render video preview from timeline state
- [ ] Implement play/pause functionality
- [ ] Sync audio with video playback
- [ ] Update preview when playhead moves (scrubbing)
- [ ] Show composition of all visible tracks at playhead
- [ ] Handle video aspect ratio correctly
- [ ] Optimize preview performance (30-60fps target)

### Playback Controls
- [ ] Wire up play/pause button
- [ ] Implement playhead dragging for scrubbing
- [ ] Update timecode display during playback
- [ ] Handle end-of-timeline behavior (stop or loop)
- [ ] Sync preview with timeline state changes

---

## Phase 7: Project Management

### Project File System
- [ ] Define `.ddproj` JSON schema
- [ ] Implement project serialization (save)
- [ ] Implement project deserialization (load)
- [ ] Store timeline state in project file
- [ ] Store media library references in project file
- [ ] Store effect settings per clip

### Auto-Save
- [ ] Create temp directory for auto-save
- [ ] Implement periodic auto-save (every 30-60 seconds)
- [ ] Save to `~/DemoDude/Temp/autosave-[timestamp]/`
- [ ] Clean up old temp saves on app close

### File Operations
- [ ] Implement "New Project" (clear timeline and library)
- [ ] Implement "Open Project" (file picker)
- [ ] Implement "Save As" (move from temp to permanent location)
- [ ] Implement "Recent Projects" list
- [ ] Handle relative file paths for media assets
- [ ] Create assets folder structure when saving

---

## Phase 8: Export Functionality

### Export Dialog
- [ ] Create export dialog UI
- [ ] Add file name input field
- [ ] Add save location picker
- [ ] Create resolution selector (Source/1080p/720p)
- [ ] Add effects checkboxes (Click highlighting, Keyboard display)
- [ ] Display estimated file size
- [ ] Display estimated export time
- [ ] Style export dialog

### FFmpeg Integration
- [ ] Install and configure FFmpeg
- [ ] Test FFmpeg installation on target platforms
- [ ] Create clip stitching command generator
- [ ] Implement multi-clip concatenation
- [ ] Handle trim points in export

### Effect Application
- [ ] Read metadata.json for each clip
- [ ] Generate click highlight overlays (ripple/circle effect)
- [ ] Choose click highlight visual design
- [ ] Generate keyboard shortcut overlays (text display)
- [ ] Apply overlays at correct timestamps
- [ ] Use FFmpeg overlay filters

### Export Execution
- [ ] Execute FFmpeg command with progress tracking
- [ ] Show progress bar with percentage
- [ ] Display current operation (e.g., "Encoding video...")
- [ ] Show estimated time remaining
- [ ] Add cancel export functionality
- [ ] Handle export errors gracefully
- [ ] Notify user on export completion
- [ ] Open exported file location on completion

---

## Phase 9: Polish & Bug Fixes

### Error Handling
- [ ] Handle recording failures gracefully
- [ ] Handle export failures with user-friendly messages
- [ ] Validate file formats on import
- [ ] Handle missing media files in projects
- [ ] Prevent app crashes during edge cases

### Performance Optimization
- [ ] Ensure timeline responsive at 60fps with 10+ clips
- [ ] Optimize preview playback (30-60fps)
- [ ] Test memory usage (<500MB editing, <1GB export)
- [ ] Test with 20+ clips for memory leaks
- [ ] Optimize app launch time (<5 seconds)

### Quality Assurance
- [ ] Test complete record → edit → export workflow
- [ ] Test multi-take workflow
- [ ] Test import and edit workflow
- [ ] Verify audio sync in exported videos
- [ ] Verify exported video quality matches source
- [ ] Test on Mac and Windows (if cross-platform)
- [ ] Run 15-minute editing session without crashes

### User Experience
- [ ] Add tooltips to key UI elements
- [ ] Improve visual feedback for all interactions
- [ ] Test first-time user flow (no prior knowledge)
- [ ] Ensure intuitive trim handle discovery
- [ ] Polish recording settings clarity

---

## Phase 10: Packaging & Deployment

### Build Configuration
- [ ] Configure Electron builder for Mac
- [ ] Configure Electron builder for Windows (if applicable)
- [ ] Set up app icons and branding
- [ ] Configure code signing (if required)
- [ ] Test packaged builds on target platforms

### Final Delivery
- [ ] Create installer/DMG for Mac
- [ ] Create installer for Windows (if applicable)
- [ ] Test installation process
- [ ] Verify all features work in packaged app
- [ ] Create basic README with setup instructions
- [ ] **Submit MVP by 10:59 PM CT on Oct 29, 2025**

---

## Known Risks to Monitor

- **FFmpeg integration complexity** - Test early, use fluent-ffmpeg wrapper
- **Cross-platform audio capture** - System audio may require platform-specific code
- **Performance with large videos** - Test with realistic file sizes (1GB+)
- **Metadata sync accuracy** - Verify timestamps align with video frames

---

## MVP Success Checklist

- [ ] Record screen + webcam simultaneously (webcam only ✅, screen pending)
- [x] **Recordings auto-appear in Media Library** ✅
- [x] **Drag clips to timeline** ✅
- [ ] Trim clips by dragging edges
- [ ] Split clips at playhead
- [x] **Delete clips from timeline** ✅
- [x] **Preview shows accurate timeline state** ✅
- [ ] Export timeline to MP4
- [ ] Click highlighting in exported video
- [ ] Keyboard shortcuts display in exported video
- [x] **Import external video files** ✅
- [ ] Project auto-saves
- [ ] Save As creates permanent project
- [ ] Open existing projects
- [ ] No crashes in 15-minute session