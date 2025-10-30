import { app, BrowserWindow, ipcMain, dialog, protocol } from 'electron';
import { join, basename, extname } from 'path';
import { readFile, stat, mkdir, writeFile, readdir } from 'fs/promises';
import { existsSync } from 'fs';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from '@ffmpeg-installer/ffmpeg';
import { homedir } from 'os';
import { SecureStorageService } from './services/secureStorage';
import { AIProvider } from '../shared/types';
import { randomUUID } from 'crypto';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(__dirname, 'preload/index.js'),
    },
    show: false, // Don't show until ready
    backgroundColor: '#1a1a1a',
  });

  // Show window when ready to avoid visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Load the app
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    // Open DevTools in development
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Helper function to get MIME type based on file extension
function getMimeType(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    'mp4': 'video/mp4',
    'mov': 'video/mp4', // Use video/mp4 for better Chromium compatibility
    'webm': 'video/webm',
    'avi': 'video/x-msvideo',
    'mkv': 'video/x-matroska',
  };
  return mimeTypes[ext || ''] || 'video/mp4';
}

// App lifecycle events
app.whenReady().then(() => {
  // Register custom protocol to serve local video files with proper streaming support
  protocol.handle('media', async (request) => {
    try {
      const filePath = decodeURIComponent(request.url.replace('media://', ''));
      console.log('[Media Protocol] Loading file:', filePath);
      
      // Get file stats for Content-Length
      const fileStats = await stat(filePath);
      const fileSize = fileStats.size;
      
      // Parse Range header if present (for video seeking)
      const rangeHeader = request.headers.get('range');
      
      if (rangeHeader) {
        // Handle range request for video seeking
        const parts = rangeHeader.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunkSize = (end - start) + 1;
        
        console.log(`[Media Protocol] Range request: ${start}-${end}/${fileSize}`);
        
        // Read the requested chunk
        const fileHandle = await readFile(filePath);
        const chunk = fileHandle.slice(start, end + 1);
        
        return new Response(chunk, {
          status: 206, // Partial Content
          headers: {
            'Content-Type': getMimeType(filePath),
            'Content-Length': chunkSize.toString(),
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-cache',
          },
        });
      } else {
        // Handle full file request
        console.log(`[Media Protocol] Full file request: ${fileSize} bytes`);
        const fileData = await readFile(filePath);
        
        return new Response(fileData, {
          status: 200,
          headers: {
            'Content-Type': getMimeType(filePath),
            'Content-Length': fileSize.toString(),
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-cache',
          },
        });
      }
    } catch (error) {
      console.error('[Media Protocol] Error loading file:', error);
      return new Response('File not found', { status: 404 });
    }
  });

  createWindow();

  app.on('activate', () => {
    // On macOS, re-create window when dock icon is clicked and no windows open
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // On macOS, apps typically stay active until user quits explicitly
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Set FFmpeg path - different for dev vs production
const ffmpegBinaryPath = app.isPackaged
  ? join(process.resourcesPath, 'ffmpeg')
  : ffmpegPath.path;

console.log('[FFmpeg] Setting FFmpeg path:', ffmpegBinaryPath);
ffmpeg.setFfmpegPath(ffmpegBinaryPath);

// IPC Handlers
ipcMain.handle('ping', () => {
  return 'pong';
});

// Video import handler
ipcMain.handle('import-video', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Videos', extensions: ['mp4', 'mov', 'webm', 'avi', 'mkv'] }
    ]
  });

  if (result.canceled) return null;

  // Process each file: optimize MOV files and extract metadata
  const filesWithMetadata = await Promise.all(
    result.filePaths.map(async (originalFilePath) => {
      let filePath = originalFilePath;
      
      // Optimize MOV files for web playback
      if (originalFilePath.toLowerCase().endsWith('.mov')) {
        console.log('[Import] MOV file detected, optimizing for web playback...');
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

// Screen capture source enumeration
ipcMain.handle('recording:get-sources', async () => {
  try {
    const { desktopCapturer } = require('electron');
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 150, height: 150 }
    });
    
    return sources.map((source: any) => ({
      id: source.id,
      name: source.name,
      thumbnail: source.thumbnail.toDataURL(),
      type: source.id.startsWith('screen') ? 'screen' : 'window'
    }));
  } catch (error) {
    console.error('[Recording] Failed to get sources:', error);
    return [];
  }
});

// Recording save handler
ipcMain.handle('recording:save', async (_event, { videoBlob, metadata }) => {
  try {
    console.log('[Recording] Saving recording...', {
      blobSize: videoBlob.byteLength,
      metadataDuration: metadata.duration
    });
    
    // Create recordings directory
    const recordingsDir = join(homedir(), 'DemoDude', 'Recordings');
    if (!existsSync(recordingsDir)) {
      await mkdir(recordingsDir, { recursive: true });
    }

    // Generate sequential "Take N" name
    const existingFiles = await readdir(recordingsDir);
    const takeNumbers = existingFiles
      .filter(f => f.startsWith('Take-'))
      .map(f => {
        const match = f.match(/Take-(\d+)/);
        return match ? parseInt(match[1]) : 0;
      });
    const nextTakeNumber = takeNumbers.length > 0 ? Math.max(...takeNumbers) + 1 : 1;
    const takeName = `Take-${nextTakeNumber}`;
    
    console.log('[Recording] Generated name:', takeName);
    
    // Save video file
    const videoPath = join(recordingsDir, `${takeName}.webm`);
    const buffer = Buffer.from(videoBlob);
    await writeFile(videoPath, buffer);
    
    console.log('[Recording] Video file saved:', videoPath);
    
    // Save metadata
    const metadataPath = join(recordingsDir, `${takeName}.metadata.json`);
    await writeFile(metadataPath, JSON.stringify(metadata, null, 2));
    
    console.log('[Recording] Metadata saved:', metadataPath);
    
    // Extract video metadata using FFmpeg
    let videoMetadata;
    try {
      videoMetadata = await extractVideoMetadata(videoPath);
      console.log('[Recording] FFmpeg metadata extracted:', videoMetadata);
    } catch (error) {
      console.warn('[Recording] FFmpeg metadata extraction failed, using timer duration:', error);
      // Fallback to metadata duration from timer if FFmpeg fails
      videoMetadata = {
        duration: metadata.duration,
        resolution: '1920x1080', // Default assumption
        frameRate: 30,
        format: 'webm'
      };
    }
    
    // Use metadata duration if FFmpeg returns invalid duration
    const finalDuration = (videoMetadata.duration && videoMetadata.duration > 0) 
      ? videoMetadata.duration 
      : metadata.duration;
    
    console.log('[Recording] Final duration:', finalDuration, 'seconds');
    
    // Return media item for library
    const mediaItem = {
      id: randomUUID(),
      type: 'recording' as const,
      name: takeName,
      filePath: videoPath,
      metadataPath: metadataPath,
      duration: finalDuration,
      resolution: videoMetadata.resolution,
      frameRate: videoMetadata.frameRate,
      timestamp: new Date().toISOString()
    };
    
    console.log('[Recording] Media item created:', mediaItem);
    
    return {
      success: true,
      mediaItem
    };
  } catch (error) {
    console.error('[Recording] Failed to save recording:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
});

// Helper function to optimize MOV files for web playback
async function optimizeMOVForWeb(inputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Create optimized files directory
    const optimizedDir = join(homedir(), 'DemoDude', 'OptimizedMedia');
    if (!existsSync(optimizedDir)) {
      mkdir(optimizedDir, { recursive: true }).catch(reject);
    }

    // Generate output filename
    const fileName = basename(inputPath, extname(inputPath));
    const outputPath = join(optimizedDir, `${fileName}_optimized.mp4`);

    // Check if already optimized
    if (existsSync(outputPath)) {
      console.log('[MOV Optimizer] Using cached optimized file:', outputPath);
      resolve(outputPath);
      return;
    }

    console.log('[MOV Optimizer] Optimizing MOV file for web playback...');
    console.log('[MOV Optimizer] Input:', inputPath);
    console.log('[MOV Optimizer] Output:', outputPath);

    // Use FFmpeg to re-wrap with faststart (moves moov atom to beginning)
    ffmpeg(inputPath)
      .outputOptions([
        '-c copy',           // Copy streams without re-encoding (fast!)
        '-movflags faststart' // Move metadata to beginning for streaming
      ])
      .output(outputPath)
      .on('start', (cmd) => {
        console.log('[MOV Optimizer] FFmpeg command:', cmd);
      })
      .on('progress', (progress) => {
        if (progress.percent) {
          console.log(`[MOV Optimizer] Progress: ${Math.round(progress.percent)}%`);
        }
      })
      .on('end', () => {
        console.log('[MOV Optimizer] Optimization complete!');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('[MOV Optimizer] Error:', err.message);
        // If optimization fails, return original file
        resolve(inputPath);
      })
      .run();
  });
}

// Helper function to extract video metadata using FFmpeg
async function extractVideoMetadata(filePath: string): Promise<{
  duration: number;
  resolution: string;
  frameRate: number;
  format: string;
}> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        console.error('[FFmpeg] Probe error:', err);
        return reject(err);
      }
      
      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      if (!videoStream) return reject(new Error('No video stream found'));
      
      console.log('[FFmpeg] Raw video stream data:', {
        r_frame_rate: videoStream.r_frame_rate,
        avg_frame_rate: videoStream.avg_frame_rate,
        width: videoStream.width,
        height: videoStream.height,
        duration: metadata.format.duration
      });
      
      // Parse frame rate (comes as string like "30/1")
      let frameRate = 30; // Default fallback
      if (videoStream.r_frame_rate) {
        const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
        if (den && den > 0) {
          frameRate = Math.round(num / den);
        }
      }
      // Try avg_frame_rate if r_frame_rate didn't work
      if (frameRate === 0 && videoStream.avg_frame_rate) {
        const [num, den] = videoStream.avg_frame_rate.split('/').map(Number);
        if (den && den > 0) {
          frameRate = Math.round(num / den);
        }
      }
      
      // Clamp to reasonable values
      if (frameRate < 1 || frameRate > 120) {
        console.warn('[FFmpeg] Unusual frame rate detected:', frameRate, 'using default 30');
        frameRate = 30;
      }
      
      console.log('[FFmpeg] Parsed frame rate:', frameRate);
      
      resolve({
        duration: metadata.format.duration || 0,
        resolution: `${videoStream.width}x${videoStream.height}`,
        frameRate,
        format: join(filePath).split('.').pop() || 'unknown'
      });
    });
  });
}

