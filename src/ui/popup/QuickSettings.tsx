// QuickSettings Component
// LingoHands MVP - Confidence slider, avatar toggle (stub), TTS on/off, STT source

import * as React from 'react';
import { Slider } from '../shared/components/Slider';
import { Toggle } from '../shared/components/Toggle';
import { Select } from '../shared/components/Select';
import { useSettingsStore } from '../../store/settingsStore';

export const QuickSettings: React.FC = () => {
  const {
    confidenceThreshold,
    avatarMode,
    avatarSkinTone,
    sttSource,
    ttsEnabled,
    emaAlpha,
    slerpSpeed,
    updateSettings
  } = useSettingsStore();

  const containerStyles: React.CSSProperties = {
    padding: '16px',
    borderTop: '1px solid #dadce0',
    backgroundColor: '#f8f9fa',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  };

  const sectionTitleStyles: React.CSSProperties = {
    fontSize: '14px',
    fontWeight: '600',
    color: '#202124',
    margin: '0 0 12px 0',
  };

  const settingsGridStyles: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
  };

  const fullwidthStyles: React.CSSProperties = {
    gridColumn: '1 / -1',
  };

  const handleConfidenceChange = (value: number) => {
    updateSettings({ confidenceThreshold: value / 100 });
  };

  const handleAvatarModeChange = (value: string) => {
    updateSettings({ avatarMode: value as 'pip' | 'side' | 'hidden' });
  };

  const handleAvatarSkinToneChange = (value: string) => {
    updateSettings({ avatarSkinTone: parseInt(value) as 1 | 2 | 3 | 4 | 5 | 6 });
  };

  const handleSTTSourceChange = (value: string) => {
    updateSettings({ sttSource: value as 'mic' | 'system' });
  };

  const handleTTSToggle = (enabled: boolean) => {
    updateSettings({ ttsEnabled: enabled });
  };

  const handleEMAlphaChange = (value: number) => {
    updateSettings({ emaAlpha: value / 100 });
  };

  const handleSLERPSpeedChange = (value: number) => {
    updateSettings({ slerpSpeed: value });
  };

  const avatarModeOptions = [
    { value: 'hidden', label: 'Hidden' },
    { value: 'pip', label: 'Picture-in-Picture' },
    { value: 'side', label: 'Side Panel' },
  ];

  const avatarSkinToneOptions = [
    { value: '1', label: 'Light' },
    { value: '2', label: 'Medium Light' },
    { value: '3', label: 'Medium' },
    { value: '4', label: 'Medium Dark' },
    { value: '5', label: 'Dark' },
    { value: '6', label: 'Deep Dark' },
  ];

  const sttSourceOptions = [
    { value: 'mic', label: 'Microphone' },
    { value: 'system', label: 'System Audio' },
  ];

  return (
    <div style={containerStyles}>
      <h3 style={sectionTitleStyles}>Quick Settings</h3>
      
      <div style={settingsGridStyles}>
        {/* Confidence Threshold */}
        <div style={fullwidthStyles}>
          <Slider
            value={confidenceThreshold * 100}
            onChange={handleConfidenceChange}
            min={50}
            max={95}
            step={1}
            label="Recognition Confidence"
            showValue={true}
          />
        </div>

        {/* Avatar Mode */}
        <Select
          value={avatarMode}
          onChange={handleAvatarModeChange}
          options={avatarModeOptions}
          label="Avatar Mode"
          size="small"
        />

        {/* Avatar Skin Tone */}
        <Select
          value={avatarSkinTone.toString()}
          onChange={handleAvatarSkinToneChange}
          options={avatarSkinToneOptions}
          label="Skin Tone"
          size="small"
        />

        {/* STT Source */}
        <Select
          value={sttSource}
          onChange={handleSTTSourceChange}
          options={sttSourceOptions}
          label="Audio Source"
          size="small"
        />

        {/* TTS Toggle */}
        <div style={fullwidthStyles}>
          <Toggle
            checked={ttsEnabled}
            onChange={handleTTSToggle}
            label="Text-to-Speech (Coming Soon)"
            size="small"
          />
        </div>

        {/* Advanced Settings */}
        <div style={fullwidthStyles}>
          <Slider
            value={emaAlpha * 100}
            onChange={handleEMAlphaChange}
            min={10}
            max={80}
            step={5}
            label="Animation Smoothing"
            showValue={true}
            size="small"
          />
        </div>

        <div style={fullwidthStyles}>
          <Slider
            value={slerpSpeed}
            onChange={handleSLERPSpeedChange}
            min={6}
            max={24}
            step={2}
            label="Animation Speed"
            showValue={true}
            size="small"
          />
        </div>
      </div>
    </div>
  );
};
