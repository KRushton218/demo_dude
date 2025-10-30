# Export Quick Reference

## How to Use Export Feature

1. **Add clips to timeline** (at least one clip required)
2. **Click "Export" button** in top toolbar
3. **Configure export settings:**
   - Enter file name
   - Choose save location (Browse button)
   - Select resolution (Source/1080p/720p)
   - Select format (MP4/WebM)
4. **Click "Export" button** in dialog
5. **Wait for progress** (0-100%)
6. **Dialog auto-closes** when complete

## Composition Modes

### Single Track
- One track with clips
- Exports as simple concatenation

### Side by Side
- Two tracks with clips
- Videos displayed horizontally stacked
- Equal width for both videos

### PiP (Track 1 BG)
- Track 1 = Full-screen background
- Track 2 = Small overlay (PiP)
- Position: 4 corners (configurable)
- Size: 10-50% (configurable)

### PiP (Track 2 BG)
- Track 2 = Full-screen background
- Track 1 = Small overlay (PiP)
- Position: 4 corners (configurable)
- Size: 10-50% (configurable)

## Resolution Options

| Option | Resolution | Use Case |
|--------|-----------|----------|
| Source | Original | Best quality, largest file |
| 1080p | 1920×1080 | High quality, web-friendly |
| 720p | 1280×720 | Good quality, smaller file |

## Format Options

| Format | Codec | Quality | Speed | File Size |
|--------|-------|---------|-------|-----------|
| MP4 | H.264/AAC | High | Fast | Medium |
| WebM | VP9/Opus | High | Slow | Small |

**Recommendation:** Use MP4 for most cases (faster, better compatibility)

## FFmpeg Commands Generated

### Single Track
```bash
ffmpeg -i clip1.mp4 -i clip2.mp4 \
  -filter_complex "[0:v]trim=...[v0];[1:v]trim=...[v1];[v0][v1]concat=n=2:v=1:a=1[out]" \
  -map "[out]" output.mp4
```

### Side by Side
```bash
ffmpeg -i track1_clip1.mp4 -i track2_clip1.mp4 \
  -filter_complex "[0:v]...[t1v];[1:v]...[t2v];[t1v][t2v]hstack[out]" \
  -map "[out]" output.mp4
```

### PiP
```bash
ffmpeg -i background.mp4 -i overlay.mp4 \
  -filter_complex "[1:v]scale=iw*0.25:ih*0.25[pip];[0:v][pip]overlay=W-w-20:H-h-20[out]" \
  -map "[out]" output.mp4
```

## File Locations

- **Export Dialog:** `src/renderer/components/ExportDialog.tsx`
- **Export Logic:** `src/main/index.ts` (lines 333-820)
- **IPC API:** `src/main/preload/index.ts`
- **Types:** `src/shared/types.ts`

## Key Functions

```typescript
// Main entry point
ipcMain.handle('export:start', async (event, exportConfig) => {...})

// Routing
generateAndExecuteFFmpegCommand(tracks, composition, ...) => {...}

// Export modes
exportSingleTrack(...) => Promise<void>
exportSideBySide(...) => Promise<void>
exportPiP(...) => Promise<void>

// Helpers
applyResolutionScaling(command, resolution)
applyOutputFormat(command, format)
getOverlayPosition(position) => string
```

## Progress Events

```typescript
// Renderer listens to:
ipcRenderer.on('export:progress', (event, progress) => {
  // progress = { percent: number, message: string }
})

// Main sends:
event.sender.send('export:progress', { 
  percent: 75, 
  message: 'Encoding... 75%' 
})
```

## Error Messages

| Error | Cause | Solution |
|-------|-------|----------|
| "Timeline is empty" | No clips on timeline | Add clips before exporting |
| "No clips on timeline" | All tracks empty | Add clips to at least one track |
| "Please choose a save location" | No output path | Click Browse and select location |
| "No valid clips found" | Media files missing | Re-import videos |
| "Both tracks required for PiP mode" | Only one track has clips | Add clips to both tracks |
| FFmpeg error | Various | Check console for details |

## Testing Checklist

- [ ] Single track with 1 clip
- [ ] Single track with 3+ clips
- [ ] Side-by-side with both tracks
- [ ] PiP Track 1 BG (all 4 positions)
- [ ] PiP Track 2 BG (all 4 positions)
- [ ] PiP with different sizes (10%, 25%, 50%)
- [ ] Export at Source resolution
- [ ] Export at 1080p
- [ ] Export at 720p
- [ ] Export as MP4
- [ ] Export as WebM
- [ ] Empty timeline (should error)
- [ ] No save location (should error)
- [ ] Progress bar updates smoothly
- [ ] Dialog closes on completion

## Performance Tips

1. **Use MP4 for faster exports** (H.264 is faster than VP9)
2. **Lower resolution = faster export** (720p faster than 1080p)
3. **Fewer clips = faster processing**
4. **SSD storage recommended** for I/O performance
5. **Close other apps** to free CPU for FFmpeg

## Common Issues

**Export stuck at 0%:**
- Check console for FFmpeg errors
- Verify all media files exist

**No audio in output:**
- Source video may have no audio
- Check with: `ffprobe input.mp4`

**Videos out of sync:**
- Ensure clips start at same timeline position
- Check frame rates match

**Large file size:**
- Use 720p instead of Source
- MP4 format typically smaller than WebM
- Adjust CRF value (lower = larger file)

## Future Enhancements

- [ ] Cancel export (kill FFmpeg process)
- [ ] Hardware acceleration (GPU encoding)
- [ ] Export presets (High/Medium/Low quality)
- [ ] Batch export (multiple resolutions)
- [ ] Export queue (multiple exports)
- [ ] Estimated time remaining
- [ ] Open output folder on completion
- [ ] Click highlighting effects
- [ ] Keyboard shortcut overlays

## Validation Commands

```bash
# Check if export succeeded
ls -lh output.mp4

# Get video info
ffprobe output.mp4

# Check resolution
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 output.mp4

# Check duration
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 output.mp4

# Play video
ffplay output.mp4  # or open in VLC/QuickTime
```

## Support

For detailed testing procedures, see:
- **Testing Guide:** `docs/EXPORT_TESTING_GUIDE.md`
- **Implementation Summary:** `docs/EXPORT_IMPLEMENTATION_SUMMARY.md`
- **Original Spec:** See attached file in chat

For bugs or issues:
1. Check console logs (DevTools)
2. Verify FFmpeg is installed: `ffmpeg -version`
3. Check file permissions on output directory
4. Verify media files are accessible

