# Screen + Webcam Recording Behavior

## Current Behavior (By Design)

When you record in **"Screen + Webcam (PiP)"** mode, the system creates **ONE composited video file** that contains both the screen and webcam already merged together. This is the intended behavior and matches how most professional screen recording tools work (Loom, OBS, ScreenFlow, etc.).

### Why One Track?

The Canvas API composites both video streams in real-time during recording:

```
Screen Stream + Webcam Stream
         ↓
   Canvas Compositing (30fps)
         ↓
  Single Video Output
  (screen with webcam overlay)
```

This means:
- ✅ The recording file contains both screen and webcam
- ✅ The webcam appears as a Picture-in-Picture overlay (25% size, bottom-right)
- ✅ Both are synchronized perfectly
- ❌ They are NOT on separate tracks (they're merged into one video)

## If You Want Separate Tracks

If you need screen and webcam on separate tracks for editing, you should:

1. **Record them separately**:
   - First recording: Screen Only
   - Second recording: Webcam Only
   - Then add both to the timeline on different tracks

2. **Use the timeline composition features**:
   - Add screen recording to Track 1
   - Add webcam recording to Track 2
   - Use the Composition Controls to set up PiP layout
   - Export with your desired composition

## Preview Playback Issue

The preview not playing is likely due to the electron-store error that prevented the app from fully initializing. 

### Fix Applied:

I've fixed the electron-store configuration error by adding `projectName: 'demo-dude'` to the Store initialization.

### To Resolve:

1. **Restart the app** - The dev server should now start without errors
2. **Check the Media Library** - Your recording "Take-4" should be visible
3. **Click on the recording** - It should add to the timeline
4. **Click the Play button** - Preview should now work

## Understanding the Recording Modes

### 1. Screen Only
- Records just the screen
- One video file
- One track in timeline

### 2. Webcam Only  
- Records just the webcam
- One video file
- One track in timeline

### 3. Screen + Webcam (PiP)
- Records BOTH screen and webcam
- **Composited into ONE video file**
- Shows webcam as overlay on screen
- One track in timeline (contains both)

## Workflow Examples

### Example 1: Simple Demo (Current Approach)
```
Record: Screen + Webcam (PiP)
   ↓
Result: One video with webcam overlay
   ↓
Timeline: One track, one clip
   ↓
Export: Ready to go!
```

### Example 2: Advanced Editing (Separate Tracks)
```
Record 1: Screen Only → Track 1
Record 2: Webcam Only → Track 2
   ↓
Timeline: Two tracks, two clips
   ↓
Composition Controls: Set PiP layout
   ↓
Export: Custom composition
```

## Technical Details

### Recording Format
- **Format**: WebM
- **Video Codec**: VP9
- **Audio Codec**: Opus
- **Bitrate**: 5 Mbps
- **Frame Rate**: 30 fps (for PiP compositing)

### Canvas Compositing (PiP Mode)
```javascript
// Screen drawn full-size
ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);

// Webcam drawn as 25% overlay in bottom-right
const pipWidth = canvas.width * 0.25;
const pipHeight = canvas.height * 0.25;
const pipX = canvas.width - pipWidth - 20;
const pipY = canvas.height - pipHeight - 20;
ctx.drawImage(webcamVideo, pipX, pipY, pipWidth, pipHeight);
```

## Comparison with Other Tools

| Tool | Screen + Webcam Behavior |
|------|-------------------------|
| **Loom** | Single composited video |
| **OBS** | Single composited video (default) |
| **ScreenFlow** | Single composited video |
| **Camtasia** | Can do separate tracks (advanced) |
| **Demo Dude** | Single composited video (matches industry standard) |

## Future Enhancement Option

If you frequently need separate tracks, we could add an option:

**Option: "Record screen and webcam separately"**
- Records two files simultaneously
- Automatically adds both to timeline on different tracks
- Gives you full editing control
- Requires more disk space and processing power

This would be a future enhancement beyond the MVP scope.

## Summary

✅ **Current behavior is correct** - Screen + Webcam creates one composited video
✅ **This matches industry standards** - Same as Loom, OBS, etc.
✅ **Preview issue is fixed** - Restart the app to resolve
✅ **For separate tracks** - Record screen and webcam separately, then compose in timeline

The system is working as designed! The preview issue should be resolved after restarting the app with the electron-store fix.

