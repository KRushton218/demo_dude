import { useState } from 'react';
import { useProject } from '../store/ProjectContext';
import { createAIService } from '../services/aiService';
import { TranscriptViewer } from './TranscriptViewer';

export function MediaLibrary() {
  const { state, dispatch } = useProject();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [generatingTitleFor, setGeneratingTitleFor] = useState<string | null>(null);
  const [transcriptViewerOpen, setTranscriptViewerOpen] = useState(false);
  const [selectedItemForTranscript, setSelectedItemForTranscript] = useState<any>(null);

  const handleMediaClick = (mediaItemId: string, targetTrackId?: string) => {
    // Don't add to timeline if we're editing
    if (editingId) return;
    
    // Add clip to the specified track or the first track
    const mediaItem = state.mediaLibrary.find(item => item.id === mediaItemId);
    if (!mediaItem) return;

    // Use the specified track or default to the first track
    const trackId = targetTrackId || state.timeline.tracks[0]?.id;
    if (!trackId) return;

    const track = state.timeline.tracks.find(t => t.id === trackId);
    if (!track) return;

    const newClip = {
      id: crypto.randomUUID(),
      sourceId: mediaItemId,
      trackId: trackId,
      start: calculateEndPosition(track),
      duration: mediaItem.duration,
      trimIn: 0,
      trimOut: 0,  // trimOut is how much to trim FROM the end, not the end position
    };

    dispatch({
      type: 'ADD_CLIP',
      payload: {
        trackId: trackId,
        clip: newClip
      }
    });
  };

  const handleStartEdit = (e: React.MouseEvent, mediaItemId: string, currentName: string) => {
    e.stopPropagation();
    setEditingId(mediaItemId);
    setEditingName(currentName);
  };

  const handleSaveEdit = (mediaItemId: string) => {
    if (editingName.trim()) {
      dispatch({
        type: 'RENAME_MEDIA_ITEM',
        payload: {
          id: mediaItemId,
          displayName: editingName.trim()
        }
      });
    }
    setEditingId(null);
    setEditingName('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleKeyDown = (e: React.KeyboardEvent, mediaItemId: string) => {
    if (e.key === 'Enter') {
      handleSaveEdit(mediaItemId);
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  };

  const handleGenerateTitle = async (e: React.MouseEvent, item: any) => {
    e.stopPropagation();
    
    if (generatingTitleFor) return; // Already generating
    
    try {
      setGeneratingTitleFor(item.id);
      console.log('[AI] Generating title for:', item.name);

      // Load metadata if it's a recording
      let metadata: any = null;
      if (item.type === 'recording' && item.metadataPath) {
        try {
          const result = await window.electronAPI.fs.readFile(item.metadataPath);
          if (result.success && result.content) {
            metadata = JSON.parse(result.content);
          }
        } catch (err) {
          console.warn('[AI] Could not load metadata:', err);
        }
      }

      // Check if we have a transcript, if not, offer to transcribe
      let transcript = metadata?.transcript?.text;
      
      if (!transcript && item.type === 'recording') {
        // Transcribe the video first
        console.log('[AI] No transcript found, transcribing...');
        const transcriptResult = await window.electronAPI.transcription.transcribe(
          item.id,
          item.filePath,
          item.metadataPath
        );
        
        if (transcriptResult.success && transcriptResult.transcript) {
          transcript = transcriptResult.transcript.text;
          console.log('[AI] Transcription complete:', transcript.substring(0, 100) + '...');
        } else {
          console.warn('[AI] Transcription failed:', transcriptResult.error);
        }
      }

      // Create AI service (try Anthropic first, fallback to OpenAI)
      console.log('[AI] Checking for available API keys...');
      let aiService = await createAIService('anthropic');
      if (!aiService) {
        console.log('[AI] Anthropic not available, trying OpenAI...');
        aiService = await createAIService('openai');
      }
      
      if (!aiService) {
        console.log('[AI] ✗ No API keys found');
        alert('Please add an API key (Anthropic or OpenAI) in Settings to use AI features.');
        return;
      }
      
      console.log('[AI] ✓ AI service ready');

      // Generate title
      const generatedTitle = await aiService.generateSmartTitle({
        duration: item.duration,
        recordingType: item.type,
        transcript,
        keystrokes: metadata?.keystrokes,
        clicks: metadata?.clicks,
        currentName: getDisplayName(item)
      });

      console.log('[AI] Generated title:', generatedTitle);

      // Update the media item with the new title
      dispatch({
        type: 'RENAME_MEDIA_ITEM',
        payload: {
          id: item.id,
          displayName: generatedTitle
        }
      });

    } catch (error) {
      console.error('[AI] Title generation failed:', error);
      alert(`Failed to generate title: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setGeneratingTitleFor(null);
    }
  };

  const handleViewTranscript = async (e: React.MouseEvent, item: any) => {
    e.stopPropagation();
    
    // Check if transcript already exists
    let hasTranscript = false;
    if (item.metadataPath) {
      try {
        const result = await window.electronAPI.fs.readFile(item.metadataPath);
        if (result.success && result.content) {
          const metadata = JSON.parse(result.content);
          hasTranscript = !!metadata.transcript;
        }
      } catch (err) {
        console.warn('[Transcript] Could not check for existing transcript:', err);
      }
    }
    
    // If no transcript exists, offer to generate one
    if (!hasTranscript) {
      const shouldTranscribe = confirm(
        `No transcript found for "${item.displayName || item.name}".\n\n` +
        `Would you like to transcribe it now? This will use OpenAI Whisper API.\n\n` +
        `Cost: ~$0.006 per minute of audio (${Math.ceil(item.duration / 60)} min ≈ $${(Math.ceil(item.duration / 60) * 0.006).toFixed(3)})`
      );
      
      if (shouldTranscribe) {
        // Transcribe the video
        console.log('[Transcript] User requested transcription for:', item.name);
        setGeneratingTitleFor(item.id); // Reuse loading state
        
        try {
          const transcriptResult = await window.electronAPI.transcription.transcribe(
            item.id,
            item.filePath,
            item.metadataPath
          );
          
          if (transcriptResult.success && transcriptResult.transcript) {
            console.log('[Transcript] Transcription complete');
            // Now open the viewer
            setSelectedItemForTranscript(item);
            setTranscriptViewerOpen(true);
          } else {
            alert(`Transcription failed: ${transcriptResult.error || 'Unknown error'}`);
          }
        } catch (error) {
          console.error('[Transcript] Transcription failed:', error);
          alert(`Transcription failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
          setGeneratingTitleFor(null);
        }
        return;
      }
    }
    
    // Open viewer (either transcript exists or user declined to transcribe)
    setSelectedItemForTranscript(item);
    setTranscriptViewerOpen(true);
  };

  const getDisplayName = (item: any) => {
    return item.displayName || item.name;
  };

  return (
    <>
      <TranscriptViewer
        isOpen={transcriptViewerOpen}
        onClose={() => {
          setTranscriptViewerOpen(false);
          setSelectedItemForTranscript(null);
        }}
        mediaItem={selectedItemForTranscript}
      />
    <div className="library-content">
      {state.mediaLibrary.length === 0 ? (
        <div className="library-placeholder">
          <p>No recordings or imported files yet</p>
        </div>
      ) : (
        <div className="library-grid">
          {state.mediaLibrary.map(item => (
            <div 
              key={item.id} 
              className="media-item"
              title={editingId ? undefined : "Click to add to Track 1, Shift+Click for Track 2"}
            >
              <div 
                className="media-thumbnail"
                onClick={(e) => {
                  // Shift+click adds to track 2 if it exists, otherwise track 1
                  const targetTrack = e.shiftKey && state.timeline.tracks.length > 1 
                    ? state.timeline.tracks[1].id 
                    : state.timeline.tracks[0]?.id;
                  handleMediaClick(item.id, targetTrack);
                }}
              >
                {/* Placeholder for thumbnail */}
                <span>{item.type === 'imported' ? '📹' : '⏺'}</span>
              </div>
              <div className="media-info">
                {editingId === item.id ? (
                  <div className="media-name-edit">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, item.id)}
                      onBlur={() => handleSaveEdit(item.id)}
                      autoFocus
                      className="media-name-input"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                ) : (
                  <div className="media-name-row">
                    <div className="media-name" title={item.name}>
                      {getDisplayName(item)}
                    </div>
                    <div className="media-actions">
                      <button
                        className="media-transcript-btn"
                        onClick={(e) => handleViewTranscript(e, item)}
                        title="View Transcript"
                      >
                        📝
                      </button>
                      <button
                        className="media-ai-btn"
                        onClick={(e) => handleGenerateTitle(e, item)}
                        title="Generate AI Title"
                        disabled={generatingTitleFor === item.id}
                      >
                        {generatingTitleFor === item.id ? '⏳' : '✨'}
                      </button>
                      <button
                        className="media-edit-btn"
                        onClick={(e) => handleStartEdit(e, item.id, getDisplayName(item))}
                        title="Rename"
                      >
                        ✏️
                      </button>
                    </div>
                  </div>
                )}
                <div className="media-meta">
                  {formatDuration(item.duration)} • {item.resolution}
                </div>
                {state.timeline.tracks.length > 1 && (
                  <div className="media-track-hint">
                    Click: Track 1 • Shift+Click: Track 2
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
    </>
  );
}

// Calculate where to place a new clip (at the end of existing clips)
function calculateEndPosition(track: any): number {
  if (!track || !track.clips || track.clips.length === 0) return 0;
  
  const lastClip = track.clips.reduce((latest: any, clip: any) => {
    const clipEnd = clip.start + clip.duration;
    const latestEnd = latest.start + latest.duration;
    return clipEnd > latestEnd ? clip : latest;
  }, track.clips[0]);
  
  return lastClip.start + lastClip.duration;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

