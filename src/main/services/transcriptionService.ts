import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from '@ffmpeg-installer/ffmpeg';
import { writeFile, unlink, readFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';
import FormData from 'form-data';
import fetch from 'node-fetch';
import { TranscriptData } from '../../shared/types';

// Configure FFmpeg
ffmpeg.setFfmpegPath(ffmpegPath.path);

export class TranscriptionService {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * Extract audio from video file and save as MP3
   */
  private async extractAudio(videoPath: string): Promise<string> {
    const audioPath = join(tmpdir(), `${randomUUID()}.mp3`);

    console.log('[Transcription] Step 1/3: Extracting audio from video...');
    console.log('[Transcription] Input:', videoPath);
    console.log('[Transcription] Output:', audioPath);

    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      ffmpeg(videoPath)
        .noVideo()
        .audioCodec('libmp3lame')
        .audioBitrate('128k')
        .audioChannels(1) // Mono for smaller file size
        .audioFrequency(16000) // 16kHz is optimal for Whisper
        .output(audioPath)
        .on('progress', (progress) => {
          if (progress.percent) {
            console.log(`[Transcription] Audio extraction: ${Math.round(progress.percent)}%`);
          }
        })
        .on('end', () => {
          const duration = ((Date.now() - startTime) / 1000).toFixed(1);
          console.log(`[Transcription] ✓ Audio extracted in ${duration}s`);
          resolve(audioPath);
        })
        .on('error', (err) => {
          console.error('[Transcription] ✗ Audio extraction failed:', err.message);
          reject(err);
        })
        .run();
    });
  }

  /**
   * Transcribe audio file using OpenAI Whisper API
   */
  private async transcribeAudio(audioPath: string): Promise<TranscriptData> {
    console.log('[Transcription] Step 2/3: Sending audio to Whisper API...');
    
    try {
      const startTime = Date.now();
      
      // Read the audio file
      const audioBuffer = await readFile(audioPath);
      const fileSizeMB = (audioBuffer.length / (1024 * 1024)).toFixed(2);
      console.log(`[Transcription] Audio file size: ${fileSizeMB} MB`);

      // Create form data
      const formData = new FormData();
      formData.append('file', audioBuffer, {
        filename: 'audio.mp3',
        contentType: 'audio/mpeg',
      });
      formData.append('model', 'whisper-1');
      formData.append('response_format', 'verbose_json'); // Get detailed response with segments

      console.log('[Transcription] Calling Whisper API (this may take 5-30 seconds)...');
      
      // Make API request
      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          ...formData.getHeaders(),
        },
        body: formData,
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('[Transcription] ✗ Whisper API error:', response.status, error);
        throw new Error(`Whisper API error: ${response.status} - ${error}`);
      }

      const data = await response.json() as any;
      const duration = ((Date.now() - startTime) / 1000).toFixed(1);

      console.log(`[Transcription] ✓ Transcription complete in ${duration}s`);
      console.log('[Transcription] Results:', {
        textLength: `${data.text?.length} characters`,
        language: data.language?.toUpperCase(),
        duration: `${data.duration?.toFixed(1)}s`,
        segments: data.segments?.length,
      });

      return {
        text: data.text,
        language: data.language,
        duration: data.duration,
        segments: data.segments?.map((seg: any) => ({
          start: seg.start,
          end: seg.end,
          text: seg.text,
        })),
      };
    } catch (error) {
      console.error('[Transcription] ✗ Whisper API call failed:', error);
      throw error;
    }
  }

  /**
   * Transcribe video file and return transcript
   * This is the main public method
   */
  async transcribeVideo(videoPath: string): Promise<TranscriptData> {
    let audioPath: string | null = null;
    const overallStartTime = Date.now();

    try {
      console.log('[Transcription] ═══════════════════════════════════════');
      console.log('[Transcription] Starting transcription pipeline');
      console.log('[Transcription] Video:', videoPath);
      console.log('[Transcription] ═══════════════════════════════════════');

      // Step 1: Extract audio from video
      audioPath = await this.extractAudio(videoPath);

      // Step 2: Transcribe using Whisper API
      const transcript = await this.transcribeAudio(audioPath);

      const totalDuration = ((Date.now() - overallStartTime) / 1000).toFixed(1);
      console.log('[Transcription] ═══════════════════════════════════════');
      console.log(`[Transcription] ✓ Pipeline complete in ${totalDuration}s`);
      console.log('[Transcription] Summary:');
      console.log(`[Transcription]   - Text: ${transcript.text.length} characters`);
      console.log(`[Transcription]   - Language: ${transcript.language?.toUpperCase() || 'Unknown'}`);
      console.log(`[Transcription]   - Segments: ${transcript.segments?.length || 0}`);
      console.log('[Transcription] ═══════════════════════════════════════');

      return transcript;
    } finally {
      // Clean up temporary audio file
      if (audioPath) {
        try {
          await unlink(audioPath);
          console.log('[Transcription] Step 3/3: Cleaned up temp audio file');
        } catch (err) {
          console.warn('[Transcription] Warning: Failed to clean up temp file:', err);
        }
      }
    }
  }

  /**
   * Save transcript to file alongside video metadata
   */
  async saveTranscript(metadataPath: string, transcript: TranscriptData): Promise<void> {
    try {
      console.log('[Transcription] Saving transcript to:', metadataPath);
      
      // Read existing metadata
      const metadataContent = await readFile(metadataPath, 'utf-8');
      const metadata = JSON.parse(metadataContent);

      // Add transcript
      metadata.transcript = transcript;

      // Write back
      await writeFile(metadataPath, JSON.stringify(metadata, null, 2));
      console.log('[Transcription] ✓ Transcript saved to metadata file');
    } catch (error) {
      console.error('[Transcription] ✗ Failed to save transcript:', error);
      throw error;
    }
  }
}

/**
 * Factory function to create transcription service
 * Retrieves API key from secure storage
 */
export async function createTranscriptionService(
  secureStorage: any
): Promise<TranscriptionService | null> {
  try {
    const apiKey = await secureStorage.getAPIKey('openai');
    
    if (!apiKey) {
      console.error('[Transcription] No OpenAI API key found');
      return null;
    }

    console.log('[Transcription] ✓ OpenAI API key retrieved successfully');
    return new TranscriptionService(apiKey);
  } catch (error) {
    console.error('[Transcription] Failed to create transcription service:', error);
    return null;
  }
}

