import React from 'react';
import {
  Box,
  Typography,
  Slider,
} from '@mui/material';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import FilterCenterFocusIcon from '@mui/icons-material/FilterCenterFocus';

interface GenerationOptionsProps {
  temperature: number;
  topP: number;
  onTemperatureChange: (value: number) => void;
  onTopPChange: (value: number) => void;
}

export const GenerationOptions: React.FC<GenerationOptionsProps> = ({
  temperature,
  topP,
  onTemperatureChange,
  onTopPChange,
}) => {
  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Generation Options
      </Typography>

      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <ThermostatIcon fontSize="small" color="action" />
          <Typography variant="caption" color="text.secondary">
            Temperature: {temperature.toFixed(2)}
          </Typography>
        </Box>
        <Slider
          value={temperature}
          onChange={(_, value) => onTemperatureChange(value as number)}
          min={0}
          max={2}
          step={0.1}
          marks={[
            { value: 0, label: '0' },
            { value: 1, label: '1' },
            { value: 2, label: '2' },
          ]}
          aria-label="Temperature"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={temperature}
        />
        <Typography variant="caption" color="text.secondary" display="block">
          Lower values make output more focused, higher values more creative
        </Typography>
      </Box>

      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <FilterCenterFocusIcon fontSize="small" color="action" />
          <Typography variant="caption" color="text.secondary">
            Top-P: {topP.toFixed(2)}
          </Typography>
        </Box>
        <Slider
          value={topP}
          onChange={(_, value) => onTopPChange(value as number)}
          min={0}
          max={1}
          step={0.05}
          marks={[
            { value: 0, label: '0' },
            { value: 0.5, label: '0.5' },
            { value: 1, label: '1' },
          ]}
          aria-label="Top P"
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={topP}
        />
        <Typography variant="caption" color="text.secondary" display="block">
          Nucleus sampling threshold (1 = disabled)
        </Typography>
      </Box>
    </Box>
  );
};
