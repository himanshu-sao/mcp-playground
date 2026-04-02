import React, { useState, useEffect, useCallback } from 'react';
import {
  ThemeProvider,
  CssBaseline,
  Box,
  Paper,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Snackbar,
  Alert,
  Drawer,
  useMediaQuery,
} from '@mui/material';
import SettingsIcon from '@mui/icons-material/Settings';
import MenuIcon from '@mui/icons-material/Menu';
import { getTheme } from './utils/theme';
import { Chat } from './components/Chat';
import { ModelSelector } from './components/ModelSelector';
import { GenerationOptions } from './components/GenerationOptions';
import { SystemPrompt } from './components/SystemPrompt';
import { McpManager } from './components/McpManager';
import { Settings } from './components/Settings';
import { ConversationActions } from './components/ConversationActions';
import { OllamaErrorModal, ModelNotFoundModal } from './components/ErrorModal';
import { useOllama, useMcp, useUpdateCheck } from './hooks/useOllama';
import { Message, AppSettings, EnvVar } from './types';

const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({
    selected_model: 'llama2',
    temperature: 0.7,
    top_p: 1.0,
    system_prompt: '',
    theme: 'system',
  });
  const [messages, setMessages] = useState<Message[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [envVars, setEnvVars] = useState<EnvVar[]>([]);
  const [toast, setToast] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'warning' }>({
    open: false,
    message: '',
    severity: 'success',
  });
  const [ollamaError, setOllamaError] = useState(false);
  const [modelNotFound, setModelNotFound] = useState(false);
  const [cloudModeEnabled, setCloudModeEnabled] = useState(false);
  const [cloudApiKey, setCloudApiKey] = useState('');
  const [hasCloudKeyFromEnv, setHasCloudKeyFromEnv] = useState(false);
  
  const isMobile = useMediaQuery('(max-width:900px)');
  
  const { 
    isLoading, 
    error, 
    checkOllamaConnection, 
    fetchModels, 
    streamChat, 
    cancelStream,
  } = useOllama({ cloudMode: cloudModeEnabled, cloudApiKey });
  
  const mcp = useMcp();
  const updateCheck = useUpdateCheck();
  const appVersion = '1.0.0';

  useEffect(() => {
    const init = async () => {
      try {
        const loadedSettings = await (await import('@tauri-apps/api/core')).invoke<AppSettings>('load_settings');
        setSettings(loadedSettings);
      } catch {
        // Use defaults
      }
      mcp.refreshStatus();
      updateCheck.checkForUpdates(appVersion);
      
      const hasKey = await (await import('@tauri-apps/api/core')).invoke<boolean>('has_ollama_cloud_key');
      setHasCloudKeyFromEnv(hasKey);
      if (hasKey) {
        setCloudModeEnabled(true);
        const apiKey = await (await import('@tauri-apps/api/core')).invoke<string | null>('get_ollama_cloud_key');
        if (apiKey) {
          setCloudApiKey(apiKey);
        }
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (error) {
      if (error.includes('not found') && error.includes('ollama pull')) {
        setModelNotFound(true);
      } else if (error.includes('Ollama')) {
        setOllamaError(true);
      } else {
        setToast({ open: true, message: error, severity: 'error' });
      }
    }
  }, [error]);

  const handleSaveSettings = async (newSettings: AppSettings) => {
    setSettings(newSettings);
    try {
      await (await import('@tauri-apps/api/core')).invoke('save_settings', { settings: newSettings });
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  };

  const handleSendMessage = useCallback((userMessage: Message) => {
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);

    let assistantContent = '';
    const messageIndex = newMessages.length;

    streamChat(
      settings.selected_model,
      newMessages.filter((m) => m.role === 'user'),
      settings.temperature,
      settings.top_p,
      settings.system_prompt,
      (chunk) => {
        assistantContent += chunk;
        const updatedMessages = [...newMessages];
        if (updatedMessages[messageIndex]?.role === 'assistant') {
          updatedMessages[messageIndex] = {
            ...updatedMessages[messageIndex],
            content: assistantContent,
          };
        } else {
          updatedMessages.push({
            role: 'assistant',
            content: assistantContent,
            timestamp: Date.now(),
          });
        }
        setMessages(updatedMessages);
      },
      () => {
        setToast({ open: true, message: 'Response complete', severity: 'success' });
      }
    );
  }, [messages, settings, streamChat]);

  const handleCancel = () => {
    cancelStream();
  };

  const handleLoadConversation = (loadedMessages: Message[]) => {
    setMessages(loadedMessages);
    setToast({ open: true, message: 'Conversation loaded', severity: 'success' });
  };

  const handleStartMcp = async (extraEnvVars: Record<string, string>, mcpConfig?: { mcp_servers: Record<string, { command: string; args: string[]; env?: Record<string, string> }> }) => {
    await mcp.startMcp(extraEnvVars, mcpConfig || null);
  };

  const theme = getTheme(settings.theme as 'light' | 'dark' | 'system');

  const sidebar = (
    <Box sx={{ p: 2, height: '100%', overflow: 'auto' }}>
      <ModelSelector
        selectedModel={settings.selected_model}
        onModelChange={(model) => setSettings({ ...settings, selected_model: model })}
        onFetchModels={fetchModels}
        checkConnection={checkOllamaConnection}
      />

      <GenerationOptions
        temperature={settings.temperature}
        topP={settings.top_p}
        onTemperatureChange={(temp) => setSettings({ ...settings, temperature: temp })}
        onTopPChange={(topP) => setSettings({ ...settings, top_p: topP })}
      />

      <SystemPrompt
        value={settings.system_prompt}
        onChange={(system_prompt) => setSettings({ ...settings, system_prompt })}
      />

      <ConversationActions
        messages={messages}
        onLoadConversation={handleLoadConversation}
      />

      <McpManager
        status={mcp.status}
        isInstalling={mcp.isInstalling}
        isStarting={mcp.isStarting}
        installProgress={mcp.installProgress}
        error={mcp.error}
        onStart={handleStartMcp}
        onStop={mcp.stopMcp}
        onGetLogLines={mcp.getLogLines}
        runtimeEnvVars={envVars}
      />
    </Box>
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
        <AppBar position="static" elevation={0}>
          <Toolbar>
            <IconButton
              color="inherit"
              edge="start"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              sx={{ mr: 2 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
              MCP Playground
            </Typography>
            <IconButton
              color="inherit"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
            >
              <SettingsIcon />
            </IconButton>
          </Toolbar>
        </AppBar>

        <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {!isMobile && sidebarOpen && (
            <Paper
              elevation={0}
              sx={{
                width: 320,
                borderRight: 1,
                borderColor: 'divider',
                overflow: 'auto',
                flexShrink: 0,
              }}
            >
              {sidebar}
            </Paper>
          )}

          {isMobile && sidebarOpen && (
            <Drawer
              anchor="left"
              open={sidebarOpen}
              onClose={() => setSidebarOpen(false)}
            >
              <Box sx={{ width: 320, height: '100%', overflow: 'auto' }}>
                {sidebar}
              </Box>
            </Drawer>
          )}

          <Box
            sx={{
              flex: 1,
              p: 2,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Chat
              messages={messages}
              onSendMessage={handleSendMessage}
              onCancel={handleCancel}
              isLoading={isLoading}
              selectedModel={settings.selected_model}
            />
          </Box>
        </Box>

        <Settings
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          onSaveSettings={handleSaveSettings}
          updateAvailable={updateCheck.updateAvailable}
          onCheckUpdates={() => updateCheck.checkForUpdates(appVersion)}
          isCheckingUpdates={updateCheck.isChecking}
          runtimeEnvVars={envVars}
          onRuntimeEnvVarsChange={setEnvVars}
          cloudModeEnabled={cloudModeEnabled}
          onCloudModeChange={setCloudModeEnabled}
          cloudApiKey={cloudApiKey}
          onCloudApiKeyChange={setCloudApiKey}
          hasCloudKeyFromEnv={hasCloudKeyFromEnv}
        />

        <OllamaErrorModal
          open={ollamaError}
          onClose={() => setOllamaError(false)}
          onRetry={async () => {
            const connected = await checkOllamaConnection();
            if (connected) {
              setOllamaError(false);
            }
          }}
        />

        <ModelNotFoundModal
          open={modelNotFound}
          onClose={() => setModelNotFound(false)}
          modelName={settings.selected_model}
        />

        <Snackbar
          open={toast.open}
          autoHideDuration={3000}
          onClose={() => setToast({ ...toast, open: false })}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            onClose={() => setToast({ ...toast, open: false })}
            severity={toast.severity}
            sx={{ width: '100%' }}
          >
            {toast.message}
          </Alert>
        </Snackbar>
      </Box>
    </ThemeProvider>
  );
};

export default App;
