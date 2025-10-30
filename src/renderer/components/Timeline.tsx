import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { TouchEvent as ReactTouchEvent } from 'react';
import { useProject } from '../store/ProjectContext';
import type { TimelineClip } from '../../shared/types';

// Helper functions for formatting time
function formatTimecode(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Time Ruler Component
interface TimeRulerProps {
  contentWidth: number;
  pixelsPerSecond: number;
  duration: number;
}

function TimeRuler({ contentWidth, pixelsPerSecond, duration }: TimeRulerProps) {
  const ticks: { position: number; label?: string; major: boolean }[] = [];
  
  // Adaptive tick intervals based on zoom level
  let majorInterval = 5; // seconds
  let minorInterval = 1; // seconds
  
  if (pixelsPerSecond > 100) {
    // Very zoomed in: show 1s major, 0.5s minor
    majorInterval = 1;
    minorInterval = 0.5;
  } else if (pixelsPerSecond > 50) {
    // Zoomed in: show 5s major, 1s minor
    majorInterval = 5;
    minorInterval = 1;
  } else if (pixelsPerSecond > 20) {
    // Normal: show 10s major, 5s minor
    majorInterval = 10;
    minorInterval = 5;
  } else {
    // Zoomed out: show 30s major, 10s minor
    majorInterval = 30;
    minorInterval = 10;
  }
  
  // Generate ticks
  for (let t = 0; t <= duration; t += minorInterval) {
    const isMajor = t % majorInterval === 0;
    const position = t * pixelsPerSecond;
    
    ticks.push({
      position,
      label: isMajor ? formatTimecode(t) : undefined,
      major: isMajor
    });
  }
  
  return (
    <div className="timeline-ruler" style={{ width: `${contentWidth}px` }}>
      {ticks.map((tick, i) => (
        <div key={i}>
          <div
            className={`ruler-tick ${tick.major ? 'major' : 'minor'}`}
            style={{ left: `${tick.position}px` }}
          />
          {tick.label && (
            <div
              className="ruler-label"
              style={{ left: `${tick.position}px` }}
            >
              {tick.label}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface TimelineProps {
  selectedClipId: string | null;
  onClipSelect: (clipId: string | null) => void;
  playheadPosition?: number;
  onPlayheadChange: (position: number, options?: { scrubbing?: boolean }) => void;
  onPlayheadChangeEnd?: () => void;
  timelineDuration: number;
  isScrubbing?: boolean;
}

export function Timeline({
  selectedClipId,
  onClipSelect,
  playheadPosition = 0,
  onPlayheadChange,
  onPlayheadChangeEnd,
  timelineDuration,
  isScrubbing = false,
}: TimelineProps) {
  const { state, dispatch } = useProject();
  const [draggingClipId, setDraggingClipId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [dragTargetTrackId, setDragTargetTrackId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(50); // Pixels per second
  const [minZoomLimit, setMinZoomLimit] = useState<number>(10);
  const [trimState, setTrimState] = useState<{
    clipId: string;
    handle: 'left' | 'right';
    startX: number;
    initialTrimIn: number;
    initialTrimOut: number;
    initialDuration: number;
    initialStart: number;
  } | null>(null);
  const trackScrollRef = useRef<HTMLDivElement>(null);
  const isDraggingPlayheadRef = useRef<boolean>(false);
  
  const isTrimming = trimState !== null;
  
  const tracks = state.timeline.tracks;
  const allClips = tracks.flatMap(track => track.clips);
  const PIXELS_PER_SECOND = zoom; // Scale factor for visualization
  const playheadPixelPosition = playheadPosition * PIXELS_PER_SECOND;

  const computedDuration = useMemo(() => {
    if (allClips.length === 0) return 0;
    return allClips.reduce((max, clip) => {
      const clipEnd = clip.start + clip.duration;
      return clipEnd > max ? clipEnd : max;
    }, 0);
  }, [allClips]);

  const effectiveDuration = timelineDuration || computedDuration;
  const contentWidth = useMemo(() => {
    const minWidth = 600;
    const durationWidth = effectiveDuration * PIXELS_PER_SECOND;
    const clipExtent = allClips.reduce((max, clip) => {
      const clipEnd = (clip.start + clip.duration) * PIXELS_PER_SECOND;
      return clipEnd > max ? clipEnd : max;
    }, 0);
    return Math.max(minWidth, durationWidth, clipExtent + 80);
  }, [PIXELS_PER_SECOND, allClips, effectiveDuration]);

  const handleClipClick = (clipId: string) => {
    onClipSelect(clipId);
  };

  const handleDeleteClip = () => {
    if (!selectedClipId) return;
    
    // Find which track contains the selected clip
    const trackWithClip = tracks.find(track => 
      track.clips.some(clip => clip.id === selectedClipId)
    );
    
    if (!trackWithClip) return;
    
    dispatch({
      type: 'REMOVE_CLIP',
      payload: {
        trackId: trackWithClip.id,
        clipId: selectedClipId
      }
    });
    onClipSelect(null);
  };

  // Dynamic zoom limits based on viewport width
  useEffect(() => {
    if (!trackScrollRef.current || timelineDuration === 0) return;
    
    const viewportWidth = trackScrollRef.current.clientWidth;
    const calculatedMin = Math.max(10, (viewportWidth - 100) / timelineDuration);
    setMinZoomLimit(calculatedMin);
    
    // Adjust current zoom if it's below new minimum
    if (zoom < calculatedMin) {
      setZoom(calculatedMin);
    }
  }, [timelineDuration, allClips.length, zoom]);

  // Maintain playhead position when zooming (keep it centered)
  const maintainPlayheadPosition = useCallback((newZoom: number) => {
    if (!trackScrollRef.current) return;
    
    const container = trackScrollRef.current;
    const newPlayheadPixel = playheadPosition * newZoom;
    
    // Calculate scroll to keep playhead centered in viewport
    const viewportCenter = container.clientWidth / 2;
    const targetScroll = newPlayheadPixel - viewportCenter;
    
    setZoom(newZoom);
    
    // Use requestAnimationFrame to scroll after zoom renders
    requestAnimationFrame(() => {
      container.scrollLeft = Math.max(0, targetScroll);
    });
  }, [playheadPosition, zoom]);

  const handleZoomIn = () => {
    const newZoom = Math.min(zoom * 1.5, 200);
    maintainPlayheadPosition(newZoom);
  };

  const handleZoomOut = () => {
    const newZoom = Math.max(zoom / 1.5, minZoomLimit);
    maintainPlayheadPosition(newZoom);
  };

  const getMediaItemName = (sourceId: string): string => {
    const item = state.mediaLibrary.find(m => m.id === sourceId);
    return item?.displayName || item?.name || 'Unknown';
  };

  // Handle Escape key to deselect
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedClipId) {
        onClipSelect(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedClipId, onClipSelect]);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, clipId: string, trackId: string) => {
    setDraggingClipId(clipId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', clipId);
    e.dataTransfer.setData('trackId', trackId);
    
    // Calculate offset from left edge of clip to where user grabbed it
    const clipElement = e.currentTarget as HTMLElement;
    const clipRect = clipElement.getBoundingClientRect();
    const offsetX = e.clientX - clipRect.left;
    setDragOffset(offsetX);
  };

  const handleDragEnd = () => {
    setDraggingClipId(null);
    setDragOffset(0);
    setDragTargetTrackId(null);
  };

  const handleDragOver = (e: React.DragEvent, trackId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragTargetTrackId(trackId);
  };

  const handleDrop = (e: React.DragEvent, targetTrackId: string) => {
    e.preventDefault();
    
    if (!draggingClipId) return;
    
    // Find the clip being dragged and its current track
    let clipBeingDragged: TimelineClip | undefined;
    let sourceTrackId: string | undefined;
    
    for (const track of tracks) {
      const clip = track.clips.find(c => c.id === draggingClipId);
      if (clip) {
        clipBeingDragged = clip;
        sourceTrackId = track.id;
        break;
      }
    }
    
    if (!clipBeingDragged || !sourceTrackId) return;
    
    // Calculate desired position based on drop location, accounting for grab offset
    const timelineRect = e.currentTarget.getBoundingClientRect();
    const dropX = e.clientX - timelineRect.left - dragOffset;
    const desiredStart = Math.max(0, dropX / PIXELS_PER_SECOND);
    
    // Get other clips on the target track sorted by position
    const targetTrack = tracks.find(t => t.id === targetTrackId);
    if (!targetTrack) return;
    
    const otherClips = targetTrack.clips
      .filter(c => c.id !== draggingClipId)
      .sort((a, b) => a.start - b.start);
    
    // Find the best position: snap to nearest valid spot
    let newStart = desiredStart;
    
    if (otherClips.length === 0) {
      // No other clips, start at 0
      newStart = 0;
    } else {
      // Build list of all possible positions (gaps between clips)
      const possiblePositions: { start: number; distance: number }[] = [];
      
      // Position at start (before all clips)
      possiblePositions.push({ start: 0, distance: Math.abs(desiredStart - 0) });
      
      // Positions after each clip
      for (let i = 0; i < otherClips.length; i++) {
        const posAfterClip = otherClips[i].start + otherClips[i].duration;
        possiblePositions.push({ 
          start: posAfterClip, 
          distance: Math.abs(desiredStart - posAfterClip) 
        });
      }
      
      // Find the closest valid position
      possiblePositions.sort((a, b) => a.distance - b.distance);
      newStart = possiblePositions[0].start;
    }
    
    // Check if placing the clip here would cause intersections
    // If so, push subsequent clips forward
    const clipEnd = newStart + clipBeingDragged.duration;
    const clipsToShift: TimelineClip[] = [];
    
    for (const other of otherClips) {
      if (other.start < clipEnd && other.start >= newStart) {
        clipsToShift.push(other);
      }
    }
    
    // Calculate how much to shift and apply cascading shifts
    if (clipsToShift.length > 0) {
      // Sort clips to shift by position
      clipsToShift.sort((a, b) => a.start - b.start);
      
      // Shift each clip forward, cascading the effect
      let currentEnd = clipEnd;
      for (const clipToShift of clipsToShift) {
        const shiftAmount = currentEnd - clipToShift.start;
        if (shiftAmount > 0) {
          dispatch({
            type: 'UPDATE_CLIP',
            payload: {
              trackId: targetTrackId,
              clip: { ...clipToShift, start: clipToShift.start + shiftAmount }
            }
          });
          currentEnd = clipToShift.start + shiftAmount + clipToShift.duration;
        }
      }
    }
    
    // If moving to a different track, remove from source and add to target
    if (sourceTrackId !== targetTrackId) {
      dispatch({
        type: 'REMOVE_CLIP',
        payload: {
          trackId: sourceTrackId,
          clipId: draggingClipId
        }
      });
      
      dispatch({
        type: 'ADD_CLIP',
        payload: {
          trackId: targetTrackId,
          clip: { ...clipBeingDragged, trackId: targetTrackId, start: newStart }
        }
      });
    } else {
      // Same track, just update position
      dispatch({
        type: 'UPDATE_CLIP',
        payload: {
          trackId: targetTrackId,
          clip: { ...clipBeingDragged, start: newStart }
        }
      });
    }
    
    setDraggingClipId(null);
    setDragOffset(0);
    setDragTargetTrackId(null);
  };

  const updatePlayheadFromClientX = useCallback((clientX: number) => {
    if (!trackScrollRef.current) return;
    const rect = trackScrollRef.current.getBoundingClientRect();
    const scrollOffset = trackScrollRef.current.scrollLeft;
    const relativeX = clientX - rect.left + scrollOffset;
    const seconds = relativeX / PIXELS_PER_SECOND;
    const clamped = Math.max(0, Math.min(seconds, effectiveDuration));
    onPlayheadChange(clamped, { scrubbing: true });
  }, [PIXELS_PER_SECOND, effectiveDuration, onPlayheadChange]);

  const handleMouseMove = useCallback((event: MouseEvent) => {
    if (!isDraggingPlayheadRef.current) return;
    updatePlayheadFromClientX(event.clientX);
  }, [updatePlayheadFromClientX]);

  const updatePlayheadFromTouch = useCallback((touchEvent: TouchEvent) => {
    if (touchEvent.touches.length === 0) return;
    const touch = touchEvent.touches[0];
    updatePlayheadFromClientX(touch.clientX);
  }, [updatePlayheadFromClientX]);

  const handleTouchMove = useCallback((event: TouchEvent) => {
    if (!isDraggingPlayheadRef.current) return;
    event.preventDefault();
    updatePlayheadFromTouch(event);
  }, [updatePlayheadFromTouch]);

  const endScrub = useCallback(() => {
    if (!isDraggingPlayheadRef.current) return;
    isDraggingPlayheadRef.current = false;
    onPlayheadChangeEnd?.();
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', endScrub);
    window.removeEventListener('touchmove', handleTouchMove);
    window.removeEventListener('touchend', endScrub);
  }, [handleMouseMove, handleTouchMove, onPlayheadChangeEnd]);

  const beginScrub = useCallback((clientX: number) => {
    isDraggingPlayheadRef.current = true;
    updatePlayheadFromClientX(clientX);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', endScrub);
  }, [endScrub, handleMouseMove, updatePlayheadFromClientX]);

  const beginTouchScrub = useCallback((event: ReactTouchEvent) => {
    if (event.touches.length === 0) return;
    isDraggingPlayheadRef.current = true;
    updatePlayheadFromClientX(event.touches[0].clientX);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', endScrub);
  }, [endScrub, handleTouchMove, updatePlayheadFromClientX]);

  useEffect(() => {
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', endScrub);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', endScrub);
    };
  }, [endScrub, handleMouseMove, handleTouchMove]);

  const handleAddTrack = () => {
    dispatch({ type: 'ADD_TRACK' });
  };

  const handleRemoveTrack = (trackId: string) => {
    if (tracks.length <= 1) return; // Don't remove the last track
    dispatch({ type: 'REMOVE_TRACK', payload: trackId });
  };

  // Trim functionality
  const handleTrimStart = (e: React.MouseEvent, clip: TimelineClip, handle: 'left' | 'right') => {
    e.stopPropagation(); // Prevent clip selection
    
    setTrimState({
      clipId: clip.id,
      handle,
      startX: e.clientX,
      initialTrimIn: clip.trimIn,
      initialTrimOut: clip.trimOut,
      initialDuration: clip.duration,
      initialStart: clip.start
    });
  };

  const handleTrimMove = useCallback((e: MouseEvent) => {
    if (!trimState) return;
    
    const deltaX = e.clientX - trimState.startX;
    const deltaSeconds = deltaX / PIXELS_PER_SECOND;
    
    // Find the clip being trimmed
    let clipBeingTrimmed: TimelineClip | undefined;
    let trackId: string | undefined;
    
    for (const track of tracks) {
      const clip = track.clips.find(c => c.id === trimState.clipId);
      if (clip) {
        clipBeingTrimmed = clip;
        trackId = track.id;
        break;
      }
    }
    
    if (!clipBeingTrimmed || !trackId) return;
    
    // Get source media to check constraints
    const sourceMedia = state.mediaLibrary.find(m => m.id === clipBeingTrimmed.sourceId);
    if (!sourceMedia) return;
    
    const MIN_CLIP_DURATION = 0.1;
    let newTrimIn = trimState.initialTrimIn;
    let newTrimOut = trimState.initialTrimOut;
    let newDuration = trimState.initialDuration;
    let newStart = trimState.initialStart;
    
    if (trimState.handle === 'left') {
      // Trim from start - adjusts trimIn and moves clip position
      const rawNewTrimIn = trimState.initialTrimIn + deltaSeconds;
      const maxTrimIn = sourceMedia.duration - trimState.initialTrimOut - MIN_CLIP_DURATION;
      
      newTrimIn = Math.max(0, Math.min(rawNewTrimIn, maxTrimIn));
      newDuration = sourceMedia.duration - newTrimIn - trimState.initialTrimOut;
      newStart = trimState.initialStart + (newTrimIn - trimState.initialTrimIn);
    } else {
      // Trim from end - adjusts trimOut, keeps position fixed
      const rawNewTrimOut = trimState.initialTrimOut - deltaSeconds;
      const maxTrimOut = sourceMedia.duration - trimState.initialTrimIn - MIN_CLIP_DURATION;
      
      newTrimOut = Math.max(0, Math.min(rawNewTrimOut, maxTrimOut));
      newDuration = sourceMedia.duration - trimState.initialTrimIn - newTrimOut;
      
      // Check for intersection with next clip
      const track = tracks.find(t => t.id === trackId);
      if (track) {
        const sortedClips = [...track.clips].sort((a, b) => a.start - b.start);
        const clipIndex = sortedClips.findIndex(c => c.id === trimState.clipId);
        const nextClip = sortedClips[clipIndex + 1];
        
        if (nextClip) {
          const maxDuration = nextClip.start - newStart;
          newDuration = Math.min(newDuration, maxDuration);
          newTrimOut = sourceMedia.duration - trimState.initialTrimIn - newDuration;
        }
      }
    }
    
    dispatch({
      type: 'UPDATE_CLIP',
      payload: {
        trackId,
        clip: {
          ...clipBeingTrimmed,
          trimIn: newTrimIn,
          trimOut: newTrimOut,
          duration: newDuration,
          start: newStart
        }
      }
    });
  }, [trimState, PIXELS_PER_SECOND, tracks, state.mediaLibrary, dispatch]);

  const handleTrimEnd = useCallback(() => {
    setTrimState(null);
    window.removeEventListener('mousemove', handleTrimMove);
    window.removeEventListener('mouseup', handleTrimEnd);
  }, [handleTrimMove]);

  useEffect(() => {
    if (trimState) {
      window.addEventListener('mousemove', handleTrimMove);
      window.addEventListener('mouseup', handleTrimEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleTrimMove);
      window.removeEventListener('mouseup', handleTrimEnd);
    };
  }, [trimState, handleTrimMove, handleTrimEnd]);

  if (allClips.length === 0) {
    return (
      <div className="timeline-container">
        <div className="timeline-placeholder">
          <p>Click on videos in Media Library to add them to the timeline</p>
          <p style={{ fontSize: '12px', color: '#666', marginTop: '8px' }}>
            Tip: You have {tracks.length} track{tracks.length !== 1 ? 's' : ''} available
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="timeline-container">
      <div className="timeline-controls">
        <button 
          className="small-btn" 
          onClick={handleDeleteClip}
          disabled={!selectedClipId}
        >
          Delete Clip
        </button>
        <div className="timeline-zoom-controls">
          <button className="small-btn" onClick={handleZoomOut} title="Zoom Out">-</button>
          <span className="timeline-info">Zoom</span>
          <button className="small-btn" onClick={handleZoomIn} title="Zoom In">+</button>
        </div>
        <button 
          className="small-btn" 
          onClick={handleAddTrack}
          title="Add Track"
        >
          + Track
        </button>
        {selectedClipId && (
          <span className="timeline-info">
            Selected: {getMediaItemName(allClips.find(c => c.id === selectedClipId)?.sourceId || '')}
            <span style={{ marginLeft: '12px', opacity: 0.6, fontSize: '11px' }}>
              (Press Esc or click timeline to play all)
            </span>
          </span>
        )}
      </div>
      
      <div className="timeline-track" ref={trackScrollRef}>
        {/* Time Ruler - shows time markers */}
        <TimeRuler 
          contentWidth={contentWidth}
          pixelsPerSecond={PIXELS_PER_SECOND}
          duration={effectiveDuration}
        />
        
        {/* Scrub lane with playhead - simple and functional */}
        <div 
          className={`timeline-scrub-lane ${isScrubbing ? 'scrubbing' : ''}`}
          style={{ width: `${contentWidth}px` }}
          onMouseDown={(event) => {
            event.preventDefault();
            beginScrub(event.clientX);
          }}
          onTouchStart={(event) => {
            event.preventDefault();
            beginTouchScrub(event);
          }}
        >
          {/* Playhead indicator */}
          <div 
            className="playhead-indicator"
            style={{ left: `${playheadPixelPosition}px` }}
          >
            <div className="playhead-handle"></div>
          </div>
        </div>
        
        {/* Multiple tracks stacked vertically */}
        <div className="timeline-tracks-container">
          {tracks.map((track, trackIndex) => (
            <div key={track.id} className="timeline-track-row">
              <div className="track-label">
                <span>Track {trackIndex + 1}</span>
                {tracks.length > 1 && (
                  <button 
                    className="track-remove-btn"
                    onClick={() => handleRemoveTrack(track.id)}
                    title="Remove Track"
                  >
                    ×
                  </button>
                )}
              </div>
              <div 
                className={`track-clips ${dragTargetTrackId === track.id ? 'drag-target' : ''}`}
                onDragOver={(e) => handleDragOver(e, track.id)}
                onDrop={(e) => handleDrop(e, track.id)}
                onClick={(e) => {
                  // If clicking the track background (not a clip), deselect
                  if (e.target === e.currentTarget) {
                    onClipSelect(null);
                  }
                }}
                style={{ minWidth: `${contentWidth}px` }}
              >
                {track.clips.map((clip: TimelineClip) => {
                  const clipWidth = clip.duration * PIXELS_PER_SECOND;
                  const clipLeft = clip.start * PIXELS_PER_SECOND;
                  const isDragging = draggingClipId === clip.id;
                  
                  return (
                    <div
                      key={clip.id}
                      className={`timeline-clip ${selectedClipId === clip.id ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
                      style={{
                        left: `${clipLeft}px`,
                        width: `${clipWidth}px`,
                      }}
                      draggable={!isTrimming}
                      onDragStart={(e) => handleDragStart(e, clip.id, track.id)}
                      onDragEnd={handleDragEnd}
                      onClick={() => handleClipClick(clip.id)}
                    >
                      {/* Trim Handles */}
                      <div 
                        className="trim-handle left"
                        onMouseDown={(e) => handleTrimStart(e, clip, 'left')}
                      />
                      <div 
                        className="trim-handle right"
                        onMouseDown={(e) => handleTrimStart(e, clip, 'right')}
                      />
                      
                      <div className="clip-name">{getMediaItemName(clip.sourceId)}</div>
                      <div className="clip-duration">{formatDuration(clip.duration)}</div>
                    </div>
                  );
                })}
                
                {/* Playhead line extends through all tracks */}
                <div 
                  className="playhead-line"
                  style={{ left: `${playheadPixelPosition}px` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

