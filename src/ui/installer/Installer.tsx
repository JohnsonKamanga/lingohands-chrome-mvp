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
      // Import ModelStore dynamically to avoid SSR issues
      const { modelStore } = await import('../../ml/ModelStore');

      // Download models using ModelStore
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

        try {
          // Load model with progress tracking
          await modelStore.get(modelId, {
            onProgress: (progress) => {
              setDownloadStates(prev => ({
                ...prev,
                [modelId]: {
                  ...prev[modelId],
                  progress: progress.percentage,
                },
              }));
            }
          });

          // Update status to completed
          setDownloadStates(prev => ({
            ...prev,
            [modelId]: {
              ...prev[modelId],
              status: 'completed',
              progress: 100,
            },
          }));
        } catch (modelError) {
          // Handle individual model errors
          const errorMessage = modelError instanceof Error ? modelError.message : 'Model download failed';
          setDownloadStates(prev => ({
            ...prev,
            [modelId]: {
              ...prev[modelId],
              status: 'error',
              error: errorMessage,
            },
          }));
          throw modelError; // Re-throw to be caught by outer try-catch
        }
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

  const containerClasses = [
    'max-w-4xl',
    'mx-auto',
    'p-8',
    'bg-white',
    'rounded-xl',
    'shadow-lg',
  ].join(' ');

  const headerClasses = [
    'text-center',
    'mb-12',
  ].join(' ');

  const titleClasses = [
    'text-4xl',
    'font-bold',
    'text-secondary-900',
    'mb-4',
  ].join(' ');

  const subtitleClasses = [
    'text-base',
    'text-secondary-700',
    'leading-relaxed',
  ].join(' ');

  const modelHeaderClasses = [
    'flex',
    'justify-between',
    'items-start',
    'mb-3',
  ].join(' ');

  const progressBarClasses = [
    'w-full',
    'h-2',
    'bg-secondary-200',
    'rounded',
    'overflow-hidden',
    'mb-2',
  ].join(' ');

  const progressFillClasses = [
    'h-full',
    'bg-primary-600',
    'transition-all',
    'duration-300',
    'rounded',
  ].join(' ');

  const progressTextClasses = [
    'flex',
    'justify-between',
    'items-center',
    'text-xs',
    'text-secondary-700',
  ].join(' ');

  const overallProgressClasses = [
    'mb-8',
    'p-6',
    'bg-primary-50',
    'rounded-lg',
    'border',
    'border-primary-600',
  ].join(' ');

  const overallProgressTitleClasses = [
    'text-lg',
    'font-semibold',
    'text-primary-600',
    'mb-4',
  ].join(' ');

  const actionsClasses = [
    'flex',
    'gap-4',
    'justify-center',
    'mt-8',
  ].join(' ');

  const errorClasses = [
    'p-4',
    'bg-error-50',
    'border',
    'border-error-500',
    'text-error-700',
    'mb-6',
  ].join(' ');

  const sectionClasses = [
    'mb-8',
  ].join(' ');

  const sectionTitleClasses = [
    'text-xl',
    'font-semibold',
    'text-secondary-900',
    'mb-4',
  ].join(' ');

  const modelListClasses = [
    'space-y-4',
  ].join(' ');

  const modelItemClasses = [
    'border',
    'border-secondary-200',
    'rounded-lg',
    'p-4',
    'bg-white',
    'transition-all',
    'duration-200',
  ].join(' ');

  const modelNameClasses = [
    'text-base',
    'font-semibold',
    'text-secondary-900',
    'mb-2',
  ].join(' ');

  const modelSizeClasses = [
    'text-xs',
    'text-secondary-600',
    'font-medium',
  ].join(' ');

  const modelDescriptionClasses = [
    'text-sm',
    'text-secondary-700',
    'mb-4',
    'leading-normal',
  ].join(' ');

  if (!manifest) {
    return (
      <div className={containerClasses}>
        <div className={headerClasses}>
          <h1 className={titleClasses}>Loading...</h1>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClasses}>
      {/* Header */}
      <div className={headerClasses}>
        <h1 className={titleClasses}>Welcome to LingoHands</h1>
        <p className={subtitleClasses}>
          Let's download the required models to get you started with sign language recognition
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className={errorClasses}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Overall Progress */}
      {isDownloading && (
        <div className={overallProgressClasses}>
          <h2 className={overallProgressTitleClasses}>Overall Progress: {overallProgress}%</h2>
          <div className={progressBarClasses}>
            <div className={progressFillClasses} style={{ width: `${overallProgress}%` }} />
          </div>
        </div>
      )}

      {/* Required Models */}
      <div className={sectionClasses}>
        <h2 className={sectionTitleClasses}>Required Models</h2>
        <div className={modelListClasses}>
          {manifest.models
            .filter(model => manifest.requiredModels.includes(model.id))
            .map(model => {
              const state = downloadStates[model.id];
              return (
                <div key={model.id} className={modelItemClasses}>
                  <div className={modelHeaderClasses}>
                    <h3 className={modelNameClasses}>{model.name}</h3>
                    <span className={modelSizeClasses}>{formatSize(model.size)}</span>
                  </div>
                  <p className={modelDescriptionClasses}>{model.description}</p>
                  {state && (
                    <>
                      <div className={progressBarClasses}>
                        <div 
                          className={progressFillClasses}
                          style={{ 
                            width: `${state.progress}%`,
                            backgroundColor: getStatusColor(state.status),
                          }} 
                        />
                      </div>
                      <div className={progressTextClasses}>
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
      <div className={sectionClasses}>
        <h2 className={sectionTitleClasses}>Optional Models</h2>
        <div className={modelListClasses}>
          {manifest.models
            .filter(model => manifest.optionalModels.includes(model.id))
            .map(model => {
              const state = downloadStates[model.id];
              const isSelected = selectedOptionalModels.has(model.id);
              return (
                <div key={model.id} className={modelItemClasses}>
                  <div className={modelHeaderClasses}>
                    <h3 className={modelNameClasses}>{model.name}</h3>
                    <div className="flex items-center gap-3">
                      <span className={modelSizeClasses}>{formatSize(model.size)}</span>
                      <Toggle
                        checked={isSelected}
                        onChange={() => handleOptionalModelToggle(model.id)}
                        disabled={isDownloading}
                        size="small"
                      />
                    </div>
                  </div>
                  <p className={modelDescriptionClasses}>{model.description}</p>
                  {isSelected && state && (
                    <>
                      <div className={progressBarClasses}>
                        <div 
                          className={progressFillClasses}
                          style={{ 
                            width: `${state.progress}%`,
                            backgroundColor: getStatusColor(state.status),
                          }} 
                        />
                      </div>
                      <div className={progressTextClasses}>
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
      <div className={actionsClasses}>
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
