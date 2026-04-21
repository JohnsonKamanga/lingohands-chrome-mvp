// MV3 Service Worker
// LingoHands MVP - Background Script

// Types for service worker messages
interface BackgroundMessage {
  type: 'GET_PIPELINE_STATUS' | 'SET_PIPELINE_STATUS' | 'OPEN_INSTALLER' | 'TAB_ACTIVATED' | 'START_ML' | 'STOP_ML' | 'GET_STATUS';
  payload?: any;
}

interface PipelineStatus {
  status: 'idle' | 'loading' | 'running' | 'error';
  errorMessage?: string;
  progress: number;
  modelsInstalled: boolean;
}

// Global state for pipeline status
let pipelineStatus: PipelineStatus = {
  status: 'idle',
  progress: 0,
  modelsInstalled: false,
};

// Keep-alive mechanism using offscreen document
let offscreenDocument: string | null = null;

async function createOffscreenDocument() {
  if (offscreenDocument) {
    return;
  }

  await chrome.offscreen.createDocument({
    url: chrome.runtime.getURL('src/ui/offscreen/keep-alive.html'),
    reasons: ['DOM_SCRAPING'],
    justification: 'Keep service worker alive for long meetings',
  });

  offscreenDocument = 'keep-alive';
}

// Check if models are installed in IndexedDB
async function checkModelsInstalled(): Promise<boolean> {
  try {
    // This is a placeholder - actual model checking will be implemented in ModelStore
    // For now, we'll check chrome.storage for a flag
    const result = await chrome.storage.local.get(['modelsInstalled']);
    return result.modelsInstalled || false;
  } catch (error) {
    console.error('Error checking models:', error);
    return false;
  }
}

// Open installer page if models not present
async function openInstallerIfNeeded() {
  const modelsInstalled = await checkModelsInstalled();
  pipelineStatus.modelsInstalled = modelsInstalled;

  if (!modelsInstalled) {
    chrome.tabs.create({
      url: chrome.runtime.getURL('src/ui/installer/index.html'),
      active: true,
    });
  }
}

// Extension install handler
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('LingoHands extension installed:', details.reason);

  if (details.reason === 'install') {
    // Create offscreen document for keep-alive
    await createOffscreenDocument();
    
    // Open installer if models not present
    await openInstallerIfNeeded();
  }
});

// Message routing between popup and content scripts
chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, sendResponse) => {
  console.log('Background received message:', message.type, 'from:', sender.id);

  switch (message.type) {
    case 'GET_PIPELINE_STATUS':
      sendResponse(pipelineStatus);
      return true;

    case 'SET_PIPELINE_STATUS':
      pipelineStatus = { ...pipelineStatus, ...message.payload };
      console.log('Pipeline status updated:', pipelineStatus);
      sendResponse({ success: true });
      return true;

    case 'OPEN_INSTALLER':
      chrome.tabs.create({
        url: chrome.runtime.getURL('src/ui/installer/index.html'),
        active: true,
      });
      sendResponse({ success: true });
      return true;

    case 'GET_STATUS':
      sendResponse({ success: true, data: pipelineStatus });
      return true;

    case 'START_ML':
      pipelineStatus.status = 'running';
      broadcastToMeetTabs({ type: 'ML_START' });
      sendResponse({ success: true });
      return true;

    case 'STOP_ML':
      pipelineStatus.status = 'idle';
      broadcastToMeetTabs({ type: 'ML_STOP' });
      sendResponse({ success: true });
      return true;

    case 'TAB_ACTIVATED':
      // Handle tab activation for popup state management
      handleTabActivation(message.payload);
      sendResponse({ success: true });
      return true;

    default:
      console.warn('Unknown message type:', message.type);
      sendResponse({ error: 'Unknown message type' });
      return false;
  }
});

// Handle tab activation
async function handleTabActivation(payload: { tabId: number; url: string }) {
  const { tabId, url } = payload;
  
  // Check if this is a Google Meet tab
  if (url.includes('meet.google.com')) {
    try {
      // Send message to content script to update state
      await chrome.tabs.sendMessage(tabId, {
        type: 'TAB_ACTIVATED',
        payload: { isActive: true }
      });
    } catch (error) {
      console.error('Error sending message to content script:', error);
    }
  }
}

// Tab change handler for popup state management
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab.url?.includes('meet.google.com')) {
      // Logic for updating status on tab switch removed to prevent accidental resets
      console.log('Meet tab activated, maintaining current pipeline status');
    }
  } catch (error) {
    console.error('Error handling tab activation:', error);
  }
});

// Storage change handler for model installation status
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.modelsInstalled) {
    pipelineStatus.modelsInstalled = changes.modelsInstalled.newValue;
    console.log('Models installation status changed:', pipelineStatus.modelsInstalled);
  }
});

// Alarm for periodic keep-alive (fallback)
chrome.alarms.create('keepAlive', { periodInMinutes: 1 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'keepAlive') {
    console.log('Keep-alive alarm triggered');
    // This keeps the service worker alive for long meetings
  }
});

// Action click handler (extension icon clicked)
chrome.action.onClicked.addListener(async (tab) => {
  console.log('Extension clicked, tab:', tab.id);
  
  // Wake up service worker and ensure it's responsive
  if (!offscreenDocument) {
    await createOffscreenDocument();
  }
  
  // Update pipeline status on click
  const modelsInstalled = await checkModelsInstalled();
  pipelineStatus.modelsInstalled = modelsInstalled;
});

// Broadcast message to all Google Meet tabs
async function broadcastToMeetTabs(message: any) {
  const tabs = await chrome.tabs.query({ url: 'https://meet.google.com/*' });
  console.log(`Found ${tabs.length} Google Meet tabs for broadcast`);
  for (const tab of tabs) {
    if (tab.id) {
      try {
        await chrome.tabs.sendMessage(tab.id, message);
        console.log(`Successfully sent ${message.type} to tab ${tab.id}`);
      } catch (e) {
        console.warn(`Failed to send message to tab ${tab.id}:`, e);
      }
    }
  }
}

console.log('LingoHands service worker initialized');
