import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Avatar,
  IconButton,
  TextField,
  CircularProgress,
  Chip,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import StopIcon from '@mui/icons-material/Stop';
import PersonIcon from '@mui/icons-material/Person';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import { Message } from '../types';
import { formatTimestamp, generateId } from '../utils/helpers';

interface ChatProps {
  messages: Message[];
  onSendMessage: (message: Message) => void;
  onCancel: () => void;
  isLoading: boolean;
  selectedModel: string;
}

export const Chat: React.FC<ChatProps> = ({
  messages,
  onSendMessage,
  onCancel,
  isLoading,
  selectedModel,
}) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (trimmed || !isLoading) {
      const newMessage: Message = {
        role: 'user',
        content: trimmed || '...',
        timestamp: Date.now(),
      };
      onSendMessage(newMessage);
      setInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
  };

  return (
    <Paper
      elevation={0}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.default',
        borderRadius: 2,
        overflow: 'hidden',
      }}
      aria-label="Chat window"
    >
      <Box
        sx={{
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Typography variant="h6" component="h1" aria-label="Chat header">
          Chat
        </Typography>
        <Chip
          label={selectedModel}
          size="small"
          color="primary"
          variant="outlined"
          aria-label={`Currently using model: ${selectedModel}`}
        />
      </Box>

      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
        role="log"
        aria-label="Chat messages"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: 'text.secondary',
            }}
          >
            <SmartToyIcon sx={{ fontSize: 64, opacity: 0.3, mb: 2 }} />
            <Typography variant="body1">
              Send a message to start chatting with {selectedModel}
            </Typography>
          </Box>
        )}

        {messages.map((msg, index) => (
          <Box
            key={msg.timestamp ? `${msg.timestamp}-${index}` : generateId()}
            sx={{
              display: 'flex',
              gap: 1.5,
              alignItems: 'flex-start',
              flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
            }}
          >
            <Avatar
              sx={{
                bgcolor: msg.role === 'user' ? 'primary.main' : 'secondary.main',
                width: 36,
                height: 36,
              }}
              aria-label={msg.role === 'user' ? 'User avatar' : 'Assistant avatar'}
            >
              {msg.role === 'user' ? <PersonIcon /> : <SmartToyIcon />}
            </Avatar>
            <Box
              sx={{
                maxWidth: '70%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
              }}
            >
              <Paper
                elevation={1}
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: msg.role === 'user' ? 'primary.main' : 'background.paper',
                  color: msg.role === 'user' ? 'primary.contrastText' : 'text.primary',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                <Typography variant="body1" style={{ whiteSpace: 'pre-wrap' }}>
                  {msg.content}
                </Typography>
              </Paper>
              {msg.timestamp && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mt: 0.5, px: 0.5 }}
                  aria-label={`Message sent at ${formatTimestamp(msg.timestamp)}`}
                >
                  {formatTimestamp(msg.timestamp)}
                </Typography>
              )}
            </Box>
          </Box>
        ))}

        {isLoading && messages.length > 0 && messages[messages.length - 1]?.role === 'user' && (
          <Box
            sx={{
              display: 'flex',
              gap: 1.5,
              alignItems: 'flex-start',
            }}
          >
            <Avatar sx={{ bgcolor: 'secondary.main', width: 36, height: 36 }}>
              <SmartToyIcon />
            </Avatar>
            <Paper
              elevation={1}
              sx={{
                p: 1.5,
                borderRadius: 2,
                bgcolor: 'background.paper',
              }}
            >
              <CircularProgress size={20} aria-label="Assistant is typing" />
            </Paper>
          </Box>
        )}

        <div ref={bottomRef} />
      </Box>

      <Box
        sx={{
          p: 2,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
          <TextField
            fullWidth
            multiline
            maxRows={6}
            placeholder="Type your message... (Shift+Enter for new line)"
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            inputRef={inputRef}
            aria-label="Message input"
            aria-disabled={isLoading}
          />
          {isLoading ? (
            <IconButton
              color="error"
              onClick={onCancel}
              aria-label="Cancel message generation"
              sx={{ height: 48, width: 48 }}
            >
              <StopIcon />
            </IconButton>
          ) : (
            <IconButton
              color="primary"
              onClick={handleSend}
              disabled={!input.trim()}
              aria-label="Send message"
              sx={{ height: 48, width: 48 }}
            >
              <SendIcon />
            </IconButton>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          Press Enter to send, Shift+Enter for new line
        </Typography>
      </Box>
    </Paper>
  );
};
