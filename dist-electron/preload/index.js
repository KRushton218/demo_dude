"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("electronAPI", {
  // System
  ping: () => electron.ipcRenderer.invoke("ping"),
  // Video import
  importVideo: () => electron.ipcRenderer.invoke("import-video"),
  // API Key Management
  apiKey: {
    checkEncryption: () => electron.ipcRenderer.invoke("api-key:check-encryption"),
    set: (provider, apiKey) => electron.ipcRenderer.invoke("api-key:set", provider, apiKey),
    get: (provider) => electron.ipcRenderer.invoke("api-key:get", provider),
    delete: (provider) => electron.ipcRenderer.invoke("api-key:delete", provider),
    has: (provider) => electron.ipcRenderer.invoke("api-key:has", provider),
    listProviders: () => electron.ipcRenderer.invoke("api-key:list-providers")
  },
  // Export
  export: {
    chooseLocation: (fileName, format) => electron.ipcRenderer.invoke("export:choose-location", fileName, format),
    start: (exportConfig, progressCallback) => {
      const listener = (_event, progress) => {
        progressCallback(progress);
      };
      electron.ipcRenderer.on("export:progress", listener);
      return electron.ipcRenderer.invoke("export:start", exportConfig).finally(() => {
        electron.ipcRenderer.removeListener("export:progress", listener);
      });
    },
    cancel: () => electron.ipcRenderer.invoke("export:cancel")
  },
  // Recording
  recording: {
    getSources: () => electron.ipcRenderer.invoke("recording:get-sources"),
    saveRecording: (data) => electron.ipcRenderer.invoke("recording:save", data)
  },
  // Transcription
  transcription: {
    transcribe: (mediaItemId, videoPath, metadataPath) => electron.ipcRenderer.invoke("transcription:transcribe", mediaItemId, videoPath, metadataPath)
  },
  // File System
  fs: {
    readFile: (filePath) => electron.ipcRenderer.invoke("fs:readFile", filePath)
  }
  // File operations (to be implemented)
  // openProject: (path: string) => ipcRenderer.invoke('open-project', path),
  // saveProject: (data: any) => ipcRenderer.invoke('save-project', data),
});