// API Key Management IPC Handlers
ipcMain.handle('api-key:check-encryption', async () => {
  return SecureStorageService.isEncryptionAvailable();
});

ipcMain.handle('api-key:set', async (_event, provider: AIProvider, apiKey: string) => {
  try {
    await SecureStorageService.setAPIKey(provider, apiKey);
    return { success: true };
  } catch (error) {
    console.error('[IPC] Failed to set API key:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
});

ipcMain.handle('api-key:get', async (_event, provider: AIProvider) => {
  try {
    const apiKey = await SecureStorageService.getAPIKey(provider);
    return { success: true, apiKey };
  } catch (error) {
    console.error('[IPC] Failed to get API key:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error',
      apiKey: null
    };
  }
});

ipcMain.handle('api-key:delete', async (_event, provider: AIProvider) => {
  try {
    await SecureStorageService.deleteAPIKey(provider);
    return { success: true };
  } catch (error) {
    console.error('[IPC] Failed to delete API key:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
});

ipcMain.handle('api-key:has', async (_event, provider: AIProvider) => {
  try {
    const hasKey = await SecureStorageService.hasAPIKey(provider);
    return { success: true, hasKey };
  } catch (error) {
    console.error('[IPC] Failed to check API key:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error',
      hasKey: false
    };
  }
});

ipcMain.handle('api-key:list-providers', async () => {
  try {
    const providers = await SecureStorageService.listProviders();
    return { success: true, providers };
  } catch (error) {
    console.error('[IPC] Failed to list providers:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error',
      providers: []
    };
  }
});

// File System IPC Handlers
ipcMain.handle('fs:readFile', async (_event, filePath: string) => {
  try {
    const content = await readFile(filePath, 'utf-8');
    return { success: true, content };
  } catch (error) {
    console.error('[IPC] Failed to read file:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to read file'
    };
  }
});

// Transcription IPC Handlers
ipcMain.handle('transcription:transcribe', async (_event, _mediaItemId: string, videoPath: string, metadataPath?: string) => {
  try {
    console.log('[IPC] Transcription requested for:', videoPath);
    
    // Debug: Check if OpenAI key exists
    const hasKey = await SecureStorageService.hasAPIKey('openai');
    console.log('[IPC] OpenAI API key exists:', hasKey);
    
    if (!hasKey) {
      return {
        success: false,
        error: 'OpenAI API key not found. Please add it in Settings.'
      };
    }
    
    // Get the API key directly
    const apiKey = await SecureStorageService.getAPIKey('openai');
    console.log('[IPC] Retrieved API key:', apiKey ? 'Yes (length: ' + apiKey.length + ')' : 'No');
    
    if (!apiKey) {
      return {
        success: false,
        error: 'Failed to retrieve OpenAI API key from secure storage.'
      };
    }

    // Import the transcription service
    const { TranscriptionService } = await import('./services/transcriptionService');
    
    // Create service with the API key directly
    const service = new TranscriptionService(apiKey);
    
    console.log('[IPC] Transcription service created successfully');

    // Transcribe the video
    const transcript = await service.transcribeVideo(videoPath);

    // Save transcript to metadata file
    if (metadataPath) {
      if (existsSync(metadataPath)) {
        // Update existing metadata file
        await service.saveTranscript(metadataPath, transcript);
      } else {
        // Create new metadata file for imported videos
        const newMetadata = {
          duration: transcript.duration || 0,
          clicks: [],
          keystrokes: [],
          transcript: transcript
        };
        await writeFile(metadataPath, JSON.stringify(newMetadata, null, 2));
        console.log('[IPC] Created new metadata file with transcript');
      }
    } else {
      // No metadata path provided (imported video without one)
      // Create metadata file next to the video
      const videoDir = videoPath.substring(0, videoPath.lastIndexOf('/'));
      const videoName = videoPath.substring(videoPath.lastIndexOf('/') + 1, videoPath.lastIndexOf('.'));
      const newMetadataPath = join(videoDir, `${videoName}.metadata.json`);
      
      const newMetadata = {
        duration: transcript.duration || 0,
        clicks: [],
        keystrokes: [],
        transcript: transcript
      };
      await writeFile(newMetadataPath, JSON.stringify(newMetadata, null, 2));
      console.log('[IPC] Created metadata file at:', newMetadataPath);
    }

    console.log('[IPC] Transcription complete:', {
      textLength: transcript.text.length,
      language: transcript.language
    });

    return {
      success: true,
      transcript
    };
  } catch (error) {
    console.error('[IPC] Transcription failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Transcription failed'
    };
  }
});

// Export IPC Handlers
ipcMain.handle('export:choose-location', async (_event, fileName: string, format: string) => {
  try {
    const result = await dialog.showSaveDialog({
      defaultPath: `${fileName}.${format}`,
      filters: [
        { name: 'Video Files', extensions: [format] }
      ]
    });

    if (result.canceled) return null;
    return result.filePath;
  } catch (error) {
    console.error('[Export] Failed to choose location:', error);
    return null;
  }
});

ipcMain.handle('export:start', async (event, exportConfig: any) => {
  try {
    console.log('========================================');
    console.log('[Export] 🎬 STARTING EXPORT');
    console.log('[Export] Output path:', exportConfig.outputPath);
    console.log('[Export] Resolution:', exportConfig.resolution);
    console.log('[Export] Format:', exportConfig.format);
    console.log('[Export] Composition mode:', exportConfig.composition?.mode);
    console.log('[Export] Timeline tracks:', exportConfig.timeline?.tracks?.length);
    console.log('========================================');
    
    const { outputPath, resolution, format, timeline, composition, mediaLibrary } = exportConfig;
    
    // Validate inputs
    if (!timeline.tracks || timeline.tracks.length === 0) {
      console.error('[Export] ❌ Timeline is empty');
      return { success: false, error: 'Timeline is empty' };
    }

    // Get tracks with clips
    const tracksWithClips = timeline.tracks.filter((track: any) => track.clips.length > 0);
    
    console.log('[Export] Tracks with clips:', tracksWithClips.length);
    tracksWithClips.forEach((track: any, index: number) => {
      console.log(`[Export] Track ${index + 1}: ${track.clips.length} clips`);
      track.clips.forEach((clip: any, clipIndex: number) => {
        const media = mediaLibrary.find((m: any) => m.id === clip.sourceId);
        console.log(`[Export]   Clip ${clipIndex + 1}: ${media?.name || 'Unknown'} (${clip.duration}s)`);
        console.log(`[Export]     File: ${media?.filePath}`);
      });
    });
    
    if (tracksWithClips.length === 0) {
      console.error('[Export] ❌ No clips on timeline');
      return { success: false, error: 'No clips on timeline' };
    }

    // Send initial progress
    event.sender.send('export:progress', { percent: 0, message: 'Preparing export...' });

    // Generate FFmpeg command based on composition mode
    await generateAndExecuteFFmpegCommand(
      tracksWithClips,
      composition,
      mediaLibrary,
      outputPath,
      resolution,
      format,
      (progress: any) => {
        console.log(`[Export] Progress: ${Math.round(progress.percent)}% - ${progress.message}`);
        event.sender.send('export:progress', progress);
      }
    );

    console.log('========================================');
    console.log('[Export] ✅ EXPORT COMPLETE!');
    console.log('[Export] Output file:', outputPath);
    console.log('========================================');
    
    event.sender.send('export:progress', { percent: 100, message: 'Export complete!' });
    return { success: true };
  } catch (error) {
    console.error('========================================');
    console.error('[Export] ❌ EXPORT FAILED');
    console.error('[Export] Error:', error);
    console.error('========================================');
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Export failed' 
    };
  }
});

// Helper function to check if a video file has an audio stream
async function hasAudioStream(filePath: string): Promise<boolean> {
  return new Promise((resolve) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        console.warn('[Export] Could not probe file for audio:', filePath);
        resolve(false);
        return;
      }
      
      const hasAudio = metadata.streams.some(s => s.codec_type === 'audio');
      resolve(hasAudio);
    });
  });
}

