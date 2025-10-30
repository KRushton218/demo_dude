import { AIProvider } from '../../shared/types';

/**
 * AI Service Client
 * 
 * This service demonstrates how to make API calls to AI providers
 * using securely stored API keys.
 * 
 * Note: API calls are made from the renderer process, but keys are
 * retrieved securely from the main process via IPC.
 */

interface AIServiceOptions {
  provider: AIProvider;
  model?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ChatResponse {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export class AIService {
  private provider: AIProvider;
  private apiKey: string | null = null;
  private model: string;

  constructor(options: AIServiceOptions) {
    this.provider = options.provider;
    this.model = options.model || this.getDefaultModel();
  }

  private getDefaultModel(): string {
    switch (this.provider) {
      case 'anthropic':
        return 'claude-3-5-sonnet-20241022';
      case 'openai':
        return 'gpt-4-turbo-preview';
      default:
        return '';
    }
  }

  /**
   * Initialize the service by retrieving the API key
   */
  async initialize(): Promise<boolean> {
    try {
      const result = await window.electronAPI.apiKey.get(this.provider);
      
      if (!result.success || !result.apiKey) {
        console.log(`[AI] No ${this.provider} API key found`);
        return false;
      }

      this.apiKey = result.apiKey;
      console.log(`[AI] ✓ Using ${this.provider} (${this.model})`);
      return true;
    } catch (error) {
      console.log(`[AI] Failed to initialize ${this.provider}:`, error);
      return false;
    }
  }

  /**
   * Check if the service is initialized with a valid API key
   */
  isReady(): boolean {
    return this.apiKey !== null;
  }

  /**
   * Send a chat message to the AI service
   */
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    if (!this.isReady()) {
      throw new Error('AI service not initialized. Call initialize() first.');
    }

    switch (this.provider) {
      case 'anthropic':
        return this.chatAnthropic(messages);
      case 'openai':
        return this.chatOpenAI(messages);
      default:
        throw new Error(`Unsupported provider: ${this.provider}`);
    }
  }

  /**
   * Make a chat request to Anthropic's Claude API
   */
  private async chatAnthropic(messages: ChatMessage[]): Promise<ChatResponse> {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages.filter(m => m.role !== 'system'),
        system: messages.find(m => m.role === 'system')?.content,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error: ${response.status} - ${error}`);
    }

    const data = await response.json();

    return {
      content: data.content[0].text,
      usage: {
        inputTokens: data.usage.input_tokens,
        outputTokens: data.usage.output_tokens,
      },
    };
  }

  /**
   * Make a chat request to OpenAI's API
   */
  private async chatOpenAI(messages: ChatMessage[]): Promise<ChatResponse> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }

    const data = await response.json();

    return {
      content: data.choices[0].message.content,
      usage: {
        inputTokens: data.usage.prompt_tokens,
        outputTokens: data.usage.completion_tokens,
      },
    };
  }

  /**
   * Analyze keystroke patterns to infer activity type
   */
  private analyzeKeystrokes(keystrokes: Array<{ time: number; keys: string[] }>): {
    commonShortcuts: string[];
    copyPasteCount: number;
    commandPaletteCount: number;
    navigationKeyCount: number;
    activityDensity: 'low' | 'medium' | 'high';
    inferredActivity: string;
  } {
    const shortcuts = keystrokes.map(k => k.keys.join('+'));
    const shortcutCounts = new Map<string, number>();
    
    shortcuts.forEach(shortcut => {
      shortcutCounts.set(shortcut, (shortcutCounts.get(shortcut) || 0) + 1);
    });

    // Get most common shortcuts
    const commonShortcuts = Array.from(shortcutCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([shortcut]) => shortcut);

    // Count specific patterns
    const copyPasteCount = shortcuts.filter(s => 
      s.includes('Cmd+C') || s.includes('Cmd+V') || s.includes('Ctrl+C') || s.includes('Ctrl+V')
    ).length;

    const commandPaletteCount = shortcuts.filter(s =>
      s.includes('Cmd+K') || s.includes('Cmd+Shift+P') || s.includes('Ctrl+K') || s.includes('Ctrl+Shift+P')
    ).length;

    const navigationKeyCount = shortcuts.filter(s =>
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].some(key => s.includes(key))
    ).length;

    // Determine activity density (keystrokes per minute)
    const duration = keystrokes.length > 0 ? keystrokes[keystrokes.length - 1].time : 1;
    const keystrokesPerMinute = (keystrokes.length / duration) * 60;
    const activityDensity: 'low' | 'medium' | 'high' = 
      keystrokesPerMinute < 10 ? 'low' : keystrokesPerMinute < 30 ? 'medium' : 'high';

    // Infer activity type
    let inferredActivity = 'General demonstration';
    if (commandPaletteCount > 3) {
      inferredActivity = 'Code editing or IDE usage';
    } else if (copyPasteCount > 5) {
      inferredActivity = 'Data entry or content editing';
    } else if (navigationKeyCount > 10) {
      inferredActivity = 'UI navigation or browsing';
    }

    return {
      commonShortcuts,
      copyPasteCount,
      commandPaletteCount,
      navigationKeyCount,
      activityDensity,
      inferredActivity
    };
  }

  /**
   * Generate a smart title for a video using transcript and keystroke analysis
   */
  async generateSmartTitle(data: {
    duration: number;
    recordingType: 'recording' | 'imported';
    transcript?: string;
    keystrokes?: Array<{ time: number; keys: string[] }>;
    clicks?: Array<{ time: number; x: number; y: number; button: string }>;
    currentName?: string;
  }): Promise<string> {
    const durationStr = `${Math.floor(data.duration / 60)}m${Math.floor(data.duration % 60)}s`;
    
    let contextInfo = `Duration: ${durationStr}\n`;
    contextInfo += `Type: ${data.recordingType}\n`;

    // Add keystroke analysis if available
    if (data.keystrokes && data.keystrokes.length > 0) {
      const patterns = this.analyzeKeystrokes(data.keystrokes);
      contextInfo += `\nActivity Analysis:\n`;
      contextInfo += `- Total keystrokes: ${data.keystrokes.length}\n`;
      contextInfo += `- Common shortcuts: ${patterns.commonShortcuts.slice(0, 3).join(', ')}\n`;
      contextInfo += `- Activity type: ${patterns.inferredActivity}\n`;
      contextInfo += `- Activity level: ${patterns.activityDensity}\n`;
    }

    if (data.clicks && data.clicks.length > 0) {
      contextInfo += `- Total clicks: ${data.clicks.length}\n`;
    }

    // Add transcript if available
    if (data.transcript) {
      const transcriptPreview = data.transcript.length > 500 
        ? data.transcript.substring(0, 500) + '...' 
        : data.transcript;
      contextInfo += `\nTranscript:\n"${transcriptPreview}"\n`;
    }

    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `You are an expert at creating concise, professional titles for technical demo videos. 
Your titles should be:
- Under 60 characters
- Descriptive and specific
- Professional but clear
- Focused on what the video demonstrates

Examples of good titles:
- "VS Code Setup - Python Development Environment"
- "Stripe Payment Integration Tutorial"
- "Figma Component Design - Button Variants"
- "API Testing with Postman - Authentication Flow"
- "Database Migration - Adding User Roles"`,
      },
      {
        role: 'user',
        content: `Generate ONE professional title for this technical demo video:

${contextInfo}

Current name: "${data.currentName || 'Untitled'}"

Return ONLY the title, nothing else. No quotes, no explanations.`,
      },
    ];

    const response = await this.chat(messages);
    return response.content.trim().replace(/^["']|["']$/g, ''); // Remove quotes if present
  }

  /**
   * Generate a video description (can be used for exports/sharing)
   */
  async generateVideoDescription(videoTitle: string, duration: number, transcript?: string): Promise<string> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: 'You are a helpful assistant that generates concise, professional video descriptions for technical demos.',
      },
      {
        role: 'user',
        content: `Generate a brief description (2-3 sentences) for a video titled "${videoTitle}" that is ${Math.floor(duration / 60)} minutes ${Math.floor(duration % 60)} seconds long.${transcript ? `\n\nTranscript excerpt: "${transcript.substring(0, 300)}..."` : ''}`,
      },
    ];

    const response = await this.chat(messages);
    return response.content;
  }

  /**
   * Example: Suggest video improvements
   * This demonstrates how AI could analyze video structure
   */
  async suggestImprovements(videoStructure: {
    clipCount: number;
    totalDuration: number;
    hasTransitions: boolean;
  }): Promise<string[]> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: 'You are a video editing expert. Provide 3-5 brief, actionable suggestions to improve video quality.',
      },
      {
        role: 'user',
        content: `Analyze this video structure and suggest improvements:
- Number of clips: ${videoStructure.clipCount}
- Total duration: ${videoStructure.totalDuration} seconds
- Has transitions: ${videoStructure.hasTransitions ? 'Yes' : 'No'}

Provide suggestions as a JSON array of strings.`,
      },
    ];

    const response = await this.chat(messages);
    
    try {
      return JSON.parse(response.content);
    } catch {
      // Fallback if response isn't valid JSON
      return response.content.split('\n').filter(line => line.trim().length > 0);
    }
  }
}

/**
 * Factory function to create and initialize an AI service
 */
export async function createAIService(provider: AIProvider, model?: string): Promise<AIService | null> {
  console.log(`[AI] Attempting to initialize ${provider}...`);
  const service = new AIService({ provider, model });
  const initialized = await service.initialize();
  
  if (!initialized) {
    return null;
  }

  return service;
}

