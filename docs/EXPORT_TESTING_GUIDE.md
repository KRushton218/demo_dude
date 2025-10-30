# Export Testing Guide

## Overview

This guide provides step-by-step instructions for testing the multi-track video export functionality in Demo Dude.

## Prerequisites

- App running (`npm run dev`)
- At least 2 video files imported into Media Library
- Videos should be different enough to distinguish in exports (different content/colors)

## Test Scenarios

### 1. Single Track Export with Multiple Clips

**Setup:**
1. Import 2-3 video files
2. Add all clips to Track 1 only
3. Ensure clips are arranged sequentially

**Test Steps:**
1. Click "Export" button in toolbar
2. Verify Export Dialog opens
3. Enter file name: `test-single-track`
4. Click "Browse" and choose save location
5. Select resolution: "Source (Original)"
6. Select format: "MP4 (H.264)"
7. Click "Export"
8. Observe progress bar (should show 0-100%)
9. Wait for "Export complete!" message
10. Dialog should close after 2 seconds

**Expected Result:**
- Export completes without errors
- Output file exists at chosen location
- Video plays all clips sequentially
- No gaps between clips
- Audio is continuous

**Verification:**
```bash
# Check file exists and is valid
ffprobe test-single-track.mp4
# Should show duration = sum of all clip durations
```

---

### 2. Side-by-Side Composition Export

**Setup:**
1. Import 2 different video files (A and B)
2. Add video A to Track 1
3. Add video B to Track 2
4. Open Composition Controls
5. Select "Side by Side" mode

**Test Steps:**
1. Verify preview shows both videos side-by-side
2. Click "Export" button
3. Enter file name: `test-side-by-side`
4. Choose save location
5. Select resolution: "1080p (1920×1080)"
6. Select format: "MP4 (H.264)"
7. Click "Export"
8. Wait for completion

**Expected Result:**
- Export completes successfully
- Output shows both videos horizontally stacked
- Both videos play in sync
- Audio from both tracks is mixed
- Resolution is scaled to 1080p

**Verification:**
```bash
ffprobe test-side-by-side.mp4
# Should show width = 2x original (if both same resolution)
```

---

### 3. PiP Export - Track 1 as Background

**Setup:**
1. Import 2 different videos
2. Add video A to Track 1 (will be background)
3. Add video B to Track 2 (will be PiP overlay)
4. Open Composition Controls
5. Select "PiP (Track 1 BG)" mode
6. Set PiP position: "Bottom Right"
7. Set PiP size: 25%

**Test Steps:**
1. Verify preview shows Track 1 full-screen with Track 2 as small overlay
2. Click "Export"
3. Enter file name: `test-pip-track1-bg`
4. Choose save location
5. Select resolution: "720p (1280×720)"
6. Select format: "WebM (VP9)"
7. Click "Export"
8. Wait for completion

**Expected Result:**
- Export completes successfully
- Track 1 video fills entire frame
- Track 2 video appears as small overlay in bottom-right corner
- Overlay is 25% of original size
- Both videos play in sync
- Audio from both tracks is mixed
- Output is WebM format at 720p

---

### 4. PiP Export - Track 2 as Background

**Setup:**
1. Same setup as Test 3
2. Change composition mode to "PiP (Track 2 BG)"
3. Set PiP position: "Top Left"
4. Set PiP size: 30%

**Test Steps:**
1. Verify preview shows Track 2 full-screen with Track 1 as small overlay
2. Click "Export"
3. Enter file name: `test-pip-track2-bg`
4. Choose save location
5. Select resolution: "Source (Original)"
6. Select format: "MP4 (H.264)"
7. Click "Export"
8. Wait for completion

**Expected Result:**
- Export completes successfully
- Track 2 video fills entire frame
- Track 1 video appears as small overlay in top-left corner
- Overlay is 30% of original size
- Both videos play in sync
- Audio from both tracks is mixed

---

### 5. Different Track Lengths

**Setup:**
1. Add a 10-second video to Track 1
2. Add a 5-second video to Track 2
3. Select "Side by Side" composition mode

**Test Steps:**
1. Export as side-by-side
2. Play exported video

**Expected Result:**
- Video duration matches longest track (10 seconds)
- Track 2 continues to show last frame after 5 seconds
- OR Track 2 goes black after 5 seconds (depending on FFmpeg `shortest=0` behavior)
- Audio continues from Track 1 for full duration