// Helper function to generate and execute FFmpeg command
async function generateAndExecuteFFmpegCommand(
  tracks: any[],
  composition: any,
  mediaLibrary: any[],
  outputPath: string,
  resolution: string,
  format: string,
  onProgress: (progress: any) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      // Determine composition mode
      const mode = composition.mode || 'single-track';
      
      console.log('[Export] Composition mode:', mode);
      console.log('[Export] Tracks with clips:', tracks.length);

      // Build FFmpeg command based on mode
      if (tracks.length === 1 || mode === 'single-track') {
        // Single track export
        exportSingleTrack(tracks[0], mediaLibrary, outputPath, resolution, format, onProgress)
          .then(resolve)
          .catch(reject);
      } else if (mode === 'side-by-side') {
        // Side-by-side composition
        exportSideBySide(tracks, mediaLibrary, outputPath, resolution, format, onProgress)
          .then(resolve)
          .catch(reject);
      } else if (mode === 'pip-track1-bg' || mode === 'pip-track2-bg') {
        // Picture-in-Picture composition
        exportPiP(tracks, composition, mediaLibrary, outputPath, resolution, format, onProgress)
          .then(resolve)
          .catch(reject);
      } else {
        reject(new Error(`Unknown composition mode: ${mode}`));
      }
    } catch (error) {
      reject(error);
    }
  });
}

