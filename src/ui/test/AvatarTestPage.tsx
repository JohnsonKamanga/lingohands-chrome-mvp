import React from 'react';
import { createRoot } from 'react-dom/client';
import { AvatarOverlay } from '../overlay/AvatarOverlay';
import { useCaptionStore } from '../../store/captionStore';
import '../../index.css';

const AvatarTestContent: React.FC = () => {
  const { pushToken, clearTokens } = useCaptionStore();

  const triggerSign = (sign: string) => {
    console.log(`[AvatarTest] Triggering sign: ${sign}`);
    pushToken({
      gloss: sign,
      confidence: 1.0,
      timestampMs: Date.now()
    });
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-blue-400">Avatar Visual Test Page</h1>
        <p className="text-slate-400">LingoHands MVP — 3D Avatar Rendering Verification</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-xl">
          <h2 className="text-xl font-semibold mb-4 border-b border-slate-700 pb-2">Control Panel</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {['hello', 'how', 'are', 'you', 'please', 'idle'].map((sign) => (
              <button
                key={sign}
                onClick={() => triggerSign(sign)}
                className={`px-4 py-3 rounded-lg font-medium transition-all transform active:scale-95 ${
                  sign === 'idle' 
                    ? 'bg-slate-600 hover:bg-slate-500' 
                    : 'bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-900/20'
                }`}
              >
                {sign.toUpperCase()}
              </button>
            ))}
          </div>
          
          <div className="mt-8">
            <button
              onClick={clearTokens}
              className="text-sm text-slate-400 hover:text-white transition-colors"
            >
              Clear Token History
            </button>
          </div>

          <div className="mt-8 bg-slate-900/50 p-4 rounded-lg text-sm text-slate-300 font-mono">
            <h3 className="text-xs uppercase text-slate-500 mb-2">Instructions</h3>
            <ul className="list-disc ml-4 space-y-1">
              <li>Click a button to trigger a sign animation.</li>
              <li>The avatar stays in the pose for 1.5s then resets to IDLE.</li>
              <li>Check the browser console for rendering logs.</li>
            </ul>
          </div>
        </div>

        <div className="relative bg-slate-950 rounded-xl border border-slate-800 shadow-2xl min-h-[400px] flex items-center justify-center overflow-hidden">
          {/* AvatarOverlay is absolutely positioned internally, but we can wrap it */}
          <div className="w-full h-full flex items-center justify-center">
             <p className="text-slate-700 select-none">Avatar Preview Area</p>
             <AvatarOverlay />
          </div>
        </div>
      </div>
      
      <footer className="mt-12 text-center text-slate-500 text-xs">
        LingoHands MVP &bull; Developed by DeepMind AAC
      </footer>
    </div>
  );
};

// Mount the app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <AvatarTestContent />
    </React.StrictMode>
  );
}
