import { useEffect, useMemo, useRef } from 'react';
import { useProject } from '../store/ProjectContext';
import type { TimelineClip } from '../../shared/types';

interface VideoPreviewProps {
  timelinePosition: number;
  onTimelinePositionChange: (position: number) => void;
  isPlaying: boolean;
  onPlaybackChange: (isPlaying: boolean) => void;
}

/**
 * VideoPreview - Dual-video composition preview component
 * 
 * Renders up to 2 video tracks simultaneously using CSS-based positioning.
 * Supports multiple composition modes: side-by-side, PiP (both configurations), and single-track.
 * 
 * Architecture Note:
 * - Uses native <video> elements with CSS for layout (fast, simple)
 * - Will be migrated to Canvas-based rendering when blur effects are added
 * - Export uses FFmpeg filters for pixel-perfect composition
 */
export function VideoPreview({
  timelinePosition,
  onTimelinePositionChange,
  isPlaying,
  onPlaybackChange,
}: VideoPreviewProps) {
  const { state } = useProject();
  const video1Ref = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);
  const pendingSeek1Ref = useRef<number | null>(null);
  const pendingSeek2Ref = useRef<number | null>(null);
  const lastReportedPositionRef = useRef<number>(timelinePosition);
  const awaitingPlay1Ref = useRef<boolean>(false);
  const awaitingPlay2Ref = useRef<boolean>(false);
  const isInternalUpdateRef = useRef<boolean>(false);

  const track1 = state.timeline.tracks[0];
  const track2 = state.timeline.tracks[1];
  
  /**
   * Find active clips for each track at current timeline position
   * Returns null if no clip is active on that track
   */
  const activeClips = useMemo(() => {
    const findActiveClip = (track: typeof track1): TimelineClip | null => {
      if (!track?.clips) return null;
      
      return track.clips.find((clip) => {
        const clipStart = clip.start;
        const clipEnd = clip.start + clip.duration;
        // Handle edge case where playhead is exactly at clip end
        if (timelinePosition === clipEnd) {
          // Only count as active if there's no clip starting at this position
          return track.clips.findIndex(c => c.start === clipEnd) === -1;
        }
        return timelinePosition >= clipStart && timelinePosition < clipEnd;
      }) || null;
    };

    return {
      track1: findActiveClip(track1),
      track2: findActiveClip(track2)
    };
  }, [track1, track2, timelinePosition]);

  // Get media items for active clips
  const mediaItems = useMemo(() => ({
    track1: activeClips.track1 
      ? state.mediaLibrary.find(m => m.id === activeClips.track1!.sourceId)
      : null,
    track2: activeClips.track2
      ? state.mediaLibrary.find(m => m.id === activeClips.track2!.sourceId)
      : null
  }), [activeClips, state.mediaLibrary]);

  // Update last reported position
  useEffect(() => {
    lastReportedPositionRef.current = timelinePosition;
  }, [timelinePosition]);

  /**
   * Manage video 1 (Track 1) - handle source changes and seeking
   */
  useEffect(() => {
    const video = video1Ref.current;
    if (!video || !activeClips.track1 || !mediaItems.track1) {
      // Clear video if no active clip
      if (video && video.src) {
        video.removeAttribute('src');
        video.load();
      }
      return;
    }
    
    const clip = activeClips.track1;
    const localTime = Math.max(0, Math.min(timelinePosition - clip.start, clip.duration));
    const desiredVideoTime = clip.trimIn + localTime;
    const source = `media://${mediaItems.track1.filePath}`;

    const applySeek = () => {
      if (!video) return;
      
      // Skip seeking if this position update came from the video itself during playback
      if (isInternalUpdateRef.current && isPlaying) {
        isInternalUpdateRef.current = false;
        return;
      }
      
      const difference = Math.abs(video.currentTime - desiredVideoTime);
      // Use larger threshold during playback to avoid micro-seeks
      const threshold = isPlaying ? 0.1 : 0.02;
      
      if (difference > threshold) {
        try {
          video.currentTime = desiredVideoTime;
          pendingSeek1Ref.current = null;
        } catch (error) {
          pendingSeek1Ref.current = desiredVideoTime;
        }
      } else {
        pendingSeek1Ref.current = null;
      }
    };

    // Compare decoded URLs to handle URL encoding differences
    const currentSrc = video.src ? decodeURIComponent(video.src) : '';
    const newSrc = decodeURIComponent(source);
    const srcChanged = currentSrc !== newSrc;

    if ((video as any)._clipId !== clip.id || srcChanged) {
      (video as any)._clipId = clip.id;
      pendingSeek1Ref.current = desiredVideoTime;
      video.src = source;
      video.load();
    } else {
      applySeek();
    }

    if (isPlaying && video.paused) {
      awaitingPlay1Ref.current = true;
      video.play()
        .then(() => { awaitingPlay1Ref.current = false; })
        .catch(() => { awaitingPlay1Ref.current = false; });
    }
  }, [activeClips.track1, mediaItems.track1, isPlaying, timelinePosition]);

  /**
   * Manage video 2 (Track 2) - handle source changes and seeking
   */
  useEffect(() => {
    const video = video2Ref.current;
    if (!video || !activeClips.track2 || !mediaItems.track2) {
      // Clear video if no active clip
      if (video && video.src) {
        video.removeAttribute('src');
        video.load();
      }
      return;
    }
    
    const clip = activeClips.track2;
    const localTime = Math.max(0, Math.min(timelinePosition - clip.start, clip.duration));
    const desiredVideoTime = clip.trimIn + localTime;
    const source = `media://${mediaItems.track2.filePath}`;

    const applySeek = () => {
      if (!video) return;
      
      // Skip seeking if this position update came from the video itself during playback
      if (isInternalUpdateRef.current && isPlaying) {
        return;
      }
      
      const difference = Math.abs(video.currentTime - desiredVideoTime);
      // Use larger threshold during playback to avoid micro-seeks
      const threshold = isPlaying ? 0.1 : 0.02;
      
      if (difference > threshold) {
        try {
          video.currentTime = desiredVideoTime;
          pendingSeek2Ref.current = null;
        } catch (error) {
          pendingSeek2Ref.current = desiredVideoTime;
        }
      } else {
        pendingSeek2Ref.current = null;
      }
    };

    // Compare decoded URLs
    const currentSrc = video.src ? decodeURIComponent(video.src) : '';
    const newSrc = decodeURIComponent(source);
    const srcChanged = currentSrc !== newSrc;

    if ((video as any)._clipId !== clip.id || srcChanged) {
      (video as any)._clipId = clip.id;
      pendingSeek2Ref.current = desiredVideoTime;
      video.src = source;
      video.load();
    } else {
      applySeek();
    }

    if (isPlaying && video.paused) {
      awaitingPlay2Ref.current = true;
      video.play()
        .then(() => { awaitingPlay2Ref.current = false; })
        .catch(() => { awaitingPlay2Ref.current = false; });
    }
  }, [activeClips.track2, mediaItems.track2, isPlaying, timelinePosition]);

  /**
   * Handle video events for Track 1
   */
  useEffect(() => {
    const video = video1Ref.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      if (pendingSeek1Ref.current !== null) {
        try {
          video.currentTime = pendingSeek1Ref.current;
          pendingSeek1Ref.current = null;
        } catch {}
      }
      if (isPlaying && video.paused) {
        awaitingPlay1Ref.current = true;
        video.play()
          .then(() => { awaitingPlay1Ref.current = false; })
          .catch(() => { awaitingPlay1Ref.current = false; });
      }
    };

    const handleCanPlay = () => {
      if (pendingSeek1Ref.current !== null) {
        try {
          video.currentTime = pendingSeek1Ref.current;
          pendingSeek1Ref.current = null;
        } catch {}
      }
      if (isPlaying && video.paused && !awaitingPlay1Ref.current) {
        awaitingPlay1Ref.current = true;
        video.play()
          .then(() => { awaitingPlay1Ref.current = false; })
          .catch(() => { awaitingPlay1Ref.current = false; });
      }
    };

    const handleTimeUpdate = () => {
      if (!activeClips.track1) return;
      const clip = activeClips.track1;
      const clipProgress = video.currentTime - clip.trimIn;
      const timelinePos = clip.start + Math.max(0, clipProgress);
      
      // During playback, update smoothly on every frame
      // During scrubbing/paused, only update if difference is significant
      const shouldUpdate = isPlaying 
        ? true 
        : Math.abs(timelinePos - lastReportedPositionRef.current) > 0.02;
      
      if (shouldUpdate) {
        // Mark this as an internal update to prevent seek feedback loop
        isInternalUpdateRef.current = true;
        lastReportedPositionRef.current = timelinePos;
        onTimelinePositionChange(timelinePos);
      }

      // Handle clip end - find next clip across all tracks
      if (isPlaying && clipProgress >= clip.duration - 0.05) {
        const allClips = [...(track1?.clips || []), ...(track2?.clips || [])]
          .sort((a, b) => a.start - b.start);
        const currentClipEnd = clip.start + clip.duration;
        const nextClip = allClips.find(c => c.start >= currentClipEnd);
        
        if (nextClip) {
          const nextPosition = nextClip.start;
          isInternalUpdateRef.current = false; // Allow seek for clip transition
          lastReportedPositionRef.current = nextPosition;
          onTimelinePositionChange(nextPosition);
        } else if (!video.paused) {
          video.pause();
          if (video2Ref.current && !video2Ref.current.paused) {
            video2Ref.current.pause();
          }
        }
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [activeClips, isPlaying, onTimelinePositionChange, track1, track2]);

  /**
   * Handle video events for Track 2
   */
  useEffect(() => {
    const video = video2Ref.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      if (pendingSeek2Ref.current !== null) {
        try {
          video.currentTime = pendingSeek2Ref.current;
          pendingSeek2Ref.current = null;
        } catch {}
      }
      if (isPlaying && video.paused) {
        awaitingPlay2Ref.current = true;
        video.play()
          .then(() => { awaitingPlay2Ref.current = false; })
          .catch(() => { awaitingPlay2Ref.current = false; });
      }
    };

    const handleCanPlay = () => {
      if (pendingSeek2Ref.current !== null) {
        try {
          video.currentTime = pendingSeek2Ref.current;
          pendingSeek2Ref.current = null;
        } catch {}
      }
      if (isPlaying && video.paused && !awaitingPlay2Ref.current) {
        awaitingPlay2Ref.current = true;
        video.play()
          .then(() => { awaitingPlay2Ref.current = false; })
          .catch(() => { awaitingPlay2Ref.current = false; });
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('canplay', handleCanPlay);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
    };
  }, [activeClips, isPlaying]);

  /**
   * Sync playback state across both videos
   */
  useEffect(() => {
    const v1 = video1Ref.current;
    const v2 = video2Ref.current;
    
    if (isPlaying) {
      if (v1 && activeClips.track1 && v1.paused && !awaitingPlay1Ref.current) {
        awaitingPlay1Ref.current = true;
        v1.play()
          .then(() => { awaitingPlay1Ref.current = false; onPlaybackChange(true); })
          .catch(() => { awaitingPlay1Ref.current = false; onPlaybackChange(false); });
      }
      if (v2 && activeClips.track2 && v2.paused && !awaitingPlay2Ref.current) {
        awaitingPlay2Ref.current = true;
        v2.play()
          .then(() => { awaitingPlay2Ref.current = false; })
          .catch(() => { awaitingPlay2Ref.current = false; });
      }
    } else {
      if (v1 && !v1.paused) v1.pause();
      if (v2 && !v2.paused) v2.pause();
    }
  }, [isPlaying, activeClips, onPlaybackChange]);

  const { mode, pipPosition, pipSize } = state.composition;
  const hasTrack1 = !!activeClips.track1;
  const hasTrack2 = !!activeClips.track2;

  // Show placeholder if no clips on any track
  if (!hasTrack1 && !hasTrack2) {
    return (
      <div className="preview-placeholder">
        <div className="preview-message">
          <h2>Welcome to Demo Dude</h2>
          <p className="help-text">
            Click <strong>Import</strong> to add videos, then add them to the timeline
          </p>
          <p className="help-text" style={{ fontSize: '12px', marginTop: '8px', color: '#888' }}>
            You have {state.timeline.tracks.length} track{state.timeline.tracks.length !== 1 ? 's' : ''} available
          </p>
        </div>
      </div>
    );
  }

  /**
   * Render based on composition mode
   * CSS classes control the layout via App.css
   */
  const containerClass = `preview-composition preview-${mode} pip-${pipPosition || 'bottom-right'}`;
  
  return (
    <div 
      className={containerClass} 
      style={{ '--pip-size': `${pipSize || 25}%` } as React.CSSProperties}
    >
      {hasTrack1 && (
        <video
          ref={video1Ref}
          className="video-track-1"
          controls={false}
          loop={false}
          onClick={(e) => e.stopPropagation()}
        />
      )}
      {hasTrack2 && (
        <video
          ref={video2Ref}
          className="video-track-2"
          controls={false}
          loop={false}
          onClick={(e) => e.stopPropagation()}
        />
      )}
    </div>
  );
}