---

### 6. Resolution Scaling Tests

**Test each resolution option:**

**720p Test:**
- Export any composition at 720p
- Verify output resolution: `ffprobe` should show 1280x720

**1080p Test:**
- Export any composition at 1080p
- Verify output resolution: `ffprobe` should show 1920x1080

**Source Test:**
- Export any composition at Source
- Verify output resolution matches input video resolution

---

### 7. Format Tests

**MP4 Test:**
- Export with MP4 format
- Verify file extension is `.mp4`
- Verify codec: `ffprobe` should show H.264 video, AAC audio
- Verify file has `faststart` flag for web streaming

**WebM Test:**
- Export with WebM format
- Verify file extension is `.webm`
- Verify codec: `ffprobe` should show VP9 video, Opus audio

---

### 8. Error Handling Tests

**Empty Timeline:**
1. Remove all clips from timeline
2. Click "Export"
3. Expected: Error message "Timeline is empty. Add some clips before exporting."

**No Save Location:**
1. Add clips to timeline
2. Click "Export"
3. Don't choose a save location
4. Click "Export" button
5. Expected: Error message "Please choose a save location"

**Invalid File Path:**
- Manually test by choosing a read-only location or invalid path
- Expected: Graceful error message

---

### 9. Progress Tracking

**Test:**
1. Export a longer video (30+ seconds total)
2. Observe progress bar during export

**Expected:**
- Progress bar starts at 0%
- Smoothly increases to 100%
- Progress message updates: "Preparing export..." → "Processing clips..." → "Encoding... X%"
- Final message: "Export complete!"

---

### 10. Cancel Functionality

**Test:**
1. Start an export
2. Click "Cancel" button during export

**Expected:**
- Export stops (TODO: Currently not fully implemented)
- Dialog closes
- Partial file may exist but should be cleaned up

---

## Common Issues & Troubleshooting

### Issue: Export hangs at 0%
**Cause:** FFmpeg command error or invalid file paths
**Solution:** Check console for FFmpeg errors, verify all media files exist

### Issue: No audio in exported video
**Cause:** Source video has no audio stream
**Solution:** Verify source videos have audio using `ffprobe`

### Issue: Videos out of sync in multi-track export
**Cause:** Different frame rates or start times
**Solution:** Check that clips start at same timeline position

### Issue: Export fails with "No valid clips found"
**Cause:** Media files moved or deleted
**Solution:** Re-import videos

### Issue: Progress bar stuck at 95%
**Cause:** FFmpeg finalizing output file
**Solution:** Wait, this is normal for large files

---

## Performance Benchmarks

Expected export times (approximate):

- **Single track, 1 minute video:** ~30-60 seconds
- **Side-by-side, 1 minute video:** ~60-90 seconds (more processing)
- **PiP, 1 minute video:** ~60-90 seconds
- **720p scaling:** Faster than 1080p
- **WebM format:** Slower than MP4 (VP9 encoding is CPU-intensive)

---

## Validation Commands

Useful FFmpeg commands for validating exports:

```bash
# Get video info
ffprobe -v error -show_format -show_streams output.mp4

# Check resolution
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 output.mp4

# Check duration
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 output.mp4

# Check codecs
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of default=noprint_wrappers=1:nokey=1 output.mp4

# Play video (if ffplay installed)
ffplay output.mp4
```

---

## Success Criteria

Export functionality is complete when:

- ✅ Single track export works with multiple clips
- ✅ Side-by-side composition exports correctly
- ✅ PiP (Track 1 BG) exports correctly
- ✅ PiP (Track 2 BG) exports correctly
- ✅ Different track lengths handled gracefully
- ✅ Trim points respected in export
- ✅ Audio from both tracks mixed correctly
- ✅ Progress bar updates during export
- ✅ Error handling shows user-friendly messages
- ✅ 1080p and 720p scaling works
- ✅ MP4 and WebM formats both work
- ⏳ Cancel export works (TODO)

---

## Next Steps

After completing all tests:

1. Document any bugs found
2. Update memory bank with export implementation details
3. Consider adding:
   - Export presets (High Quality, Web, Mobile)
   - Batch export (multiple resolutions at once)
   - Export queue (multiple exports in sequence)
   - Hardware acceleration options

