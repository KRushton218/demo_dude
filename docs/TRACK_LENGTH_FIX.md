# Track Length Handling Fix

## Problem

When tracks have different lengths (e.g., Track 1 is 5 seconds, Track 2 is 10 seconds):

### Before Fix:
- **Preview**: Track 1 would loop back to the beginning when it ran out
- **Export (Side-by-Side)**: Shorter track would freeze on last frame
- **Export (PiP)**: Shorter track would freeze on last frame

### Expected Behavior:
- **Shorter track should show BLACK/BLANK** (not loop, not freeze)
- **Longer track should continue playing normally**
- **Audio should continue from the longer track**

## Solution Applied

### 1. Side-by-Side Export (`exportSideBySide`)

**Location**: `src/main/index.ts` lines ~690-724

**Changes**:
- Calculate total duration for each track
- Use FFmpeg `tpad` filter to add black padding to the shorter track
- Use `amix=inputs=2:duration=longest` to mix audio for full duration

**FFmpeg Filter Logic**:
```typescript
if (track1Duration < track2Duration) {
  // Pad Track 1 with black
  filters.push(`[t1v]tpad=stop_mode=add:stop_duration=${padDuration}:color=black[t1v_padded]`);
  filters.push('[t1v_padded][t2v]hstack=inputs=2[outv]');
} else if (track2Duration < track1Duration) {
  // Pad Track 2 with black
  filters.push(`[t2v]tpad=stop_mode=add:stop_duration=${padDuration}:color=black[t2v_padded]`);
  filters.push('[t1v][t2v_padded]hstack=inputs=2[outv]');
}
```

**Result**:
- Shorter track shows black screen when it ends
- Longer track continues playing normally
- Both tracks remain synchronized

### 2. PiP Export (`exportPiP`)

**Location**: `src/main/index.ts` lines ~834-866

**Changes**:
- Calculate duration for background and overlay tracks
- Use `eof_action=pass` instead of `shortest=0` for overlay filter
- Pad background with black if PiP is longer

**FFmpeg Filter Logic**:
```typescript
if (bgDuration > pipDuration) {
  // Overlay disappears when PiP ends, background continues
  filters.push(`[bg][pip]overlay=${overlayPos}:eof_action=pass[outv]`);
} else if (pipDuration > bgDuration) {
  // Pad background to match PiP duration
  filters.push(`[bg]tpad=stop_mode=add:stop_duration=${padDuration}:color=black[bg_padded]`);
  filters.push(`[bg_padded][pip]overlay=${overlayPos}:eof_action=pass[outv]`);
}
```

**Result**:
- When PiP ends first: Overlay disappears, background continues
- When background ends first: Background shows black, PiP continues
- No frozen frames

### 3. Preview Component (`VideoPreview.tsx`)

**Location**: `src/renderer/components/VideoPreview.tsx` lines ~379-396

**Changes**:
- Added `loop={false}` attribute to both video elements
- Ensures videos don't loop when they reach the end

**Code**:
```tsx
<video
  ref={video1Ref}
  className="video-track-1"
  controls={false}
  loop={false}  // ← Added
  onClick={(e) => e.stopPropagation()}
/>
```

**Result**:
- Videos stop playing when they reach the end
- No looping behavior in preview

## Testing

### Test Scenario 1: Side-by-Side with Different Lengths

**Setup**:
1. Add 5-second video to Track 1
2. Add 10-second video to Track 2
3. Set composition to "Side by Side"
4. Export

**Expected Result**:
- First 5 seconds: Both videos play
- Seconds 5-10: Track 1 shows black, Track 2 continues
- Total duration: 10 seconds
- Audio continues for full 10 seconds

### Test Scenario 2: PiP with Shorter Overlay

**Setup**:
1. Add 10-second video to Track 1 (background)
2. Add 5-second video to Track 2 (PiP overlay)
3. Set composition to "PiP (Track 1 BG)"
4. Export

**Expected Result**:
- First 5 seconds: Background + PiP overlay visible
- Seconds 5-10: Only background visible (overlay disappears)
- Total duration: 10 seconds

### Test Scenario 3: PiP with Shorter Background

**Setup**:
1. Add 5-second video to Track 1 (background)
2. Add 10-second video to Track 2 (PiP overlay)
3. Set composition to "PiP (Track 1 BG)"
4. Export

**Expected Result**:
- First 5 seconds: Background + PiP overlay visible
- Seconds 5-10: Black background + PiP overlay visible
- Total duration: 10 seconds

### Test Scenario 4: Preview Behavior

**Setup**:
1. Add videos of different lengths to both tracks
2. Play preview

**Expected Result**:
- Shorter track video stops when it ends (no loop)
- Longer track video continues playing
- Playhead continues to advance

## Console Logging

The export process now logs track durations:

```
[Export] Track 1 duration: 5.5 seconds
[Export] Track 2 duration: 10.2 seconds
[Export] Padding Track 1 with 4.7 seconds of black
```

Or for PiP:

```
[Export] Background duration: 10.0 seconds
[Export] PiP overlay duration: 5.5 seconds
[Export] Background is longer - overlay will disappear when PiP ends
```

## Technical Details

### FFmpeg Filters Used

1. **`tpad`** - Adds padding (black frames) to video
   - `stop_mode=add` - Add padding at the end
   - `stop_duration=X` - Duration of padding in seconds
   - `color=black` - Color of padding frames

2. **`eof_action=pass`** - Overlay filter behavior
   - When overlay ends, continue showing background without overlay
   - Prevents frozen frames

3. **`amix` with `duration=longest`** - Audio mixing
   - Continues mixing audio for the duration of the longest input
   - Prevents audio cutoff when shorter track ends

### Tolerance

A 0.1 second tolerance is used when comparing track durations to avoid unnecessary padding for tiny differences due to floating-point precision.

## Files Modified

1. `/src/main/index.ts` - Export functions
2. `/src/renderer/components/VideoPreview.tsx` - Preview component
3. `/docs/TRACK_LENGTH_FIX.md` - This documentation

## Benefits

✅ **No frozen frames** - Shorter tracks show black instead of freezing
✅ **No looping** - Videos don't loop back to the beginning
✅ **Proper audio** - Audio continues for full duration
✅ **Clear logging** - Console shows what's happening
✅ **Consistent behavior** - Preview and export behave similarly

