import { buildChatPayload } from '../utils/helpers';
import { Message } from '../types';

describe('buildChatPayload', () => {
  it('should create a basic chat payload with model and messages', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
      { role: 'assistant', content: 'Hi there!', timestamp: 2000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, '');

    expect(result).toEqual({
      model: 'llama2',
      messages: messages,
      stream: true,
      options: {
        temperature: 0.7,
      },
    });
  });

  it('should prepend system message when systemPrompt is provided', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, 'You are a helpful assistant.');

    expect(result.messages).toHaveLength(2);
    expect(result.messages[0]).toEqual({
      role: 'system',
      content: 'You are a helpful assistant.',
      timestamp: expect.any(Number),
    });
    expect(result.messages[1]).toEqual({
      role: 'user',
      content: 'Hello',
      timestamp: 1000,
    });
  });

  it('should include top_p when not equal to 1.0', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.8, 0.9, '');

    expect(result.options).toEqual({
      temperature: 0.8,
      top_p: 0.9,
    });
  });

  it('should not include top_p when equal to 1.0', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, '');

    expect(result.options).toEqual({
      temperature: 0.7,
    });
    expect(result.options).not.toHaveProperty('top_p');
  });

  it('should handle empty messages array', () => {
    const result = buildChatPayload('llama2', [], 0.7, 1.0, '');

    expect(result.model).toBe('llama2');
    expect(result.messages).toHaveLength(0);
    expect(result.stream).toBe(true);
  });

  it('should handle system prompt with leading/trailing whitespace', () => {
    const messages: Message[] = [];
    const result = buildChatPayload('llama2', messages, 0.7, 1.0, '  You are helpful.  ');

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].content).toBe('  You are helpful.  ');
  });

  it('should handle system prompt that is only whitespace', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, '   ');

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toEqual({
      role: 'user',
      content: 'Hello',
      timestamp: 1000,
    });
  });

  it('should create the exact JSON payload expected by Ollama', () => {
    const messages: Message[] = [
      { role: 'user', content: 'What is 2+2?', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, 'You are a math tutor.');

    const jsonPayload = JSON.stringify(result);
    const parsed = JSON.parse(jsonPayload);

    expect(parsed).toEqual({
      model: 'llama2',
      messages: [
        { role: 'system', content: 'You are a math tutor.' },
        { role: 'user', content: 'What is 2+2?' },
      ],
      stream: true,
      options: {
        temperature: 0.7,
      },
    });
  });

  it('should create payload with custom temperature and top_p', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Tell me a story', timestamp: 1000 },
    ];

    const result = buildChatPayload('mistral', messages, 1.5, 0.95, '');

    expect(result).toEqual({
      model: 'mistral',
      messages: messages,
      stream: true,
      options: {
        temperature: 1.5,
        top_p: 0.95,
      },
    });
  });

  it('should preserve original message timestamps', () => {
    const timestamp = 1699999999000;
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp },
      { role: 'assistant', content: 'Hi', timestamp: timestamp + 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, '');

    expect(result.messages[0].timestamp).toBe(timestamp);
    expect(result.messages[1].timestamp).toBe(timestamp + 1000);
  });

  it('should handle different models correctly', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const models = ['llama2', 'mistral', 'codellama', 'phi:latest'];

    models.forEach((model) => {
      const result = buildChatPayload(model, messages, 0.7, 1.0, '');
      expect(result.model).toBe(model);
    });
  });

  it('should handle minimum temperature (0)', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0, 1.0, '');

    expect(result.options?.temperature).toBe(0);
  });

  it('should handle maximum temperature (2)', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 2, 1.0, '');

    expect(result.options?.temperature).toBe(2);
  });

  it('should handle minimum top_p (0)', () => {
    const messages: Message[] = [
      { role: 'user', content: 'Hello', timestamp: 1000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 0, '');

    expect(result.options?.top_p).toBe(0);
  });

  it('should handle multiple user and assistant messages', () => {
    const messages: Message[] = [
      { role: 'user', content: 'First question', timestamp: 1000 },
      { role: 'assistant', content: 'First answer', timestamp: 2000 },
      { role: 'user', content: 'Follow-up', timestamp: 3000 },
      { role: 'assistant', content: 'Follow-up answer', timestamp: 4000 },
    ];

    const result = buildChatPayload('llama2', messages, 0.7, 1.0, '');

    expect(result.messages).toHaveLength(4);
    expect(result.messages.map((m) => m.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
    ]);
  });
});