// Export single track with concatenated clips
async function exportSingleTrack(
  track: any,
  mediaLibrary: any[],
  outputPath: string,
  resolution: string,
  format: string,
  onProgress: (progress: any) => void
): Promise<void> {
  return new Promise(async (resolve, reject) => {
    console.log('[Export] Single track export');
    
    // Sort clips by start time
    const sortedClips = [...track.clips].sort((a, b) => a.start - b.start);
    
    // Get file paths for all clips
    const clipPaths = sortedClips.map(clip => {
      const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
      return mediaItem?.filePath;
    }).filter(Boolean);

    if (clipPaths.length === 0) {
      reject(new Error('No valid clips found'));
      return;
    }

    onProgress({ percent: 10, message: 'Checking audio streams...' });

    // Check if any clips have audio
    const audioChecks = await Promise.all(clipPaths.map(path => hasAudioStream(path)));
    const hasAnyAudio = audioChecks.some(hasAudio => hasAudio);
    
    console.log('[Export] Audio streams detected:', audioChecks);
    console.log('[Export] Has any audio:', hasAnyAudio);

    onProgress({ percent: 15, message: 'Processing clips...' });

    // Create FFmpeg command
    const command = ffmpeg();

    // Add all input files
    clipPaths.forEach(path => {
      command.input(path);
    });

    // Build filter complex for trimming and concatenating
    const filters: string[] = [];
    const concatInputs: string[] = [];

    sortedClips.forEach((clip, index) => {
      const trimStart = clip.trimIn || 0;
      const duration = clip.duration;
      const hasAudio = audioChecks[index];
      
      // Trim video
      filters.push(`[${index}:v]trim=start=${trimStart}:duration=${duration},setpts=PTS-STARTPTS[v${index}]`);
      
      // Trim audio only if it exists, or generate silent audio if needed
      if (hasAudio) {
        filters.push(`[${index}:a]atrim=start=${trimStart}:duration=${duration},asetpts=PTS-STARTPTS[a${index}]`);
      } else if (hasAnyAudio) {
        // Generate silent audio for clips without audio when track has audio
        filters.push(`[v${index}]anullsrc=channel_layout=stereo:sample_rate=44100,atrim=duration=${duration}[a${index}]`);
      }
      
      if (hasAnyAudio) {
        concatInputs.push(`[v${index}][a${index}]`);
      } else {
        concatInputs.push(`[v${index}]`);
      }
    });

    // Concatenate all clips
    if (hasAnyAudio) {
      filters.push(`${concatInputs.join('')}concat=n=${sortedClips.length}:v=1:a=1[v_concat][outa]`);
    } else {
      filters.push(`${concatInputs.join('')}concat=n=${sortedClips.length}:v=1:a=0[v_concat]`);
    }

    // Apply resolution scaling if needed (must be part of complex filter)
    const scaleFilter = getResolutionScaleFilter('v_concat', 'outv', resolution);
    if (scaleFilter) {
      filters.push(scaleFilter);
    } else {
      // No scaling, just copy the label
      filters.push('[v_concat]copy[outv]');
    }

    command.complexFilter(filters);
    command.map('[outv]');
    if (hasAnyAudio) {
      command.map('[outa]');
    }

    // Set output format
    applyOutputFormat(command, format, hasAnyAudio);

    // Set output path
    command.output(outputPath);

    // Log the FFmpeg command that will be executed
    command.on('start', (commandLine) => {
      console.log('[Export] 🎥 FFmpeg command:');
      console.log(commandLine);
      console.log('[Export] Output will be saved to:', outputPath);
    });

    // Track progress
    command.on('progress', (progress) => {
      if (progress.percent) {
        const percent = Math.min(95, 15 + (progress.percent * 0.80));
        onProgress({ 
          percent, 
          message: `Encoding... ${Math.round(percent)}%` 
        });
      }
    });

    command.on('end', () => {
      console.log('[Export] ✅ Single track export complete');
      console.log('[Export] Verifying output file exists...');
      const fs = require('fs');
      if (fs.existsSync(outputPath)) {
        const stats = fs.statSync(outputPath);
        console.log('[Export] ✅ File created successfully!');
        console.log('[Export] File size:', (stats.size / 1024 / 1024).toFixed(2), 'MB');
        console.log('[Export] Full path:', outputPath);
      } else {
        console.error('[Export] ⚠️ Output file not found at:', outputPath);
      }
      resolve();
    });

    command.on('error', (err, _stdout, stderr) => {
      console.error('[Export] ❌ FFmpeg error:', err.message);
      console.error('[Export] FFmpeg stderr:', stderr);
      reject(err);
    });

    console.log('[Export] 🚀 Starting FFmpeg process...');
    command.run();
  });
}

