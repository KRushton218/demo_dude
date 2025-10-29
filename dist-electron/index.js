"use strict";
const electron = require("electron");
const path = require("path");
const promises = require("fs/promises");
const fs = require("fs");
const ffmpeg = require("fluent-ffmpeg");
const ffmpegPath = require("@ffmpeg-installer/ffmpeg");
const os = require("os");
let mainWindow = null;
function createWindow() {
  mainWindow = new electron.BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload/index.js")
    },
    show: false,
    // Don't show until ready
    backgroundColor: "#1a1a1a"
  });
  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}
function getMimeType(filePath) {
  const ext = filePath.split(".").pop()?.toLowerCase();
  const mimeTypes = {
    "mp4": "video/mp4",
    "mov": "video/mp4",
    // Use video/mp4 for better Chromium compatibility
    "webm": "video/webm",
    "avi": "video/x-msvideo",
    "mkv": "video/x-matroska"
  };
  return mimeTypes[ext || ""] || "video/mp4";
}
electron.app.whenReady().then(() => {
  electron.protocol.handle("media", async (request) => {
    try {
      const filePath = decodeURIComponent(request.url.replace("media://", ""));
      console.log("[Media Protocol] Loading file:", filePath);
      const fileStats = await promises.stat(filePath);
      const fileSize = fileStats.size;
      const rangeHeader = request.headers.get("range");
      if (rangeHeader) {
        const parts = rangeHeader.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunkSize = end - start + 1;
        console.log(`[Media Protocol] Range request: ${start}-${end}/${fileSize}`);
        const fileHandle = await promises.readFile(filePath);
        const chunk = fileHandle.slice(start, end + 1);
        return new Response(chunk, {
          status: 206,
          // Partial Content
          headers: {
            "Content-Type": getMimeType(filePath),
            "Content-Length": chunkSize.toString(),
            "Content-Range": `bytes ${start}-${end}/${fileSize}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache"
          }
        });
      } else {
        console.log(`[Media Protocol] Full file request: ${fileSize} bytes`);
        const fileData = await promises.readFile(filePath);
        return new Response(fileData, {
          status: 200,
          headers: {
            "Content-Type": getMimeType(filePath),
            "Content-Length": fileSize.toString(),
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache"
          }
        });
      }
    } catch (error) {
      console.error("[Media Protocol] Error loading file:", error);
      return new Response("File not found", { status: 404 });
    }
  });
  createWindow();
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
ffmpeg.setFfmpegPath(ffmpegPath.path);
electron.ipcMain.handle("ping", () => {
  return "pong";
});
electron.ipcMain.handle("import-video", async () => {
  const result = await electron.dialog.showOpenDialog({
    properties: ["openFile", "multiSelections"],
    filters: [
      { name: "Videos", extensions: ["mp4", "mov", "webm", "avi", "mkv"] }
    ]
  });
  if (result.canceled) return null;
  const filesWithMetadata = await Promise.all(
    result.filePaths.map(async (originalFilePath) => {
      let filePath = originalFilePath;
      if (originalFilePath.toLowerCase().endsWith(".mov")) {
        console.log("[Import] MOV file detected, optimizing for web playback...");
        filePath = await optimizeMOVForWeb(originalFilePath);
      }
      const metadata = await extractVideoMetadata(filePath);
      return {
        filePath,
        ...metadata
      };
    })
  );
  return filesWithMetadata;
});
async function optimizeMOVForWeb(inputPath) {
  return new Promise((resolve, reject) => {
    const optimizedDir = path.join(os.homedir(), "DemoDude", "OptimizedMedia");
    if (!fs.existsSync(optimizedDir)) {
      promises.mkdir(optimizedDir, { recursive: true }).catch(reject);
    }
    const fileName = path.basename(inputPath, path.extname(inputPath));
    const outputPath = path.join(optimizedDir, `${fileName}_optimized.mp4`);
    if (fs.existsSync(outputPath)) {
      console.log("[MOV Optimizer] Using cached optimized file:", outputPath);
      resolve(outputPath);
      return;
    }
    console.log("[MOV Optimizer] Optimizing MOV file for web playback...");
    console.log("[MOV Optimizer] Input:", inputPath);
    console.log("[MOV Optimizer] Output:", outputPath);
    ffmpeg(inputPath).outputOptions([
      "-c copy",
      // Copy streams without re-encoding (fast!)
      "-movflags faststart"
      // Move metadata to beginning for streaming
    ]).output(outputPath).on("start", (cmd) => {
      console.log("[MOV Optimizer] FFmpeg command:", cmd);
    }).on("progress", (progress) => {
      if (progress.percent) {
        console.log(`[MOV Optimizer] Progress: ${Math.round(progress.percent)}%`);
      }
    }).on("end", () => {
      console.log("[MOV Optimizer] Optimization complete!");
      resolve(outputPath);
    }).on("error", (err) => {
      console.error("[MOV Optimizer] Error:", err.message);
      resolve(inputPath);
    }).run();
  });
}
async function extractVideoMetadata(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      const videoStream = metadata.streams.find((s) => s.codec_type === "video");
      if (!videoStream) return reject(new Error("No video stream found"));
      let frameRate = 30;
      if (videoStream.r_frame_rate) {
        const [num, den] = videoStream.r_frame_rate.split("/").map(Number);
        frameRate = Math.round(num / den);
      }
      resolve({
        duration: metadata.format.duration || 0,
        resolution: `${videoStream.width}x${videoStream.height}`,
        frameRate,
        format: path.join(filePath).split(".").pop() || "unknown"
      });
    });
  });
}
