import { useState, useRef, useEffect } from 'react';
import { useProject } from '../store/ProjectContext';

interface WebcamRecorderProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WebcamRecorder({ isOpen, onClose }: WebcamRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>('');
  const [selectedMic, setSelectedMic] = useState<string>('');
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerIntervalRef = useRef<number | null>(null);
  const recordedDurationRef = useRef<number>(0); // Store final duration
  
  const { dispatch } = useProject();

  // Enumerate devices on mount
  useEffect(() => {
    if (isOpen) {
      enumerateDevices();
    }
  }, [isOpen]);

  const enumerateDevices = async () => {
    try {
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      const cameras = deviceList.filter(d => d.kind === 'videoinput');
      const mics = deviceList.filter(d => d.kind === 'audioinput');
      
      setDevices(deviceList);
      if (cameras.length > 0 && !selectedCamera) {
        setSelectedCamera(cameras[0].deviceId);
      }
      if (mics.length > 0 && !selectedMic) {
        setSelectedMic(mics[0].deviceId);
      }
    } catch (err) {
      console.error('Failed to enumerate devices:', err);
      setError('Failed to access camera/microphone. Please check permissions.');
    }
  };

  const startPreview = async () => {
    try {
      setError(null);
      
      console.log('[WebcamRecorder] Starting preview...');
      
      // Request full resolution webcam with audio at 16:9 aspect ratio
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: selectedCamera ? { exact: selectedCamera } : undefined,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          aspectRatio: { ideal: 16/9 }
        },
        audio: {
          deviceId: selectedMic ? { exact: selectedMic } : undefined,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      // Log actual video track settings
      const videoTrack = stream.getVideoTracks()[0];
      const settings = videoTrack.getSettings();
      console.log('[WebcamRecorder] Video settings:', {
        width: settings.width,
        height: settings.height,
        aspectRatio: settings.aspectRatio,
        frameRate: settings.frameRate
      });

      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error('Failed to start preview:', err);
      setError(err.message || 'Failed to access camera/microphone. Please check permissions.');
    }
  };

  const startRecording = async () => {
    if (!streamRef.current) {
      await startPreview();
      if (!streamRef.current) return; // Failed to start preview
    }

    try {
      const stream = streamRef.current;
      
      console.log('[WebcamRecorder] Starting recording...');
      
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

      console.log('[WebcamRecorder] Using MIME type:', supportedMimeType);

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: supportedMimeType,
        videoBitsPerSecond: 5000000 // 5 Mbps for high quality
      });

      chunksRef.current = [];
      startTimeRef.current = Date.now();

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        await saveRecording();
      };

      mediaRecorder.onerror = (event: any) => {
        console.error('MediaRecorder error:', event.error);
        setError('Recording failed: ' + event.error);
      };

      mediaRecorder.start(1000); // Capture in 1s chunks
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      
      // Start timer
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Failed to start recording:', err);
      setError(err.message || 'Failed to start recording');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      console.log('[WebcamRecorder] Stopping recording. Duration:', recordingTime, 'seconds');
      
      // Store the duration before clearing state
      recordedDurationRef.current = recordingTime;
      
      // Clear timer
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const saveRecording = async () => {
    try {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      
      // Use the stored duration from when we stopped recording
      const finalDuration = recordedDurationRef.current;
      
      console.log('[WebcamRecorder] Saving recording...', {
        blobSize: blob.size,
        blobType: blob.type,
        recordingTime: finalDuration
      });
      
      // Convert Blob to ArrayBuffer for IPC
      const arrayBuffer = await blob.arrayBuffer();
      
      // Create metadata structure with the actual recording duration
      const metadata = {
        duration: finalDuration,
        clicks: [],
        keystrokes: []
      };
      
      console.log('[WebcamRecorder] Sending to main process...', metadata);
      
      // Save via IPC
      const result = await window.electronAPI.recording.saveRecording({
        videoBlob: arrayBuffer,
        metadata: metadata,
        mode: 'webcam'
      });

      if (result.success && result.mediaItem) {
        console.log('[WebcamRecorder] Recording saved successfully:', result.mediaItem);
        
        // Add to media library
        dispatch({
          type: 'ADD_MEDIA_ITEM',
          payload: result.mediaItem
        });
        
        // Close recorder
        cleanup();
        onClose();
      } else {
        console.error('[WebcamRecorder] Failed to save recording:', result.error);
        setError(result.error || 'Failed to save recording');
      }
    } catch (err: any) {
      console.error('Failed to save recording:', err);
      setError(err.message || 'Failed to save recording');
    }
  };

  const cleanup = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setIsRecording(false);
    setRecordingTime(0);
    setError(null);
    recordedDurationRef.current = 0; // Reset stored duration
  };

  useEffect(() => {
    if (isOpen) {
      startPreview();
    } else {
      cleanup();
    }
    
    return cleanup;
  }, [isOpen, selectedCamera, selectedMic]);

  if (!isOpen) return null;

  const cameras = devices.filter(d => d.kind === 'videoinput');
  const mics = devices.filter(d => d.kind === 'audioinput');

  return (
    <div className="recorder-modal">
      <div className="recorder-content">
        <div className="recorder-header">
          <h2>📹 Record Webcam</h2>
          <button onClick={() => { cleanup(); onClose(); }} className="close-btn">✕</button>
        </div>
        
        {error && (
          <div className="recorder-error">
            ⚠️ {error}
          </div>
        )}
        
        <div className="recorder-preview">
          <video 
            ref={videoRef} 
            autoPlay 
            muted 
            className="preview-video"
          />
          {isRecording && (
            <div className="recording-indicator">⏺ REC</div>
          )}
        </div>
        
        <div className="recorder-controls">
          {!isRecording ? (
            <>
              <div className="device-selectors">
                <select 
                  value={selectedCamera} 
                  onChange={(e) => setSelectedCamera(e.target.value)}
                  className="device-select"
                >
                  {cameras.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${device.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
                
                <select 
                  value={selectedMic} 
                  onChange={(e) => setSelectedMic(e.target.value)}
                  className="device-select"
                >
                  {mics.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${device.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
              </div>
              
              <button 
                className="record-btn primary" 
                onClick={startRecording}
                disabled={!!error}
              >
                ⏺ Start Recording
              </button>
            </>
          ) : (
            <>
              <div className="recording-time">
                {formatTime(recordingTime)}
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

