import { useState, useEffect } from 'react';
import { useProject } from '../store/ProjectContext';
import '../styles/ExportDialog.css';

interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ExportDialog({ isOpen, onClose }: ExportDialogProps) {
  const { state } = useProject();
  const [fileName, setFileName] = useState('demo-dude-export');
  const [outputDirectory, setOutputDirectory] = useState('');
  const [resolution, setResolution] = useState<'source' | '1080p' | '720p'>('source');
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Compute the full output path whenever fileName, format, or directory changes
  const outputPath = outputDirectory 
    ? `${outputDirectory}/${fileName}.${format}`
    : '';

  useEffect(() => {
    if (!isOpen) {
      // Reset state when dialog closes
      setIsExporting(false);
      setProgress(0);
      setProgressMessage('');
      setError(null);
    }
  }, [isOpen]);

  const handleChooseLocation = async () => {
    try {
      const result = await window.electronAPI.export.chooseLocation(fileName, format);
      if (result) {
        // Extract directory from the full path
        const lastSlash = result.lastIndexOf('/');
        if (lastSlash !== -1) {
          const directory = result.substring(0, lastSlash);
          setOutputDirectory(directory);
          
          // Also extract the filename (without extension) from the result
          const fullFileName = result.substring(lastSlash + 1);
          const lastDot = fullFileName.lastIndexOf('.');
          if (lastDot !== -1) {
            const nameWithoutExt = fullFileName.substring(0, lastDot);
            setFileName(nameWithoutExt);
          }
        }
      }
    } catch (err) {
      console.error('Failed to choose location:', err);
      setError('Failed to open save dialog');
    }
  };

  const handleExport = async () => {
    if (!outputPath) {
      setError('Please choose a save location');
      return;
    }

    // Check if timeline has any clips
    const hasClips = state.timeline.tracks.some(track => track.clips.length > 0);
    if (!hasClips) {
      setError('Timeline is empty. Add some clips before exporting.');
      return;
    }

    setIsExporting(true);
    setError(null);
    setProgress(0);
    setProgressMessage('Preparing export...');

    try {
      const exportConfig = {
        outputPath,
        resolution,
        format,
        timeline: state.timeline,
        composition: state.composition,
        mediaLibrary: state.mediaLibrary,
      };

      // Start export and listen for progress updates
      const progressCallback = (progressData: any) => {
        setProgress(progressData.percent || 0);
        setProgressMessage(progressData.message || '');
      };

      const result = await window.electronAPI.export.start(exportConfig, progressCallback);

      if (result.success) {
        setProgress(100);
        setProgressMessage('Export complete!');
        
        // Show success for 2 seconds, then close
        setTimeout(() => {
          onClose();
        }, 2000);
      } else {
        setError(result.error || 'Export failed');
        setIsExporting(false);
      }
    } catch (err) {
      console.error('Export failed:', err);
      setError(err instanceof Error ? err.message : 'Export failed');
      setIsExporting(false);
    }
  };

  const handleCancel = () => {
    if (isExporting) {
      // TODO: Implement cancel functionality
      window.electronAPI.export.cancel();
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleCancel}>
      <div className="modal-content export-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Export Video</h2>
          <button className="close-btn" onClick={handleCancel}>×</button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {!isExporting ? (
            <>
              {/* File Name */}
              <div className="form-group">
                <label>File Name</label>
                <div className="file-name-input">
                  <input
                    type="text"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    placeholder="demo-dude-export"
                  />
                  <span className="file-extension">.{format}</span>
                </div>
              </div>

              {/* Save Location */}
              <div className="form-group">
                <label>Save Location</label>
                <div className="location-picker">
                  <input
                    type="text"
                    value={outputPath}
                    readOnly
                    placeholder="Choose a location..."
                  />
                  <button onClick={handleChooseLocation}>Browse</button>
                </div>
              </div>

              {/* Resolution */}
              <div className="form-group">
                <label>Resolution</label>
                <div className="radio-group">
                  <label className="radio-label">
                    <input
                      type="radio"
                      value="source"
                      checked={resolution === 'source'}
                      onChange={(e) => setResolution(e.target.value as 'source')}
                    />
                    <span>Source (Original)</span>
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      value="1080p"
                      checked={resolution === '1080p'}
                      onChange={(e) => setResolution(e.target.value as '1080p')}
                    />
                    <span>1080p (1920×1080)</span>
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      value="720p"
                      checked={resolution === '720p'}
                      onChange={(e) => setResolution(e.target.value as '720p')}
                    />
                    <span>720p (1280×720)</span>
                  </label>
                </div>
              </div>

              {/* Format */}
              <div className="form-group">
                <label>Format</label>
                <div className="radio-group">
                  <label className="radio-label">
                    <input
                      type="radio"
                      value="mp4"
                      checked={format === 'mp4'}
                      onChange={(e) => setFormat(e.target.value as 'mp4')}
                    />
                    <span>MP4 (H.264)</span>
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      value="webm"
                      checked={format === 'webm'}
                      onChange={(e) => setFormat(e.target.value as 'webm')}
                    />
                    <span>WebM (VP9)</span>
                  </label>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Progress Bar */}
              <div className="progress-container">
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="progress-text">
                  {Math.round(progress)}% - {progressMessage}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={handleCancel}>
            {isExporting ? 'Cancel' : 'Close'}
          </button>
          {!isExporting && (
            <button 
              className="btn-primary" 
              onClick={handleExport}
              disabled={!outputPath}
            >
              Export
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

