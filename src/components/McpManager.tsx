import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  LinearProgress,
  Chip,
  Alert,
  IconButton,
  Tooltip,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import CloudQueueIcon from '@mui/icons-material/CloudQueue';
import CodeIcon from '@mui/icons-material/Code';
import GetAppIcon from '@mui/icons-material/GetApp';
import { invoke } from '@tauri-apps/api/core';
import { McpStatus, EnvVar } from '../types';
import { LogViewer } from './LogViewer';

interface McpServerConfig {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

interface McpConfig {
  mcp_servers: Record<string, McpServerConfig>;
}

interface McpManagerProps {
  status: McpStatus;
  isInstalling: boolean;
  isStarting: boolean;
  installProgress: string;
  error: string | null;
  onStart: (extraEnvVars: Record<string, string>, mcpConfig?: McpConfig) => Promise<void>;
  onStop: () => Promise<void>;
  onGetLogLines: (offset: number, limit: number) => Promise<{ lines: string[]; total_lines: number }>;
  runtimeEnvVars: EnvVar[];
}

export const McpManager: React.FC<McpManagerProps> = ({
  status,
  isInstalling,
  isStarting,
  installProgress,
  error,
  onStart,
  onStop,
  onGetLogLines,
  runtimeEnvVars,
}) => {
  const [showLogViewer, setShowLogViewer] = useState(false);
  const [showConfigDialog, setShowConfigDialog] = useState(false);
  const [configJson, setConfigJson] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);
  const [mcpConfig, setMcpConfig] = useState<McpConfig | null>(null);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const config = await invoke<McpConfig>('load_mcp_config');
        if (config && Object.keys(config.mcp_servers).length > 0) {
          setMcpConfig(config);
          setConfigJson(JSON.stringify(config, null, 2));
        }
      } catch {
        // No config saved yet
      }
    };
    loadConfig();
  }, []);

  const handleLoadSampleConfig = async () => {
    try {
      const sample = await invoke<string>('get_sample_mcp_config');
      setConfigJson(sample);
      setConfigError(null);
    } catch (err) {
      setConfigError('Failed to load sample config');
    }
  };

  const handleSaveConfig = async () => {
    try {
      const parsed = JSON.parse(configJson) as McpConfig;
      if (!parsed.mcp_servers || typeof parsed.mcp_servers !== 'object') {
        setConfigError('Invalid config: must have "mcp_servers" object');
        return;
      }
      await invoke('save_mcp_config', { config: parsed });
      setMcpConfig(parsed);
      setShowConfigDialog(false);
      setConfigError(null);
    } catch (err) {
      setConfigError('Invalid JSON format');
    }
  };

  const handleStart = async () => {
    const extraVars: Record<string, string> = {};
    runtimeEnvVars.forEach((v) => {
      if (v.key && v.value) {
        extraVars[v.key] = v.value;
      }
    });

    await onStart(extraVars, mcpConfig || undefined);
  };

  const getStatusLabel = (): string => {
    if (status.crashed) {
      return 'Crashed (see log)';
    }
    if (status.running && status.pid) {
      return `Running on ${status.url} (PID ${status.pid})`;
    }
    return 'Not running';
  };

  const getStatusColor = (): 'default' | 'success' | 'error' => {
    if (status.crashed) return 'error';
    if (status.running) return 'success';
    return 'default';
  };

  return (
    <>
      <Paper elevation={1} sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="body1" fontWeight={500} component="h2">
            MCP Server Manager
          </Typography>
          <Chip
            label={getStatusLabel()}
            color={getStatusColor()}
            size="small"
            icon={status.running ? <CloudQueueIcon /> : <CloudOffIcon />}
            aria-label={`MCP status: ${getStatusLabel()}`}
          />
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => {}}>
            {error}
          </Alert>
        )}

        {isInstalling && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {installProgress}
            </Typography>
            <LinearProgress aria-label="MCP installation progress" />
          </Box>
        )}

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          <Button
            variant="outlined"
            startIcon={<CodeIcon />}
            onClick={() => setShowConfigDialog(true)}
            aria-label="Configure MCP server"
          >
            Configure MCP
          </Button>

          {status.running ? (
            <Button
              variant="contained"
              color="error"
              startIcon={<StopIcon />}
              onClick={onStop}
              disabled={isStarting}
              aria-label="Stop MCP server"
            >
              Stop MCP
            </Button>
          ) : (
            <Button
              variant="contained"
              color="success"
              startIcon={<PlayArrowIcon />}
              onClick={handleStart}
              disabled={isInstalling || isStarting}
              aria-label="Start MCP server"
            >
              Start MCP
            </Button>
          )}

          <Tooltip title="View log">
            <IconButton
              onClick={() => setShowLogViewer(true)}
              aria-label="View MCP server log"
            >
              <VisibilityIcon />
            </IconButton>
          </Tooltip>
        </Box>

        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
            Runtime environment variables (configured in Settings):
          </Typography>
          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
            {runtimeEnvVars.filter(v => v.value).map((v) => (
              <Chip
                key={v.key}
                label={`${v.key}=${v.value}`}
                size="small"
                variant="outlined"
                color="success"
                aria-label={`${v.key} is set`}
              />
            ))}
            {runtimeEnvVars.filter(v => v.value).length === 0 && (
              <Typography variant="caption" color="text.secondary">
                No runtime env vars configured
              </Typography>
            )}
          </Box>
        </Box>

        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2 }}>
          The MCP binary will be installed to the same directory as this application.
        </Typography>
      </Paper>

      {showLogViewer && (
        <LogViewer
          onClose={() => setShowLogViewer(false)}
          onGetLogLines={onGetLogLines}
        />
      )}

      <Dialog
        open={showConfigDialog}
        onClose={() => setShowConfigDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>MCP Server Configuration (JSON)</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Configure MCP servers using JSON format (similar to VS Code MCP config).
          </Typography>
          <Button
            variant="outlined"
            size="small"
            startIcon={<GetAppIcon />}
            onClick={handleLoadSampleConfig}
            sx={{ mb: 2 }}
          >
            Load Sample Config
          </Button>
          <TextField
            fullWidth
            multiline
            rows={15}
            value={configJson}
            onChange={(e) => setConfigJson(e.target.value)}
            error={!!configError}
            helperText={configError}
            placeholder='{ "mcp_servers": { "server-name": { "command": "npx", "args": ["-y", "package-name"] } } }'
            sx={{ fontFamily: 'monospace' }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowConfigDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveConfig} variant="contained">Save Config</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