// Export side-by-side composition
async function exportSideBySide(
  tracks: any[],
  mediaLibrary: any[],
  outputPath: string,
  resolution: string,
  format: string,
  onProgress: (progress: any) => void
): Promise<void> {
  console.log('[Export] Side-by-side export');
  onProgress({ percent: 5, message: 'Checking audio streams...' });

  // Get clips from both tracks
  const track1Clips = [...tracks[0].clips].sort((a, b) => a.start - b.start);
  const track2Clips = tracks[1] ? [...tracks[1].clips].sort((a, b) => a.start - b.start) : [];

  // Get file paths
  const track1Paths = track1Clips.map(clip => {
    const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
    return { path: mediaItem?.filePath, clip };
  }).filter(item => item.path);

  const track2Paths = track2Clips.map(clip => {
    const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
    return { path: mediaItem?.filePath, clip };
  }).filter(item => item.path);

  if (track1Paths.length === 0 && track2Paths.length === 0) {
    throw new Error('No valid clips found');
  }

  // Check which clips have audio
  const track1AudioChecks = await Promise.all(track1Paths.map(({ path }) => hasAudioStream(path!)));
  const track2AudioChecks = await Promise.all(track2Paths.map(({ path }) => hasAudioStream(path!)));

  const track1HasAnyAudio = track1AudioChecks.some(hasAudio => hasAudio);
  const track2HasAnyAudio = track2AudioChecks.some(hasAudio => hasAudio);
  const anyTrackHasAudio = track1HasAnyAudio || track2HasAnyAudio;

  console.log('[Export] Track 1 audio:', track1AudioChecks);
  console.log('[Export] Track 2 audio:', track2AudioChecks);
  console.log('[Export] Track 1 has audio:', track1HasAnyAudio, 'Track 2 has audio:', track2HasAnyAudio);

  return new Promise((resolve, reject) => {
    onProgress({ percent: 10, message: 'Processing tracks...' });

    const command = ffmpeg();
    const filters: string[] = [];

    // Add inputs and build filters for track 1
    let inputIndex = 0;
    const track1Inputs: string[] = [];
    
    track1Paths.forEach(({ path, clip }, clipIndex) => {
      command.input(path);
      const trimStart = clip.trimIn || 0;
      const duration = clip.duration;
      const hasAudio = track1AudioChecks[clipIndex];
      
      filters.push(`[${inputIndex}:v]trim=start=${trimStart}:duration=${duration},setpts=PTS-STARTPTS[v1_${inputIndex}]`);
      
      if (hasAudio) {
        filters.push(`[${inputIndex}:a]atrim=start=${trimStart}:duration=${duration},asetpts=PTS-STARTPTS[a1_${inputIndex}]`);
      } else if (track1HasAnyAudio) {
        // Generate silent audio for clips without audio when track has audio
        filters.push(`[v1_${inputIndex}]anullsrc=channel_layout=stereo:sample_rate=44100,atrim=duration=${duration}[a1_${inputIndex}]`);
      }
      
      if (track1HasAnyAudio) {
        track1Inputs.push(`[v1_${inputIndex}][a1_${inputIndex}]`);
      } else {
        track1Inputs.push(`[v1_${inputIndex}]`);
      }
      
      inputIndex++;
    });

    // Concatenate track 1 clips
    if (track1Inputs.length > 0) {
      if (track1HasAnyAudio) {
        filters.push(`${track1Inputs.join('')}concat=n=${track1Inputs.length}:v=1:a=1[t1v][t1a]`);
      } else {
        filters.push(`${track1Inputs.join('')}concat=n=${track1Inputs.length}:v=1:a=0[t1v]`);
      }
    }

    // Add inputs and build filters for track 2
    const track2Inputs: string[] = [];
    
    track2Paths.forEach(({ path, clip }, clipIndex) => {
      command.input(path);
      const trimStart = clip.trimIn || 0;
      const duration = clip.duration;
      const hasAudio = track2AudioChecks[clipIndex];
      
      filters.push(`[${inputIndex}:v]trim=start=${trimStart}:duration=${duration},setpts=PTS-STARTPTS[v2_${inputIndex}]`);
      
      if (hasAudio) {
        filters.push(`[${inputIndex}:a]atrim=start=${trimStart}:duration=${duration},asetpts=PTS-STARTPTS[a2_${inputIndex}]`);
      } else if (track2HasAnyAudio) {
        // Generate silent audio for clips without audio when track has audio
        filters.push(`[v2_${inputIndex}]anullsrc=channel_layout=stereo:sample_rate=44100,atrim=duration=${duration}[a2_${inputIndex}]`);
      }
      
      if (track2HasAnyAudio) {
        track2Inputs.push(`[v2_${inputIndex}][a2_${inputIndex}]`);
      } else {
        track2Inputs.push(`[v2_${inputIndex}]`);
      }
      
      inputIndex++;
    });

    // Concatenate track 2 clips
    if (track2Inputs.length > 0) {
      if (track2HasAnyAudio) {
        filters.push(`${track2Inputs.join('')}concat=n=${track2Inputs.length}:v=1:a=1[t2v][t2a]`);
      } else {
        filters.push(`${track2Inputs.join('')}concat=n=${track2Inputs.length}:v=1:a=0[t2v]`);
      }
    }

    // Stack videos horizontally
    if (track1Inputs.length > 0 && track2Inputs.length > 0) {
      // Calculate total durations for each track
      const track1Duration = track1Clips.reduce((sum, clip) => sum + clip.duration, 0);
      const track2Duration = track2Clips.reduce((sum, clip) => sum + clip.duration, 0);
      
      console.log('[Export] Track 1 duration:', track1Duration, 'seconds');
      console.log('[Export] Track 2 duration:', track2Duration, 'seconds');
      
      // Add black padding to shorter track so they match in length
      if (Math.abs(track1Duration - track2Duration) > 0.1) {
        if (track1Duration < track2Duration) {
          const padDuration = track2Duration - track1Duration;
          console.log('[Export] Padding Track 1 with', padDuration, 'seconds of black');
          filters.push(`[t1v]tpad=stop_mode=add:stop_duration=${padDuration}:color=black[t1v_padded]`);
          filters.push('[t1v_padded][t2v]hstack=inputs=2[v_stacked]');
        } else {
          const padDuration = track1Duration - track2Duration;
          console.log('[Export] Padding Track 2 with', padDuration, 'seconds of black');
          filters.push(`[t2v]tpad=stop_mode=add:stop_duration=${padDuration}:color=black[t2v_padded]`);
          filters.push('[t1v][t2v_padded]hstack=inputs=2[v_stacked]');
        }
      } else {
        // Durations are equal (within 0.1s tolerance)
        filters.push('[t1v][t2v]hstack=inputs=2[v_stacked]');
      }
      
      // Mix audio based on what's available
      if (track1HasAnyAudio && track2HasAnyAudio) {
        console.log('[Export] Mixing audio from both tracks');
        filters.push('[t1a][t2a]amix=inputs=2:duration=longest[outa]');
      } else if (track1HasAnyAudio) {
        console.log('[Export] Using audio from track 1 only');
        filters.push('[t1a]acopy[outa]');
      } else if (track2HasAnyAudio) {
        console.log('[Export] Using audio from track 2 only');
        filters.push('[t2a]acopy[outa]');
      }
    } else if (track1Inputs.length > 0) {
      filters.push('[t1v]copy[v_stacked]');
      if (track1HasAnyAudio) {
        filters.push('[t1a]copy[outa]');
      }
    } else {
      filters.push('[t2v]copy[v_stacked]');
      if (track2HasAnyAudio) {
        filters.push('[t2a]copy[outa]');
      }
    }

    // Apply resolution scaling if needed (must be part of complex filter)
    const scaleFilter = getResolutionScaleFilter('v_stacked', 'outv', resolution);
    if (scaleFilter) {
      filters.push(scaleFilter);
    } else {
      // No scaling, just rename the label
      filters.push('[v_stacked]copy[outv]');
    }

    command.complexFilter(filters);
    command.map('[outv]');
    
    if (anyTrackHasAudio) {
      command.map('[outa]');
    }

    applyOutputFormat(command, format, anyTrackHasAudio);
    command.output(outputPath);

    command.on('progress', (progress) => {
      if (progress.percent) {
        const percent = Math.min(95, 10 + (progress.percent * 0.85));
        onProgress({ percent, message: `Encoding... ${Math.round(percent)}%` });
      }
    });

    command.on('end', () => {
      console.log('[Export] Side-by-side export complete');
      resolve();
    });

    command.on('error', (err) => {
      console.error('[Export] FFmpeg error:', err);
      reject(err);
    });

    command.run();
  });
}

