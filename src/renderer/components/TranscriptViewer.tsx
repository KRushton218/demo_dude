import { useState, useEffect } from 'react';
import { TranscriptData } from '../../shared/types';

interface TranscriptViewerProps {
  isOpen: boolean;
  onClose: () => void;
  mediaItem: {
    id: string;
    name: string;
    displayName?: string;
    metadataPath?: string;
    type: 'recording' | 'imported';
  } | null;
}

export function TranscriptViewer({ isOpen, onClose, mediaItem }: TranscriptViewerProps) {
  const [transcript, setTranscript] = useState<TranscriptData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && mediaItem) {
      loadTranscript();
    } else {
      // Reset state when closed
      setTranscript(null);
      setError(null);
    }
  }, [isOpen, mediaItem]);

  const loadTranscript = async () => {
    if (!mediaItem) return;

    setLoading(true);
    setError(null);

    try {
      // Try to load existing transcript from metadata
      if (mediaItem.metadataPath) {
        const result = await window.electronAPI.fs.readFile(mediaItem.metadataPath);
        if (result.success && result.content) {
          const metadata = JSON.parse(result.content);
          if (metadata.transcript) {
            setTranscript(metadata.transcript);
            setLoading(false);
            return;
          }
        }
      } else if (mediaItem.type === 'imported') {
        // Check for metadata file next to the video
        const videoPath = mediaItem.filePath;
        const metadataPath = videoPath.substring(0, videoPath.lastIndexOf('.')) + '.metadata.json';
        const result = await window.electronAPI.fs.readFile(metadataPath);
        if (result.success && result.content) {
          const metadata = JSON.parse(result.content);
          if (metadata.transcript) {
            setTranscript(metadata.transcript);
            setLoading(false);
            return;
          }
        }
      }

      // No transcript found
      setError('No transcript available. Click the 📝 button to transcribe this video.');
    } catch (err) {
      console.error('[Transcript] Failed to load:', err);
      setError('No transcript available. Click the 📝 button to transcribe this video.');
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms}`;
  };

  const copyToClipboard = () => {
    if (transcript?.text) {
      navigator.clipboard.writeText(transcript.text);
      alert('Transcript copied to clipboard!');
    }
  };

  const exportTranscript = () => {
    if (!transcript?.text || !mediaItem) return;

    const displayName = mediaItem.displayName || mediaItem.name;
    let content = `Transcript: ${displayName}\n`;
    content += `Language: ${transcript.language || 'Unknown'}\n`;
    content += `Duration: ${transcript.duration ? formatTimestamp(transcript.duration) : 'Unknown'}\n`;
    content += `\n${'='.repeat(60)}\n\n`;

    if (transcript.segments && transcript.segments.length > 0) {
      // Export with timestamps
      transcript.segments.forEach(segment => {
        content += `[${formatTimestamp(segment.start)}] ${segment.text.trim()}\n`;
      });
    } else {
      // Export plain text
      content += transcript.text;
    }

    // Create download
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${displayName.replace(/[^a-z0-9]/gi, '_')}_transcript.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content transcript-viewer" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📝 Transcript</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {mediaItem && (
            <div className="transcript-info">
              <div className="transcript-title">
                {mediaItem.displayName || mediaItem.name}
              </div>
              {transcript && (
                <div className="transcript-meta">
                  {transcript.language && (
                    <span className="transcript-language">
                      🌐 {transcript.language.toUpperCase()}
                    </span>
                  )}
                  {transcript.duration && (
                    <span className="transcript-duration">
                      ⏱️ {formatTimestamp(transcript.duration)}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {loading && (
            <div className="transcript-loading">
              <div className="loading-spinner">⏳</div>
              <p>Loading transcript...</p>
            </div>
          )}

          {error && (
            <div className="transcript-error">
              <p>{error}</p>
            </div>
          )}

          {transcript && !loading && (
            <>
              <div className="transcript-actions">
                <button className="transcript-action-btn" onClick={copyToClipboard}>
                  📋 Copy Text
                </button>
                <button className="transcript-action-btn" onClick={exportTranscript}>
                  💾 Export
                </button>
              </div>

              <div className="transcript-content">
                {transcript.segments && transcript.segments.length > 0 ? (
                  // Display with timestamps
                  <div className="transcript-segments">
                    {transcript.segments.map((segment, index) => (
                      <div key={index} className="transcript-segment">
                        <div className="transcript-timestamp">
                          {formatTimestamp(segment.start)}
                        </div>
                        <div className="transcript-text">
                          {segment.text.trim()}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  // Display plain text
                  <div className="transcript-plain">
                    {transcript.text}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

