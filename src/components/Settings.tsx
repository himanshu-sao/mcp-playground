import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  IconButton,
  Switch,
  FormControlLabel,
  TextField,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Chip,
  Divider,
  Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { AppSettings, EnvVar } from '../types';

interface SettingsProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  updateAvailable: { version: string; url: string } | null;
  onCheckUpdates: () => void;
  isCheckingUpdates: boolean;
  runtimeEnvVars: EnvVar[];
  onRuntimeEnvVarsChange: (vars: EnvVar[]) => void;
  cloudModeEnabled: boolean;
  onCloudModeChange: (enabled: boolean) => void;
  cloudApiKey: string;
  onCloudApiKeyChange: (key: string) => void;
  hasCloudKeyFromEnv: boolean;
}

export const Settings: React.FC<SettingsProps> = ({
  open,
  onClose,
  settings,
  onSaveSettings,
  updateAvailable,
  onCheckUpdates,
  isCheckingUpdates,
  runtimeEnvVars,
  onRuntimeEnvVarsChange,
  cloudModeEnabled,
  onCloudModeChange,
  cloudApiKey,
  onCloudApiKeyChange,
  hasCloudKeyFromEnv,
}) => {
  const [theme, setTheme] = React.useState(settings.theme);
  const [localEnvVars, setLocalEnvVars] = React.useState<EnvVar[]>([]);
  const [newEnvKey, setNewEnvKey] = React.useState('');
  const [newEnvValue, setNewEnvValue] = React.useState('');
  const [showApiKey, setShowApiKey] = React.useState(false);

  React.useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme]);

  React.useEffect(() => {
    if (open) {
      setLocalEnvVars(runtimeEnvVars);
    }
  }, [open, runtimeEnvVars]);

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    onSaveSettings({ ...settings, theme: newTheme });
  };

  const handleAddEnvVar = () => {
    if (newEnvKey.trim()) {
      const updated = [...localEnvVars, { key: newEnvKey.trim(), value: newEnvValue }];
      setLocalEnvVars(updated);
      onRuntimeEnvVarsChange(updated);
      setNewEnvKey('');
      setNewEnvValue('');
    }
  };

  const handleRemoveEnvVar = (index: number) => {
    const updated = localEnvVars.filter((_, i) => i !== index);
    setLocalEnvVars(updated);
    onRuntimeEnvVarsChange(updated);
  };

  const handleClose = () => {
    setLocalEnvVars([]);
    setNewEnvKey('');
    setNewEnvValue('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="settings-dialog-title"
    >
      <DialogTitle id="settings-dialog-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6">Settings</Typography>
        <IconButton onClick={handleClose} aria-label="Close settings">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Appearance
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={theme === 'dark'}
                onChange={(e) => handleThemeChange(e.target.checked ? 'dark' : 'light')}
                aria-label="Toggle dark mode"
              />
            }
            label="Dark Mode"
          />
          <Typography variant="caption" color="text.secondary" display="block">
            When disabled, follows system theme. When enabled, overrides system preference.
          </Typography>
        </Box>

        <Divider sx={{ my: 2 }} />

        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Ollama Cloud
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={cloudModeEnabled}
                onChange={(e) => onCloudModeChange(e.target.checked)}
                aria-label="Toggle Ollama Cloud mode"
              />
            }
            label="Use Ollama Cloud"
          />
          <Typography variant="caption" color="text.secondary" display="block">
            Connect to Ollama Cloud API instead of local instance.
          </Typography>
          
          {hasCloudKeyFromEnv && (
            <Alert severity="success" sx={{ mt: 1 }}>
              API key found in OLLAMA_API_KEY environment variable
            </Alert>
          )}
          
          {cloudModeEnabled && !hasCloudKeyFromEnv && (
            <Box sx={{ mt: 2 }}>
              <TextField
                fullWidth
                size="small"
                label="API Key"
                type={showApiKey ? 'text' : 'password'}
                value={cloudApiKey}
                onChange={(e) => onCloudApiKeyChange(e.target.value)}
                placeholder="Enter your Ollama Cloud API key"
                InputProps={{
                  endAdornment: (
                    <IconButton
                      onClick={() => setShowApiKey(!showApiKey)}
                      edge="end"
                      aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                    >
                      {showApiKey ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  ),
                }}
              />
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                This key is stored in memory only and never written to disk.
              </Typography>
            </Box>
          )}
        </Box>

        <Divider sx={{ my: 2 }} />

        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Environment Variables (Runtime Only)
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
            These are injected when starting MCP and are NOT saved to disk.
          </Typography>
          
          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <TextField
              size="small"
              placeholder="Variable name"
              value={newEnvKey}
              onChange={(e) => setNewEnvKey(e.target.value)}
              aria-label="Environment variable name"
            />
            <TextField
              size="small"
              placeholder="Value"
              value={newEnvValue}
              onChange={(e) => setNewEnvValue(e.target.value)}
              aria-label="Environment variable value"
            />
            <IconButton
              color="primary"
              onClick={handleAddEnvVar}
              disabled={!newEnvKey.trim()}
              aria-label="Add environment variable"
            >
              <AddIcon />
            </IconButton>
          </Box>

          {localEnvVars.length > 0 && (
            <List dense>
              {localEnvVars.map((envVar, index) => (
                <ListItem key={index}>
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip label={envVar.key} size="small" color="primary" variant="outlined" />
                        <Typography variant="body2" color="text.secondary">
                          {envVar.value || '(empty)'}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <IconButton
                      edge="end"
                      size="small"
                      onClick={() => handleRemoveEnvVar(index)}
                      aria-label={`Remove ${envVar.key}`}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}

          <Alert severity="info" sx={{ mt: 1 }}>
            For permanent environment variables, set them in your system shell before launching the app.
          </Alert>
        </Box>

        <Divider sx={{ my: 2 }} />

        <Box>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Updates
          </Typography>
          <Button
            variant="outlined"
            size="small"
            onClick={onCheckUpdates}
            disabled={isCheckingUpdates}
            aria-label="Check for updates"
          >
            {isCheckingUpdates ? 'Checking...' : 'Check for Updates'}
          </Button>

          {updateAvailable && (
            <Alert severity="success" sx={{ mt: 1 }}>
              A new version ({updateAvailable.version}) is available!{' '}
              <a href={updateAvailable.url} target="_blank" rel="noopener noreferrer">
                Download
              </a>
            </Alert>
          )}
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
};
