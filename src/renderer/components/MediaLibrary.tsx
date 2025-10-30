import { useState } from 'react';
import { useProject } from '../store/ProjectContext';

export function MediaLibrary() {
  const { state, dispatch } = useProject();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');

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

  const getDisplayName = (item: any) => {
    return item.displayName || item.name;
  };

  return (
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
                    <button
                      className="media-edit-btn"
                      onClick={(e) => handleStartEdit(e, item.id, getDisplayName(item))}
                      title="Rename"
                    >
                      ✏️
                    </button>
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

