// Options Component
// LingoHands MVP - Complete settings form with all configuration options

import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Slider } from '../shared/components/Slider';
import { Select } from '../shared/components/Select';
import { Toggle } from '../shared/components/Toggle';
import { Button } from '../shared/components/Button';
import { useSettingsStore } from '../../store/settingsStore';

const Options: React.FC = () => {
  const {
    confidenceThreshold,
    captionPosition,
    captionFontSize,
    avatarMode,
    avatarSkinTone,
    sttSource,
    emaAlpha,
    slerpSpeed,
    ttsEnabled,
    ttsVoice,
    ttsSpeed,
    updateSettings,
    resetSettings,
    saveSettings,
  } = useSettingsStore();

  const [hasChanges, setHasChanges] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  // Track changes to enable save button
  const originalSettings = React.useRef({
    confidenceThreshold,
    captionPosition,
    captionFontSize,
    avatarMode,
    avatarSkinTone,
    sttSource,
    emaAlpha,
    slerpSpeed,
    ttsEnabled,
    ttsVoice,
    ttsSpeed,
  });

  React.useEffect(() => {
    const current = {
      confidenceThreshold,
      captionPosition,
      captionFontSize,
      avatarMode,
      avatarSkinTone,
      sttSource,
      emaAlpha,
      slerpSpeed,
      ttsEnabled,
      ttsVoice,
      ttsSpeed,
    };
    
    const hasChanged = Object.keys(current).some(
      key => current[key as keyof typeof current] !== originalSettings.current[key as keyof typeof current]
    );
    
    setHasChanges(hasChanged);
  }, [
    confidenceThreshold,
    captionPosition,
    captionFontSize,
    avatarMode,
    avatarSkinTone,
    sttSource,
    emaAlpha,
    slerpSpeed,
    ttsEnabled,
    ttsVoice,
    ttsSpeed,
  ]);

  const containerStyles: React.CSSProperties = {
    maxWidth: '800px',
    margin: '0 auto',
    padding: '24px',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#202124',
  };

  const headerStyles: React.CSSProperties = {
    marginBottom: '32px',
  };

  const titleStyles: React.CSSProperties = {
    fontSize: '28px',
    fontWeight: '600',
    color: '#202124',
    margin: '0 0 8px 0',
  };

  const subtitleStyles: React.CSSProperties = {
    fontSize: '16px',
    color: '#5f6368',
    margin: '0',
  };

  const sectionStyles: React.CSSProperties = {
    marginBottom: '32px',
    padding: '24px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    border: '1px solid #dadce0',
  };

  const sectionTitleStyles: React.CSSProperties = {
    fontSize: '20px',
    fontWeight: '600',
    color: '#202124',
    margin: '0 0 20px 0',
  };

  const sectionDescriptionStyles: React.CSSProperties = {
    fontSize: '14px',
    color: '#5f6368',
    margin: '0 0 24px 0',
    lineHeight: '1.5',
  };

  const formGridStyles: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '24px',
  };

  const fullWidthStyles: React.CSSProperties = {
    gridColumn: '1 / -1',
  };

  const actionsStyles: React.CSSProperties = {
    display: 'flex',
    gap: '12px',
    justifyContent: 'flex-end',
    marginTop: '32px',
    paddingTop: '24px',
    borderTop: '1px solid #dadce0',
  };

  
  const sttSourceOptions = [
    { value: 'mic', label: 'Microphone Input' },
    { value: 'system', label: 'System Audio' },
  ];

  // Caption Settings
  const captionPositionOptions = [
    { value: 'bottom', label: 'Bottom of Screen' },
    { value: 'top', label: 'Top of Screen' },
  ];

  const fontSizeOptions = [
    { value: '12', label: 'Extra Small (12px)' },
    { value: '14', label: 'Small (14px)' },
    { value: '16', label: 'Medium (16px)' },
    { value: '18', label: 'Large (18px)' },
    { value: '20', label: 'Extra Large (20px)' },
    { value: '24', label: 'Huge (24px)' },
  ];

  // Avatar Settings
  const avatarModeOptions = [
    { value: 'hidden', label: 'Hidden' },
    { value: 'pip', label: 'Picture-in-Picture' },
    { value: 'side', label: 'Side Panel' },
  ];

  const skinToneOptions = [
    { value: '1', label: 'Light' },
    { value: '2', label: 'Medium Light' },
    { value: '3', label: 'Medium' },
    { value: '4', label: 'Medium Dark' },
    { value: '5', label: 'Dark' },
    { value: '6', label: 'Deep Dark' },
  ];

  // TTS Settings
  const ttsVoiceOptions = [
    { value: '', label: 'System Default' },
    { value: 'female-1', label: 'Female Voice 1' },
    { value: 'female-2', label: 'Female Voice 2' },
    { value: 'male-1', label: 'Male Voice 1' },
    { value: 'male-2', label: 'Male Voice 2' },
  ];

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveSettings();
      originalSettings.current = {
        confidenceThreshold,
        captionPosition,
        captionFontSize,
        avatarMode,
        avatarSkinTone,
        sttSource,
        emaAlpha,
        slerpSpeed,
        ttsEnabled,
        ttsVoice,
        ttsSpeed,
      };
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (confirm('Are you sure you want to reset all settings to their default values?')) {
      resetSettings();
    }
  };

  return (
    <div style={containerStyles}>
      {/* Header */}
      <div style={headerStyles}>
        <h1 style={titleStyles}>LingoHands Settings</h1>
        <p style={subtitleStyles}>
          Configure your sign language recognition and avatar preferences
        </p>
      </div>

      {/* Recognition Settings */}
      <div style={sectionStyles}>
        <h2 style={sectionTitleStyles}>Recognition Settings</h2>
        <p style={sectionDescriptionStyles}>
          Adjust how the system detects and processes sign language and speech
        </p>
        
        <div style={formGridStyles}>
          <div style={fullWidthStyles}>
            <Slider
              value={confidenceThreshold * 100}
              onChange={(value) => updateSettings({ confidenceThreshold: value / 100 })}
              min={50}
              max={90}
              step={1}
              label="Confidence Threshold"
              showValue={true}
            />
          </div>

          <Select
            value={sttSource}
            onChange={(value) => updateSettings({ sttSource: value as 'mic' | 'system' })}
            options={sttSourceOptions}
            label="Speech Recognition Source"
          />
        </div>
      </div>

      {/* Caption Settings */}
      <div style={sectionStyles}>
        <h2 style={sectionTitleStyles}>Caption Display</h2>
        <p style={sectionDescriptionStyles}>
          Customize how captions appear on your screen
        </p>
        
        <div style={formGridStyles}>
          <Select
            value={captionPosition}
            onChange={(value) => updateSettings({ captionPosition: value as 'bottom' | 'top' })}
            options={captionPositionOptions}
            label="Caption Position"
          />

          <Select
            value={captionFontSize.toString()}
            onChange={(value) => updateSettings({ captionFontSize: parseInt(value) })}
            options={fontSizeOptions}
            label="Font Size"
          />
        </div>
      </div>

      {/* Avatar Settings */}
      <div style={sectionStyles}>
        <h2 style={sectionTitleStyles}>Avatar Settings</h2>
        <p style={sectionDescriptionStyles}>
          Configure the avatar appearance and behavior
        </p>
        
        <div style={formGridStyles}>
          <Select
            value={avatarMode}
            onChange={(value) => updateSettings({ avatarMode: value as 'pip' | 'side' | 'hidden' })}
            options={avatarModeOptions}
            label="Avatar Mode"
          />

          <Select
            value={avatarSkinTone.toString()}
            onChange={(value) => updateSettings({ avatarSkinTone: parseInt(value) as 1 | 2 | 3 | 4 | 5 | 6 })}
            options={skinToneOptions}
            label="Skin Tone"
          />

          <div style={fullWidthStyles}>
            <Slider
              value={emaAlpha * 100}
              onChange={(value) => updateSettings({ emaAlpha: value / 100 })}
              min={10}
              max={80}
              step={5}
              label="Animation Smoothing"
              showValue={true}
            />
          </div>

          <div style={fullWidthStyles}>
            <Slider
              value={slerpSpeed}
              onChange={(value) => updateSettings({ slerpSpeed: value })}
              min={6}
              max={24}
              step={2}
              label="Animation Speed"
              showValue={true}
            />
          </div>
        </div>
      </div>

      {/* Text-to-Speech Settings */}
      <div style={sectionStyles}>
        <h2 style={sectionTitleStyles}>Text-to-Speech</h2>
        <p style={sectionDescriptionStyles}>
          Configure spoken feedback for recognized signs and words
        </p>
        
        <div style={formGridStyles}>
          <div style={fullWidthStyles}>
            <Toggle
              checked={ttsEnabled}
              onChange={(enabled) => updateSettings({ ttsEnabled: enabled })}
              label="Enable Text-to-Speech"
              size="medium"
            />
          </div>

          <Select
            value={ttsVoice}
            onChange={(value) => updateSettings({ ttsVoice: value })}
            options={ttsVoiceOptions}
            label="Voice Selection"
            disabled={!ttsEnabled}
          />

          <div style={fullWidthStyles}>
            <Slider
              value={ttsSpeed}
              onChange={(value) => updateSettings({ ttsSpeed: value })}
              min={0.5}
              max={2.0}
              step={0.1}
              label="Speech Rate"
              showValue={true}
              disabled={!ttsEnabled}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div style={actionsStyles}>
        <Button
          onClick={handleReset}
          variant="secondary"
          disabled={isSaving}
        >
          Reset to Defaults
        </Button>
        
        <Button
          onClick={handleSave}
          variant="primary"
          disabled={!hasChanges || isSaving}
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
};

// Mount the React app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Options />);
}
