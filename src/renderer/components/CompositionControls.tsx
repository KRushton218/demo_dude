import { useProject } from '../store/ProjectContext';
import type { CompositionMode } from '../../shared/types';

/**
 * CompositionControls - UI for managing multi-track composition settings
 * 
 * Allows users to configure:
 * - Composition mode (side-by-side, PiP variants, single-track)
 * - PiP position (4 corners)
 * - PiP overlay size (10-50%)
 * 
 * These settings control both preview display and export output
 */
export function CompositionControls() {
  const { state, dispatch } = useProject();
  const { mode, pipPosition, pipSize } = state.composition;

  const updateMode = (newMode: CompositionMode) => {
    dispatch({
      type: 'UPDATE_COMPOSITION',
      payload: { ...state.composition, mode: newMode }
    });
  };

  const updatePipPosition = (position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right') => {
    dispatch({
      type: 'UPDATE_COMPOSITION',
      payload: { ...state.composition, pipPosition: position }
    });
  };

  const updatePipSize = (size: number) => {
    dispatch({
      type: 'UPDATE_COMPOSITION',
      payload: { ...state.composition, pipSize: size }
    });
  };

  const isPipMode = mode.startsWith('pip-');

  return (
    <div className="composition-controls">
      <div className="control-group">
        <label>Composition</label>
        <select 
          value={mode} 
          onChange={(e) => updateMode(e.target.value as CompositionMode)}
          className="composition-mode-select"
        >
          <option value="side-by-side">Side by Side</option>
          <option value="pip-track1-bg">PiP (Track 1 Background)</option>
          <option value="pip-track2-bg">PiP (Track 2 Background)</option>
          <option value="single-track">Single Track</option>
        </select>
      </div>

      {isPipMode && (
        <>
          <div className="control-group">
            <label>Position</label>
            <div className="pip-position-grid">
              <button
                className={`pip-pos-btn ${pipPosition === 'top-left' ? 'active' : ''}`}
                onClick={() => updatePipPosition('top-left')}
                title="Top Left"
              >
                ↖
              </button>
              <button
                className={`pip-pos-btn ${pipPosition === 'top-right' ? 'active' : ''}`}
                onClick={() => updatePipPosition('top-right')}
                title="Top Right"
              >
                ↗
              </button>
              <button
                className={`pip-pos-btn ${pipPosition === 'bottom-left' ? 'active' : ''}`}
                onClick={() => updatePipPosition('bottom-left')}
                title="Bottom Left"
              >
                ↙
              </button>
              <button
                className={`pip-pos-btn ${pipPosition === 'bottom-right' ? 'active' : ''}`}
                onClick={() => updatePipPosition('bottom-right')}
                title="Bottom Right"
              >
                ↘
              </button>
            </div>
          </div>

          <div className="control-group">
            <label>Overlay Size: {pipSize}%</label>
            <input
              type="range"
              min="10"
              max="35"
              step="5"
              value={pipSize}
              onChange={(e) => updatePipSize(Number(e.target.value))}
              className="pip-size-slider"
            />
          </div>
        </>
      )}
    </div>
  );
}

