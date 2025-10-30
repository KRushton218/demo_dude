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
        console.error(`Failed to retrieve ${this.provider} API key`);
        return false;
      }

      this.apiKey = result.apiKey;
      return true;
    } catch (error) {
      console.error(`Failed to initialize AI service for ${this.provider}:`, error);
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
   * Example: Generate a video description
   * This demonstrates how future AI features could work
   */
  async generateVideoDescription(videoTitle: string, duration: number): Promise<string> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: 'You are a helpful assistant that generates concise video descriptions.',
      },
      {
        role: 'user',
        content: `Generate a brief, engaging description for a video titled "${videoTitle}" that is ${duration} seconds long.`,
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
  const service = new AIService({ provider, model });
  const initialized = await service.initialize();
  
  if (!initialized) {
    console.error(`Failed to initialize AI service for ${provider}`);
    return null;
  }

  return service;
}

