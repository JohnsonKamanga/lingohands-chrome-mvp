// Installer Component
// LingoHands MVP - First-run page with model download progress

import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../shared/components/Button';
import { Toggle } from '../shared/components/Toggle';

// Model interfaces
interface ModelInfo {
  id: string;
  name: string;
  description: string;
  type: 'onnx' | 'json';
  url: string;
  size: number;
  hash: string;
  required: boolean;
  category: 'recognition' | 'avatar' | 'tts';
}

interface ModelManifest {
  version: string;
  models: ModelInfo[];
  totalSize: number;
  requiredModels: string[];
  optionalModels: string[];
}

interface ModelDownloadState {
  modelId: string;
  status: 'pending' | 'downloading' | 'verifying' | 'completed' | 'error';
  progress: number;
  error?: string;
}

const Installer: React.FC = () => {
  const [manifest, setManifest] = React.useState<ModelManifest | null>(null);
  const [downloadStates, setDownloadStates] = React.useState<Record<string, ModelDownloadState>>({});
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [selectedOptionalModels, setSelectedOptionalModels] = React.useState<Set<string>>(new Set());
  const [overallProgress, setOverallProgress] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  // Load manifest on mount
  React.useEffect(() => {
    loadManifest();
  }, []);

  // Calculate overall progress
  React.useEffect(() => {
    if (!manifest) return;

    const states = Object.values(downloadStates);
    if (states.length === 0) {
      setOverallProgress(0);
      return;
    }

    const totalProgress = states.reduce((sum, state) => sum + state.progress, 0);
    const avgProgress = totalProgress / states.length;
    setOverallProgress(Math.round(avgProgress));
  }, [downloadStates, manifest]);

  const loadManifest = async () => {
    try {
      const response = await fetch(chrome.runtime.getURL('/models/manifest.json'));
      if (!response.ok) {
        throw new Error('Failed to load model manifest');
      }
      const manifestData = await response.json();
      setManifest(manifestData);

      // Initialize download states
      const initialStates: Record<string, ModelDownloadState> = {};
      manifestData.models.forEach((model: ModelInfo) => {
        initialStates[model.id] = {
          modelId: model.id,
          status: 'pending',
          progress: 0,
        };
      });
      setDownloadStates(initialStates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load manifest');
    }
  };

  const handleOptionalModelToggle = (modelId: string) => {
    const newSelected = new Set(selectedOptionalModels);
    if (newSelected.has(modelId)) {
      newSelected.delete(modelId);
    } else {
      newSelected.add(modelId);
    }
    setSelectedOptionalModels(newSelected);
  };

  const startDownload = async () => {
    if (!manifest) return;

    setIsDownloading(true);
    setError(null);

    // Determine which models to download
    const modelsToDownload = [
      ...manifest.requiredModels,
      ...Array.from(selectedOptionalModels),
    ];

    try {
      // Simulate model download process
      for (const modelId of modelsToDownload) {
        const model = manifest.models.find(m => m.id === modelId);
        if (!model) continue;

        // Update status to downloading
        setDownloadStates(prev => ({
          ...prev,
          [modelId]: {
            ...prev[modelId],
            status: 'downloading',
            progress: 0,
          },
        }));

        // Simulate download progress
        await simulateDownload(modelId);

        // Update status to verifying
        setDownloadStates(prev => ({
          ...prev,
          [modelId]: {
            ...prev[modelId],
            status: 'verifying',
          },
        }));

        // Simulate hash verification
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Update status to completed
        setDownloadStates(prev => ({
          ...prev,
          [modelId]: {
            ...prev[modelId],
            status: 'completed',
            progress: 100,
          },
        }));
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Download failed';
      setError(errorMessage);
      
      // Mark failed models as error
      setDownloadStates(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(modelId => {
          if (updated[modelId].status === 'downloading' || updated[modelId].status === 'verifying') {
            updated[modelId] = {
              ...updated[modelId],
              status: 'error',
              error: errorMessage,
            };
          }
        });
        return updated;
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const simulateDownload = async (modelId: string) => {
    const delay = 500 + Math.random() * 1000; // Random delay between 0.5-1.5 seconds

    for (let progress = 0; progress <= 100; progress += 5) {
      await new Promise(resolve => setTimeout(resolve, delay / 20));
      setDownloadStates(prev => ({
        ...prev,
        [modelId]: {
          ...prev[modelId],
          progress,
        },
      }));
    }
  };

  const getStatusColor = (status: ModelDownloadState['status']) => {
    switch (status) {
      case 'pending': return '#9e9e9e';
      case 'downloading': return '#1a73e8';
      case 'verifying': return '#f59e0b';
      case 'completed': return '#34a853';
      case 'error': return '#ea4335';
      default: return '#9e9e9e';
    }
  };

  const getStatusText = (status: ModelDownloadState['status']) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'downloading': return 'Downloading';
      case 'verifying': return 'Verifying';
      case 'completed': return 'Completed';
      case 'error': return 'Error';
      default: return 'Unknown';
    }
  };

  const formatSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
  };

  const canLaunch = manifest && Object.values(downloadStates).every(
    state => manifest.requiredModels.includes(state.modelId) ? state.status === 'completed' : true
  );

  const containerStyles: React.CSSProperties = {
    maxWidth: '800px',
    margin: '0 auto',
    padding: '24px',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#202124',
  };

  const headerStyles: React.CSSProperties = {
    textAlign: 'center',
    marginBottom: '48px',
  };

  const titleStyles: React.CSSProperties = {
    fontSize: '32px',
    fontWeight: '600',
    color: '#202124',
    margin: '0 0 16px 0',
  };

  const subtitleStyles: React.CSSProperties = {
    fontSize: '18px',
    color: '#5f6368',
    margin: '0',
    lineHeight: '1.5',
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
    margin: '0 0 16px 0',
  };

  const modelListStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  };

  const modelItemStyles: React.CSSProperties = {
    padding: '16px',
    border: '1px solid #dadce0',
    borderRadius: '6px',
    backgroundColor: '#f8f9fa',
  };

  const modelHeaderStyles: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  };

  const modelNameStyles: React.CSSProperties = {
    fontSize: '16px',
    fontWeight: '500',
    color: '#202124',
    margin: '0',
  };

  const modelSizeStyles: React.CSSProperties = {
    fontSize: '14px',
    color: '#5f6368',
  };

  const modelDescriptionStyles: React.CSSProperties = {
    fontSize: '14px',
    color: '#5f6368',
    margin: '0 0 12px 0',
    lineHeight: '1.4',
  };

  const progressBarStyles: React.CSSProperties = {
    width: '100%',
    height: '8px',
    backgroundColor: '#e0e0e0',
    borderRadius: '4px',
    overflow: 'hidden',
    marginBottom: '8px',
  };

  const progressFillStyles: React.CSSProperties = {
    height: '100%',
    backgroundColor: '#1a73e8',
    transition: 'width 0.3s ease',
    borderRadius: '4px',
  };

  const progressTextStyles: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '12px',
    color: '#5f6368',
  };


  const overallProgressStyles: React.CSSProperties = {
    marginBottom: '32px',
    padding: '24px',
    backgroundColor: '#e8f0fe',
    borderRadius: '8px',
    border: '1px solid #1a73e8',
  };

  const overallProgressTitleStyles: React.CSSProperties = {
    fontSize: '18px',
    fontWeight: '600',
    color: '#1a73e8',
    margin: '0 0 16px 0',
  };

  const actionsStyles: React.CSSProperties = {
    display: 'flex',
    gap: '16px',
    justifyContent: 'center',
    marginTop: '32px',
  };

  const errorStyles: React.CSSProperties = {
    padding: '16px',
    backgroundColor: '#fce8e6',
    border: '1px solid #ea4335',
    borderRadius: '6px',
    color: '#d33b27',
    marginBottom: '24px',
  };

  if (!manifest) {
    return (
      <div style={containerStyles}>
        <div style={headerStyles}>
          <h1 style={titleStyles}>Loading...</h1>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyles}>
      {/* Header */}
      <div style={headerStyles}>
        <h1 style={titleStyles}>Welcome to LingoHands</h1>
        <p style={subtitleStyles}>
          Let's download the required models to get you started with sign language recognition
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div style={errorStyles}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Overall Progress */}
      {isDownloading && (
        <div style={overallProgressStyles}>
          <h2 style={overallProgressTitleStyles}>Overall Progress: {overallProgress}%</h2>
          <div style={progressBarStyles}>
            <div style={{ ...progressFillStyles, width: `${overallProgress}%` }} />
          </div>
        </div>
      )}

      {/* Required Models */}
      <div style={sectionStyles}>
        <h2 style={sectionTitleStyles}>Required Models</h2>
        <div style={modelListStyles}>
          {manifest.models
            .filter(model => manifest.requiredModels.includes(model.id))
            .map(model => {
              const state = downloadStates[model.id];
              return (
                <div key={model.id} style={modelItemStyles}>
                  <div style={modelHeaderStyles}>
                    <h3 style={modelNameStyles}>{model.name}</h3>
                    <span style={modelSizeStyles}>{formatSize(model.size)}</span>
                  </div>
                  <p style={modelDescriptionStyles}>{model.description}</p>
                  {state && (
                    <>
                      <div style={progressBarStyles}>
                        <div 
                          style={{ 
                            ...progressFillStyles, 
                            width: `${state.progress}%`,
                            backgroundColor: getStatusColor(state.status),
                          }} 
                        />
                      </div>
                      <div style={progressTextStyles}>
                        <span style={{ color: getStatusColor(state.status) }}>
                          {getStatusText(state.status)}
                        </span>
                        {state.status === 'downloading' && (
                          <span>{state.progress}%</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* Optional Models */}
      <div style={sectionStyles}>
        <h2 style={sectionTitleStyles}>Optional Models</h2>
        <div style={modelListStyles}>
          {manifest.models
            .filter(model => manifest.optionalModels.includes(model.id))
            .map(model => {
              const state = downloadStates[model.id];
              const isSelected = selectedOptionalModels.has(model.id);
              return (
                <div key={model.id} style={modelItemStyles}>
                  <div style={modelHeaderStyles}>
                    <h3 style={modelNameStyles}>{model.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={modelSizeStyles}>{formatSize(model.size)}</span>
                      <Toggle
                        checked={isSelected}
                        onChange={() => handleOptionalModelToggle(model.id)}
                        disabled={isDownloading}
                        size="small"
                      />
                    </div>
                  </div>
                  <p style={modelDescriptionStyles}>{model.description}</p>
                  {isSelected && state && (
                    <>
                      <div style={progressBarStyles}>
                        <div 
                          style={{ 
                            ...progressFillStyles, 
                            width: `${state.progress}%`,
                            backgroundColor: getStatusColor(state.status),
                          }} 
                        />
                      </div>
                      <div style={progressTextStyles}>
                        <span style={{ color: getStatusColor(state.status) }}>
                          {getStatusText(state.status)}
                        </span>
                        {state.status === 'downloading' && (
                          <span>{state.progress}%</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* Actions */}
      <div style={actionsStyles}>
        {!isDownloading && (
          <Button
            onClick={startDownload}
            variant="primary"
            size="large"
          >
            Download Models
          </Button>
        )}
        
        {canLaunch && (
          <Button
            onClick={() => {
              chrome.tabs.create({ url: chrome.runtime.getURL('src/ui/popup/index.html') });
            }}
            variant="primary"
            size="large"
          >
            Launch LingoHands
          </Button>
        )}
      </div>
    </div>
  );
};

// Mount the React app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Installer />);
}
