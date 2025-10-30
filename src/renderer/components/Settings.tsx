import React, { useState, useEffect } from 'react';
import { AIProvider } from '../../shared/types';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ProviderKeyState {
  hasKey: boolean;
  isRevealed: boolean;
  value: string;
  isSaving: boolean;
}

export const Settings: React.FC<SettingsProps> = ({ isOpen, onClose }) => {
  const [anthropicState, setAnthropicState] = useState<ProviderKeyState>({
    hasKey: false,
    isRevealed: false,
    value: '',
    isSaving: false,
  });
  
  const [openaiState, setOpenaiState] = useState<ProviderKeyState>({
    hasKey: false,
    isRevealed: false,
    value: '',
    isSaving: false,
  });

  const [encryptionAvailable, setEncryptionAvailable] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check encryption availability and load existing keys
  useEffect(() => {
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  const loadSettings = async () => {
    try {
      // Check if encryption is available
      const isAvailable = await window.electronAPI.apiKey.checkEncryption();
      setEncryptionAvailable(isAvailable);

      if (!isAvailable) {
        setError('Secure storage is not available on this system. API keys cannot be stored.');
        return;
      }

      // Check which providers have stored keys
      const anthropicResult = await window.electronAPI.apiKey.has('anthropic');
      const openaiResult = await window.electronAPI.apiKey.has('openai');

      setAnthropicState(prev => ({ ...prev, hasKey: anthropicResult.hasKey }));
      setOpenaiState(prev => ({ ...prev, hasKey: openaiResult.hasKey }));
    } catch (err) {
      console.error('Failed to load settings:', err);
      setError('Failed to load settings. Please try again.');
    }
  };

  const handleSaveKey = async (provider: AIProvider, value: string) => {
    const setState = provider === 'anthropic' ? setAnthropicState : setOpenaiState;
    
    try {
      setState(prev => ({ ...prev, isSaving: true }));
      setError(null);

      const result = await window.electronAPI.apiKey.set(provider, value);
      
      if (result.success) {
        setState(prev => ({ 
          ...prev, 
          hasKey: true, 
          isRevealed: false,
          value: '',
          isSaving: false 
        }));
      } else {
        throw new Error(result.error || 'Failed to save API key');
      }
    } catch (err) {
      console.error(`Failed to save ${provider} API key:`, err);
      setError(`Failed to save ${provider} API key: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setState(prev => ({ ...prev, isSaving: false }));
    }
  };

  const handleDeleteKey = async (provider: AIProvider) => {
    const setState = provider === 'anthropic' ? setAnthropicState : setOpenaiState;
    
    try {
      const confirmed = confirm(`Are you sure you want to delete your ${provider} API key?`);
      if (!confirmed) return;

      const result = await window.electronAPI.apiKey.delete(provider);
      
      if (result.success) {
        setState(prev => ({ 
          ...prev, 
          hasKey: false, 
          isRevealed: false,
          value: '' 
        }));
      } else {
        throw new Error(result.error || 'Failed to delete API key');
      }
    } catch (err) {
      console.error(`Failed to delete ${provider} API key:`, err);
      setError(`Failed to delete ${provider} API key: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  const handleRevealKey = async (provider: AIProvider) => {
    const setState = provider === 'anthropic' ? setAnthropicState : setOpenaiState;
    
    try {
      const result = await window.electronAPI.apiKey.get(provider);
      
      if (result.success && result.apiKey) {
        setState(prev => ({ 
          ...prev, 
          isRevealed: true,
          value: result.apiKey || ''
        }));
      } else {
        throw new Error(result.error || 'Failed to retrieve API key');
      }
    } catch (err) {
      console.error(`Failed to reveal ${provider} API key:`, err);
      setError(`Failed to reveal ${provider} API key: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  const renderProviderSection = (
    provider: AIProvider,
    displayName: string,
    state: ProviderKeyState,
    setState: React.Dispatch<React.SetStateAction<ProviderKeyState>>,
    helpText: string
  ) => {
    return (
      <div className="settings-provider-section">
        <div className="settings-provider-header">
          <h3>{displayName}</h3>
          <span className={`settings-key-status ${state.hasKey ? 'has-key' : 'no-key'}`}>
            {state.hasKey ? '✓ Configured' : 'Not configured'}
          </span>
        </div>
        
        <p className="settings-help-text">{helpText}</p>
        
        {!state.hasKey || state.isRevealed ? (
          <div className="settings-input-group">
            <input
              type={state.isRevealed ? 'text' : 'password'}
              placeholder={`Enter your ${displayName} API key`}
              value={state.value}
              onChange={(e) => setState(prev => ({ ...prev, value: e.target.value }))}
              disabled={state.isSaving}
              className="settings-input"
            />
            <button
              onClick={() => handleSaveKey(provider, state.value)}
              disabled={!state.value.trim() || state.isSaving}
              className="settings-button primary"
            >
              {state.isSaving ? 'Saving...' : state.hasKey ? 'Update Key' : 'Save Key'}
            </button>
          </div>
        ) : null}
        
        {state.hasKey && !state.isRevealed ? (
          <div className="settings-key-actions">
            <button
              onClick={() => handleRevealKey(provider)}
              className="settings-button secondary"
            >
              Reveal Key
            </button>
            <button
              onClick={() => handleDeleteKey(provider)}
              className="settings-button danger"
            >
              Delete Key
            </button>
          </div>
        ) : null}
        
        {state.isRevealed ? (
          <button
            onClick={() => setState(prev => ({ ...prev, isRevealed: false, value: '' }))}
            className="settings-button secondary"
          >
            Hide Key
          </button>
        ) : null}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>Settings</h2>
          <button onClick={onClose} className="settings-close-button">×</button>
        </div>
        
        <div className="settings-content">
          <div className="settings-section">
            <h2>AI Services</h2>
            <p className="settings-section-description">
              Configure your API keys for AI-powered features. Keys are encrypted and stored securely on your device.
            </p>
            
            {error && (
              <div className="settings-error">
                {error}
              </div>
            )}
            
            {!encryptionAvailable && (
              <div className="settings-warning">
                ⚠️ Secure storage is not available on this system. API keys cannot be stored safely.
              </div>
            )}
            
            {encryptionAvailable && (
              <>
                {renderProviderSection(
                  'anthropic',
                  'Anthropic Claude',
                  anthropicState,
                  setAnthropicState,
                  'Get your API key from https://console.anthropic.com/'
                )}
                
                {renderProviderSection(
                  'openai',
                  'OpenAI',
                  openaiState,
                  setOpenaiState,
                  'Get your API key from https://platform.openai.com/api-keys'
                )}
              </>
            )}
          </div>
          
          <div className="settings-section">
            <h3>Security Information</h3>
            <ul className="settings-security-info">
              <li>✓ API keys are encrypted using your system's secure storage (Keychain on macOS)</li>
              <li>✓ Keys are never sent over the network except when making API calls</li>
              <li>✓ You can delete your keys at any time</li>
              <li>✓ Keys are stored locally on your device only</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

