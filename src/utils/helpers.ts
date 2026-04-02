import { Message, ChatRequest } from '../types';

export function buildChatPayload(
  model: string,
  messages: Message[],
  temperature: number,
  topP: number,
  systemPrompt: string
): ChatRequest {
  const requestMessages: Message[] = [];
  
  if (systemPrompt.trim()) {
    requestMessages.push({
      role: 'system',
      content: systemPrompt,
      timestamp: Date.now(),
    });
  }
  
  requestMessages.push(...messages);
  
  const payload: ChatRequest = {
    model,
    messages: requestMessages,
    stream: true,
    options: {
      temperature,
    },
  };

  if (topP !== 1.0) {
    payload.options!.top_p = topP;
  }

  return payload;
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString([], { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}
