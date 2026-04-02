export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: number;
}

export interface ChatRequest {
  model: string;
  messages: Message[];
  stream: boolean;
  options?: {
    temperature?: number;
    top_p?: number;
  };
}

export interface ChatResponseChunk {
  model: string;
  created_at: string;
  message: {
    role: 'assistant';
    content: string;
  };
  done: boolean;
}

export interface ModelInfo {
  name: string;
  modified_at?: string;
  size?: number;
}

export interface ModelList {
  models: ModelInfo[];
}

export interface AppSettings {
  selected_model: string;
  temperature: number;
  top_p: number;
  system_prompt: string;
  theme: string;
}

export interface McpStatus {
  running: boolean;
  pid: number | null;
  url: string;
  crashed: boolean;
}

export interface LogLines {
  lines: string[];
  total_lines: number;
}

export interface EnvVar {
  key: string;
  value: string;
}
