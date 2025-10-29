"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("electronAPI", {
  // System
  ping: () => electron.ipcRenderer.invoke("ping"),
  // Video import
  importVideo: () => electron.ipcRenderer.invoke("import-video")
  // File operations (to be implemented)
  // openProject: (path: string) => ipcRenderer.invoke('open-project', path),
  // saveProject: (data: any) => ipcRenderer.invoke('save-project', data),
  // Recording (to be implemented)
  // startRecording: (options: any) => ipcRenderer.invoke('start-recording', options),
  // stopRecording: () => ipcRenderer.invoke('stop-recording'),
  // Export (to be implemented)
  // exportVideo: (options: any) => ipcRenderer.invoke('export-video', options),
});
