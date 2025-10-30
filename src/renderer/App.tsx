import { useEffect, useMemo, useState } from 'react';
import './styles/App.css';
import { ProjectProvider } from './store/ProjectContext';
import { MediaLibrary } from './components/MediaLibrary';
import { Timeline } from './components/Timeline';
import { VideoPreview } from './components/VideoPreview';
import { CompositionControls } from './components/CompositionControls';
import { Settings } from './components/Settings';
import { ExportDialog } from './components/ExportDialog';
import { WebcamRecorder } from './components/WebcamRecorder';
import { ScreenRecorder } from './components/ScreenRecorder';
import { useImportVideo } from './hooks/useImportVideo';
import { useProject } from './store/ProjectContext';

type RecorderType = 'none' | 'webcam' | 'screen';

function AppContent() {
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [timelinePosition, setTimelinePosition] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [exportDialogOpen, setExportDialogOpen] = useState<boolean>(false);
  const [recorderType, setRecorderType] = useState<RecorderType>('none');
  const [showRecordMenu, setShowRecordMenu] = useState<boolean>(false);
  const { state } = useProject();
  const { importVideo } = useImportVideo();

  // Calculate timeline duration across ALL tracks (not just track 1)
  const timelineDuration = useMemo(() => {
    const allClips = state.timeline.tracks.flatMap(track => track.clips);
    if (allClips.length === 0) return 0;
    
    return allClips.reduce((max, clip) => {
      const clipEnd = clip.start + clip.duration;
      return clipEnd > max ? clipEnd : max;
    }, 0);
  }, [state.timeline.tracks]);

  useEffect(() => {
    // Clamp playhead if clips are removed or shortened
    if (timelinePosition > timelineDuration) {
      setTimelinePosition(timelineDuration);
    }
  }, [timelineDuration, timelinePosition]);

  useEffect(() => {
    // Test Electron API connection
    const testConnection = async () => {
      if (window.electronAPI) {
        try {
          const response = await window.electronAPI.ping();
          console.log('Electron API test:', response);
        } catch (error) {
          console.error('Electron API test failed:', error);
        }
      }
    };
    
    testConnection();
  }, []);

  return (
    <div className="app">
      {/* Top Toolbar */}
      <div className="toolbar">
        <div className="toolbar-section">
          <h1 className="app-title">Demo Dude</h1>
        </div>
        <div className="toolbar-section toolbar-actions">
          <div className="record-dropdown">
            <button 
              className="toolbar-btn record-btn" 
              onClick={() => setShowRecordMenu(!showRecordMenu)}
            >
              ⏺ Record ▼
            </button>
            {showRecordMenu && (
              <div className="dropdown-menu">
                <button 
                  className="dropdown-item"
                  onClick={() => {
                    setRecorderType('screen');
                    setShowRecordMenu(false);
                  }}
                >
                  🖥️ Screen Recording
                </button>
                <button 
                  className="dropdown-item"
                  onClick={() => {
                    setRecorderType('webcam');
                    setShowRecordMenu(false);
                  }}
                >
                  📹 Webcam Recording
                </button>
              </div>
            )}
          </div>
          <button className="toolbar-btn" onClick={importVideo}>Import</button>
          <button className="toolbar-btn" onClick={() => setExportDialogOpen(true)}>Export</button>
          <button className="toolbar-btn settings-btn" onClick={() => setSettingsOpen(true)}>⚙️</button>
        </div>
      </div>
      
      {/* Settings Modal */}
      <Settings isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      
      {/* Export Dialog */}
      <ExportDialog isOpen={exportDialogOpen} onClose={() => setExportDialogOpen(false)} />
      
      {/* Webcam Recorder */}
      <WebcamRecorder 
        isOpen={recorderType === 'webcam'} 
        onClose={() => setRecorderType('none')} 
      />
      
      {/* Screen Recorder */}
      <ScreenRecorder 
        isOpen={recorderType === 'screen'} 
        onClose={() => setRecorderType('none')} 
      />

      {/* Main Content Area */}
      <div className="main-content">
        {/* Preview Panel */}
        <div className="preview-panel">
          {/* Composition Controls */}
          <CompositionControls />
          
          <div className="preview-container">
            <VideoPreview 
              timelinePosition={timelinePosition}
              onTimelinePositionChange={(position) => {
                setTimelinePosition((prev) => {
                  if (Math.abs(prev - position) < 0.01) {
                    return prev;
                  }
                  return position;
                });
              }}
              isPlaying={isPlaying}
              onPlaybackChange={setIsPlaying}
            />
          </div>
          
          {/* Playback Controls */}
          <div className="playback-controls">
            <button
              className="control-btn play-btn"
              onClick={() => {
                if (timelineDuration === 0) return;
                setIsPlaying((prev) => !prev);
              }}
              disabled={timelineDuration === 0}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? '⏸' : '▶️'}
            </button>
            <div className="timecode">
              {formatTimecode(timelinePosition)} / {formatTimecode(timelineDuration)}
            </div>
          </div>
        </div>

        {/* Timeline Panel */}
        <div className="timeline-panel">
          <div className="timeline-header">
            <span className="panel-title">Timeline</span>
          </div>
          <Timeline 
            selectedClipId={selectedClipId}
            onClipSelect={(clipId) => {
              setIsPlaying(false);
              setSelectedClipId(clipId);
              if (clipId) {
                // Find clip across all tracks
                const allClips = state.timeline.tracks.flatMap(track => track.clips);
                const clip = allClips.find((c) => c.id === clipId);
                if (clip) {
                  setTimelinePosition(clip.start);
                }
              }
            }}
            playheadPosition={timelinePosition}
            onPlayheadChange={(position, options) => {
              const clamped = Math.max(0, Math.min(position, timelineDuration));
              setTimelinePosition(clamped);
              if (options?.scrubbing) {
                setIsPlaying(false);
                setIsScrubbing(true);
              }
            }}
            onPlayheadChangeEnd={() => {
              setIsScrubbing(false);
            }}
            timelineDuration={timelineDuration}
            isScrubbing={isScrubbing}
          />
        </div>
      </div>

      {/* Media Library (Collapsible) */}
      <div className="media-library">
        <div className="library-header">
          <span className="panel-title">Media Library</span>
          <button className="small-btn" onClick={importVideo}>Import</button>
        </div>
        <MediaLibrary />
      </div>
    </div>
  );
}

function formatTimecode(timeInSeconds: number): string {
  if (!Number.isFinite(timeInSeconds) || timeInSeconds <= 0) {
    return '0:00';
  }

  const clamped = Math.max(0, timeInSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = Math.floor(clamped % 60);
  const millis = Math.floor((clamped % 1) * 1000);

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}:${remainingMinutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}`;
  }

  if (clamped < 1) {
    return `0:00.${millis.toString().padStart(3, '0')}`;
  }

  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function App() {
  return (
    <ProjectProvider>
      <AppContent />
    </ProjectProvider>
  );
}

