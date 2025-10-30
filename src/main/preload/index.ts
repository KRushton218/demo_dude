import { contextBridge, ipcRenderer } from 'electron';
import { AIProvider } from '../../shared/types';

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // System
  ping: () => ipcRenderer.invoke('ping'),
  
  // Video import
  importVideo: () => ipcRenderer.invoke('import-video'),
  
  // API Key Management
  apiKey: {
    checkEncryption: () => ipcRenderer.invoke('api-key:check-encryption'),
    set: (provider: AIProvider, apiKey: string) => 
      ipcRenderer.invoke('api-key:set', provider, apiKey),
    get: (provider: AIProvider) => 
      ipcRenderer.invoke('api-key:get', provider),
    delete: (provider: AIProvider) => 
      ipcRenderer.invoke('api-key:delete', provider),
    has: (provider: AIProvider) => 
      ipcRenderer.invoke('api-key:has', provider),
    listProviders: () => 
      ipcRenderer.invoke('api-key:list-providers'),
  },
  
  // Export
  export: {
    chooseLocation: (fileName: string, format: string) => 
      ipcRenderer.invoke('export:choose-location', fileName, format),
    start: (exportConfig: any, progressCallback: (progress: any) => void) => {
      // Set up progress listener
      const listener = (_event: any, progress: any) => {
        progressCallback(progress);
      };
      ipcRenderer.on('export:progress', listener);
      
      // Start export and clean up listener when done
      return ipcRenderer.invoke('export:start', exportConfig).finally(() => {
        ipcRenderer.removeListener('export:progress', listener);
      });
    },
    cancel: () => ipcRenderer.invoke('export:cancel'),
  },
  
  // Recording
  recording: {
    getSources: () => ipcRenderer.invoke('recording:get-sources'),
    saveRecording: (data: any) => ipcRenderer.invoke('recording:save', data),
  },
  
  // Transcription
  transcription: {
    transcribe: (mediaItemId: string, videoPath: string, metadataPath?: string) =>
      ipcRenderer.invoke('transcription:transcribe', mediaItemId, videoPath, metadataPath),
  },
  
  // File System
  fs: {
    readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
  },
  
  // File operations (to be implemented)
  // openProject: (path: string) => ipcRenderer.invoke('open-project', path),
  // saveProject: (data: any) => ipcRenderer.invoke('save-project', data),
});

// Type definitions for TypeScript
declare global {
  interface Window {
    electronAPI: {
      ping: () => Promise<string>;
      importVideo: () => Promise<Array<{
        filePath: string;
        duration: number;
        resolution: string;
        frameRate: number;
        format: string;
      }> | null>;
      apiKey: {
        checkEncryption: () => Promise<boolean>;
        set: (provider: AIProvider, apiKey: string) => Promise<{ success: boolean; error?: string }>;
        get: (provider: AIProvider) => Promise<{ success: boolean; apiKey: string | null; error?: string }>;
        delete: (provider: AIProvider) => Promise<{ success: boolean; error?: string }>;
        has: (provider: AIProvider) => Promise<{ success: boolean; hasKey: boolean; error?: string }>;
        listProviders: () => Promise<{ success: boolean; providers: AIProvider[]; error?: string }>;
      };
      export: {
        chooseLocation: (fileName: string, format: string) => Promise<string | null>;
        start: (exportConfig: any, progressCallback: (progress: any) => void) => Promise<{ success: boolean; error?: string }>;
        cancel: () => Promise<{ success: boolean }>;
      };
      recording: {
        getSources: () => Promise<Array<{
          id: string;
          name: string;
          thumbnail: string;
          type: 'screen' | 'window';
        }>>;
        saveRecording: (data: any) => Promise<{
          success: boolean;
          mediaItem?: any;
          error?: string;
        }>;
      };
      transcription: {
        transcribe: (mediaItemId: string, videoPath: string, metadataPath?: string) => Promise<{
          success: boolean;
          transcript?: {
            text: string;
            language?: string;
            duration?: number;
            segments?: Array<{
              start: number;
              end: number;
              text: string;
            }>;
          };
          error?: string;
        }>;
      };
      fs: {
        readFile: (filePath: string) => Promise<{
          success: boolean;
          content?: string;
          error?: string;
        }>;
      };
      // Add types for other methods as they're implemented
    };
  }
}

