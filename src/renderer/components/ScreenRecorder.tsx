import { useState, useRef, useEffect } from 'react';
import { useProject } from '../store/ProjectContext';

interface ScreenRecorderProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ScreenSource {
  id: string;
  name: string;
  thumbnail: string;
  type: 'screen' | 'window';
}

type RecordingMode = 'screen' | 'screen-webcam';

export function ScreenRecorder({ isOpen, onClose }: ScreenRecorderProps) {
  const [mode, setMode] = useState<RecordingMode>('screen');
  const [isRecording, setIsRecording] = useState(false);
  const [sources, setSources] = useState<ScreenSource[]>([]);
  const [selectedSource, setSelectedSource] = useState<string>('');
  const [selectedCamera, setSelectedCamera] = useState<string>('');
  const [selectedMic, setSelectedMic] = useState<string>('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const webcamVideoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerIntervalRef = useRef<number | null>(null);
  const recordedDurationRef = useRef<number>(0);
  
  // Metadata capture
  const metadataRef = useRef<{
    clicks: Array<{ time: number; x: number; y: number; button: string }>;
    keystrokes: Array<{ time: number; keys: string[] }>;
  }>({
    clicks: [],
    keystrokes: []
  });
  
  const { dispatch } = useProject();

  // Load screen sources when modal opens
  useEffect(() => {
    if (isOpen) {
      loadSources();
      enumerateDevices();
    }
  }, [isOpen]);

  const loadSources = async () => {
    setIsLoadingSources(true);
    try {
      const screenSources = await window.electronAPI.recording.getSources();
      setSources(screenSources);
      
      // Auto-select first screen source
      const firstScreen = screenSources.find(s => s.type === 'screen');
      if (firstScreen && !selectedSource) {
        setSelectedSource(firstScreen.id);
      }
    } catch (err) {
      console.error('Failed to load screen sources:', err);
      setError('Failed to load screen sources. Please check permissions.');
    } finally {
      setIsLoadingSources(false);
    }
  };

  const enumerateDevices = async () => {
    try {
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      const cameraDevices = deviceList.filter(d => d.kind === 'videoinput');
      const micDevices = deviceList.filter(d => d.kind === 'audioinput');
      
      setCameras(cameraDevices);
      setMics(micDevices);
      
      if (cameraDevices.length > 0 && !selectedCamera) {
        setSelectedCamera(cameraDevices[0].deviceId);
      }
      if (micDevices.length > 0 && !selectedMic) {
        setSelectedMic(micDevices[0].deviceId);
      }
    } catch (err) {
      console.error('Failed to enumerate devices:', err);
    }
  };

  const startPreview = async () => {
    try {
      setError(null);
      
      if (!selectedSource) {
        setError('Please select a screen or window to record');
        return;
      }

      console.log('[ScreenRecorder] Starting preview...');
      console.log('[ScreenRecorder] Mode:', mode);
      console.log('[ScreenRecorder] Selected source:', selectedSource);
      
      // Get screen stream using desktopCapturer
      const screenStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          // @ts-ignore - Electron-specific constraint
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: selectedSource,
          }
        }
      });

      screenStreamRef.current = screenStream;
      
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = screenStream;
      }

      // If screen + webcam mode, also start webcam
      if (mode === 'screen-webcam') {
        const webcamStream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: selectedCamera ? { exact: selectedCamera } : undefined,
            width: { ideal: 640 },
            height: { ideal: 480 }
          },
          audio: false // We'll get audio from mic separately
        });

        webcamStreamRef.current = webcamStream;
        
        if (webcamVideoRef.current) {
          webcamVideoRef.current.srcObject = webcamStream;
        }
      }

      console.log('[ScreenRecorder] Preview started successfully');
    } catch (err: any) {
      console.error('Failed to start preview:', err);
      setError(err.message || 'Failed to access screen. Please check permissions.');
    }
  };

  const startRecording = async () => {
    if (!screenStreamRef.current) {
      await startPreview();
      if (!screenStreamRef.current) return;
    }

    try {
      console.log('[ScreenRecorder] Starting recording...');
      
      // Combine streams
      const videoTracks: MediaStreamTrack[] = [];
      const audioTracks: MediaStreamTrack[] = [];

      // Add screen video track
      const screenVideoTrack = screenStreamRef.current.getVideoTracks()[0];
      if (screenVideoTrack) {
        videoTracks.push(screenVideoTrack);
      }

      // Add webcam video track if in PiP mode
      if (mode === 'screen-webcam' && webcamStreamRef.current) {
        const webcamVideoTrack = webcamStreamRef.current.getVideoTracks()[0];
        if (webcamVideoTrack) {
          videoTracks.push(webcamVideoTrack);
        }
      }

      // Add microphone audio
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: selectedMic ? { exact: selectedMic } : undefined,
          echoCancellation: true,
          noiseSuppression: true
        }
      });
      
      audioTracks.push(...audioStream.getAudioTracks());

      // For screen + webcam, we need to composite the videos using Canvas
      let recordingStream: MediaStream;
      
      if (mode === 'screen-webcam' && webcamStreamRef.current) {
        // Create canvas to composite screen + webcam
        recordingStream = await createCompositeStream(
          screenStreamRef.current,
          webcamStreamRef.current,
          audioTracks
        );
      } else {
        // Single screen recording
        recordingStream = new MediaStream([...videoTracks, ...audioTracks]);
      }

      // Check for supported MIME types
      const mimeTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      
      const supportedMimeType = mimeTypes.find(type => 
        MediaRecorder.isTypeSupported(type)
      );

      if (!supportedMimeType) {
        throw new Error('No supported video format found');
      }

      console.log('[ScreenRecorder] Using MIME type:', supportedMimeType);

      const mediaRecorder = new MediaRecorder(recordingStream, {
        mimeType: supportedMimeType,
        videoBitsPerSecond: 5000000 // 5 Mbps
      });

      chunksRef.current = [];
      startTimeRef.current = Date.now();
      metadataRef.current = { clicks: [], keystrokes: [] };

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          console.log('[MediaRecorder] Data chunk received:', event.data.size, 'bytes');
          chunksRef.current.push(event.data);
        } else {
          console.warn('[MediaRecorder] Received empty data chunk');
        }
      };

      mediaRecorder.onstop = async () => {
        await saveRecording();
      };

      mediaRecorder.onerror = (event: any) => {
        console.error('MediaRecorder error:', event.error);
        setError('Recording failed: ' + event.error);
      };

      mediaRecorder.start(1000);
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      
      console.log('[MediaRecorder] State:', mediaRecorder.state);
      console.log('[MediaRecorder] Stream tracks:', recordingStream.getTracks().map(t => ({
        kind: t.kind,
        label: t.label,
        enabled: t.enabled,
        readyState: t.readyState
      })));
      
      // Start timer
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      // Start metadata capture
      startMetadataCapture();

      console.log('[ScreenRecorder] Recording started');
    } catch (err: any) {
      console.error('Failed to start recording:', err);
      setError(err.message || 'Failed to start recording');
    }
  };

  const createCompositeStream = async (
    screenStream: MediaStream,
    webcamStream: MediaStream,
    audioTracks: MediaStreamTrack[]
  ): Promise<MediaStream> => {
    // Create canvas for compositing
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    
    // Set canvas size to screen resolution
    const screenTrack = screenStream.getVideoTracks()[0];
    const settings = screenTrack.getSettings();
    canvas.width = settings.width || 1920;
    canvas.height = settings.height || 1080;

    console.log('[Canvas] Canvas size:', canvas.width, 'x', canvas.height);

    // Create video elements for both streams
    const screenVideo = document.createElement('video');
    const webcamVideo = document.createElement('video');
    
    screenVideo.srcObject = screenStream;
    webcamVideo.srcObject = webcamStream;
    
    screenVideo.muted = true;
    webcamVideo.muted = true;
    
    await screenVideo.play();
    await webcamVideo.play();

    console.log('[Canvas] Videos playing, starting render loop');

    // Calculate PiP dimensions maintaining webcam aspect ratio
    // Get webcam video dimensions
    const webcamTrack = webcamStream.getVideoTracks()[0];
    const webcamSettings = webcamTrack.getSettings();
    const webcamAspectRatio = (webcamSettings.width || 640) / (webcamSettings.height || 480);
    
    // Target 25% of screen width, then calculate height to maintain aspect ratio
    const pipWidth = canvas.width * 0.25;
    const pipHeight = pipWidth / webcamAspectRatio;
    const pipX = canvas.width - pipWidth - 20;
    const pipY = canvas.height - pipHeight - 20;
    
    console.log('[Canvas] PiP dimensions:', {
      width: pipWidth,
      height: pipHeight,
      aspectRatio: webcamAspectRatio,
      position: { x: pipX, y: pipY }
    });

    // Use a flag to control the drawing loop instead of relying on React state
    let isDrawing = true;
    
    // Store cleanup function
    const stopDrawing = () => {
      isDrawing = false;
    };

    // Draw frames at 30fps
    const drawFrame = () => {
      if (!isDrawing) {
        console.log('[Canvas] Stopping render loop');
        return;
      }
      
      // Draw screen (full canvas)
      ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);
      
      // Draw webcam PiP with border
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(pipX - 2, pipY - 2, pipWidth + 4, pipHeight + 4);
      ctx.drawImage(webcamVideo, pipX, pipY, pipWidth, pipHeight);
      
      requestAnimationFrame(drawFrame);
    };
    
    drawFrame();

    // Capture canvas stream
    const canvasStream = canvas.captureStream(30);
    const videoTrack = canvasStream.getVideoTracks()[0];
    
    console.log('[Canvas] Canvas stream created, video track:', videoTrack.label);
    
    // Store cleanup function on window for later access
    (window as any).__stopCanvasDrawing = stopDrawing;
    
    return new MediaStream([videoTrack, ...audioTracks]);
  };

  const startMetadataCapture = () => {
    // Capture mouse clicks
    const handleClick = (e: MouseEvent) => {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      metadataRef.current.clicks.push({
        time: elapsed,
        x: e.screenX,
        y: e.screenY,
        button: e.button === 0 ? 'left' : e.button === 2 ? 'right' : 'middle'
      });
      console.log('[Metadata] Click captured:', { time: elapsed, x: e.screenX, y: e.screenY });
    };

    // Capture keystrokes
    const handleKeyDown = (e: KeyboardEvent) => {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      const keys: string[] = [];
      
      if (e.ctrlKey) keys.push('Ctrl');
      if (e.shiftKey) keys.push('Shift');
      if (e.altKey) keys.push('Alt');
      if (e.metaKey) keys.push('Cmd');
      
      if (e.key && !['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
        keys.push(e.key);
      }
      
      if (keys.length > 0) {
        metadataRef.current.keystrokes.push({
          time: elapsed,
          keys
        });
        console.log('[Metadata] Keystroke captured:', { time: elapsed, keys });
      }
    };

    window.addEventListener('click', handleClick);
    window.addEventListener('keydown', handleKeyDown);

    // Store cleanup function
    (window as any).__metadataCleanup = () => {
      window.removeEventListener('click', handleClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      console.log('[ScreenRecorder] Stopping recording. Duration:', recordingTime, 'seconds');
      
      recordedDurationRef.current = recordingTime;
      
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      
      // Stop metadata capture
      if ((window as any).__metadataCleanup) {
        (window as any).__metadataCleanup();
      }
      
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const saveRecording = async () => {
    try {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const finalDuration = recordedDurationRef.current;
      
      console.log('[ScreenRecorder] Saving recording...', {
        blobSize: blob.size,
        duration: finalDuration,
        clicks: metadataRef.current.clicks.length,
        keystrokes: metadataRef.current.keystrokes.length
      });
      
      const arrayBuffer = await blob.arrayBuffer();
      
      const metadata = {
        duration: finalDuration,
        clicks: metadataRef.current.clicks,
        keystrokes: metadataRef.current.keystrokes
      };
      
      const result = await window.electronAPI.recording.saveRecording({
        videoBlob: arrayBuffer,
        metadata: metadata,
        mode: mode === 'screen-webcam' ? 'screen-webcam' : 'screen'
      });

      if (result.success && result.mediaItem) {
        console.log('[ScreenRecorder] Recording saved successfully:', result.mediaItem);
        
        dispatch({
          type: 'ADD_MEDIA_ITEM',
          payload: result.mediaItem
        });
        
        cleanup();
        onClose();
      } else {
        console.error('[ScreenRecorder] Failed to save recording:', result.error);
        setError(result.error || 'Failed to save recording');
      }
    } catch (err: any) {
      console.error('Failed to save recording:', err);
      setError(err.message || 'Failed to save recording');
    }
  };

  const cleanup = () => {
    // Stop canvas drawing loop if it exists
    if ((window as any).__stopCanvasDrawing) {
      (window as any).__stopCanvasDrawing();
      (window as any).__stopCanvasDrawing = null;
    }
    
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach(track => track.stop());
      webcamStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    if (webcamVideoRef.current) {
      webcamVideoRef.current.srcObject = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if ((window as any).__metadataCleanup) {
      (window as any).__metadataCleanup();
    }
    setIsRecording(false);
    setRecordingTime(0);
    setError(null);
    recordedDurationRef.current = 0;
    metadataRef.current = { clicks: [], keystrokes: [] };
  };

  useEffect(() => {
    if (isOpen && selectedSource) {
      startPreview();
    } else {
      cleanup();
    }
    
    return cleanup;
  }, [isOpen, selectedSource, selectedCamera, mode]);

  if (!isOpen) return null;

  return (
    <div className="recorder-modal">
      <div className="recorder-content screen-recorder">
        <div className="recorder-header">
          <h2>🖥️ Record Screen</h2>
          <button onClick={() => { cleanup(); onClose(); }} className="close-btn">✕</button>
        </div>
        
        {error && (
          <div className="recorder-error">
            ⚠️ {error}
          </div>
        )}

        {!isRecording && (
          <div className="recording-mode-selector">
            <label>
              <input
                type="radio"
                value="screen"
                checked={mode === 'screen'}
                onChange={(e) => setMode(e.target.value as RecordingMode)}
              />
              Screen Only
            </label>
            <label>
              <input
                type="radio"
                value="screen-webcam"
                checked={mode === 'screen-webcam'}
                onChange={(e) => setMode(e.target.value as RecordingMode)}
              />
              Screen + Webcam (PiP)
            </label>
          </div>
        )}
        
        {!isRecording && (
          <div className="source-selector">
            <h3>Select Screen or Window:</h3>
            {isLoadingSources ? (
              <div className="loading">Loading sources...</div>
            ) : (
              <div className="source-grid">
                {sources.map(source => (
                  <div
                    key={source.id}
                    className={`source-item ${selectedSource === source.id ? 'selected' : ''}`}
                    onClick={() => setSelectedSource(source.id)}
                  >
                    <img src={source.thumbnail} alt={source.name} />
                    <div className="source-name">{source.name}</div>
                    <div className="source-type">{source.type}</div>
                  </div>
                ))}
              </div>
            )}
            <button onClick={loadSources} className="refresh-btn">
              🔄 Refresh Sources
            </button>
          </div>
        )}
        
        <div className="recorder-preview">
          <video 
            ref={screenVideoRef} 
            autoPlay 
            muted 
            className="preview-video screen-preview"
          />
          {mode === 'screen-webcam' && (
            <video 
              ref={webcamVideoRef} 
              autoPlay 
              muted 
              className="preview-video webcam-pip"
            />
          )}
          {isRecording && (
            <div className="recording-indicator">⏺ REC</div>
          )}
        </div>
        
        <div className="recorder-controls">
          {!isRecording ? (
            <>
              <div className="device-selectors">
                <select 
                  value={selectedMic} 
                  onChange={(e) => setSelectedMic(e.target.value)}
                  className="device-select"
                >
                  <option value="">Select Microphone</option>
                  {mics.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      🎤 {device.label || `Microphone ${device.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
                
                {mode === 'screen-webcam' && (
                  <select 
                    value={selectedCamera} 
                    onChange={(e) => setSelectedCamera(e.target.value)}
                    className="device-select"
                  >
                    <option value="">Select Camera</option>
                    {cameras.map(device => (
                      <option key={device.deviceId} value={device.deviceId}>
                        📹 {device.label || `Camera ${device.deviceId.slice(0, 8)}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              
              <button 
                className="record-btn primary" 
                onClick={startRecording}
                disabled={!!error || !selectedSource}
              >
                ⏺ Start Recording
              </button>
            </>
          ) : (
            <>
              <div className="recording-info">
                <div className="recording-time">
                  {formatTime(recordingTime)}
                </div>
                <div className="metadata-stats">
                  Clicks: {metadataRef.current.clicks.length} | 
                  Keys: {metadataRef.current.keystrokes.length}
                </div>
              </div>
              <button 
                className="stop-btn danger" 
                onClick={stopRecording}
              >
                ⏹ Stop Recording
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

