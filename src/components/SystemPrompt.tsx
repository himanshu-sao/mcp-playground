import React from 'react';
import {
  Box,
  Typography,
  TextField,
  Paper,
} from '@mui/material';
import SystemUpdateIcon from '@mui/icons-material/SystemUpdate';

interface SystemPromptProps {
  value: string;
  onChange: (value: string) => void;
}

export const SystemPrompt: React.FC<SystemPromptProps> = ({ value, onChange }) => {
  return (
    <Paper elevation={1} sx={{ p: 2, mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <SystemUpdateIcon color="action" fontSize="small" />
        <Typography variant="body2" fontWeight={500}>
          System Prompt
        </Typography>
      </Box>
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={4}
        placeholder="Enter a system prompt to customize the assistant's behavior (optional)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="System prompt input"
        aria-describedby="system-prompt-hint"
      />
      <Typography 
        id="system-prompt-hint" 
        variant="caption" 
        color="text.secondary" 
        display="block"
        sx={{ mt: 1 }}
      >
        This prompt will be sent as the first system message with each request.
        Leave empty to use the default model behavior.
      </Typography>
    </Paper>
  );
};
