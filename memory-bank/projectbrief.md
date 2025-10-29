# Project Brief: Demo Dude

**Version:** 1.0 MVP  
**Target Delivery:** Wednesday, October 29th, 2025 at 10:59 PM CT  
**Platform:** Desktop (Electron)

## Vision

Demo Dude is a lightweight desktop video editor optimized for recording and editing technical demos quickly. The tagline: **"A lightweight studio for technical demos"**

## Core Problem

Developers, product managers, and technical educators need to:
- Record quick software demonstrations
- Make basic edits without learning complex software
- Export polished videos with professional touches
- Iterate rapidly when the first take isn't perfect

Current solutions are either too heavy (full production suites) or too limited (basic screen recorders with no editing).

## Core User Flow

**Record → Arrange → Export**

The entire product revolves around this simple loop:
1. **Record** - Built-in screen/webcam capture with metadata collection
2. **Arrange** - Timeline-based editing (trim, split, combine takes)
3. **Export** - Apply effects at export time (click highlighting, keyboard shortcuts)

## Key Differentiators

1. **Timeline-first interface** - Editing is primary, not project management
2. **Built-in recording** - No separate screen capture tools needed
3. **Export-time effects** - Click highlighting and keyboard shortcuts applied during export, not recording
4. **Lightweight & fast** - Minimal UI, maximum efficiency

## MVP Scope - Must Have

### Recording
- Screen only / Webcam only / Screen + Webcam (PIP)
- Microphone and system audio capture
- Countdown timer option
- Metadata capture (clicks and keystrokes for effects)

### Timeline Editor
- Multi-track timeline (minimum 2 video tracks)
- Drag clips from Media Library to timeline
- Trim clips by dragging edges
- Split clips at playhead
- Delete and reorder clips
- Real-time preview with playback controls

### Media Library
- Display all recordings as "Takes" with sequential numbering
- Show timestamp, duration, thumbnail
- Import external video files (MP4, MOV, WebM)

### Export
- Export to MP4 with resolution options
- Apply click highlighting effect
- Apply keyboard shortcut display effect
- Progress indicator

### Project Management
- Auto-save to temporary location
- File operations: New, Open, Save As
- Project file format (.ddproj) with timeline and media references

## Explicitly Out of Scope

- Pre-recording "Green Room" planning view
- Text overlays and titles
- Transitions between clips
- Audio editing (volume, fade)
- Undo/redo
- Cloud storage/sharing
- Collaboration features

## Success Criteria

MVP is successful if:
1. Can record 2-minute screen demo with webcam
2. Can trim and arrange clips on timeline
3. Can export with click highlighting and keyboard display
4. No crashes during typical usage
5. Packaged app launches on Mac/Windows

## Target Users

Primary: Developers creating technical demos and tutorials
Secondary: Product managers, technical educators, customer success teams

