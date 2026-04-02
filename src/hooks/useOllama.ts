import { useState, useCallback, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Message, ModelList, McpStatus, AppSettings, LogLines } from '../types';
import { buildChatPayload } from '../utils/helpers';

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
const OLLAMA_CLOUD_URL = 'https://api.ollama.ai';

export interface OllamaOptions {
  cloudMode?: boolean;
  cloudApiKey?: string;
}

export function useOllama(options: OllamaOptions = {}) {
  const { cloudMode = false, cloudApiKey = '' } = options;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const getBaseUrl = useCallback(() => {
    return cloudMode ? OLLAMA_CLOUD_URL : OLLAMA_BASE_URL;
  }, [cloudMode]);

  const getHeaders = useCallback(() => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (cloudMode && cloudApiKey) {
      headers['Authorization'] = `Bearer ${cloudApiKey}`;
    }
    return headers;
  }, [cloudMode, cloudApiKey]);

  const checkOllamaConnection = useCallback(async (): Promise<boolean> => {
    if (cloudMode) {
      return true;
    }
    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }, [cloudMode]);

  const fetchModels = useCallback(async (): Promise<ModelList> => {
    if (cloudMode) {
      console.log('[Cloud Mode] fetchModels called, apiKey:', cloudApiKey ? 'set' : 'empty');
      const baseUrl = getBaseUrl();
      const headers = getHeaders();
      console.log('[Cloud Mode] Request to:', `${baseUrl}/api/tags`);
      console.log('[Cloud Mode] Headers:', headers);
      try {
        const response = await fetch(`${baseUrl}/api/tags`, { headers });
        console.log('[Cloud Mode] Response status:', response.status);
        if (response.ok) {
          const data = await response.json();
          console.log('[Cloud Mode] Models:', data);
          return data;
        } else {
          const text = await response.text();
          console.log('[Cloud Mode] Error response:', text);
        }
      } catch (err) {
        console.log('[Cloud Mode] Fetch error:', err);
      }
      return { models: [] };
    }
    const connected = await checkOllamaConnection();
    if (!connected) {
      throw new Error('Ollama is not running. Please start Ollama with: ollama serve');
    }
    
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    if (!response.ok) {
      throw new Error('Failed to fetch models');
    }
    return response.json();
  }, [cloudMode, getBaseUrl, getHeaders, checkOllamaConnection]);

  const streamChat = useCallback(async (
    model: string,
    messages: Message[],
    temperature: number,
    topP: number,
    systemPrompt: string,
    onChunk: (content: string) => void,
    onComplete: () => void
  ): Promise<void> => {
    setIsLoading(true);
    setError(null);
    
    abortControllerRef.current = new AbortController();
    
    try {
      const payload = buildChatPayload(model, messages, temperature, topP, systemPrompt);
      const baseUrl = getBaseUrl();
      const headers = getHeaders();
      
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: abortControllerRef.current.signal,
      });
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(`Model not found. Pull it with: ollama pull ${model}`);
        }
        const errorText = await response.text();
        throw new Error(`HTTP error ${response.status}: ${errorText}`);
      }
      
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }
      
      const decoder = new TextDecoder();
      let buffer = '';
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (line.trim()) {
            try {
              const data = JSON.parse(line);
              if (data.message?.content) {
                onChunk(data.message.content);
              }
              if (data.done) {
                onComplete();
                setIsLoading(false);
                return;
              }
            } catch {
            }
          }
        }
      }
      
      onComplete();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setError('Request cancelled');
      } else {
        setError((err as Error).message);
      }
    } finally {
      setIsLoading(false);
    }
  }, [getBaseUrl, getHeaders]);

  const cancelStream = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  }, []);

  return {
    isLoading,
    error,
    checkOllamaConnection,
    fetchModels,
    streamChat,
    cancelStream,
  };
}

