import { createContext, useReducer, useContext, ReactNode } from 'react';
import type { ProjectState, MediaItem, TimelineClip, CompositionSettings } from '../../shared/types';

type Action =
  | { type: 'ADD_MEDIA_ITEM'; payload: MediaItem }
  | { type: 'REMOVE_MEDIA_ITEM'; payload: string }  // id
  | { type: 'RENAME_MEDIA_ITEM'; payload: { id: string; displayName: string } }
  | { type: 'ADD_CLIP'; payload: { trackId: string; clip: TimelineClip } }
  | { type: 'REMOVE_CLIP'; payload: { trackId: string; clipId: string } }
  | { type: 'UPDATE_CLIP'; payload: { trackId: string; clip: TimelineClip } }
  | { type: 'ADD_TRACK'; payload?: { id?: string; type?: 'video' } }
  | { type: 'REMOVE_TRACK'; payload: string }  // trackId
  | { type: 'UPDATE_COMPOSITION'; payload: CompositionSettings }  // Update composition settings
  | { type: 'LOAD_PROJECT'; payload: ProjectState };

const initialState: ProjectState = {
  mediaLibrary: [],
  timeline: {
    tracks: [
      { id: 'track-1', type: 'video', clips: [] },
      { id: 'track-2', type: 'video', clips: [] }
    ]
  },
  composition: {
    mode: 'side-by-side',  // Default to side-by-side layout
    pipPosition: 'bottom-right',
    pipSize: 25
  }
};

function projectReducer(state: ProjectState, action: Action): ProjectState {
  switch (action.type) {
    case 'ADD_MEDIA_ITEM':
      return {
        ...state,
        mediaLibrary: [...state.mediaLibrary, action.payload]
      };
    
    case 'REMOVE_MEDIA_ITEM':
      return {
        ...state,
        mediaLibrary: state.mediaLibrary.filter(item => item.id !== action.payload)
      };
    
    case 'RENAME_MEDIA_ITEM':
      return {
        ...state,
        mediaLibrary: state.mediaLibrary.map(item =>
          item.id === action.payload.id
            ? { ...item, displayName: action.payload.displayName }
            : item
        )
      };
    
    case 'ADD_CLIP': {
      const tracks = state.timeline.tracks.map(track =>
        track.id === action.payload.trackId
          ? { ...track, clips: [...track.clips, action.payload.clip] }
          : track
      );
      return { ...state, timeline: { tracks } };
    }
    
    case 'REMOVE_CLIP': {
      const tracks = state.timeline.tracks.map(track =>
        track.id === action.payload.trackId
          ? { ...track, clips: track.clips.filter(clip => clip.id !== action.payload.clipId) }
          : track
      );
      return { ...state, timeline: { tracks } };
    }
    
    case 'UPDATE_CLIP': {
      const tracks = state.timeline.tracks.map(track =>
        track.id === action.payload.trackId
          ? { 
              ...track, 
              clips: track.clips.map(clip => 
                clip.id === action.payload.clip.id ? action.payload.clip : clip
              )
            }
          : track
      );
      return { ...state, timeline: { tracks } };
    }
    
    case 'ADD_TRACK': {
      const newTrackId = action.payload?.id || `track-${state.timeline.tracks.length + 1}`;
      const newTrack = {
        id: newTrackId,
        type: action.payload?.type || 'video' as const,
        clips: []
      };
      return {
        ...state,
        timeline: {
          tracks: [...state.timeline.tracks, newTrack]
        }
      };
    }
    
    case 'REMOVE_TRACK': {
      // Don't allow removing the last track
      if (state.timeline.tracks.length <= 1) {
        return state;
      }
      return {
        ...state,
        timeline: {
          tracks: state.timeline.tracks.filter(track => track.id !== action.payload)
        }
      };
    }
    
    case 'UPDATE_COMPOSITION': {
      return {
        ...state,
        composition: action.payload
      };
    }
    
    case 'LOAD_PROJECT':
      return action.payload;
    
    default:
      return state;
  }
}

export const ProjectContext = createContext<{
  state: ProjectState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(projectReducer, initialState);
  return (
    <ProjectContext.Provider value={{ state, dispatch }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject must be used within ProjectProvider');
  return context;
}

