import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  IconButton,
  TextField,
  Chip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { LogLines } from '../types';

interface LogViewerProps {
  onClose: () => void;
  onGetLogLines: (offset: number, limit: number) => Promise<LogLines>;
}

export const LogViewer: React.FC<LogViewerProps> = ({ onClose, onGetLogLines }) => {
  const [lines, setLines] = useState<string[]>([]);
  const [totalLines, setTotalLines] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await onGetLogLines(0, 500);
      setLines(result.lines);
      setTotalLines(result.total_lines);
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setIsLoading(false);
    }
  }, [onGetLogLines]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLines = filter
    ? lines.filter((line) => line.toLowerCase().includes(filter.toLowerCase()))
    : lines;

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      aria-labelledby="log-viewer-title"
    >
      <DialogTitle id="log-viewer-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6">MCP Server Log</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Chip 
            label={`${totalLines} total lines`} 
            size="small" 
            variant="outlined"
          />
          <IconButton onClick={onClose} aria-label="Close log viewer">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent>
        <TextField
          fullWidth
          size="small"
          placeholder="Filter logs..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          sx={{ mb: 2 }}
          aria-label="Filter log lines"
        />

        <Box
          sx={{
            height: 400,
            overflow: 'auto',
            bgcolor: 'background.default',
            p: 1,
            borderRadius: 1,
            fontFamily: 'monospace',
            fontSize: '0.75rem',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
          role="log"
          aria-label="Log content"
          aria-live="polite"
        >
          {isLoading ? (
            <Typography color="text.secondary">Loading...</Typography>
          ) : filteredLines.length === 0 ? (
            <Typography color="text.secondary">No log entries found.</Typography>
          ) : (
            filteredLines.map((line, index) => (
              <Box
                key={index}
                sx={{
                  color: getLogLevelColor(line),
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  py: 0.5,
                }}
              >
                {line}
              </Box>
            ))
          )}
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={loadLogs} disabled={isLoading}>
          Refresh
        </Button>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

function getLogLevelColor(line: string): string {
  const lower = line.toLowerCase();
  if (lower.includes('error') || lower.includes('failed')) return '#ef4444';
  if (lower.includes('warn')) return '#f59e0b';
  if (lower.includes('info')) return '#3b82f6';
  if (lower.includes('debug')) return '#6b7280';
  return 'inherit';
}
