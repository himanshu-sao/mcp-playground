import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

interface ErrorModalProps {
  open: boolean;
  onClose: () => void;
  onRetry?: () => void;
  title: string;
  message: string;
  type?: 'error' | 'warning';
}

export const ErrorModal: React.FC<ErrorModalProps> = ({
  open,
  onClose,
  onRetry,
  title,
  message,
  type = 'error',
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="error-modal-title"
      aria-describedby="error-modal-description"
    >
      <DialogTitle
        id="error-modal-title"
        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
      >
        {type === 'error' ? (
          <ErrorOutlineIcon color="error" />
        ) : (
          <WarningAmberIcon color="warning" />
        )}
        {title}
        <IconButton
          onClick={onClose}
          aria-label="Close"
          sx={{ ml: 'auto' }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        <Typography
          id="error-modal-description"
          variant="body2"
          color="text.secondary"
        >
          {message}
        </Typography>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {onRetry && (
          <Button onClick={onRetry} variant="contained" color="primary">
            Retry
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

interface OllamaErrorModalProps {
  open: boolean;
  onClose: () => void;
  onRetry: () => void;
}

export const OllamaErrorModal: React.FC<OllamaErrorModalProps> = ({
  open,
  onClose,
  onRetry,
}) => {
  return (
    <ErrorModal
      open={open}
      onClose={onClose}
      onRetry={onRetry}
      title="Ollama Not Running"
      message="Could not connect to Ollama. Please ensure Ollama is running by executing: ollama serve"
      type="error"
    />
  );
};

interface ModelNotFoundModalProps {
  open: boolean;
  onClose: () => void;
  modelName: string;
}

export const ModelNotFoundModal: React.FC<ModelNotFoundModalProps> = ({
  open,
  onClose,
  modelName,
}) => {
  return (
    <ErrorModal
      open={open}
      onClose={onClose}
      title="Model Not Found"
      message={`The model "${modelName}" is not installed. Pull it with: ollama pull ${modelName}`}
      type="warning"
    />
  );
};