// Export Picture-in-Picture composition
async function exportPiP(
  tracks: any[],
  composition: any,
  mediaLibrary: any[],
  outputPath: string,
  resolution: string,
  format: string,
  onProgress: (progress: any) => void
): Promise<void> {
  console.log('[Export] PiP export');
  onProgress({ percent: 5, message: 'Checking audio streams...' });

  const mode = composition.mode;
  const pipPosition = composition.pipPosition || 'bottom-right';
  const pipSize = (composition.pipSize || 25) / 100; // Convert percentage to decimal

  // Determine which track is background and which is overlay
  const bgTrackIndex = mode === 'pip-track1-bg' ? 0 : 1;
  const pipTrackIndex = mode === 'pip-track1-bg' ? 1 : 0;

  const bgTrack = tracks[bgTrackIndex];
  const pipTrack = tracks[pipTrackIndex];

  if (!bgTrack || !pipTrack) {
    throw new Error('Both tracks required for PiP mode');
  }

  // Get clips
  const bgClips = [...bgTrack.clips].sort((a, b) => a.start - b.start);
  const pipClips = [...pipTrack.clips].sort((a, b) => a.start - b.start);

  // Check which clips have audio
  const bgClipPaths = bgClips.map(clip => {
    const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
    return mediaItem?.filePath || '';
  }).filter(p => p);

  const pipClipPaths = pipClips.map(clip => {
    const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
    return mediaItem?.filePath || '';
  }).filter(p => p);

  const bgAudioChecks = await Promise.all(bgClipPaths.map(path => hasAudioStream(path)));
  const pipAudioChecks = await Promise.all(pipClipPaths.map(path => hasAudioStream(path)));

  const bgHasAnyAudio = bgAudioChecks.some(hasAudio => hasAudio);
  const pipHasAnyAudio = pipAudioChecks.some(hasAudio => hasAudio);
  const anyTrackHasAudio = bgHasAnyAudio || pipHasAnyAudio;

  console.log('[Export] Background track audio:', bgAudioChecks);
  console.log('[Export] PiP track audio:', pipAudioChecks);
  console.log('[Export] BG has audio:', bgHasAnyAudio, 'PiP has audio:', pipHasAnyAudio);

  return new Promise((resolve, reject) => {
    onProgress({ percent: 10, message: 'Processing PiP composition...' });

    const command = ffmpeg();
    const filters: string[] = [];
    let inputIndex = 0;

    // Process background track
    const bgInputs: string[] = [];
    bgClips.forEach((clip, clipIndex) => {
      const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
      if (mediaItem?.filePath) {
        command.input(mediaItem.filePath);
        const trimStart = clip.trimIn || 0;
        const duration = clip.duration;
        const hasAudio = bgAudioChecks[clipIndex];
        
        filters.push(`[${inputIndex}:v]trim=start=${trimStart}:duration=${duration},setpts=PTS-STARTPTS[vbg${inputIndex}]`);
        
        if (hasAudio) {
          filters.push(`[${inputIndex}:a]atrim=start=${trimStart}:duration=${duration},asetpts=PTS-STARTPTS[abg${inputIndex}]`);
        } else if (bgHasAnyAudio) {
          // Generate silent audio for clips without audio when track has audio
          filters.push(`[vbg${inputIndex}]anullsrc=channel_layout=stereo:sample_rate=44100,atrim=duration=${duration}[abg${inputIndex}]`);
        }
        
        if (bgHasAnyAudio) {
          bgInputs.push(`[vbg${inputIndex}][abg${inputIndex}]`);
        } else {
          bgInputs.push(`[vbg${inputIndex}]`);
        }
        
        inputIndex++;
      }
    });

    if (bgInputs.length > 0) {
      if (bgHasAnyAudio) {
        filters.push(`${bgInputs.join('')}concat=n=${bgInputs.length}:v=1:a=1[bg][bga]`);
      } else {
        filters.push(`${bgInputs.join('')}concat=n=${bgInputs.length}:v=1:a=0[bg]`);
      }
    }

    // Process PiP track
    const pipInputs: string[] = [];
    pipClips.forEach((clip, clipIndex) => {
      const mediaItem = mediaLibrary.find(m => m.id === clip.sourceId);
      if (mediaItem?.filePath) {
        command.input(mediaItem.filePath);
        const trimStart = clip.trimIn || 0;
        const duration = clip.duration;
        const hasAudio = pipAudioChecks[clipIndex];
        
        filters.push(`[${inputIndex}:v]trim=start=${trimStart}:duration=${duration},setpts=PTS-STARTPTS[vpip${inputIndex}]`);
        
        if (hasAudio) {
          filters.push(`[${inputIndex}:a]atrim=start=${trimStart}:duration=${duration},asetpts=PTS-STARTPTS[apip${inputIndex}]`);
        } else if (pipHasAnyAudio) {
          // Generate silent audio for clips without audio when track has audio
          filters.push(`[vpip${inputIndex}]anullsrc=channel_layout=stereo:sample_rate=44100,atrim=duration=${duration}[apip${inputIndex}]`);
        }
        
        if (pipHasAnyAudio) {
          pipInputs.push(`[vpip${inputIndex}][apip${inputIndex}]`);
        } else {
          pipInputs.push(`[vpip${inputIndex}]`);
        }
        
        inputIndex++;
      }
    });

    if (pipInputs.length > 0) {
      if (pipHasAnyAudio) {
        filters.push(`${pipInputs.join('')}concat=n=${pipInputs.length}:v=1:a=1[pip_full][pipa]`);
      } else {
        filters.push(`${pipInputs.join('')}concat=n=${pipInputs.length}:v=1:a=0[pip_full]`);
      }
    }

    // Calculate track durations
    const bgDuration = bgClips.reduce((sum, clip) => sum + clip.duration, 0);
    const pipDuration = pipClips.reduce((sum, clip) => sum + clip.duration, 0);
    
    console.log('[Export] Background duration:', bgDuration, 'seconds');
    console.log('[Export] PiP overlay duration:', pipDuration, 'seconds');
    
    // Scale PiP overlay
    filters.push(`[pip_full]scale=iw*${pipSize}:ih*${pipSize}[pip]`);

    // Calculate overlay position
    const overlayPos = getOverlayPosition(pipPosition);
    
    // Overlay PiP on background
    if (bgDuration > pipDuration) {
      console.log('[Export] Background is longer - overlay will disappear when PiP ends');
      filters.push(`[bg][pip]overlay=${overlayPos}:eof_action=pass[v_composed]`);
    } else if (pipDuration > bgDuration) {
      console.log('[Export] PiP is longer - will pad background with black');
      const padDuration = pipDuration - bgDuration;
      filters.push(`[bg]tpad=stop_mode=add:stop_duration=${padDuration}:color=black[bg_padded]`);
      filters.push(`[bg_padded][pip]overlay=${overlayPos}:eof_action=pass[v_composed]`);
    } else {
      console.log('[Export] Both tracks same duration');
      filters.push(`[bg][pip]overlay=${overlayPos}[v_composed]`);
    }
    
    // Mix audio based on what's available
    if (bgHasAnyAudio && pipHasAnyAudio) {
      console.log('[Export] Mixing audio from both tracks');
      filters.push('[bga][pipa]amix=inputs=2:duration=longest[outa]');
    } else if (bgHasAnyAudio) {
      console.log('[Export] Using audio from background track only');
      filters.push('[bga]acopy[outa]');
    } else if (pipHasAnyAudio) {
      console.log('[Export] Using audio from PiP track only');
      filters.push('[pipa]acopy[outa]');
    }

    // Apply resolution scaling if needed (must be part of complex filter)
    const scaleFilter = getResolutionScaleFilter('v_composed', 'outv', resolution);
    if (scaleFilter) {
      filters.push(scaleFilter);
    } else {
      // No scaling, just rename the label
      filters.push('[v_composed]copy[outv]');
    }

    command.complexFilter(filters);
    command.map('[outv]');
    
    if (anyTrackHasAudio) {
      command.map('[outa]');
    }

    applyOutputFormat(command, format, anyTrackHasAudio);
    command.output(outputPath);

    command.on('progress', (progress) => {
      if (progress.percent) {
        const percent = Math.min(95, 10 + (progress.percent * 0.85));
        onProgress({ percent, message: `Encoding... ${Math.round(percent)}%` });
      }
    });

    command.on('end', () => {
      console.log('[Export] PiP export complete');
      resolve();
    });

    command.on('error', (err) => {
      console.error('[Export] FFmpeg error:', err);
      reject(err);
    });

    command.run();
  });
}

