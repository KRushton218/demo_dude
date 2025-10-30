// Media Library Item - represents a video file
export interface MediaItem {
  id: string;
  type: 'recording' | 'imported';
  name: string;
  displayName?: string;  // User-friendly custom name
  filePath: string;  // Absolute path at runtime
  metadataPath?: string;  // Only for recordings
  duration: number;  // seconds
  resolution: string;  // e.g., "1920x1080"
  frameRate?: number;
  timestamp: string;  // ISO date
  thumbnail?: string;  // path or base64
}

// Timeline Clip - references a MediaItem
export interface TimelineClip {
  id: string;
  sourceId: string;  // References MediaItem.id
  trackId: string;
  start: number;      // Position on timeline (seconds)
  duration: number;   // Visible duration after trimming
  trimIn: number;     // Trim from start of source (seconds)
  trimOut: number;    // Trim from end of source (seconds)
  effects?: {
    clickHighlight?: boolean;
    keyboardDisplay?: boolean;
  };
}

// Timeline Track
export interface Track {
  id: string;
  type: 'video';
  clips: TimelineClip[];
}

// Composition mode for multi-track rendering
// Determines how multiple video tracks are displayed in preview and export
export type CompositionMode = 
  | 'side-by-side'      // Both tracks shown side by side (equal width)
  | 'pip-track1-bg'     // Track 1 as background, Track 2 as Picture-in-Picture overlay
  | 'pip-track2-bg'     // Track 2 as background, Track 1 as Picture-in-Picture overlay
  | 'single-track';     // Show only one track at a time (fallback mode)

// Settings for how multiple tracks are composited together
export interface CompositionSettings {
  mode: CompositionMode;
  pipPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  pipSize?: number;  // Percentage of screen (10-50)
}

// Project State
export interface ProjectState {
  mediaLibrary: MediaItem[];
  timeline: {
    tracks: Track[];
  };
  composition: CompositionSettings;  // How to composite multiple tracks
  projectPath?: string;  // Where project is saved
}

// AI Service Provider
export type AIProvider = 'anthropic' | 'openai';

// API Key Configuration
export interface APIKeyConfig {
  provider: AIProvider;
  key: string;
  label?: string;  // User-friendly label for the key
}

// Stored API Keys (encrypted at rest)
export interface StoredAPIKeys {
  anthropic?: string;
  openai?: string;
}

// Export Configuration
export interface ExportConfig {
  outputPath: string;
  resolution: 'source' | '1080p' | '720p';
  format: 'mp4' | 'webm';
  timeline: {
    tracks: Track[];
  };
  composition: CompositionSettings;
  mediaLibrary: MediaItem[];
}

// Export Progress
export interface ExportProgress {
  percent: number;
  currentTime: string;
  estimatedTime: string;
  stage: 'preparing' | 'encoding' | 'finalizing' | 'complete' | 'error';
  message?: string;
}

// Recording Metadata
export interface RecordingMetadata {
  duration: number;
  clicks: Array<{
    time: number;
    x: number;
    y: number;
    button: string;
  }>;
  keystrokes: Array<{
    time: number;
    keys: string[];
  }>;
  transcript?: TranscriptData;  // Optional transcript from Whisper
}

// Transcript Data from Whisper API
export interface TranscriptData {
  text: string;  // Full transcript text
  language?: string;  // Detected language
  duration?: number;  // Audio duration
  segments?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
}

// Keystroke Pattern Analysis
export interface KeystrokePatterns {
  totalKeystrokes: number;
  totalClicks: number;
  commonShortcuts: string[];
  copyPasteCount: number;
  commandPaletteCount: number;
  navigationKeyCount: number;
  activityDensity: 'low' | 'medium' | 'high';
  inferredActivity: string;
}
