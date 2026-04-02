import React, { useState } from 'react';
import {
  Box,
  Button,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import { save, open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import { Message } from '../types';

interface ConversationActionsProps {
  messages: Message[];
  onLoadConversation: (messages: Message[]) => void;
}

export const ConversationActions: React.FC<ConversationActionsProps> = ({
  messages,
  onLoadConversation,
}) => {
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (messages.length === 0) {
      alert('No messages to save');
      return;
    }

    setIsSaving(true);
    try {
      const path = await save({
        defaultPath: 'conversation.json',
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (path) {
        await invoke('save_conversation', { path, messages });
      }
    } catch (err) {
      console.error('Failed to save conversation:', err);
      alert('Failed to save conversation');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoad = async () => {
    setIsLoading(true);
    try {
      const path = await open({
        multiple: false,
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (path) {
        const loadedMessages = await invoke<Message[]>('load_conversation', { path });
        onLoadConversation(loadedMessages);
      }
    } catch (err) {
      console.error('Failed to load conversation:', err);
      alert('Failed to load conversation');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
      <Button
        variant="outlined"
        size="small"
        startIcon={<SaveIcon />}
        onClick={handleSave}
        disabled={isSaving || messages.length === 0}
        aria-label="Save conversation"
      >
        Save
      </Button>
      <Button
        variant="outlined"
        size="small"
        startIcon={<FolderOpenIcon />}
        onClick={handleLoad}
        disabled={isLoading}
        aria-label="Load conversation"
      >
        Load
      </Button>
    </Box>
  );
};