export function useMcp() {
  const [status, setStatus] = useState<McpStatus>({
    running: false,
    pid: null,
    url: '',
    crashed: false,
  });
  const [isInstalling, setIsInstalling] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [installProgress, setInstallProgress] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const newStatus = await invoke<McpStatus>('get_mcp_status');
      setStatus(newStatus);
    } catch (err) {
      console.error('Failed to get MCP status:', err);
    }
  }, []);

  const installMcp = useCallback(async (): Promise<void> => {
    setIsInstalling(true);
    setError(null);
    setInstallProgress('Cloning MCP repository...');
    
    try {
      await invoke<string>('install_mcp');
      setInstallProgress('Installation complete!');
    } catch (err) {
      setError((err as Error).message);
      setInstallProgress('');
    } finally {
      setIsInstalling(false);
    }
  }, []);

  const startMcp = useCallback(async (extraEnvVars: Record<string, string> = {}, mcpConfig: { mcp_servers: Record<string, { command: string; args: string[]; env?: Record<string, string> }> } | null = null): Promise<void> => {
    setIsStarting(true);
    setError(null);
    
    try {
      const pid = await invoke<number>('start_mcp', { extraEnvVars, mcpConfig });
      setStatus({
        running: true,
        pid,
        url: 'http://localhost:8080',
        crashed: false,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsStarting(false);
    }
  }, []);

  const stopMcp = useCallback(async (): Promise<void> => {
    setError(null);
    
    try {
      await invoke('stop_mcp');
      setStatus({
        running: false,
        pid: null,
        url: '',
        crashed: false,
      });
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  const getLogLines = useCallback(async (offset: number = 0, limit: number = 500): Promise<LogLines> => {
    return invoke<LogLines>('get_mcp_log_lines', { offset, limit });
  }, []);

  return {
    status,
    isInstalling,
    isStarting,
    installProgress,
    error,
    refreshStatus,
    installMcp,
    startMcp,
    stopMcp,
    getLogLines,
  };
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>({
    selected_model: 'llama2',
    temperature: 0.7,
    top_p: 1.0,
    system_prompt: '',
    theme: 'system',
  });
  const [isLoading, setIsLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const loaded = await invoke<AppSettings>('load_settings');
      setSettings(loaded);
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveSettings = useCallback(async (newSettings: AppSettings) => {
    try {
      await invoke('save_settings', { settings: newSettings });
      setSettings(newSettings);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }, []);

  return {
    settings,
    isLoading,
    loadSettings,
    saveSettings,
  };
}

export function useUpdateCheck() {
  const [updateAvailable, setUpdateAvailable] = useState<{
    version: string;
    url: string;
  } | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkForUpdates = useCallback(async (currentVersion: string, githubUser: string = 'your-username') => {
    setIsChecking(true);
    try {
      const response = await fetch(
        `https://api.github.com/repos/${githubUser}/mcp-playground/releases/latest`
      );
      if (response.ok) {
        const data = await response.json();
        const latestVersion = data.tag_name?.replace(/^v/, '') || '0.0.0';
        const current = currentVersion.replace(/^v/, '');
        
        if (compareVersions(latestVersion, current) > 0) {
          const asset = data.assets?.find((a: { name: string }) => 
            a.name.includes(getPlatformAsset())
          );
          setUpdateAvailable({
            version: latestVersion,
            url: asset?.browser_download_url || data.html_url,
          });
        }
      }
    } catch {
      console.error('Failed to check for updates');
    } finally {
      setIsChecking(false);
    }
  }, []);

  return {
    updateAvailable,
    isChecking,
    checkForUpdates,
  };
}

function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map(Number);
  const partsB = b.split('.').map(Number);
  
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const numA = partsA[i] || 0;
    const numB = partsB[i] || 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
}

function getPlatformAsset(): string {
  const platform = navigator.userAgent;
  if (platform.includes('Win')) return 'windows';
  if (platform.includes('Mac')) return 'macos';
  return 'linux';
}
