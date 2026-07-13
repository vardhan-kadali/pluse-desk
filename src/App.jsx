import React, { useState } from 'react';
import ChatWidget from './components/ChatWidget';
import KeystrokeVisualizer from './components/KeystrokeVisualizer';
import Dashboard from './components/Dashboard';
import { ShieldCheck, Zap, Activity } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('split'); // 'split' | 'chat' | 'dashboard'
  const [livePulse, setLivePulse] = useState({
    frustration_index: 0,
    trust_index: 100,
    metrics: {
      backspace_ratio: 0,
      typing_burst_delta: 0,
      send_pause_score: 0,
      punctuation_intensity: 0
    }
  });

  // State trigger to force dashboard refresh when a new message/outcome is logged
  const [updateTrigger, setUpdateTrigger] = useState(0);

  const handlePulseUpdate = (newScores) => {
    setLivePulse(newScores);
  };

  const handleNewMessageLogged = () => {
    setUpdateTrigger(prev => prev + 1);
  };

  return (
    <div className="app-container">
      {/* Premium Header */}
      <header className="main-header glass">
        <div className="brand">
          <div className="brand-logo bg-gradient-blue">
            <Zap size={18} className="text-white" />
          </div>
          <div>
            <h1>PulseDesk</h1>
            <p className="subtitle">AI customer support with keystroke biometrics & sentiment analysis</p>
          </div>
        </div>

        {/* View Toggles */}
        <div className="view-toggles glass">
          <button 
            className={`toggle-btn ${activeTab === 'split' ? 'active' : ''}`}
            onClick={() => setActiveTab('split')}
          >
            Dual Monitor Mode
          </button>
          <button 
            className={`toggle-btn ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            Live Chat Only
          </button>
          <button 
            className={`toggle-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            Analytics Hub
          </button>
        </div>

        {/* Live System Status */}
        <div className="system-status flex items-center gap-2">
          <ShieldCheck size={14} className="text-green" />
          <span className="status-label">Biometric Engine Active</span>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="main-content">
        {activeTab === 'split' && (
          <div className="split-layout">
            {/* Left Column: Simulated Chat & Live Signal Visualizer */}
            <div className="workspace-column left-column">
              <ChatWidget 
                onPulseUpdate={handlePulseUpdate} 
                onNewMessageLogged={handleNewMessageLogged} 
              />
              <KeystrokeVisualizer trackingData={livePulse} />
            </div>

            {/* Right Column: Dashboard */}
            <div className="workspace-column right-column">
              <Dashboard updateTrigger={updateTrigger} />
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="focused-layout max-w-2xl mx-auto flex flex-col gap-4">
            <ChatWidget 
              onPulseUpdate={handlePulseUpdate} 
              onNewMessageLogged={handleNewMessageLogged} 
            />
            <KeystrokeVisualizer trackingData={livePulse} />
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="focused-layout max-w-5xl mx-auto">
            <Dashboard updateTrigger={updateTrigger} />
          </div>
        )}
      </main>
    </div>
  );
}
