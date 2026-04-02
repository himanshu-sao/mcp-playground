import React, { useState, useEffect } from 'react';
import {
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  CircularProgress,
  Alert,
  Button,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { ModelList } from '../types';

interface ModelSelectorProps {
  selectedModel: string;
  onModelChange: (model: string) => void;
  onFetchModels: () => Promise<ModelList>;
  checkConnection: () => Promise<boolean>;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selectedModel,
  onModelChange,
  onFetchModels,
  checkConnection,
}) => {
  const [models, setModels] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState(false);

  const loadModels = async () => {
    setIsLoading(true);
    setError(null);
    setConnectionError(false);

    try {
      console.log('[ModelSelector] loadModels called');
      const connected = await checkConnection();
      console.log('[ModelSelector] connection check:', connected);
      if (!connected) {
        setConnectionError(true);
        setError('Cannot connect to Ollama. Please ensure Ollama is running.');
        return;
      }

      const data = await onFetchModels();
      console.log('[ModelSelector] fetchModels result:', data);
      setModels(data.models.map((m) => m.name));
      
      if (data.models.length > 0 && !selectedModel) {
        onModelChange(data.models[0].name);
      }
    } catch (err) {
      console.log('[ModelSelector] error:', err);
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadModels();
  }, []);

  const handleChange = (event: { target: { value: string } }) => {
    onModelChange(event.target.value);
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography variant="body2" color="text.secondary" aria-label="Model selection">
          Model
        </Typography>
        <Button
          size="small"
          onClick={loadModels}
          disabled={isLoading}
          startIcon={isLoading ? <CircularProgress size={16} /> : <RefreshIcon />}
          aria-label="Refresh model list"
        >
          Refresh
        </Button>
      </Box>

      {connectionError && (
        <Alert 
          severity="error" 
          sx={{ mb: 1 }}
          action={
            <Button color="inherit" size="small" onClick={loadModels}>
              Retry
            </Button>
          }
        >
          Cannot connect to Ollama. Is it running?
        </Alert>
      )}

      {error && !connectionError && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          {error}
        </Alert>
      )}

      <FormControl fullWidth size="small" disabled={isLoading}>
        <InputLabel id="model-select-label">Select Model</InputLabel>
        <Select
          labelId="model-select-label"
          id="model-select"
          value={selectedModel}
          label="Select Model"
          onChange={handleChange}
          aria-label="Select Ollama model"
          aria-describedby={error ? 'model-error' : undefined}
        >
          {models.length === 0 && !isLoading && (
            <MenuItem value="" disabled>
              No models available
            </MenuItem>
          )}
          {models.map((model) => (
            <MenuItem key={model} value={model}>
              {model}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </Box>
  );
};