// Helper function to get overlay position
function getOverlayPosition(position: string): string {
  const margin = 20; // pixels from edge
  
  switch (position) {
    case 'top-left':
      return `${margin}:${margin}`;
    case 'top-right':
      return `W-w-${margin}:${margin}`;
    case 'bottom-left':
      return `${margin}:H-h-${margin}`;
    case 'bottom-right':
    default:
      return `W-w-${margin}:H-h-${margin}`;
  }
}

// Helper function to get resolution scaling filter
// Returns a filter string to add to the complex filter, or null if no scaling needed
function getResolutionScaleFilter(inputLabel: string, outputLabel: string, resolution: string): string | null {
  if (resolution === '1080p') {
    return `[${inputLabel}]scale=w=1920:h=1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2[${outputLabel}]`;
  } else if (resolution === '720p') {
    return `[${inputLabel}]scale=w=1280:h=720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2[${outputLabel}]`;
  }
  // 'source' means no scaling
  return null;
}

// Helper function to apply output format settings
function applyOutputFormat(command: any, format: string, hasAudio: boolean = true) {
  if (format === 'mp4') {
    command.videoCodec('libx264');
    
    if (hasAudio) {
      command.audioCodec('aac');
    }
    
    command.outputOptions([
      '-preset fast',
      '-crf 23',
      '-movflags +faststart'
    ]);
  } else if (format === 'webm') {
    command.videoCodec('libvpx-vp9');
    
    if (hasAudio) {
      command.audioCodec('libopus');
    }
    
    command.outputOptions([
      '-b:v 2M',
      '-crf 30'
    ]);
  }
}

ipcMain.handle('export:cancel', async () => {
  // TODO: Implement cancel functionality
  console.log('[Export] Cancel requested');
  return { success: true };
});

// Placeholder for future IPC handlers
// - Recording controls
// - File operations (open, save project)

